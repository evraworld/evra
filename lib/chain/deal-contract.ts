import { contract, rpc } from "@stellar/stellar-sdk";
import type { ChainTerms, Party } from "./escrow";
import type { EscrowOnChain } from "./index";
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
  changes_asked: number;
  approved_by?: string;
  disputed_at?: bigint;
  disputed_by?: string;
  paid: bigint;
};
type Call<A> = (args: A) => Promise<contract.AssembledTransaction<contract.Result<Deal>>>;

export type DealTermsClient = contract.Client & {
  deal: Call<{ escrow: string }>;
  fund: Call<{ escrow: string; brand: string; creator: string; terms: Terms }>;
  deliver: Call<{ escrow: string }>;
  request_changes: Call<{ escrow: string }>;
  approve: Call<{ escrow: string; by: string }>;
  release: Call<{ escrow: string }>;
  dispute: Call<{ escrow: string; by: string }>;
  apply_default: Call<{ escrow: string }>;
};

/** `payer` is the address that sends and pays for a transaction. Reads don't need one. */
export const dealTermsClient = (payer?: string) =>
  contract.Client.from<DealTermsClient>({ contractId: TESTNET.dealTerms, rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase, publicKey: payer });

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
    heldCents: state === "released" || state === "settled" || state === "refunded" ? 0 : amountCents,
    terms: { reviewSecs: Number(d.terms.review_secs), disputeSecs: Number(d.terms.dispute_secs), killFeeCents: toCents(d.terms.kill_fee), deliverBy: date(d.terms.deliver_by), changes: d.terms.changes },
    state,
    deliveredAt: d.delivered_at == null ? null : date(d.delivered_at),
    changesAsked: d.changes_asked,
    approvedBy: party(d.approved_by),
    disputedAt: d.disputed_at == null ? null : date(d.disputed_at),
    disputedBy: party(d.disputed_by),
    paidCents: toCents(d.paid),
  };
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
};

export const explainError = (code: number, step: string) =>
  WHY[code] ?? (step === "fund" ? "Your account doesn't have enough test USDC for this deal." : "Stellar testnet refused this step. Nothing changed. Try again.");
