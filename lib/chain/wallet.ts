import { KIT_CONFIG, deviceCredential, type DeviceAccount } from "./device";
import { TESTNET } from "./testnet";

// Browser only. Opens a person's smart account on the device they are holding, so its passkey can sign.
// Nothing here can sign later without the device asking its owner again.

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
 * Opens the account with the passkey this device holds. The kit checks the account against the chain before
 * it lets anything sign. Only sending needs a payer: a signature on its own costs nothing.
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
