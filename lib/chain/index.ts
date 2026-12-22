// The one door between the app and the chain. Screens, jobs and tests call a ChainAdapter;
// a simulated adapter backs development and CI, and NEXT_PUBLIC_EVRA_CHAIN=testnet switches to Stellar testnet.
// No method takes or returns a secret: people sign on their own devices, never on our server.

export * from "./address";
import type { Network } from "./address";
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

/** A deal's escrow as the chain holds it: who paid in, who gets paid, and what is still inside. */
export type EscrowOnChain = { contractId: string; funder: string; receiver: string; amountCents: number; heldCents: number; deliveredAt: Date | null };

export interface ChainAdapter {
  readonly network: Network;
  /** Null when the address has never been created on chain. */
  account(address: string): Promise<Account | null>;
  balances(address: string): Promise<Balances>;
  /** Testnet only: Friendbot XLM plus test USDC. */
  fundTestAccount(address: string): Promise<TxRef>;
  /** Adds a signer to a smart account. `signer.id` is its public id: a passkey credential id or a G… address. */
  addSigner(address: string, signer: Signer): Promise<TxRef>;
  /** Removes a signer. Refuses to remove the last one, so the account can always sign. */
  removeSigner(address: string, signerId: string): Promise<TxRef>;
  /** Moves test USDC from the funder into a new single-release escrow for one deal. */
  fundEscrow(input: { funder: string; receiver: string; amountCents: number; dealRef: string }): Promise<{ contractId: string; tx: TxRef }>;
  /** The receiver marks the work delivered, once. The review window runs from the returned `at`. */
  markDelivered(contractId: string): Promise<TxRef>;
  /** Null when no escrow lives at this contract id. */
  escrow(contractId: string): Promise<EscrowOnChain | null>;
}

// One adapter per process, cached on globalThis like the database so dev hot reloads keep its state.
const g = globalThis as unknown as { __evraChain?: ChainAdapter };

export async function getChain(): Promise<ChainAdapter> {
  if (!g.__evraChain) g.__evraChain = onTestnet() ? (await import("./stellar")).stellarChain() : (await import("./simulated")).simulatedChain();
  return g.__evraChain;
}
