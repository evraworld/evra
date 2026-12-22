import { createHash } from "node:crypto";
import { Account as SourceAccount, Address, Asset, Contract, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import { Client as SmartAccount } from "smart-account-kit-bindings";
import { HttpError } from "@/lib/auth/guards";
import { addressKind } from "./address";
import { TESTNET } from "./testnet";
import type { Account, Balances, ChainAdapter, Signer } from "./index";

// Stellar testnet, read-only. The server reads what is on chain and never writes to it: every
// change is signed in the person's browser and sent from there, so no key ever reaches this file.

const P256_POINT_BYTES = 65;
const MAX_RULES = 8;
const STROOPS_PER_CENT = 100_000n;
// Simulations need a source account but never charge it; this is the all-zero address.
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

export function stellarChain(): ChainAdapter {
  const server = new rpc.Server(TESTNET.rpcUrl);
  const { networkPassphrase } = TESTNET;
  const tokens = { xlm: Asset.native().contractId(networkPassphrase), usdc: new Asset("USDC", TESTNET.usdcIssuer).contractId(networkPassphrase) };

  // A holder with no balance entry, such as an account without a USDC trustline, holds nothing.
  async function tokenBalance(token: string, holder: string): Promise<bigint> {
    const call = new Contract(token).call("balance", new Address(holder).toScVal());
    const tx = new TransactionBuilder(new SourceAccount(NOBODY, "0"), { fee: "100", networkPassphrase }).addOperation(call).setTimeout(30).build();
    const sim = await server.simulateTransaction(tx);
    return rpc.Api.isSimulationSuccess(sim) && sim.result ? BigInt(scValToNative(sim.result.retval)) : 0n;
  }

  const notYet = (): never => {
    throw new HttpError(501, "This step isn't on testnet yet. It is signed in your browser, not on EVRA's server.");
  };

  return {
    network: "testnet",

    async account(address) {
      if (addressKind(address) !== "contract") return null; // shortcut: connected wallets aren't read from chain yet; issue #3.
      // Only OpenZeppelin's audited smart account counts. Any other contract at this address is not an account to us.
      const wasm = await server.getContractWasmByContractId(address).catch(() => null);
      if (!wasm || createHash("sha256").update(wasm).digest("hex") !== TESTNET.accountWasmHash) return null;

      // Rule ids count up from zero and are never reused, so a removed rule leaves a gap and the chain's
      // rule count can't be used to find the last id.
      // shortcut: reads ids 0 to MAX_RULES - 1, so an account that has replaced passkeys more than that
      // many times shows none of the later ones. Upgrade to an indexer when that matters.
      const account = new SmartAccount({ contractId: address, rpcUrl: TESTNET.rpcUrl, networkPassphrase });
      const rules = await Promise.all(Array.from({ length: MAX_RULES }, (_, id) => account.get_context_rule({ context_rule_id: id }).then((tx) => tx.result, () => null)));
      const signers = rules.flatMap((rule) =>
        (rule?.context_type?.tag === "Default" ? rule.signers : []).flatMap((s): Signer[] => {
          if (s.tag === "Delegated") return [{ id: s.values[0], label: "Wallet", kind: "wallet", rule: rule!.id }];
          const [verifier, keyData] = s.values;
          if (verifier !== TESTNET.webauthnVerifier) return [];
          // A passkey signer is its P-256 public key followed by its credential id.
          const key = Buffer.from(keyData);
          return [{ id: key.subarray(P256_POINT_BYTES).toString("base64url"), label: "Passkey", kind: "passkey", key: key.subarray(0, P256_POINT_BYTES).toString("hex"), rule: rule!.id }];
        }),
      );
      return { address, kind: "smart", signers } satisfies Account;
    },

    async balances(address): Promise<Balances> {
      const [xlm, usdc] = await Promise.all([tokenBalance(tokens.xlm, address), tokenBalance(tokens.usdc, address)]);
      return { xlm: (Number(xlm) / 1e7).toFixed(7), usdcCents: Number(usdc / STROOPS_PER_CENT) };
    },

    fundTestAccount: notYet,
    addSigner: notYet,
    removeSigner: notYet,
    fundEscrow: notYet,
    markDelivered: notYet,
    escrow: notYet,
  };
}
