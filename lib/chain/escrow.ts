// The life of one deal's escrow, as a pure function. It mirrors the Deal Terms contract's rules so the
// app can show what each side may do next, and what an action will pay out, before anyone signs.
// It never moves money: the contract decides, and the app reads the result back from the chain.

export type Party = "brand" | "creator";

export type EscrowState = "unfunded" | "funded" | "delivered" | "approved" | "released" | "disputed" | "settled" | "refunded";

/** Whether a deal is over: the money has left the escrow and nothing can change any more. */
export const hasEnded = (state: EscrowState) => state === "released" || state === "settled" || state === "refunded";

/** How long a dispute stays open for a signed split before the default applies. */
export const DISPUTE_WINDOW_SECS = 7 * 86_400;

/** How long an offered split can be accepted. A signed offer can't be taken back, so it is shorter than a dispute, but it covers a weekend. */
export const OFFER_DAYS = 3;

/** A deal's terms as the contract holds them. `deliverBy` decides on-time delivery on the record, not the money. */
export type ChainTerms = { reviewSecs: number; disputeSecs: number; killFeeCents: number; deliverBy: Date; changes: number };

export type Escrow = {
  state: EscrowState;
  amountCents: number;
  /** How long the brand has to review after delivery before the creator can approve instead. */
  reviewWindowSecs: number;
  /** How long a dispute stays open before the default can be applied. */
  disputeWindowSecs: number;
  /** What the creator keeps by default if a dispute isn't settled and delivery was marked. */
  killFeeCents: number;
  /** How many more times the brand may ask for changes. None unless the terms say so. */
  changesLeft?: number;
  deliveredAt: Date | null;
  disputedAt: Date | null;
  /** Who gets what once the money leaves the escrow. */
  payout: { creatorCents: number; brandCents: number } | null;
};

export type EscrowEvent =
  | { type: "fund"; by: Party }
  | { type: "deliver"; by: Party }
  | { type: "request_changes"; by: Party }
  | { type: "approve"; by: Party }
  | { type: "release"; by: Party }
  | { type: "dispute"; by: Party }
  /** A split both sides signed. `creatorBps` is the creator's share in basis points. */
  | { type: "settle_split"; creatorBps: number; signedBy: Party[] }
  /** After the dispute deadline anyone can apply the default; it needs no one's signature. */
  | { type: "apply_default" };

export class EscrowError extends Error {}

export function newEscrow(amountCents: number, reviewWindowSecs: number, opts: { disputeWindowSecs?: number; killFeeCents?: number; changes?: number } = {}): Escrow {
  const { disputeWindowSecs = DISPUTE_WINDOW_SECS, killFeeCents = 0, changes = 0 } = opts;
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new EscrowError("The deal amount must be a positive number of cents.");
  if (!Number.isInteger(reviewWindowSecs) || reviewWindowSecs <= 0) throw new EscrowError("The review window must be a positive number of seconds.");
  if (!Number.isInteger(disputeWindowSecs) || disputeWindowSecs <= 0) throw new EscrowError("The dispute window must be a positive number of seconds.");
  if (!Number.isInteger(killFeeCents) || killFeeCents < 0 || killFeeCents > amountCents) throw new EscrowError("The kill fee must be between nothing and the deal amount.");
  return { state: "unfunded", amountCents, reviewWindowSecs, disputeWindowSecs, killFeeCents, changesLeft: changes, deliveredAt: null, disputedAt: null, payout: null };
}

/** When the creator may approve on the brand's behalf, or null before delivery. */
export const reviewEndsAt = (e: Pick<Escrow, "deliveredAt" | "reviewWindowSecs">) => (e.deliveredAt ? new Date(e.deliveredAt.getTime() + e.reviewWindowSecs * 1000) : null);

/** When anyone may apply the default to an open dispute, or null when there is none. */
export const disputeEndsAt = (e: Pick<Escrow, "state" | "disputedAt" | "disputeWindowSecs">) => (e.state === "disputed" && e.disputedAt ? new Date(e.disputedAt.getTime() + e.disputeWindowSecs * 1000) : null);

const split = (e: Pick<Escrow, "amountCents">, creatorCents: number) => ({ creatorCents, brandCents: e.amountCents - creatorCents });

/** What each side gets from a split, before Trustless Work's fee. The brand gets the odd cent, as in the contract. */
export const splitPayout = (amountCents: number, creatorBps: number) => split({ amountCents }, Math.floor((amountCents * creatorBps) / 10_000));

/** What the default pays: a full refund if delivery was never marked, otherwise the kill fee to the creator. */
export const defaultPayout = (e: Pick<Escrow, "amountCents" | "deliveredAt" | "killFeeCents">) => split(e, e.deliveredAt ? e.killFeeCents : 0);

const refuse = (why: string): never => {
  throw new EscrowError(why);
};

export function nextEscrow(e: Escrow, ev: EscrowEvent, now: Date): Escrow {
  switch (ev.type) {
    case "fund":
      if (ev.by !== "brand") refuse("Only the brand funds the escrow.");
      if (e.state !== "unfunded") refuse("The escrow is already funded.");
      return { ...e, state: "funded" };

    case "deliver":
      if (ev.by !== "creator") refuse("Only the creator marks delivery.");
      if (e.state !== "funded") refuse(e.state === "unfunded" ? "The brand hasn't funded the escrow yet." : "Delivery is already marked.");
      return { ...e, state: "delivered", deliveredAt: now };

    case "request_changes":
      if (ev.by !== "brand") refuse("Only the brand asks for changes.");
      if (e.state !== "delivered") refuse("There's no delivered work to change.");
      if (now >= reviewEndsAt(e)!) refuse("The review window is over, so you can't ask for changes any more.");
      if (!e.changesLeft) refuse("You've used every change request in the terms.");
      // The work still counts as delivered, so a dispute can't default to less than the kill fee.
      return { ...e, state: "funded", changesLeft: e.changesLeft! - 1 };

    case "approve":
      if (e.state !== "funded" && e.state !== "delivered") refuse(e.state === "unfunded" ? "There's nothing to approve until the escrow is funded." : "The work is already approved.");
      if (ev.by === "creator") {
        // The creator approves only when the brand has stayed silent past the review window.
        const ends = e.state === "delivered" ? reviewEndsAt(e) : null;
        if (!ends) refuse("Mark delivery first. The review window starts then.");
        if (now < ends!) refuse("The brand's review window is still open.");
      }
      return { ...e, state: "approved" };

    case "release":
      if (ev.by !== "creator") refuse("The creator releases the payment to themselves.");
      if (e.state !== "approved") refuse("The payment is released after approval.");
      return { ...e, state: "released", payout: split(e, e.amountCents) };

    case "dispute":
      if (e.state !== "funded" && e.state !== "delivered") refuse(e.state === "unfunded" ? "There's nothing to dispute until the escrow is funded." : e.state === "disputed" ? "A dispute is already open." : "The work is already approved, so it can't be disputed.");
      // A brand that stayed silent for the whole window can't dispute its way down to the kill fee.
      if (ev.by === "brand" && e.state === "delivered" && now >= reviewEndsAt(e)!) refuse("The review window is over, so the work can't be disputed any more.");
      return { ...e, state: "disputed", disputedAt: now };

    case "settle_split": {
      if (e.state !== "disputed") refuse("A split settles an open dispute.");
      if (!Number.isInteger(ev.creatorBps) || ev.creatorBps < 0 || ev.creatorBps > 10_000) refuse("A split is a share between 0% and 100%.");
      if (!ev.signedBy.includes("brand") || !ev.signedBy.includes("creator")) refuse("A split needs both the brand's and the creator's signature.");
      return { ...e, state: "settled", payout: splitPayout(e.amountCents, ev.creatorBps) };
    }

    case "apply_default": {
      const ends = disputeEndsAt(e);
      if (!ends) refuse("The default applies only to an open dispute.");
      if (now < ends!) refuse("The dispute is still open for a split both sides sign.");
      const payout = defaultPayout(e);
      return { ...e, state: payout.creatorCents === 0 ? "refunded" : "settled", payout };
    }
  }
}

const STEPS = ["deliver", "request_changes", "approve", "release", "dispute"] as const;

/** The steps each side of a deal could sign at this moment, by the rules above. A split isn't listed: it takes both. */
export function stepsNow(e: { amountCents: number; state: EscrowState; deliveredAt: Date | null; disputedAt: Date | null; changesAsked: number; terms: ChainTerms }, now: Date) {
  const rules: Escrow = { state: e.state, amountCents: e.amountCents, reviewWindowSecs: e.terms.reviewSecs, disputeWindowSecs: e.terms.disputeSecs, killFeeCents: e.terms.killFeeCents, changesLeft: e.terms.changes - e.changesAsked, deliveredAt: e.deliveredAt, disputedAt: e.disputedAt, payout: null };
  const allowed = (event: EscrowEvent) => {
    try {
      return !!nextEscrow(rules, event, now);
    } catch {
      return false;
    }
  };
  const of = (by: Party) => STEPS.filter((type) => allowed({ type, by }));
  return { brand: of("brand"), creator: of("creator"), anyone: allowed({ type: "apply_default" }) ? (["apply_default"] as const) : [] };
}
