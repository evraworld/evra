import { formatMoney } from "@/lib/money";
import { shortAddress } from "./address";
import { OFFER_DAYS } from "./escrow";

// What someone is about to sign, in plain words: who it touches, how much moves, and what happens next.
// Every chain action in the app shows this before the person signs on their own device.

export type ChainAction =
  | { kind: "create_account"; label: string }
  | { kind: "fund_test"; account: string }
  | { kind: "add_signer"; account: string; label: string }
  | { kind: "remove_signer"; account: string; label: string; remaining: number }
  | { kind: "remove_unrecognised"; account: string; id: string }
  | { kind: "fund_escrow"; amountCents: number; brand: string; creator: string; from: string; to: string; reviewDays: number }
  | { kind: "mark_delivered"; amountCents: number; brand: string; contractId: string; reviewDays: number }
  | { kind: "request_changes"; amountCents: number; creator: string; contractId: string; left: number }
  | { kind: "approve_work"; amountCents: number; creator: string; contractId: string; bySilence: boolean }
  | { kind: "release"; amountCents: number; contractId: string }
  | { kind: "open_dispute"; amountCents: number; other: string; contractId: string; disputeDays: number; killFeeCents: number; delivered: boolean }
  | { kind: "apply_default"; amountCents: number; contractId: string; creatorCents: number }
  | { kind: "offer_split"; amountCents: number; contractId: string; creatorCents: number; other: string }
  | { kind: "accept_split"; amountCents: number; contractId: string; creatorCents: number; other: string };

export type SigningPrompt = { title: string; facts: [string, string][]; next: string; confirm: string };

const TESTNET = "Stellar testnet. Test money only.";

export const splitText = (amountCents: number, creatorCents: number) => `${formatMoney(creatorCents)} to the creator, ${formatMoney(amountCents - creatorCents)} back to the brand`;
const stays = (cents: number) => `Nothing moves yet. ${formatMoney(cents)} test USDC stays in the escrow`;

export function signingPrompt(a: ChainAction): SigningPrompt {
  switch (a.kind) {
    case "create_account":
      return {
        title: "Create your smart account",
        facts: [["Signer", `${a.label} (a passkey on this device)`], ["Amount", "Nothing moves"], ["Fee", "None"], ["Network", TESTNET]],
        next: "Your device asks for Face ID, a fingerprint or your screen lock, then your account is created in a few seconds. Only your passkey can sign for it.",
        confirm: "Create account",
      };
    case "fund_test":
      return {
        title: "Get test funds",
        facts: [["Into", shortAddress(a.account)], ["Amount", "$1,000 test USDC"], ["Network", TESTNET]],
        next: "The test money arrives in your account in a few seconds. It's worth nothing outside this test network, and you never owe it to anyone.",
        confirm: "Get test funds",
      };
    case "add_signer":
      return {
        title: `Add ${a.label} as a signer`,
        facts: [["Account", shortAddress(a.account)], ["New signer", `${a.label} (a passkey on this device)`], ["Amount", "Nothing moves"], ["Network", TESTNET]],
        next: `${a.label} can sign for this account from now on, the same as your other signers. You can remove it later.`,
        confirm: "Add this device",
      };
    case "remove_signer":
      return {
        title: `Remove ${a.label}`,
        facts: [["Account", shortAddress(a.account)], ["Removed signer", a.label], ["Amount", "Nothing moves"], ["Signers left", String(a.remaining)]],
        next: `${a.label} can no longer sign for this account. Your other ${a.remaining === 1 ? "signer keeps" : `${a.remaining} signers keep`} working. Every device except this one is signed out of EVRA.`,
        confirm: "Remove signer",
      };
    case "remove_unrecognised":
      return {
        title: "Remove a signer you don't recognise",
        facts: [["Account", shortAddress(a.account)], ["Removed signer", a.id], ["Amount", "Nothing moves"], ["Network", TESTNET]],
        next: "It can no longer act for this account. Your own devices keep working.",
        confirm: "Remove signer",
      };
    case "fund_escrow":
      return {
        title: `Put ${formatMoney(a.amountCents)} in escrow`,
        facts: [
          ["From", `${a.brand}, ${shortAddress(a.from)}`],
          ["Held for", `${a.creator}, ${shortAddress(a.to)}`],
          ["Amount", `${formatMoney(a.amountCents)} test USDC`],
          ["Network", TESTNET],
        ],
        next: `The money stays in the escrow while ${a.creator} does the work. It's paid to ${a.creator} when you approve, and they can approve it themselves if you don't answer within ${a.reviewDays} days of delivery. You can open a dispute until then. It holds the money until you both agree a split, or the default in the terms applies.`,
        confirm: "Sign and fund",
      };
    case "mark_delivered":
      return {
        title: "Mark the work as delivered",
        facts: [["To", a.brand], ["Escrow", shortAddress(a.contractId)], ["Amount", `Nothing moves yet. ${formatMoney(a.amountCents)} test USDC stays in the escrow`], ["Network", TESTNET]],
        next: `${a.brand} has ${a.reviewDays} ${a.reviewDays === 1 ? "day" : "days"} to review, starting now. It can't be undone. If they ask for changes, you mark it delivered again.`,
        confirm: "Sign and mark delivered",
      };
    case "request_changes":
      return {
        title: "Ask for changes",
        facts: [["To", a.creator], ["Escrow", shortAddress(a.contractId)], ["Amount", stays(a.amountCents)], ["Network", TESTNET]],
        next: `The review time stops until ${a.creator} delivers again. ${a.left === 0 ? "This is your last change request." : `You can ask ${a.left} more ${a.left === 1 ? "time" : "times"} after this.`}`,
        confirm: "Sign and ask for changes",
      };
    case "approve_work":
      return {
        title: a.bySilence ? "Approve your own work" : "Approve the work",
        facts: [["Paid to", a.creator], ["Escrow", shortAddress(a.contractId)], ["Amount", `${formatMoney(a.amountCents)} test USDC`], ["Network", TESTNET]],
        next: a.bySilence ? "The brand's review time is over, so the contract lets you approve. The next step moves the money to your account." : `${a.creator} can take the full amount as soon as you sign. It can't be undone, and the work can't be disputed after this.`,
        confirm: "Sign and approve",
      };
    case "release":
      return {
        title: `Release ${formatMoney(a.amountCents)} to your account`,
        facts: [["From", `The escrow, ${shortAddress(a.contractId)}`], ["Amount", `${formatMoney(a.amountCents)} test USDC, less 0.3% to Trustless Work`], ["Network", TESTNET]],
        next: "The money arrives in your account in a few seconds and the deal is complete. It goes on both sides' public record.",
        confirm: "Sign and release",
      };
    case "open_dispute":
      return {
        title: "Open a dispute",
        facts: [["With", a.other], ["Escrow", shortAddress(a.contractId)], ["Amount", stays(a.amountCents)], ["Network", TESTNET]],
        next: `You have ${a.disputeDays} days to agree a split together. After that the default applies: ${a.delivered ? `${formatMoney(a.killFeeCents)} to the creator and the rest back to the brand` : "everything goes back to the brand, because the work wasn't marked delivered"}. EVRA can't decide it for you.`,
        confirm: "Sign and open the dispute",
      };
    case "apply_default":
      return {
        title: "Settle by the default",
        facts: [["Amount", splitText(a.amountCents, a.creatorCents)], ["Escrow", shortAddress(a.contractId)], ["Network", TESTNET]],
        next: "The dispute time is over with no agreed split. Trustless Work keeps 0.3% of each payment. This ends the deal and can't be undone.",
        confirm: "Settle now",
      };
    case "offer_split":
      return {
        title: "Offer a split",
        facts: [["To", a.other], ["Amount", splitText(a.amountCents, a.creatorCents)], ["Escrow", shortAddress(a.contractId)], ["Network", TESTNET]],
        next: `Nothing moves yet. ${a.other} can accept for ${OFFER_DAYS} days, and you can't take the offer back once you sign it. If they accept, the deal ends with this split. Trustless Work keeps 0.3% of each payment.`,
        confirm: "Sign the offer",
      };
    case "accept_split":
      return {
        title: "Accept this split",
        facts: [["Offered by", a.other], ["Amount", splitText(a.amountCents, a.creatorCents)], ["Escrow", shortAddress(a.contractId)], ["Network", TESTNET]],
        next: "The money moves as soon as you sign, and the deal ends. It can't be undone. Trustless Work keeps 0.3% of each payment.",
        confirm: "Sign and settle",
      };
  }
}
