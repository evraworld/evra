import { Asset, Keypair, SorobanDataBuilder, TransactionBuilder, contract, rpc, scValToNative } from "@stellar/stellar-sdk";
import { beforeAll, describe, expect, it } from "vitest";
import type { SmartAccountKit } from "smart-account-kit";
import { acceptSplit, applyDefault, createEscrow, fundEscrow, offerSplit, takeStep, type FundingPlan } from "@/lib/chain/device-deal";
import { dealTermsClient, readSplit } from "@/lib/chain/deal-contract";
import { brandRecord, creatorRecord } from "@/lib/chain/record";
import { stellarChain } from "@/lib/chain/stellar";
import { TESTNET } from "@/lib/chain/testnet";
import { ORIGIN, testKit } from "./kit";
import { softPasskey } from "./soft-passkey";

// Whole deals on Stellar testnet, signed by two software passkeys through the code the Deal Room uses.
// Needs a practice copy of the contracts whose USDC this test can mint: contracts/README.md says how.
const issuer = process.env.EVRA_PRACTICE_ISSUER_SECRET;

describe.skipIf(!issuer)("a deal on testnet", () => {
  const NET = { rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase };
  const chain = stellarChain();
  let brand: SmartAccountKit, creator: SmartAccountKit;

  beforeAll(async () => {
    const open = async (name: string) => {
      const kit = await testKit(softPasskey(ORIGIN));
      const made = await kit.createWallet("EVRA", name, { autoSubmit: true });
      if (!made.submitResult?.success) throw new Error("The test account wasn't created.");
      return kit;
    };
    [brand, creator] = await Promise.all([open("brand"), open("creator")]);
    const key = Keypair.fromSecret(issuer!);
    const usdc = await contract.Client.from<{ mint(a: { to: string; amount: bigint }): Promise<{ signAndSend(): Promise<unknown> }> }>({
      ...NET,
      ...contract.basicNodeSigner(key, NET.networkPassphrase),
      publicKey: key.publicKey(),
      contractId: new Asset("USDC", TESTNET.usdcIssuer).contractId(NET.networkPassphrase),
    });
    await (await usdc.mint({ to: brand.contractId!, amount: 100_0000000n })).signAndSend();
  });

  const payer = async () => {
    const k = Keypair.random();
    if (!(await fetch(`${TESTNET.friendbot}?addr=${k.publicKey()}`)).ok) throw new Error("Friendbot didn't answer.");
    return k;
  };
  const start = async (over: Partial<FundingPlan["terms"]> = {}) => {
    const plan: FundingPlan = {
      dealId: crypto.randomUUID(),
      brand: brand.contractId!,
      creator: creator.contractId!,
      amountCents: 2_000,
      terms: { reviewSecs: 3_600, disputeSecs: 3_600, killFeeCents: 500, deliverBy: new Date(Date.now() + 86_400_000), changes: 1, ...over },
    };
    const id = await createEscrow(await payer(), plan);
    expect(await chain.escrow(id)).toBeNull();
    const tx = await fundEscrow(brand, id, plan);
    return { id, tx, plan };
  };
  const cents = async (who: SmartAccountKit) => (await chain.balances(who.contractId!)).usdcCents;
  const wait = (secs: number) => new Promise((r) => setTimeout(r, secs * 1000));

  it("funds, delivers, changes, delivers again, approves and pays the creator", async () => {
    const [b, c] = [await cents(brand), await cents(creator)];
    const { id, tx, plan } = await start();
    const funded = (await chain.escrow(id))!;
    expect(funded).toMatchObject({ state: "funded", funder: plan.brand, receiver: plan.creator, amountCents: 2_000, heldCents: 2_000, changesAsked: 0 });
    expect({ ...funded.terms, deliverBy: 0 }).toEqual({ ...plan.terms, deliverBy: 0 });
    expect(await cents(brand)).toBe(b - 2_000);
    expect(await chain.isStepOf(tx, id)).toBe(true);
    expect(await chain.isStepOf(tx, plan.brand)).toBe(false);
    expect(await chain.isStepOf("0".repeat(64), id)).toBe(false);

    await takeStep(creator, id, "deliver");
    await expect(takeStep(creator, id, "approve")).rejects.toThrow(/review window is still open/);
    await takeStep(brand, id, "request_changes");
    expect(await chain.escrow(id)).toMatchObject({ state: "funded", changesAsked: 1 });
    await takeStep(creator, id, "deliver");
    await takeStep(brand, id, "approve");
    expect(await chain.escrow(id)).toMatchObject({ state: "approved", approvedBy: "brand" });
    await takeStep(creator, id, "release");
    expect(await chain.escrow(id)).toMatchObject({ state: "released", paidCents: 2_000, heldCents: 0 });
    expect(await cents(creator)).toBe(c + 1_994); // Trustless Work keeps 0.3%
  });

  it("lets the creator approve after a silent brand, and stops the brand disputing by then", async () => {
    const { id } = await start({ reviewSecs: 5 });
    await takeStep(creator, id, "deliver");
    await wait(8);
    await expect(takeStep(brand, id, "dispute")).rejects.toThrow(/review window is over/);
    await takeStep(creator, id, "approve");
    await takeStep(creator, id, "release");
    expect(await chain.escrow(id)).toMatchObject({ state: "released", approvedBy: "creator" });
  });

  it("settles a dispute by a split both sides signed, and by nothing less", async () => {
    // A new account's first passkey signs under rule 0.
    const passkeys = (kit: SmartAccountKit) => ({ passkeys: [{ id: kit.credentialId!, key: "", rule: 0 }] });
    const { id } = await start();
    await expect(offerSplit(creator, passkeys(creator), id, 6_000)).rejects.toThrow(/moved on/);
    await takeStep(creator, id, "deliver");
    await takeStep(brand, id, "dispute");
    const before = await cents(creator);

    const offer = await offerSplit(creator, passkeys(creator), id, 6_000);
    expect(readSplit(offer)).toMatchObject({ by: creator.contractId, contractId: id, creatorBps: 6_000 });
    const from = await payer();
    // The creator's signature is for 60%. It can't be used for less, and it can't stand in for the brand's.
    await expect(acceptSplit(brand, passkeys(brand), from, id, 5_000, offer)).rejects.toThrow(/can't be accepted/);
    await expect(acceptSplit(creator, passkeys(creator), from, id, 6_000, offer)).rejects.toThrow(/can't be accepted/);
    // An offer that has run out is refused by the network itself.
    const short = await offerSplit(creator, passkeys(creator), id, 6_500, 2);
    await wait(20);
    await expect(acceptSplit(brand, passkeys(brand), from, id, 6_500, short)).rejects.toThrow(/can't be accepted/);
    expect(await chain.escrow(id)).toMatchObject({ state: "disputed", heldCents: 2_000 });

    const tx = await acceptSplit(brand, passkeys(brand), from, id, 6_000, offer);
    expect(await chain.isStepOf(tx, id)).toBe(true);
    expect(await chain.escrow(id)).toMatchObject({ state: "settled", paidCents: 1_200, heldCents: 0 });
    expect((await cents(creator)) - before).toBeGreaterThanOrEqual(1_196); // $12 less 0.3%
    await expect(acceptSplit(brand, passkeys(brand), from, id, 6_000, offer)).rejects.toThrow(/moved on/);
    console.log("split", tx);
  });

  it("pays the kill fee by default when a dispute runs out", async () => {
    const { id } = await start({ disputeSecs: 5 });
    await takeStep(creator, id, "deliver");
    await takeStep(brand, id, "dispute");
    expect(await chain.escrow(id)).toMatchObject({ state: "disputed", disputedBy: "brand" });
    await wait(8);

    // Anyone may send the default, so anyone may send it badly on purpose. Leaving the creator's balance out of
    // the transaction makes paying them fail. The contract must not take that for an account it can't pay.
    const from = await payer();
    const tx = await (await dealTermsClient(from.publicKey())).apply_default({ escrow: id });
    const data = new SorobanDataBuilder(tx.simulationData.transactionData);
    const all = data.getReadWrite();
    const without = all.filter((k) => k.type !== "contractData" || JSON.stringify(scValToNative(k.contractData.key), (_, v) => (typeof v === "bigint" ? String(v) : v)) !== JSON.stringify(["Balance", creator.contractId]));
    expect(without).toHaveLength(all.length - 1);
    const bad = TransactionBuilder.cloneFrom(tx.built!, { fee: tx.built!.fee, networkPassphrase: NET.networkPassphrase, sorobanData: data.setReadWrite(without).build() }).build();
    bad.sign(from);
    const server = new rpc.Server(NET.rpcUrl);
    const sent = await server.sendTransaction(bad);
    expect((await server.pollTransaction(sent.hash, { attempts: 20 })).status).toBe("FAILED");
    expect(await chain.escrow(id)).toMatchObject({ state: "disputed", heldCents: 2_000 });

    await applyDefault(await payer(), id);
    expect(await chain.escrow(id)).toMatchObject({ state: "settled", paidCents: 500 });
  });

  // Runs last: by now the two accounts have finished a deal in every way the tests above end one.
  it("keeps a record that matches the deals behind it, on both sides", async () => {
    const [made, paid] = [(await chain.record(creator.contractId!)).creator, (await chain.record(brand.contractId!)).brand];
    // The contract counts as it goes. Counting its deals again by the same rules has to give the same answer.
    expect(made).toEqual({ ...creatorRecord(made.latest), latest: made.latest });
    expect(paid).toEqual({ ...brandRecord(paid.latest), latest: paid.latest });
    expect(made.latest.map((d) => d.contractId)).toEqual(paid.latest.map((d) => d.contractId));
    expect((await chain.record(brand.contractId!)).creator.deals).toBe(0);
    console.log("record", made.deals, "deals,", made.paidCents, "cents");
  });
});
