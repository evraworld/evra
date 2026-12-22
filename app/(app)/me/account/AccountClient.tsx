"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { SignButton, useJson } from "@/components/ui/client";
import { signingPrompt } from "@/lib/chain/prompt";
import { walletInputProblem } from "@/lib/chain/address";
import { KIT_CONFIG, birthOf, deviceCredential, fromHex, p256FromSpki, type DeviceAccount } from "@/lib/chain/device";
import { TESTNET } from "@/lib/chain/testnet";

async function post(url: string, body?: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work. Try again.");
  return data;
}

// Creating an account and changing its signers cost more than the free relayer accepts. So the device pays
// the fee itself, from a one-time address it fills with free test XLM. That key is made here, used once and
// never sent anywhere. It pays the fee and has no say over the account.
async function oneTimePayer() {
  const { Keypair } = await import("@stellar/stellar-sdk");
  const payer = Keypair.random();
  if (!(await fetch(`${TESTNET.friendbot}?addr=${payer.publicKey()}`)).ok) throw new Error("The testnet faucet didn't answer. Try again in a minute.");
  return { deployerSecret: payer.secret() };
}

// Opens the smart account on this device, ready to sign with a passkey the device holds.
// The kit checks the account against the chain before it lets anything sign.
async function openAccount(account: DeviceAccount) {
  const { SmartAccountKit, IndexedDBStorage } = await import("smart-account-kit");
  const storage = new IndexedDBStorage();
  const known = new Set((await storage.getAll()).map((c) => c.credentialId));
  let mine = account.passkeys.find((p) => known.has(p.id)) ?? (account.passkeys.length === 1 ? account.passkeys[0] : undefined);
  if (!mine) {
    // A device that has never used this account: ask which of the account's passkeys it holds.
    // The answer only picks a passkey. The chain checks the real signature later.
    const challenge = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const held = await startAuthentication({ optionsJSON: { challenge, rpId: location.hostname, allowCredentials: account.passkeys.map((p) => ({ id: p.id, type: "public-key" })) } });
    mine = account.passkeys.find((p) => p.id === held.id);
  }
  if (!mine) throw new Error("This device has no passkey for your account.");
  if (!known.has(mine.id)) await storage.save(deviceCredential(account, mine));
  const kit = new SmartAccountKit({ ...KIT_CONFIG, ...(await oneTimePayer()), storage });
  await kit.connectWallet({ contractId: account.address, credentialId: mine.id });
  return kit;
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
      ...(await oneTimePayer()),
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
  async function addOnChain(device: DeviceAccount, made: { id: string; response: { publicKey?: string } }) {
    if (!made.response.publicKey) throw new Error("This browser can't share the new passkey's public key. Try another browser.");
    const { createDefaultContext, createWebAuthnSigner } = await import("smart-account-kit");
    const kit = await openAccount(device);
    // The backup gets a rule of its own, so either passkey can sign alone.
    const backup = createWebAuthnSigner(TESTNET.webauthnVerifier, fromHex(await p256FromSpki(made.response.publicKey)), made.id);
    const result = await kit.signAndSubmitAdmin(await kit.rules.add(createDefaultContext(), name, [backup], new Map()));
    if (!result.success) throw new Error("The backup couldn't be added on testnet. Nothing changed. Try again.");
  }
  async function addPasskey() {
    const options = await post("/api/auth/passkey/register-options?for=account");
    const response = await startRegistration({ optionsJSON: options as never });
    if (device) await addOnChain(device, response);
    await post("/api/me/account", { action: "add_passkey", label: name, response });
    setLabel("");
  }
  return (
    <div className="ev-stack">
      <label className="ev-field">
        <span className="ev-label">Name this device</span>
        <input className="ev-input" required maxLength={40} placeholder="Work laptop" value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <SignButton prompt={signingPrompt({ kind: "add_signer", account, label: name || "This device" })} onSign={addPasskey} variant="secondary" disabled={!name}>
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
      const kit = await openAccount(device);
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

// Testnet: takes a signer EVRA has no record of off the account. There is nothing for the server to update.
export function RemoveUnrecognised({ device, rule, id }: { device: DeviceAccount; rule: number; id: string }) {
  async function remove() {
    const kit = await openAccount(device);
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
