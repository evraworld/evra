import { and, desc, eq, gt } from "drizzle-orm";
import type { DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import type { ChainAdapter } from "@/lib/chain";
import { OFFER_DAYS, nextEscrow, splitPayout, type Party } from "@/lib/chain/escrow";
import { formatMoney } from "@/lib/money";
import { notify, type DealCtx } from "./access";
import { allowed, plain, requireOwnAccount, syncEscrow, type EscrowRow } from "./escrow";

// Ending an escrow dispute by agreement. One side offers a split and signs their half of it; the other side
// accepts by adding theirs. The contract moves the money only with both, and nobody at EVRA can stand in.
//
// The server keeps the offered half so the other side's device can use it later. One half settles nothing,
// and `saveOffer` makes sure the server never holds two that fit together.

export type SplitOffer = typeof s.splitOffers.$inferSelect;

/** Offers that can still be accepted, newest first. */
export const liveOffers = (db: DB, dealId: string) =>
  db.select().from(s.splitOffers).where(and(eq(s.splitOffers.dealId, dealId), gt(s.splitOffers.expiresAt, new Date()))).orderBy(desc(s.splitOffers.createdAt));

function party(ctx: DealCtx): Party {
  if (ctx.side === "staff") throw new HttpError(403, "Only the brand and the creator can agree a split.");
  return ctx.side;
}

/** The deal's escrow, once the chain says a split could end it and this person is the one who has to sign. */
async function disputed(db: DB, chain: ChainAdapter, ctx: DealCtx, creatorBps: number): Promise<EscrowRow> {
  party(ctx);
  const row = await syncEscrow(db, chain, ctx);
  allowed(() => nextEscrow({ ...row, payout: null }, { type: "settle_split", creatorBps, signedBy: ["brand", "creator"] }, new Date()));
  await requireOwnAccount(db, ctx, row);
  return row;
}

/** Checks an offer before anyone signs it. */
export async function checkOffer(db: DB, chain: ChainAdapter, ctx: DealCtx, creatorBps: number) {
  const row = await disputed(db, chain, ctx, creatorBps);
  // Two halves that fit would let whoever holds both settle the deal, so agreeing is always done by accepting.
  if ((await liveOffers(db, ctx.deal.id)).some((o) => o.side !== ctx.side && o.creatorBps === creatorBps)) throw new HttpError(409, "The other side has already offered this split. Accept their offer instead.");
  return row;
}

/** Records an offer and tells the other side. On testnet `signed` is the half this person's device signed. */
export async function saveOffer(db: DB, chain: ChainAdapter, ctx: DealCtx, a: { creatorBps: number; signed?: string }) {
  const side = party(ctx);
  const { row, offer } = await db.transaction(async (tx) => {
    const inside = tx as unknown as DB;
    await tx.select({ id: s.deals.id }).from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    const row = await checkOffer(inside, chain, ctx, a.creatorBps);
    // On testnet the signature itself says how long it lasts.
    let expiresAt = new Date(Date.now() + OFFER_DAYS * 86_400_000);
    if (chain.deviceSigns) {
      // What the other side will be shown has to be what was signed: this account, this escrow, this share.
      const half = a.signed ? await chain.splitHalf(a.signed) : null;
      const mine = side === "brand" ? row.funder : row.receiver;
      if (!half || half.by !== mine || half.contractId !== row.contractId || half.creatorBps !== a.creatorBps) throw new HttpError(400, "That signature isn't for this split. Try again.");
      if (half.expiresAt <= new Date()) throw new HttpError(400, "That signature has already run out. Try again.");
      expiresAt = half.expiresAt;
    }
    // The same offer again only makes it last longer.
    await tx.delete(s.splitOffers).where(and(eq(s.splitOffers.dealId, ctx.deal.id), eq(s.splitOffers.side, side), eq(s.splitOffers.creatorBps, a.creatorBps)));
    const [offer] = await tx.insert(s.splitOffers).values({ dealId: ctx.deal.id, side, creatorBps: a.creatorBps, signed: chain.deviceSigns ? a.signed : null, expiresAt }).returning();
    await tx.insert(s.dealEvents).values({ dealId: ctx.deal.id, actorId: ctx.user.id, actorKind: side, kind: "split_offered", data: { creatorBps: a.creatorBps } });
    return { row, offer };
  });
  const { creatorCents, brandCents } = splitPayout(row.amountCents, a.creatorBps);
  await notify(db, ctx.deal, side === "brand" ? "creator" : "brand", `You have an offer to settle the dispute: ${formatMoney(creatorCents)} to the creator and ${formatMoney(brandCents)} back to the brand. Accept it or make your own in the Deal Room.`);
  return offer;
}

/** Checks that this person can accept an offer, and hands over the other side's half of it. */
export async function checkAccept(db: DB, chain: ChainAdapter, ctx: DealCtx, offerId: string) {
  const [offer] = await db.select().from(s.splitOffers).where(and(eq(s.splitOffers.id, offerId), eq(s.splitOffers.dealId, ctx.deal.id))).limit(1);
  if (!offer) throw new HttpError(404, "That offer doesn't exist.");
  if (offer.side === party(ctx)) throw new HttpError(403, "This is your own offer. The other side has to accept it.");
  if (offer.expiresAt <= new Date()) throw new HttpError(409, "This offer has run out. Ask for a new one, or make your own.");
  const row = await disputed(db, chain, ctx, offer.creatorBps);
  return { contractId: row.contractId, creatorBps: offer.creatorBps, signed: offer.signed, signer: ctx.side === "brand" ? row.funder : row.receiver };
}

/** Accepts an offer on the simulated chain. On testnet the device sends both halves, then `confirmStep` reads the result. */
export async function acceptOffer(db: DB, chain: ChainAdapter, ctx: DealCtx, offerId: string) {
  return db.transaction(async (tx) => {
    const inside = tx as unknown as DB;
    await tx.select({ id: s.deals.id }).from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    const { contractId, creatorBps } = await checkAccept(inside, chain, ctx, offerId);
    const ref = await plain(() => chain.step(contractId, { type: "settle_split", creatorBps, signedBy: ["brand", "creator"] }));
    return syncEscrow(inside, chain, ctx, ref.hash);
  });
}
