"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { EscrowOnChain } from "@/lib/chain";
import { explorerUrl, isAddress, shortAddress } from "@/lib/chain/address";
import { defaultPayout, disputeEndsAt, hasEnded, reviewEndsAt, splitPayout, stepsNow } from "@/lib/chain/escrow";
import { signingPrompt, splitText, type SigningPrompt } from "@/lib/chain/prompt";
import { formatMoney } from "@/lib/money";
import { Field, Input, KeyValues, Notice, Sheet, Textarea } from "@/components/ui";
import { CopyButton, SignButton } from "@/components/ui/client";

type Side = "brand" | "creator";
type Step = ReturnType<typeof stepsNow>["brand"][number] | "apply_default";

const LABEL: Record<Step, string> = { deliver: "Mark as delivered", request_changes: "Ask for changes", approve: "Approve the work", release: "Release the payment", dispute: "Open a dispute", apply_default: "Settle by the default" };
const STATE: Record<EscrowOnChain["state"], string> = { funded: "Funded. The work isn't marked delivered yet.", delivered: "Delivered. The brand is reviewing.", approved: "Approved. The creator can take the payment.", released: "Paid.", disputed: "In dispute.", settled: "Settled.", refunded: "Refunded." };

const chainCode = async () => ({ ...(await import("@/lib/chain/device-deal")), ...(await import("@/lib/chain/wallet")) });

export function Recover() {
  const [address, setAddress] = useState("");
  const [details, setDetails] = useState("");
  const [deal, setDeal] = useState<EscrowOnChain | null>(null);
  const [tx, setTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetched as the page opens, so signing still works if the site goes away after that.
  useEffect(() => void Promise.all([chainCode(), import("@/lib/chain/deal-contract"), import("@stellar/stellar-sdk"), import("smart-account-kit"), import("@simplewebauthn/browser"), import("@/lib/chain/stellar-wallet")]).catch(() => {}), []);

  async function find(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setTx(null);
    setDeal(null);
    try {
      if (!isAddress(address.trim(), "contract")) throw new Error("An escrow address starts with C and has 56 characters.");
      const found = await (await chainCode()).readDeal(address.trim());
      if (!found) throw new Error("EVRA's contract holds no deal for that escrow. Check the address.");
      setDeal(found);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ev-stack" style={{ ["--gap" as string]: "20px" }}>
      <Sheet>
        <form className="ev-stack" onSubmit={find}>
          <Field id="escrow" label="Escrow address" hint="It's in the email you got when the deal was funded, and in the Deal Room.">
            <Input id="escrow" dir="ltr" autoComplete="off" spellCheck={false} placeholder="C…" value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <details>
            <summary className="ev-link">On a device that hasn&apos;t signed for your account before?</summary>
            <Field id="details" label="Recovery details" hint="The text you copied from your Account page. It's public and can't sign anything. A Stellar wallet doesn't need it.">
              <Textarea id="details" dir="ltr" spellCheck={false} value={details} onChange={(e) => setDetails(e.target.value)} />
            </Field>
          </details>
          {error && (
            <p className="ev-error" role="alert">
              {error}
            </p>
          )}
          <button className="ev-btn" type="submit" disabled={busy || !address.trim()}>
            {busy ? "Asking the contract…" : "Find the deal"}
          </button>
        </form>
      </Sheet>
      {tx && (
        <Notice tone="ok" title="Done. The network confirmed it.">
          <a className="ev-link" dir="ltr" href={explorerUrl.tx(tx)} target="_blank" rel="noreferrer">
            {tx.slice(0, 16)}…
          </a>
          {!deal && <p>We couldn&apos;t read the deal again just now. Find it again to see where it stands.</p>}
        </Notice>
      )}
      {deal && <Deal key={deal.contractId} deal={deal} details={details} done={(hash, now) => (setTx(hash), setDeal(now))} />}
      <p className="ev-muted ev-small">This is a test network with test money. When EVRA is back, it reads what you did here from the contract.</p>
    </div>
  );
}

// The step went through, whether or not the network answers the next question. So a failed read never hides that.
const readAgain = async (contractId: string) => (await chainCode()).readDeal(contractId).catch(() => null);

function Deal({ deal, details, done }: { deal: EscrowOnChain; details: string; done: (tx: string, now: EscrowOnChain | null) => void }) {
  const [now] = useState(() => new Date());
  const { contractId, amountCents, state, terms } = deal;
  const base = { amountCents, contractId };
  const steps = stepsNow(deal, now);
  const reviewEnds = state === "delivered" ? reviewEndsAt({ ...deal, reviewWindowSecs: terms.reviewSecs }) : null;
  const disputeEnds = state === "disputed" ? disputeEndsAt({ ...deal, disputeWindowSecs: terms.disputeSecs }) : null;
  const byDefault = defaultPayout({ ...deal, killFeeCents: terms.killFeeCents }).creatorCents;

  const prompt: Record<Step, (side: Side) => SigningPrompt> = {
    deliver: () => signingPrompt({ kind: "mark_delivered", ...base, brand: "The brand", reviewDays: terms.reviewSecs / 86_400 }),
    request_changes: () => signingPrompt({ kind: "request_changes", ...base, creator: "The creator", left: terms.changes - deal.changesAsked - 1 }),
    approve: (side) => signingPrompt({ kind: "approve_work", ...base, creator: "The creator", bySilence: side === "creator" }),
    release: () => signingPrompt({ kind: "release", ...base }),
    dispute: (side) => signingPrompt({ kind: "open_dispute", ...base, other: side === "brand" ? "The creator" : "The brand", disputeDays: terms.disputeSecs / 86_400, killFeeCents: terms.killFeeCents, delivered: !!deal.deliveredAt }),
    apply_default: () => signingPrompt({ kind: "apply_default", ...base, creatorCents: byDefault }),
  };
  const signer = async (side: Side, sends = true) => {
    const { accountHere, signerFor } = await chainCode();
    return signerFor(await accountHere(side === "brand" ? deal.funder : deal.receiver, details), sends);
  };
  const act = (side: Side, step: Step) => async () => {
    const { applyDefault, oneTimePayer, takeStep } = await chainCode();
    const tx = step === "apply_default" ? await applyDefault(await oneTimePayer(), contractId) : await takeStep(await signer(side), contractId, step);
    done(tx, await readAgain(contractId));
  };
  const button = (side: Side, step: Step) => (
    <SignButton key={step} prompt={prompt[step](side)} onSign={act(side, step)} refresh={false} variant={step === "dispute" ? "danger" : step === "request_changes" ? "secondary" : undefined}>
      {LABEL[step]}
    </SignButton>
  );
  const facts: [ReactNode, ReactNode][] = [
    ["Amount", formatMoney(amountCents)],
    ["Brand", <span key="b" dir="ltr">{shortAddress(deal.funder)}</span>],
    ["Creator", <span key="c" dir="ltr">{shortAddress(deal.receiver)}</span>],
    ...(reviewEnds ? ([["Review ends", reviewEnds.toLocaleString()]] as [string, string][]) : []),
    ...(disputeEnds ? ([["Time to agree ends", disputeEnds.toLocaleString()], ["After that", splitText(amountCents, byDefault)]] as [string, string][]) : []),
    ...(hasEnded(state) ? ([["Paid out", splitText(amountCents, deal.paidCents)]] as [string, string][]) : []),
  ];
  return (
    <>
      <Sheet aria-labelledby="deal">
        <div className="ev-stack">
          <h2 className="ev-h2" id="deal">
            {STATE[state]}
          </h2>
          <KeyValues items={facts} />
          {steps.anyone.map((s) => button("creator", s))}
        </div>
      </Sheet>
      {(["brand", "creator"] as const).map(
        (side) =>
          (steps[side].length > 0 || state === "disputed") && (
            <Sheet key={side} aria-labelledby={side}>
              <div className="ev-stack">
                <h2 className="ev-h2" id={side}>
                  If you&apos;re the {side}
                </h2>
                {steps[side].map((s) => button(side, s))}
                {state === "disputed" && <Split side={side} deal={deal} signer={signer} done={done} />}
              </div>
            </Sheet>
          ),
      )}
    </>
  );
}

// Without EVRA in between, one side sends their signed offer to the other as text.
function Split({ side, deal, signer, done }: { side: Side; deal: EscrowOnChain; signer: (side: Side, sends?: boolean) => Promise<import("@/lib/chain/wallet").Signer>; done: (tx: string, now: EscrowOnChain | null) => void }) {
  const [share, setShare] = useState("");
  const [offer, setOffer] = useState<string | null>(null);
  const [theirs, setTheirs] = useState("");
  const [read, setRead] = useState<{ creatorBps: number; text: string } | null>(null);
  const { contractId, amountCents } = deal;
  const other = side === "brand" ? "The creator" : "The brand";
  const percent = Number(share);
  const valid = share.trim() !== "" && Number.isInteger(percent) && percent >= 0 && percent <= 100;
  const cents = (bps: number) => splitPayout(amountCents, bps).creatorCents;

  async function paste(text: string) {
    setTheirs(text);
    const { readSplit } = await import("@/lib/chain/deal-contract");
    const half = readSplit(text.trim());
    const from = side === "brand" ? deal.receiver : deal.funder;
    setRead(half && half.contractId === contractId && half.by === from ? { creatorBps: half.creatorBps, text: text.trim() } : null);
  }
  return (
    <>
      <Field id={`${side}-share`} label="Offer a split: the creator's share (%)" hint={valid ? splitText(amountCents, cents(percent * 100)) : "A whole number from 0 to 100. The rest goes back to the brand."}>
        <Input id={`${side}-share`} type="number" inputMode="numeric" min={0} max={100} step={1} value={share} onChange={(e) => (setShare(e.target.value), setOffer(null))} />
      </Field>
      <SignButton
        prompt={signingPrompt({ kind: "offer_split", amountCents, contractId, creatorCents: valid ? cents(percent * 100) : 0, other })}
        onSign={async () => setOffer(await (await chainCode()).offerSplit(await signer(side, false), contractId, percent * 100))}
        refresh={false}
        variant="secondary"
        disabled={!valid}
      >
        Sign this offer
      </SignButton>
      {offer && (
        <Notice title="Send this to the other side">
          <p>They paste it on this page to accept. It works only for this split of this deal.</p>
          <CopyButton text={offer} label="Copy the signed offer" />
        </Notice>
      )}
      <Field id={`${side}-theirs`} label="Accept their offer" hint={read ? `They offer ${splitText(amountCents, cents(read.creatorBps))}.` : theirs ? "That isn't an offer from the other side for this deal." : "Paste the signed offer they sent you."}>
        <Textarea id={`${side}-theirs`} dir="ltr" spellCheck={false} value={theirs} onChange={(e) => void paste(e.target.value)} />
      </Field>
      <SignButton
        prompt={signingPrompt({ kind: "accept_split", amountCents, contractId, creatorCents: read ? cents(read.creatorBps) : 0, other })}
        onSign={async () => {
          const { acceptSplit } = await chainCode();
          done(await acceptSplit(await signer(side), contractId, read!.creatorBps, read!.text), await readAgain(contractId));
        }}
        refresh={false}
        disabled={!read}
      >
        Accept this split
      </SignButton>
    </>
  );
}
