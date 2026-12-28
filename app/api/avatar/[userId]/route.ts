import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { creatorProfiles } from "@/lib/db/schema";
import { currentUser } from "@/lib/auth/session";
import { HttpError } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { photoOf } from "@/lib/picture";

// A creator's photo. It follows the kit: when the kit is private, only its owner can load the photo.
export const GET = route<{ params: Promise<{ userId: string }> }>(async (_req, { params }) => {
  const id = z.string().uuid().safeParse((await params).userId);
  const db = await getDb();
  const [p] = id.success ? await db.select({ avatar: creatorProfiles.avatarUrl, open: creatorProfiles.kitPublic }).from(creatorProfiles).where(eq(creatorProfiles.userId, id.data)).limit(1) : [];
  const photo = photoOf(p?.avatar);
  if (!photo || (!p.open && (await currentUser())?.id !== id.data)) throw new HttpError(404, "Not found.");
  return new Response(new Uint8Array(photo.data), { headers: { "content-type": photo.type, "cache-control": p.open ? "public, max-age=3600" : "private, no-store" } });
});
