"use client";

import { useState } from "react";
import { SignButton } from "@/components/ui/client";
import type { DeviceAccount } from "@/lib/chain/device";
import type { FundingPlan } from "@/lib/chain/device-deal";
import type { SigningPrompt } from "@/lib/chain/prompt";
import type { Step } from "@/lib/deals/escrow";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
  return data;
}

// `device` is set on testnet. Then each step goes: the server checks it, this device signs and sends it,
// the server reads the result from the chain. On the simulated chain the first call does everything.
/** "unread" when testnet didn't answer while the page loaded, so we can't tell which passkeys sign for the account. */
export type Device = DeviceAccount | "unread";
function ready(device?: Device): DeviceAccount {
  if (device === "unread") throw new Error("Stellar testnet didn't answer when this page loaded. Nothing changed. Reload and try again.");
  if (!device) throw new Error("This account can't sign here. Set up a smart account first: Me, then Account and signers.");
  return device;
}
const onDevice = () => Promise.all([import("@/lib/chain/wallet"), import("@/lib/chain/device-deal")]);

export function FundEscrow({ dealId, device, prompt, label }: { dealId: string; device?: Device; prompt: SigningPrompt; label: string }) {
  const url = `/api/deals/${dealId}`;
  async function fund() {
    type Ready = { sign?: true; contractId: string | null; plan: FundingPlan };
    let to = await post<Ready>(url, { action: "fund_escrow" });
    if (!to.sign) return;
    const account = ready(device);
    const [{ oneTimePayer, openAccount }, { createEscrow, fundEscrow }] = await onDevice();
    const payer = await oneTimePayer();
    const plan = { ...to.plan, terms: { ...to.plan.terms, deliverBy: new Date(to.plan.terms.deliverBy) } };
    // The server keeps the first escrow it is given, so two people funding at once pay into the same one.
    if (!to.contractId) to = await post<Ready>(url, { action: "fund_escrow", contractId: await createEscrow(payer, plan) });
    if (!to.sign) return;
    const tx = await fundEscrow(await openAccount(account, payer.secret()), to.contractId!, plan);
    await post(url, { action: "fund_escrow", tx });
  }
  return (
    <SignButton prompt={prompt} onSign={fund} variant="secondary">
      {label}
    </SignButton>
  );
}

export type StepLabels = { button: string; note?: string; noteHint?: string; confirm?: string };

export function EscrowStep({ dealId, step, device, prompt, labels, variant }: { dealId: string; step: Step; device?: Device; prompt: SigningPrompt; labels: StepLabels; variant?: "secondary" | "danger" }) {
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const url = `/api/deals/${dealId}`;
  async function sign() {
    const body = { action: "escrow_step", step, note: note || undefined, liveConfirmed: confirmed };
    const to = await post<{ sign?: true; contractId: string }>(url, body);
    if (!to.sign) return;
    const account = step === "apply_default" ? null : ready(device);
    const [{ oneTimePayer, openAccount }, { applyDefault, takeStep }] = await onDevice();
    const payer = await oneTimePayer();
    const tx = step === "apply_default" ? await applyDefault(payer, to.contractId) : await takeStep(await openAccount(account!, payer.secret()), to.contractId, step);
    await post(url, { ...body, tx });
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
