import type { Keypair, Transaction, xdr } from "@stellar/stellar-sdk";
import type { SmartAccountKit } from "smart-account-kit";
import { KIT_CONFIG, accountFrom, deviceCredential, fromHex, p256FromSpki, readRecoveryDetails, type DeviceAccount } from "./device";
import { TESTNET } from "./testnet";

// Browser only. Opens the account a person signs with, on the device they are holding: a smart account
// through its passkey, or a Stellar wallet. Nothing here can sign later without asking its owner again.

/** The account a step has to be signed with, as the server knows it. */
export type SigningAccount = DeviceAccount | { address: string; wallet: true };

export type Signer = {
  address: string;
  /** The address that sends this person's transactions and pays the network fee. */
  source: string;
  /** Signs what this account allows, good until `lastLedger`. */
  permit(entry: xdr.SorobanAuthorizationEntry, lastLedger?: number): Promise<xdr.SorobanAuthorizationEntry>;
  /** Signs a finished transaction as its sender. */
  seal(tx: Transaction): Promise<Transaction>;
};

// The steps here cost more than the free relayer accepts. So the device pays the fee itself, from a
// one-time address it fills with free test XLM. That key is made here, used once and never sent anywhere.
// It pays the fee and has no say over the account.
export async function oneTimePayer() {
  const { Keypair } = await import("@stellar/stellar-sdk");
  const payer = Keypair.random();
  if (!(await fetch(`${TESTNET.friendbot}?addr=${payer.publicKey()}`)).ok) throw new Error("The testnet faucet didn't answer. Try again in a minute.");
  return payer;
}

/** The passkeys this device has signed with, the one it took up last first. */
async function kept() {
  const { IndexedDBStorage } = await import("smart-account-kit");
  return (await new IndexedDBStorage().getAll()).sort((a, b) => b.createdAt - a.createdAt);
}

// Set when the remembered passkey didn't sign. It may be on another device, now lost, so the next try lets its owner choose.
let choose = false;

/**
 * Opens the smart account with the passkey this device holds. The kit checks the account against the chain
 * before it lets anything sign. Only sending needs a payer: a signature on its own costs nothing.
 */
export async function openAccount(account: DeviceAccount, payerSecret?: string) {
  const [{ SmartAccountKit, IndexedDBStorage }, { startAuthentication, startRegistration }] = await Promise.all([import("smart-account-kit"), import("@simplewebauthn/browser")]);
  const storage = new IndexedDBStorage();
  const known = await kept();
  let mine = known.map((c) => account.passkeys.find((p) => p.id === c.credentialId)).find(Boolean);
  if (account.passkeys.length === 1) mine = account.passkeys[0];
  else if (!mine || choose) {
    // Ask which of the account's passkeys this device holds.
    // The answer only picks a passkey. The chain checks the real signature later.
    const challenge = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const held = await startAuthentication({ optionsJSON: { challenge, rpId: location.hostname, allowCredentials: account.passkeys.map((p) => ({ id: p.id, type: "public-key" })) } });
    mine = account.passkeys.find((p) => p.id === held.id);
  }
  if (!mine) throw new Error("This device has no passkey for your account.");
  // Saved again when it was just chosen, which makes it the newest, or when the chain has it under another rule.
  const before = known.find((c) => c.credentialId === mine.id);
  if (!before || choose || (before.contextRuleId ?? 0) !== mine.rule) await storage.save(deviceCredential(account, mine));
  const webAuthn = {
    startRegistration,
    startAuthentication: async (o: Parameters<typeof startAuthentication>[0]) => {
      choose = true;
      const signed = await startAuthentication(o);
      choose = false;
      return signed;
    },
  };
  const kit = new SmartAccountKit({ ...KIT_CONFIG, deployerSecret: payerSecret, storage, webAuthn: webAuthn as never });
  // The kit looks the passkey up on the account before it asks anyone to sign.
  await kit.connectWallet({ contractId: account.address, credentialId: mine.id }).catch((e: Error) => {
    throw e.name === "WalletOwnershipError" ? new Error("This device was taken off that account, so it can't sign for it. Use a device that is still on it.") : e;
  });
  return kit;
}

/** Adds a passkey just made in this browser to the smart account. One that is already on the account signs for that. */
export async function addPasskey(account: DeviceAccount, made: { id: string; authenticatorAttachment?: string; response: { publicKey?: string } }) {
  if (!made.response.publicKey) throw new Error("This browser can't share the new passkey's public key. Try another browser.");
  const { IndexedDBStorage, createDefaultContext, createWebAuthnSigner } = await import("smart-account-kit");
  const kit = await openAccount(account, (await oneTimePayer()).secret());
  const key = await p256FromSpki(made.response.publicKey);
  // The backup gets a rule of its own, so either passkey can sign alone. A rule's name is public and takes 20 bytes at
  // most, so it isn't the one the person gave the device.
  const tx = await kit.rules.add(createDefaultContext(), "Backup passkey", [createWebAuthnSigner(TESTNET.webauthnVerifier, fromHex(key), made.id)], new Map());
  const result = await kit.signAndSubmitAdmin(tx);
  if (!result.success) throw new Error("The backup couldn't be added on testnet. Nothing changed. Try again.");
  // One that lives on this device is what it signs with from now on, not the one on the other device that approved it.
  if (made.authenticatorAttachment === "platform") await new IndexedDBStorage().save(deviceCredential(account, { id: made.id, key, rule: tx.result.id }));
}

const calls = (i: xdr.SorobanAuthorizedInvocation): number => i.subInvocations.reduce((n, inner) => n + calls(inner), 1);

/** A smart account signs through its passkey. A one-time address sends the transaction, because the account can't. */
export const passkeySigner = (kit: SmartAccountKit, { passkeys }: Pick<DeviceAccount, "passkeys">, payer?: Keypair): Signer => ({
  address: kit.contractId!,
  source: payer?.publicKey() ?? "",
  async permit(entry, lastLedger) {
    const mine = passkeys.find((p) => p.id === kit.credentialId);
    if (!mine) throw new Error("This device has no passkey for your account.");
    // The account checks every call inside a step on its own, so the passkey's rule is named once for each.
    return kit.signAuthEntry(entry, { expiration: lastLedger, contextRuleIds: Array(calls(entry.rootInvocation)).fill(mine.rule) });
  },
  async seal(tx) {
    tx.sign(payer!);
    return tx;
  },
});

/** The part of a Stellar wallet we use, as Stellar Wallets Kit offers it for every wallet. */
export type StellarWallet = {
  signTransaction(xdr: string, o: { networkPassphrase: string; address: string }): Promise<{ signedTxXdr: string }>;
  signAuthEntry(entry: string, o: { networkPassphrase: string; address: string }): Promise<{ signedAuthEntry: string }>;
};

// Wallet apps fail with plain objects, not errors. This turns one into something a person can read.
const declined = (e: unknown): never => {
  throw new Error(`Your wallet didn't sign this, so nothing changed. It said: ${(e as { message?: string })?.message ?? "nothing"}`);
};

/** A Stellar wallet sends its own transactions and pays the fee from its own test XLM. */
export function walletSigner(address: string, wallet: StellarWallet): Signer {
  const at = { networkPassphrase: TESTNET.networkPassphrase, address };
  return {
    address,
    source: address,
    async permit(entry, lastLedger) {
      const { authorizeEntry } = await import("@stellar/stellar-sdk");
      const sign = async (what: xdr.HashIdPreimage) => {
        const { signedAuthEntry } = await wallet.signAuthEntry(what.toXdr("base64"), at).catch(declined);
        return { signature: Uint8Array.from(atob(signedAuthEntry), (c) => c.charCodeAt(0)), publicKey: address };
      };
      return authorizeEntry(entry, sign, lastLedger!, at.networkPassphrase);
    },
    async seal(tx) {
      const { TransactionBuilder } = await import("@stellar/stellar-sdk");
      const { signedTxXdr } = await wallet.signTransaction(tx.toXdr(), at).catch(declined);
      return TransactionBuilder.fromXdr(signedTxXdr, at.networkPassphrase) as Transaction;
    },
  };
}

/** Whoever has to sign, ready on this device. `sends` is false when only a signature is needed. */
export async function signerFor(account: SigningAccount, sends = true): Promise<Signer> {
  if ("wallet" in account) return walletSigner(account.address, await (await import("./stellar-wallet")).walletAt(account.address));
  const payer = sends ? await oneTimePayer() : undefined;
  return passkeySigner(await openAccount(account, payer?.secret()), account, payer);
}

/** An account of the person's own, found without asking EVRA: a wallet, what this device kept, or details they pasted. */
export async function accountHere(address: string, details: string): Promise<SigningAccount> {
  if (address.startsWith("G")) return { address, wallet: true };
  if (details.trim()) return readRecoveryDetails(details, address);
  const mine = (await kept()).find((c) => c.contractId === address);
  if (!mine) throw new Error("This device hasn't signed for that account before. Paste the account's recovery details above, or use a device that has signed for it.");
  return accountFrom(mine);
}
