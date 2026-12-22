import type { Keypair, xdr } from "@stellar/stellar-sdk";
import type { SmartAccountKit } from "smart-account-kit";
import { USDC, contractError, dealTermsClient, encodeTerms, explainError, onlyAllows, signerOf, toStroops, twice, type DealTermsClient } from "./deal-contract";
import type { DeviceAccount } from "./device";
import { OFFER_DAYS, type ChainTerms } from "./escrow";
import { SECS_PER_LEDGER, TESTNET } from "./testnet";

// Browser only. Sends a deal's steps to Stellar testnet from the device of the person taking them.
// `payer` is a one-time address that pays the network fee; the smart account signs what the step does.

const NET = { rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase };

export type FundingPlan = { dealId: string; brand: string; creator: string; amountCents: number; terms: ChainTerms };

/**
 * Creates a Trustless Work escrow for one deal, empty and with nobody able to change it. Returns its address.
 * It is public for good, so it carries the deal's id but not what the deal is about.
 */
export async function createEscrow(payer: Keypair, plan: FundingPlan): Promise<string> {
  const { contract } = await import("@stellar/stellar-sdk");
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

// Sent, but not seen to finish. It may still go through, so this can't say that nothing changed.
const UNCONFIRMED = "Stellar testnet didn't confirm this step in time. Reload the page to see whether it went through before you try again.";

type Built = Awaited<ReturnType<DealTermsClient["fund"]>>;

/** What this account is asked to sign for a call. Refuses a call the contract wouldn't accept, and anything more than the call. */
function toSign(tx: Built, step: string, account: string, payIn?: bigint) {
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, step));
  const [op] = tx.built!.operations;
  const mine = tx.simulationData.result.auth.find((e) => signerOf(e)?.address === account);
  if (op.type !== "invokeHostFunction" || !mine) throw new Error("Your account isn't part of this deal.");
  if (!onlyAllows(mine, op.func, payIn)) throw new Error("The network asked you to sign more than this step, so we stopped. Nothing changed. Please tell EVRA.");
  return { func: op.func, mine };
}

/** Signs one call with the person's passkey, sends it and returns the transaction hash once it is final. */
async function send(kit: SmartAccountKit, step: string, build: (c: DealTermsClient) => Promise<Built>, payIn?: bigint) {
  const tx = await twice(async () => build(await dealTermsClient(kit.deployerPublicKey)));
  toSign(tx, step, kit.contractId!, payIn);
  const result = await kit.signAndSubmit(tx);
  if (!result.success) throw new Error(UNCONFIRMED);
  return result.hash;
}

export const fundEscrow = (kit: SmartAccountKit, escrow: string, plan: FundingPlan) =>
  send(kit, "fund", (c) => c.fund({ escrow, brand: plan.brand, creator: plan.creator, terms: encodeTerms(plan.terms) }), toStroops(plan.amountCents));

export const takeStep = (kit: SmartAccountKit, escrow: string, step: DeviceStep) =>
  send(kit, step, (c) => (step === "approve" || step === "dispute" ? c[step]({ escrow, by: kit.contractId! }) : c[step]({ escrow })));

// A split needs both sides' signatures in one transaction, but the two people are on different devices at
// different times. So one side signs their half in advance, as an offer, and the other side's device adds
// its own half and sends both. Each half names the escrow and the exact share, so neither can be reused.

type Passkeys = Pick<DeviceAccount, "passkeys">;

const splitCall = async (kit: SmartAccountKit, escrow: string, creatorBps: number) =>
  toSign(await twice(async () => (await dealTermsClient()).settle({ escrow, creator_bps: creatorBps })), "settle", kit.contractId!);

async function signHalf(kit: SmartAccountKit, account: Passkeys, entry: xdr.SorobanAuthorizationEntry, lastLedger?: number) {
  const passkey = account.passkeys.find((p) => p.id === kit.credentialId);
  if (!passkey) throw new Error("This device has no passkey for your account.");
  return kit.signAuthEntry(entry, { expiration: lastLedger, contextRuleIds: [passkey.rule] });
}

/** Signs this person's half of a split for the other side to accept later. Nothing is sent and nothing moves. */
export async function offerSplit(kit: SmartAccountKit, account: Passkeys, escrow: string, creatorBps: number, ledgers = (OFFER_DAYS * 86_400) / SECS_PER_LEDGER): Promise<string> {
  const { mine } = await splitCall(kit, escrow, creatorBps);
  const { sequence } = await kit.rpc.getLatestLedger();
  return (await signHalf(kit, account, mine, sequence + ledgers)).toXdr("base64");
}

/** Adds this person's half to the one the other side signed, sends both and returns the transaction hash once it is final. */
export async function acceptSplit(kit: SmartAccountKit, account: Passkeys, payer: Keypair, escrow: string, creatorBps: number, theirs: string): Promise<string> {
  const [{ xdr }, { ContractError, SimulationError, resimulateAndAssemble }] = await Promise.all([import("@stellar/stellar-sdk"), import("smart-account-kit")]);
  // The call is built here from the share this person was shown. A half signed for any other share won't fit it.
  const { func, mine } = await splitCall(kit, escrow, creatorBps);
  const halves = [xdr.SorobanAuthorizationEntry.fromXdr(theirs, "base64"), await signHalf(kit, account, mine)];
  const source = await kit.rpc.getAccount(payer.publicKey());
  const tx = await resimulateAndAssemble({ rpc: kit.rpc, networkPassphrase: NET.networkPassphrase, timeoutInSeconds: 60 }, source, func, halves).catch((e) => {
    const refused = e instanceof ContractError || e instanceof SimulationError;
    throw new Error(refused ? "This offer can't be accepted any more. It has run out, or the dispute has moved on. Reload the page." : "Stellar testnet didn't answer. Nothing changed. Try again.");
  });
  tx.sign(payer);
  const sent = await kit.rpc.sendTransaction(tx);
  const done = sent.status === "ERROR" ? null : await kit.rpc.pollTransaction(sent.hash, { attempts: 20 });
  if (done?.status !== "SUCCESS") throw new Error(UNCONFIRMED);
  return sent.hash;
}

/** After the dispute deadline anyone may do this, so the one-time address sends it and no passkey is asked. */
export async function applyDefault(payer: Keypair, escrow: string) {
  const { contract } = await import("@stellar/stellar-sdk");
  const tx = await (await dealTermsClient(payer.publicKey())).apply_default({ escrow });
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, "apply_default"));
  const sent = await tx.signAndSend(contract.basicNodeSigner(payer, NET.networkPassphrase));
  return sent.sendTransactionResponse!.hash;
}
