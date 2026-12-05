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
