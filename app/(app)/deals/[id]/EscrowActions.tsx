"use client";

import { useId, useState } from "react";
import { Field, Input } from "@/components/ui";
import { SignButton } from "@/components/ui/client";
import type { DeviceAccount } from "@/lib/chain/device";
import type { FundingPlan } from "@/lib/chain/device-deal";
import { splitPayout } from "@/lib/chain/escrow";
import { signingPrompt, splitText, type SigningPrompt } from "@/lib/chain/prompt";
import type { Step } from "@/lib/deals/escrow";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {
    throw new Error("The connection dropped. Reload the page to see whether this step went through before you try again.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
  return data;
}

// On testnet each step goes: the server checks it and answers with `sign`, this device signs and sends it,
// the server reads the result from the chain. On the simulated chain the first call does everything.
// `device` is what this person's passkey needs to sign, read from the chain at that moment.
type ToSign<T> = { sign?: true; contractId: string; device: DeviceAccount } & T;

/**
 * Runs the part of a step that happens on this device. When it fails, the step may still have gone through,
 * so the server looks at the chain, and the page is right once the person reloads it.
 */
async function onThisDevice(url: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (e) {
    await post(url, { action: "escrow_sync" }).catch(() => {});
    throw e;
  }
}
const chainCode = () => Promise.all([import("@/lib/chain/wallet"), import("@/lib/chain/device-deal")]);

export function FundEscrow({ dealId, prompt, label }: { dealId: string; prompt: SigningPrompt; label: string }) {
  const url = `/api/deals/${dealId}`;
  async function fund() {
    type Ready = { sign?: true; contractId: string | null; plan: FundingPlan; device: DeviceAccount };
    let to = await post<Ready>(url, { action: "fund_escrow" });
    if (!to.sign) return;
    await onThisDevice(url, async () => {
      const [{ oneTimePayer, openAccount }, { createEscrow, fundEscrow }] = await chainCode();
      const payer = await oneTimePayer();
      const plan = { ...to.plan, terms: { ...to.plan.terms, deliverBy: new Date(to.plan.terms.deliverBy) } };
      // The server keeps the first escrow it is given, so two people funding at once pay into the same one.
      if (!to.contractId) to = await post<Ready>(url, { action: "fund_escrow", contractId: await createEscrow(payer, plan) });
      if (!to.sign) return;
      const tx = await fundEscrow(await openAccount(to.device, payer.secret()), to.contractId!, plan);
      await post(url, { action: "fund_escrow", tx });
    });
  }
  return (
    <SignButton prompt={prompt} onSign={fund} variant="secondary">
      {label}
    </SignButton>
  );
}

export type StepLabels = { button: string; note?: string; noteHint?: string; confirm?: string };

export function EscrowStep({ dealId, step, prompt, labels, variant }: { dealId: string; step: Step; prompt: SigningPrompt; labels: StepLabels; variant?: "secondary" | "danger" }) {
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const url = `/api/deals/${dealId}`;
  async function sign() {
    const body = { action: "escrow_step", step, note: note || undefined, liveConfirmed: confirmed };
    const to = await post<ToSign<object>>(url, body);
    if (!to.sign) return;
    await onThisDevice(url, async () => {
      const [{ oneTimePayer, openAccount }, { applyDefault, takeStep }] = await chainCode();
      const payer = await oneTimePayer();
      const tx = step === "apply_default" ? await applyDefault(payer, to.contractId) : await takeStep(await openAccount(to.device, payer.secret()), to.contractId, step);
      await post(url, { ...body, tx });
    });
  }
  return (
    <div className="ev-stack">
      {labels.note && (
        <label className="ev-field">
          <span className="ev-label">{labels.note}</span>
          {labels.noteHint && <span className="ev-hint">{labels.noteHint}</span>}
          <textarea className="ev-textarea" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      {labels.confirm && (
        <label className="ev-toggle">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span className="ev-label">{labels.confirm}</span>
        </label>
      )}
      <SignButton prompt={prompt} onSign={sign} variant={variant} disabled={(!!labels.note && !note.trim()) || (!!labels.confirm && !confirmed)}>
        {labels.button}
      </SignButton>
    </div>
  );
}

// Offers to split what a disputed escrow holds. On testnet this device signs its half and the server keeps it
// for the other side; nothing is sent to the network, so there is no fee to pay.
export function OfferSplit({ dealId, amountCents, contractId, other, labels, variant }: { dealId: string; amountCents: number; contractId: string; other: string; labels: { share: string; hint: string; button: string }; variant?: "secondary" }) {
  const id = useId();
  const [share, setShare] = useState("");
  const percent = Number(share);
  const valid = share.trim() !== "" && Number.isInteger(percent) && percent >= 0 && percent <= 100;
  const creatorBps = valid ? percent * 100 : 0;
  const { creatorCents } = splitPayout(amountCents, creatorBps);
  const url = `/api/deals/${dealId}`;
  async function offer() {
    const body = { action: "offer_split", creatorBps };
    const to = await post<ToSign<object>>(url, body);
    if (to.sign) {
      const [{ openAccount }, { offerSplit }] = await chainCode();
      await post(url, { ...body, signed: await offerSplit(await openAccount(to.device), to.device, to.contractId, creatorBps) });
    }
    setShare("");
  }
  return (
    <div className="ev-stack">
      <Field id={id} label={labels.share} hint={valid ? splitText(amountCents, creatorCents) : labels.hint}>
        <Input id={id} aria-describedby={`${id}-hint`} type="number" inputMode="numeric" min={0} max={100} step={1} value={share} onChange={(e) => setShare(e.target.value)} />
      </Field>
      <SignButton prompt={signingPrompt({ kind: "offer_split", amountCents, contractId, creatorCents, other })} onSign={offer} variant={variant} disabled={!valid}>
        {labels.button}
      </SignButton>
    </div>
  );
}

// Accepts the other side's offer: this device adds its half to theirs and sends both.
export function AcceptSplit({ dealId, offerId, creatorBps, prompt, label }: { dealId: string; offerId: string; creatorBps: number; prompt: SigningPrompt; label: string }) {
  const url = `/api/deals/${dealId}`;
  async function accept() {
    const body = { action: "accept_split", offerId };
    const to = await post<ToSign<{ signed: string }>>(url, body);
    if (!to.sign) return;
    await onThisDevice(url, async () => {
      const [{ oneTimePayer, openAccount }, { acceptSplit }] = await chainCode();
      const payer = await oneTimePayer();
      // `creatorBps` is the share this person was shown, not one the server sends now.
      const tx = await acceptSplit(await openAccount(to.device, payer.secret()), to.device, payer, to.contractId, creatorBps, to.signed);
      await post(url, { ...body, tx });
    });
  }
  return (
    <SignButton prompt={prompt} onSign={accept}>
      {label}
    </SignButton>
  );
}
