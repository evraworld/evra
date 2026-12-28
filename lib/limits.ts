import { and, count, eq, gt } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { analyticsEvents } from "@/lib/db/schema";
import { track } from "@/lib/analytics";
import { HttpError } from "@/lib/auth/guards";

// Profile lookups and AI drafts cost EVRA money each time, so one account gets a fixed number a day.
// shortcut: two requests at the same instant can both pass; use a locked counter if people ever race it.
export async function dailyLimit(db: DB, userId: string, name: string, max: number) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(analyticsEvents)
    .where(and(eq(analyticsEvents.userId, userId), eq(analyticsEvents.name, name), gt(analyticsEvents.createdAt, new Date(Date.now() - 86_400_000))));
  if (n >= max) throw new HttpError(429, "You've used today's lookups. Type it in for now, or try again tomorrow.");
  await track(db, name, {}, { userId });
}
