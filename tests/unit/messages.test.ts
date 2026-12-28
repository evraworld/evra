import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/lib/db/schema";
import { latestTo, resendUnsent, send } from "@/lib/messages";
import { OtpError, startOtp, verifyOtp } from "@/lib/auth/otp";

const update = { to: "Amira@example.com", template: "deal_update" as const, data: { title: "Spring reel", what: "The brand put $100 in escrow.", url: "https://evra.test/deals/1" } };

describe("emails", () => {
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let calls: { url: string; headers: Record<string, string>; body: Record<string, string> }[];
  let answer: () => Response;

  beforeEach(async () => {
    vi.stubEnv("SESSION_SECRET", "a-secret-for-tests-that-is-long-enough");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "EVRA <hello@evra.test>");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    calls = [];
    answer = () => Response.json({ id: "1" });
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
      return answer();
    });
    db = drizzle({ client: new PGlite(), schema });
    await migrate(db, { migrationsFolder: "drizzle" });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("go out through Resend, once per message", async () => {
    await send(db, update);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].headers.authorization).toBe("Bearer re_test");
    expect(calls[0].body).toEqual({ from: "EVRA <hello@evra.test>", to: "amira@example.com", subject: "Spring reel: The brand put $100 in escrow.", text: expect.stringContaining("https://evra.test/deals/1"), html: expect.stringContaining('href="https://evra.test/deals/1"') });
    expect((await latestTo(db, update.to))[0].sentAt).toBeInstanceOf(Date);
    expect(await resendUnsent(db)).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it("stay in the outbox when there is no key, as in development", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await send(db, update);
    expect(await resendUnsent(db)).toBe(0);
    expect(calls).toHaveLength(0);
    expect((await latestTo(db, update.to))[0]).toMatchObject({ sentAt: null, body: expect.stringContaining("The brand put $100 in escrow.") });
  });

  it("don't undo what someone just did when Resend is down, and go out later as the same message", async () => {
    answer = () => new Response("down", { status: 503 });
    await send(db, update);
    expect((await latestTo(db, update.to))[0].sentAt).toBeNull();
    answer = () => Response.json({ id: "1" });
    expect(await resendUnsent(db)).toBe(1);
    expect(calls[1].headers["idempotency-key"]).toBe(calls[0].headers["idempotency-key"]);
    expect((await latestTo(db, update.to))[0].sentAt).toBeInstanceOf(Date);
  });

  it("say so when a sign-in code can't be sent, and never send an old one later", async () => {
    answer = () => new Response("down", { status: 503 });
    await expect(startOtp(db, "amira@example.com")).rejects.toThrow("503");
    answer = () => Response.json({ id: "1" });
    expect(await resendUnsent(db)).toBe(0);
    expect(calls).toHaveLength(1);
    // Nor is it left where someone reading the database could use it.
    expect(JSON.stringify(await latestTo(db, "amira@example.com"))).not.toContain(calls[0].body.subject.match(/\d{6}/)![0]);
  });

  it("have a one-line subject, however someone wrote their message", async () => {
    await send(db, { ...update, data: { ...update.data, what: `New message: Hi!\r\nTwo lines. ${"long ".repeat(80)}` } });
    expect(calls[0].body.subject).toMatch(/^Spring reel: New message: Hi! Two lines\. long/);
    expect(calls[0].body.subject.length).toBeLessThanOrEqual(150);
    expect(calls[0].body.text).toContain("Hi!\r\nTwo lines.");
  });

  it("aren't held up by others that can never be delivered", async () => {
    answer = () => new Response("bad address", { status: 422 });
    for (let i = 0; i < 60; i++) await send(db, { ...update, to: `nobody${i}@example.com` });
    await send(db, update);
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => (JSON.parse(String(init.body)).to === "amira@example.com" ? Response.json({ id: "1" }) : answer()));
    let sent = 0;
    for (let run = 0; run < 40 && !sent; run++) sent = await resendUnsent(db);
    expect(sent).toBe(1);
  });

  it("don't count a code that never left towards the limit", async () => {
    answer = () => new Response("down", { status: 503 });
    for (let i = 0; i < 6; i++) await expect(startOtp(db, "amira@example.com")).rejects.toThrow("503");
    answer = () => Response.json({ id: "1" });
    await startOtp(db, "amira@example.com");
    // It still counts for the place that asked, so nobody can wear out our email service with addresses it refuses.
    answer = () => new Response("bad address", { status: 422 });
    for (let i = 0; i < 20; i++) await expect(startOtp(db, `nobody${i}@example.com`, { from: "203.0.113.7" })).rejects.toThrow("422");
    await expect(startOtp(db, "nobody20@example.com", { from: "203.0.113.7" })).rejects.toThrow(OtpError);
  });

  it("never log an address or a code", async () => {
    answer = () => new Response("down", { status: 503 });
    await startOtp(db, "amira@example.com").catch(() => {});
    await send(db, update);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls.flat().map(String));
    expect(logged).toContain("deal_update");
    expect(logged).not.toContain("amira");
    expect(logged).not.toContain(calls[0].body.subject.match(/\d{6}/)![0]);
  });

  it("don't leave a working code in the database once it is sent", async () => {
    await startOtp(db, "amira@example.com");
    const code = calls[0].body.subject.match(/\d{6}/)![0];
    expect(JSON.stringify(await latestTo(db, "amira@example.com"))).not.toContain(code);
    expect(await verifyOtp(db, "amira@example.com", code)).toBe(true);
  });

  it("can't be aimed at a crowd of strangers from one place", async () => {
    for (let i = 0; i < 20; i++) await startOtp(db, `stranger${i}@example.com`, { from: "203.0.113.7" });
    await expect(startOtp(db, "stranger20@example.com", { from: "203.0.113.7" })).rejects.toThrow(OtpError);
    await startOtp(db, "stranger20@example.com", { from: "198.51.100.9" });
    expect(calls).toHaveLength(21);
    expect(JSON.stringify(await db.select().from(schema.otpCodes))).not.toContain("203.0.113.7");
  });

  it("show a sign-in code in the designed version, and never keep that version", async () => {
    await startOtp(db, "amira@example.com");
    const code = calls[0].body.subject.match(/\d{6}/)![0];
    expect(calls[0].body.html).toContain(`>${code}<`);
    expect(calls[0].body.text).toContain(code);
    const kept = JSON.stringify(await db.select().from(schema.outbox));
    expect(kept).not.toContain(code);
    expect(kept).not.toContain("<!doctype");
  });

  it("are designed again when they go out late", async () => {
    answer = () => new Response("down", { status: 503 });
    await send(db, update);
    answer = () => Response.json({ id: "1" });
    await resendUnsent(db);
    expect(calls[1].body.html).toBe(calls[0].body.html);
  });

  it("show what someone wrote as text, never as HTML or as a link", async () => {
    vi.stubEnv("APP_ORIGIN", "https://evra.test");
    await send(db, { ...update, data: { ...update.data, title: "<b>Reel</b>", what: `<img src=x onerror="alert(1)"> & https://evra.test.evil.com/a and https://evil.com` } });
    const { html } = calls[0].body;
    expect(html).toContain("&lt;b&gt;Reel&lt;/b&gt;");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp;");
    expect(html).not.toMatch(/href="[^"]*evil/);
  });

  it("read right to left in Arabic, with the code still left to right", async () => {
    await send(db, { to: "a@example.com", template: "signin_code", locale: "ar", data: { code: "123456" } });
    expect(calls[0].body.html).toContain('<html lang="ar" dir="rtl"');
    expect(calls[0].body.html).toMatch(/dir="ltr"[^>]*>123456</);
  });

  it("load the logo from the app's own address", async () => {
    vi.stubEnv("APP_ORIGIN", "https://evra.test");
    await send(db, update);
    expect(calls[0].body.html).toContain('src="https://evra.test/assets/company/email-logo.png"');
    expect(existsSync("public/assets/company/email-logo.png")).toBe(true);
  });
});
