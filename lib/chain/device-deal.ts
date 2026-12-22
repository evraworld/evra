import type { Keypair } from "@stellar/stellar-sdk";
import type { SmartAccountKit } from "smart-account-kit";
import { contractError, dealTermsClient, encodeTerms, explainError, toStroops, type DealTermsClient } from "./deal-contract";
import type { ChainTerms } from "./escrow";
import { TESTNET } from "./testnet";

// Browser only. Sends a deal's steps to Stellar testnet from the device of the person taking them.
// `payer` is a one-time address that pays the network fee; the smart account signs what the step does.

const NET = { rpcUrl: TESTNET.rpcUrl, networkPassphrase: TESTNET.networkPassphrase };

export type FundingPlan = { dealId: string; title: string; brand: string; creator: string; amountCents: number; terms: ChainTerms };

/** Creates a Trustless Work escrow for one deal, empty and with nobody able to change it. Returns its address. */
export async function createEscrow(payer: Keypair, plan: FundingPlan): Promise<string> {
  const { Address, Asset, contract } = await import("@stellar/stellar-sdk");
  const options = { ...NET, publicKey: payer.publicKey(), ...contract.basicNodeSigner(payer, NET.networkPassphrase) };
  const deployed = await (await contract.Client.deploy(null, { ...options, wasmHash: TESTNET.escrowWasmHash, salt: crypto.getRandomValues(new Uint8Array(32)) as never, address: payer.publicKey() })).signAndSend();
  const contractId = deployed.result.options.contractId;
  const escrow = await contract.Client.from<{ initialize_escrow(a: { escrow_properties: unknown }): Promise<{ signAndSend(): Promise<unknown> }> }>({ ...options, contractId });
  const usdc = new Asset("USDC", TESTNET.usdcIssuer).contractId(NET.networkPassphrase);
  const { dealTerms, disputeGate } = TESTNET;
  await (
    await escrow.initialize_escrow({
      escrow_properties: {
        engagement_id: plan.dealId,
        title: plan.title,
        description: "An EVRA deal. The terms are held by the approver contract.",
        amount: toStroops(plan.amountCents),
        platform_fee: 0,
        receiver_memo: 0,
        roles: { approver: dealTerms, dispute_resolver: dealTerms, platform: disputeGate, service_provider: plan.creator, release_signer: plan.creator, receiver: plan.creator },
        milestones: [{ description: plan.title, status: "pending", evidence: "", approved: false }],
        flags: { disputed: false, released: false, resolved: false },
        trustline: { address: Address.fromString(usdc).toString() },
      },
    })
  ).signAndSend();
  return contractId;
}

export type DeviceStep = "deliver" | "request_changes" | "approve" | "release" | "dispute";

/** Signs one call with the person's passkey, sends it and returns the transaction hash once it is final. */
async function send(kit: SmartAccountKit, step: string, build: (c: DealTermsClient) => ReturnType<DealTermsClient["fund"]>) {
  const tx = await build(await dealTermsClient(kit.deployerPublicKey));
  // Ask for a signature only for a step the contract would accept.
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, step));
  const result = await kit.signAndSubmit(tx);
  if (!result.success) throw new Error("Stellar testnet didn't accept this step. Nothing changed. Try again.");
  return result.hash;
}

export const fundEscrow = (kit: SmartAccountKit, escrow: string, plan: FundingPlan) =>
  send(kit, "fund", (c) => c.fund({ escrow, brand: plan.brand, creator: plan.creator, terms: encodeTerms(plan.terms) }));

export const takeStep = (kit: SmartAccountKit, escrow: string, step: DeviceStep) =>
  send(kit, step, (c) => (step === "approve" || step === "dispute" ? c[step]({ escrow, by: kit.contractId! }) : c[step]({ escrow })));

/** After the dispute deadline anyone may do this, so the one-time address sends it and no passkey is asked. */
export async function applyDefault(payer: Keypair, escrow: string) {
  const { contract } = await import("@stellar/stellar-sdk");
  const tx = await (await dealTermsClient(payer.publicKey())).apply_default({ escrow });
  const code = contractError(tx);
  if (code !== null) throw new Error(explainError(code, "apply_default"));
  const sent = await tx.signAndSend(contract.basicNodeSigner(payer, NET.networkPassphrase));
  return sent.sendTransactionResponse!.hash;
}
