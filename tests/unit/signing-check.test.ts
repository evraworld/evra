import type { SmartAccountKit } from "smart-account-kit";
import { describe, expect, it, vi } from "vitest";
import { USDC, onlyAllows } from "@/lib/chain/deal-contract";
import { TESTNET } from "@/lib/chain/testnet";
import { passkeySigner } from "@/lib/chain/wallet";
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
    expect(onlyAllows(entry(brand, real), hostFunction(real), brand, 500n)).toBe(true);
    const release: Call = { contract: TESTNET.dealTerms, fn: "release", args: [address(escrow)], inside: [{ contract: escrow, fn: "release_funds", args: [address(creator)] }] };
    expect(onlyAllows(entry(creator, release), hostFunction(release), creator)).toBe(true);
    expect(onlyAllows(entry(creator, settle(escrow, 6_000)), hostFunction(settle(escrow, 6_000)), creator)).toBe(true);
  });

  it("is never a different call", () => {
    const step = hostFunction(settle(escrow, 6_000));
    expect(onlyAllows(entry(brand, pay(thief, 500n)), step, brand)).toBe(false);
    expect(onlyAllows(entry(brand, settle(escrow, 9_000)), step, brand)).toBe(false);
    expect(onlyAllows(entry(brand, settle(contractAt(9), 6_000)), step, brand)).toBe(false);
  });

  it("is never the right call with something else tucked inside", () => {
    const step = hostFunction(fund());
    for (const inside of [pay(thief, 500n), pay(escrow, 501n), pay(escrow, 500n, creator), intoEscrow(pay(thief, 500n)), { contract: thief, fn: "fund_escrow", args: [] }, { contract: USDC, fn: "approve", args: [address(brand), address(escrow), i128(500n)] }])
      expect(onlyAllows(entry(brand, fund(inside)), step, brand, 500n)).toBe(false);
    // A step that isn't funding moves nobody's money in.
    const deliver: Call = { contract: TESTNET.dealTerms, fn: "deliver", args: [address(escrow)] };
    expect(onlyAllows(entry(creator, { ...deliver, inside: [pay(escrow, 500n, creator)] }), hostFunction(deliver), creator)).toBe(false);
  });
});

describe("how a passkey signs", () => {
  it("names its rule once for every call inside the step, as the smart account expects", async () => {
    const signEntry = vi.fn(async (e: unknown) => e);
    const kit = { contractId: brand, credentialId: "mine", signAuthEntry: signEntry } as unknown as SmartAccountKit;
    const signer = passkeySigner(kit, { passkeys: [{ id: "other", key: "", rule: 1 }, { id: "mine", key: "", rule: 4 }] });
    await signer.permit(entry(brand, fund(intoEscrow(pay(escrow, 500n)))));
    await signer.permit(entry(brand, settle(escrow, 6_000)), 900);
    expect(signEntry.mock.calls.map(([, o]: unknown[]) => o)).toEqual([{ expiration: undefined, contextRuleIds: [4, 4, 4] }, { expiration: 900, contextRuleIds: [4] }]);
  });
});
