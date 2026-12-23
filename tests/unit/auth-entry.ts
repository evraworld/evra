import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { encodeAddress } from "@/lib/chain/address";
import { TESTNET } from "@/lib/chain/testnet";

// Authorization entries as a network node suggests them and a wallet signs them. Only their shape matters
// in these tests: the chain checks the signature.

export const contractAt = (n: number) => encodeAddress("contract", new Uint8Array(32).fill(n));
export const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
export const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
export const address = (a: string) => Address.fromString(a).toScVal();

export type Call = { contract: string; fn: string; args: xdr.ScVal[]; inside?: Call[] };
const invoke = (c: Call) => new xdr.InvokeContractArgs({ contractAddress: Address.fromString(c.contract).toScAddress(), functionName: c.fn, args: c.args });
const tree = (c: Call): xdr.SorobanAuthorizedInvocation =>
  new xdr.SorobanAuthorizedInvocation({ function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(invoke(c)), subInvocations: (c.inside ?? []).map(tree) });

/** The call a transaction makes. */
export const hostFunction = (c: Call) => xdr.HostFunction.hostFunctionTypeInvokeContract(invoke(c));

/** What `who` is asked to allow, or has allowed when `signature` is set. */
export const entry = (who: string, c: Call, signature: xdr.ScVal = xdr.ScVal.scvVoid()) =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(new xdr.SorobanAddressCredentials({ address: Address.fromString(who).toScAddress(), nonce: 7n, signatureExpirationLedger: 900, signature })),
    rootInvocation: tree(c),
  });

export const settle = (escrow: string, creatorBps: number): Call => ({ contract: TESTNET.dealTerms, fn: "settle", args: [address(escrow), u32(creatorBps)] });
