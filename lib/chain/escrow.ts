// The life of one deal's escrow, as a pure function. It mirrors the Deal Terms contract's rules so the
// app can show what each side may do next, and what an action will pay out, before anyone signs.
// It never moves money: the contract decides, and the app reads the result back from the chain.

export type Party = "brand" | "creator";

export type EscrowState = "unfunded" | "funded" | "delivered" | "approved" | "released";

export type Escrow = {
  state: EscrowState;
  amountCents: number;
  /** How long the brand has to review after delivery before the creator can approve instead. */
  reviewWindowSecs: number;
  deliveredAt: Date | null;
  /** Who gets what once the money leaves the escrow. */
  payout: { creatorCents: number; brandCents: number } | null;
};

export type EscrowEvent =
  | { type: "fund"; by: Party }
  | { type: "deliver"; by: Party }
  | { type: "approve"; by: Party }
  | { type: "release"; by: Party };

export class EscrowError extends Error {}

export function newEscrow(amountCents: number, reviewWindowSecs: number): Escrow {
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new EscrowError("The deal amount must be a positive number of cents.");
  if (!Number.isInteger(reviewWindowSecs) || reviewWindowSecs <= 0) throw new EscrowError("The review window must be a positive number of seconds.");
  return { state: "unfunded", amountCents, reviewWindowSecs, deliveredAt: null, payout: null };
}

/** When the creator may approve on the brand's behalf, or null before delivery. */
export const reviewEndsAt = (e: Escrow) => (e.deliveredAt ? new Date(e.deliveredAt.getTime() + e.reviewWindowSecs * 1000) : null);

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

    case "approve":
      if (e.state !== "funded" && e.state !== "delivered") refuse(e.state === "unfunded" ? "There's nothing to approve until the escrow is funded." : "The work is already approved.");
      if (ev.by === "creator") {
        // The creator approves only when the brand has stayed silent past the review window.
        const ends = reviewEndsAt(e);
        if (!ends) refuse("Mark delivery first. The review window starts then.");
        if (now < ends!) refuse("The brand's review window is still open.");
      }
      return { ...e, state: "approved" };

    case "release":
      if (ev.by !== "creator") refuse("The creator releases the payment to themselves.");
      if (e.state !== "approved") refuse("The payment is released after approval.");
      return { ...e, state: "released", payout: { creatorCents: e.amountCents, brandCents: 0 } };
  }
}
