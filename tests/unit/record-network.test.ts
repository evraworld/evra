import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeAddress } from "@/lib/chain/address";
import { stellarChain } from "@/lib/chain/stellar";

// The testnet adapter with the network cut off. A record that couldn't be read must never look like a clean one.
describe("reading a record when Stellar doesn't answer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says so, instead of showing an account with no deals", async () => {
    const calls = vi.fn(() => Promise.reject(new TypeError("fetch failed")));
    vi.stubGlobal("fetch", calls);
    const chain = stellarChain();
    const who = encodeAddress("contract", new Uint8Array(32).fill(9));
    await expect(chain.record(who)).rejects.toMatchObject({ status: 503, message: /didn't answer/ });
    const tried = calls.mock.calls.length;
    expect(tried).toBeGreaterThan(0);
    // The failure isn't remembered, so the next visitor tries again.
    await expect(chain.record(who)).rejects.toMatchObject({ status: 503 });
    expect(calls.mock.calls.length).toBeGreaterThan(tried);
  }, 20_000);
});
