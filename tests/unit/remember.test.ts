import { describe, expect, it } from "vitest";
import { remember } from "@/lib/remember";

describe("remember", () => {
  it("reads once for everyone who asks within the time, then again", async () => {
    let [now, reads] = [0, 0];
    const get = remember(1_000, async (key) => `${key}${++reads}`, () => now);
    expect(await Promise.all([get("a"), get("a"), get("b")])).toEqual(["a1", "a1", "b2"]);
    now = 999;
    expect(await get("a")).toBe("a1");
    now = 1_000;
    expect(await get("a")).toBe("a3");
  });

  it("doesn't keep a failure", async () => {
    let fail = true;
    const get = remember(1_000, async () => (fail ? Promise.reject(new Error("busy")) : "ok"), () => 0);
    await expect(get("a")).rejects.toThrow("busy");
    fail = false;
    expect(await get("a")).toBe("ok");
  });

  it("never holds more than it is told to", async () => {
    let reads = 0;
    const get = remember(1_000, async () => ++reads, () => 0, 2);
    for (const key of ["a", "b", "c"]) await get(key);
    expect(await get("a")).toBe(4); // dropped to make room, so read again
  });
});
