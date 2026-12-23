import { expect, it, vi } from "vitest";
import { offered } from "@/lib/chain/stellar-wallet";

// Offering to split a dispute takes a signature on its own, which some wallet apps can't give.
it("offers only wallets that can sign everything a deal may need", () => {
  // One of them looks for its browser extension as soon as it is made.
  vi.stubGlobal("window", Object.assign(new EventTarget(), { postMessage: () => {} }));
  const wallets = offered();
  expect(wallets.map((w) => w.productName)).toContain("Varial");
  expect(wallets.filter((w) => /does not support/.test(String(w.signAuthEntry))).map((w) => w.productName)).toEqual([]);
});
