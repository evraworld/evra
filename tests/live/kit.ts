import { MemoryStorage, SmartAccountKit, type SmartAccountConfig, type StorageAdapter } from "smart-account-kit";
import { KIT_CONFIG } from "@/lib/chain/device";
import { TESTNET } from "@/lib/chain/testnet";

export const ORIGIN = "http://localhost:3000";

/** The Smart Account Kit as the browser sets it up, with a software passkey and no stored session. */
export const testKit = (webAuthn: NonNullable<SmartAccountConfig["webAuthn"]>, storage: StorageAdapter = new MemoryStorage(), fees: Partial<SmartAccountConfig> = { relayerUrl: TESTNET.relayerUpstream }) =>
  new SmartAccountKit({
    ...KIT_CONFIG,
    ...fees,
    storage,
    rpId: "localhost",
    allowedOrigins: [ORIGIN],
    webAuthn,
  });
