// The DM engine: a pure function from (state, event, settings) to the next state.
// It knows the rules (consent, STOP, caps, pauses, who may be messaged) and writes both chats.
window.EV = window.EV || {};
(function () {
  "use strict";
  const VERSION = 6; // 6: paid early from the lender pool, the deal record; 5: channels, one-job links, tap pages, Instagram proof, adjustable plans with views/likes/impressions goals, bounties, memory, nudges
  const D = EV.DATA;
  const inr = (c) => EV.money(c, "INR");
  const aed = (c) => EV.money(c, "AED");
  const usd = (c) => EV.money(c, "USD");
  const fee = (c) => Math.floor((c * D.deal.feePct) / 100);
  const weekIndex = (day) => Math.floor((day + 3) / 7); // the week turns on Mondays (day 4 is Mon 2 Nov)

  function init(settings) {
    return {
      v: VERSION, day: 0, time: 10 * 60, seq: 0, dealNo: 1, settings: { ...settings },
      creator: { stage: "new", consent: false, followups: null, stopped: false, paused: false, ignored: 0, declines: 0, offersThisWeek: 0, week: 0, setup: { niches: [], makes: [], minCents: null, avoid: null, done: false }, bank: null, linked: false, payouts: 0, firstPayout: false, missed: 0,
        lastCh: "x", notify: { offers: false, bounties: false, updates: true, money: true, freq: "normal" }, ig: null, igClaim: null, memory: [], memAsk: null, bounty: "none", record: D.record.map((r) => ({ ...r })) },
      brand: { stage: "new", consent: false, signedIn: false, email: null, brief: null, stopped: false, lastCh: "x", memory: [] },
      deal: freshDeal(1),
      links: { lock: { sent: false, opened: false, used: false }, paid: { sent: false, opened: false, used: false } },
      pool: { ...D.pool.start },
      threads: { creator: [], brand: [] },
      log: [],
    };
  }
  function freshDeal(n, brief) {
    return {
      n, stage: "none", queued: false, offerCents: brief?.offerCents ?? D.deal.offerCents, amountCents: null, feeCents: null, counterCents: null, postUrl: null, changes: 0, changesNote: null, receipt: null, refunded: false, offeredDay: null, inDealAsked: false, inDealYes: false,
      // How the locked money is released, in parts (the MVP's milestones): see buildMilestones.
      terms: brief?.terms ?? { plan: "approval" }, milestones: [], receipts: [], postedDay: null, liveCheck: null, kpi: null, approvedVia: null, dispute: null, killCents: null, settleCents: null, backCents: null,
      advance: null, // paid early: see advanceOffer
    };
  }

  // ---------- writing to the chats ----------
  // Every message records where it was sent ("x" or "app"); Evra answers in the channel the person last used.
  function push(s, thread, from, text, extra = {}) {
    s.seq += 1;
    s.time += from === "bot" || from === "system" ? 0 : 1;
    const ch = extra.ch || s[thread].lastCh || "x";
    if (extra.link) {
      const L = (s.links[extra.link] = s.links[extra.link] || { sent: false, opened: false, used: false });
      L.sent = true;
    }
    s.threads[thread].push({ id: `m${s.seq}`, from, text, tpl: extra.tpl ?? null, link: extra.link ?? null, ch, day: s.day, time: s.time });
  }
  const remember = (s, who, text, src) => {
    const mem = s[who].memory;
    if (mem.some((x) => x.text === text)) return;
    s.seq += 1;
    mem.push({ id: `k${s.seq}`, text, src, day: s.day, time: s.time });
  };
  const bot = (s, thread, tpl, vars = {}, extra = {}) => push(s, thread, "bot", EV.t(tpl, { ...V(s), ...vars }), { ...extra, tpl });
  const sys = (s, thread, tpl, vars = {}) => push(s, thread, "system", EV.t(tpl, { ...V(s), ...vars }), { tpl });
  const track = (s, name, data = {}) => s.log.push({ name, data, day: s.day, time: s.time });

  // ---------- payment plans: the locked money is released in parts (the MVP's milestones) ----------
  const likes = (n) => Number(n || 0).toLocaleString("en-US");
  const dayLabel = (day) => EV.when(day, 600).split(",")[0];
  // "$415", "$410", "$400" in a brief → US cents. A currency mark is required, so "1 Reel" isn't a budget.
  function parseBudget(text) {
    const m = String(text).replace(/,/g, "").match(/(₹|rs\.?|inr|aed|\$|usd)\s*(\d+(?:\.\d+)?)\s*(k)?/i);
    if (!m) return null;
    const v = parseFloat(m[2]) * (m[3] ? 1000 : 1);
    const cur = /aed/i.test(m[1]) ? "AED" : /₹|rs|inr/i.test(m[1]) ? "INR" : "USD";
    return v ? Math.round((v / EV.RATES[cur]) * 100) : null;
  }
  // The brief says how the brand wants to pay: all on approval (the default), part upfront, or part at a likes goal.
  function parseTerms(text) {
    const t = String(text).replace(/,/g, "");
    const goal = t.match(/(\d+(?:\.\d+)?)\s*(k)?\s*(likes|views|impressions|clicks)/i);
    const up = t.match(/(\d{1,2})\s*%\s*(?:up ?front|in advance)/i);
    const upPct = up ? +up[1] : /half\s+(?:up ?front|in advance)/i.test(t) ? 50 : /up ?front|in advance/i.test(t) ? D.pay.upfrontPct : 0;
    if (goal) {
      const pct = /\bhalf\s+(?:if|when|at|once)|\bhalf\b(?!\s+(?:up ?front|in advance))/i.test(t) ? 50 : +(t.match(/(\d{1,2})\s*%\s*(?:if|when|at|once)/i)?.[1] || D.pay.kpiPct);
      return terms({ upfrontPct: upPct, kpiPct: pct, kpi: { metric: goal[3].toLowerCase(), target: Math.round(parseFloat(goal[1]) * (goal[2] ? 1000 : 1)), days: +(t.match(/(\d{1,2})\s*days/i)?.[1] || D.pay.kpiDays) } });
    }
    return terms({ upfrontPct: upPct });
  }
  // Normalises a plan from the brief text or the brief page: { plan, upfrontPct, kpiPct, kpi }. plan is "kpi" when
  // there's a goal, else "upfront" when part is paid at lock, else "approval".
  function terms({ upfrontPct = 0, kpiPct = 0, kpi = null } = {}) {
    const up = Math.max(0, Math.min(90, Math.round(upfrontPct) || 0));
    const kp = kpi ? Math.max(5, Math.min(100 - up, Math.round(kpiPct) || D.pay.kpiPct)) : 0;
    const t = { plan: kpi ? "kpi" : up ? "upfront" : "approval", upfrontPct: up, kpiPct: kp };
    if (kpi) t.kpi = { metric: ["likes", "views", "impressions", "clicks"].includes(kpi.metric) ? kpi.metric : "likes", target: Math.max(1, Math.round(kpi.target) || D.pay.kpiTarget), days: Math.max(1, Math.round(kpi.days) || D.pay.kpiDays) };
    return t;
  }
  const part = (key, trigger, cents) => ({ key, trigger, cents, status: "pending", via: null, day: null, time: null });
  function buildMilestones(t, cents) {
    const up = Math.round((cents * (t.upfrontPct || 0)) / 100);
    const k = t.kpi ? Math.round((cents * t.kpiPct) / 100) : 0;
    return [up && part("upfront", "lock", up), cents - up - k > 0 && part("approval", "approve", cents - up - k), k && part("kpi", "kpi", k)].filter(Boolean);
  }
  const partOf = (s, key) => s.deal.milestones.find((m) => m.key === key);
  const sumParts = (s, status) => s.deal.milestones.filter((m) => m.status === status).reduce((a, m) => a + m.cents, 0);
  // Released parts are the creator's: she collects them on the get-paid page, and each payout gets a fresh link.
  function release(s, trigger, via) {
    let cents = 0;
    for (const m of s.deal.milestones) {
      if (m.trigger !== trigger || m.status !== "pending") continue;
      Object.assign(m, { status: "released", via, day: s.day, time: s.time });
      cents += m.cents;
    }
    if (cents) {
      s.links.paid = { sent: true, opened: false, used: false };
      track(s, "payout_released", { part: trigger, cents, via });
    }
    if (trigger === "approve" && s.deal.advance?.status === "open") closeAdvance(s, cents);
    return cents;
  }
  // Ends a deal early (kill fee or a dispute): the creator gets `pct` of what was still locked, the rest goes back.
  function split(s, pct, key, via) {
    // Ending the deal early also ends an open likes goal: its part is being split or returned here.
    if (s.deal.kpi && !["hit", "missed"].includes(s.deal.kpi.status)) s.deal.kpi.status = "closed";
    const pending = s.deal.milestones.filter((m) => m.status === "pending");
    const held = pending.reduce((a, m) => a + m.cents, 0);
    const share = Math.floor((held * pct) / 100);
    if (s.deal.advance?.status === "open") closeAdvance(s, share);
    for (const m of pending) Object.assign(m, { status: "refunded", via, day: s.day, time: s.time });
    if (share) s.deal.milestones.push({ ...part(key, via, share), status: "released", via, day: s.day, time: s.time });
    s.deal.backCents = held - share + fee(held) - fee(share); // the fee is only charged on what the creator keeps
    if (share) {
      s.links.paid = { sent: true, opened: false, used: false };
      track(s, "payout_released", { part: key, cents: share, via });
    }
    return share;
  }
  // ---------- paid early: the lender pool advances most of the approval part; the escrow repays it on approval ----------
  // The brand's money is already locked, so the pool only carries delivery risk. Creators pay nothing for it: EVRA pays
  // the lenders' fee out of its own 5%. The limit grows with the creator's clean deal record.
  const cleanDeals = (s) => s.creator.record.filter((r) => r.outcome === "approved" && r.onTime && r.firstTry).length;
  function advanceOffer(s) {
    return null; // the public demo has no paid early (Instawards rule 78); the code below is kept for the lab
    const d = s.deal, m = partOf(s, "approval");
    if (!m || m.status !== "pending" || d.advance || s.creator.stopped || !["locked", "posted", "changes"].includes(d.stage)) return null;
    const clean = cleanDeals(s);
    const limit = D.pool.baseLimitCents + clean * D.pool.perDealCents;
    const cents = Math.min(Math.floor((m.cents * D.pool.advancePct) / 100), limit, s.pool.tvlCents - s.pool.lentCents);
    return cents > 0 ? { cents, limit, clean, rest: m.cents - cents } : null;
  }
  function advanceTake(s, via) {
    const o = advanceOffer(s);
    if (!o) return;
    s.deal.advance = { cents: o.cents, feeCents: Math.round((o.cents * D.pool.lenderFeePct) / 100), status: "open", via, day: s.day, time: s.time, collected: false, deductCents: 0, shortCents: 0, netted: false };
    s.pool.lentCents += o.cents;
    s.pool.advances += 1;
    s.links.paid = { sent: true, opened: false, used: false };
    track(s, "advance_taken", { cents: o.cents, limit: o.limit, via });
    return toCreator(s, "c.early", { early: inr(o.cents), rest: inr(o.rest) }, { link: "paid" });
  }
  // The deal ended (approved, split or refunded) with `available` cents released to the creator. An advance she never
  // collected is cancelled; a collected one is repaid from her share first, and any shortfall comes out of the pool's reserve.
  function closeAdvance(s, available) {
    const a = s.deal.advance;
    s.pool.lentCents -= a.cents;
    if (!a.collected) {
      a.status = "unused";
      return track(s, "advance_closed", { cents: a.cents });
    }
    const paid = Math.min(a.cents, available);
    Object.assign(a, { status: paid === a.cents ? "repaid" : "short", deductCents: paid, shortCents: a.cents - paid, closedDay: s.day, closedTime: s.time });
    s.pool.earnedCents += a.feeCents;
    s.pool.reserveCents -= a.shortCents;
    track(s, "advance_repaid", { cents: paid, fee: a.feeCents, short: a.shortCents });
  }
  // After a deal ends early, one line on what happened to an early payment.
  function earlyNote(s) {
    const a = s.deal.advance;
    if (!a?.deductCents && !a?.shortCents) return;
    return toCreator(s, a.shortCents ? "c.earlyShort" : "c.earlyRepaid", { repaid: inr(a.deductCents), short: inr(a.shortCents) });
  }
  // What the get-paid page pays out now: released parts, plus an advance not yet collected, minus what repaid the pool.
  function collectable(s) {
    const a = s.deal.advance;
    return Math.max(0, sumParts(s, "released") + (a?.status === "open" && !a.collected ? a.cents : 0) - (a && !a.netted ? a.deductCents : 0));
  }
  // The deal record: every finished deal adds one entry the creator owns (written on-chain, see app/onchain.js).
  function addRecord(s, outcome) {
    const d = s.deal;
    s.seq += 1;
    s.creator.record.push({ id: `r${s.seq}`, brand: D.brand.name, title: D.deal.title, cents: d.amountCents ?? d.offerCents, outcome, approvedVia: d.approvedVia,
      onTime: d.postedDay != null && d.postedDay <= D.deal.postByDay, firstTry: !d.changes, creatorPct: d.dispute?.creatorPct ?? null, day: s.day, time: s.time });
    track(s, "record_added", { outcome });
  }

  // A demo signature: real attestations are signed by EVRA's oracle key (see core/under.js).
  const sign = (str) => {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return `ed25519:${(h >>> 0).toString(16).padStart(8, "0")}…`;
  };

  // The variables every template can use.
  function V(s) {
    const c = s.creator;
    const amount = s.deal.amountCents ?? s.deal.counterCents ?? D.deal.amountCents;
    const min = c.setup.minCents ?? D.creator.minCents;
    return {
      first: D.creator.first, handle: D.creator.handle, city: D.creator.city, creator: D.creator.name,
      brand: D.brand.name, category: D.brand.category, contact: D.brand.contact, brandCity: D.brand.city,
      title: D.deal.title, work: s.brand.brief?.work || D.deal.work, postBy: D.deal.postBy, deliverables: D.deal.deliverables.join("\n• "), usage: D.deal.usage, disclosure: D.deal.disclosure,
      offer: inr(s.deal.offerCents), rate: inr(s.deal.counterCents ?? Math.max(D.deal.amountCents, min)), amount: inr(amount),
      aedOffer: aed(s.deal.offerCents), aedAmount: aed(amount), usdAmount: usd(amount), aedFee: aed(fee(s.deal.offerCents)), aedTotal: aed(amount + fee(amount)),
      low: inr(D.range.lowCents), high: inr(D.range.highCents), sample: D.range.sample, min: inr(min),
      bank: c.bank || D.bank, receipt: s.deal.receipt || D.receipts.paid, postUrl: s.deal.postUrl || D.deal.postUrl,
      aedOfferTotal: aed(s.deal.offerCents + fee(s.deal.offerCents)),
      engagement: D.creator.engagementPct, xFollowers: D.creator.followers.x.toLocaleString("en-US"), igHandle: D.creator.igHandle,
      igFollowers: (c.ig?.followers ?? D.creator.followers.instagram).toLocaleString("en-US"),
      makes: (c.setup.makes.length ? c.setup.makes : ["Reels"]).join(", "),
      bounty: inr(D.bounty.cents), bountyBrand: D.bounty.brand, bountyWork: D.bounty.work, bountyBy: D.bounty.by,
      ...planVars(s, amount),
    };
  }
  function planVars(s, amount) {
    const t = s.deal.terms || { plan: "approval" };
    const up = t.upfrontPct || 0;
    const kp = t.kpi ? t.kpiPct : 0;
    const cents = (key, pct) => partOf(s, key)?.cents ?? Math.round((amount * pct) / 100);
    const upC = cents("upfront", up);
    const kpiC = cents("kpi", kp);
    const dueC = cents("approval", 100 - up - kp);
    const k = s.deal.kpi;
    const target = k?.target ?? t.kpi?.target ?? D.pay.kpiTarget;
    const days = k?.days ?? t.kpi?.days ?? D.pay.kpiDays;
    const last = s.deal.receipts[s.deal.receipts.length - 1];
    const v = {
      metric: k?.metric ?? t.kpi?.metric ?? "likes",
      brand: D.brand.name, creator: D.creator.name, upfrontPct: up || D.pay.upfrontPct, kpiPct: kp || D.pay.kpiPct, approvalPct: 100 - up - kp,
      upfront: inr(upC), aedUpfront: aed(upC), kpiAmount: inr(kpiC), aedKpi: aed(kpiC), aedKpiTotal: aed(kpiC + fee(kpiC)), due: inr(dueC), aedDue: aed(dueC),
      target: likes(target), kpiDays: days, kpiEnd: k ? dayLabel(k.endDay) : `${days} days after the post`, likes: likes(k?.value), left: likes(Math.max(0, target - (k?.value || 0))),
      collect: inr(collectable(s)), collected: inr(last?.cents ?? amount), aedCollected: aed(last?.cents ?? amount),
      back: inr(s.deal.milestones.filter((m) => m.status === "refunded").reduce((a, m) => a + m.cents, 0) - (s.deal.killCents ?? 0) - (s.deal.settleCents ?? 0)),
      reviewDays: D.deal.reviewDays, killPct: D.deal.killFeePct, kill: inr(s.deal.killCents ?? 0), aedKill: aed(s.deal.killCents ?? 0),
      settle: inr(s.deal.settleCents ?? 0), aedSettle: aed(s.deal.settleCents ?? 0), pct: s.deal.dispute?.creatorPct ?? 70, aedBack: aed(s.deal.backCents ?? 0),
    };
    const key = t.kpi && up ? "mix" : t.plan;
    return { ...v, payPlan: EV.t(`c.plan.${key}`, v), brandPayPlan: EV.t(`b.plan.${key}`, v) };
  }

  // ---------- understanding a message ----------
  function intent(text) {
    const t = text.trim();
    const u = t.toUpperCase();
    if (/^(STOP|STOP ALL|UNSUBSCRIBE|CANCEL|END|QUIT)\W*$/.test(u) || /^(बंद करो|توقف)$/.test(t)) return "stop";
    if (/^START\W*$/.test(u)) return "start";
    if (/^CANCEL\s+(THE\s+)?DEAL\b/.test(u)) return "canceldeal"; // plain "CANCEL" stays an opt-out word, like STOP
    if (/^DISPUTE\b/.test(u)) return "dispute";
    if (/https?:\/\/\S+/i.test(t)) return "url";
    if (/^STOP\s+BOUNTIES\b/.test(u)) return "stopbounty";
    if (/^(I'?M IN|JOIN)\b/.test(u)) return "join";
    if (/^MORE LIKE THIS\b/.test(u)) return "more";
    if (/^FEWER\b/.test(u)) return "fewer";
    if (/\b(INSTAGRAM|INSTA|IG)\b/.test(u) && /\d/.test(t) && !/^(YES|NO)\b/.test(u)) return "igclaim";
    if (/\b\d{9,18}\b|\b[A-Z]{4}0[A-Z0-9]{6}\b|\b[A-Z]{5}\d{4}[A-Z]\b/i.test(t.replace(/\s/g, " "))) return "bank";
    if (/^(YES|Y|YEAH|YEP|OK|OKAY|SURE)\b/.test(u)) return "yes";
    if (/^(NO|N|NOPE)\b/.test(u)) return "no";
    if (/^(HELP|MENU)\b/.test(u)) return "help";
    if (/^COUNTER\b/.test(u)) return "counter";
    if (/^APPROVE\b/.test(u)) return "approve";
    if (/^CHANGES?\b/.test(u)) return "changes";
    if (/^GO\b/.test(u)) return "go";
    if (/^EDIT\b/.test(u)) return "edit";
    if (/^DETAILS?\b/.test(u)) return "details";
    if (/^(SKIP|NONE)\b/.test(u)) return "skip";
    if (/^KEEP\b/.test(u)) return "keep";
    if (/^NICHES?\b/.test(u)) return "niches";
    if (/^RATE\b|HOW MUCH SHOULD I CHARGE/.test(u)) return "rate";
    if (/ANY OFFERS?|OFFERS? FOR ME/.test(u)) return "offers";
    return "text";
  }
  // "$355", "30,000", "rs 30000", "$350" → US cents
  function parseMoney(text) {
    const m = text.replace(/,/g, "").match(/(₹|rs\.?|inr|\$|usd)?\s*(\d+(?:\.\d+)?)\s*(k)?/i);
    if (!m) return null;
    let v = parseFloat(m[2]) * (m[3] ? 1000 : 1);
    if (!v) return null;
    const usdIn = !/₹|rs|inr/i.test(m[1] || ""); // the demo is in dollars: a bare number is USD
    return Math.round(usdIn ? v * 100 : (v / EV.RATES.INR) * 100);
  }
  function parseNiches(text) {
    const picks = new Set();
    for (const n of text.match(/[1-6]/g) || []) picks.add(D.niches[+n - 1]);
    for (const name of D.niches) if (new RegExp(`\\b${name}\\b`, "i").test(text)) picks.add(name);
    return [...picks];
  }
  const mask = (text) => text.replace(/\d/g, "•").replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, "••••0••••••").replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "••••••••••");

  // ---------- who may be messaged (X's rules) ----------
  const canDM = (s) => s.creator.consent && !s.creator.stopped && (s.creator.followups === true || s.deal.inDealYes);
  function toCreator(s, tpl, vars, extra) {
    if (canDM(s)) bot(s, "creator", tpl, vars, extra);
    else if (!s.creator.stopped) sys(s, "creator", "s.notSent");
  }

  // ---------- creator flow ----------
  function askConsent(s) {
    s.creator.stage = "consent_asked";
    bot(s, "creator", s.settings.D8 ? "c.consent" : "c.consentAll");
  }
  const QUESTION = { q1: "c.q1", q2: "c.q2", q3: "c.q3" };
  function setupDone(s) {
    const c = s.creator;
    c.setup.done = true;
    track(s, "setup_done");
    const st = c.setup;
    const nicheText = st.niches.map((n) => n.toLowerCase()).join(" and ");
    remember(s, "creator", `Posts about ${nicheText}`, "setup");
    if (st.makes.length) remember(s, "creator", `Makes ${st.makes.join(", ")}`, "setup");
    remember(s, "creator", `Minimum ${inr(st.minCents)} for one Reel; counter anything below`, "setup");
    if (st.avoid) remember(s, "creator", `Never works with ${st.avoid}`, "setup");
    bot(s, "creator", "c.summary", { niches: nicheText, avoid: st.avoid ? `, never ${st.avoid}` : "" });
    const where = st.minCents < D.range.lowCents ? "below that range, so you could ask for more" : st.minCents > D.range.highCents ? "above that range, so offers may be rarer" : "inside that range";
    bot(s, "creator", "c.range", { where });
    bot(s, "creator", "c.insight");
    track(s, "first_value_sent", { kind: "rate_range" });
    if (s.settings.D8) {
      c.stage = "follow_ask";
      bot(s, "creator", "c.followAsk");
    } else {
      c.followups = true;
      c.notify = { ...c.notify, offers: true, bounties: true };
      c.stage = "active";
      bot(s, "creator", "c.exit");
      if (s.deal.queued) deliverOffer(s);
    }
  }
  function creatorStop(s) {
    const c = s.creator;
    const owed = ["locked", "posted", "changes", "approved", "disputed"].includes(s.deal.stage) || sumParts(s, "released") > 0;
    track(s, "stop", { who: "creator", owed });
    bot(s, "creator", "c.stop", { money: owed ? EV.t("c.stopMoney", V(s)) : "" });
    c.stopped = true;
    c.consent = false;
    c.paused = false;
    c.stage = "new";
    c.setup = { niches: [], makes: [], minCents: null, avoid: null, done: false };
    c.notify = { ...c.notify, offers: false, bounties: false };
    c.memAsk = null;
    if (["offered", "countered", "brand_agreed"].includes(s.deal.stage)) {
      s.deal.stage = "declined";
      bot(s, "brand", "b.creatorLeft");
    }
    sys(s, "brand", "s.stopped", { who: D.creator.first });
  }

  function onCreatorDM(s, text, ch) {
    const c = s.creator;
    const i = intent(text);
    c.lastCh = ch || "x";
    push(s, "creator", "creator", i === "bank" ? mask(text) : text);
    if (/^release\b/i.test(text.trim()) && kpiCanSelfRelease(s)) return kpiPay(s, "creator");
    if (s.deal.stage === "disputed" && /^(split|agree)\b/i.test(text.trim())) return onSplit(s, "creator", text);
    if (c.stopped) {
      if (i === "start") {
        c.stopped = false;
        track(s, "start", { who: "creator" });
        askConsent(s);
      }
      return; // silent after STOP
    }
    if (i === "stop") return creatorStop(s);
    if (i === "bank") return bot(s, "creator", "c.bankWarn");
    if (/\b(get paid (now|early)|pay me (now|early))\b/i.test(text) && advanceOffer(s)) return advanceTake(s, "dm");
    if (c.stage === "new") {
      track(s, "dm_first", { who: "creator", text: text.slice(0, 20) });
      return askConsent(s);
    }
    if (c.stage === "consent_asked") {
      if (i === "yes") {
        c.consent = true;
        track(s, "consent_yes", { who: "creator" });
        if (s.settings.D9) {
          bot(s, "creator", "c.example");
          track(s, "first_value_sent", { kind: "example_offer" });
        }
        c.stage = "q1";
        return bot(s, "creator", "c.q1", {}, { link: "setup" });
      }
      if (i === "no") {
        track(s, "consent_no", { who: "creator" });
        c.stage = "new";
        return bot(s, "creator", "c.consentNo");
      }
      return bot(s, "creator", s.settings.D8 ? "c.consent" : "c.consentAll");
    }
    if (c.stage === "q1") {
      const niches = parseNiches(text);
      if (!niches.length) return bot(s, "creator", "c.qAgain", { question: EV.t("c.q1") });
      c.setup.niches = niches;
      track(s, "setup_answer", { question: 1 });
      c.stage = "q2";
      return bot(s, "creator", "c.q2");
    }
    if (c.stage === "q2") {
      const cents = parseMoney(text);
      if (!cents) return bot(s, "creator", "c.qAgain", { question: EV.t("c.q2") });
      c.setup.minCents = cents;
      track(s, "setup_answer", { question: 2 });
      c.stage = "q3";
      return bot(s, "creator", "c.q3");
    }
    if (c.stage === "q3") {
      c.setup.avoid = i === "skip" ? null : text.trim().slice(0, 60);
      track(s, "setup_answer", { question: 3, skipped: i === "skip" });
      return setupDone(s);
    }
    if (c.stage === "follow_ask") {
      if (i === "yes" || i === "no") {
        c.followups = i === "yes";
        c.notify = { ...c.notify, offers: i === "yes", bounties: i === "yes" };
        track(s, i === "yes" ? "followups_yes" : "followups_no");
        c.stage = "active";
        bot(s, "creator", i === "yes" ? "c.exit" : "c.followNo");
        if (i === "yes" && s.deal.queued) deliverOffer(s);
        return;
      }
      return bot(s, "creator", "c.followAsk");
    }
    // ---- active ----
    // Evra noticed a change and asked about it: the answer is offered to Always remember, never saved silently.
    if (c.memAsk?.text && (i === "yes" || i === "no")) {
      const text2 = c.memAsk.text;
      c.memAsk = null;
      if (i === "yes") remember(s, "creator", text2, "chat");
      track(s, i === "yes" ? "memory_saved" : "memory_skipped");
      return bot(s, "creator", i === "yes" ? "c.memSaved" : "c.memSkip", { note: text2 });
    }
    if (c.memAsk === "notice" && i !== "url") {
      c.memAsk = { text: text.trim().slice(0, 80) };
      return bot(s, "creator", "c.memConfirm", { note: c.memAsk.text });
    }
    if (i === "igclaim") {
      const m = text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/i);
      c.igClaim = m ? Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1)) : null;
      track(s, "ig_claimed", { followers: c.igClaim });
      return bot(s, "creator", c.ig ? "c.igAlready" : "c.igAsk", {}, c.ig ? {} : { link: "instagram" });
    }
    if (c.bounty === "sent" && ["join", "more", "fewer", "stopbounty"].includes(i)) return bountyReply(s, i);
    if (i === "stopbounty") return bountyReply(s, i);
    if (c.paused) {
      c.paused = false;
      c.ignored = 0;
      track(s, "offers_unpaused");
      bot(s, "creator", "c.unpaused");
      if (s.deal.queued) return deliverOffer(s, { asked: true });
    }
    const st = s.deal.stage;
    if (st === "offered") {
      if (i === "counter") return creatorCounter(s);
      if (i === "yes") return agree(s, s.deal.offerCents, "offer");
      if (i === "no") return creatorDecline(s);
      if (i === "details") return bot(s, "creator", "c.details");
    }
    if (st === "countered" && s.deal.inDealAsked && !s.deal.inDealYes && (i === "yes" || i === "no")) {
      s.deal.inDealYes = i === "yes";
      track(s, i === "yes" ? "followups_yes" : "followups_no", { scope: "this deal" });
      return bot(s, "creator", i === "yes" ? "c.inDealOk" : "c.inDealNo");
    }
    if (st === "brand_agreed") {
      if (i === "yes") return agree(s, s.deal.counterCents, "counter");
      if (i === "no") return creatorDecline(s);
    }
    if ((st === "locked" || st === "changes") && i === "url") return posted(s, text.match(/https?:\/\/\S+/i)[0], "dm");
    if (i === "dispute" && (st === "posted" || st === "changes")) return openDispute(s, "creator");
    if (i === "rate") return bot(s, "creator", "c.rate");
    if (i === "help") return bot(s, "creator", "c.help");
    if (i === "keep") return bot(s, "creator", "c.keep");
    if (i === "niches") {
      c.stage = "q1";
      return bot(s, "creator", "c.q1");
    }
    if (i === "offers") {
      if (c.offersThisWeek >= 3) return bot(s, "creator", "c.capNote");
      if (s.deal.queued) return deliverOffer(s, { asked: true });
      return bot(s, "creator", "c.noOffers");
    }
    if (st === "countered" || st === "brand_agreed") return bot(s, "creator", "c.waitBrand");
    return bot(s, "creator", "c.idle");
  }

  function creatorCounter(s) {
    const c = s.creator;
    const min = c.setup.minCents ?? D.creator.minCents;
    s.deal.counterCents = Math.max(D.deal.amountCents, min);
    s.deal.stage = "countered";
    c.declines = 0;
    track(s, "offer_counter");
    bot(s, "creator", "c.countered", { rate: inr(s.deal.counterCents) });
    if (!c.followups && !s.deal.inDealAsked) {
      s.deal.inDealAsked = true;
      bot(s, "creator", "c.inDealAsk");
    }
    bot(s, "brand", "b.counter", { aedAmount: aed(s.deal.counterCents), usdAmount: usd(s.deal.counterCents) });
  }
  function creatorDecline(s) {
    const c = s.creator;
    s.deal.stage = "declined";
    c.declines += 1;
    track(s, "offer_no", { by: "creator" });
    bot(s, "creator", "c.declined");
    bot(s, "brand", "b.declined");
    if (c.declines >= 3) {
      track(s, "checkin_sent");
      bot(s, "creator", "c.checkin");
      c.declines = 0;
    }
  }
  function agree(s, cents, via) {
    s.deal.amountCents = cents;
    s.deal.feeCents = fee(cents);
    s.deal.milestones = buildMilestones(s.deal.terms, cents);
    s.deal.stage = "agreed";
    s.deal.agreedDay = s.day;
    s.creator.declines = 0;
    track(s, "offer_yes", { by: "creator", via });
    bot(s, "creator", "c.agreed");
    s.links.lock.sent = true;
    bot(s, "brand", "b.agreedLock", {}, { link: "lock" });
    track(s, "lock_link_sent");
  }

  // Offers go out only to an active creator who allowed them, isn't paused and is under the weekly cap.
  function deliverOffer(s, opts = {}) {
    const c = s.creator;
    const ready = c.consent && !c.stopped && c.stage === "active";
    if (!ready || (!c.followups && !opts.asked) || (c.paused && !opts.asked)) {
      s.deal.queued = true;
      if (c.paused) sys(s, "creator", "s.paused");
      return bot(s, "brand", "b.noCreator");
    }
    if (c.offersThisWeek >= 3) {
      s.deal.queued = true;
      sys(s, "creator", "s.capped");
      return bot(s, "brand", "b.capped");
    }
    s.deal.queued = false;
    if (opts.announce) bot(s, "brand", "b.asked");
    c.offersThisWeek += 1;
    s.deal.offeredDay = s.day;
    const min = c.setup.minCents ?? D.creator.minCents;
    if (s.deal.offerCents < min) {
      // Below the creator's floor: EVRA never shows it as a yes/no, it counters straight away.
      s.deal.counterCents = Math.max(D.deal.amountCents, min);
      s.deal.stage = "countered";
      track(s, "offer_sent", { below_min: true });
      bot(s, "creator", "c.autoCounter", { rate: inr(s.deal.counterCents) });
      return bot(s, "brand", "b.counter", { aedAmount: aed(s.deal.counterCents), usdAmount: usd(s.deal.counterCents) });
    }
    s.deal.stage = "offered";
    track(s, "offer_sent", { n: c.offersThisWeek });
    const text = EV.t("c.offer", V(s)) + (c.ignored >= 1 ? `\n${EV.t("c.offerPause")}` : "");
    push(s, "creator", "bot", text, { tpl: c.ignored >= 1 ? "c.offer + c.offerPause" : "c.offer", link: "offer" });
  }

  // ---------- brand flow ----------
  function onBrandDM(s, text, ch) {
    const b = s.brand;
    const i = intent(text);
    b.lastCh = ch || "x";
    push(s, "brand", "brand", text);
    if (/^confirm\b/i.test(text.trim()) && s.deal.kpi?.status === "due") return kpiPay(s, "brand");
    if (s.deal.stage === "disputed" && /^(split|agree)\b/i.test(text.trim())) return onSplit(s, "brand", text);
    if (b.stopped) {
      if (i === "start") {
        b.stopped = false;
        track(s, "start", { who: "brand" });
        b.stage = "consent_asked";
        bot(s, "brand", "b.consent");
      }
      return;
    }
    if (i === "stop") {
      b.stopped = true;
      track(s, "stop", { who: "brand" });
      return bot(s, "brand", "b.stop");
    }
    if (b.stage === "new") {
      track(s, "dm_first", { who: "brand" });
      b.stage = "consent_asked";
      return bot(s, "brand", "b.consent");
    }
    if (b.stage === "consent_asked") {
      if (i === "yes") {
        b.consent = true;
        track(s, "consent_yes", { who: "brand" });
        b.stage = "brief_ask";
        return bot(s, "brand", "b.askBrief", {}, { link: "brief" });
      }
      if (i === "no") {
        b.stage = "new";
        return bot(s, "brand", "b.consentNo");
      }
      return bot(s, "brand", "b.consent");
    }
    if (b.stage === "brief_ask") {
      b.brief = { text: text.trim().slice(0, 240), offerCents: parseBudget(text) ?? D.deal.offerCents, terms: parseTerms(text) };
      s.deal.offerCents = b.brief.offerCents;
      s.deal.terms = b.brief.terms;
      track(s, "brief_captured", { plan: b.brief.terms.plan });
      b.stage = "brief_review";
      return briefEcho(s);
    }
    if (b.stage === "brief_review") {
      if (i === "go") {
        b.stage = "active";
        track(s, "brief_go");
        return deliverOffer(s, { announce: true });
      }
      if (i === "edit") {
        b.stage = "brief_ask";
        return bot(s, "brand", "b.askBrief", {}, { link: "brief" });
      }
      return briefEcho(s);
    }
    // ---- active ----
    const st = s.deal.stage;
    if (st === "countered") {
      if (i === "yes") {
        s.deal.stage = "brand_agreed";
        track(s, "offer_yes", { by: "brand" });
        bot(s, "brand", "b.waitConfirm");
        return toCreator(s, "c.brandYes", { amount: inr(s.deal.counterCents) });
      }
      if (i === "no") {
        s.deal.stage = "declined";
        track(s, "offer_no", { by: "brand" });
        bot(s, "brand", "b.okNo");
        return toCreator(s, "c.brandNo", { rate: inr(s.deal.counterCents) });
      }
    }
    if (i === "canceldeal") return st === "locked" ? cancelDeal(s) : bot(s, "brand", "b.cancelLate");
    if (i === "dispute" && (st === "posted" || st === "changes")) return openDispute(s, "brand");
    if (st === "posted") {
      if (i === "approve") return approve(s, "dm");
      if (i === "changes") {
        if (s.deal.changes >= 1) return bot(s, "brand", "b.changesLimit");
        s.deal.changes += 1;
        s.deal.changesNote = text.replace(/^changes?\s*[:\-–]?\s*/i, "").trim() || "Please show the texture closer";
        s.deal.stage = "changes";
        track(s, "changes_requested");
        bot(s, "brand", "b.changesAck");
        return toCreator(s, "c.changes", { note: s.deal.changesNote });
      }
    }
    if (i === "go" && ["none", "declined", "paid", "refunded", "cancelled", "settled"].includes(st)) {
      if (["watching", "review"].includes(s.deal.kpi?.status)) return bot(s, "brand", "b.kpiOpen");
      if (st !== "none") {
        s.dealNo += 1;
        s.deal = freshDeal(s.dealNo, b.brief);
        s.links = { lock: { sent: false, opened: false, used: false }, paid: { sent: false, opened: false, used: false } };
      }
      track(s, "brief_go", { again: true });
      return deliverOffer(s, { announce: true });
    }
    if (st === "agreed") return bot(s, "brand", "b.agreedLock", {}, { link: "lock" });
    if (st === "offered" || st === "brand_agreed") return bot(s, "brand", "b.waitAnswer");
    if (i === "help") return bot(s, "brand", "b.help");
    return bot(s, "brand", "b.idle");
  }

  // The brief back as one quote, then the best match with checked numbers: GO is the brand's yes to sending her the offer.
  function briefEcho(s) {
    const ig = s.creator.ig;
    bot(s, "brand", "b.briefEcho");
    bot(s, "brand", ig?.show ? "b.match" : "b.matchNoIg", {}, { link: "match" });
  }
  function brandBrief(s, brief, via) {
    const b = s.brand;
    b.brief = brief;
    s.deal.offerCents = brief.offerCents;
    s.deal.terms = brief.terms;
    remember(s, "brand", `Brief: ${brief.text}`, via === "page" ? "brief page" : "chat");
    track(s, "brief_captured", { plan: brief.terms.plan, via });
    b.stage = "brief_review";
    return briefEcho(s);
  }

  // ---------- bounties: open calls with a set price per approved video, sent where she last talked to Evra ----------
  function bountyPost(s) {
    const c = s.creator;
    track(s, "bounty_posted", { brand: D.bounty.brand });
    if (!c.consent || c.stopped || !c.notify.bounties) {
      c.bounty = "skipped";
      track(s, "bounty_skipped", { why: !c.consent ? "no consent" : c.stopped ? "stopped" : "not allowed" });
      return c.stopped ? undefined : sys(s, "creator", "s.notSentBounty");
    }
    c.bounty = "sent";
    track(s, "bounty_sent", { ch: c.lastCh });
    bot(s, "creator", c.notify.freq === "fewer" ? "c.bountyFew" : "c.bounty", {}, { link: "bounty" });
  }
  function bountyReply(s, i) {
    const c = s.creator;
    if (i === "join") {
      c.bounty = "joined";
      if (s.links.bounty) s.links.bounty.used = true;
      track(s, "bounty_joined");
      return bot(s, "creator", "c.bountyJoined");
    }
    if (i === "more") {
      c.notify = { ...c.notify, bounties: true, freq: "more" };
      track(s, "bounty_pref", { freq: "more" });
      return bot(s, "creator", "c.bountyMore");
    }
    if (i === "fewer") {
      c.notify = { ...c.notify, freq: "fewer" };
      track(s, "bounty_pref", { freq: "fewer" });
      return bot(s, "creator", "c.bountyFewer");
    }
    c.notify = { ...c.notify, bounties: false };
    c.bounty = "none";
    track(s, "bounty_pref", { bounties: false });
    return bot(s, "creator", "c.bountyStop");
  }

  // ---------- the link pages (one job each) ----------
  function onWeb(s, a, data = {}) {
    const st = s.deal.stage;
    const c = s.creator;
    switch (a) {
      // Joining in the app: the same consent as the first DM, given on the app's welcome screen.
      case "app_join": {
        const who = data.who === "brand" ? "brand" : "creator";
        const p = s[who];
        if (p.consent && !p.stopped) return;
        Object.assign(p, { consent: true, stopped: false, lastCh: "app" });
        track(s, "consent_yes", { who, via: "app" });
        if (who === "brand") {
          p.stage = "brief_ask";
          return;
        }
        p.stage = "q1";
        return;
      }
      case "setup_open": return track(s, "setup_opened", { ch: data.ch || "x" });
      case "setup_saved": {
        if (!c.consent || c.stopped || c.setup.done && !data.edit) return;
        const niches = (data.niches || []).filter((n) => D.niches.includes(n));
        if (!niches.length || !data.minCents) return;
        Object.assign(c.setup, { niches, makes: (data.makes || []).slice(0, 4), minCents: Math.round(data.minCents), avoid: data.avoid ? String(data.avoid).slice(0, 60) : null });
        if (data.ch) c.lastCh = data.ch;
        if (s.links.setup) s.links.setup.used = true;
        track(s, "setup_answer", { via: "page", question: "all" });
        bot(s, "creator", "c.setupPicked", { niches: niches.map((n) => n.toLowerCase()).join(", "), makes: c.setup.makes.join(", ") || "Reels" });
        if (data.edit) return;
        return setupDone(s);
      }
      case "notify_saved": {
        const n = data.notify || {};
        c.notify = { ...c.notify, ...n, ...(data.freq ? { freq: data.freq } : {}) };
        c.followups = !!c.notify.offers;
        if (data.ch) c.lastCh = data.ch;
        if (s.links.notify) s.links.notify.used = true;
        track(s, "notify_saved", { offers: !!c.notify.offers, bounties: !!c.notify.bounties, ch: c.lastCh });
        if (c.stage === "follow_ask") {
          c.stage = "active";
          bot(s, "creator", c.followups ? "c.exit" : "c.followNo");
          if (c.followups && s.deal.queued) deliverOffer(s);
        }
        return;
      }
      case "brief_open": return track(s, "brief_opened");
      case "brief_saved": {
        const b = s.brand;
        if (!b.consent || b.stopped || !["brief_ask", "brief_review"].includes(b.stage)) return;
        if (data.ch) b.lastCh = data.ch;
        if (s.links.brief) s.links.brief.used = true;
        const t = terms(data.terms || {});
        return brandBrief(s, { text: String(data.text || D.deal.briefText).slice(0, 240), offerCents: Math.round(data.offerCents) || D.deal.offerCents, terms: t, work: data.work || D.deal.work }, "page");
      }
      case "ig_open": return track(s, "ig_opened");
      case "ig_connected": {
        if (!c.consent || c.stopped) return;
        const followers = Math.round(data.followers || D.creator.followers.instagram);
        c.ig = { handle: D.creator.igHandle, followers, day: s.day, time: s.time, show: data.show !== false, prev: null };
        if (s.links.instagram) s.links.instagram.used = true;
        remember(s, "creator", `Instagram @${D.creator.igHandle}: ${followers.toLocaleString("en-US")} followers (checked)`, "Instagram");
        track(s, "ig_connected", { followers, show: c.ig.show });
        const diff = c.igClaim && Math.abs(c.igClaim - followers) >= 1000 ? EV.t("c.igDiff", { claim: c.igClaim.toLocaleString("en-US"), real: followers.toLocaleString("en-US") }) : "";
        return bot(s, "creator", "c.igConnected", { diff });
      }
      case "ig_show": {
        if (!c.ig) return;
        c.ig.show = !!data.show;
        return track(s, "ig_show", { show: c.ig.show });
      }
      // The worker sees a connected account change: Evra asks about it instead of guessing.
      case "ig_changed": {
        if (!c.ig) return;
        const prev = c.ig.followers;
        c.ig = { ...c.ig, prev, followers: Math.round(data.followers || prev * 1.27), day: s.day, time: s.time };
        const up = Math.round(((c.ig.followers - prev) / prev) * 100);
        track(s, "ig_changed", { from: prev, to: c.ig.followers });
        if (!canDM(s)) return sys(s, "creator", "s.notSent");
        c.memAsk = "notice";
        return bot(s, "creator", "c.notice", { now: c.ig.followers.toLocaleString("en-US"), up });
      }
      case "mem_add": {
        const who = data.who === "brand" ? "brand" : "creator";
        const text = String(data.text || "").trim().slice(0, 120);
        if (!text) return;
        remember(s, who, text, data.ch === "app" ? "you, in the app" : "you");
        return track(s, "memory_added", { who });
      }
      case "mem_del": {
        const who = data.who === "brand" ? "brand" : "creator";
        s[who].memory = s[who].memory.filter((x) => x.id !== data.id);
        return track(s, "memory_removed", { who });
      }
      case "bounty_post": return bountyPost(s);
      case "bounty_open": return track(s, "bounty_opened");
      case "bounty_join":
        if (c.bounty !== "sent") return;
        return bountyReply(s, "join");
      case "match_open": return track(s, "match_opened");
      case "offer_open": return track(s, "offer_opened");
      // The card buttons do what the reply words do (the channel bridge works both ways).
      case "match_go":
        if (s.brand.stage !== "brief_review") return;
        sys(s, "brand", "s.webGo");
        s.brand.stage = "active";
        if (s.links.match) s.links.match.used = true;
        track(s, "brief_go", { via: "card" });
        return deliverOffer(s, { announce: true });
      case "offer_yes":
      case "offer_counter":
      case "offer_no":
        if (st !== "offered") return;
        sys(s, "creator", "s.webOffer");
        if (s.links.offer) s.links.offer.used = true;
        return a === "offer_yes" ? agree(s, s.deal.offerCents, "card") : a === "offer_counter" ? creatorCounter(s) : creatorDecline(s);
      case "lock_open":
        if (s.links.lock.opened) return;
        s.links.lock.opened = true;
        return track(s, "lock_opened");
      case "lock_code_sent": s.brand.email = data.email || D.brand.email; return track(s, "code_sent");
      case "lock_inbox": return track(s, "inbox_shortcut_used", { provider: data.provider });
      case "lock_code_ok": s.brand.signedIn = true; return track(s, "code_ok");
      case "lock_method": return track(s, "lock_method", { method: data.method });
      case "lock_locked": {
        if (st !== "agreed") return;
        s.deal.stage = "locked";
        s.links.lock.used = true;
        s.time += 5;
        track(s, "locked", { method: data.method || "card" });
        sys(s, "brand", "s.webLocked");
        const plan = s.deal.terms.plan;
        if (partOf(s, "upfront") && release(s, "lock", "brand")) {
          bot(s, "brand", "b.lockedUpfront");
          return toCreator(s, "c.lockedUpfront", {}, { link: "paid" });
        }
        bot(s, "brand", plan === "kpi" ? "b.lockedKpi" : "b.locked");
        toCreator(s, plan === "kpi" ? "c.lockedKpi" : "c.locked");
        const o = advanceOffer(s);
        return o && toCreator(s, "c.earlyOffer", { early: inr(o.cents) });
      }
      case "paid_open":
        if (s.links.paid.opened) return;
        s.links.paid.opened = true;
        return track(s, "getpaid_opened");
      case "paid_x_signin": return track(s, "x_signin");
      case "paid_link_account": s.creator.linked = true; return track(s, "account_linked");
      case "paid_bank_saved": s.creator.bank = String(data.label || D.bank).slice(0, 24); return track(s, "bank_saved");
      case "paid_received": {
        // Collects every released part at once: upfront, the approval part, a likes bonus, a kill fee or a settlement.
        const cents = collectable(s);
        const adv = s.deal.advance;
        const onlyEarly = !sumParts(s, "released"); // the brand isn't told about a payment it didn't release
        const brandCents = cents + (adv?.deductCents && !adv.netted ? adv.deductCents : 0); // the brand sees the whole release
        for (const m of s.deal.milestones) if (m.status === "released") m.status = "collected";
        if (adv?.status === "open") adv.collected = true;
        if (adv?.deductCents) adv.netted = true;
        if (!cents) return;
        if (st === "approved") s.deal.stage = "paid";
        s.links.paid.used = true;
        s.creator.payouts += 1;
        s.creator.firstPayout = s.creator.payouts === 1;
        const n = s.deal.receipts.length;
        s.deal.receipt = `EVR-2026-${String(s.dealNo).padStart(4, "0")}${n ? `-${n + 1}` : ""}`;
        s.deal.receipts.push({ no: s.deal.receipt, cents, day: s.day, time: s.time });
        if (!s.creator.bank) s.creator.bank = D.bank;
        s.time += 2;
        track(s, "received", { first: s.creator.firstPayout, cents });
        sys(s, "creator", "s.webPaid");
        toCreator(s, "c.paid", { collected: inr(cents) });
        return onlyEarly ? undefined : bot(s, "brand", "b.paid", { aedCollected: aed(brandCents) });
      }
      // The dashboards can do what the DMs do (the channel bridge works both ways).
      case "brand_approve":
        if (st !== "posted") return;
        return approve(s, "web");
      case "brand_changes":
        if (st !== "posted" || s.deal.changes >= 1) return;
        s.deal.changes += 1;
        s.deal.changesNote = String(data.note || "Please show the texture closer").slice(0, 200);
        if (s.links.review) s.links.review.used = true;
        s.deal.stage = "changes";
        track(s, "changes_requested", { via: "web" });
        bot(s, "brand", "b.changesAck");
        return toCreator(s, "c.changes", { note: s.deal.changesNote });
      case "post_submitted":
        if (st !== "locked" && st !== "changes") return;
        return posted(s, String(data.url || D.deal.postUrl).slice(0, 200), "web");
      // The MVP's other money moves, from the dashboards: cancel before the post, dispute after it.
      case "brand_cancel":
        if (st !== "locked") return;
        sys(s, "brand", "s.webCancelled");
        return cancelDeal(s);
      case "brand_dispute":
      case "creator_dispute":
        if (st !== "posted" && st !== "changes") return;
        sys(s, a === "brand_dispute" ? "brand" : "creator", "s.webDispute");
        return openDispute(s, a === "brand_dispute" ? "brand" : "creator");
      // Ops: a person decides a dispute, or a likes reading the worker held back.
      case "ops_resolve":
        return; // EVRA can see a dispute but can't move the money: both sides sign a split, or the rule applies
      case "ops_kpi_clear": {
        const k = s.deal.kpi;
        if (k?.status !== "review") return;
        k.status = "watching";
        track(s, "kpi_cleared", { value: k.value });
        return k.value >= k.target ? kpiHit(s, "oracle") : undefined;
      }
      case "ops_kpi_reject": {
        const k = s.deal.kpi;
        if (k?.status !== "review") return;
        k.value = k.prev; // the suspicious likes don't count; the goal stays open with the honest number
        k.status = "watching";
        return track(s, "kpi_rejected", { value: k.value });
      }
      case "advance_take": return advanceTake(s, "card");
      case "pool_deposit": {
        const c = Math.max(0, Math.round(data.cents) || 0);
        s.pool.tvlCents += c;
        s.pool.mineCents += c;
        return track(s, "pool_deposit", { cents: c });
      }
      case "pool_withdraw": {
        const c = Math.min(Math.max(0, Math.round(data.cents) || 0), s.pool.mineCents, s.pool.tvlCents - s.pool.lentCents); // lent-out money can't leave
        if (!c) return;
        s.pool.tvlCents -= c;
        s.pool.mineCents -= c;
        return track(s, "pool_withdraw", { cents: c });
      }
      case "paid_brand_answer": return track(s, "receipt_brand_answer", { answer: data.answer });
      case "referral_shown": return s.log.some((e) => e.name === "referral_shown") ? undefined : track(s, "referral_shown");
      case "referral_copied": return track(s, "referral_sent", { edited: !!data.edited });
      default: return track(s, a, data);
    }
  }

  // ---------- time passing: ignored offers, pauses, the weekly cap and the post deadline ----------
  function onTime(s, days) {
    const before = weekIndex(s.day);
    s.day += days;
    s.time = 10 * 60;
    if (weekIndex(s.day) !== before) s.creator.offersThisWeek = 0;
    sys(s, "creator", days === 1 ? "s.day" : "s.days", { n: days });
    sys(s, "brand", days === 1 ? "s.day" : "s.days", { n: days });
    if (s.deal.stage === "disputed" && s.day >= s.deal.dispute.day + DISPUTE_DAYS) settle(s, D.deal.killFeePct, "rule");
    const c = s.creator;
    if (s.deal.stage === "offered" && s.day - s.deal.offeredDay >= 2) {
      c.ignored += 1;
      track(s, "offer_ignored", { n: c.ignored });
      s.deal.stage = "none";
      if (c.ignored >= 2) {
        c.paused = true;
        track(s, "offers_paused");
        s.deal.queued = true;
        sys(s, "creator", "s.paused");
        bot(s, "brand", "b.noCreator");
      } else {
        bot(s, "brand", "b.noReply");
        deliverOffer(s);
      }
    }
    if (s.deal.stage === "agreed" && !s.deal.lockNudged && s.day - (s.deal.agreedDay ?? s.day) >= 1) {
      s.deal.lockNudged = true;
      track(s, "lock_nudged");
      bot(s, "brand", "b.lockNudge", {}, { link: "lock" });
      toCreator(s, "c.waitLock");
    }
    if (["locked", "changes"].includes(s.deal.stage) && s.day >= D.deal.postByDay - 1 && s.day <= D.deal.postByDay && !s.deal.postDaySent) {
      s.deal.postDaySent = true;
      track(s, "post_day_brief");
      toCreator(s, s.day === D.deal.postByDay ? "c.postDay" : "c.postEve");
    }
    if (s.deal.stage === "posted" && !s.deal.reviewNudged && s.day - s.deal.postedDay === D.deal.reviewDays - 1) {
      s.deal.reviewNudged = true;
      track(s, "review_nudged");
      bot(s, "brand", "b.reviewDay", {}, { link: "review" });
    }
    if (["locked", "changes"].includes(s.deal.stage) && s.day > D.deal.postByDay) {
      s.deal.stage = "refunded";
      s.deal.refunded = true;
      split(s, 0, "none", "deadline"); // every part still locked goes back; an upfront part already paid stays hers
      s.deal.receipt = `EVR-2026-${String(s.dealNo + 1).padStart(4, "0")}`;
      track(s, "refunded");
      addRecord(s, "missed");
      toCreator(s, "c.refund");
      earlyNote(s);
      bot(s, "brand", "b.refund");
    }
    // MVP rule: no reply within the review window approves the post, as the brand agreed when it locked.
    if (s.deal.stage === "posted" && s.day - s.deal.postedDay >= D.deal.reviewDays) approve(s, "auto");
    const k = s.deal.kpi;
    if (k?.status === "watching" && s.day >= k.endDay) kpiMiss(s);
  }

  // ---------- the shared money moves ----------
  // The post arrives. EVRA's worker checks it's live with the paid-partnership label (the MVP's final payment needs
  // that), and a likes goal starts counting from now.
  function posted(s, url, via) {
    s.deal.postUrl = url;
    s.deal.stage = "posted";
    s.deal.postedDay = s.day;
    s.deal.liveCheck = { day: s.day, time: s.time, live: true, label: true };
    const t = s.deal.terms;
    if (t.kpi && !s.deal.kpi) s.deal.kpi = { metric: t.kpi.metric || "likes", target: t.kpi.target, days: t.kpi.days, startDay: s.day, endDay: s.day + t.kpi.days, value: 0, prev: 0, half: false, checks: [], status: "watching", attestation: null };
    track(s, "post_link_received", via === "web" ? { via } : {});
    track(s, "live_check", { live: true, label: true });
    if (via === "web") {
      sys(s, "creator", "s.webPosted");
      toCreator(s, "c.postAck");
    } else bot(s, "creator", "c.postAck"); // a reply to her own message is always allowed
    return bot(s, "brand", "b.posted", {}, { link: "review" });
  }
  // Approval releases the approval part: by the brand (DM or app), or automatically after the review window.
  function approve(s, via) {
    if (s.links.review) s.links.review.used = true;
    if (via === "web") sys(s, "brand", "s.webApproved");
    s.deal.stage = "approved";
    s.deal.approvedVia = via;
    track(s, "approved", via === "dm" ? {} : { via });
    release(s, "approve", via === "auto" ? "auto" : "brand");
    addRecord(s, "approved");
    const kpi = !!s.deal.terms.kpi;
    if (via === "auto") {
      bot(s, "brand", "b.autoApproved");
      toCreator(s, "c.autoApproved", {}, { link: "paid" });
    } else {
      bot(s, "brand", kpi ? "b.approvedKpi" : "b.approved");
      toCreator(s, kpi ? "c.approvedKpi" : "c.approved", {}, { link: "paid" });
    }
    return earlyNote(s);
  }
  // MVP rule: before the post the brand may cancel; the creator keeps the kill fee of what was still locked.
  function cancelDeal(s) {
    s.deal.killCents = split(s, D.deal.killFeePct, "kill", "cancel");
    s.deal.stage = "cancelled";
    track(s, "deal_cancelled", { kill: s.deal.killCents });
    addRecord(s, "cancelled");
    bot(s, "brand", "b.cancelled");
    toCreator(s, "c.cancelled", {}, collectable(s) ? { link: "paid" } : {});
    return earlyNote(s);
  }
  // MVP rule: either side can dispute a delivered post. The money freezes until a person at EVRA splits it.
  function openDispute(s, by) {
    s.deal.stage = "disputed";
    s.deal.dispute = { by, day: s.day, time: s.time, status: "open", creatorPct: null };
    if (["watching", "review"].includes(s.deal.kpi?.status)) s.deal.kpi.status = "frozen"; // a dispute freezes the goal's money too
    track(s, "dispute_opened", { by });
    bot(s, "brand", "b.disputeOpen");
    return by === "creator" ? bot(s, "creator", "c.disputeOpen") : toCreator(s, "c.disputeOpen");
  }
  const DISPUTE_DAYS = 7;
  // A side proposes the creator's share with "SPLIT 70"; the other side's "AGREE" signs the same split.
  function onSplit(s, who, text) {
    const d = s.deal.dispute;
    const m = text.trim().match(/^split\s+(\d{1,3})\b/i);
    if (m) {
      d.proposal = { by: who, pct: Math.max(0, Math.min(100, +m[1])) };
      track(s, "split_proposed", d.proposal);
      const other = who === "brand" ? "creator" : "brand";
      bot(s, who, "s.splitSent", { pct: d.proposal.pct });
      return other === "creator" ? toCreator(s, "c.splitAsk", { pct: d.proposal.pct }) : bot(s, "brand", "b.splitAsk", { pct: d.proposal.pct });
    }
    if (/^agree\b/i.test(text.trim()) && d.proposal && d.proposal.by !== who) return settle(s, d.proposal.pct, "both");
    return null;
  }
  function settle(s, pct, via = "both") {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    s.deal.dispute = { ...s.deal.dispute, status: "settled", creatorPct: p, via };
    s.deal.settleCents = split(s, p, "settled", via);
    s.deal.stage = "settled";
    track(s, "dispute_settled", { creatorPct: p });
    addRecord(s, "settled");
    bot(s, "brand", "b.settled");
    toCreator(s, "c.settled", {}, collectable(s) ? { link: "paid" } : {});
    return earlyNote(s);
  }

  // ---------- the likes goal: EVRA's worker reads the post every 6 hours; the oracle signs what it saw ----------
  function onMetric(s, value) {
    const k = s.deal.kpi;
    if (k?.status !== "watching") return;
    k.prev = k.value;
    k.value = Math.max(k.value, Math.round(value) || 0); // shortcut: counts never drop here; real ones can, so the worker keeps the history
    k.checks.push({ day: s.day, time: s.time, value: k.value });
    track(s, "kpi_checked", { value: k.value, target: k.target, metric: k.metric });
    // A jump this big between two checks looks bought: a person looks before anything is released.
    if (k.checks.length > 1 && k.value - k.prev >= k.target * 0.6) {
      k.status = "review";
      track(s, "kpi_flagged", { from: k.prev, to: k.value });
      return toCreator(s, "c.kpiReview");
    }
    if (k.value >= k.target) return kpiHit(s, "oracle");
    if (!k.half && k.value >= k.target / 2) {
      k.half = true;
      toCreator(s, "c.kpiHalf");
    }
  }
  function kpiHit(s, via) {
    const k = s.deal.kpi;
    k.status = "due";
    k.dueDay = s.day;
    k.reading = { deal: D.deal.id, part: "kpi", metric: k.metric, value: k.value, target: k.target, post: s.deal.postUrl || D.deal.postUrl, observed: EV.when(s.day, s.time), source: "the platform's own count" };
    track(s, "kpi_hit", { value: k.value, via });
    bot(s, "brand", "b.kpiDue");
    return toCreator(s, "c.kpiDue");
  }
  // Money for a goal moves only on a person's signature: the brand confirms, or after the review window the creator releases it.
  const kpiCanSelfRelease = (s) => s.deal.kpi?.status === "due" && s.day >= s.deal.kpi.dueDay + D.deal.reviewDays;
  function kpiPay(s, via) {
    const k = s.deal.kpi;
    k.status = "hit";
    release(s, "kpi", via);
    track(s, "kpi_paid", { via });
    bot(s, "brand", via === "brand" ? "b.kpiHit" : "b.kpiSelf");
    return toCreator(s, via === "brand" ? "c.kpiHit" : "c.kpiSelf", {}, { link: "paid" });
  }
  function kpiMiss(s) {
    const k = s.deal.kpi;
    k.status = "missed";
    const m = partOf(s, "kpi");
    if (m?.status === "pending") Object.assign(m, { status: "refunded", via: "deadline", day: s.day, time: s.time });
    track(s, "kpi_missed", { value: k.value, target: k.target });
    toCreator(s, "c.kpiMissed");
    return bot(s, "brand", "b.kpiMissed");
  }

  function apply(state, event, settings) {
    const s = structuredClone(state || init(settings));
    s.settings = { ...settings };
    if (event.t === "dm") (event.who === "brand" ? onBrandDM : onCreatorDM)(s, String(event.text || ""), event.ch === "app" ? "app" : "x");
    else if (event.t === "web") onWeb(s, event.a, event.data);
    else if (event.t === "time") onTime(s, Math.max(1, event.days | 0));
    else if (event.t === "metric") onMetric(s, event.value ?? event.likes);
    else if (event.t === "track") track(s, event.name, event.data);
    return s;
  }

  // Suggested replies for the person's composer, from where the conversation stands.
  function chips(s, who) {
    if (who === "brand") {
      const b = s.brand;
      if (b.stopped) return ["START"];
      if (b.stage === "new") return ["Hi, we're looking for creators"];
      if (b.stage === "consent_asked") return ["YES", "NO"];
      if (s.deal.kpi?.status === "due") return ["CONFIRM", "HELP"];
      if (s.deal.stage === "disputed") return s.deal.dispute?.proposal?.by === "creator" ? ["AGREE", "SPLIT 50"] : ["SPLIT 70", "SPLIT 50", "HELP"];
      if (b.stage === "brief_ask") return [D.briefs.approval, D.briefs.upfront, D.briefs.kpi];
      if (b.stage === "brief_review") return ["GO", "EDIT"];
      const st = s.deal.stage;
      if (st === "countered") return ["YES", "NO"];
      if (st === "posted") return ["APPROVE", "CHANGES: show the texture closer", "DISPUTE"];
      if (st === "locked") return ["HELP", "CANCEL DEAL"];
      if (["none", "declined", "paid", "refunded", "cancelled", "settled"].includes(st)) return ["GO", "HELP"];
      return ["HELP", "STOP"];
    }
    const c = s.creator;
    if (c.stopped) return ["START"];
    if (c.stage === "new") return ["rate", "Hi"];
    if (c.stage === "consent_asked") return ["YES", "NO", "STOP"];
    if (c.stage === "q1") return ["1, 2", "1", "4, 5"]; // or the tap page on the card
    if (c.stage === "q2") return ["$355", "$475", "$350"];
    if (c.stage === "q3") return ["SKIP", "Alcohol and gambling"];
    if (c.stage === "follow_ask") return ["YES", "NO"];
    if (kpiCanSelfRelease(s)) return ["RELEASE", "HELP"];
    if (s.deal.stage === "disputed") return s.deal.dispute?.proposal?.by === "brand" ? ["AGREE", "SPLIT 80"] : ["SPLIT 80", "HELP"];
    const st = s.deal.stage;
    if (st === "offered") return ["COUNTER", "YES", "NO"];
    if (st === "countered" && s.deal.inDealAsked && !s.deal.inDealYes) return ["YES", "NO"];
    if (st === "brand_agreed") return ["YES", "NO"];
    if (st === "locked") return [D.deal.postUrl, ...(advanceOffer(s) ? ["Get paid now"] : []), "HELP"];
    if (st === "changes") return [D.deal.postUrl, "DISPUTE", "HELP"];
    if (c.memAsk?.text) return ["YES", "NO"];
    if (c.memAsk === "notice") return ["Yes, a new skincare series", "Just luck"];
    if (c.bounty === "sent") return ["I'm in", "More like this", "Fewer", "Stop bounties"];
    if (c.paused) return ["Any offers for me?", "HELP"];
    if (!c.ig) return ["I also have an Instagram with 50k followers", "Any offers for me?", "RATE", "HELP"];
    return ["RATE", "Any offers for me?", "HELP", "STOP"];
  }

  // collectable(s): cents released to the creator and not yet collected (what the get-paid page pays out now).
  EV.engine = { VERSION, init, apply, chips, intent, parseMoney, parseNiches, parseBudget, parseTerms, terms, buildMilestones, canDM, planVars, vars: V, collectable, advanceOffer, cleanDeals, kpiCanSelfRelease };
})();
