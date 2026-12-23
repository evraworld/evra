import { Address, Asset, contract, rpc, scValToNative, xdr, type Transaction } from "@stellar/stellar-sdk";
import { hasEnded, type ChainTerms, type Party } from "./escrow";
import type { EscrowOnChain } from "./index";
import type { BrandRecord, CreatorRecord } from "./record";
import { TESTNET } from "./testnet";

// EVRA's Deal Terms contract as TypeScript sees it. Used by the server to read and by the browser to sign,
// so it holds no Node code. The contract's own spec, read from the chain, does the encoding.

type Terms = { review_secs: bigint; dispute_secs: bigint; kill_fee: bigint; deliver_by: bigint; changes: number };
type Deal = {
  brand: string;
  creator: string;
  amount: bigint;
  terms: Terms;
  state: { tag: "Funded" | "Delivered" | "Approved" | "Released" | "Disputed" | "Settled" | "Refunded" };
  delivered_at?: bigint;
  on_time: boolean;
  changes_asked: number;
  approved_at?: bigint;
  approved_by?: string;
  disputed_at?: bigint;
  disputed_by?: string;
  paid: bigint;
};
type Call<A> = (args: A) => Promise<contract.AssembledTransaction<contract.Result<Deal>>>;
type Read<A, T> = (args: A) => Promise<contract.AssembledTransaction<T>>;
type CreatorCounts = { deals: number; completed: number; paid: bigint; delivered: number; on_time: number; first_try: number; disputed: number };
type BrandCounts = { deals: number; completed: number; reviewed: number; review_secs: bigint; silent: number; disputes_opened: number };

export type DealTermsClient = contract.Client & {
  deal: Call<{ escrow: string }>;
  fund: Call<{ escrow: string; brand: string; creator: string; terms: Terms }>;
  deliver: Call<{ escrow: string }>;
  request_changes: Call<{ escrow: string }>;
  approve: Call<{ escrow: string; by: string }>;
  release: Call<{ escrow: string }>;
  dispute: Call<{ escrow: string; by: string }>;
  settle: Call<{ escrow: string; creator_bps: number }>;
  apply_default: Call<{ escrow: string }>;
  creator_record: Read<{ who: string }, CreatorCounts>;
  brand_record: Read<{ who: string }, BrandCounts>;
  creator_deals: Read<{ who: string; from: number }, string[]>;
  brand_deals: Read<{ who: string; from: number }, string[]>;
};

/** The public testnet node drops calls when it is busy. Reads are safe to repeat, so each gets a second try after a pause. */
export const twice = <T,>(read: () => Promise<T>): Promise<T> => read().catch(() => new Promise((r) => setTimeout(r, 1_500)).then(read));

/** `payer` is the address that sends and pays for a transaction. Reads don't need one. */
export const dealTermsClient = (payer?: string) =>
  contract.Client.from<DealTermsClient>({ contractId: TESTNET.dealTerms, rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase, publicKey: payer });

/** The contract address of the test USDC deals are paid in. */
export const USDC = new Asset("USDC", TESTNET.usdcIssuer).contractId(TESTNET.networkPassphrase);

const STROOPS_PER_CENT = 100_000n;
export const toStroops = (cents: number) => BigInt(cents) * STROOPS_PER_CENT;
const toCents = (stroops: bigint) => Number(stroops / STROOPS_PER_CENT);
const secs = (d: Date) => BigInt(Math.floor(d.getTime() / 1000));
const date = (s: bigint) => new Date(Number(s) * 1000);

export const encodeTerms = (t: ChainTerms): Terms => ({
  review_secs: BigInt(t.reviewSecs),
  dispute_secs: BigInt(t.disputeSecs),
  kill_fee: toStroops(t.killFeeCents),
  deliver_by: secs(t.deliverBy),
  changes: t.changes,
});

export function decodeDeal(contractId: string, d: Deal): EscrowOnChain {
  const party = (who?: string): Party | null => (who === undefined || who === null ? null : who === d.brand ? "brand" : "creator");
  const state = d.state.tag.toLowerCase() as EscrowOnChain["state"];
  const amountCents = toCents(d.amount);
  return {
    contractId,
    funder: d.brand,
    receiver: d.creator,
    amountCents,
    heldCents: hasEnded(state) ? 0 : amountCents,
    terms: { reviewSecs: Number(d.terms.review_secs), disputeSecs: Number(d.terms.dispute_secs), killFeeCents: toCents(d.terms.kill_fee), deliverBy: date(d.terms.deliver_by), changes: d.terms.changes },
    state,
    deliveredAt: d.delivered_at == null ? null : date(d.delivered_at),
    onTime: d.on_time,
    changesAsked: d.changes_asked,
    approvedAt: d.approved_at == null ? null : date(d.approved_at),
    approvedBy: party(d.approved_by),
    disputedAt: d.disputed_at == null ? null : date(d.disputed_at),
    disputedBy: party(d.disputed_by),
    paidCents: toCents(d.paid),
  };
}

export const decodeCreator = (c: CreatorCounts): CreatorRecord => ({ deals: c.deals, completed: c.completed, paidCents: toCents(c.paid), delivered: c.delivered, onTime: c.on_time, firstTry: c.first_try, disputed: c.disputed });
export const decodeBrand = (b: BrandCounts): BrandRecord => ({ deals: b.deals, completed: b.completed, reviewed: b.reviewed, reviewSecs: Number(b.review_secs), silent: b.silent, disputesOpened: b.disputes_opened });

/** One side's signature on a split: "settle this escrow with this share for the creator", good until `lastLedger`. */
export type SplitHalf = { by: string; contractId: string; creatorBps: number; lastLedger: number };

/** Whose permission an authorization entry asks for, or null when it is the sender's own. */
export function signerOf(entry: xdr.SorobanAuthorizationEntry) {
  const c = entry.credentials;
  const who = c.type === "sorobanCredentialsAddress" ? c.address : c.type === "sorobanCredentialsAddressV2" ? c.addressV2 : null;
  return who && { address: Address.fromScAddress(who.address).toString(), signed: who.signature.type !== "scvVoid", lastLedger: who.signatureExpirationLedger };
}

/**
 * Whether an authorization allows this call and nothing more. A network node suggests what a person signs, so
 * a dishonest one could ask for a payment instead. Inside the call, the only money that may move is `payIn`:
 * from `who`, the account that signs, into this deal's escrow.
 */
export function onlyAllows(entry: xdr.SorobanAuthorizationEntry, func: xdr.HostFunction, who: string, payIn = 0n): boolean {
  const root = entry.rootInvocation;
  if (func.type !== "hostFunctionTypeInvokeContract" || root.function.type !== "sorobanAuthorizedFunctionTypeContractFn") return false;
  if (root.function.contractFn.toXdr("base64") !== func.invokeContract.toXdr("base64")) return false;
  const escrow = scValToNative(func.invokeContract.args[0]);
  const fine = (i: xdr.SorobanAuthorizedInvocation): boolean =>
    i.subInvocations.every((inner) => {
      if (inner.function.type !== "sorobanAuthorizedFunctionTypeContractFn") return false;
      const { contractAddress, functionName, args } = inner.function.contractFn;
      const to = Address.fromScAddress(contractAddress).toString();
      const paysIn = to === USDC && functionName.toString() === "transfer" && [who, escrow, payIn].every((v, n) => scValToNative(args[n]) === v);
      return (to === escrow || paysIn) && fine(inner);
    });
  return fine(root);
}

/** Reads a signed half of a split, or null when it is anything else. Only the chain can check the signature itself. */
export function readSplit(signed: string): SplitHalf | null {
  try {
    const entry = xdr.SorobanAuthorizationEntry.fromXdr(signed, "base64");
    const who = signerOf(entry);
    const call = entry.rootInvocation.function;
    if (!who?.signed || call.type !== "sorobanAuthorizedFunctionTypeContractFn") return null;
    const { contractAddress, functionName, args } = call.contractFn;
    if (Address.fromScAddress(contractAddress).toString() !== TESTNET.dealTerms || functionName.toString() !== "settle") return null;
    if (args.length !== 2 || args[0].type !== "scvAddress" || args[1].type !== "scvU32") return null;
    return { by: who.address, contractId: scValToNative(args[0]), creatorBps: scValToNative(args[1]), lastLedger: who.lastLedger };
  } catch {
    return null; // not an authorization entry at all
  }
}

/** Sends a signed transaction and returns its hash once it is final. `failed` is what to say when it isn't. */
export async function submit(server: rpc.Server, tx: Transaction, failed: string) {
  const { hash, status } = await server.sendTransaction(tx);
  let now: string = status === "ERROR" ? "FAILED" : "NOT_FOUND";
  // It is on its way, so a dropped call, as on a phone that loses its signal, only means looking again.
  for (let looks = 0; now === "NOT_FOUND" && looks < 20; looks++) {
    if (looks) await new Promise((r) => setTimeout(r, 1_000));
    now = await server.getTransaction(hash).then((t) => t.status, () => now);
  }
  if (now !== "SUCCESS") throw new Error(failed);
  return hash;
}

/** The contract error number a failed simulation reports, or null when it didn't fail with one. */
export function contractError(tx: { simulation?: rpc.Api.SimulateTransactionResponse }): number | null {
  if (!tx.simulation || !rpc.Api.isSimulationError(tx.simulation)) return null;
  const code = tx.simulation.error.match(/Error\(Contract, #(\d+)\)/)?.[1];
  return code ? Number(code) : -1;
}

export const DEAL_NOT_FOUND = 2;

// What went wrong, for the person signing. Numbers are the contract's Error enum.
const WHY: Record<number, string> = {
  1: "This escrow is already funded. Reload the page.",
  2: "This escrow isn't funded yet.",
  3: "The contract didn't accept these terms. Check that the last posting date hasn't passed.",
  4: "This escrow isn't set up the way the deal needs. Try funding again.",
  5: "Your account isn't part of this deal.",
  6: "The deal has moved on since this page loaded. Reload to see where it is.",
  7: "The brand's review window is still open.",
  8: "The dispute is still open for an agreed split.",
  11: "The review window is over, so the creator can approve the work now.",
  12: "You've used every change request in the terms.",
  13: "One side's account can't receive test USDC right now, so nothing moved. A Stellar wallet needs a USDC trustline first.",
};

export const explainError = (code: number, step: string) =>
  WHY[code] ?? (step === "fund" ? "Your account doesn't have enough test USDC for this deal." : "Stellar testnet refused this step. Nothing changed. Try again.");
