// The one door between the app and the chain. Screens, jobs and tests call a ChainAdapter;
// a simulated adapter backs development and CI, and NEXT_PUBLIC_EVRA_CHAIN=testnet switches to Stellar testnet.
// No method takes or returns a secret: people sign on their own devices, never on our server.

export * from "./address";
import type { Network } from "./address";
import type { ChainTerms, EscrowEvent, EscrowState, Party } from "./escrow";
import type { DealRecord } from "./record";
import { onTestnet } from "./testnet";

export type TxRef = { hash: string; ledger: number; at: Date };

/**
 * `key` is a passkey's public key as the chain holds it: an uncompressed P-256 point, in hex.
 * `rule` is the smart account rule the signer signs under. Each passkey has its own, so any one can sign alone.
 */
export type Signer = { id: string; label: string; kind: "passkey" | "wallet"; key?: string; rule?: number };

/**
 * `others` is anything else that can act for the account: a signer of another kind, a signer limited to
 * one contract, or a policy with no signer. EVRA never adds these, so the owner should see them.
 */
export type Account = { address: string; kind: "smart" | "wallet"; signers: Signer[]; others?: { rule: number; id: string }[] };

export type Balances = { xlm: string; usdcCents: number };

/** A funded deal as the chain holds it: who paid in, who gets paid, the terms, and how far it has got. */
export type EscrowOnChain = {
  contractId: string;
  funder: string;
  receiver: string;
  amountCents: number;
  heldCents: number;
  terms: ChainTerms;
  state: Exclude<EscrowState, "unfunded">;
  /** The latest delivery. */
  deliveredAt: Date | null;
  /** Whether the first delivery met the date in the terms. */
  onTime: boolean;
  changesAsked: number;
  approvedAt: Date | null;
  approvedBy: Party | null;
  disputedAt: Date | null;
  disputedBy: Party | null;
  /** What the creator got when the deal ended, before Trustless Work's fee. */
  paidCents: number;
};

/** A move the simulated chain can make for someone. */
export type EscrowStep = Exclude<EscrowEvent, { type: "fund" }>;

export interface ChainAdapter {
  readonly network: Network;
  /** True when each person's device signs and sends its own steps, so the server only reads. */
  readonly deviceSigns: boolean;
  /** Null when the address has never been created on chain. */
  account(address: string): Promise<Account | null>;
  balances(address: string): Promise<Balances>;
  /** Whether this account can be paid in test USDC. A classic one needs a trustline first. */
  canReceive(address: string): Promise<boolean>;
  /** Testnet only: Friendbot XLM plus test USDC. */
  fundTestAccount(address: string): Promise<TxRef>;
  /** Adds a signer to a smart account. `signer.id` is its public id: a passkey credential id or a G… address. */
  addSigner(address: string, signer: Signer): Promise<TxRef>;
  /** Removes a signer. Refuses to remove the last one, so the account can always sign. */
  removeSigner(address: string, signerId: string): Promise<TxRef>;
  /** Moves test USDC from the funder into a new single-release escrow for one deal. */
  fundEscrow(input: { funder: string; receiver: string; amountCents: number; dealRef: string; terms: ChainTerms }): Promise<{ contractId: string; tx: TxRef }>;
  /** Moves a funded deal one step, by the contract's rules. On testnet the person's device does this instead. */
  step(contractId: string, step: EscrowStep): Promise<TxRef>;
  /** Null when no funded deal lives at this contract id. */
  escrow(contractId: string): Promise<EscrowOnChain | null>;
  /** How an account's finished deals went, on both sides. All zero for an address with none. */
  record(address: string): Promise<DealRecord>;
  /** What one side's signature on a split allows, and until when. Null when it is anything else. */
  splitHalf(signed: string): Promise<{ by: string; contractId: string; creatorBps: number; expiresAt: Date } | null>;
  /** Whether this transaction succeeded and was a call about this escrow. */
  isStepOf(txHash: string, contractId: string): Promise<boolean>;
}

// One adapter per process, cached on globalThis like the database so dev hot reloads keep its state.
const g = globalThis as unknown as { __evraChain?: ChainAdapter };

export async function getChain(): Promise<ChainAdapter> {
  if (!g.__evraChain) g.__evraChain = onTestnet() ? (await import("./stellar")).stellarChain() : (await import("./simulated")).simulatedChain();
  return g.__evraChain;
}
