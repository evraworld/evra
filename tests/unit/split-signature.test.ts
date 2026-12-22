import { Address, Keypair, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { readSplit } from "@/lib/chain/deal-contract";
import { encodeAddress } from "@/lib/chain/address";
import { TESTNET } from "@/lib/chain/testnet";

const escrow = encodeAddress("contract", new Uint8Array(32).fill(3));
const creator = encodeAddress("contract", new Uint8Array(32).fill(4));
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const address = (a: string) => Address.fromString(a).toScVal();

type Call = { contract: string; fn: string; args: xdr.ScVal[]; signature: xdr.ScVal };
const signed = xdr.ScVal.scvVec([]);

// An authorization entry as a wallet signs it. Only its shape matters here: the chain checks the signature.
function entry(over: Partial<Call> = {}) {
  const c: Call = { contract: TESTNET.dealTerms, fn: "settle", args: [address(escrow), u32(6_000)], signature: signed, ...over };
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(new xdr.SorobanAddressCredentials({ address: Address.fromString(creator).toScAddress(), nonce: 7n, signatureExpirationLedger: 900, signature: c.signature })),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(new xdr.InvokeContractArgs({ contractAddress: Address.fromString(c.contract).toScAddress(), functionName: c.fn, args: c.args })),
      subInvocations: [],
    }),
  }).toXdr("base64");
}

describe("reading one side's signature on a split", () => {
  it("says who signed, for which escrow, for what share and until when", () => {
    expect(readSplit(entry())).toEqual({ by: creator, contractId: escrow, creatorBps: 6_000, lastLedger: 900 });
  });

  it("is nothing else than a signed split on EVRA's contract", () => {
    expect(readSplit(entry({ contract: escrow }))).toBeNull(); // another contract with a "settle" of its own
    expect(readSplit(entry({ fn: "release", args: [address(escrow)] }))).toBeNull();
    expect(readSplit(entry({ fn: "approve", args: [address(escrow), address(creator)] }))).toBeNull();
    expect(readSplit(entry({ args: [address(escrow), nativeToScVal(6_000, { type: "i128" })] }))).toBeNull();
    expect(readSplit(entry({ args: [address(escrow), u32(6_000), u32(1)] }))).toBeNull();
    expect(readSplit(entry({ signature: xdr.ScVal.scvVoid() }))).toBeNull(); // not signed yet
    expect(readSplit(Keypair.random().publicKey())).toBeNull();
    expect(readSplit("")).toBeNull();
  });
});
