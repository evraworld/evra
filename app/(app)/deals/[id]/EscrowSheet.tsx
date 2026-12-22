import type { ReactNode } from "react";
import Link from "next/link";
import type { Locale } from "@/lib/db/schema";
import type { DealView } from "@/lib/deals/view";
import type { escrowFor } from "@/lib/deals/access";
import type { dealStrings } from "@/lib/i18n/deals";
import { explorerUrl, shortAddress } from "@/lib/chain/address";
import { defaultPayout, disputeEndsAt, hasEnded, reviewEndsAt, splitPayout } from "@/lib/chain/escrow";
import { signingPrompt, splitText } from "@/lib/chain/prompt";
import type { SplitOffer } from "@/lib/deals/split";
import { Badge, KeyValues, Sheet } from "@/components/ui";
import { Countdown } from "./DealClient";
import { AcceptSplit, EscrowStep, OfferSplit } from "./EscrowActions";

type Props = { v: DealView; offers: SplitOffer[]; escrow: NonNullable<Awaited<ReturnType<typeof escrowFor>>>; mine: boolean; t: ReturnType<typeof dealStrings>; fmt: (cents: number) => string; locale: Locale };

// The escrow of one deal: what it holds, and the steps this person can take now.
export function EscrowSheet({ v, escrow, offers, mine, t, fmt, locale }: Props) {
  const { state, contractId, amountCents } = escrow;
  const [isBrand, isCreator] = [v.side === "brand", v.side === "creator"];
  const [brand, creator] = [v.brand?.name ?? "The brand", v.creator?.name ?? "The creator"];
  const reviewEnds = state === "delivered" ? reviewEndsAt(escrow) : null;
  const disputeEnds = disputeEndsAt({ ...escrow, payout: null });
  const now = new Date();
  const over = !!reviewEnds && now >= reviewEnds;
  const left = escrow.changesAllowed - escrow.changesAsked;
  const ended = hasEnded(state);
  const base = { amountCents, contractId };
  const step = { dealId: v.deal.id };

  const steps: ReactNode[] = [];
  if (isBrand && state === "delivered") {
    steps.push(<EscrowStep key="approve" {...step} step="approve" prompt={signingPrompt({ kind: "approve_work", ...base, creator, bySilence: false })} labels={{ button: t.approvePay, confirm: t.liveConfirm }} />);
    if (left > 0 && !over)
      steps.push(
        <details key="changes">
          <summary className="ev-link">{t.requestChanges}</summary>
          <EscrowStep {...step} step="request_changes" variant="secondary" prompt={signingPrompt({ kind: "request_changes", ...base, creator, left: left - 1 })} labels={{ button: t.requestChanges, note: t.whatChange, noteHint: t.changesLeft(left) }} />
        </details>,
      );
  }
  if (isCreator && state === "funded") {
    if (v.milestones.some((m) => m.status === "pending")) steps.push(<p key="first" className="ev-hint">{t.markDeliveredFirst}</p>);
    else {
      steps.push(<p key="hint" className="ev-muted">{t.markDeliveredHint(v.current.terms.reviewDays)}</p>);
      steps.push(<EscrowStep key="deliver" {...step} step="deliver" prompt={signingPrompt({ kind: "mark_delivered", ...base, brand, reviewDays: v.current.terms.reviewDays })} labels={{ button: t.markDelivered }} />);
    }
  }
  if (isCreator && over) steps.push(<EscrowStep key="silent" {...step} step="approve" prompt={signingPrompt({ kind: "approve_work", ...base, creator, bySilence: true })} labels={{ button: t.approveSilent }} />);
  if (isCreator && state === "approved") steps.push(<EscrowStep key="release" {...step} step="release" prompt={signingPrompt({ kind: "release", ...base })} labels={{ button: t.release }} />);
  if ((state === "funded" || state === "delivered") && !(isBrand && over)) {
    const prompt = signingPrompt({ kind: "open_dispute", ...base, other: isBrand ? creator : brand, disputeDays: escrow.disputeWindowSecs / 86_400, killFeeCents: escrow.killFeeCents, delivered: !!escrow.deliveredAt });
    steps.push(
      <details key="dispute">
        <summary className="ev-link">{t.dispute}</summary>
        <EscrowStep {...step} step="dispute" variant="danger" prompt={prompt} labels={{ button: t.dispute, note: t.disputeWhy, noteHint: t.escrowDisputeHint }} />
      </details>,
    );
  }
  if (state === "disputed") {
    const other = isBrand ? creator : brand;
    const theirs = offers.filter((o) => o.side !== v.side);
    for (const o of offers) {
      const { creatorCents } = splitPayout(amountCents, o.creatorBps);
      const what = splitText(amountCents, creatorCents);
      steps.push(
        <div key={o.id} className="ev-stack">
          <p>{o.side === v.side ? t.offerMine(what, other) : t.offerTheirs(other, what)}</p>
          <p className="ev-hint">
            {t.offerLeft} <Countdown endsAt={o.expiresAt} locale={locale} over={t.offerOver} />
          </p>
          {o.side !== v.side && <AcceptSplit {...step} offerId={o.id} creatorBps={o.creatorBps} prompt={signingPrompt({ kind: "accept_split", ...base, creatorCents, other })} label={t.offerAccept} />}
        </div>,
      );
    }
    steps.push(<OfferSplit key="offer" {...step} {...base} other={other} variant={theirs.length ? "secondary" : undefined} labels={{ share: t.offerShare, hint: t.offerHint, button: t.offerSend }} />);
  }
  const byDefault = defaultPayout(escrow).creatorCents;
  // The contract lets anyone settle an overdue dispute, so this needs no account of the person's own.
  const settle = disputeEnds && now >= disputeEnds && <EscrowStep {...step} step="apply_default" prompt={signingPrompt({ kind: "apply_default", ...base, creatorCents: byDefault })} labels={{ button: t.applyDefault }} />;

  const tx = (hash: string) => (
    <a className="ev-link" dir="ltr" href={explorerUrl.tx(hash)} target="_blank" rel="noreferrer">
      {hash.slice(0, 10)}…
    </a>
  );
  const items: [string, ReactNode][] = [
    [
      t.escrowContract,
      <a key="c" className="ev-link" dir="ltr" href={explorerUrl.address(contractId)} target="_blank" rel="noreferrer">
        {shortAddress(contractId)}
      </a>,
    ],
  ];
  if (escrow.fundTx) items.push([t.escrowFundTx, tx(escrow.fundTx)]);
  const record = (address: string) => (
    <Link className="ev-link" dir="ltr" href={`/record/${address}`}>
      {shortAddress(address)}
    </Link>
  );
  items.push([t.escrowBrandRecord, record(escrow.funder)], [t.escrowCreatorRecord, record(escrow.receiver)]);
  if (reviewEnds) items.push([t.escrowDeliveredAt, escrow.deliveredAt!.toLocaleString()], [t.escrowReviewLeft, <Countdown key="left" endsAt={reviewEnds} locale={locale} over={t.escrowReviewOver} />]);
  if (disputeEnds) items.push([t.escrowDisputeLeft, <Countdown key="dispute" endsAt={disputeEnds} locale={locale} over={t.escrowDisputeOver} />]);

  return (
    <Sheet aria-labelledby="escrow">
      <div className="ev-stack">
        <div className="ev-spread">
          <h2 className="ev-h2" id="escrow">
            {t.escrow}
          </h2>
          <span className="ev-row" style={{ ["--gap" as string]: "8px" }}>
            <Badge tone="warn">Testnet</Badge>
            <Badge tone={state === "disputed" ? "bad" : state === "delivered" ? undefined : "ok"}>{t.escrowState[state]}</Badge>
          </span>
        </div>
        <strong>{ended ? t.escrowPaid(fmt(escrow.paidCents), fmt(amountCents - escrow.paidCents)) : t.escrowHeld(fmt(amountCents))}</strong>
        <KeyValues items={items} />
        {reviewEnds && v.side !== "staff" && <p className="ev-hint">{isBrand ? (over ? t.escrowLateBrand : t.escrowReviewBrand) : over ? t.escrowLateCreator : t.escrowReviewCreator}</p>}
        {state === "approved" && isBrand && <p className="ev-hint">{t.escrowApprovedBrand}</p>}
        {state === "disputed" && <p className="ev-hint">{t.escrowDisputed(splitText(amountCents, byDefault))}</p>}
        {v.side !== "staff" && !ended && (mine ? steps : <p className="ev-hint">{t.escrowOtherAccount}</p>)}
        {settle}
      </div>
    </Sheet>
  );
}
