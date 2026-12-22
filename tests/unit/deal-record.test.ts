import { describe, expect, it } from "vitest";
import type { EscrowOnChain } from "@/lib/chain";
import { encodeAddress } from "@/lib/chain/address";
import { brandRecord, creatorRecord } from "@/lib/chain/record";
import { simulatedChain } from "@/lib/chain/simulated";

const address = (n: number) => encodeAddress("contract", new Uint8Array(32).fill(n));
const [BRAND, CREATOR, OTHER] = [address(1), address(2), address(3)];
const DAY = 86_400_000;

// Drives whole deals on a chain whose clock this test holds.
function world() {
  let now = new Date("2026-12-10T12:00:00Z");
  const chain = simulatedChain(() => now);
  const pass = (ms: number) => void (now = new Date(now.getTime() + ms));
  const fund = async (over: { funder?: string; receiver?: string; amountCents?: number } = {}) => {
    const funder = over.funder ?? BRAND;
    await chain.fundTestAccount(funder).catch(() => {}); // once per account
    const terms = { reviewSecs: 3 * 86_400, disputeSecs: 7 * 86_400, killFeeCents: 2_000, deliverBy: new Date(now.getTime() + 5 * DAY), changes: 1 };
    const { contractId } = await chain.fundEscrow({ funder, receiver: CREATOR, amountCents: 10_000, dealRef: "d", terms, ...over });
    return contractId;
  };
  const deliver = (id: string) => chain.step(id, { type: "deliver", by: "creator" });
  const approve = (id: string, by: "brand" | "creator" = "brand") => chain.step(id, { type: "approve", by });
  const release = (id: string) => chain.step(id, { type: "release", by: "creator" });
  const dispute = (id: string, by: "brand" | "creator") => chain.step(id, { type: "dispute", by });
  return { chain, pass, fund, deliver, approve, release, dispute };
}
const none = { creator: { deals: 0, completed: 0, paidCents: 0, delivered: 0, onTime: 0, firstTry: 0, disputed: 0 }, brand: { deals: 0, completed: 0, reviewed: 0, reviewSecs: 0, silent: 0, disputesOpened: 0 } };

describe("the deal record, for every way a deal can end", () => {
  it("counts an approved deal once it is paid, not before", async () => {
    const w = world();
    const id = await w.fund();
    await w.deliver(id);
    w.pass(3_600_000);
    await w.approve(id);
    expect(await w.chain.record(CREATOR)).toMatchObject({ creator: none.creator, brand: none.brand });
    await w.release(id);
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ deals: 1, completed: 1, paidCents: 10_000, delivered: 1, onTime: 1, firstTry: 1, disputed: 0 });
    expect((await w.chain.record(BRAND)).brand).toMatchObject({ deals: 1, completed: 1, reviewed: 1, reviewSecs: 3_600, silent: 0, disputesOpened: 0 });
  });

  it("keeps the two sides apart", async () => {
    const w = world();
    const id = await w.fund();
    await w.approve(id);
    await w.release(id);
    expect((await w.chain.record(CREATOR)).brand).toMatchObject(none.brand);
    expect((await w.chain.record(BRAND)).creator).toMatchObject(none.creator);
    expect(await w.chain.record(OTHER)).toMatchObject(none);
  });

  it("shows a brand that went silent, and doesn't call that a first-time approval", async () => {
    const w = world();
    const id = await w.fund();
    await w.deliver(id);
    w.pass(3 * DAY);
    await w.approve(id, "creator");
    await w.release(id);
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ completed: 1, firstTry: 0, paidCents: 10_000 });
    expect((await w.chain.record(BRAND)).brand).toMatchObject({ completed: 1, silent: 1, reviewed: 0, reviewSecs: 0 });
  });

  it("judges on-time by the first delivery and review time by the last", async () => {
    const w = world();
    const id = await w.fund();
    await w.deliver(id);
    await w.chain.step(id, { type: "request_changes", by: "brand" });
    w.pass(20 * DAY); // the changes come long after the delivery date
    await w.deliver(id);
    w.pass(7_200_000);
    await w.approve(id);
    await w.release(id);
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ onTime: 1, firstTry: 0 });
    expect((await w.chain.record(BRAND)).brand).toMatchObject({ reviewed: 1, reviewSecs: 7_200 });

    const late = await w.fund();
    w.pass(6 * DAY);
    await w.deliver(late);
    await w.approve(late);
    await w.release(late);
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ deals: 2, delivered: 2, onTime: 1, firstTry: 1 });
  });

  it("counts a split by what the creator got, and names who opened the dispute", async () => {
    const w = world();
    for (const by of ["brand", "creator"] as const) {
      const id = await w.fund();
      await w.deliver(id);
      await w.dispute(id, by);
      await w.chain.step(id, { type: "settle_split", creatorBps: 6_000, signedBy: ["brand", "creator"] });
    }
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ deals: 2, completed: 0, paidCents: 12_000, delivered: 2, disputed: 2 });
    expect((await w.chain.record(BRAND)).brand).toMatchObject({ deals: 2, completed: 0, disputesOpened: 1 });
  });

  it("counts both defaults: the kill fee after delivery, a full refund before it", async () => {
    const w = world();
    for (const delivered of [true, false]) {
      const id = await w.fund();
      if (delivered) await w.deliver(id);
      await w.dispute(id, "brand");
      w.pass(7 * DAY);
      await w.chain.step(id, { type: "apply_default" });
    }
    // The creator signed nothing in the second deal, so it is on the brand's record only.
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ deals: 1, completed: 0, paidCents: 2_000, delivered: 1, onTime: 1, disputed: 1 });
    expect((await w.chain.record(BRAND)).brand).toMatchObject({ deals: 2, disputesOpened: 2 });
  });

  it("lets nobody write on the record of a creator who never agreed", async () => {
    const w = world();
    const stranger = await w.fund({ funder: OTHER });
    await w.dispute(stranger, "brand");
    w.pass(7 * DAY);
    await w.chain.step(stranger, { type: "apply_default" });
    expect((await w.chain.record(CREATOR)).creator).toEqual({ ...none.creator, latest: [] });
    // One the creator disputed themselves is theirs: they signed that.
    const own = await w.fund();
    await w.dispute(own, "creator");
    w.pass(7 * DAY);
    await w.chain.step(own, { type: "apply_default" });
    expect((await w.chain.record(CREATOR)).creator).toMatchObject({ deals: 1, disputed: 1, delivered: 0, paidCents: 0 });
  });

  it("lists the latest deals, newest first, in the order they ended", async () => {
    const w = world();
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) ids.push(await w.fund({ amountCents: 3_000 + i }));
    const ended = [...ids].reverse(); // they end in the opposite order
    for (const id of ended) {
      await w.approve(id);
      await w.release(id);
    }
    const { creator } = await w.chain.record(CREATOR);
    expect(creator.deals).toBe(12);
    expect(creator.latest.map((d) => d.contractId)).toEqual([...ended].reverse().slice(0, 10));
  });

  it("is only counting: nobody's deals but the ones it is given", () => {
    expect(creatorRecord([])).toEqual(none.creator);
    expect(brandRecord([])).toEqual(none.brand);
    const open = { state: "funded", paidCents: 0 } as EscrowOnChain;
    expect(creatorRecord([open]).deals).toBe(0); // a deal that hasn't ended isn't on the record
    expect(brandRecord([open]).deals).toBe(0);
  });
});
