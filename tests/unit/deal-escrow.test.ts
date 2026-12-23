import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { getDb, type DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { findOrCreateUser } from "@/lib/users";
import { createDeal, defaultTerms } from "@/lib/deals/create";
import { addComment, approveMilestone, approveTerms, autoReleaseDue, cancelDeal, openDispute, requestChanges, resolveDispute, startWork, submitWork } from "@/lib/deals/actions";
import { dealAccess, escrowFor } from "@/lib/deals/access";
import { checkStep, confirmStep, fundDealEscrow, prepareEscrow, syncEscrow, takeStep, type StepInput } from "@/lib/deals/escrow";
import { acceptOffer, checkAccept, checkOffer, liveOffers, saveOffer } from "@/lib/deals/split";
import { brandHome, creatorHome } from "@/lib/home";
import { brandRecords } from "@/lib/opportunities";
import type { ChainAdapter, EscrowOnChain } from "@/lib/chain";
import { DISPUTE_WINDOW_SECS, defaultPayout, reviewEndsAt } from "@/lib/chain/escrow";
import { encodeAddress } from "@/lib/chain/address";
import { linkAccount } from "@/lib/chain/accounts";
import { latestTo } from "@/lib/messages";
import { simulatedChain } from "@/lib/chain/simulated";

let n = 0;
async function user(db: DB, role: "creator" | "brand") {
  const { user: u } = await findOrCreateUser(db, `${role}${++n}@escrow.test`);
  await db.update(s.users).set({ role, onboardedAt: new Date() }).where(eq(s.users.id, u.id));
  return (await db.select().from(s.users).where(eq(s.users.id, u.id)))[0];
}
const smart = () => encodeAddress("contract", randomBytes(32));

// An agreed $500 deal; each side gets a smart account unless told otherwise.
async function agreedDeal(opts: { brandAccount?: boolean; creatorAccount?: boolean; fundBrand?: boolean } = {}) {
  const { brandAccount = true, creatorAccount = true, fundBrand = true } = opts;
  const db = await getDb();
  const chain = simulatedChain();
  const owner = await user(db, "brand");
  const creator = await user(db, "creator");
  const [brand] = await db.insert(s.brands).values({ name: `Brand ${n}` }).returning();
  await db.insert(s.brandMembers).values({ brandId: brand.id, userId: owner.id, role: "owner" });
  const brandAddr = brandAccount ? (await linkAccount(db, owner.id, { address: smart(), kind: "smart" })).address : null;
  const creatorAddr = creatorAccount ? (await linkAccount(db, creator.id, { address: smart(), kind: "smart" })).address : null;
  if (brandAddr && fundBrand) await chain.fundTestAccount(brandAddr);
  const d = await createDeal(db, { brandId: brand.id, creatorId: creator.id, title: "Deal", terms: defaultTerms({ totalCents: 50_000 }), proposedBy: owner.id, side: "brand" });
  await approveTerms(db, await dealAccess(db, d.id, owner));
  await approveTerms(db, await dealAccess(db, d.id, creator));
  return { db, chain, owner, creator, dealId: d.id, brandAddr, creatorAddr };
}

describe("funding a deal's escrow", () => {
  it("moves the brand's test USDC into an escrow and starts the work", async () => {
    const { db, chain, owner, dealId, brandAddr, creatorAddr } = await agreedDeal();
    const before = (await chain.balances(brandAddr!)).usdcCents;
    const row = await fundDealEscrow(db, chain, await dealAccess(db, dealId, owner));

    expect(row).toMatchObject({ state: "funded", amountCents: 50_000, funder: brandAddr, receiver: creatorAddr });
    expect(await chain.escrow(row.contractId)).toMatchObject({ heldCents: 50_000, funder: brandAddr, receiver: creatorAddr });
    expect((await chain.balances(brandAddr!)).usdcCents).toBe(before - 50_000);
    const [deal] = await db.select().from(s.deals).where(eq(s.deals.id, dealId));
    expect(deal.status).toBe("active");
    expect(deal.fundedAt).toBeInstanceOf(Date);
    const events = await db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, dealId));
    expect(events.find((e) => e.kind === "escrow_funded")?.data).toMatchObject({ contractId: row.contractId, txHash: row.fundTx, amountCents: 50_000 });
    expect(await escrowFor(db, dealId)).toEqual(row);
  });

  it("emails both sides the escrow's address, so they can reach the deal without EVRA", async () => {
    const { db, chain, owner, creator, dealId } = await agreedDeal();
    const { contractId } = await fundDealEscrow(db, chain, await dealAccess(db, dealId, owner));
    for (const u of [owner, creator]) {
      const [mail] = await latestTo(db, u.email);
      expect(mail.body).toContain(contractId);
      expect(mail.body).toContain("/recover");
      expect(mail.subject).not.toContain(contractId);
    }
  });

  it("funds once, even on a double click", async () => {
    const { db, chain, owner, dealId, brandAddr } = await agreedDeal();
    const ctx = await dealAccess(db, dealId, owner);
    const results = await Promise.allSettled([fundDealEscrow(db, chain, ctx), fundDealEscrow(db, chain, ctx)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await chain.balances(brandAddr!)).usdcCents).toBe(100_000 - 50_000);
  });

  it("is the brand's step, and only once terms are agreed", async () => {
    const { db, chain, creator, owner, dealId } = await agreedDeal();
    await expect(fundDealEscrow(db, chain, await dealAccess(db, dealId, creator))).rejects.toMatchObject({ status: 403 });
    await fundDealEscrow(db, chain, await dealAccess(db, dealId, owner));
    await expect(fundDealEscrow(db, chain, await dealAccess(db, dealId, owner))).rejects.toMatchObject({ status: 409 });
  });

  it("says what's missing: the brand's account, the creator's account, or test funds", async () => {
    const a = await agreedDeal({ brandAccount: false });
    await expect(fundDealEscrow(a.db, a.chain, await dealAccess(a.db, a.dealId, a.owner))).rejects.toMatchObject({ status: 409, message: /Set up your account/ });
    const b = await agreedDeal({ creatorAccount: false });
    await expect(fundDealEscrow(b.db, b.chain, await dealAccess(b.db, b.dealId, b.owner))).rejects.toMatchObject({ status: 409, message: /creator hasn't set up/ });
    const c = await agreedDeal({ fundBrand: false });
    await expect(fundDealEscrow(c.db, c.chain, await dealAccess(c.db, c.dealId, c.owner))).rejects.toMatchObject({ status: 409, message: /Not enough test USDC/ });
    expect(await escrowFor(c.db, c.dealId)).toBeNull();
    const [deal] = await c.db.select().from(s.deals).where(eq(s.deals.id, c.dealId));
    expect(deal.status).toBe("agreed");
  });
});

describe("marking delivery on an escrow deal", () => {
  async function fundedDeal() {
    const d = await agreedDeal();
    await fundDealEscrow(d.db, d.chain, await dealAccess(d.db, d.dealId, d.owner));
    return d;
  }
  async function sendWork(d: Awaited<ReturnType<typeof agreedDeal>>) {
    const steps = await d.db.select().from(s.milestones).where(eq(s.milestones.dealId, d.dealId));
    for (const m of steps) await submitWork(d.db, await dealAccess(d.db, d.dealId, d.creator), { idx: m.idx, url: "https://instagram.com/p/x", kind: "live" });
  }

  it("starts the review window at the chain's time, for the days in the terms", async () => {
    const d = await fundedDeal();
    await sendWork(d);
    await takeStep(d.db, d.chain, await dealAccess(d.db, d.dealId, d.creator), { step: "deliver" });

    const row = (await escrowFor(d.db, d.dealId))!;
    const onChain = (await d.chain.escrow(row.contractId))!;
    expect(row.state).toBe("delivered");
    expect(row.deliveredAt).toEqual(onChain.deliveredAt);
    const { reviewDays } = defaultTerms({ totalCents: 50_000 });
    expect(reviewEndsAt(row)!.getTime() - onChain.deliveredAt!.getTime()).toBe(reviewDays * 86_400_000);
    expect(onChain.heldCents).toBe(50_000);
    const events = await d.db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, d.dealId));
    expect(events.find((e) => e.kind === "delivery_marked")?.data).toMatchObject({ contractId: row.contractId, txHash: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  it("is the creator's step, after the work is sent, and only once", async () => {
    const d = await fundedDeal();
    const creator = await dealAccess(d.db, d.dealId, d.creator);
    await expect(takeStep(d.db, d.chain, creator, { step: "deliver" })).rejects.toMatchObject({ status: 409, message: /Send your work/ });
    await sendWork(d);
    await expect(takeStep(d.db, d.chain, await dealAccess(d.db, d.dealId, d.owner), { step: "deliver" })).rejects.toMatchObject({ status: 409, message: /Only the creator/ });
    const results = await Promise.allSettled([takeStep(d.db, d.chain, creator, { step: "deliver" }), takeStep(d.db, d.chain, creator, { step: "deliver" })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("needs an escrow", async () => {
    const d = await agreedDeal();
    await startWork(d.db, await dealAccess(d.db, d.dealId, d.owner));
    await sendWork(d);
    await expect(takeStep(d.db, d.chain, await dealAccess(d.db, d.dealId, d.creator), { step: "deliver" })).rejects.toMatchObject({ status: 409, message: /no escrow/ });
  });

  it("keeps one review clock: the job approves silent steps only on deals without an escrow", async () => {
    const direct = await agreedDeal();
    await startWork(direct.db, await dealAccess(direct.db, direct.dealId, direct.owner));
    await sendWork(direct);
    const backed = await fundedDeal();
    await sendWork(backed);
    const released = await autoReleaseDue(direct.db, new Date(Date.now() + 365 * 86_400_000));
    expect(released.some((r) => r.startsWith(direct.dealId))).toBe(true);
    expect(released.some((r) => r.startsWith(backed.dealId))).toBe(false);
  });
});

describe("a deal on its escrow, from delivery to payment", () => {
  const LIVE = "https://instagram.com/p/x";
  async function setup() {
    const d = await agreedDeal();
    await fundDealEscrow(d.db, d.chain, await dealAccess(d.db, d.dealId, d.owner));
    const as = async (side: "owner" | "creator") => dealAccess(d.db, d.dealId, d[side]);
    const send = async () => submitWork(d.db, await as("creator"), { idx: 0, url: LIVE, kind: "live" });
    const step = async (side: "owner" | "creator", a: StepInput) => takeStep(d.db, d.chain, await as(side), a);
    const deal = async () => (await d.db.select().from(s.deals).where(eq(s.deals.id, d.dealId)))[0];
    const milestones = async () => (await d.db.select().from(s.milestones).where(eq(s.milestones.dealId, d.dealId))).map((m) => m.status);
    const kinds = async () => (await d.db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, d.dealId))).map((e) => e.kind);
    const cents = async (a: string | null) => (await d.chain.balances(a!)).usdcCents;
    return { ...d, as, send, step, deal, milestones, kinds, cents };
  }
  const DELIVER: StepInput = { step: "deliver" };
  const APPROVE: StepInput = { step: "approve", liveConfirmed: true };

  it("pays the creator from the escrow and completes the deal", async () => {
    const d = await setup();
    await d.send();
    await d.step("creator", DELIVER);
    await expect(d.step("owner", { step: "approve" })).rejects.toMatchObject({ status: 400, message: /post is live/ });
    await d.step("owner", APPROVE);
    expect((await d.deal()).status).toBe("active");
    expect(await d.cents(d.creatorAddr)).toBe(0);
    await d.step("creator", { step: "release" });
    expect(await d.cents(d.creatorAddr)).toBe(50_000);
    expect((await d.deal()).status).toBe("completed");
    expect(await d.milestones()).toEqual(["released"]);
    expect(await escrowFor(d.db, d.dealId)).toMatchObject({ state: "released", paidCents: 50_000 });
    expect(await d.kinds()).toEqual(expect.arrayContaining(["escrow_funded", "delivery_marked", "escrow_approved", "escrow_released", "completed"]));
  });

  it("sends the work back for changes, with the reason in the messages, as often as the terms allow", async () => {
    const d = await setup();
    await d.send();
    await d.step("creator", DELIVER);
    await expect(d.step("owner", { step: "request_changes", note: " " })).rejects.toMatchObject({ status: 400 });
    await d.step("owner", { step: "request_changes", note: "Show the label." });
    expect(await d.milestones()).toEqual(["pending"]);
    expect((await d.db.select().from(s.dealComments).where(eq(s.dealComments.dealId, d.dealId))).map((c) => c.body)).toEqual(["Show the label."]);
    await expect(d.step("creator", DELIVER)).rejects.toMatchObject({ message: /Send your work/ });
    await d.send();
    await d.step("creator", DELIVER);
    await expect(d.step("owner", { step: "request_changes", note: "Once more." })).rejects.toMatchObject({ status: 409, message: /every change request/ });
  });

  it("holds the money in a dispute and refuses the default before the deadline", async () => {
    const d = await setup();
    await d.send();
    await d.step("creator", DELIVER);
    await expect(d.step("owner", { step: "dispute", note: "Bad" })).rejects.toMatchObject({ status: 400 });
    await d.step("owner", { step: "dispute", note: "The product isn't in the reel." });
    expect((await d.deal()).status).toBe("disputed");
    expect((await d.chain.escrow((await escrowFor(d.db, d.dealId))!.contractId))!.heldCents).toBe(50_000);
    await expect(d.step("creator", { step: "apply_default" })).rejects.toMatchObject({ status: 409, message: /still open/ });
  });

  it("settles by the default after the deadline", async () => {
    let now = new Date();
    const chain = simulatedChain(() => now);
    const d = await agreedDeal();
    await chain.fundTestAccount(d.brandAddr!);
    const as = (u: typeof d.owner) => dealAccess(d.db, d.dealId, u);
    const row = await fundDealEscrow(d.db, chain, await as(d.owner));
    await chain.step(row.contractId, { type: "deliver", by: "creator" });
    await chain.step(row.contractId, { type: "dispute", by: "brand" });
    now = new Date(now.getTime() + 8 * 86_400_000);
    await chain.step(row.contractId, { type: "apply_default" });
    // The app missed all three steps, and catches up in one read.
    expect(await syncEscrow(d.db, chain, await as(d.creator))).toMatchObject({ state: "settled", paidCents: 12_500 });
    expect((await d.db.select().from(s.deals).where(eq(s.deals.id, d.dealId)))[0].status).toBe("completed");
    expect((await chain.balances(d.creatorAddr!)).usdcCents).toBe(12_500);
  });

  it("refuses the off-chain ways to approve, change, dispute or cancel, which would leave the money behind", async () => {
    const d = await setup();
    await d.send();
    const refused = { status: 409, message: /held in an escrow/ };
    await expect(approveMilestone(d.db, await d.as("owner"), { idx: 0, liveConfirmed: true })).rejects.toMatchObject(refused);
    await expect(requestChanges(d.db, await d.as("owner"), { idx: 0, comment: "Change it." })).rejects.toMatchObject(refused);
    await expect(openDispute(d.db, await d.as("creator"), { idx: 0, reason: "They stopped answering me." })).rejects.toMatchObject(refused);
    await expect(cancelDeal(d.db, await d.as("owner"))).rejects.toMatchObject(refused);
  });

  it("lets each side take only its own steps", async () => {
    const d = await setup();
    await d.send();
    await expect(d.step("owner", DELIVER)).rejects.toMatchObject({ status: 409, message: /Only the creator/ });
    await d.step("creator", DELIVER);
    await expect(d.step("creator", { step: "approve" })).rejects.toMatchObject({ status: 409, message: /still open/ });
    await expect(checkStep(d.db, d.chain, { ...(await d.as("owner")), side: "staff" }, APPROVE)).rejects.toMatchObject({ status: 403 });
  });
});

describe("a deal whose steps are signed on people's own devices", () => {
  // The server only reads this chain. `device` moves it the way a person's device would.
  async function setup() {
    const d = await agreedDeal();
    const device = d.chain;
    const chain: ChainAdapter = { ...device, deviceSigns: true, fundEscrow: () => Promise.reject(new Error("The server can't sign.")), step: () => Promise.reject(new Error("The server can't sign.")) };
    const owner = await dealAccess(d.db, d.dealId, d.owner);
    const { plan } = await prepareEscrow(d.db, chain, owner);
    const pay = (over: Partial<Parameters<ChainAdapter["fundEscrow"]>[0]> = {}) => device.fundEscrow({ funder: plan.brand, receiver: plan.creator, amountCents: plan.amountCents, dealRef: d.dealId, terms: plan.terms, ...over });
    return { ...d, chain, device, owner, plan, pay };
  }

  it("lets a deal set up with a wallet stay in the wallet when its owner makes a smart account later", async () => {
    const d = await agreedDeal({ creatorAccount: false });
    const wallet = encodeAddress("account", randomBytes(32));
    await linkAccount(d.db, d.creator.id, { address: wallet, kind: "wallet" });
    const chain: ChainAdapter = { ...d.chain, deviceSigns: true };
    const owner = await dealAccess(d.db, d.dealId, d.owner);
    const { plan } = await prepareEscrow(d.db, chain, owner);
    expect(plan.creator).toBe(wallet);
    const { contractId } = await d.chain.fundEscrow({ funder: plan.brand, receiver: wallet, amountCents: plan.amountCents, dealRef: d.dealId, terms: plan.terms });
    await prepareEscrow(d.db, chain, owner, contractId);
    await syncEscrow(d.db, chain, owner);
    await linkAccount(d.db, d.creator.id, { address: smart(), kind: "smart" });
    await submitWork(d.db, await dealAccess(d.db, d.dealId, d.creator), { idx: 0, url: "https://instagram.com/p/x", kind: "live" });
    expect(await checkStep(d.db, chain, await dealAccess(d.db, d.dealId, d.creator), { step: "deliver" })).toMatchObject({ signer: wallet });
  });

  it("won't set up an escrow for a creator whose account can't receive the money", async () => {
    const d = await agreedDeal();
    const chain: ChainAdapter = { ...d.chain, deviceSigns: true, canReceive: async (a) => a !== d.creatorAddr };
    await expect(prepareEscrow(d.db, chain, await dealAccess(d.db, d.dealId, d.owner))).rejects.toMatchObject({ status: 409, message: /can't receive test USDC yet/ });
  });

  it("records the funding only after reading it from the chain", async () => {
    const d = await setup();
    // Whatever is in the plan goes on a public ledger for good, so what the deal is about stays out of it.
    expect(Object.keys(d.plan).sort()).toEqual(["amountCents", "brand", "creator", "dealId", "terms"]);
    expect(d.plan).toMatchObject({ brand: d.brandAddr, creator: d.creatorAddr, amountCents: 50_000, terms: { changes: 1, killFeeCents: 12_500, reviewSecs: 5 * 86_400 } });
    const empty = smart();
    expect((await prepareEscrow(d.db, d.chain, d.owner, empty)).contractId).toBe(empty);
    await expect(syncEscrow(d.db, d.chain, d.owner)).rejects.toMatchObject({ status: 409, message: /isn't funded yet/ });
    expect(await escrowFor(d.db, d.dealId)).toBeNull();
    expect((await dealAccess(d.db, d.dealId, d.owner.user)).deal.status).toBe("agreed");
  });

  it("keeps the first escrow it is given, so two people funding at once can't pay twice", async () => {
    const d = await setup();
    const [first, second] = [smart(), smart()];
    await prepareEscrow(d.db, d.chain, d.owner, first);
    expect((await prepareEscrow(d.db, d.chain, d.owner, second)).contractId).toBe(first);
    expect((await prepareEscrow(d.db, d.chain, d.owner)).contractId).toBe(first);
  });

  // An escrow's address is public before it is funded, so anyone could pay in first with a deal of their own.
  it("moves on to a new escrow when a stranger pays into this one first, so nobody can block a deal", async () => {
    const d = await setup();
    const stranger = smart();
    await d.device.fundTestAccount(stranger);
    const taken = await d.pay({ funder: stranger });
    await prepareEscrow(d.db, d.chain, d.owner, taken.contractId);
    expect((await prepareEscrow(d.db, d.chain, d.owner)).contractId).toBeNull();
    const own = await d.pay();
    expect((await prepareEscrow(d.db, d.chain, d.owner, own.contractId)).contractId).toBe(own.contractId);
    expect(await syncEscrow(d.db, d.chain, d.owner)).toMatchObject({ state: "funded", contractId: own.contractId });
  });

  it("finds the money after a lost connection, and links the transaction when there is one", async () => {
    const d = await setup();
    const { contractId, tx } = await d.pay();
    await prepareEscrow(d.db, d.chain, d.owner, contractId);
    expect(await syncEscrow(d.db, d.chain, d.owner)).toMatchObject({ state: "funded", fundTx: null });
    const e = await setup();
    const paid = await e.pay();
    await prepareEscrow(e.db, e.chain, e.owner, paid.contractId);
    expect(await confirmStep(e.db, e.chain, e.owner, { tx: paid.tx.hash })).toMatchObject({ state: "funded", fundTx: paid.tx.hash });
    expect(tx.hash).not.toBe(paid.tx.hash);
  });

  it("refuses an escrow that doesn't hold what both sides agreed", async () => {
    for (const over of [{ amountCents: 20_000 }, { terms: "fee" }, { terms: "review" }, { terms: "date" }, { receiver: smart() }] as const) {
      const d = await setup();
      const t = d.plan.terms;
      const terms = !("terms" in over) ? t : over.terms === "fee" ? { ...t, killFeeCents: 0 } : over.terms === "review" ? { ...t, reviewSecs: 365 * 86_400 } : { ...t, deliverBy: new Date(Date.now() + 60_000) };
      const { contractId } = await d.pay({ ...over, terms, amountCents: "amountCents" in over ? over.amountCents : d.plan.amountCents });
      await prepareEscrow(d.db, d.chain, d.owner, contractId);
      await expect(syncEscrow(d.db, d.chain, d.owner)).rejects.toMatchObject({ status: 409, message: /doesn't match the terms/ });
      expect(await escrowFor(d.db, d.dealId)).toBeNull();
    }
  });

  it("ignores a network node that is behind, and never takes a deal backwards", async () => {
    const d = await setup();
    const { contractId } = await d.pay();
    await prepareEscrow(d.db, d.chain, d.owner, contractId);
    const old = (await d.chain.escrow(contractId)) as EscrowOnChain;
    await d.device.step(contractId, { type: "deliver", by: "creator" });
    await syncEscrow(d.db, d.chain, d.owner);
    expect(await syncEscrow(d.db, { ...d.chain, escrow: async () => old }, d.owner)).toMatchObject({ state: "delivered" });
  });

  it("records one step once, with its note, however often the browser reports it", async () => {
    const d = await setup();
    const { contractId } = await d.pay();
    await prepareEscrow(d.db, d.chain, d.owner, contractId);
    await syncEscrow(d.db, d.chain, d.owner);
    const { hash: tx } = await d.device.step(contractId, { type: "dispute", by: "brand" });
    const owner = await dealAccess(d.db, d.dealId, d.owner.user);
    const told = { step: "dispute", note: "The creator never started.", tx } as const;
    await confirmStep(d.db, d.chain, owner, told);
    await confirmStep(d.db, d.chain, owner, told);
    expect(await d.db.select().from(s.dealComments).where(eq(s.dealComments.dealId, d.dealId))).toHaveLength(1);
    const events = await d.db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, d.dealId));
    expect(events.filter((e) => e.kind === "disputed")).toMatchObject([{ actorKind: "brand", data: { txHash: tx } }]);
  });

  it("doesn't believe a transaction about something else", async () => {
    const [d, other] = [await setup(), await setup()];
    const { contractId } = await d.pay();
    await prepareEscrow(d.db, d.chain, d.owner, contractId);
    const { tx } = await other.pay();
    await expect(confirmStep(d.db, d.chain, d.owner, { tx: tx.hash })).rejects.toMatchObject({ status: 409, message: /can't see that step/ });
  }, 20_000);
});

// Stellar wipes its test network a few times a year. docs/FAILURE_AND_RECOVERY.md has the operator run this file then.
describe("after Stellar wipes its test network", () => {
  const cleanUp = async (db: DB) => {
    for (const statement of readFileSync("scripts/after-testnet-reset.sql", "utf8").split(";").filter((q) => /\w/.test(q.replace(/--.*/g, "")))) await db.execute(sql.raw(statement));
  };

  it.each(["funded", "disputed"] as const)("lets both sides of a %s deal make new accounts and fund it again", async (state) => {
    const d = await agreedDeal();
    const as = (side: "owner" | "creator") => dealAccess(d.db, d.dealId, d[side]);
    await fundDealEscrow(d.db, d.chain, await as("owner"));
    if (state === "disputed") await takeStep(d.db, d.chain, await as("owner"), { step: "dispute", note: "The creator never started." });
    const wiped = simulatedChain();
    await expect(syncEscrow(d.db, wiped, await as("owner"))).rejects.toMatchObject({ status: 409, message: /no longer on the test network/ });

    await cleanUp(d.db);
    const brand = await linkAccount(d.db, d.owner.id, { address: smart(), kind: "smart" });
    await linkAccount(d.db, d.creator.id, { address: smart(), kind: "smart" });
    await wiped.fundTestAccount(brand.address);
    expect(await fundDealEscrow(d.db, wiped, await as("owner"))).toMatchObject({ state: "funded", funder: brand.address });
    expect((await as("owner")).deal.status).toBe("active");
  });

  it("keeps the history of deals that had ended", async () => {
    const d = await agreedDeal();
    const as = (side: "owner" | "creator") => dealAccess(d.db, d.dealId, d[side]);
    await fundDealEscrow(d.db, d.chain, await as("owner"));
    await takeStep(d.db, d.chain, await as("owner"), { step: "approve", liveConfirmed: true });
    await takeStep(d.db, d.chain, await as("creator"), { step: "release" });
    await cleanUp(d.db);
    expect(await escrowFor(d.db, d.dealId)).toMatchObject({ state: "released", paidCents: 50_000 });
    expect((await as("owner")).deal.status).toBe("completed");
  });
});

// A $500 deal whose brand opened a dispute after delivery.
async function disputedDeal() {
  const d = await agreedDeal();
  const as = (side: "owner" | "creator") => dealAccess(d.db, d.dealId, d[side]);
  await fundDealEscrow(d.db, d.chain, await as("owner"));
  await submitWork(d.db, await as("creator"), { idx: 0, url: "https://instagram.com/p/x", kind: "live" });
  await takeStep(d.db, d.chain, await as("creator"), { step: "deliver" });
  await takeStep(d.db, d.chain, await as("owner"), { step: "dispute", note: "The product isn't in the reel." });
  const { contractId } = (await escrowFor(d.db, d.dealId))!;
  return { ...d, as, contractId };
}

describe("when the time to agree is over", () => {
  // A disputed $500 deal on a chain whose clock this test holds.
  async function overdue(delivered: boolean) {
    let now = new Date();
    const chain = simulatedChain(() => now);
    const d = await agreedDeal();
    await chain.fundTestAccount(d.brandAddr!);
    const as = (u: typeof d.owner) => dealAccess(d.db, d.dealId, u);
    const row = await fundDealEscrow(d.db, chain, await as(d.owner));
    if (delivered) await chain.step(row.contractId, { type: "deliver", by: "creator" });
    await chain.step(row.contractId, { type: "dispute", by: "brand" });
    const disputed = await syncEscrow(d.db, chain, await as(d.owner));
    now = new Date(now.getTime() + DISPUTE_WINDOW_SECS * 1000);
    vi.useFakeTimers({ now, toFake: ["Date"] });
    return { ...d, chain, as, disputed };
  }
  afterEach(() => void vi.useRealTimers());

  it("pays exactly what the page said the default would be", async () => {
    for (const delivered of [true, false]) {
      const d = await overdue(delivered);
      const shown = defaultPayout(d.disputed);
      expect(shown).toEqual(delivered ? { creatorCents: 12_500, brandCents: 37_500 } : { creatorCents: 0, brandCents: 50_000 });
      const before = (await d.chain.balances(d.brandAddr!)).usdcCents;
      await takeStep(d.db, d.chain, await d.as(d.owner), { step: "apply_default" });
      expect((await d.chain.balances(d.creatorAddr!)).usdcCents).toBe(shown.creatorCents);
      expect((await d.chain.balances(d.brandAddr!)).usdcCents - before).toBe(shown.brandCents);
      vi.useRealTimers();
    }
  });

  it("lets anyone who can open the deal settle it, which is all EVRA's own staff can do", async () => {
    const d = await overdue(true);
    const staff = { ...(await d.as(d.owner)), side: "staff" as const };
    await expect(takeStep(d.db, d.chain, staff, { step: "approve", liveConfirmed: true })).rejects.toMatchObject({ status: 403 });
    await takeStep(d.db, d.chain, staff, { step: "apply_default" });
    expect(await escrowFor(d.db, d.dealId)).toMatchObject({ state: "settled", paidCents: 12_500 });
  });
});

describe("ending a dispute by a split both sides agree", () => {
  it("moves nothing until the other side accepts, then exactly what was offered", async () => {
    const d = await disputedDeal();
    const offer = await saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000 });
    expect((await d.chain.escrow(d.contractId))!).toMatchObject({ state: "disputed", heldCents: 50_000 });

    await acceptOffer(d.db, d.chain, await d.as("owner"), offer.id);
    expect(await escrowFor(d.db, d.dealId)).toMatchObject({ state: "settled", paidCents: 30_000 });
    expect((await d.chain.balances(d.creatorAddr!)).usdcCents).toBe(30_000);
    expect((await d.chain.balances(d.brandAddr!)).usdcCents).toBe(100_000 - 50_000 + 20_000);
    expect((await d.as("owner")).deal.status).toBe("completed");
    expect((await d.db.select().from(s.milestones).where(eq(s.milestones.dealId, d.dealId))).map((m) => m.status)).toEqual(["resolved"]);
    const events = await d.db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, d.dealId));
    expect(events.find((e) => e.kind === "split_offered")).toMatchObject({ actorKind: "creator", data: { creatorBps: 6_000 } });
    expect(events.find((e) => e.kind === "escrow_settled")?.data.txHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is accepted only by the other side, on its own deal, while it lasts", async () => {
    const [d, other] = [await disputedDeal(), await disputedDeal()];
    const offer = await saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000 });
    await expect(acceptOffer(d.db, d.chain, await d.as("creator"), offer.id)).rejects.toMatchObject({ status: 403, message: /your own offer/ });
    await expect(acceptOffer(d.db, d.chain, { ...(await d.as("owner")), side: "staff" }, offer.id)).rejects.toMatchObject({ status: 403 });
    await expect(acceptOffer(other.db, other.chain, await other.as("owner"), offer.id)).rejects.toMatchObject({ status: 404 });
    await d.db.update(s.splitOffers).set({ expiresAt: new Date(Date.now() - 1_000) }).where(eq(s.splitOffers.id, offer.id));
    await expect(acceptOffer(d.db, d.chain, await d.as("owner"), offer.id)).rejects.toMatchObject({ status: 409, message: /run out/ });
    expect(await liveOffers(d.db, d.dealId)).toEqual([]);
    expect((await d.chain.escrow(d.contractId))!.state).toBe("disputed");
  });

  it("needs an open dispute and a real share", async () => {
    const d = await agreedDeal();
    const owner = async () => dealAccess(d.db, d.dealId, d.owner);
    await fundDealEscrow(d.db, d.chain, await owner());
    await expect(saveOffer(d.db, d.chain, await owner(), { creatorBps: 5_000 })).rejects.toMatchObject({ status: 409, message: /open dispute/ });
    const e = await disputedDeal();
    await expect(saveOffer(e.db, e.chain, await e.as("owner"), { creatorBps: 10_001 })).rejects.toMatchObject({ status: 409, message: /between 0% and 100%/ });
    const offer = await saveOffer(e.db, e.chain, await e.as("owner"), { creatorBps: 0 });
    await acceptOffer(e.db, e.chain, await e.as("creator"), offer.id);
    await expect(saveOffer(e.db, e.chain, await e.as("owner"), { creatorBps: 5_000 })).rejects.toMatchObject({ status: 409 });
  });

  it("keeps every offer that can still be accepted, and lets both sides make their own", async () => {
    const d = await disputedDeal();
    for (const [side, creatorBps] of [["creator", 8_000], ["owner", 4_000], ["creator", 7_000], ["creator", 8_000]] as const) await saveOffer(d.db, d.chain, await d.as(side), { creatorBps });
    // The creator's 80% was offered twice, and counts once.
    expect((await liveOffers(d.db, d.dealId)).map((o) => [o.side, o.creatorBps])).toEqual([["creator", 8_000], ["creator", 7_000], ["brand", 4_000]]);
  });

  it("never holds two halves that fit together", async () => {
    const d = await disputedDeal();
    await saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000 });
    await expect(checkOffer(d.db, d.chain, await d.as("owner"), 6_000)).rejects.toMatchObject({ status: 409, message: /Accept their offer/ });
    await expect(saveOffer(d.db, d.chain, await d.as("owner"), { creatorBps: 6_000 })).rejects.toMatchObject({ status: 409 });
    expect(await liveOffers(d.db, d.dealId)).toHaveLength(1);
  });

  it("leaves staff no way to decide it", async () => {
    const d = await disputedDeal();
    const [dispute] = await d.db.insert(s.disputes).values({ dealId: d.dealId, milestoneIdx: 0, openedBy: d.owner.id, reason: "Left over from before the escrow." }).returning();
    await expect(resolveDispute(d.db, d.owner, dispute.id, 5_000)).rejects.toMatchObject({ status: 409, message: /held in an escrow/ });
    await expect(saveOffer(d.db, d.chain, { ...(await d.as("owner")), side: "staff" }, { creatorBps: 5_000 })).rejects.toMatchObject({ status: 403 });
  });
});

it("passes on a long message, even one that is shortened in the middle of an emoji", async () => {
  const { db, owner, creator, dealId } = await agreedDeal();
  await addComment(db, await dealAccess(db, dealId, owner), `${"a".repeat(139)}😀 and more`);
  expect((await latestTo(db, creator.email))[0].body).toContain(`${"a".repeat(139)}😀`);
});

describe("what the rest of the app says about a disputed escrow", () => {
  const seen = async (d: Awaited<ReturnType<typeof disputedDeal>>) => {
    const { brandId } = (await d.as("owner")).deal;
    const [brand, creator, records] = await Promise.all([brandHome(d.db, brandId), creatorHome(d.db, d.creator.id), brandRecords(d.db, [brandId])]);
    return { held: brand.lockedCents, released: brand.releasedCents, paid: creator.paidThisWeekCents, disputes: records.get(brandId)!.disputes, daysToPay: records.get(brandId)!.medianDaysToRelease };
  };

  it("counts what a split really paid, not the whole deal", async () => {
    const d = await disputedDeal();
    expect(await seen(d)).toMatchObject({ held: 50_000, released: 0, paid: 0 });
    const offer = await saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000 });
    await acceptOffer(d.db, d.chain, await d.as("owner"), offer.id);
    expect(await seen(d)).toMatchObject({ held: 0, released: 30_000, paid: 30_000 });
  });

  it("counts a deal paid in full from its escrow once", async () => {
    const d = await agreedDeal();
    const as = (side: "owner" | "creator") => dealAccess(d.db, d.dealId, d[side]);
    await fundDealEscrow(d.db, d.chain, await as("owner"));
    await submitWork(d.db, await as("creator"), { idx: 0, url: "https://instagram.com/p/x", kind: "live" });
    await takeStep(d.db, d.chain, await as("creator"), { step: "deliver" });
    await takeStep(d.db, d.chain, await as("owner"), { step: "approve", liveConfirmed: true });
    await takeStep(d.db, d.chain, await as("creator"), { step: "release" });
    const { brandId } = (await as("owner")).deal;
    expect((await brandHome(d.db, brandId)).releasedCents).toBe(50_000);
    expect((await creatorHome(d.db, d.creator.id)).paidThisWeekCents).toBe(50_000);
    expect((await brandRecords(d.db, [brandId])).get(brandId)).toMatchObject({ completed: 1, disputes: 0 });
  });

  it("doesn't call a brand with an escrow dispute dispute-free, or a refund a payment", async () => {
    const d = await disputedDeal();
    expect((await seen(d)).disputes).toBe(1);
    const offer = await saveOffer(d.db, d.chain, await d.as("owner"), { creatorBps: 0 });
    await acceptOffer(d.db, d.chain, await d.as("creator"), offer.id);
    expect(await seen(d)).toMatchObject({ released: 0, paid: 0, disputes: 1 });

    let now = new Date();
    const chain = simulatedChain(() => now);
    const e = await agreedDeal();
    await chain.fundTestAccount(e.brandAddr!);
    const owner = await dealAccess(e.db, e.dealId, e.owner);
    const { contractId } = await fundDealEscrow(e.db, chain, owner);
    await chain.step(contractId, { type: "dispute", by: "brand" });
    now = new Date(now.getTime() + 8 * 86_400_000);
    await chain.step(contractId, { type: "apply_default" });
    expect(await syncEscrow(e.db, chain, owner)).toMatchObject({ state: "refunded" });
    expect((await brandRecords(e.db, [owner.deal.brandId])).get(owner.deal.brandId)).toMatchObject({ disputes: 1, medianDaysToRelease: null });
  });
});

describe("a split signed on people's own devices", () => {
  const until = new Date(Date.now() + 2 * 86_400_000);
  // `half` is what the signature really says, whatever the browser claims.
  async function setup(over: Partial<NonNullable<Awaited<ReturnType<ChainAdapter["splitHalf"]>>>> | null = {}) {
    const d = await disputedDeal();
    const half = over && { by: d.creatorAddr!, contractId: d.contractId, creatorBps: 6_000, expiresAt: until, ...over };
    const chain: ChainAdapter = { ...d.chain, deviceSigns: true, splitHalf: async () => half, step: () => Promise.reject(new Error("The server can't sign.")) };
    return { ...d, chain };
  }

  it("keeps the half that was signed, and hands it only to the side that has to add theirs", async () => {
    const d = await setup();
    const offer = await saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000, signed: "half" });
    expect(offer).toMatchObject({ signed: "half", expiresAt: until });
    expect(await checkAccept(d.db, d.chain, await d.as("owner"), offer.id)).toEqual({ contractId: d.contractId, creatorBps: 6_000, signed: "half", signer: d.brandAddr });
    await expect(checkAccept(d.db, d.chain, await d.as("creator"), offer.id)).rejects.toMatchObject({ status: 403 });
    await expect(acceptOffer(d.db, d.chain, await d.as("owner"), offer.id)).rejects.toThrow(/can't sign/);
  });

  it("refuses a signature that says anything other than what the other side would be shown", async () => {
    for (const over of [null, { by: smart() }, { contractId: smart() }, { creatorBps: 9_000 }, { expiresAt: new Date(Date.now() - 1_000) }]) {
      const d = await setup(over);
      await expect(saveOffer(d.db, d.chain, await d.as("creator"), { creatorBps: 6_000, signed: "half" })).rejects.toMatchObject({ status: 400 });
      expect(await liveOffers(d.db, d.dealId)).toEqual([]);
    }
    const unsigned = await setup();
    await expect(saveOffer(unsigned.db, unsigned.chain, await unsigned.as("creator"), { creatorBps: 6_000 })).rejects.toMatchObject({ status: 400 });
  });
});
