import { createHash } from "node:crypto";
import { z } from "zod";
import { hmac, safeEqual } from "@/lib/crypto";
import type { Platform } from "@/lib/db/schema";

export type Stats = { followers: number; avgViews: number; engagementBps: number; reach90d: number[]; captions: string[]; displayName?: string; bio?: string; picture?: string };

// Official platform connections need app review with Meta, TikTok and Google. Until those keys are set,
// stats are either self-reported, read from the public profile, or (locally) demo numbers, and the kit says which.
export const officialConnectionConfigured = (p: Platform) =>
  ({ instagram: !!process.env.META_APP_ID, tiktok: !!process.env.TIKTOK_CLIENT_KEY, youtube: !!process.env.GOOGLE_CLIENT_ID, x: !!process.env.X_CLIENT_ID })[p];

export function demoStats(handle: string, platform: Platform): Stats {
  const h = createHash("sha256").update(`${platform}:${handle}`).digest();
  const followers = 3_000 + (h.readUInt32BE(0) % 120_000);
  const avgViews = Math.round(followers * (0.6 + (h[4] % 90) / 100));
  const engagementBps = 180 + (h[5] % 520);
  const reach90d = Array.from({ length: 13 }, (_, i) => Math.round(followers * (0.85 + i * 0.012 + (h[6 + i] % 5) / 100)));
  return { followers, avgViews, engagementBps, reach90d, captions: [] };
}

export function selfReported(followers: number): Stats {
  return { followers, avgViews: Math.round(followers * 0.8), engagementBps: 0, reach90d: [], captions: [] };
}

type ApifyIgProfile = { error?: string; fullName?: string; biography?: string; followersCount?: number; profilePicUrl?: string; profilePicUrlHD?: string; latestPosts?: { caption?: string; videoViewCount?: number; likesCount?: number; commentsCount?: number }[] };
export type InstagramRead = { status: "ok"; stats: Stats } | { status: "not_found" | "unavailable" };

// Instagram's picture links expire within days, so EVRA keeps its own small copy.
async function pictureFrom(link?: string): Promise<string | undefined> {
  try {
    const url = new URL(link ?? "");
    if (url.protocol !== "https:" || !/\.(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname)) return;
    const res = await fetch(url.href, { signal: AbortSignal.timeout(8_000), redirect: "error" });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !["image/jpeg", "image/png", "image/webp"].includes(type)) return;
    const data = Buffer.from(await res.arrayBuffer());
    return data.length <= 140_000 ? `data:${type};base64,${data.toString("base64")}` : undefined;
  } catch {
    return;
  }
}

// Public Instagram profile via Apify (public data only, never behind a login).
export async function readInstagram(handle: string): Promise<InstagramRead> {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    console.error("Instagram lookups are off: APIFY_TOKEN isn't set.");
    return { status: "unavailable" };
  }
  try {
    const res = await fetch("https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?timeout=45", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ usernames: [handle] }),
      signal: AbortSignal.timeout(50_000),
    });
    if (!res.ok) {
      console.error(`Instagram lookup failed: Apify answered ${res.status}.`);
      return { status: "unavailable" };
    }
    const [p] = (await res.json()) as ApifyIgProfile[];
    if (p?.error === "not_found") return { status: "not_found" };
    if (p?.followersCount == null) return { status: "unavailable" };
    const posts = p.latestPosts ?? [];
    const views = posts.map((x) => x.videoViewCount ?? 0).filter((v) => v > 0);
    const engagements = posts.map((x) => (x.likesCount ?? 0) + (x.commentsCount ?? 0));
    const avgEng = engagements.length ? engagements.reduce((a, b) => a + b, 0) / engagements.length : 0;
    return {
      status: "ok",
      stats: {
        followers: p.followersCount,
        avgViews: views.length ? Math.round(views.reduce((a, b) => a + b, 0) / views.length) : 0,
        engagementBps: p.followersCount ? Math.round((avgEng / p.followersCount) * 10_000) : 0,
        reach90d: [],
        captions: posts.map((x) => x.caption ?? "").filter(Boolean).slice(0, 8),
        displayName: p.fullName,
        bio: p.biography,
        picture: await pictureFrom(p.profilePicUrlHD ?? p.profilePicUrl),
      },
    };
  } catch (e) {
    console.error("Instagram lookup failed:", e instanceof Error ? e.message : e);
    return { status: "unavailable" };
  }
}

export async function publicInstagram(handle: string): Promise<Stats | null> {
  const r = await readInstagram(handle);
  return r.status === "ok" ? r.stats : null;
}

// Sign-up reads the profile once, shows it, and saves it a few steps later. The signature lets the server trust
// those numbers when they come back, instead of paying for a second read.
export const StatsProof = z.object({ followers: z.number().int().min(0), avgViews: z.number().int().min(0), engagementBps: z.number().int().min(0), at: z.number().int(), sig: z.string().max(128) });
export type StatsProof = z.infer<typeof StatsProof>;
type Numbers = Pick<Stats, "followers" | "avgViews" | "engagementBps">;
const seal = (userId: string, handle: string, n: Numbers, at: number) => hmac(`stats:${userId}:${handle}:${n.followers}:${n.avgViews}:${n.engagementBps}:${at}`);

export const signStats = (userId: string, handle: string, { followers, avgViews, engagementBps }: Numbers, at = Date.now()): StatsProof => ({ followers, avgViews, engagementBps, at, sig: seal(userId, handle, { followers, avgViews, engagementBps }, at) });

export function readProof(userId: string, handle: string, p: StatsProof, now = Date.now()): Numbers | null {
  if (now - p.at > 3_600_000 || !safeEqual(p.sig, seal(userId, handle, p, p.at))) return null;
  return { followers: p.followers, avgViews: p.avgViews, engagementBps: p.engagementBps };
}
