import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { ContextRule } from "smart-account-kit-bindings";
import { POST } from "@/app/api/me/account/route";
import { POST as faceId } from "@/app/api/auth/passkey/register/route";
import { POST as faceIdOptions } from "@/app/api/auth/passkey/register-options/route";
import { createSession, currentUser } from "@/lib/auth/session";
import { getChain } from "@/lib/chain";
import { encodeAddress } from "@/lib/chain/address";
import { accountsFor, linkAccount, unrecognised } from "@/lib/chain/accounts";
import { readRules, signersIn } from "@/lib/chain/stellar";
import { TESTNET } from "@/lib/chain/testnet";
import { startOtp } from "@/lib/auth/otp";
import { getDb } from "@/lib/db";
import { dealEscrows, passkeys } from "@/lib/db/schema";
import { latestTo } from "@/lib/messages";
import { findOrCreateUser } from "@/lib/users";
import { softPasskey } from "../live/soft-passkey";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
}));
beforeEach(() => jar.clear());

const post = (handler: typeof POST, body: unknown) => handler(new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) }), undefined);
/** Signs in on a new device. What comes back stands for that device's cookies. */
const signIn = async (id: string) => {
  await createSession(await getDb(), id);
  return new Map(jar);
};
const isIn = async (device: Map<string, string>) => {
  jar.clear();
  device.forEach((v, k) => jar.set(k, v));
  return (await currentUser())?.id;
};

describe("removing a lost device", () => {
  it("takes away its Face ID sign-in and signs it out, and keeps this device signed in", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "lost-phone@example.com");
    const { user: other } = await findOrCreateUser(db, "bystander@example.com");
    const address = encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32)));
    const chain = await getChain();
    for (const [id, label] of [["lost-phone-key", "Phone"], ["lost-laptop-key", "Laptop"]]) await chain.addSigner(address, { id, label, kind: "passkey" });
    const acct = await linkAccount(db, user.id, { address, kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: "lost-phone-key" }, { kind: "passkey", label: "Laptop", ref: "lost-laptop-key" }] });
    await db.insert(passkeys).values([{ id: "lost-phone-key", userId: user.id, publicKey: "x" }, { id: "lost-laptop-key", userId: user.id, publicKey: "y" }]);

    const bystander = await signIn(other.id);
    const phone = await signIn(user.id);
    const laptop = await signIn(user.id);

    const res = await post(POST, { action: "remove_signer", id: acct.signers.find((s) => s.label === "Phone")!.id });
    expect(res.status).toBe(200);
    expect((await db.select().from(passkeys).where(eq(passkeys.userId, user.id))).map((p) => p.id)).toEqual(["lost-laptop-key"]);
    expect(await isIn(phone)).toBeUndefined();
    expect(await isIn(laptop)).toBe(user.id);
    expect(await isIn(bystander)).toBe(other.id);
  });
});

describe("someone else in your EVRA account", () => {
  it("is thrown out for good: signed out, and Face ID sign-in off everywhere but on devices that sign for the account", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "intruded@example.com");
    const { user: other } = await findOrCreateUser(db, "bystander2@example.com");
    await linkAccount(db, user.id, { address: encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32))), kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: "own-phone" }] });
    await db.insert(passkeys).values([{ id: "own-phone", userId: user.id, publicKey: "x" }, { id: "intruders-face-id", userId: user.id, publicKey: "y" }, { id: "bystanders-face-id", userId: other.id, publicKey: "z" }]);
    const [intruder, bystander, me] = [await signIn(user.id), await signIn(other.id), await signIn(user.id)];

    expect((await post(POST, { action: "sign_out_others" })).status).toBe(200);
    expect((await db.select().from(passkeys).where(eq(passkeys.userId, user.id))).map((p) => p.id)).toEqual(["own-phone"]);
    expect(await db.select().from(passkeys).where(eq(passkeys.userId, other.id))).toHaveLength(1);
    expect(await isIn(intruder)).toBeUndefined();
    expect(await isIn(me)).toBe(user.id);
    expect(await isIn(bystander)).toBe(other.id);
  });

  it("can't turn on Face ID sign-in without the owner hearing of it", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "quiet-face-id@example.com");
    await signIn(user.id);
    const optionsJSON = await (await post(faceIdOptions, {})).json();
    const response = await softPasskey("http://localhost:3000").startRegistration({ optionsJSON });
    expect((await post(faceId, { response, deviceName: "Win32" })).status).toBe(200);
    const [mail] = await latestTo(db, user.email);
    expect(mail).toMatchObject({ template: "account_change", subject: "Face ID sign-in was turned on for a device." });
    // The email has to name the button that throws the intruder out: there is no list of devices to remove one from.
    expect(mail.body).toContain("Sign out everywhere else");
  });

  it("gets no way in from a passkey that was refused", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "refused-passkey@example.com");
    await signIn(user.id);
    const optionsJSON = await (await post(faceIdOptions, {})).json();
    const response = await softPasskey("http://localhost:3000").startRegistration({ optionsJSON });
    // There is no smart account to add it to, so nothing may be left behind.
    expect((await post(POST, { action: "add_passkey", label: "Phone", response })).status).toBe(404);
    expect(await db.select().from(passkeys).where(eq(passkeys.userId, user.id))).toEqual([]);
  });

  // An intruder can set up the smart account of someone who has none. Its passkey signs in too, so signing out isn't enough.
  async function planted(email: string) {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, email);
    const address = encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32)));
    await linkAccount(db, user.id, { address, kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: `planted-${email}` }] });
    await db.insert(passkeys).values({ id: `planted-${email}`, userId: user.id, publicKey: "x" });
    const intruder = await signIn(user.id);
    await signIn(user.id);
    const code = async () => {
      await startOtp(db, email);
      return (await latestTo(db, email))[0].subject.match(/\d{6}/)![0];
    };
    return { db, user, address, intruder, code };
  }

  it("loses the smart account they set up, once the owner proves the email is theirs", async () => {
    const { db, user, intruder, code } = await planted("planted@example.com");
    // They can still sign in with that account's passkey, and use that to turn on Face ID sign-in again.
    await db.insert(passkeys).values({ id: "planted-face-id", userId: user.id, publicKey: "y" });
    // A signed-in session isn't enough, or a thief could swap the owner's account for their own.
    expect((await post(POST, { action: "unlink_smart", code: "000000" })).status).toBe(400);
    expect(await accountsFor(db, user.id)).toHaveLength(1);
    expect((await post(POST, { action: "unlink_smart", code: await code() })).status).toBe(200);
    expect(await accountsFor(db, user.id)).toEqual([]);
    expect(await db.select().from(passkeys).where(eq(passkeys.userId, user.id))).toEqual([]);
    expect((await latestTo(db, user.email))[0].subject).toMatch(/smart account .* was removed/);
    expect(await isIn(intruder)).toBeUndefined();
  });

  it("can't make anyone lose an account that a deal pays into", async () => {
    const { db, user, address, code } = await planted("in-use@example.com");
    await db.insert(dealEscrows).values({ dealId: crypto.randomUUID(), contractId: encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32))), funder: encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32))), receiver: address, state: "funded", amountCents: 100, reviewWindowSecs: 1, disputeWindowSecs: 1, killFeeCents: 0, deliverBy: new Date() });
    expect((await post(POST, { action: "unlink_smart", code: await code() })).status).toBe(409);
    expect(await accountsFor(db, user.id)).toHaveLength(1);
  });
});

const key = (id: string) => Buffer.concat([Buffer.alloc(65, 4), Buffer.from(id, "base64url")]);
const passkeySigner = (id: string) => ({ tag: "External", values: [TESTNET.webauthnVerifier, key(id)] }) as const;
const rule = (id: number, signers: unknown[], over: object = {}) => ({ id, name: "", context_type: { tag: "Default" }, policies: [], policy_ids: [], signer_ids: [], signers, valid_until: null, ...over }) as unknown as ContextRule;

describe("reading who can sign for a smart account", () => {
  const G = encodeAddress("account", new Uint8Array(32).fill(7));
  const verifier = encodeAddress("contract", new Uint8Array(32).fill(8));

  it("finds a signer on a high rule number, past the gaps that removed ones leave", async () => {
    const live = new Map([[2, rule(2, [])], [41, rule(41, [])]]);
    expect((await readRules(2, async (id) => live.get(id) ?? null)).map((r) => r.id)).toEqual([2, 41]);
  });

  it("asks for no more rules than it needs on an account that has never removed one", async () => {
    const asked: number[] = [];
    await readRules(1, async (id) => (asked.push(id), id === 0 ? rule(0, []) : null));
    expect(asked).toEqual([0, 1, 2]);
  });

  it("refuses to answer when a rule can't be found or the network fails", async () => {
    await expect(readRules(2, async (id) => (id === 0 ? rule(0, []) : null))).rejects.toMatchObject({ status: 503 });
    await expect(readRules(1, async () => Promise.reject(new Error("fetch failed")))).rejects.toMatchObject({ status: 503 });
  });

  it("reports everything that can act for the account, not only passkeys on the main rule", () => {
    const { signers, others } = signersIn([
      rule(0, [passkeySigner("cGhvbmU")]),
      rule(1, [{ tag: "Delegated", values: [G] }]),
      rule(2, [{ tag: "External", values: [verifier, Buffer.from("x")] }]),
      rule(3, [passkeySigner("dGhpZWY")], { context_type: { tag: "CallContract", values: [verifier] } }),
      rule(4, [], { policies: [verifier] }),
    ]);
    expect(signers).toMatchObject([{ id: "cGhvbmU", kind: "passkey", rule: 0 }, { id: G, kind: "wallet", rule: 1 }]);
    expect(others).toEqual([{ rule: 2, id: verifier }, { rule: 3, id: "dGhpZWY" }, { rule: 4, id: verifier }]);
  });
});

describe("signers EVRA has no record of", () => {
  const signer = (id: string, rule: number) => ({ id, label: "Passkey", kind: "passkey" as const, rule });
  const account = (signers: ReturnType<typeof signer>[], others: { rule: number; id: string }[] = []) => ({ address: "C", kind: "smart" as const, signers, others });

  it("shows none when every signer is on record", () => {
    expect(unrecognised(account([signer("phone", 0), signer("laptop", 1)]), ["phone", "laptop"])).toEqual([]);
  });

  it("shows a signer someone added straight on the chain, one row per rule", () => {
    expect(unrecognised(account([signer("phone", 0), signer("thief", 5), signer("thief2", 5)], [{ rule: 6, id: "other" }]), ["phone"])).toEqual([
      { rule: 5, ids: ["thief", "thief2"], shared: false },
      { rule: 6, ids: ["other"], shared: false },
    ]);
  });

  it("marks one that shares a rule with a device on record, so removing it alone isn't offered", () => {
    expect(unrecognised(account([signer("phone", 0), signer("thief", 0)]), ["phone"])).toEqual([{ rule: 0, ids: ["thief"], shared: true }]);
  });
});
