import { describe, expect, it } from "vitest";
import { stellarChain } from "@/lib/chain/stellar";
import { fundSmartAccount } from "@/lib/chain/test-funds";
import { ORIGIN, testKit } from "./kit";
import { softPasskey } from "./soft-passkey";

// A new account gets Circle's test USDC with nobody lending it anything: Friendbot makes test XLM and
// testnet's own exchange sells USDC for it. Skipped on a practice deployment, whose USDC has no market.
describe.skipIf(!process.env.EVRA_LIVE || !!process.env.NEXT_PUBLIC_EVRA_USDC_ISSUER)("test money", () => {
  it("fills a new smart account with test USDC", async () => {
    const kit = await testKit(softPasskey(ORIGIN));
    const made = await kit.createWallet("EVRA", "funds", { autoSubmit: true });
    expect(made.submitResult?.success).toBe(true);
    const tx = await fundSmartAccount(kit.contractId!, 25_000);
    expect(tx).toMatch(/^[0-9a-f]{64}$/);
    expect((await stellarChain().balances(kit.contractId!)).usdcCents).toBe(25_000);
  }, 120_000);
});
