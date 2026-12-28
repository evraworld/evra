"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { cx } from "./index";
import { signingError } from "@/lib/auth/passkey-error";
import type { SigningPrompt } from "@/lib/chain/prompt";

// Submit button that shows progress while a server action runs, so nobody taps twice.
export function SubmitButton({ children, pendingText, variant, block, small }: { children: ReactNode; pendingText?: ReactNode; variant?: "secondary" | "soft" | "danger" | "violet"; block?: boolean; small?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={cx("ev-btn", variant && `ev-btn--${variant}`, block && "ev-btn--block", small && "ev-btn--small")}>
      {pending ? (pendingText ?? "Working…") : children}
    </button>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="ev-dialog" onClose={onClose} aria-labelledby="ev-dialog-title">
      <div className="ev-stack">
        <h2 id="ev-dialog-title" className="ev-h2">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

// Every chain action goes through this: it shows what the person is about to sign, in plain words,
// and sends nothing until they confirm. `onSign` covers flows that sign on the device first (a passkey).
// `refresh` is false on the page that has to work without the server.
export function SignButton({ prompt, url, body, onSign, children, variant, small, disabled, refresh = true }: { prompt: SigningPrompt; url?: string; body?: unknown; onSign?: () => Promise<void>; children: ReactNode; variant?: "secondary" | "soft" | "danger" | "violet"; small?: boolean; disabled?: boolean; refresh?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function sign() {
    setBusy(true);
    setError(null);
    try {
      if (onSign) await onSign();
      else {
        const res = await fetch(url!, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
      }
      setOpen(false);
      if (refresh) router.refresh();
    } catch (e) {
      // The network's own failures aren't written for people, unlike every error this app throws.
      const busyNet = "Stellar testnet is busy. Wait a minute, reload the page to see where this is, then try again.";
      setError(e instanceof Error && e.name === "AxiosError" ? busyNet : signingError(e, busyNet));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" disabled={disabled} className={cx("ev-btn", variant && `ev-btn--${variant}`, small && "ev-btn--small")} onClick={() => (setError(null), setOpen(true))}>
        {children}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={prompt.title}>
        <dl className="ev-kv">
          {prompt.facts.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd dir="auto">{v}</dd>
            </div>
          ))}
        </dl>
        <p>{prompt.next}</p>
        <p className="ev-hint">You sign on your own device. EVRA never holds your keys and can&apos;t sign for you.</p>
        {error && (
          <p className="ev-error" role="alert">
            {error}
          </p>
        )}
        <div className="ev-row">
          <button type="button" className="ev-btn" disabled={busy} aria-busy={busy} onClick={sign}>
            {busy ? "Signing…" : prompt.confirm}
          </button>
          <button type="button" className="ev-btn ev-btn--secondary" disabled={busy} onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
      </Dialog>
    </>
  );
}

export function CopyButton({ text, label = "Copy", done = "Copied" }: { text: string; label?: string; done?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="ev-btn ev-btn--secondary ev-btn--small"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}

// Calls a JSON route and refreshes the page's server data on success; errors are shown in plain words.
export function ActionButton({ url, body, children, confirm, variant, small, block, onDone }: { url: string; body?: unknown; children: ReactNode; confirm?: string; variant?: "secondary" | "soft" | "danger" | "violet"; small?: boolean; block?: boolean; onDone?: (data: unknown) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="ev-stack" style={{ ["--gap" as string]: "6px" }}>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        className={cx("ev-btn", variant && `ev-btn--${variant}`, small && "ev-btn--small", block && "ev-btn--block")}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          setBusy(true);
          setError(null);
          try {
            const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
            onDone?.(data);
            if (data.next) router.push(data.next);
            else router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : children}
      </button>
      {error && (
        <span className="ev-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="ev-toast" role="status" aria-live="polite">
      {message}
    </div>
  );
}

export function useJson() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function post<T = Record<string, unknown>>(url: string, body?: unknown): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
      return data as T;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, post };
}

export type ButtonProps = ComponentProps<"button">;
