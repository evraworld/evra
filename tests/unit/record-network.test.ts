import { rpc } from "@stellar/stellar-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeAddress } from "@/lib/chain/address";
import { submit } from "@/lib/chain/deal-contract";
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

describe("when the network drops a call now and then", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks a second time", async () => {
    const chain = stellarChain();
    const who = encodeAddress("contract", new Uint8Array(32).fill(9));
    const asked: string[] = [];
    // The first call for each kind of question is dropped. After that the answer is always "nothing there".
    vi.stubGlobal("fetch", async (_: unknown, { body }: { body: string }) => {
      const { id, method } = JSON.parse(body);
      asked.push(method);
      if (asked.indexOf(method) === asked.length - 1) throw new TypeError("fetch failed");
      return Response.json({ jsonrpc: "2.0", id, result: { status: "NOT_FOUND", entries: [], error: "nothing there", latestLedger: 1 } });
    });
    await expect(chain.balances(who)).resolves.toEqual({ xlm: "0.0000000", usdcCents: 0 });
    await expect(chain.isStepOf("0".repeat(64), who)).resolves.toBe(false);
    await expect(chain.account(who)).resolves.toBeNull();
    expect(asked.filter((m) => m === "getLedgerEntries").length).toBeGreaterThan(1);
  });

  it("doesn't call a step failed that went through", async () => {
    const server = new rpc.Server("https://node.test");
    vi.spyOn(server, "sendTransaction").mockResolvedValue({ hash: "abc", status: "PENDING" } as never);
    const look = vi.spyOn(server, "getTransaction");
    const dropped = new TypeError("fetch failed");
    look.mockRejectedValueOnce(dropped).mockRejectedValueOnce(dropped).mockResolvedValueOnce({ status: "NOT_FOUND" } as never).mockResolvedValueOnce({ status: "SUCCESS" } as never);
    expect(await submit(server, {} as never, "not confirmed")).toBe("abc");
    // One the network turned down is still a failure, and is said to be one at once.
    look.mockClear().mockResolvedValue({ status: "FAILED" } as never);
    await expect(submit(server, {} as never, "not confirmed")).rejects.toThrow("not confirmed");
    expect(look).toHaveBeenCalledTimes(1);
  });
});
