import { getDb } from "@/lib/db";
import { HttpError } from "@/lib/auth/guards";
import { safeEqual } from "@/lib/crypto";
import { getChain } from "@/lib/chain";
import { autoReleaseDue } from "@/lib/deals/actions";
import { reconcileEscrows } from "@/lib/deals/escrow";
import { runRequestJobs } from "@/lib/jobs/requests";
import { resendUnsent } from "@/lib/messages";
import { purgeExpiredDrafts } from "@/lib/ops/kits";
import { route } from "@/lib/http";

// Every scheduled job in one call, run inside the server that owns the database.
// The schedule in vercel.json calls this in production; `npm run jobs` calls it locally.
export const POST = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new HttpError(401, "Not allowed.");
  const db = await getDb();
  const now = new Date();
  const results: Record<string, unknown> = {};
  for (const [name, job] of Object.entries({
    autoRelease: () => autoReleaseDue(db, now),
    escrows: async () => reconcileEscrows(db, await getChain()),
    requests: () => runRequestJobs(db, now),
    kitDrafts: () => purgeExpiredDrafts(db),
    messages: () => resendUnsent(db),
  })) {
    try {
      results[name] = await job();
    } catch (e) {
      console.error(`job ${name} failed`, e);
      results[name] = { error: (e as Error).message };
    }
  }
  return { ranAt: now.toISOString(), results };
});
