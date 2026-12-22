import { describe, expect, it } from "vitest";
import { USDC, onlyAllows } from "@/lib/chain/deal-contract";
import { TESTNET } from "@/lib/chain/testnet";
import { address, contractAt, entry, hostFunction, i128, settle, type Call } from "./auth-entry";

// A network node suggests what a person signs. A dishonest one must not get a signature for anything
// but the step the person was shown.
const [escrow, brand, creator, thief] = [contractAt(3), contractAt(4), contractAt(5), contractAt(6)];
const pay = (to: string, amount: bigint, from = brand): Call => ({ contract: USDC, fn: "transfer", args: [address(from), address(to), i128(amount)] });
const fund = (...inside: Call[]): Call => ({ contract: TESTNET.dealTerms, fn: "fund", args: [address(escrow), address(brand)], inside });
const intoEscrow = (...inside: Call[]): Call => ({ contract: escrow, fn: "fund_escrow", args: [address(brand)], inside });

describe("what a device agrees to sign", () => {
  it("is the step itself, with the money it says it moves", () => {
    const real = fund(intoEscrow(pay(escrow, 500n)));
    expect(onlyAllows(entry(brand, real), hostFunction(real), 500n)).toBe(true);
    const release: Call = { contract: TESTNET.dealTerms, fn: "release", args: [address(escrow)], inside: [{ contract: escrow, fn: "release_funds", args: [address(creator)] }] };
    expect(onlyAllows(entry(creator, release), hostFunction(release))).toBe(true);
    expect(onlyAllows(entry(creator, settle(escrow, 6_000)), hostFunction(settle(escrow, 6_000)))).toBe(true);
  });

  it("is never a different call", () => {
    const step = hostFunction(settle(escrow, 6_000));
    expect(onlyAllows(entry(brand, pay(thief, 500n)), step)).toBe(false);
    expect(onlyAllows(entry(brand, settle(escrow, 9_000)), step)).toBe(false);
    expect(onlyAllows(entry(brand, settle(contractAt(9), 6_000)), step)).toBe(false);
  });

  it("is never the right call with something else tucked inside", () => {
    const step = hostFunction(fund());
    for (const inside of [pay(thief, 500n), pay(escrow, 501n), pay(escrow, 500n, creator), intoEscrow(pay(thief, 500n)), { contract: thief, fn: "fund_escrow", args: [] }, { contract: USDC, fn: "approve", args: [address(brand), address(escrow), i128(500n)] }])
      expect(onlyAllows(entry(brand, fund(inside)), step, 500n)).toBe(false);
    // A step that isn't funding moves nobody's money in.
    const deliver: Call = { contract: TESTNET.dealTerms, fn: "deliver", args: [address(escrow)] };
    expect(onlyAllows(entry(creator, { ...deliver, inside: [pay(escrow, 500n, creator)] }), hostFunction(deliver))).toBe(false);
  });
});
