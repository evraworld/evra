import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, type DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { findOrCreateUser } from "@/lib/users";
import { createDeal, defaultTerms } from "@/lib/deals/create";
import { approveTerms, autoReleaseDue, openDispute, startWork, submitWork } from "@/lib/deals/actions";
import { dealAccess } from "@/lib/deals/access";
import { escrowFor, fundDealEscrow, markDealDelivered } from "@/lib/deals/escrow";
import { reviewEndsAt } from "@/lib/chain/escrow";
import { encodeAddress } from "@/lib/chain/address";
import { linkAccount } from "@/lib/chain/accounts";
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
    await markDealDelivered(d.db, d.chain, await dealAccess(d.db, d.dealId, d.creator));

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
    await expect(markDealDelivered(d.db, d.chain, creator)).rejects.toMatchObject({ status: 409, message: /Send your work/ });
    await sendWork(d);
    await expect(markDealDelivered(d.db, d.chain, await dealAccess(d.db, d.dealId, d.owner))).rejects.toMatchObject({ status: 403 });
    const results = await Promise.allSettled([markDealDelivered(d.db, d.chain, creator), markDealDelivered(d.db, d.chain, creator)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("lets the brand dispute until the review window ends, and the creator after it too", async () => {
    const reason = { idx: 0, reason: "The reel is missing the product shot." };
    for (const [side, over, allowed] of [["owner", false, true], ["owner", true, false], ["creator", true, true]] as const) {
      const d = await fundedDeal();
      await sendWork(d);
      const row = await markDealDelivered(d.db, d.chain, await dealAccess(d.db, d.dealId, d.creator));
      if (over) await d.db.update(s.dealEscrows).set({ deliveredAt: new Date(Date.now() - row.reviewWindowSecs * 1000) }).where(eq(s.dealEscrows.id, row.id));
      const opened = openDispute(d.db, await dealAccess(d.db, d.dealId, d[side]), reason);
      if (allowed) await opened;
      else await expect(opened).rejects.toMatchObject({ status: 409, message: /review window is over/ });
      expect((await d.db.select().from(s.deals).where(eq(s.deals.id, d.dealId)))[0].status).toBe(allowed ? "disputed" : "active");
    }
  });

  it("needs an escrow", async () => {
    const d = await agreedDeal();
    await startWork(d.db, await dealAccess(d.db, d.dealId, d.owner));
    await sendWork(d);
    await expect(markDealDelivered(d.db, d.chain, await dealAccess(d.db, d.dealId, d.creator))).rejects.toMatchObject({ status: 409, message: /no escrow/ });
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
