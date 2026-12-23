import { Keypair, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { readSplit } from "@/lib/chain/deal-contract";
import { address, contractAt, entry, settle, u32, type Call } from "./auth-entry";

const [escrow, creator] = [contractAt(3), contractAt(4)];
const half = (over: Partial<Call> = {}, signature: xdr.ScVal = xdr.ScVal.scvVec([])) => entry(creator, { ...settle(escrow, 6_000), ...over }, signature).toXdr("base64");

describe("reading one side's signature on a split", () => {
  it("says who signed, for which escrow, for what share and until when", () => {
    expect(readSplit(half())).toEqual({ by: creator, contractId: escrow, creatorBps: 6_000, lastLedger: 900 });
  });

  it("is nothing else than a signed split on EVRA's contract", () => {
    expect(readSplit(half({ contract: escrow }))).toBeNull(); // another contract with a "settle" of its own
    expect(readSplit(half({ fn: "release", args: [address(escrow)] }))).toBeNull();
    expect(readSplit(half({ fn: "approve", args: [address(escrow), address(creator)] }))).toBeNull();
    expect(readSplit(half({ args: [address(escrow), nativeToScVal(6_000, { type: "i128" })] }))).toBeNull();
    expect(readSplit(half({ args: [address(escrow), u32(6_000), u32(1)] }))).toBeNull();
    expect(readSplit(half({}, xdr.ScVal.scvVoid()))).toBeNull(); // not signed yet
    expect(readSplit(Keypair.random().publicKey())).toBeNull();
    expect(readSplit("")).toBeNull();
  });
});
