import { Asset, BASE_FEE, Operation, TransactionBuilder, rpc, type Keypair } from "@stellar/stellar-sdk";
import { beforeAll, describe, expect, it } from "vitest";
import { submit } from "@/lib/chain/deal-contract";
import { acceptSplit, applyDefault, createEscrow, fundEscrow, offerSplit, takeStep, type FundingPlan } from "@/lib/chain/device-deal";
import { stellarChain } from "@/lib/chain/stellar";
import { TESTNET } from "@/lib/chain/testnet";
import { passkeySigner, walletSigner, type Signer } from "@/lib/chain/wallet";
import { ORIGIN, friendbot, mint, softWallet, testKit } from "./kit";
import { softPasskey } from "./soft-passkey";

// Deals signed by classic Stellar wallets, on their own and with a passkey account on the other side.
// Needs a practice copy of the contracts, like deal.test.ts.
const issuer = process.env.EVRA_PRACTICE_ISSUER_SECRET;

describe.skipIf(!issuer)("a deal signed from a Stellar wallet", () => {
  const chain = stellarChain();
  const usdc = new Asset("USDC", TESTNET.usdcIssuer);
  let brandKey: Keypair, creatorKey: Keypair, brand: Signer, creator: Signer;

  // What "Get test funds" does for a wallet, less the exchange: practice USDC has no market.
  const trust = async (key: Keypair, limit?: string) => {
    const server = new rpc.Server(TESTNET.rpcUrl);
    const tx = new TransactionBuilder(await server.getAccount(key.publicKey()), { fee: BASE_FEE, networkPassphrase: TESTNET.networkPassphrase }).addOperation(Operation.changeTrust({ asset: usdc, limit })).setTimeout(60).build();
    tx.sign(key);
    await submit(server, tx, "The trustline wasn't changed.");
  };
  const start = async (from: Signer, to: Signer, over: Partial<FundingPlan["terms"]> = {}) => {
    const plan: FundingPlan = { dealId: crypto.randomUUID(), brand: from.address, creator: to.address, amountCents: 1_000, terms: { reviewSecs: 3_600, disputeSecs: 3_600, killFeeCents: 200, deliverBy: new Date(Date.now() + 86_400_000), changes: 0, ...over } };
    const id = await createEscrow(await friendbot(), plan);
    await fundEscrow(from, id, plan);
    return id;
  };
  const cents = async (who: Signer) => (await chain.balances(who.address)).usdcCents;

  beforeAll(async () => {
    [brandKey, creatorKey] = await Promise.all([friendbot(), friendbot()]);
    [brand, creator] = [brandKey, creatorKey].map((k) => walletSigner(k.publicKey(), softWallet(k)));
    await trust(brandKey);
    await mint(issuer!, brand.address, 10_000);
  });

  it("can be paid only once the wallet has a USDC trustline", async () => {
    expect(await chain.canReceive(creator.address)).toBe(false);
    await trust(creatorKey);
    expect(await chain.canReceive(creator.address)).toBe(true);
  });

  it("runs from funding to payment, and settles a dispute by a split one wallet offers and the other accepts", async () => {
    const paid = await start(brand, creator);
    await takeStep(creator, paid, "deliver");
    await expect(takeStep(creator, paid, "approve")).rejects.toThrow(/review window is still open/);
    await takeStep(brand, paid, "approve");
    await takeStep(creator, paid, "release");
    expect(await chain.escrow(paid)).toMatchObject({ state: "released", approvedBy: "brand", paidCents: 1_000 });

    const split = await start(brand, creator);
    await takeStep(creator, split, "dispute");
    const offer = await offerSplit(creator, split, 7_000);
    await expect(acceptSplit(brand, split, 6_000, offer)).rejects.toThrow(/can't be accepted/);
    await acceptSplit(brand, split, 7_000, offer);
    expect(await chain.escrow(split)).toMatchObject({ state: "settled", disputedBy: "creator", paidCents: 700 });
  });

  it("works with a passkey account on the other side, whichever of them makes the offer", async () => {
    const from = await friendbot();
    const kit = await testKit(softPasskey(ORIGIN), undefined, from);
    expect((await kit.createWallet("EVRA", "creator", { autoSubmit: true })).submitResult?.success).toBe(true);
    const passkey = passkeySigner(kit, { passkeys: [{ id: kit.credentialId!, key: "", rule: 0 }] }, from);
    for (const [offers, accepts] of [[brand, passkey], [passkey, brand]]) {
      const id = await start(brand, passkey);
      await takeStep(passkey, id, "deliver");
      await takeStep(brand, id, "dispute");
      await acceptSplit(accepts, id, 5_000, await offerSplit(offers, id, 5_000));
      expect(await chain.escrow(id)).toMatchObject({ state: "settled", paidCents: 500 });
    }
  });

  it("doesn't let a creator hold the brand's money by closing their own trustline", async () => {
    const id = await start(brand, creator, { disputeSecs: 5 });
    await takeStep(creator, id, "deliver");
    await takeStep(brand, id, "dispute");
    // The creator empties the wallet and drops its trustline, so their $2 kill fee can't be paid.
    const server = new rpc.Server(TESTNET.rpcUrl);
    // To the last stroop: a trustline closes only when it is empty.
    const { balances } = await (await fetch(`https://horizon-testnet.stellar.org/accounts/${creator.address}`)).json();
    const held = balances.find((b: { asset_issuer?: string }) => b.asset_issuer === TESTNET.usdcIssuer).balance;
    const empty = new TransactionBuilder(await server.getAccount(creator.address), { fee: BASE_FEE, networkPassphrase: TESTNET.networkPassphrase }).setTimeout(60);
    if (Number(held)) empty.addOperation(Operation.payment({ destination: brand.address, asset: usdc, amount: held }));
    const away = empty.addOperation(Operation.changeTrust({ asset: usdc, limit: "0" })).build();
    away.sign(creatorKey);
    await submit(server, away, "The wallet wasn't emptied.");
    const before = await cents(brand);
    await new Promise((r) => setTimeout(r, 8_000));
    await applyDefault(await friendbot(), id);
    expect(await chain.escrow(id)).toMatchObject({ state: "refunded", paidCents: 0, heldCents: 0 });
    expect(await cents(brand)).toBe(before + 997); // all of the $10, less Trustless Work's 0.3%
  });
});
