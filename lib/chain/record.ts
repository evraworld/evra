import { hasEnded } from "./escrow";
import type { EscrowOnChain } from "./index";

// How an account's finished deals went. On testnet the Deal Terms contract keeps these counts itself, and
// nothing else can write them. The functions here count by the same rules: the simulated chain uses them,
// and they can check the contract's answer against the deals behind it.

export type CreatorRecord = {
  /** Deals that are over, however they ended. */
  deals: number;
  /** Approved and paid in full. */
  completed: number;
  /** Everything the creator got across all of them, before Trustless Work's fee. */
  paidCents: number;
  delivered: number;
  /** Of `delivered`, how many first arrived by the date in the terms. */
  onTime: number;
  /** Approved by the brand without asking for changes. */
  firstTry: number;
  disputed: number;
};

export type BrandRecord = {
  /** Deals that are over, however they ended. */
  deals: number;
  /** Approved and paid in full, by the brand or after its silence. */
  completed: number;
  /** Delivered work the brand approved itself. */
  reviewed: number;
  /** Seconds from delivery to approval, added up across `reviewed`. */
  reviewSecs: number;
  /** The brand never answered, so the creator approved once the review time was over. */
  silent: number;
  disputesOpened: number;
};

/** One account's record on both sides, each with its latest deals, newest first. */
export type DealRecord = { creator: CreatorRecord & { latest: EscrowOnChain[] }; brand: BrandRecord & { latest: EscrowOnChain[] } };

/** How many of the latest deals a record comes with. */
export const LATEST = 10;

/**
 * Whether the creator signed any step of a finished deal. Only then is it on their record: anyone can fund an
 * escrow that names a creator who never agreed, dispute it and wait for the refund.
 */
export const creatorSigned = (d: EscrowOnChain) => d.state !== "refunded" || !!d.deliveredAt || d.disputedBy === "creator";

const count = (deals: EscrowOnChain[], is: (d: EscrowOnChain) => boolean) => deals.filter(is).length;
const completed = (d: EscrowOnChain) => d.state === "released";
const brandApproved = (d: EscrowOnChain) => completed(d) && d.approvedBy === "brand";

/** Counts deals this account was the creator of. */
export function creatorRecord(all: EscrowOnChain[]): CreatorRecord {
  const deals = all.filter((d) => hasEnded(d.state));
  return {
    deals: deals.length,
    completed: count(deals, completed),
    paidCents: deals.reduce((sum, d) => sum + d.paidCents, 0),
    delivered: count(deals, (d) => !!d.deliveredAt),
    onTime: count(deals, (d) => d.onTime),
    firstTry: count(deals, (d) => brandApproved(d) && d.changesAsked === 0),
    disputed: count(deals, (d) => !!d.disputedAt),
  };
}

/** Counts deals this account was the brand of. */
export function brandRecord(all: EscrowOnChain[]): BrandRecord {
  const deals = all.filter((d) => hasEnded(d.state));
  const reviewed = deals.filter((d) => brandApproved(d) && d.deliveredAt && d.approvedAt);
  return {
    deals: deals.length,
    completed: count(deals, completed),
    reviewed: reviewed.length,
    reviewSecs: reviewed.reduce((sum, d) => sum + Math.round((d.approvedAt!.getTime() - d.deliveredAt!.getTime()) / 1000), 0),
    silent: count(deals, (d) => completed(d) && !brandApproved(d)),
    disputesOpened: count(deals, (d) => d.disputedBy === "brand"),
  };
}
