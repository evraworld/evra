import { describe, expect, it } from "vitest";
import { EscrowError, newEscrow, nextEscrow, reviewEndsAt, type Escrow, type EscrowEvent } from "@/lib/chain/escrow";

const DAY = 86_400;
const t0 = new Date("2026-12-05T00:00:00Z");
const at = (secs: number) => new Date(t0.getTime() + secs * 1000);

const run = (events: [EscrowEvent, number][], e: Escrow = newEscrow(50_000, 3 * DAY)) => events.reduce((s, [ev, secs]) => nextEscrow(s, ev, at(secs)), e);

const funded = () => run([[{ type: "fund", by: "brand" }, 0]]);
const delivered = () => run([[{ type: "deliver", by: "creator" }, DAY]], funded());

describe("escrow: approval paths", () => {
  it("pays the creator in full when the brand approves", () => {
    const e = run([[{ type: "approve", by: "brand" }, 2 * DAY], [{ type: "release", by: "creator" }, 2 * DAY]], delivered());
    expect(e).toMatchObject({ state: "released", payout: { creatorCents: 50_000, brandCents: 0 } });
  });

  it("lets the brand approve before delivery is marked", () => {
    expect(nextEscrow(funded(), { type: "approve", by: "brand" }, at(1)).state).toBe("approved");
  });

  it("lets the creator approve once the review window has passed, not before", () => {
    const d = delivered();
    expect(reviewEndsAt(d)).toEqual(at(4 * DAY));
    expect(() => nextEscrow(d, { type: "approve", by: "creator" }, at(4 * DAY - 1))).toThrow(/still open/);
    expect(nextEscrow(d, { type: "approve", by: "creator" }, at(4 * DAY)).state).toBe("approved");
  });

  it("starts the review window only at delivery", () => {
    expect(reviewEndsAt(funded())).toBeNull();
    expect(() => nextEscrow(funded(), { type: "approve", by: "creator" }, at(30 * DAY))).toThrow(/Mark delivery first/);
  });
});

describe("escrow: refused moves", () => {
  const cases: [string, () => Escrow, EscrowEvent, RegExp][] = [
    ["creator funds", () => newEscrow(1, 1), { type: "fund", by: "creator" }, /Only the brand funds/],
    ["fund twice", funded, { type: "fund", by: "brand" }, /already funded/],
    ["deliver before funding", () => newEscrow(1, 1), { type: "deliver", by: "creator" }, /hasn't funded/],
    ["brand marks delivery", funded, { type: "deliver", by: "brand" }, /Only the creator marks/],
    ["deliver twice", delivered, { type: "deliver", by: "creator" }, /already marked/],
    ["approve unfunded", () => newEscrow(1, 1), { type: "approve", by: "brand" }, /nothing to approve/],
    ["release before approval", delivered, { type: "release", by: "creator" }, /after approval/],
    ["brand releases", () => nextEscrow(delivered(), { type: "approve", by: "brand" }, at(DAY)), { type: "release", by: "brand" }, /releases the payment to themselves/],
  ];
  it.each(cases)("refuses: %s", (_, from, ev, why) => {
    expect(() => nextEscrow(from(), ev, at(10 * DAY))).toThrow(EscrowError);
    expect(() => nextEscrow(from(), ev, at(10 * DAY))).toThrow(why);
  });

  it("refuses every move after release", () => {
    const done = run([[{ type: "approve", by: "brand" }, DAY], [{ type: "release", by: "creator" }, DAY]], delivered());
    for (const type of ["fund", "deliver", "approve", "release"] as const) {
      for (const by of ["brand", "creator"] as const) expect(() => nextEscrow(done, { type, by } as EscrowEvent, at(99 * DAY))).toThrow(EscrowError);
    }
  });

  it("refuses a bad amount or window", () => {
    expect(() => newEscrow(0, DAY)).toThrow(/positive/);
    expect(() => newEscrow(10.5, DAY)).toThrow(/positive/);
    expect(() => newEscrow(100, 0)).toThrow(/review window/);
  });

  it("never changes the escrow it was given", () => {
    const d = delivered();
    const copy = structuredClone(d);
    nextEscrow(d, { type: "approve", by: "brand" }, at(DAY));
    expect(d).toEqual(copy);
  });
});

describe("escrow: disputes", () => {
  const withFee = () => newEscrow(50_000, 3 * DAY, { disputeWindowSecs: 7 * DAY, killFeeCents: 10_000 });
  const fundedFee = () => run([[{ type: "fund", by: "brand" }, 0]], withFee());
  const deliveredFee = () => run([[{ type: "deliver", by: "creator" }, DAY]], fundedFee());
  const dispute = (from: Escrow, by: "brand" | "creator" = "brand") => nextEscrow(from, { type: "dispute", by }, at(2 * DAY));

  it("settles by a split both sides signed", () => {
    const e = nextEscrow(dispute(deliveredFee()), { type: "settle_split", creatorBps: 6_000, signedBy: ["creator", "brand"] }, at(3 * DAY));
    expect(e).toMatchObject({ state: "settled", payout: { creatorCents: 30_000, brandCents: 20_000 } });
  });

  it("rounds the creator's share down, so the brand gets the odd cent", () => {
    const e = nextEscrow(dispute(run([[{ type: "fund", by: "brand" }, 0]], newEscrow(333, DAY))), { type: "settle_split", creatorBps: 5_000, signedBy: ["brand", "creator"] }, at(3 * DAY));
    expect(e.payout).toEqual({ creatorCents: 166, brandCents: 167 });
  });

  it("refuses a split one side didn't sign, or out of range", () => {
    const d = dispute(deliveredFee(), "creator");
    expect(() => nextEscrow(d, { type: "settle_split", creatorBps: 10_000, signedBy: ["creator"] }, at(3 * DAY))).toThrow(/both/);
    expect(() => nextEscrow(d, { type: "settle_split", creatorBps: 10_001, signedBy: ["creator", "brand"] }, at(3 * DAY))).toThrow(/between 0% and 100%/);
    expect(() => nextEscrow(d, { type: "settle_split", creatorBps: 12.5, signedBy: ["creator", "brand"] }, at(3 * DAY))).toThrow(/between 0% and 100%/);
  });

  it("applies the default only after the deadline: kill fee once delivery was marked", () => {
    const d = dispute(deliveredFee());
    expect(() => nextEscrow(d, { type: "apply_default" }, at(9 * DAY - 1))).toThrow(/still open/);
    expect(nextEscrow(d, { type: "apply_default" }, at(9 * DAY))).toMatchObject({ state: "settled", payout: { creatorCents: 10_000, brandCents: 40_000 } });
  });

  it("refunds the brand in full by default when delivery was never marked", () => {
    expect(nextEscrow(dispute(fundedFee()), { type: "apply_default" }, at(30 * DAY))).toMatchObject({ state: "refunded", payout: { creatorCents: 0, brandCents: 50_000 } });
  });

  it("refuses disputes that come too early, twice or after approval", () => {
    expect(() => dispute(withFee())).toThrow(/nothing to dispute/);
    expect(() => dispute(dispute(fundedFee()))).toThrow(/already open/);
    expect(() => dispute(nextEscrow(deliveredFee(), { type: "approve", by: "brand" }, at(DAY)))).toThrow(/already approved/);
    expect(() => nextEscrow(fundedFee(), { type: "apply_default" }, at(30 * DAY))).toThrow(/only to an open dispute/);
    expect(() => nextEscrow(deliveredFee(), { type: "settle_split", creatorBps: 0, signedBy: ["brand", "creator"] }, at(DAY))).toThrow(/settles an open dispute/);
  });

  it("lets the brand dispute delivered work only inside the review window", () => {
    const late = (from: Escrow, by: "brand" | "creator", secs: number) => nextEscrow(from, { type: "dispute", by }, at(secs)).state;
    // Delivered on day 1 with three days to review.
    expect(late(deliveredFee(), "brand", 4 * DAY - 1)).toBe("disputed");
    expect(() => late(deliveredFee(), "brand", 4 * DAY)).toThrow(/review window is over/);
    expect(late(deliveredFee(), "creator", 4 * DAY)).toBe("disputed");
    expect(late(fundedFee(), "brand", 99 * DAY)).toBe("disputed");
  });

  it("stops the review window while the creator makes changes, and keeps the kill fee", () => {
    const terms = newEscrow(50_000, 3 * DAY, { killFeeCents: 10_000, changes: 1 });
    const ask = { type: "request_changes", by: "brand" } as const;
    const first = run([[{ type: "fund", by: "brand" }, 0], [{ type: "deliver", by: "creator" }, DAY]], terms);
    expect(() => nextEscrow(first, ask, at(4 * DAY))).toThrow(/review window is over/);
    expect(() => nextEscrow(first, { ...ask, by: "creator" }, at(2 * DAY))).toThrow(/Only the brand/);

    const changing = nextEscrow(first, ask, at(2 * DAY));
    expect(changing.state).toBe("funded");
    expect(() => nextEscrow(changing, { type: "approve", by: "creator" }, at(9 * DAY))).toThrow(/Mark delivery first/);
    const disputed = nextEscrow(changing, { type: "dispute", by: "brand" }, at(9 * DAY));
    expect(nextEscrow(disputed, { type: "apply_default" }, at(30 * DAY)).payout).toEqual({ creatorCents: 10_000, brandCents: 40_000 });

    const again = nextEscrow(changing, { type: "deliver", by: "creator" }, at(9 * DAY));
    expect(() => nextEscrow(again, ask, at(10 * DAY))).toThrow(/every change request/);
    expect(() => nextEscrow(again, { type: "approve", by: "creator" }, at(12 * DAY - 1))).toThrow(/still open/);
    expect(nextEscrow(again, { type: "approve", by: "creator" }, at(12 * DAY)).state).toBe("approved");
  });

  it("blocks approval and release while a dispute is open", () => {
    const d = dispute(deliveredFee());
    expect(() => nextEscrow(d, { type: "approve", by: "brand" }, at(3 * DAY))).toThrow(EscrowError);
    expect(() => nextEscrow(d, { type: "release", by: "creator" }, at(3 * DAY))).toThrow(EscrowError);
  });

  it("refuses a kill fee above the deal amount", () => {
    expect(() => newEscrow(100, DAY, { killFeeCents: 101 })).toThrow(/kill fee/);
  });
});
