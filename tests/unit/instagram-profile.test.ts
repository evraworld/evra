import { afterEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { findOrCreateUser } from "@/lib/users";
import { readInstagram, readProof, signStats } from "@/lib/social";
import { AvatarInput, avatarSrc } from "@/lib/picture";
import { dailyLimit } from "@/lib/limits";
import { completeCreator, CreatorInput, inviteManager, saveAccount } from "@/lib/onboarding";

const JPEG = "data:image/jpeg;base64,/9j/4AAQ";
const answer = (profile: object, status = 201) =>
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (String(url).includes("apify") ? Response.json([profile], { status }) : new Response(new Uint8Array([255, 216, 255]), { headers: { "content-type": "image/jpeg" } }))));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("reading an Instagram profile", () => {
  it("returns the name, bio, followers and picture", async () => {
    vi.stubEnv("APIFY_TOKEN", "t");
    answer({ fullName: "Sara", biography: "Skincare", followersCount: 28_400, profilePicUrl: "https://scontent.cdninstagram.com/a.jpg", latestPosts: [{ caption: "hi", likesCount: 100, commentsCount: 42 }] });
    expect(await readInstagram("sara")).toMatchObject({ status: "ok", stats: { followers: 28_400, displayName: "Sara", bio: "Skincare", captions: ["hi"], picture: expect.stringMatching(/^data:image\/jpeg;base64,/) } });
  });
  it("reads a brand-new account with no followers", async () => {
    vi.stubEnv("APIFY_TOKEN", "t");
    answer({ fullName: "New", followersCount: 0 });
    expect(await readInstagram("new")).toMatchObject({ status: "ok", stats: { followers: 0, engagementBps: 0 } });
  });
  it("says when the account doesn't exist, which is not the same as being unable to look", async () => {
    vi.stubEnv("APIFY_TOKEN", "t");
    answer({ error: "not_found" });
    expect(await readInstagram("nobody")).toEqual({ status: "not_found" });
    answer({}, 500);
    expect(await readInstagram("sara")).toEqual({ status: "unavailable" });
    vi.stubEnv("APIFY_TOKEN", "");
    expect(await readInstagram("sara")).toEqual({ status: "unavailable" });
  });
  it("only fetches pictures from Instagram's own servers", async () => {
    vi.stubEnv("APIFY_TOKEN", "t");
    answer({ followersCount: 5, profilePicUrl: "https://cdninstagram.com.evil.test/a.jpg" });
    const r = await readInstagram("x");
    expect(r.status === "ok" && r.stats.picture).toBeUndefined();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });
});

describe("numbers read earlier in sign-up", () => {
  const stats = { followers: 900, avgViews: 10, engagementBps: 50 };
  it("are trusted only for the same person and account, unchanged, for an hour", () => {
    const now = Date.now();
    const p = signStats("u1", "sara", stats, now);
    expect(readProof("u1", "sara", p, now)).toEqual(stats);
    expect(readProof("u2", "sara", p, now)).toBeNull();
    expect(readProof("u1", "other", p, now)).toBeNull();
    expect(readProof("u1", "sara", { ...p, followers: 9_000_000 }, now)).toBeNull();
    expect(readProof("u1", "sara", p, now + 3_600_001)).toBeNull();
  });
});

describe("profile pictures", () => {
  it("accepts a ghost or a small photo, and nothing that could carry script or a remote link", () => {
    expect(AvatarInput.safeParse("evie:lavender").success).toBe(true);
    expect(AvatarInput.safeParse(JPEG).success).toBe(true);
    for (const bad of ["evie:nope", "data:image/svg+xml;base64,PHN2Zz4=", "https://x.test/a.png", `${JPEG}${"A".repeat(300_000)}`]) expect(AvatarInput.safeParse(bad).success).toBe(false);
  });
  it("serves photos from their own address, so lists of people stay small", () => {
    expect(avatarSrc("u1", JPEG, new Date(5))).toBe("/api/avatar/u1?v=5");
    expect(avatarSrc("u1", "evie:mint", new Date(5))).toBe("evie:mint");
    expect(avatarSrc("u1", null, new Date(5))).toBeNull();
  });
});

describe("a creator's settings", () => {
  const input = (handle: string, extra = {}) => CreatorInput.parse({ role: "creator", name: "Sara", handle, country: "OTHER", adult: true, accounts: [{ platform: "instagram", handle, followers: 900, source: "self" }], niches: ["beauty"], openTo: ["paid_collab"], minRateCents: 1000, headline: "", bio: "", ...extra });
  const account = async (id: string, platform: s.Platform) => (await (await getDb()).select().from(s.socialAccounts).where(and(eq(s.socialAccounts.userId, id), eq(s.socialAccounts.platform, platform))))[0];

  it("sign-up keeps the picture and the numbers it already read, without reading twice", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "pic@mvp.test");
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const proof = signStats(user.id, "pic.test", { followers: 1234, avgViews: 5, engagementBps: 60 });
    await completeCreator(db, user, input("pic.test", { avatar: JPEG, accounts: [{ platform: "instagram", handle: "pic.test", followers: 1, source: "public", proof }] }), { allowDemo: false, origin: "http://x" });
    expect(fetched).not.toHaveBeenCalled();
    expect(await account(user.id, "instagram")).toMatchObject({ followers: 1234, source: "public", verified: false });
    expect((await db.select().from(s.creatorProfiles).where(eq(s.creatorProfiles.userId, user.id)))[0].avatarUrl).toBe(JPEG);
  });

  it("another account can be added later, but numbers under review can't be typed over", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "accounts@mvp.test");
    const save = (platform: "tiktok" | "instagram", followers: number) => saveAccount(db, user.id, { platform, handle: "acc", followers, source: "self" }, false);
    await save("tiktok", 700);
    expect(await account(user.id, "tiktok")).toMatchObject({ followers: 700, source: "self" });
    await db.update(s.socialAccounts).set({ source: "review" }).where(eq(s.socialAccounts.userId, user.id));
    await expect(save("tiktok", 5)).rejects.toThrow(/checking/);
  });

  it("a manager can be invited after sign-up, once", async () => {
    const db = await getDb();
    const { user } = await findOrCreateUser(db, "managed@mvp.test");
    const invite = () => inviteManager(db, { ...user, name: "Sara" }, { email: "Boss@Agency.test", copyTypes: ["paid_collab"] }, "http://x");
    await invite();
    expect(await db.select().from(s.managerLinks).where(eq(s.managerLinks.creatorId, user.id))).toMatchObject([{ managerEmail: "boss@agency.test", copyTypes: ["paid_collab"] }]);
    await expect(invite()).rejects.toThrow(/already/);
  });
});

describe("daily limits on paid lookups", () => {
  it("stops one account after its share, and leaves others alone", async () => {
    const db = await getDb();
    const { user: a } = await findOrCreateUser(db, "limit-a@mvp.test");
    const { user: b } = await findOrCreateUser(db, "limit-b@mvp.test");
    await dailyLimit(db, a.id, "lookup", 2);
    await dailyLimit(db, a.id, "lookup", 2);
    await expect(dailyLimit(db, a.id, "lookup", 2)).rejects.toMatchObject({ status: 429 });
    await dailyLimit(db, b.id, "lookup", 2);
  });
});
