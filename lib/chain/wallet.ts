import type { Keypair, Transaction, xdr } from "@stellar/stellar-sdk";
import type { SmartAccountKit } from "smart-account-kit";
import { KIT_CONFIG, accountFrom, deviceCredential, readRecoveryDetails, type DeviceAccount } from "./device";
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

/**
 * Opens the smart account with the passkey this device holds. The kit checks the account against the chain
 * before it lets anything sign. Only sending needs a payer: a signature on its own costs nothing.
 */
export async function openAccount(account: DeviceAccount, payerSecret?: string) {
  const [{ SmartAccountKit, IndexedDBStorage }, { startAuthentication }] = await Promise.all([import("smart-account-kit"), import("@simplewebauthn/browser")]);
  const storage = new IndexedDBStorage();
  const known = new Set((await storage.getAll()).map((c) => c.credentialId));
  let mine = account.passkeys.find((p) => known.has(p.id)) ?? (account.passkeys.length === 1 ? account.passkeys[0] : undefined);
  if (!mine) {
    // A device that has never used this account: ask which of the account's passkeys it holds.
    // The answer only picks a passkey. The chain checks the real signature later.
    const challenge = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const held = await startAuthentication({ optionsJSON: { challenge, rpId: location.hostname, allowCredentials: account.passkeys.map((p) => ({ id: p.id, type: "public-key" })) } });
    mine = account.passkeys.find((p) => p.id === held.id);
  }
  if (!mine) throw new Error("This device has no passkey for your account.");
  if (!known.has(mine.id)) await storage.save(deviceCredential(account, mine));
  const kit = new SmartAccountKit({ ...KIT_CONFIG, deployerSecret: payerSecret, storage });
  await kit.connectWallet({ contractId: account.address, credentialId: mine.id });
  return kit;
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
  const { IndexedDBStorage } = await import("smart-account-kit");
  const kept = (await new IndexedDBStorage().getAll()).find((c) => c.contractId === address);
  if (!kept) throw new Error("This device hasn't signed for that account before. Paste the account's recovery details above, or use a device that has signed for it.");
  return accountFrom(kept);
}
