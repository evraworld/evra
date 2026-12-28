import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { creatorProfiles, type users } from "@/lib/db/schema";
import { avatarSrc } from "@/lib/picture";

export type MenuUser = { name: string; email: string; avatar: string | null; ready: boolean };

// Who the account menu belongs to.
export async function menuUser(user: typeof users.$inferSelect): Promise<MenuUser> {
  const [p] = user.role === "creator" ? await (await getDb()).select({ avatar: creatorProfiles.avatarUrl, at: creatorProfiles.updatedAt }).from(creatorProfiles).where(eq(creatorProfiles.userId, user.id)).limit(1) : [];
  return { name: user.name ?? user.email.split("@")[0], email: user.email, avatar: p ? avatarSrc(user.id, p.avatar, p.at) : null, ready: !!user.onboardedAt };
}
