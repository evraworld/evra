import { and, eq } from "drizzle-orm";
import type { DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import type { ChainAdapter } from "@/lib/chain";
import { accountsFor } from "@/lib/chain/accounts";
import { EscrowError, newEscrow, nextEscrow } from "@/lib/chain/escrow";
import { formatMoney } from "@/lib/money";
import { brandName, notify, requireSide, type DealCtx } from "./access";
import { currentTerms } from "./actions";
import { termsTotal } from "./terms";

// A deal backed by an escrow: the brand's test USDC goes into a single-release contract when work
// starts, and the creator is paid out of it. The chain holds the money; this table mirrors its state.

/** Where someone pays from or is paid into: their smart account, else their connected wallet. */
async function payAccount(db: DB, userId: string) {
  const accounts = await accountsFor(db, userId);
  return accounts.find((a) => a.kind === "smart") ?? accounts[0] ?? null;
}

/** Who would pay and who would be paid if the brand funded now; null for a side with no account yet. */
export async function escrowParties(db: DB, deal: { creatorId: string }, brandUserId: string) {
  const [from, to] = await Promise.all([payAccount(db, brandUserId), payAccount(db, deal.creatorId)]);
  return { from: from?.address ?? null, to: to?.address ?? null };
}

export async function escrowFor(db: DB, dealId: string) {
  const [row] = await db.select().from(s.dealEscrows).where(eq(s.dealEscrows.dealId, dealId)).limit(1);
  return row ?? null;
}

export async function fundDealEscrow(db: DB, chain: ChainAdapter, ctx: DealCtx) {
  requireSide(ctx, "brand");
  if (ctx.deal.status !== "agreed") throw new HttpError(409, "Both sides must agree the terms before the escrow is funded.");
  const t = await currentTerms(db, ctx.deal);
  const amountCents = termsTotal(t.terms);
  const from = await payAccount(db, ctx.user.id);
  if (!from) throw new HttpError(409, "Set up your account first: Me, then Account and signers.");
  const to = await payAccount(db, ctx.deal.creatorId);
  if (!to) throw new HttpError(409, "The creator hasn't set up an account to be paid into yet.");

  // The state machine checks the deal's numbers before anything is signed.
  let escrow;
  try {
    escrow = nextEscrow(newEscrow(amountCents, t.terms.reviewDays * 86_400, { killFeeCents: Math.floor((amountCents * t.terms.killFeeBps) / 10_000) }), { type: "fund", by: "brand" }, new Date());
  } catch (e) {
    if (e instanceof EscrowError) throw new HttpError(400, e.message);
    throw e;
  }

  const funded = await db.transaction(async (tx) => {
    // Locking the deal row means a double click funds once, not twice.
    const [deal] = await tx.select().from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    if (deal.status !== "agreed") throw new HttpError(409, "Both sides must agree the terms before the escrow is funded.");
    const [existing] = await tx.select({ id: s.dealEscrows.id }).from(s.dealEscrows).where(eq(s.dealEscrows.dealId, deal.id)).limit(1);
    if (existing) throw new HttpError(409, "This deal's escrow is already funded.");

    let onChain;
    try {
      onChain = await chain.fundEscrow({ funder: from.address, receiver: to.address, amountCents, dealRef: deal.id });
    } catch (e) {
      // The adapter's refusals are written for people ("Not enough test USDC…").
      throw new HttpError(409, (e as Error).message);
    }
    const [row] = await tx
      .insert(s.dealEscrows)
      .values({ dealId: deal.id, contractId: onChain.contractId, funder: from.address, receiver: to.address, state: escrow.state, amountCents, reviewWindowSecs: escrow.reviewWindowSecs, disputeWindowSecs: escrow.disputeWindowSecs, killFeeCents: escrow.killFeeCents, fundTx: onChain.tx.hash })
      .returning();
    await tx.update(s.deals).set({ status: "active", fundedAt: new Date(), updatedAt: new Date() }).where(eq(s.deals.id, deal.id));
    await tx.insert(s.dealEvents).values({ dealId: deal.id, actorId: ctx.user.id, actorKind: "brand", kind: "escrow_funded", data: { contractId: onChain.contractId, txHash: onChain.tx.hash, amountCents } });
    return row;
  });

  await notify(db, ctx.deal, "creator", `${await brandName(db, ctx.deal.brandId)} put ${formatMoney(amountCents)} in escrow for this deal. Start the work: you're paid out of it when it's approved.`);
  return funded;
}

/** The creator says the work is delivered, on chain. The brand's review window runs from that moment. */
export async function markDealDelivered(db: DB, chain: ChainAdapter, ctx: DealCtx) {
  requireSide(ctx, "creator");
  const row = await db.transaction(async (tx) => {
    // Locking the deal row means a double click marks delivery once, not twice.
    const [deal] = await tx.select().from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    if (deal.status !== "active") throw new HttpError(409, "Delivery can be marked while the work is in progress.");
    const [escrow] = await tx.select().from(s.dealEscrows).where(eq(s.dealEscrows.dealId, deal.id)).limit(1);
    if (!escrow) throw new HttpError(409, "This deal has no escrow. Send your work and the brand reviews it.");
    const [unsent] = await tx.select({ id: s.milestones.id }).from(s.milestones).where(and(eq(s.milestones.dealId, deal.id), eq(s.milestones.status, "pending"))).limit(1);
    if (unsent) throw new HttpError(409, "Send your work on every step first. The brand needs something to review.");

    let state;
    try {
      state = nextEscrow({ ...escrow, payout: null }, { type: "deliver", by: "creator" }, new Date()).state;
    } catch (e) {
      if (e instanceof EscrowError) throw new HttpError(409, e.message);
      throw e;
    }
    let ref;
    try {
      ref = await chain.markDelivered(escrow.contractId);
    } catch (e) {
      throw new HttpError(409, (e as Error).message);
    }
    // The chain's time, not ours: the contract counts the review window from it.
    const [next] = await tx.update(s.dealEscrows).set({ state, deliveredAt: ref.at, updatedAt: new Date() }).where(eq(s.dealEscrows.id, escrow.id)).returning();
    await tx.update(s.deals).set({ updatedAt: new Date() }).where(eq(s.deals.id, deal.id));
    await tx.insert(s.dealEvents).values({ dealId: deal.id, actorId: ctx.user.id, actorKind: "creator", kind: "delivery_marked", data: { contractId: escrow.contractId, txHash: ref.hash } });
    return next;
  });
  const days = row.reviewWindowSecs / 86_400;
  await notify(db, ctx.deal, "brand", `The work is delivered. You have ${days} ${days === 1 ? "day" : "days"} to review it in the Deal Room.`);
  return row;
}
