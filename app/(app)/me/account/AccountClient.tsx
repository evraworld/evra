"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { SignButton, useJson } from "@/components/ui/client";
import { signingPrompt } from "@/lib/chain/prompt";
import { walletInputProblem } from "@/lib/chain/address";
import { KIT_CONFIG, birthOf, type DeviceAccount } from "@/lib/chain/device";
import { addPasskey, oneTimePayer, openAccount, signerFor } from "@/lib/chain/wallet";
import { TESTNET } from "@/lib/chain/testnet";

async function post(url: string, body?: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
  return data;
}

// Makes a passkey on this device, creates a smart account on testnet that only this passkey can sign for,
// then asks the server to link it. Nothing here can sign later without the device asking its owner again.
export function CreateSmartAccount() {
  const [label, setLabel] = useState("");
  const name = label.trim();
  async function create() {
    const optionsJSON = await post("/api/auth/passkey/register-options?for=account");
    const { SmartAccountKit, IndexedDBStorage } = await import("smart-account-kit");
    const kit = new SmartAccountKit({
      ...KIT_CONFIG,
      deployerSecret: (await oneTimePayer()).secret(),
      storage: new IndexedDBStorage(),
      // The passkey answers our server's challenge, not one made here, so the server can check who made it.
      webAuthn: { startRegistration: () => startRegistration({ optionsJSON }), startAuthentication } as never,
    });
    const created = await kit.createWallet("EVRA", name, { autoSubmit: true });
    if (!created.submitResult?.success) throw new Error("Your account couldn't be created on testnet. Nothing was charged. Try again.");
    const birth = birthOf((await kit.credentials.getForWallet()).find((c) => c.credentialId === created.credentialId)!);
    await post("/api/me/account", { action: "create_smart", label: name, address: created.contractId, birth, response: created.rawResponse });
  }
  return (
    <div className="ev-stack">
      <label className="ev-field">
        <span className="ev-label">Name this device</span>
        <input className="ev-input" required maxLength={40} placeholder="My phone" value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <SignButton prompt={signingPrompt({ kind: "create_account", label: name || "This device" })} onSign={create} disabled={!name}>
        Create my smart account
      </SignButton>
    </div>
  );
}

// Makes a passkey on this device and adds it to the smart account as a backup signer, after the signing prompt.
// On testnet (`device` is set) a passkey already on the account signs the change here, and the server confirms it.
export function AddBackupPasskey({ account, device }: { account: string; device?: DeviceAccount }) {
  const [label, setLabel] = useState("");
  const name = label.trim();
  async function add() {
    const options = await post("/api/auth/passkey/register-options?for=account");
    const response = await startRegistration({ optionsJSON: options as never });
    if (device) await addPasskey(device, response);
    await post("/api/me/account", { action: "add_passkey", label: name, response });
    setLabel("");
  }
  return (
    <div className="ev-stack">
      <label className="ev-field">
        <span className="ev-label">Name this device</span>
        <input className="ev-input" required maxLength={40} placeholder="Work laptop" value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <SignButton prompt={signingPrompt({ kind: "add_signer", account, label: name || "This device" })} onSign={add} variant="secondary" disabled={!name}>
        Add a backup passkey
      </SignButton>
    </div>
  );
}

// Testnet: a passkey on this device signs to take another signer off the account, then the server confirms it.
export function RemoveSigner({ device, signer, remaining }: { device: DeviceAccount; signer: { id: string; ref: string; label: string }; remaining: number }) {
  async function remove() {
    const target = device.passkeys.find((p) => p.id === signer.ref);
    // The contract would let the last passkey go, and that would lock the account for good.
    if (target && device.passkeys.length < 2) throw new Error("This is your last signer. Add a backup before you remove it.");
    if (target) {
      const kit = await openAccount(device, (await oneTimePayer()).secret());
      const result = await kit.signAndSubmitAdmin(await kit.rules.remove(target.rule));
      if (!result.success) throw new Error("That signer couldn't be removed on testnet. Nothing changed. Try again.");
    }
    await post("/api/me/account", { action: "remove_signer", id: signer.id });
  }
  return (
    <SignButton prompt={signingPrompt({ kind: "remove_signer", account: device.address, label: signer.label, remaining })} onSign={remove} variant="secondary" small>
      Remove
    </SignButton>
  );
}

// Takes the smart account off EVRA, for someone who didn't set it up or can't sign for it any more.
export function RemoveAccount({ email }: { email: string }) {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  return (
    <details className="ev-fold">
      <summary className="ev-label">Remove this account</summary>
      <form
        className="ev-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await post("/api/me/account", { action: "unlink_smart", code })) router.refresh();
        }}
      >
        <p className="ev-hint">
          Do this if you didn&apos;t set it up yourself, or can&apos;t sign for it any more. You can then set up a new one. It works only while no deal has paid through this account. Anything in it stays there. This also signs you out everywhere else and
          turns off Face ID sign-in. To be sure it&apos;s you, we email a code to <span dir="ltr">{email}</span>.
        </p>
        <div>
          <button type="button" className="ev-btn ev-btn--soft ev-btn--small" disabled={busy} onClick={async () => setSent(!!(await post("/api/auth/code", { email })) || sent)}>
            {sent ? "Send a new code" : "Email me a code"}
          </button>
        </div>
        {sent && (
          <>
            <label className="ev-field">
              <span className="ev-label">Code from the email</span>
              <input className="ev-input" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            </label>
            <div>
              <button className="ev-btn ev-btn--danger ev-btn--small" disabled={busy || code.length !== 6}>
                {busy ? "Working…" : "Remove this account"}
              </button>
            </div>
          </>
        )}
        {error && (
          <p className="ev-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}

// Testnet: takes a signer EVRA has no record of off the account. There is nothing for the server to update.
export function RemoveUnrecognised({ device, rule, id }: { device: DeviceAccount; rule: number; id: string }) {
  async function remove() {
    const kit = await openAccount(device, (await oneTimePayer()).secret());
    const result = await kit.signAndSubmitAdmin(await kit.rules.remove(rule));
    if (!result.success) throw new Error("That signer couldn't be removed on testnet. Nothing changed. Try again.");
  }
  return (
    <SignButton prompt={signingPrompt({ kind: "remove_unrecognised", account: device.address, id })} onSign={remove} variant="danger" small>
      Remove
    </SignButton>
  );
}

// Links a wallet someone already uses. The address is checked as they type, before anything is sent.
// Testnet: links a Stellar wallet once it has signed something only its owner can sign. Nothing is sent to the network.
export function ConnectStellarWallet() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const { pickWallet } = await import("@/lib/chain/stellar-wallet");
      const { address, wallet } = await pickWallet();
      const { sign } = await post("/api/me/account", { action: "link_wallet", address });
      const { signedTxXdr } = await wallet.signTransaction(sign, { networkPassphrase: TESTNET.networkPassphrase, address }).catch(() => {
        throw new Error("Your wallet didn't confirm it's yours, so it isn't connected.");
      });
      await post("/api/me/account", { action: "link_wallet", address, signed: signedTxXdr });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ev-stack">
      <p className="ev-hint">Your wallet asks you to sign once, to show it&apos;s yours. Nothing moves and there is no fee.</p>
      <button type="button" className="ev-btn ev-btn--secondary" disabled={busy} aria-busy={busy} onClick={connect}>
        {busy ? "Waiting for your wallet…" : "Connect a wallet"}
      </button>
      {error && (
        <p className="ev-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Testnet: fills an account with test money that nobody lends it. A wallet signs for its own.
export function GetTestFunds({ account, wallet }: { account: string; wallet: boolean }) {
  async function fill() {
    const { fundSmartAccount, fundWallet } = await import("@/lib/chain/test-funds");
    if (wallet) await fundWallet(await signerFor({ address: account, wallet }));
    else await fundSmartAccount(account);
  }
  return (
    <SignButton prompt={signingPrompt({ kind: "fund_test", account })} onSign={fill} variant="soft" small>
      Get test funds
    </SignButton>
  );
}

// The simulated chain has no wallet apps, so there an address is enough.
export function ConnectWallet() {
  const router = useRouter();
  const { busy, error, post } = useJson();
  const [address, setAddress] = useState("");
  const problem = address.trim() ? walletInputProblem(address) : null;
  return (
    <form
      className="ev-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (walletInputProblem(address)) return;
        if (await post("/api/me/account", { action: "link_wallet", address })) {
          setAddress("");
          router.refresh();
        }
      }}
    >
      <label className="ev-field">
        <span className="ev-label">Wallet address</span>
        <input
          className="ev-input"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          placeholder="G…"
          aria-invalid={!!problem}
          aria-describedby="wallet-hint"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <span id="wallet-hint" className={problem ? "ev-error" : "ev-hint"} role={problem ? "alert" : undefined}>
          {problem ?? "The public address from your wallet app. EVRA never asks for your secret key."}
        </span>
      </label>
      <button type="submit" className="ev-btn ev-btn--secondary" disabled={busy || !address.trim() || !!problem}>
        {busy ? "Working…" : "Connect wallet"}
      </button>
      {error && (
        <p className="ev-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
