import { createHash } from "node:crypto";
import { addressKind, encodeAddress } from "./address";
import type { Account, Balances, ChainAdapter, EscrowOnChain, Signer, TxRef } from "./index";

// An in-process stand-in for Stellar testnet: same interface, no network, deterministic hashes.
// It runs local development and CI until the real adapter lands, then keeps running the tests.

const FRIENDBOT_XLM = "10000.0000000";
const TEST_USDC_CENTS = 100_000;

type Entry = { balances: Balances; signers: Signer[]; funded: boolean };

export function simulatedChain(now: () => Date = () => new Date()): ChainAdapter {
  const ledger = new Map<string, Entry>();
  const escrows = new Map<string, EscrowOnChain>();
  let seq = 0;

  const tx = (op: string, address: string): TxRef => {
    seq += 1;
    return { hash: createHash("sha256").update(`${seq}:${op}:${address}`).digest("hex"), ledger: seq, at: now() };
  };

  const check = (address: string) => {
    const kind = addressKind(address);
    if (!kind) throw new Error(`Not a Stellar address: ${address}`);
    return kind;
  };

  // A smart account the app linked before this process started is adopted on first use.
  const entry = (address: string) => {
    let e = ledger.get(address);
    if (!e) ledger.set(address, (e = { balances: { xlm: "0", usdcCents: 0 }, signers: [], funded: false }));
    return e;
  };

  return {
    network: "testnet",

    async account(address) {
      const kind = check(address);
      const e = ledger.get(address);
      return e ? ({ address, kind: kind === "contract" ? "smart" : "wallet", signers: [...e.signers] } satisfies Account) : null;
    },

    async balances(address) {
      check(address);
      return { ...(ledger.get(address)?.balances ?? { xlm: "0", usdcCents: 0 }) };
    },

    // Like Friendbot: creates and funds the account once, and refuses a second time.
    async fundTestAccount(address) {
      check(address);
      const e = entry(address);
      if (e.funded) throw new Error("This test account is already funded.");
      Object.assign(e, { balances: { xlm: FRIENDBOT_XLM, usdcCents: TEST_USDC_CENTS }, funded: true });
      return tx("fund", address);
    },

    async addSigner(address, signer) {
      if (check(address) !== "contract") throw new Error("Only a smart account has signers.");
      const e = entry(address);
      if (e.signers.some((s) => s.id === signer.id)) throw new Error("This signer is already on the account.");
      e.signers.push({ ...signer });
      return tx("add_signer", address);
    },

    async removeSigner(address, signerId) {
      if (check(address) !== "contract") throw new Error("Only a smart account has signers.");
      // shortcut: this ledger lives in memory, so after a restart it only guards signers it has seen;
      // the database guard in lib/chain/accounts.ts always holds. Gone once the testnet adapter reads the chain.
      const e = entry(address);
      const i = e.signers.findIndex((s) => s.id === signerId);
      if (i >= 0) {
        if (e.signers.length === 1) throw new Error("An account must keep at least one signer.");
        e.signers.splice(i, 1);
      }
      return tx("remove_signer", address);
    },

    async fundEscrow({ funder, receiver, amountCents, dealRef }) {
      check(funder);
      check(receiver);
      if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("An escrow holds a positive amount.");
      const from = entry(funder);
      if (from.balances.usdcCents < amountCents) throw new Error("Not enough test USDC in the funding account.");
      from.balances.usdcCents -= amountCents;
      const ref = tx("fund_escrow", `${dealRef}:${funder}`);
      const contractId = encodeAddress("contract", createHash("sha256").update(`escrow:${ref.hash}`).digest());
      escrows.set(contractId, { contractId, funder, receiver, amountCents, heldCents: amountCents, deliveredAt: null });
      return { contractId, tx: ref };
    },

    async markDelivered(contractId) {
      check(contractId);
      const e = escrows.get(contractId);
      if (!e) throw new Error("No escrow at this contract address.");
      if (e.deliveredAt) throw new Error("Delivery is already marked.");
      const ref = tx("mark_delivered", contractId);
      e.deliveredAt = ref.at;
      return ref;
    },

    async escrow(contractId) {
      check(contractId);
      const e = escrows.get(contractId);
      return e ? { ...e } : null;
    },
  };
}
