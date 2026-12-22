import type { SmartAccountConfig, StoredCredential } from "smart-account-kit";
import { TESTNET } from "./testnet";

/** The Smart Account Kit settings every EVRA account is created and used with. */
export const KIT_CONFIG = {
  rpcUrl: TESTNET.rpcUrl,
  networkPassphrase: TESTNET.networkPassphrase,
  accountWasmHash: TESTNET.accountWasmHash,
  webauthnVerifierAddress: TESTNET.webauthnVerifier,
} satisfies Partial<SmartAccountConfig>;

// What a device needs before its passkey can sign for a smart account it has never used: the
// account's public creation record. The Smart Account Kit checks that record against the chain
// before it trusts it, so a wrong record makes signing fail; it cannot make signing unsafe.

/** How a smart account was created. All of it is public and none of it can change. */
export type Birth = { credentialId: string; wasmHash: string; txHash: string; ledger: number; constructorArgsHash: string };

/** The birth record the kit keeps on the device that created the account. */
export function birthOf(created: StoredCredential): Birth {
  const { credentialId, birthWasmHash, creationTransactionHash, creationLedger, birthConstructorArgsHash } = created;
  if (!birthWasmHash || !creationTransactionHash || creationLedger === undefined || !birthConstructorArgsHash) throw new Error("The account's creation isn't confirmed on testnet yet. Try again in a moment.");
  return { credentialId, wasmHash: birthWasmHash, txHash: creationTransactionHash, ledger: creationLedger, constructorArgsHash: birthConstructorArgsHash };
}

// This file runs in the browser too, so it uses no Node Buffer.
const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));

/** A new passkey's public key as the chain stores it: the P-256 point in hex, from the browser's SPKI encoding. */
export async function p256FromSpki(spki: string): Promise<string> {
  const der = Uint8Array.from(atob(spki.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("spki", der, { name: "ECDSA", namedCurve: "P-256" }, true, []);
  return toHex(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
}

/** A smart account as one of its owner's devices needs it: the address, the creation record and the passkeys on chain. */
export type DeviceAccount = { address: string; birth: Birth; passkeys: { id: string; key: string; rule: number }[] };

/**
 * The record a device stores for one passkey signer. `key` is the passkey's P-256 point in hex, and
 * `rule` is the account rule the passkey signs under.
 */
export function deviceCredential(account: { address: string; birth: Birth }, passkey: { id: string; key: string; rule: number }): StoredCredential {
  const primary = passkey.id === account.birth.credentialId;
  return {
    credentialId: passkey.id,
    publicKey: fromHex(passkey.key),
    contractId: account.address,
    createdAt: Date.now(),
    isPrimary: primary,
    ...(primary ? {} : { contextRuleId: passkey.rule, associationVerified: true }),
    deploymentStatus: "deployed",
    birthWasmHash: account.birth.wasmHash,
    creationTransactionHash: account.birth.txHash,
    creationLedger: account.birth.ledger,
    birthConstructorArgsHash: account.birth.constructorArgsHash,
  };
}

/** The other way round: the account as this device kept it when it last signed. */
export const accountFrom = (kept: StoredCredential): DeviceAccount => ({
  address: kept.contractId,
  birth: { ...birthOf(kept), ...(kept.isPrimary ? {} : { credentialId: "" }) },
  passkeys: [{ id: kept.credentialId, key: toHex(kept.publicKey), rule: kept.contextRuleId ?? 0 }],
});

/** Reads what the Account page calls recovery details: a `DeviceAccount` as JSON. All of it is public. */
export function readRecoveryDetails(text: string, address: string): DeviceAccount {
  let details: DeviceAccount | undefined;
  try {
    details = JSON.parse(text);
  } catch {}
  if (!details?.address || !details.birth?.txHash || !details.passkeys?.length) throw new Error("These aren't recovery details. Copy them again from the Account page.");
  if (details.address !== address) throw new Error("These recovery details are for another account.");
  return details;
}
