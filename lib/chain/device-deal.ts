import { contract, rpc, xdr, type Keypair } from "@stellar/stellar-sdk";
import { ContractError, SimulationError, resimulateAndAssemble } from "smart-account-kit";
import { DEAL_NOT_FOUND, USDC, contractError, dealTermsClient, decodeDeal, encodeTerms, explainError, onlyAllows, signerOf, submit, toStroops, twice, type DealTermsClient } from "./deal-contract";
import { OFFER_DAYS, type ChainTerms } from "./escrow";
import type { EscrowOnChain } from "./index";
import { SECS_PER_LEDGER, TESTNET } from "./testnet";
import type { Signer } from "./wallet";

// Browser only. Sends a deal's steps to Stellar testnet from the device of the person taking them.
// It is loaded only when someone signs, because it brings the whole Stellar library with it.

const NET = { rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase };

/** The deal an escrow holds, straight from the contract. Null when there is none. */
export async function readDeal(escrow: string): Promise<EscrowOnChain | null> {
  const tx = await twice(async () => (await dealTermsClient()).deal({ escrow }));
  const code = contractError(tx);
  if (code === DEAL_NOT_FOUND) return null;
  if (code !== null) throw new Error("Stellar testnet didn't answer. Try again in a minute.");
  return decodeDeal(escrow, tx.result.unwrap());
}

export type FundingPlan = { dealId: string; brand: string; creator: string; amountCents: number; terms: ChainTerms };

/**
 * Creates a Trustless Work escrow for one deal, empty and with nobody able to change it. Returns its address.
 * It is public for good, so it carries the deal's id but not what the deal is about.
 */
export async function createEscrow(payer: Keypair, plan: FundingPlan): Promise<string> {
  const options = { ...NET, publicKey: payer.publicKey(), ...contract.basicNodeSigner(payer, NET.networkPassphrase) };
  const deployed = await (await contract.Client.deploy(null, { ...options, wasmHash: TESTNET.escrowWasmHash, salt: crypto.getRandomValues(new Uint8Array(32)) as never, address: payer.publicKey() })).signAndSend();
  const contractId = deployed.result.options.contractId;
  const escrow = await contract.Client.from<{ initialize_escrow(a: { escrow_properties: unknown }): Promise<{ signAndSend(): Promise<unknown> }> }>({ ...options, contractId });
  const { dealTerms, disputeGate } = TESTNET;
  await (
    await escrow.initialize_escrow({
      escrow_properties: {
        engagement_id: plan.dealId,
        title: "EVRA deal",
        description: "The terms are held by the approver contract.",
        amount: toStroops(plan.amountCents),
        platform_fee: 0,
        receiver_memo: 0,
        roles: { approver: dealTerms, dispute_resolver: dealTerms, platform: disputeGate, service_provider: plan.creator, release_signer: plan.creator, receiver: plan.creator },
        milestones: [{ description: "The work both sides agreed", status: "pending", evidence: "", approved: false }],
        flags: { disputed: false, released: false, resolved: false },
        trustline: { address: USDC },
      },
    })
  ).signAndSend();
  return contractId;
}

export type DeviceStep = "deliver" | "request_changes" | "approve" | "release" | "dispute";

type Built = Awaited<ReturnType<DealTermsClient["fund"]>>;

/** What `me` is asked to sign for a call. Refuses a call the contract wouldn't accept, and anything more than the call. */
function toSign(tx: Built, step: string, me: Signer, payIn?: bigint) {
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, step));
  const [op] = tx.built!.operations;
  // A wallet sends its own transactions, so there the network asks for the sender's permission instead of naming it.
  const own = (e: xdr.SorobanAuthorizationEntry) => (e.credentials.type === "sorobanCredentialsSourceAccount" ? tx.built!.source : signerOf(e)?.address) === me.address;
  const mine = tx.simulationData.result.auth.find(own);
  if (op.type !== "invokeHostFunction" || !mine) throw new Error("Your account isn't part of this deal.");
  if (!onlyAllows(mine, op.func, me.address, payIn)) throw new Error("The network asked you to sign more than this step, so we stopped. Nothing changed. Please tell EVRA.");
  return { func: op.func, mine };
}

// Sent, but not seen to finish. It may still go through, so this can't say that nothing changed.
const UNCONFIRMED = "Stellar testnet didn't confirm this step in time. Reload the page to see whether it went through before you try again.";

/** Signs one call with the person's own account, sends it with any signatures others gave, and returns its hash once it is final. */
async function send(me: Signer, step: string, build: (c: DealTermsClient) => Promise<Built>, o: { payIn?: bigint; others?: xdr.SorobanAuthorizationEntry[]; refused?: string } = {}) {
  const { func, mine } = toSign(await twice(async () => build(await dealTermsClient(me.source))), step, me, o.payIn);
  const signed = mine.credentials.type === "sorobanCredentialsSourceAccount" ? mine : await me.permit(mine);
  const server = new rpc.Server(NET.rpcUrl);
  const sender = await twice(() => server.getAccount(me.source));
  // Signatures make a transaction bigger, so its fee is worked out again with them in place.
  const tx = await resimulateAndAssemble({ rpc: server, networkPassphrase: NET.networkPassphrase, timeoutInSeconds: 300 }, sender, func, [...(o.others ?? []), signed]).catch((e) => {
    console.error(e);
    const refused = e instanceof ContractError || e instanceof SimulationError;
    throw new Error(refused ? (o.refused ?? "Stellar testnet refused this step. Nothing changed. Try again.") : "Stellar testnet didn't answer. Nothing changed. Try again.");
  });
  return submit(server, await me.seal(tx), UNCONFIRMED);
}

export const fundEscrow = (me: Signer, escrow: string, plan: FundingPlan) =>
  send(me, "fund", (c) => c.fund({ escrow, brand: plan.brand, creator: plan.creator, terms: encodeTerms(plan.terms) }), { payIn: toStroops(plan.amountCents) });

export const takeStep = (me: Signer, escrow: string, step: DeviceStep) => send(me, step, (c) => (step === "approve" || step === "dispute" ? c[step]({ escrow, by: me.address }) : c[step]({ escrow })));

// A split needs both sides' signatures in one transaction, but the two people are on different devices at
// different times. So one side signs their half in advance, as an offer, and the other side's device adds
// its own half and sends both. Each half names the escrow and the exact share, so neither can be reused.

/** Signs this person's half of a split for the other side to accept later. Nothing is sent and nothing moves. */
export async function offerSplit(me: Signer, escrow: string, creatorBps: number, ledgers = (OFFER_DAYS * 86_400) / SECS_PER_LEDGER): Promise<string> {
  // Nobody is named as the sender, so the network asks for this account's own signature.
  const { mine } = toSign(await twice(async () => (await dealTermsClient()).settle({ escrow, creator_bps: creatorBps })), "settle", me);
  const { sequence } = await twice(() => new rpc.Server(NET.rpcUrl).getLatestLedger());
  return (await me.permit(mine, sequence + ledgers)).toXdr("base64");
}

/** Adds this person's half to the one the other side signed and sends both. */
export const acceptSplit = (me: Signer, escrow: string, creatorBps: number, theirs: string) =>
  // The call is built here from the share this person was shown. A half signed for any other share won't fit it.
  send(me, "settle", (c) => c.settle({ escrow, creator_bps: creatorBps }), {
    others: [xdr.SorobanAuthorizationEntry.fromXdr(theirs, "base64")],
    refused: "This offer can't be accepted any more. It has run out, or the dispute has moved on. Reload the page.",
  });

/** After the dispute deadline anyone may do this, so the one-time address sends it and no passkey is asked. */
export async function applyDefault(payer: Keypair, escrow: string) {
  const tx = await (await dealTermsClient(payer.publicKey())).apply_default({ escrow });
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, "apply_default"));
  const sent = await tx.signAndSend(contract.basicNodeSigner(payer, NET.networkPassphrase));
  return sent.sendTransactionResponse!.hash;
}
