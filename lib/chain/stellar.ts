import { createHash } from "node:crypto";
import { Account as SourceAccount, Address, Asset, Contract, TransactionBuilder, rpc, scValToNative, type Transaction } from "@stellar/stellar-sdk";
import { Client as SmartAccount, type ContextRule } from "smart-account-kit-bindings";
import { HttpError } from "@/lib/auth/guards";
import { remember } from "@/lib/remember";
import { addressKind } from "./address";
import { DEAL_NOT_FOUND, contractError, dealTermsClient, decodeBrand, decodeCreator, decodeDeal, readSplit, twice, type DealTermsClient } from "./deal-contract";
import { LATEST, type DealRecord } from "./record";
import { SECS_PER_LEDGER, TESTNET } from "./testnet";
import type { Account, Balances, ChainAdapter, EscrowOnChain, Signer } from "./index";

// Stellar testnet, read-only. The server reads what is on chain and never writes to it: every
// change is signed in the person's browser and sent from there, so no key ever reaches this file.

const P256_POINT_BYTES = 65;
const RULE_BATCH = 16;
const MAX_RULE_ID = 256;
const STROOPS_PER_CENT = 100_000n;
// Simulations need a source account but never charge it; this is the all-zero address.
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

/**
 * Every active rule on a smart account. `count` is how many the chain says are active. Rule ids are never
 * reused, so removed rules leave gaps and we read upwards until all are found. A short answer would hide a
 * signer from the account's owner, or make a removed one look gone when it isn't, so we fail instead.
 */
export async function readRules(count: number, read: (id: number) => Promise<ContextRule | null>): Promise<ContextRule[]> {
  const rules: ContextRule[] = [];
  try {
    // Most accounts have never removed a signer, so the first few ids hold every rule.
    for (let from = 0, size = count + 2; rules.length < count && from < MAX_RULE_ID; from += size, size = RULE_BATCH) {
      const batch = await Promise.all(Array.from({ length: size }, (_, i) => read(from + i)));
      rules.push(...batch.filter((r) => r !== null));
    }
  } catch (e) {
    console.error(e);
    throw unreadable();
  }
  if (rules.length < count) throw unreadable();
  return rules;
}

const unreadable = () => new HttpError(503, "Stellar testnet didn't show every signer on this account. Try again in a minute.");

/** Sorts what the rules allow into the signers EVRA uses and everything else that can act for the account. */
export function signersIn(rules: ContextRule[]): Required<Pick<Account, "signers" | "others">> {
  const signers: Signer[] = [];
  const others: { rule: number; id: string }[] = [];
  for (const rule of rules) {
    const main = rule.context_type.tag === "Default";
    if (!rule.signers.length) others.push({ rule: rule.id, id: rule.policies[0] });
    for (const s of rule.signers) {
      if (s.tag === "Delegated") {
        if (main) signers.push({ id: s.values[0], label: "Wallet", kind: "wallet", rule: rule.id });
        else others.push({ rule: rule.id, id: s.values[0] });
        continue;
      }
      const [verifier, keyData] = s.values;
      if (verifier !== TESTNET.webauthnVerifier) {
        others.push({ rule: rule.id, id: verifier });
        continue;
      }
      // A passkey signer is its P-256 public key followed by its credential id.
      const bytes = Buffer.from(keyData);
      const id = bytes.subarray(P256_POINT_BYTES).toString("base64url");
      if (main) signers.push({ id, label: "Passkey", kind: "passkey", key: bytes.subarray(0, P256_POINT_BYTES).toString("hex"), rule: rule.id });
      else others.push({ rule: rule.id, id });
    }
  }
  return { signers, others };
}

export function stellarChain(): ChainAdapter {
  const server = new rpc.Server(TESTNET.rpcUrl);
  const { networkPassphrase } = TESTNET;
  const tokens = { xlm: Asset.native().contractId(networkPassphrase), usdc: new Asset("USDC", TESTNET.usdcIssuer).contractId(networkPassphrase) };

  // A holder with no balance entry, such as an account without a USDC trustline, holds nothing.
  async function tokenBalance(token: string, holder: string): Promise<bigint> {
    const call = new Contract(token).call("balance", new Address(holder).toScVal());
    const tx = new TransactionBuilder(new SourceAccount(NOBODY, "0"), { fee: "100", networkPassphrase }).addOperation(call).setTimeout(30).build();
    const sim = await twice(() => server.simulateTransaction(tx));
    return rpc.Api.isSimulationSuccess(sim) && sim.result ? BigInt(scValToNative(sim.result.retval)) : 0n;
  }

  // The contract can't change, so what it looks like is read once.
  let known: Promise<DealTermsClient> | undefined;
  const deals = () => (known ??= dealTermsClient().catch((e) => ((known = undefined), Promise.reject(e))));

  /** One read of the contract. Null when it answers with the error `unless`. */
  async function read<T>(call: (c: DealTermsClient) => Promise<{ simulation?: rpc.Api.SimulateTransactionResponse; result: T }>, unless?: number): Promise<T | null> {
    const tx = await twice(async () => call(await deals())).catch(() => null);
    const code = tx && contractError(tx);
    if (tx && code === null) return tx.result;
    if (code !== null && code === unless) return null;
    throw new HttpError(503, "Stellar testnet didn't answer. Try again in a minute.");
  }

  async function escrow(contractId: string): Promise<EscrowOnChain | null> {
    const found = await read((c) => c.deal({ escrow: contractId }), DEAL_NOT_FOUND);
    return found && decodeDeal(contractId, found.unwrap());
  }

  // Anyone can open a record, and one page of it takes a dozen reads. So each is read at most twice a minute.
  const record = remember<DealRecord>(30_000, async (who) => {
    const [creator, brand] = await Promise.all([read((c) => c.creator_record({ who })), read((c) => c.brand_record({ who }))]);
    const latest = async (side: "creator_deals" | "brand_deals", count: number) => {
      if (!count) return [];
      const ids = await read((c) => c[side]({ who, from: Math.max(0, count - LATEST) }));
      const found = await Promise.all((ids ?? []).map(escrow));
      return found.filter((d) => d !== null).reverse();
    };
    const [made, paid] = await Promise.all([latest("creator_deals", creator!.deals), latest("brand_deals", brand!.deals)]);
    return { creator: { ...decodeCreator(creator!), latest: made }, brand: { ...decodeBrand(brand!), latest: paid } };
  });

  const notYet = (): never => {
    throw new HttpError(501, "This step isn't on testnet yet. It is signed in your browser, not on EVRA's server.");
  };

  return {
    network: "testnet",
    deviceSigns: true,

    async account(address) {
      if (addressKind(address) !== "contract") return null; // shortcut: connected wallets aren't read from chain yet; issue #3.
      // Only OpenZeppelin's audited smart account counts. Any other contract at this address is not an account to us.
      const wasm = await twice(() => server.getContractWasmByContractId(address)).catch(() => null);
      if (!wasm || createHash("sha256").update(wasm).digest("hex") !== TESTNET.accountWasmHash) return null;

      const account = new SmartAccount({ contractId: address, rpcUrl: TESTNET.rpcUrl, networkPassphrase });
      const count = await twice(() => account.get_context_rules_count()).then((tx) => tx.result, () => Promise.reject(unreadable()));
      const rules = await readRules(count, async (id) => {
        // A rule that doesn't exist comes back as an error value; a network failure rejects.
        const found: unknown = (await twice(() => account.get_context_rule({ context_rule_id: id }))).result;
        return found && typeof found === "object" && "context_type" in found ? (found as ContextRule) : null;
      });
      return { address, kind: "smart", ...signersIn(rules) } satisfies Account;
    },

    async balances(address): Promise<Balances> {
      const [xlm, usdc] = await Promise.all([tokenBalance(tokens.xlm, address), tokenBalance(tokens.usdc, address)]);
      return { xlm: (Number(xlm) / 1e7).toFixed(7), usdcCents: Number(usdc / STROOPS_PER_CENT) };
    },

    async canReceive(address) {
      const call = new Contract(tokens.usdc).call("authorized", new Address(address).toScVal());
      const tx = new TransactionBuilder(new SourceAccount(NOBODY, "0"), { fee: "100", networkPassphrase }).addOperation(call).setTimeout(30).build();
      const sim = await twice(() => server.simulateTransaction(tx));
      return rpc.Api.isSimulationSuccess(sim) && !!sim.result && scValToNative(sim.result.retval) === true;
    },

    fundTestAccount: notYet,
    addSigner: notYet,
    removeSigner: notYet,
    fundEscrow: notYet,
    step: notYet,

    escrow,
    record,

    async splitHalf(signed) {
      const half = readSplit(signed);
      if (!half) return null;
      const { sequence } = await twice(() => server.getLatestLedger());
      return { ...half, expiresAt: new Date(Date.now() + (half.lastLedger - sequence) * SECS_PER_LEDGER * 1000) };
    },

    async isStepOf(txHash, contractId) {
      const found = await twice(() => server.getTransaction(txHash));
      if (found.status !== "SUCCESS") return false;
      const [op] = (TransactionBuilder.fromXdr(found.envelopeXdr, networkPassphrase) as Transaction).operations;
      if (op?.type !== "invokeHostFunction" || op.func.type !== "hostFunctionTypeInvokeContract") return false;
      const call = op.func.invokeContract;
      return Address.fromScAddress(call.contractAddress).toString() === TESTNET.dealTerms && !!call.args[0] && scValToNative(call.args[0]) === contractId;
    },
  };
}
