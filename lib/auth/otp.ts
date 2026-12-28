import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { otpCodes, type Locale } from "@/lib/db/schema";
import { hmac, safeEqual, sixDigitCode } from "@/lib/crypto";
import { send } from "@/lib/messages";

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
// Local end-to-end runs sign in far more often than a person would; production keeps the default of 5.
const MAX_PER_HOUR = Number(process.env.OTP_MAX_PER_HOUR ?? 5);
// Codes go to any address someone types, so one place can't be allowed to send them to a crowd.
const MAX_PER_PLACE = 20;

export class OtpError extends Error {
  constructor(public code: "invalid_email" | "rate_limited") {
    super(code);
  }
}

const hash = (purpose: string, email: string, code: string) => hmac(`${purpose}:${email}:${code}`);

export async function startOtp(db: DB, rawEmail: string, opts: { purpose?: "signin" | "claim"; locale?: Locale; amount?: string; from?: string | null } = {}) {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new OtpError("invalid_email");
  const purpose = opts.purpose ?? "signin";
  const askedFrom = opts.from ? hmac(`from:${opts.from}`) : null;
  const recent = await db
    .select({ email: otpCodes.email, askedFrom: otpCodes.askedFrom })
    .from(otpCodes)
    .where(and(or(eq(otpCodes.email, email), askedFrom ? eq(otpCodes.askedFrom, askedFrom) : undefined), gt(otpCodes.createdAt, new Date(Date.now() - 3_600_000))));
  if (recent.filter((r) => r.email === email).length >= MAX_PER_HOUR) throw new OtpError("rate_limited");
  if (askedFrom && recent.filter((r) => r.askedFrom === askedFrom).length >= MAX_PER_PLACE) throw new OtpError("rate_limited");

  const code = sixDigitCode();
  const [row] = await db.insert(otpCodes).values({ email, purpose, codeHash: hash(purpose, email, code), askedFrom, expiresAt: new Date(Date.now() + TTL_MS) }).returning({ id: otpCodes.id });
  try {
    if (purpose === "claim") await send(db, { to: email, template: "claim_code", locale: opts.locale, data: { code, amount: opts.amount ?? "" } });
    else await send(db, { to: email, template: "signin_code", locale: opts.locale, data: { code } });
  } catch (e) {
    // A code that never left doesn't count against the person. It still counts for the place that asked, which could be
    // typing bad addresses on purpose to use up our email service.
    await db.update(otpCodes).set({ email: "", consumedAt: new Date() }).where(eq(otpCodes.id, row.id));
    throw e;
  }
}

export async function verifyOtp(db: DB, rawEmail: string, code: string, purpose: "signin" | "claim" = "signin") {
  const email = rawEmail.trim().toLowerCase();
  const live = and(eq(otpCodes.email, email), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, new Date()));
  // Someone who asked twice may type either code, so every live one counts. Take an attempt from each in one statement
  // before comparing, so a code never gets more than five guesses, however many are sent in parallel.
  const tried = await db
    .update(otpCodes)
    .set({ attempts: sql`${otpCodes.attempts} + 1` })
    .where(and(live, lt(otpCodes.attempts, MAX_ATTEMPTS)))
    .returning({ id: otpCodes.id, codeHash: otpCodes.codeHash });
  const typed = hash(purpose, email, code.trim());
  const match = tried.find((r) => safeEqual(typed, r.codeHash));
  if (!match) return false;
  const [used] = await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.id, match.id), isNull(otpCodes.consumedAt)))
    .returning({ id: otpCodes.id });
  if (used) await db.update(otpCodes).set({ consumedAt: new Date() }).where(live);
  return !!used;
}
