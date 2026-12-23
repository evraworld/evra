import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db";
import { passkeys } from "@/lib/db/schema";
import { encodeAddress } from "@/lib/chain/address";
import { linkAccount } from "@/lib/chain/accounts";
import { authenticationOptions, registrationOptions } from "@/lib/auth/passkeys";
import { findOrCreateUser } from "@/lib/users";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
}));
beforeEach(() => jar.clear());

// A browser refuses to make a passkey on a device that holds any passkey listed in excludeCredentials.
describe("which devices may make a new passkey", () => {
  async function withFaceId(email: string) {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, email);
    const faceId = email.split("@")[0] + "-id";
    await db.insert(passkeys).values({ id: faceId, userId: user.id, publicKey: "x" });
    return { db, user, faceId };
  }
  const excluded = (o: Awaited<ReturnType<typeof registrationOptions>>) => o.excludeCredentials?.map((c) => c.id) ?? [];

  it("turns on Face ID once per device", async () => {
    const { db, user, faceId } = await withFaceId("faceid-once@example.com");
    expect(excluded(await registrationOptions(db, user, "signin"))).toEqual([faceId]);
  });

  it("lets a device that only signs in with Face ID create or join a smart account", async () => {
    const { db, user } = await withFaceId("faceid-first@example.com");
    expect(excluded(await registrationOptions(db, user, "account"))).toEqual([]);
  });

  it("never replaces a passkey that already signs for the smart account", async () => {
    const { db, user } = await withFaceId("faceid-signer@example.com");
    await linkAccount(db, user.id, { address: encodeAddress("contract", crypto.getRandomValues(new Uint8Array(32))), kind: "smart", signers: [{ kind: "passkey", label: "Phone", ref: "phone-signer" }] });
    await db.insert(passkeys).values({ id: "phone-signer", userId: user.id, publicKey: "y" });
    expect(excluded(await registrationOptions(db, user, "account"))).toEqual(["phone-signer"]);
  });
});

// The account contract and this server both refuse a signature given without a PIN, fingerprint or face check.
// Asked for only as a preference, a security key with no PIN would make an account it can never sign for.
it("makes and uses passkeys only with a PIN, fingerprint or face check", async () => {
  const db = await getDb();
  const { user } = await findOrCreateUser(db, "no-pin@example.com");
  for (const purpose of ["signin", "account"] as const) expect((await registrationOptions(db, user, purpose)).authenticatorSelection?.userVerification).toBe("required");
  expect((await authenticationOptions(db)).userVerification).toBe("required");
});
