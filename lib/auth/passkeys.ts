import { cookies } from "next/headers";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { decodeCredentialPublicKey } from "@simplewebauthn/server/helpers";
import type { DB } from "@/lib/db";
import { chainAccounts, chainSigners, passkeys, users, webauthnChallenges } from "@/lib/db/schema";
import { token } from "@/lib/crypto";
import { HttpError } from "./guards";
import { endOtherSessions, type User } from "./session";

const CHALLENGE_COOKIE = "evra_wa";
const origin = () => process.env.APP_ORIGIN ?? "http://localhost:3000";
const rpID = () => new URL(origin()).hostname;

async function saveChallenge(db: DB, challenge: string, userId: string | null) {
  const id = token(16);
  await db.insert(webauthnChallenges).values({ id, userId, challenge, expiresAt: new Date(Date.now() + 5 * 60_000) });
  (await cookies()).set(CHALLENGE_COOKIE, id, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 300 });
}

async function takeChallenge(db: DB) {
  const jar = await cookies();
  const id = jar.get(CHALLENGE_COOKIE)?.value;
  jar.delete(CHALLENGE_COOKIE);
  if (!id) throw new HttpError(400, "Start again: the Face ID request expired.");
  const [row] = await db.select().from(webauthnChallenges).where(eq(webauthnChallenges.id, id)).limit(1);
  await db.delete(webauthnChallenges).where(eq(webauthnChallenges.id, id));
  if (!row || row.expiresAt < new Date()) throw new HttpError(400, "Start again: the Face ID request expired.");
  return row;
}

/** The passkeys that sign for this person's smart account. */
const accountSigners = (db: DB, userId: string) => db.select({ ref: chainSigners.ref }).from(chainSigners).innerJoin(chainAccounts, eq(chainAccounts.id, chainSigners.accountId)).where(eq(chainAccounts.userId, userId));

/**
 * Signs the person out everywhere but here, and turns off Face ID sign-in: someone who got in may have turned it on
 * for a device of their own. Passkeys that sign for the smart account stay, so its owner isn't locked out of it.
 */
export async function signOutOthers(db: DB, userId: string) {
  await db.delete(passkeys).where(and(eq(passkeys.userId, userId), notInArray(passkeys.id, accountSigners(db, userId))));
  await endOtherSessions(db, userId);
}

/**
 * `purpose` decides which devices the browser turns away. A device that already has Face ID sign-in
 * doesn't need it twice. A smart account needs a passkey of its own, so there only a device that
 * already signs for the account is refused: a new passkey could replace the one it signs with.
 */
export async function registrationOptions(db: DB, user: User, purpose: "signin" | "account") {
  const existing = await db.select().from(passkeys).where(and(eq(passkeys.userId, user.id), purpose === "account" ? inArray(passkeys.id, accountSigners(db, user.id)) : undefined));
  const options = await generateRegistrationOptions({
    rpName: "EVRA",
    rpID: rpID(),
    userName: user.email,
    userDisplayName: user.name ?? user.email,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports ?? undefined })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    // ES256 (P-256) only: it is the one key type Stellar's passkey verifier accepts, and every passkey supports it.
    supportedAlgorithmIDs: [-7],
  });
  await saveChallenge(db, options.challenge, user.id);
  return options;
}

/** The public key of a P-256 passkey as Stellar stores it: 04 || x || y, in hex. */
export function p256Point(coseKey: Uint8Array): string {
  const key = decodeCredentialPublicKey(new Uint8Array(coseKey)) as Map<number, unknown>;
  const [x, y] = [key.get(-2), key.get(-3)];
  if (key.get(3) !== -7 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array)) throw new HttpError(400, "This passkey can't sign on Stellar. Try another device.");
  return Buffer.concat([Buffer.from([4]), x, y]).toString("hex");
}

/**
 * Checks a new passkey against the challenge we issued, then stores it for sign-in. `accept` runs in between with its
 * public id and key. If that fails nothing is stored: a passkey that was turned down must not be a way in.
 */
export async function verifyRegistration<T>(db: DB, user: User, response: RegistrationResponseJSON, deviceName: string | undefined, accept: (passkey: { id: string; publicKey: Uint8Array }) => Promise<T>): Promise<T> {
  const ch = await takeChallenge(db);
  if (ch.userId !== user.id) throw new HttpError(400, "Start again.");
  const result = await verifyRegistrationResponse({ response, expectedChallenge: ch.challenge, expectedOrigin: origin(), expectedRPID: rpID() });
  if (!result.verified) throw new HttpError(400, "Face ID could not be set up. Try again.");
  const { credential } = result.registrationInfo;
  const accepted = await accept({ id: credential.id, publicKey: credential.publicKey });
  await db.insert(passkeys).values({
    id: credential.id,
    userId: user.id,
    publicKey: Buffer.from(credential.publicKey).toString("base64url"),
    counter: credential.counter,
    transports: credential.transports ?? null,
    deviceName: deviceName ?? null,
  });
  return accepted;
}

export async function authenticationOptions(db: DB) {
  const options = await generateAuthenticationOptions({ rpID: rpID(), userVerification: "required" });
  await saveChallenge(db, options.challenge, null);
  return options;
}

export async function verifyAuthentication(db: DB, response: AuthenticationResponseJSON) {
  const ch = await takeChallenge(db);
  const [pk] = await db.select().from(passkeys).where(eq(passkeys.id, response.id)).limit(1);
  if (!pk) throw new HttpError(400, "This passkey isn't registered with EVRA. Sign in with an email code.");
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: ch.challenge,
    expectedOrigin: origin(),
    expectedRPID: rpID(),
    credential: { id: pk.id, publicKey: new Uint8Array(Buffer.from(pk.publicKey, "base64url")), counter: pk.counter, transports: pk.transports ?? undefined },
  });
  if (!result.verified) throw new HttpError(401, "Face ID didn't match. Try again or use an email code.");
  await db.update(passkeys).set({ counter: result.authenticationInfo.newCounter }).where(eq(passkeys.id, pk.id));
  const [user] = await db.select().from(users).where(eq(users.id, pk.userId)).limit(1);
  return user;
}
