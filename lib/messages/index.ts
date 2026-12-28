import { and, desc, eq, gt, isNull, notInArray, sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { outbox, type Locale } from "@/lib/db/schema";
import { emailHtml } from "./email";
import { templates, type Msg, type TemplateData, type TemplateKey } from "./templates";

export function render<K extends TemplateKey>(key: K, locale: Locale, data: TemplateData<K>) {
  const t = templates[key] as Record<Locale, (d: TemplateData<K>) => Msg>;
  const m = (t[locale] ?? t.en)(data);
  // A subject can carry what someone wrote, and an email takes one short line.
  const subject = Array.from(m.subject.replace(/\s+/g, " ").trim()).slice(0, 150).join("");
  const body = [m.title, m.code, m.body, m.button && `${m.button.label}: ${m.button.url}`, m.note].filter(Boolean).join("\n\n");
  return { subject, body, html: emailHtml({ ...m, subject }, locale) };
}

const CODES = ["signin_code", "claim_code"];

// Emails one message through Resend. Without a key the outbox is the inbox, readable at /dev/outbox in development.
async function deliver(db: DB, m: typeof outbox.$inferSelect, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || m.channel !== "email") return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    // The message's own id keeps a retry from reaching someone twice.
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "idempotency-key": m.id },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: m.to, subject: m.subject, text: m.body, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status} for message ${m.id} (${m.template})`);
  await db.update(outbox).set({ sentAt: new Date() }).where(eq(outbox.id, m.id));
  return true;
}

// Writes every message to the outbox, then emails it. A failed email never undoes what the person just did:
// it stays in the outbox for resendUnsent. Only a code is useless later, so there the failure is reported at once.
export async function send<K extends TemplateKey>(
  db: DB,
  msg: { to: string; template: K; locale?: Locale; data: TemplateData<K>; channel?: "email" | "whatsapp" | "push"; test?: boolean },
) {
  const locale = msg.locale ?? "en";
  const { subject, body, html } = render(msg.template, locale, msg.data);
  // A code that goes out by email is never written down, where someone reading the database could use it.
  const kept = CODES.includes(msg.template) && process.env.RESEND_API_KEY ? { subject: "Code", body: "Code", data: null } : { subject, body, data: msg.data as Record<string, unknown> };
  const [row] = await db
    .insert(outbox)
    .values({ to: msg.to.toLowerCase(), template: msg.template, locale, ...kept, channel: msg.channel ?? "email", test: msg.test ?? false })
    .returning();
  if (process.env.NODE_ENV !== "production") console.info(`[outbox] ${msg.to}: ${subject}`);
  try {
    await deliver(db, { ...row, subject, body }, html);
  } catch (e) {
    if (CODES.includes(msg.template)) throw e;
    console.error((e as Error).message);
  }
  return row;
}

/** Tries again with whatever couldn't be sent in the last day. The jobs route calls it. */
export async function resendUnsent(db: DB) {
  if (!process.env.RESEND_API_KEY) return 0;
  const dayAgo = new Date(Date.now() - 86_400_000);
  const unsent = await db.select().from(outbox).where(and(isNull(outbox.sentAt), eq(outbox.channel, "email"), notInArray(outbox.template, CODES), gt(outbox.createdAt, dayAgo))).orderBy(sql`random()`).limit(50);
  let sent = 0;
  // Picked at random, so ones that can never be delivered don't fill every run. Sent oldest first, so news arrives in order.
  for (const m of unsent.sort((a, b) => +a.createdAt - +b.createdAt))
    try {
      // The designed version isn't stored, so it is made again from the message's data.
      if (await deliver(db, m, render(m.template as TemplateKey, m.locale, m.data as TemplateData<TemplateKey>).html)) sent++;
    } catch (e) {
      console.error((e as Error).message);
    }
  return sent;
}

export async function latestTo(db: DB, to: string, limit = 20) {
  return db.select().from(outbox).where(eq(outbox.to, to.toLowerCase())).orderBy(desc(outbox.createdAt)).limit(limit);
}
