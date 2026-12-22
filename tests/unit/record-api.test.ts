import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/record/[address]/route";
import { getChain } from "@/lib/chain";
import { encodeAddress } from "@/lib/chain/address";

const address = (n: number) => encodeAddress("contract", new Uint8Array(32).fill(n));
const get = (a: string) => GET(new Request(`http://localhost/api/record/${a}`), { params: Promise.resolve({ address: a }) });

describe("the public record endpoint", () => {
  it("answers anyone, from any site, with both sides of an address", async () => {
    const [brand, creator] = [address(41), address(42)];
    const chain = await getChain();
    await chain.fundTestAccount(brand);
    const { contractId } = await chain.fundEscrow({ funder: brand, receiver: creator, amountCents: 20_000, dealRef: "d", terms: { reviewSecs: 60, disputeSecs: 60, killFeeCents: 0, deliverBy: new Date("2099-01-01"), changes: 0 } });
    await chain.step(contractId, { type: "approve", by: "brand" });
    await chain.step(contractId, { type: "release", by: "creator" });

    const res = await get(creator);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(await res.json()).toMatchObject({ address: creator, network: "testnet", creator: { deals: 1, paidCents: 20_000, latest: [{ contractId, funder: brand, state: "released" }] }, brand: { deals: 0, latest: [] } });
  });

  it("says zero for an address with no deals, and refuses what isn't an address", async () => {
    expect(await (await get(address(43))).json()).toMatchObject({ creator: { deals: 0 }, brand: { deals: 0 } });
    for (const bad of ["me", address(43).slice(0, -1) + "A", "SBGWSG6BTNCKCOB3DIFBGCVMUPQFYPA2G4O34RMTB343OYPXU5DJDVMN"]) expect((await get(bad)).status).toBe(404);
  });
});
