"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { useJson } from "@/components/ui/client";

// Makes a passkey on this device and adds it to the smart account as a backup signer.
export function AddBackupPasskey() {
  const router = useRouter();
  const { busy, error, setError, post } = useJson();
  const [label, setLabel] = useState("");
  return (
    <form
      className="ev-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          const options = await post("/api/auth/passkey/register-options");
          if (!options) return;
          const response = await startRegistration({ optionsJSON: options as never });
          if (await post("/api/me/account", { action: "add_passkey", label, response })) {
            setLabel("");
            router.refresh();
          }
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <label className="ev-field">
        <span className="ev-label">Name this device</span>
        <input className="ev-input" required maxLength={40} placeholder="Work laptop" value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <button type="submit" className="ev-btn ev-btn--secondary" disabled={busy || !label.trim()}>
        {busy ? "Working…" : "Add a backup passkey"}
      </button>
      {error && (
        <p className="ev-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
