import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { HttpError } from "@/lib/auth/guards";
import type { ChainAdapter, EscrowOnChain, EscrowStep } from "@/lib/chain";
import { accountsFor } from "@/lib/chain/accounts";
import { addressKind } from "@/lib/chain/address";
import { DISPUTE_WINDOW_SECS, EscrowError, nextEscrow, type ChainTerms } from "@/lib/chain/escrow";
import type { FundingPlan } from "@/lib/chain/device-deal";
import { formatMoney } from "@/lib/money";
import { brandName, notify, requireSide, type DealCtx } from "./access";
import { completeIfDone, currentTerms } from "./actions";
import { termsTotal } from "./terms";

// A deal backed by an escrow. The contract holds the money and the rules; the deal_escrows table mirrors
// where the deal has got to. The mirror changes in one place, `syncEscrow`, and only to what the chain says.
//
// On testnet each person's device signs and sends their step, then this server reads the result.
// On the simulated chain the server takes the step itself, then reads the result the same way.

type Row = typeof s.dealEscrows.$inferSelect;
export type { Row as EscrowRow };

/** Where someone pays from or is paid into: their smart account, or else the wallet they connected. */
const payAccount = async (db: DB, userId: string) => (await accountsFor(db, userId))[0]?.address ?? null;

/** Who would pay and who would be paid if the brand funded now; null for a side with no account yet. */
export async function escrowParties(db: DB, deal: { creatorId: string }, brandUserId: string) {
  const [from, to] = await Promise.all([payAccount(db, brandUserId), payAccount(db, deal.creatorId)]);
  return { from, to };
}

async function plan(db: DB, chain: ChainAdapter, ctx: DealCtx): Promise<FundingPlan> {
  requireSide(ctx, "brand");
  if (ctx.deal.status !== "agreed") throw new HttpError(409, "Both sides must agree the terms before the escrow is funded.");
  const { terms } = await currentTerms(db, ctx.deal);
  const amountCents = termsTotal(terms);
  const { from, to } = await escrowParties(db, ctx.deal, ctx.user.id);
  if (!from) throw new HttpError(409, "Set up your account first: Me, then Account and signers.");
  if (!to) throw new HttpError(409, "The creator hasn't set up an account to be paid into yet.");
  if (!(await chain.canReceive(to))) throw new HttpError(409, "The creator's wallet can't receive test USDC yet. They need to open Account and choose Get test funds, which sets it up.");
  // The whole of the last posting day counts, wherever the creator is up to UTC.
  const deliverBy = new Date(`${terms.postingWindow.end}T23:59:59Z`);
  if (deliverBy <= new Date()) throw new HttpError(409, "The last posting date in the terms has passed, so the escrow can't be funded.");
  return {
    dealId: ctx.deal.id,
    brand: from,
    creator: to,
    amountCents,
    terms: { reviewSecs: terms.reviewDays * 86_400, disputeSecs: DISPUTE_WINDOW_SECS, killFeeCents: Math.floor((amountCents * terms.killFeeBps) / 10_000), deliverBy, changes: terms.revisions },
  };
}

const termsOf = (r: Row): ChainTerms => ({ reviewSecs: r.reviewWindowSecs, disputeSecs: r.disputeWindowSecs, killFeeCents: r.killFeeCents, deliverBy: r.deliverBy, changes: r.changesAllowed });
const sameTerms = (a: ChainTerms, b: ChainTerms) =>
  a.reviewSecs === b.reviewSecs && a.disputeSecs === b.disputeSecs && a.killFeeCents === b.killFeeCents && a.changes === b.changes && Math.floor(a.deliverBy.getTime() / 1000) === Math.floor(b.deliverBy.getTime() / 1000);

/**
 * Settles which escrow a deal will use before any money moves, so two people funding at once, or one who
 * lost their connection, end up at the same contract, which can be funded only once. Without `contractId`
 * it answers with the escrow already prepared, or null when the device has to create one.
 */
export async function prepareEscrow(db: DB, chain: ChainAdapter, ctx: DealCtx, contractId?: string): Promise<{ contractId: string | null; plan: FundingPlan }> {
  const p = await plan(db, chain, ctx);
  if (contractId !== undefined && addressKind(contractId) !== "contract") throw new HttpError(400, "That isn't an escrow address.");
  const id = await db.transaction(async (tx) => {
    await tx.select({ id: s.deals.id }).from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    const [old] = await tx.select().from(s.dealEscrows).where(eq(s.dealEscrows.dealId, ctx.deal.id)).limit(1);
    if (old && old.state !== "unfunded") throw new HttpError(409, "This deal's escrow is already funded.");
    if (old) {
      const fits = old.funder === p.brand && old.receiver === p.creator && old.amountCents === p.amountCents && sameTerms(termsOf(old), p.terms);
      const paid = await chain.escrow(old.contractId);
      // Once the brand's own money is in it, this is the escrow. One a stranger paid into first is dropped, so nobody
      // can block a deal, and so is an empty one made for an account someone has since replaced.
      if (paid ? paid.funder === old.funder : fits) return old.contractId;
      await tx.delete(s.dealEscrows).where(eq(s.dealEscrows.id, old.id));
    }
    if (!contractId) return null;
    await tx.insert(s.dealEscrows).values({
      dealId: ctx.deal.id,
      contractId,
      funder: p.brand,
      receiver: p.creator,
      state: "unfunded",
      amountCents: p.amountCents,
      reviewWindowSecs: p.terms.reviewSecs,
      disputeWindowSecs: p.terms.disputeSecs,
      killFeeCents: p.terms.killFeeCents,
      deliverBy: p.terms.deliverBy,
      changesAllowed: p.terms.changes,
    });
    return contractId;
  });
  return { contractId: id, plan: p };
}

/** Funds the escrow on the simulated chain. On testnet the brand's device does it, then `syncEscrow` reads it. */
export async function fundDealEscrow(db: DB, chain: ChainAdapter, ctx: DealCtx) {
  const { contractId, plan: p } = await prepareEscrow(db, chain, ctx);
  if (contractId) return syncEscrow(db, chain, ctx);
  return db.transaction(async (tx) => {
    // Locking the deal row means a double click funds once, not twice.
    const [deal] = await tx.select().from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    if (deal.status !== "agreed") throw new HttpError(409, "This deal's escrow is already funded.");
    const made = await plain(() => chain.fundEscrow({ funder: p.brand, receiver: p.creator, amountCents: p.amountCents, dealRef: p.dealId, terms: p.terms }));
    await prepareEscrow(tx as unknown as DB, chain, ctx, made.contractId);
    return syncEscrow(tx as unknown as DB, chain, ctx, made.tx.hash);
  });
}

// The simulated chain's refusals are written for people ("Not enough test USDC…").
export async function plain<T>(run: () => Promise<T>) {
  try {
    return await run();
  } catch (e) {
    throw new HttpError(409, (e as Error).message);
  }
}

export const STEPS = ["deliver", "request_changes", "approve", "release", "dispute", "apply_default"] as const;
export type Step = (typeof STEPS)[number];
export type StepInput = { step: Step; note?: string; liveConfirmed?: boolean };

/** Runs the contract's rules, and turns a refusal into an answer for the person. */
export function allowed(rules: () => unknown) {
  try {
    rules();
  } catch (e) {
    if (e instanceof EscrowError) throw new HttpError(409, e.message);
    throw e;
  }
}

/** The account this person signs with on this escrow. Refuses someone who doesn't hold it: the contract wouldn't take their signature. */
export async function requireOwnAccount(db: DB, ctx: DealCtx, row: Row) {
  const signer = ctx.side === "brand" ? row.funder : row.receiver;
  if (!(await accountsFor(db, ctx.user.id)).some((a) => a.address === signer)) throw new HttpError(403, "This step has to be signed by the account the escrow was set up with.");
  return signer;
}

/** Everything a step needs that the contract can't check, plus the contract's own rules, before anyone signs. */
export async function checkStep(db: DB, chain: ChainAdapter, ctx: DealCtx, a: StepInput) {
  if (ctx.side === "staff" && a.step !== "apply_default") throw new HttpError(403, "Only the brand and the creator can move an escrow.");
  const row = await syncEscrow(db, chain, ctx);
  const event = (a.step === "apply_default" ? { type: a.step } : { type: a.step, by: ctx.side }) as EscrowStep;
  allowed(() => nextEscrow({ ...row, changesLeft: row.changesAllowed - row.changesAsked, payout: null }, event, new Date()));
  const signer = a.step === "apply_default" ? null : await requireOwnAccount(db, ctx, row);
  if (a.step === "deliver") {
    const [unsent] = await db.select({ id: s.milestones.id }).from(s.milestones).where(and(eq(s.milestones.dealId, ctx.deal.id), eq(s.milestones.status, "pending"))).limit(1);
    if (unsent) throw new HttpError(409, "Send your work on every step first. The brand needs something to review.");
  }
  if (a.step === "approve" && ctx.side === "brand" && !a.liveConfirmed) throw new HttpError(400, "Confirm the post is live and carries the disclosure before you approve.");
  if (a.step === "request_changes" && (a.note ?? "").trim().length < 3) throw new HttpError(400, "Say what should change.");
  if (a.step === "dispute" && (a.note ?? "").trim().length < 10) throw new HttpError(400, "Explain what went wrong in a sentence or two.");
  return { row, event, signer };
}

/** Takes a step on the simulated chain. */
export async function takeStep(db: DB, chain: ChainAdapter, ctx: DealCtx, a: StepInput) {
  const row = await db.transaction(async (tx) => {
    const inside = tx as unknown as DB;
    await tx.select({ id: s.deals.id }).from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    const { row, event } = await checkStep(inside, chain, ctx, a);
    const ref = await plain(() => chain.step(row.contractId, event));
    return syncEscrow(inside, chain, ctx, ref.hash);
  });
  await addNote(db, ctx, a);
  return row;
}

/** Reads the result of a step the person's device has just sent to testnet. */
export async function confirmStep(db: DB, chain: ChainAdapter, ctx: DealCtx, a: Partial<StepInput> & { tx: string }) {
  // The step must be a real transaction about this escrow. Another RPC node may need a moment to see it.
  const [row] = await db.select().from(s.dealEscrows).where(eq(s.dealEscrows.dealId, ctx.deal.id)).limit(1);
  if (!row) throw new HttpError(409, "This deal has no escrow.");
  for (let tries = 0; !(await chain.isStepOf(a.tx, row.contractId)); tries++) {
    if (tries === 4) throw new HttpError(409, "We can't see that step on testnet yet. Reload the page in a minute.");
    await new Promise((r) => setTimeout(r, 1_500));
  }
  const [seen] = await db.select({ id: s.dealEvents.id }).from(s.dealEvents).where(and(eq(s.dealEvents.dealId, ctx.deal.id), sql`${s.dealEvents.data}->>'txHash' = ${a.tx}`)).limit(1);
  const next = await syncEscrow(db, chain, ctx, a.tx);
  if (!seen) await addNote(db, ctx, a);
  return next;
}

async function addNote(db: DB, ctx: DealCtx, a: Partial<StepInput>) {
  const text = a.note?.trim().slice(0, 1000);
  if (text && (a.step === "request_changes" || a.step === "dispute")) await db.insert(s.dealComments).values({ dealId: ctx.deal.id, userId: ctx.user.id, body: text });
}

/**
 * Brings a deal in line with its escrow on chain. Safe to run at any time and by anyone: it takes nothing
 * from the caller except `txHash`, a link for the timeline that has already been checked.
 */
export async function syncEscrow(db: DB, chain: ChainAdapter, ctx: Pick<DealCtx, "deal"> & Partial<DealCtx>, txHash?: string): Promise<Row> {
  const told: Told[] = [];
  const row = await db.transaction(async (tx) => {
    const [deal] = await tx.select().from(s.deals).where(eq(s.deals.id, ctx.deal.id)).for("update");
    const [row] = await tx.select().from(s.dealEscrows).where(eq(s.dealEscrows.dealId, deal.id)).limit(1);
    if (!row) throw new HttpError(409, "This deal has no escrow.");
    const now = await chain.escrow(row.contractId);
    if (!now) {
      if (row.state === "unfunded") throw new HttpError(409, "The escrow isn't funded yet.");
      throw new HttpError(409, "This escrow is no longer on the test network, which Stellar wipes from time to time.");
    }
    // A brand's device chose the escrow and its terms. It counts only if it holds what both sides agreed.
    if (now.funder !== row.funder || now.receiver !== row.receiver || now.amountCents !== row.amountCents || !sameTerms(now.terms, termsOf(row))) {
      throw new HttpError(409, "This escrow doesn't match the terms both sides agreed.");
    }
    // A deal only moves forward, so an answer behind the record comes from a node that is catching up.
    if (progress(now) <= progress(row)) return row;

    const [next] = await tx
      .update(s.dealEscrows)
      .set({ state: now.state, deliveredAt: now.deliveredAt, disputedAt: now.disputedAt, changesAsked: now.changesAsked, paidCents: now.paidCents, updatedAt: new Date(), ...(row.state === "unfunded" ? { fundTx: txHash ?? null } : {}) })
      .where(eq(s.dealEscrows.id, row.id))
      .returning();
    const { kind, by } = await follow(tx as unknown as DB, deal, row, now, told);
    await tx.insert(s.dealEvents).values({ dealId: deal.id, actorId: by === ctx.side ? ctx.user!.id : null, actorKind: by, kind, data: { contractId: row.contractId, ...(txHash ? { txHash } : {}), amountCents: row.amountCents, ...(now.heldCents ? {} : { paidCents: now.paidCents }) } });
    return next;
  });
  for (const t of told) await notify(db, ctx.deal, t.to, t.what, t.more);
  return row;
}

/**
 * Brings every open escrow deal in line with the chain, for steps EVRA was never told about. Returns a line for
 * each deal that had moved or couldn't be read. Running it again changes nothing.
 * shortcut: one deal after another; read several at once when a run takes longer than the scheduler allows.
 */
export async function reconcileEscrows(db: DB, chain: ChainAdapter): Promise<string[]> {
  const open = await db
    .select({ was: s.dealEscrows, deal: s.deals })
    .from(s.dealEscrows)
    .innerJoin(s.deals, eq(s.deals.id, s.dealEscrows.dealId))
    .where(notInArray(s.dealEscrows.state, ["released", "settled", "refunded"]))
    .orderBy(asc(s.dealEscrows.createdAt));
  const found: string[] = [];
  for (const { was, deal } of open) {
    try {
      if (was.state === "unfunded" && !(await chain.escrow(was.contractId))) continue; // nobody has paid into it yet
      const now = await syncEscrow(db, chain, { deal });
      if (progress(now) > progress(was)) found.push(`${deal.id}: ${was.state} to ${now.state}`);
    } catch (e) {
      found.push(`${deal.id}: couldn't be checked (${(e as Error).message})`);
    }
  }
  for (const line of found) console.info(`[escrow] ${line}`);
  return found;
}

const ORDER = { unfunded: -1, funded: 0, delivered: 1, approved: 2, disputed: 2, released: 3, settled: 3, refunded: 3 };
/** How far a deal has got. Asking for changes goes back to "funded", but counts as a step forward. */
const progress = (e: Pick<Row, "state" | "changesAsked">) => (ORDER[e.state] < 0 ? -1 : e.changesAsked * 2 + ORDER[e.state]);

type Told = { to: "brand" | "creator"; what: string; more?: string };

/** What a new state on chain means for the deal, its steps and the people in it. */
async function follow(db: DB, deal: DealCtx["deal"], was: Row, now: EscrowOnChain, told: Told[]): Promise<{ kind: string; by: "brand" | "creator" | "system" }> {
  const set = (v: Partial<typeof s.deals.$inferInsert>) => db.update(s.deals).set({ ...v, updatedAt: new Date() }).where(eq(s.deals.id, deal.id));
  const close = (status: "released" | "resolved" | "refunded") => db.update(s.milestones).set({ status, reviewDueAt: null, releasedAt: status === "refunded" ? null : new Date() }).where(and(eq(s.milestones.dealId, deal.id), inArray(s.milestones.status, ["pending", "submitted", "disputed"])));
  const money = formatMoney(now.amountCents);
  const days = was.reviewWindowSecs / 86_400;
  if (was.state === "unfunded") await set({ status: "active", fundedAt: new Date() });
  switch (now.state) {
    case "funded":
      if (was.state !== "unfunded" && now.changesAsked > was.changesAsked) {
        const sent = await db.select().from(s.milestones).where(and(eq(s.milestones.dealId, deal.id), eq(s.milestones.status, "submitted")));
        for (const m of sent) await db.update(s.milestones).set({ status: "pending", revisionsUsed: m.revisionsUsed + 1, reviewDueAt: null }).where(eq(s.milestones.id, m.id));
        told.push({ to: "creator", what: `The brand asked for changes (${now.changesAsked} of ${now.terms.changes}). Send the new version, then mark it delivered again.` });
        return { kind: "changes_requested", by: "brand" };
      }
      const more = `Keep this email. The money is in the escrow ${was.contractId}. With that address you can act on this deal at ${process.env.APP_ORIGIN ?? "http://localhost:3000"}/recover, even if the rest of EVRA is down.`;
      told.push({ to: "creator", more, what: `${await brandName(db, deal.brandId)} put ${money} in escrow for this deal. Start the work: you're paid out of it when it's approved.` });
      told.push({ to: "brand", more, what: `You put ${money} in escrow for this deal.` });
      return { kind: "escrow_funded", by: "brand" };
    case "delivered":
      told.push({ to: "brand", what: `The work is delivered. You have ${days} ${days === 1 ? "day" : "days"} to review it in the Deal Room.` });
      return { kind: "delivery_marked", by: "creator" };
    case "approved":
      if (now.approvedBy === "brand") told.push({ to: "creator", what: `Your work is approved. Open the Deal Room to release ${money} to your account.` });
      else told.push({ to: "brand", what: "The review time ran out, so the creator approved the work and can now take the payment." });
      return { kind: "escrow_approved", by: now.approvedBy ?? "system" };
    case "released":
      await close("released");
      await completeIfDone(db, { ...deal, status: "active" });
      told.push({ to: "brand", what: `The creator was paid ${money} from the escrow. This deal is complete.` });
      return { kind: "escrow_released", by: "creator" };
    case "disputed":
      await set({ status: "disputed" });
      told.push({ to: now.disputedBy === "brand" ? "creator" : "brand", what: "A dispute was opened on this deal. The money stays in the escrow until it's settled." });
      return { kind: "disputed", by: now.disputedBy ?? "system" };
    case "settled":
    case "refunded": {
      await close(now.state === "settled" ? "resolved" : "refunded");
      await set({ status: now.state === "settled" ? "completed" : "cancelled" });
      const what = `The dispute is settled: ${formatMoney(now.paidCents)} to the creator and ${formatMoney(now.amountCents - now.paidCents)} back to the brand.`;
      told.push({ to: "creator", what }, { to: "brand", what });
      return { kind: now.state === "settled" ? "escrow_settled" : "escrow_refunded", by: "system" };
    }
  }
}
