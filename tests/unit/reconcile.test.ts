import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, type DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import type { ChainAdapter } from "@/lib/chain";
import { linkAccount } from "@/lib/chain/accounts";
import { encodeAddress } from "@/lib/chain/address";
import { simulatedChain } from "@/lib/chain/simulated";
import { dealAccess, escrowFor } from "@/lib/deals/access";
import { approveTerms } from "@/lib/deals/actions";
import { createDeal, defaultTerms } from "@/lib/deals/create";
import { prepareEscrow, reconcileEscrows, syncEscrow } from "@/lib/deals/escrow";
import { findOrCreateUser } from "@/lib/users";

let n = 0;
const smart = () => encodeAddress("contract", randomBytes(32));

// A deal whose escrow is moved on chain by people's own devices. EVRA hears about it only by looking.
async function onChainDeal(db: DB, device: ChainAdapter, chain: ChainAdapter) {
  const make = async (role: "brand" | "creator") => {
    const { user } = await findOrCreateUser(db, `${role}${++n}@reconcile.test`);
    return (await db.update(s.users).set({ role, onboardedAt: new Date() }).where(eq(s.users.id, user.id)).returning())[0];
  };
  const [owner, creator] = [await make("brand"), await make("creator")];
  const [brand] = await db.insert(s.brands).values({ name: `Brand ${n}` }).returning();
  await db.insert(s.brandMembers).values({ brandId: brand.id, userId: owner.id, role: "owner" });
  const { address } = await linkAccount(db, owner.id, { address: smart(), kind: "smart" });
  await linkAccount(db, creator.id, { address: smart(), kind: "smart" });
  await device.fundTestAccount(address);
  const d = await createDeal(db, { brandId: brand.id, creatorId: creator.id, title: "Deal", terms: defaultTerms({ totalCents: 50_000 }), proposedBy: owner.id, side: "brand" });
  for (const u of [owner, creator]) await approveTerms(db, await dealAccess(db, d.id, u));
  const ctx = () => dealAccess(db, d.id, owner);
  const { plan } = await prepareEscrow(db, chain, await ctx());
  const { contractId } = await device.fundEscrow({ funder: plan.brand, receiver: plan.creator, amountCents: plan.amountCents, dealRef: d.id, terms: plan.terms });
  await prepareEscrow(db, chain, await ctx(), contractId);
  const events = async () => (await db.select().from(s.dealEvents).where(eq(s.dealEvents.dealId, d.id))).map((e) => e.kind);
  return { id: d.id, contractId, ctx, events };
}

describe("the job that keeps escrow deals in step with the chain", () => {
  let db: DB, device: ChainAdapter, chain: ChainAdapter;
  beforeEach(async () => {
    db = await getDb();
    await db.delete(s.dealEscrows);
    device = simulatedChain();
    chain = { ...device, deviceSigns: true };
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("finds what people did while EVRA wasn't told, says so, and changes nothing the second time", async () => {
    const d = await onChainDeal(db, device, chain);
    // The brand paid and the connection dropped. Then the creator delivered from their own device.
    await device.step(d.contractId, { type: "deliver", by: "creator" });
    expect(await reconcileEscrows(db, chain)).toEqual([`${d.id}: unfunded to delivered`]);
    expect(await escrowFor(db, d.id)).toMatchObject({ state: "delivered" });
    expect((await d.ctx()).deal.status).toBe("active");
    const before = await d.events();
    expect(await reconcileEscrows(db, chain)).toEqual([]);
    expect(await d.events()).toEqual(before);
    expect(vi.mocked(console.info).mock.calls.flat().join()).toContain("unfunded to delivered");
  });

  it("carries on past a deal it can't read", async () => {
    const [bad, good] = [await onChainDeal(db, device, chain), await onChainDeal(db, device, chain)];
    for (const d of [bad, good]) await syncEscrow(db, chain, await d.ctx());
    for (const d of [bad, good]) await device.step(d.contractId, { type: "deliver", by: "creator" });
    const flaky: ChainAdapter = { ...chain, escrow: async (id) => (id === bad.contractId ? Promise.reject(new Error("busy")) : chain.escrow(id)) };
    expect(await reconcileEscrows(db, flaky)).toEqual([`${bad.id}: couldn't be checked (busy)`, `${good.id}: funded to delivered`]);
  });

  it("leaves alone a deal that is over, and one nobody has paid for yet", async () => {
    const over = await onChainDeal(db, device, chain);
    await device.step(over.contractId, { type: "approve", by: "brand" });
    await device.step(over.contractId, { type: "release", by: "creator" });
    await reconcileEscrows(db, chain);
    const unpaid = await onChainDeal(db, device, chain);
    await db.update(s.dealEscrows).set({ contractId: smart() }).where(eq(s.dealEscrows.dealId, unpaid.id));
    const reads = vi.fn(chain.escrow);
    expect(await reconcileEscrows(db, { ...chain, escrow: reads })).toEqual([]);
    expect(reads).toHaveBeenCalledTimes(1); // only the unpaid one
  });
});
