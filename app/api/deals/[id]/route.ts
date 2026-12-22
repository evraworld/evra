import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { brands, dealTerms, users } from "@/lib/db/schema";
import { apiUser, HttpError } from "@/lib/auth/guards";
import { dealAccess } from "@/lib/deals/access";
import * as act from "@/lib/deals/actions";
import { STEPS, checkStep, confirmStep, fundDealEscrow, prepareEscrow, syncEscrow, takeStep } from "@/lib/deals/escrow";
import { acceptOffer, checkAccept, checkOffer, saveOffer } from "@/lib/deals/split";
import { getChain } from "@/lib/chain";
import { signingDevice } from "@/lib/chain/accounts";
import { decideAgentProposal, runCreatorAgent } from "@/lib/deals/agent";
import { summarizeTerms } from "@/lib/ai/agents";
import { AgentUnavailable } from "@/lib/ai/claude";
import { body, route } from "@/lib/http";

const idx = z.number().int().min(0).max(4);
const txHash = z.string().regex(/^[0-9a-f]{64}$/);
const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("counter"), terms: z.unknown() }),
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("start") }),
  // On testnet these four are called twice: first to check the step, then with what the device sent (`tx`) or only signed (`signed`).
  z.object({ action: z.literal("fund_escrow"), contractId: z.string().max(100).optional(), tx: txHash.optional() }),
  z.object({ action: z.literal("escrow_step"), step: z.enum(STEPS), note: z.string().max(1000).optional(), liveConfirmed: z.boolean().optional(), tx: txHash.optional() }),
  z.object({ action: z.literal("offer_split"), creatorBps: z.number().int().min(0).max(10_000), signed: z.string().max(20_000).optional() }),
  z.object({ action: z.literal("accept_split"), offerId: z.string().uuid(), tx: txHash.optional() }),
  z.object({ action: z.literal("escrow_sync") }),
  z.object({ action: z.literal("submit"), idx, url: z.string().max(500), note: z.string().max(500).optional(), kind: z.enum(["draft", "live"]) }),
  z.object({ action: z.literal("request_changes"), idx, comment: z.string().max(1000) }),
  z.object({ action: z.literal("approve_milestone"), idx, liveConfirmed: z.boolean().optional() }),
  z.object({ action: z.literal("dispute"), idx, reason: z.string().max(1000) }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("comment"), body: z.string().max(2000) }),
  z.object({ action: z.literal("rate"), score: z.number().int().min(1).max(5), onTime: z.boolean(), comment: z.string().max(500).optional() }),
  z.object({ action: z.literal("agent_decide"), actionId: z.string().uuid(), approve: z.boolean() }),
  z.object({ action: z.literal("agent_review") }),
  z.object({ action: z.literal("summary") }),
]);

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await apiUser();
  const db = await getDb();
  const ctx = await dealAccess(db, id, user);
  const a = Action.parse(await body(req));
  try {
    switch (a.action) {
      case "counter":
        await act.counter(db, ctx, a.terms);
        if (ctx.side === "brand") after(() => runCreatorAgent(db, id).catch((e) => console.error("creator agent failed", e)));
        return { ok: true };
      case "approve":
        return await act.approveTerms(db, ctx);
      case "start":
        await act.startWork(db, ctx);
        return { ok: true };
      case "fund_escrow": {
        const chain = await getChain();
        if (!chain.deviceSigns) await fundDealEscrow(db, chain, ctx);
        else if (a.tx) await confirmStep(db, chain, ctx, { tx: a.tx });
        else {
          const ready = await prepareEscrow(db, chain, ctx, a.contractId);
          // Already paid, but the connection dropped before we heard: record it instead of asking to pay again.
          if (!ready.contractId) return { sign: true, ...ready };
          if (!(await chain.escrow(ready.contractId))) return { sign: true, ...ready, device: await signingDevice(db, chain, user.id, ready.plan.brand) };
          await syncEscrow(db, chain, ctx);
        }
        return { ok: true };
      }
      case "escrow_step": {
        const chain = await getChain();
        if (!chain.deviceSigns) await takeStep(db, chain, ctx, a);
        else if (!a.tx) {
          const { row, signer } = await checkStep(db, chain, ctx, a);
          // Anyone may settle by the default, so that step needs no signature from an account.
          return { sign: true, contractId: row.contractId, ...(signer ? { device: await signingDevice(db, chain, user.id, signer) } : {}) };
        }
        else await confirmStep(db, chain, ctx, { ...a, tx: a.tx });
        return { ok: true };
      }
      case "offer_split": {
        const chain = await getChain();
        if (chain.deviceSigns && !a.signed) {
          const { contractId, funder, receiver } = await checkOffer(db, chain, ctx, a.creatorBps);
          return { sign: true, contractId, device: await signingDevice(db, chain, user.id, ctx.side === "brand" ? funder : receiver) };
        }
        await saveOffer(db, chain, ctx, a);
        return { ok: true };
      }
      case "accept_split": {
        const chain = await getChain();
        if (!chain.deviceSigns) await acceptOffer(db, chain, ctx, a.offerId);
        else if (!a.tx) {
          const { signer, ...ready } = await checkAccept(db, chain, ctx, a.offerId);
          return { sign: true, ...ready, device: await signingDevice(db, chain, user.id, signer) };
        }
        else await confirmStep(db, chain, ctx, { tx: a.tx });
        return { ok: true };
      }
      // Reads the deal from the chain again. It can only bring EVRA in line with it, so either side may ask.
      case "escrow_sync":
        await syncEscrow(db, await getChain(), ctx);
        return { ok: true };
      case "submit":
        await act.submitWork(db, ctx, a);
        return { ok: true };
      case "request_changes":
        await act.requestChanges(db, ctx, a);
        return { ok: true };
      case "approve_milestone":
        await act.approveMilestone(db, ctx, a);
        return { ok: true };
      case "dispute":
        await act.openDispute(db, ctx, a);
        return { ok: true };
      case "cancel":
        await act.cancelDeal(db, ctx);
        return { ok: true };
      case "comment":
        await act.addComment(db, ctx, a.body);
        return { ok: true };
      case "rate":
        await act.rateDeal(db, ctx, a);
        return { ok: true };
      case "agent_decide":
        if (ctx.side !== "creator") throw new HttpError(403, "Only the creator decides on their agent's drafts.");
        await decideAgentProposal(db, ctx, a.actionId, a.approve);
        return { ok: true };
      case "agent_review":
        if (ctx.side !== "creator") throw new HttpError(403, "Only the creator can ask their agent.");
        await runCreatorAgent(db, id);
        return { ok: true };
      case "summary": {
        const t = await act.currentTerms(db, ctx.deal);
        const [[b], [c]] = await Promise.all([db.select({ name: brands.name }).from(brands).where(eq(brands.id, ctx.deal.brandId)), db.select({ name: users.name }).from(users).where(eq(users.id, ctx.deal.creatorId))]);
        const s = await summarizeTerms({ terms: t.terms, brandName: b?.name ?? "Brand", creatorName: c?.name ?? "Creator", locale: user.locale });
        if (user.locale === "en") await db.update(dealTerms).set({ summary: [s.summary, ...s.watchOut.map((w) => `Check: ${w}`)].join("\n") }).where(eq(dealTerms.id, t.id));
        return s;
      }
    }
  } catch (e) {
    if (e instanceof AgentUnavailable) throw new HttpError(503, e.message);
    throw e;
  }
});
