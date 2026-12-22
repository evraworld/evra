import { Keypair } from "@stellar/stellar-sdk";
import { MemoryStorage, SmartAccountKit, type SmartAccountConfig, type StorageAdapter } from "smart-account-kit";
import { KIT_CONFIG } from "@/lib/chain/device";
import { TESTNET } from "@/lib/chain/testnet";

export const ORIGIN = "http://localhost:3000";

/** The Smart Account Kit as the browser sets it up: a software passkey, no stored session, and fees paid from a one-time Friendbot address. */
export async function testKit(webAuthn: NonNullable<SmartAccountConfig["webAuthn"]>, storage: StorageAdapter = new MemoryStorage()) {
  const payer = Keypair.random();
  if (!(await fetch(`${TESTNET.friendbot}?addr=${payer.publicKey()}`)).ok) throw new Error("Friendbot didn't answer.");
  return new SmartAccountKit({
    ...KIT_CONFIG,
    deployerSecret: payer.secret(),
    storage,
    rpId: "localhost",
    allowedOrigins: [ORIGIN],
    webAuthn,
  });
}
