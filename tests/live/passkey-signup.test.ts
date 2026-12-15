import { describe, expect, it } from "vitest";
import { MemoryStorage, SmartAccountKit } from "smart-account-kit";
import { stellarChain } from "@/lib/chain/stellar";
import { TESTNET } from "@/lib/chain/testnet";
import { softPasskey } from "./soft-passkey";

// Runs against Stellar testnet: a software passkey stands in for Face ID, everything else is real.
describe("passkey sign-up on testnet", () => {
  it("deploys a smart account the passkey controls, and the server reads that back from the chain", async () => {
    const origin = "http://localhost:3000";
    const kit = new SmartAccountKit({
      rpcUrl: TESTNET.rpcUrl,
      networkPassphrase: TESTNET.networkPassphrase,
      accountWasmHash: TESTNET.accountWasmHash,
      webauthnVerifierAddress: TESTNET.webauthnVerifier,
      relayerUrl: TESTNET.relayerUpstream,
      storage: new MemoryStorage(),
      rpId: "localhost",
      allowedOrigins: [origin],
      webAuthn: softPasskey(origin),
    });

    const created = await kit.createWallet("EVRA", "live-test@evra.test", { autoSubmit: true });
    expect(created.submitResult).toMatchObject({ success: true });
    console.log("smart account", created.contractId, "tx", created.submitResult?.hash);

    const chain = stellarChain();
    const account = await chain.account(created.contractId);
    expect(account).toEqual({
      address: created.contractId,
      kind: "smart",
      signers: [{ id: created.credentialId, label: "Passkey", kind: "passkey", key: Buffer.from(created.publicKey).toString("hex") }],
    });
    expect(await chain.balances(created.contractId)).toEqual({ xlm: "0.0000000", usdcCents: 0 });
  });

  it("does not take another contract for a smart account", async () => {
    expect(await stellarChain().account(TESTNET.webauthnVerifier)).toBeNull();
  });
});
