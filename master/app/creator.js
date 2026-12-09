// The creator side of the EVRA app: Sara's screens, read live from the story state.
// Every renderer is (ctx) => html over ctx.state, the same state the X chats show, so a preset or
// "Run end to end" moves every screen. Copy IDs start with app.c.; made-up fixtures sit beside their screen.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const esc = EV.esc;
  const T = (id, v) => esc(EV.t(id, v)); // copy is plain text, so escaping the result escapes every var too
  // UI-only state (filters, the match set, saved items, display settings). The story state lives in the engine.
  const ui = { set: 0, back: [], deals: "all", inbox: "all", work: "all", lib: "all", range: "30", share: false, saved: {}, intro: {}, prefs: {}, invite: null, cur: "INR", lang: "en", text: "s", sum: null, rated: {}, req: {}, entries: {}, manager: null, setupEdit: false, nt: null };
  const NT_KINDS = ["offers", "bounties", "updates", "money"], NT_FREQ = ["normal", "fewer", "more"];
  const BPREF = { more: "More like this", fewer: "Fewer", stop: "Stop bounties" }; // the words Evra's bounty DM offers
  const compact = (n) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0).toLowerCase();
  const CH_NAME = { x: "app.c.su.c.x", app: "app.c.su.c.app" };
  const money = (c) => EV.money(c, ui.cur); // Settings → Money display (INR, AED or USD)
  const rs = (rupees) => Math.round((rupees / EV.RATES.INR) * 100); // fixture rupees → US cents
  const RC = D.creator.rateCard; // Sara's rate card, in cents
  const likes = (n) => Number(n || 0).toLocaleString("en-US");
  const dayOf = (day) => EV.when(day, 600).split(",")[0];
  const at = (x) => x.day * 1440 + x.time; // story time in minutes, to order events
  // The payment plan (engine v4): the locked money is released in parts, each with its own trigger.
  const coll = (s) => EV.engine.collectable(s);
  const partsOf = (s) => s.deal.milestones || [];
  const planOf = (s) => s.deal.terms?.plan || "approval";

  // ---------- icons: one stroke set, so the nav never uses emoji ----------
  const svg = (d) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const I = {
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    deals: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
    money: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
    inbox: svg('<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>'),
    work: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    kit: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 14h3"/>'),
    agent: svg('<path d="M12 3c.6 4.5 2.5 6.4 7 7-4.5.6-6.4 2.5-7 7-.6-4.5-2.5-6.4-7-7 4.5-.6 6.4-2.5 7-7z"/>'),
    insights: svg('<path d="M3 21h18"/><path d="M6 17v-5M11 17V6M16 17v-8M21 17v-3"/>'),
    brands: svg('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9v11h16V9M4 9h16M10 20v-5h4v5"/>'),
    invite: svg('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.5 3-6 7-6s7 2.5 7 6M19 8v6M16 11h6"/>'),
    bell: svg('<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'),
    settings: svg('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
    library: svg('<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z"/><path d="M12 6v14"/>'),
    studio: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'),
    community: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .6 3.5 2.4 3.5 5.2"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    requests: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.5a2 2 0 1 1 2.5 1.9c-.4.2-.5.5-.5.9M12 14h.01"/>'),
    challenge: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    collective: svg('<circle cx="12" cy="7" r="3"/><circle cx="5" cy="15" r="2.5"/><circle cx="19" cy="15" r="2.5"/><path d="M9 13.5l-2 .5M15 13.5l2 .5M12 10v7"/>'),
  };

  // ---------- small html helpers (ev.css a-* blocks only) ----------
  const tags = (ids) => ids.map(EV.tag).join(" ");
  const btn = (label, attrs = "", cls = "a-btn--ghost") => `<button type="button" class="a-btn ${cls}" ${attrs}>${label}</button>`;
  const xBtn = (label, cls) => btn(label, 'data-route="creator/evra"', cls); // the app's own Evra tab: app users stay in the app
  const p = (html, cls = "a-small a-muted") => `<p class="${cls}" style="margin:0">${html}</p>`;
  const note = (html, tone = "") => `<p class="a-note${tone ? ` a-note--${tone}` : ""}" style="margin:0">${html}</p>`;
  const top = (h1, lead, plan, live = false) => `<header class="a-stack"><h1 class="a-h1">${h1}</h1>${lead ? `<p class="a-lead"${live ? ' aria-live="polite"' : ""}>${lead}</p>` : ""}<div class="a-row">${tags(plan)}</div></header>`;
  const card = (id, title, plan, body) => `<section class="a-card" aria-labelledby="${id}"><div class="a-spread"><h2 class="a-h2" id="${id}">${title}</h2><span class="a-row">${tags(plan)}</span></div>${body}</section>`;
  const kv = (rows) => `<dl class="a-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const badge = (text, tone = "") => `<span class="a-badge${tone ? ` a-badge--${tone}` : ""}">${text}</span>`;
  const toggle = (attr, label, on, hint = "", off = false) => `<label class="a-check" style="min-height:44px;align-items:center"><input type="checkbox" ${attr}${on ? " checked" : ""}${off ? " disabled" : ""}><span>${label}${hint ? `<br><span class="a-tiny a-muted">${hint}</span>` : ""}</span></label>`;
  // A row of filter buttons; aria-pressed marks the current one. Scrolls sideways in the phone frame.
  const filters = (act, label, options, current) => `<div class="a-scroll-x"><div class="a-row" role="group" aria-label="${label}" style="flex-wrap:nowrap;white-space:nowrap;padding:2px">${options.map(([v, text, n]) => btn(`${text}${n == null ? "" : ` ${badge(n)}`}`, `data-act="${act}" data-v="${v}" aria-pressed="${v === current}"`, v === current ? "" : "a-btn--ghost")).join("")}</div></div>`;
  const list = (items, empty) => (items.length ? `<ul class="a-list">${items.join("")}</ul>` : p(empty));
  const bullets = (items) => `<ul class="a-small" style="margin:0;padding-inline-start:18px;display:grid;gap:4px">${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;

  function screen(id, def, doc) {
    EV.screens.register(id, { group: "creator", docs: `screen.${id}`, mount: wire, ...def });
    EV.docs.register(`screen.${id}`, doc);
  }

  // ---------- reading the live state ----------
  EV.copy.add({
    "app.c.word.offer": "Offer", "app.c.word.agreed": "Agreed", "app.c.word.locked": "Locked", "app.c.word.delivered": "Delivered", "app.c.word.paid": "Paid", "app.c.word.hold": "On hold",
    "app.c.why": "Why: {why}",
    "app.c.nothing": "Nothing yet",
    "app.c.openX": "Message Evra",
    "app.c.copied": "Copied.",
    "app.c.copyFail": "Couldn't copy. Select the text and copy it yourself.",
    "app.c.steps": "Deal steps",
    "app.c.done": "Done", "app.c.next": "Next",
    "app.c.month.oct": "October", "app.c.month.nov": "November",
    "app.c.gate": "Studio, Community and Connections open once your first payout arrives, so your first days stay about one deal.",
    "app.c.yes": "Yes", "app.c.no": "No",
    "app.c.kpi.after": "{kpiDays} days after the post",
    // How the brand pays (the plan comes from its brief), and the parts the locked money is released in.
    "app.c.plan.badge.approval": "Paid on approval", "app.c.plan.badge.upfront": "{upfrontPct}% upfront", "app.c.plan.badge.kpi": "Goal bonus",
    "app.c.plan.line.approval": "All of it when {brand} approves your post.",
    "app.c.plan.line.upfront": "{upfrontPct}% when {brand} locks the money, the rest when they approve your post.",
    "app.c.plan.line.kpi": "{approvalPct}% when {brand} approves your post, {kpiPct}% if the Reel reaches {target} {metric} within {kpiDays} days.",
    "app.c.part.upfront": "{upfrontPct}% upfront", "app.c.part.approval": "On approval", "app.c.part.approvalSome": "{approvalPct}% on approval", "app.c.part.kpi": "Goal bonus ({kpiPct}%)", "app.c.part.kill": "Kill fee ({killPct}%)", "app.c.part.settled": "Settlement ({pct}%)",
    "app.c.part.when.lock": "When {brand} locks the money",
    "app.c.part.when.approve": "When {brand} approves your post, or after {reviewDays} days with no reply",
    "app.c.part.when.kpi": "If the Reel reaches {target} {metric} by {kpiEnd}",
    "app.c.part.when.cancel": "Yours when a deal is cancelled before the post",
    "app.c.part.when.arbiter": "Decided by a person at EVRA",
    "app.c.part.st.notLocked": "Not locked yet", "app.c.part.st.pending": "Locked", "app.c.part.st.hold": "On hold", "app.c.part.st.released": "Ready to collect", "app.c.part.st.collected": "Paid", "app.c.part.st.refunded": "Back to {brand}",
  });
  const WORDS = ["offer", "agreed", "locked", "delivered", "paid"];
  // Stage → money word (U2). Changes keep the money locked; approved means paid, ready to collect; a dispute is On hold.
  // Cancelled (kill fee) and settled deals are closed, with their own status (see app.c.deals.closed.*).
  const WORD = { queued: "offer", paused: "offer", offered: "offer", countered: "offer", brand_agreed: "offer", agreed: "agreed", locked: "locked", changes: "locked", posted: "delivered", approved: "paid", paid: "paid", disputed: "hold" };
  const TONE = { locked: "violet", delivered: "warn", paid: "ok", hold: "bad" };
  const chip = (w) => badge(T(`app.c.word.${w}`), TONE[w]);
  const minOf = (s) => s.creator.setup.minCents ?? D.creator.minCents;
  const amountOf = (s) => s.deal.amountCents ?? s.deal.counterCents ?? s.deal.offerCents;
  const has = (log, name, test = () => true) => log.some((e) => e.name === name && test(e.data || {}));
  const count = (log, name, test = () => true) => log.filter((e) => e.name === name && test(e.data || {})).length;
  const lastAt = (s, name, test = () => true) => {
    const e = s.log.filter((x) => x.name === name && test(x.data || {})).pop();
    return e ? EV.when(e.day, e.time) : "";
  };
  const paidOnce = (s) => s.creator.payouts > 0; // the engine's firstPayout turns false again on a second payout
  const gate = (ctx) => (EV.settings().D10 && !paidOnce(ctx.state) ? EV.t("app.c.gate") : null);

  function vars(s) {
    const t = s.deal.terms || { plan: "approval" }, k = s.deal.kpi, amt = amountOf(s);
    const up = t.plan === "upfront" ? t.upfrontPct : 0, kp = t.plan === "kpi" ? t.kpiPct : 0;
    const part = (key, pct) => partsOf(s).find((m) => m.key === key)?.cents ?? Math.round((amt * pct) / 100);
    const days = k?.days ?? t.kpi?.days ?? D.pay.kpiDays, pct = s.deal.dispute?.creatorPct ?? 70;
    return {
      first: D.creator.first, handle: D.creator.handle, city: D.creator.city, brand: D.brand.name, brandCity: D.brand.city,
      title: D.deal.title, work: D.deal.work, postBy: D.deal.postBy,
      amount: money(amt), offer: money(s.deal.offerCents), rate: money(s.deal.counterCents ?? Math.max(D.deal.amountCents, minOf(s))), min: money(minOf(s)),
      note: s.deal.changesNote || "", bank: s.creator.bank || D.bank, receipt: s.deal.receipt || "", q: (s.creator.stage.match(/^q(\d)$/) || [])[1],
      low: money(D.range.lowCents), high: money(D.range.highCents), sample: D.range.sample, zero: money(0),
      // the payment plan, its parts and the MVP's money rules (engine v4)
      upfrontPct: up || D.pay.upfrontPct, kpiPct: kp || D.pay.kpiPct, approvalPct: 100 - up - kp,
      upfront: money(part("upfront", up)), due: money(part("approval", 100 - up - kp)), kpiAmount: money(part("kpi", kp)),
      bounty: money(D.bounty.cents), bountyBrand: D.bounty.brand, bountyWork: D.bounty.work, bountyBy: D.bounty.by, bountyLeft: D.bounty.left, bountySpots: D.bounty.spots,
      metric: k?.metric ?? t.kpi?.metric ?? D.pay.kpiMetric, // views, likes or impressions: every goal line names its own
      target: likes(k?.target ?? t.kpi?.target ?? D.pay.kpiTarget), kpiDays: days, kpiEnd: k ? dayOf(k.endDay) : EV.t("app.c.kpi.after", { kpiDays: days }), likes: likes(k?.value), prev: likes(k?.prev),
      collect: money(coll(s)), kill: money(s.deal.killCents ?? 0), killPct: D.deal.killFeePct, settle: money(s.deal.settleCents ?? 0), pct, rest: 100 - pct, reviewDays: D.deal.reviewDays,
    };
  }

  // The event log, cut into deals: every brand GO starts one. The last deal is the live one.
  function segments(s) {
    const out = [];
    let plan = "approval"; // the brief in force when the GO was sent says how that deal pays
    for (const e of s.log) {
      if (e.name === "brief_captured") plan = e.data.plan || "approval";
      if (e.name === "brief_go") out.push({ events: [e], plan });
      else if (out.length) out[out.length - 1].events.push(e);
    }
    return out;
  }
  // shortcut: a past deal's amount is rebuilt from how it was agreed (the offer, or a counter at today's minimum); keep amounts per deal once the engine stores deal history.
  function segAmount(seg, s) {
    const ev = seg.events, kill = ev.find((e) => e.name === "deal_cancelled"), split = ev.find((e) => e.name === "dispute_settled");
    if (kill) return kill.data.kill;
    const yes = ev.find((e) => e.name === "offer_yes" && e.data.by === "creator");
    const agreed = yes?.data.via === "offer" ? D.deal.offerCents : Math.max(D.deal.amountCents, minOf(s));
    return split ? Math.floor((agreed * split.data.creatorPct) / 100) : agreed;
  }
  function segStage(seg, s, live) {
    const ev = seg.events;
    if (live && s.deal.stage !== "none") return s.deal.stage;
    if (live && s.deal.queued) return s.creator.paused ? "paused" : "queued";
    if (live) return "ignored";
    if (has(ev, "dispute_settled")) return "settled";
    if (has(ev, "deal_cancelled")) return "cancelled";
    return has(ev, "received") ? "paid" : has(ev, "refunded") ? "refunded" : has(ev, "offer_ignored") && !has(ev, "offer_no") ? "ignored" : "declined";
  }
  // What the live deal is worth to her: the agreed amount or, once part of it went back (a kill fee, a settlement,
  // a missed goal), only what she keeps. A settled dispute shows the settled amount everywhere (PB1).
  function earnedOf(s) {
    const ms = partsOf(s);
    const kept = ms.filter((m) => m.status !== "refunded").reduce((a, m) => a + m.cents, 0);
    return ms.some((m) => m.status === "refunded") && kept ? kept : amountOf(s); // all of it went back (no post): show the deal's amount
  }
  function dealRows(s) {
    const segs = segments(s);
    return segs.map((seg, i) => {
      const live = i === segs.length - 1;
      const stage = segStage(seg, s, live);
      // shortcut: past receipts are numbered by deal order, which matches the engine's dealNo when each GO follows a closed deal.
      const receipt = live ? s.deal.receipt : `EVR-2026-${String(i + 1).padStart(4, "0")}`;
      return { n: i + 1, live, stage, word: WORD[stage] || null, cents: live ? earnedOf(s) : segAmount(seg, s), receipt, seg, plan: live ? planOf(s) : seg.plan };
    });
  }
  const liveDeal = (s) => dealRows(s).pop() || null;

  // Every payout is one "received" in the log, with its own receipt: EVR-2026-0001, then -2 for the next part of the
  // same deal. The live deal's numbers come from deal.receipts; its parts are the ones released since the last payout.
  function payouts(s) {
    return dealRows(s).flatMap((r) => r.seg.events.filter((e) => e.name === "received").map((e, k, all) => {
      const from = k ? at(all[k - 1]) : -1;
      return {
        ...r, k, cents: e.data.cents ?? r.cents, day: e.day, when: EV.when(e.day, e.time),
        receipt: (r.live && s.deal.receipts?.[k]?.no) || `EVR-2026-${String(r.n).padStart(4, "0")}${k ? `-${k + 1}` : ""}`,
        parts: r.live ? partsOf(s).filter((m) => m.status === "collected" && at(m) > from && at(m) <= at(e)) : [],
      };
    }));
  }
  // Her money, per part: Locked (pending, once the brand has locked), Ready to collect (released), Paid (every payout
  // so far) and Back to the brand (refunded parts, less what a kill fee or a settlement split off for her).
  function buckets(s) {
    const ms = partsOf(s), sum = (test) => ms.filter(test).reduce((a, m) => a + m.cents, 0);
    const pending = s.links.lock.used ? sum((m) => m.status === "pending") : 0;
    const split = sum((m) => m.key === "kill" || m.key === "settled"); // carved out of the refunded parts, so it isn't "back"
    return [
      ["locked", s.deal.refunded ? 0 : pending],
      ["ready", coll(s)],
      ["paid", s.log.filter((e) => e.name === "received").reduce((a, e) => a + (e.data.cents || 0), 0)],
      ["back", sum((m) => m.status === "refunded") - split + (s.deal.refunded ? pending : 0)],
    ];
  }
  // Which released part the Collect item is about: the latest one (an automatic approval says so).
  function readyKey(s) {
    const m = partsOf(s).filter((x) => x.status === "released").pop();
    return m.key === "approval" && m.via === "auto" ? "auto" : m.key;
  }

  // What needs Sara today (DB1, PB5): one list, so every count on every screen is the same number.
  // Money ready to collect comes first, whatever released it: upfront, approval, a likes bonus, a kill fee or a settlement.
  function needs(s) {
    const c = s.creator, st = s.deal.stage, out = [];
    if (coll(s)) out.push(["collect", "paid", `app.c.need.collect.why.${readyKey(s)}`]);
    if (st === "offered") out.push(["offer", "x"]);
    if (st === "brand_agreed") out.push(["confirm", "x"]);
    if (st === "locked") out.push(["post", "deal"]);
    if (st === "changes") out.push(["changes", "deal"]);
    if (st === "none" && s.deal.queued && !c.stopped && (c.paused || c.followups === false)) out.push([c.paused ? "paused" : "waiting", "x"]);
    if (!c.stopped) {
      if (c.stage === "new" && !c.consent) out.push(["start", "x"]);
      if (c.stage === "consent_asked") out.push(["consent", "x"]);
      if (/^q[123]$/.test(c.stage)) out.push(["setup", "x"]);
      if (c.stage === "follow_ask") out.push(["follow", "x"]);
    }
    return out.slice(0, 3).map(([id, act, why]) => ({ id, act, why }));
  }

  // The live deal as people read it (PB4): plain sentences with local dates, from the log.
  const TL = {
    brief_go: () => "brief",
    offer_sent: (d) => (d.below_min ? "autoCounter" : "offer"),
    offer_ignored: () => "ignored", offers_paused: () => "paused", offers_unpaused: () => "unpaused",
    offer_counter: () => "counter",
    offer_yes: (d) => (d.by === "brand" ? "brandYes" : d.via === "offer" ? "yesOffer" : "yesCounter"),
    offer_no: (d) => (d.by === "brand" ? "brandNo" : "no"),
    lock_link_sent: () => "lockLink", locked: () => "locked",
    post_link_received: (d) => (d.via === "web" ? "postWeb" : "post"),
    changes_requested: () => "changes",
    approved: (d) => (d.via === "web" ? "approvedWeb" : d.via === "auto" ? "approvedAuto" : "approved"),
    getpaid_opened: () => "getpaid", account_linked: () => "linked", bank_saved: () => "bank",
    received: () => "received", refunded: () => "refunded",
    stop: (d) => (d.who === "creator" ? "stop" : null), start: (d) => (d.who === "creator" ? "start" : null),
    // engine v4: parts released, the live-post check, the likes goal, and the MVP's kill fee and disputes
    payout_released: (d) => `released.${{ lock: "upfront", approve: "approval", kpi: "kpi", kill: "kill", settled: "settled" }[d.part] || "approval"}`,
    live_check: () => "liveCheck",
    kpi_checked: () => "kpiChecked", kpi_flagged: () => "kpiFlagged", kpi_cleared: () => "kpiCleared", kpi_rejected: () => "kpiRejected", kpi_hit: () => "kpiHit", kpi_missed: () => "kpiMissed",
    deal_cancelled: () => "cancelled", dispute_opened: (d) => (d.by === "creator" ? "disputeMine" : "disputeBrand"), dispute_settled: () => "settled",
  };
  function timeline(s) {
    const row = liveDeal(s);
    if (!row) return [];
    const v = vars(s);
    let paid = 0; // the n-th payout of this deal has the n-th receipt
    return row.seg.events
      .map((e) => [e, TL[e.name] && TL[e.name](e.data || {})])
      .filter(([, id]) => id)
      .map(([e, id]) => {
        const d = e.data || {};
        const own = { cents: money(d.cents ?? 0), likes: likes(d.value ?? d.to), from: likes(d.from), pct: d.creatorPct ?? v.pct, kill: money(d.kill ?? 0) };
        if (e.name === "received") own.receipt = s.deal.receipts?.[paid++]?.no || v.receipt;
        return { when: EV.when(e.day, e.time), text: EV.t(`app.c.tl.${id}`, { ...v, ...own }) };
      });
  }

  // The post link form's check (the trust boundary before post_submitted).
  function postUrlError(url) {
    if (!url) return "app.c.deal.err.empty";
    try {
      const u = new URL(url);
      return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? null : "app.c.deal.err.url";
    } catch {
      return "app.c.deal.err.url";
    }
  }

  const offersIn = (s) => dealRows(s).filter((r) => has(r.seg.events, "offer_sent")).length; // a re-sent offer counts once
  const answeredIn = (s) => dealRows(s).filter((r) => has(r.seg.events, "offer_counter") || has(r.seg.events, "offer_yes", (d) => d.by === "creator") || has(r.seg.events, "offer_no", (d) => d.by === "creator")).length;
  const clip = (text, n = 160) => {
    const line = String(text).split("\n")[0];
    const cut = line.lastIndexOf(" ", n);
    return line.length > n ? `${line.slice(0, cut > 0 ? cut : n)}…` : line;
  };
  const agentPaused = (s) => !!s.log.filter((e) => e.name === "agent_paused").pop()?.data.on;

  function steps(stage) {
    const i = WORDS.indexOf(stage === "disputed" ? "delivered" : WORD[stage]); // a dispute holds a delivered post
    return `<ol class="a-steps" aria-label="${T("app.c.steps")}">${WORDS.map((w, j) => {
      const st = stage === "paid" || j < i ? "done" : j === i ? "now" : "";
      return `<li data-s="${st}"${st === "now" ? ' aria-current="step"' : ""}>${T(`app.c.word.${w}`)}</li>`;
    }).join("")}</ol>`;
  }

  // ---------- one set of listeners per mounted page ----------
  // Display settings only ever take these values (a bad currency would turn every amount into NaN).
  const FILTER = { deals: 1, inbox: 1, work: 1, lib: 1, range: 1, lang: ["en", "ar", "hi"], cur: ["INR", "AED", "USD"], text: ["s", "m", "l"], sum: ["en", "ar", "hi"] };
  // Settings → Text size, three steps. "" leaves the account menu's own "Larger text" switch in charge.
  const ZOOM = { s: "", m: "1.12", l: "1.25" };
  const zoom = (root) => root.style && (root.style.zoom = ZOOM[ui.text] || "");
  const emailError = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "app.c.mgr.err");
  function wire(root, ctx) {
    const toast = (id, v) => ctx.toast?.(EV.t(id, v)); // the shell re-renders with the toast
    const redraw = (sel) => {
      root.innerHTML = EV.screens.get(ctx.route).render(ctx);
      zoom(root);
      if (sel) root.querySelector(sel)?.focus();
    };
    // A story step taken by hand in the app leaves the lab's script, like typing in X.
    const byHand = (event) => {
      ctx.dispatch(event);
      EV.emit("userDM", { who: "creator", via: "app" });
    };
    zoom(root);
    root.addEventListener("click", (e) => {
      const el = e.target.closest("button[data-act]");
      if (!el || el.disabled) return;
      const { act, v } = el.dataset;
      if (act === "x") {
        EV.emit("focus", { who: "creator" });
        return toast("app.c.toast.x");
      }
      if (act === "paid" || act === "kit" || act === "instagram" || act === "offer") return ctx.openLink(act, { from: "app" });
      if (act === "bountyjoin") return byHand({ t: "web", a: "bounty_join" });
      // Bounty preferences: the DM words while a bounty is waiting (Evra answers in the chat), else the notify settings.
      if (act === "bpref") {
        const c = ctx.state.creator;
        if (c.bounty === "sent" || v === "stop") return byHand({ t: "dm", who: "creator", text: BPREF[v], ch: "app" });
        ctx.dispatch({ t: "web", a: "notify_saved", data: { notify: { bounties: true, freq: v }, freq: v, ch: "app" } });
        return toast("app.c.ch.b.saved");
      }
      if (act === "setupEdit") {
        ui.setupEdit = true;
        SETUP.reset();
        return EV.emit("state", EV.state()); // a fresh mount picks up the new wizard state
      }
      if (act === "say") return toast(v);
      if (act === "copy") return copy(el, toast);
      if (act === "intro") {
        const [id, answer] = v.split(":");
        ui.intro[id] = answer;
        return toast(answer === "yes" ? "app.c.conn.yesToast" : "app.c.conn.noToast");
      }
      if (act === "req") {
        const [id, answer] = v.split(":");
        if (answer !== "accept" && answer !== "decline") return;
        ui.req[id] = answer;
        return toast(`app.c.rq.${answer}Toast`);
      }
      if (act === "interest") {
        ui.saved[`i-${v}`] = true;
        return toast("app.c.work.interestToast");
      }
      // The agent's mode is recorded in the story's log, like the pause switch.
      if (act === "mode") {
        ctx.dispatch({ t: "track", name: "agent_mode", data: { mode: v } });
        return toast("app.c.agent.modeToast", { mode: EV.t(`app.c.agent.mode.${v}`) });
      }
      // The channel bridge: the same creator_dispute a DISPUTE reply sends.
      if (act === "dispute") {
        byHand({ t: "web", a: "creator_dispute" });
        return toast("app.c.disp.toast");
      }
      if (FILTER[act]) {
        if (Array.isArray(FILTER[act]) && !FILTER[act].includes(v)) return;
        ui[act] = v;
        if (act === "lang") ui.sum = null; // a new app language also resets the deal summary's own choice
      } else if (act === "more") ui.back.push(ui.set++);
      else if (act === "back") ui.set = ui.back.pop() ?? 0;
      else if (act === "share") ui.share = !ui.share;
      else if (act === "save") ui.saved[v] = !ui.saved[v];
      else if (act === "rate") ui.rated[ctx.state.dealNo] = +v;
      else if (act === "unmanage") ui.manager = null;
      else return;
      redraw(`[data-act="${act}"]${v ? `[data-v="${v}"]` : ""}`);
    });
    root.addEventListener("change", (e) => {
      const el = e.target;
      if (el.dataset.on === "pause") {
        ctx.dispatch({ t: "track", name: "agent_paused", data: { on: el.checked } });
        return toast(el.checked ? "app.c.agent.pausedToast" : "app.c.agent.resumedToast");
      }
      if (el.dataset.on === "igshow") return ctx.dispatch({ t: "web", a: "ig_show", data: { show: el.checked } });
      if (el.dataset.pref) {
        ui.prefs[el.dataset.pref] = el.checked;
        redraw(`[data-pref="${el.dataset.pref}"]`);
      }
    });
    root.addEventListener("input", (e) => {
      const el = e.target;
      if (el.dataset.in === "invite") ui.invite = el.value;
      if (el.dataset.in === "delete") {
        const b = root.querySelector("[data-delete]");
        if (b) b.disabled = el.value.trim() !== "DELETE";
      }
    });
    // Three forms, each checked before anything happens (the trust boundary): the post link, a challenge video, a manager invite.
    root.addEventListener("submit", (e) => {
      const f = e.target, kind = f.dataset.form;
      if (kind === "notify") {
        e.preventDefault();
        const on = (k, ch) => !!f.elements[`${k}-${ch}`]?.checked;
        ui.nt = Object.fromEntries(NT_KINDS.map((k) => [k, { x: on(k, "x"), app: on(k, "app") }]));
        const notify = Object.fromEntries(NT_KINDS.map((k) => [k, ui.nt[k].x || ui.nt[k].app]));
        const xs = NT_KINDS.filter((k) => ui.nt[k].x).length, apps = NT_KINDS.filter((k) => ui.nt[k].app).length;
        // shortcut: the engine keeps one channel per person; the busier column wins until channels are kept per kind.
        const ch = xs === apps ? ctx.state.creator.lastCh || "x" : xs > apps ? "x" : "app";
        const freq = NT_FREQ.includes(f.elements.freq?.value) ? f.elements.freq.value : "normal";
        ctx.dispatch({ t: "web", a: "notify_saved", data: { notify: { ...notify, freq }, freq, ch } }); // freq inside notify too: the engine merges only notify
        return toast("app.c.nt.saved");
      }
      if (kind !== "post" && kind !== "challenge" && kind !== "manager") return;
      e.preventDefault();
      const input = f.elements[kind === "manager" ? "email" : "url"];
      const value = input.value.trim();
      const err = kind === "manager" ? emailError(value) : postUrlError(value);
      if (err) {
        input.setAttribute("aria-invalid", "true");
        f.querySelector("[data-err]").textContent = EV.t(err);
        return input.focus();
      }
      if (kind === "manager") {
        const known = REQ_TYPES.map(([k]) => k);
        ui.manager = { email: value.slice(0, 120), types: [...f.querySelectorAll('input[name="types"]:checked')].map((x) => x.value).filter((k) => known.includes(k)) };
        return toast("app.c.mgr.toast");
      }
      f.querySelector('[type="submit"]').disabled = true; // no double submit
      if (kind === "challenge") {
        ui.entries[f.dataset.v] = { url: value, when: EV.when(ctx.state.day, ctx.state.time) };
        ctx.dispatch({ t: "track", name: "challenge_submitted", data: { challenge: f.dataset.v } });
        return toast("app.c.ch.sentToast");
      }
      // The channel bridge: the same post_submitted the DM produces when Sara pastes her link to @evra.
      byHand({ t: "web", a: "post_submitted", data: { url: value } });
      toast("app.c.deal.sent", { brand: D.brand.name });
    });
  }
  function copy(el, toast) {
    const box = el.closest("[data-copybox]")?.querySelector("[data-copytext]");
    const text = box ? box.value ?? box.textContent : "";
    const fail = () => toast("app.c.copyFail");
    try {
      navigator.clipboard.writeText(text).then(() => toast("app.c.copied"), fail);
    } catch {
      fail();
    }
  }

  // =====================================================================================
  // Home (DB1, G6, F2, PB5)
  // =====================================================================================
  EV.copy.add({
    "app.c.home.h1": "Hello, {first}",
    "app.c.need.collect.btn": "Get paid",
    "app.c.track.h": "Live deal: {brand}",
    "app.c.track.h0": "Live deal",
    "app.c.track.hLast": "Last deal: {brand}",
    "app.c.track.sub": "{title} · {work} · post by {postBy}",
    "app.c.track.none": "No live deal yet. When a brand wants you, its steps show here.",
    "app.c.track.queued": "{brand} sent a brief. It waits until you ask Evra for offers.",
    "app.c.track.paused": "{brand}'s brief is waiting while your offers are paused.",
    "app.c.track.offered": "{brand} offered {offer}. Your rate card says {rate}. Your answer moves it on.",
    "app.c.track.countered": "You asked {brand} for {rate}. They usually answer within a day.",
    "app.c.track.brand_agreed": "{brand} said yes to {amount}. Confirm it with Evra to make the deal.",
    "app.c.track.agreed": "Agreed at {amount}. Waiting for {brand} to lock the payment. Don't post yet.",
    "app.c.track.locked": "{brand} locked your {amount}. Post by {postBy}, then add your post link.",
    "app.c.track.changes": "{brand} asked for one change. Your {amount} stays locked.",
    "app.c.track.posted": "Delivered. {brand} is checking your post. No reply in {reviewDays} days approves it automatically.",
    "app.c.track.approved": "Approved. Your {collect} is ready to collect.",
    "app.c.track.paid": "Paid. {amount} in all, sent to {bank}.",
    "app.c.track.locked.upfront": "{brand} locked your {amount}, and your {upfront} upfront is yours. Post by {postBy}, then add your post link.",
    "app.c.track.locked.kpi": "{brand} locked your {amount}: {due} on approval, {kpiAmount} at the goal. Post by {postBy}, then add your post link.",
    "app.c.track.approvedAuto": "Approved automatically: no reply from {brand} in {reviewDays} days. Your {collect} is ready to collect.",
    "app.c.track.paid.watching": "Paid {due} on approval. The other {kpiAmount} comes if the Reel reaches {target} {metric} by {kpiEnd}.",
    "app.c.track.paid.review": "Paid {due} on approval. A sudden jump in {metric} is with a person at EVRA before anything more is released.",
    "app.c.track.paid.missed": "Paid {due} on approval. The goal closed at {likes}, so the other {kpiAmount} went back to the brand.",
    "app.c.track.kpiReady": "Your Reel reached {target} {metric}. Your {kpiAmount} goal bonus is ready to collect.",
    "app.c.track.disputed": "On hold: a dispute is open. Your {amount} stays locked while a person at EVRA decides, within 2 working days.",
    "app.c.track.cancelled": "{brand} cancelled before your post. You keep the {killPct}% kill fee: {kill}.",
    "app.c.track.settled": "The dispute is settled: you receive {settle}, {pct}% of what was locked.",
    "app.c.track.declined": "Nothing was agreed on the last offer.",
    "app.c.track.refunded": "The post deadline passed, so {brand} got the locked {amount} back. Nothing is owed.",
    "app.c.track.ignored": "The last offer went unanswered, so nothing was agreed.",
    "app.c.track.quiet": "Unfinished steps never send you extra DMs.",
    "app.c.track.open": "Open the deal",
    "app.c.money.h": "Your money",
    "app.c.money.b.locked": "Locked", "app.c.money.b.ready": "Ready to collect", "app.c.money.b.paid": "Paid", "app.c.money.b.back": "Back to the brand",
    "app.c.money.lockedLine": "Held for you. Each part is released by its own trigger: the lock, the approval or the goal.",
    "app.c.money.lockedHold": "On hold while the dispute is open.",
    "app.c.money.readyLine": "Released to you. Collect it on your get-paid page, with your X login.",
    "app.c.money.paidLine": "Collected and sent to {bank}.",
    "app.c.money.back.deadline": "No post by {postBy}, so the locked money went back. Nothing is owed.",
    "app.c.money.back.kill": "{brand} cancelled before your post. You keep the kill fee, and the rest went back.",
    "app.c.money.back.settled": "The other {rest}% of the settlement went back.",
    "app.c.money.back.kpi": "The goal was missed, so that part went back. What you were paid stays yours.",
    "app.c.money.open": "Open Money",
    "app.c.money.empty": "Nothing yet. Money shows here as Locked, then Ready to collect, then Paid.",
    // The likes goal (a part released when the post reaches its likes, checked by EVRA's worker every 6 hours).
    "app.c.kpi.h": "Goal",
    "app.c.kpi.st.watching": "Watching", "app.c.kpi.st.review": "Held for a person", "app.c.kpi.st.hit": "Goal met", "app.c.kpi.st.missed": "Missed", "app.c.kpi.st.frozen": "On hold: dispute", "app.c.kpi.st.closed": "Closed",
    "app.c.kpi.count": "{likes} of {target} {metric}",
    "app.c.kpi.meter": "{likes} of {target} {metric} on your Reel",
    "app.c.kpi.last": "Last check", "app.c.kpi.next": "Next check", "app.c.kpi.nextV": "In about 6 hours", "app.c.kpi.ends": "Deadline", "app.c.kpi.none": "No check yet", "app.c.kpi.part": "This part",
    "app.c.kpi.who": "Checked by EVRA's worker, released by the oracle when the goal is met.",
    "app.c.kpi.line.watching": "{kpiAmount} is released to you if the Reel reaches {target} {metric} by {kpiEnd}.",
    "app.c.kpi.line.review": "The last check read {likes}, a jump from {prev}. A person at EVRA checks it before anything is released. Nothing for you to do.",
    "app.c.kpi.line.hit": "Goal met at {likes} {metric}. Your {kpiAmount} was released.",
    "app.c.kpi.line.missed": "The goal closed at {likes} {metric}, short of {target}, so the {kpiAmount} went back. What you were paid on approval stays yours.",
    "app.c.kpi.line.frozen": "A dispute is open, so the goal is on hold too. Nothing is released until a person at EVRA decides.",
    "app.c.kpi.line.closed": "The deal ended early, so the goal closed at {likes} {metric}. Its part was settled with the rest of the money.",
    "app.c.kpi.soon": "{kpiAmount} if the Reel reaches {target} {metric} within {kpiDays} days. The goal starts counting when you post.",
    "app.c.match.h": "Matches this week",
    "app.c.match.sub": "Set {n} of {total}. Each one says why Evra picked it.",
    "app.c.match.more": "Show 3 different brands",
    "app.c.match.back": "Back to the last set",
    "app.c.match.end": "That's all {n} matches this week. New ones come when brands post briefs.",
    "app.c.recap.h": "Your {month}",
    "app.c.recap.brands": "Brands", "app.c.recap.brandsV": "{brand}, from {brandCity}",
    "app.c.recap.markets": "Markets", "app.c.recap.marketsV": "A brand in the UAE, an audience in India",
    "app.c.recap.rate": "Your rate", "app.c.recap.rateV": "{best} for {work}, {pct}% above your {min} minimum",
    "app.c.recap.received": "Received", "app.c.recap.receivedV": "{paid}, paid on approval",
    "app.c.recap.share": "Make a share image",
    "app.c.recap.hide": "Hide the share image",
    "app.c.recap.image": "@{handle} · {month}",
    "app.c.recap.imageLine": "Brand deals paid on approval, {pct}% above my minimum",
    "app.c.recap.imageSub": "{brand}, {brandCity}",
    "app.c.recap.imageNote": "Preview only. No amounts on the image, and you decide whether to post it.",
    "app.c.recap.never": "Optional. Sharing earns you nothing: EVRA never rewards posts, per X's rules.",
  });
  // Three genuinely different brands per set, each with a one-line reason (G6.5). Made up.
  const MATCH_SETS = [
    [["Lumi Skin Lab", "Skincare · Singapore", "Skincare is one of your niches, and it launches in India this winter."], ["Nimbus", "Consumer app · Bengaluru", "Its skin diary needs creators who explain routines simply."], ["Spice Route Foods", "Packaged food · Mumbai", "Diwali gift boxes for Mumbai, where most of your audience lives."]],
    [["Sahara Studio", "Fashion · Abu Dhabi", "Its winter edit pairs outfits with beauty looks for India."], ["Brew Bros Coffee", "Café · Dubai", "Opening its first Mumbai café and wants morning-routine Reels."], ["Mane Studio", "Haircare · London", "A range made for Indian hair, for followers like yours."]],
    [["Velvet Oud", "Fragrance · Riyadh", "A light day scent launching in India for buyers like your audience."], ["Zari Jewels", "Jewellery · Jaipur", "Wedding-season pieces that suit your get-ready Reels."], ["Haneul Beauty", "K-beauty · Seoul", "Entering India and looking for a Mumbai skincare voice."]],
  ];

  // The live deal's one-line status, in the payment plan's own words where the plan changes the story.
  function trackId(s, st) {
    const plan = planOf(s), k = s.deal.kpi;
    if (st === "locked" && plan !== "approval") return `locked.${plan}`;
    if (st === "approved" && s.deal.approvedVia === "auto") return "approvedAuto";
    if (st === "paid" && k) return k.status === "hit" ? (coll(s) ? "kpiReady" : "paid") : `paid.${k.status}`;
    return st;
  }
  // The likes goal: the worker's last reading against the target, when it checks next, and the deadline.
  const KTONE = { watching: "violet", review: "warn", hit: "ok", missed: "", frozen: "bad", closed: "" }; // frozen: a dispute holds it; closed: the deal ended early
  function matchesCard(s) {
    if (!s.creator.setup.done) return "";
    const set = MATCH_SETS[ui.set] || MATCH_SETS[0], last = ui.set >= MATCH_SETS.length - 1;
    return card("c-match", T("app.c.match.h"), ["G6.5"], `${p(T("app.c.match.sub", { n: ui.set + 1, total: MATCH_SETS.length }))}
      <ul class="a-list">${set.map(([name, what, why]) => `<li style="display:grid;gap:2px;justify-content:stretch"><strong>${esc(name)}</strong><span class="a-tiny a-muted">${esc(what)}</span>${p(T("app.c.why", { why }), "a-small")}</li>`).join("")}</ul>
      <div class="a-row">${btn(T("app.c.match.more"), `data-act="more"${last ? " disabled" : ""}`)}${btn(T("app.c.match.back"), `data-act="back"${ui.back.length ? "" : " disabled"}`)}</div>
      ${last ? p(T("app.c.match.end", { n: MATCH_SETS.length * 3 }), "a-tiny a-muted") : ""}`);
  }
  function recapCard(s) {
    const pays = payouts(s);
    if (!pays.length) return "";
    const min = minOf(s), best = Math.max(...pays.map((x) => x.cents));
    const month = EV.t(29 + pays[pays.length - 1].day <= 31 ? "app.c.month.oct" : "app.c.month.nov");
    const v = { ...vars(s), month, best: money(best), pct: Math.round(((best - min) / min) * 100), paid: money(pays.reduce((a, x) => a + x.cents, 0)) };
    return card("c-recap", T("app.c.recap.h", v), ["G6.6"], `${kv([["brands", "brandsV"], ["markets", "marketsV"], ["rate", "rateV"], ["received", "receivedV"]].map(([k, val]) => [T(`app.c.recap.${k}`), T(`app.c.recap.${val}`, v)]))}
      <div>${btn(T(ui.share ? "app.c.recap.hide" : "app.c.recap.share"), `data-act="share" aria-expanded="${ui.share}" aria-controls="c-share"`)}</div>
      <div id="c-share" class="a-stack"${ui.share ? "" : " hidden"}>
        <div role="img" aria-label="${T("app.c.recap.image", v)}. ${T("app.c.recap.imageLine", v)}. ${T("app.c.recap.imageSub", v)}." style="background:var(--ink);color:#fff;border-radius:12px;padding:16px;display:grid;gap:6px;line-height:1.5">
          <span class="a-small">${T("app.c.recap.image", v)}</span><strong style="font:400 22px/1.2 var(--f-display)">${T("app.c.recap.imageLine", v)}</strong><span class="a-small">${T("app.c.recap.imageSub", v)}</span><span class="a-tiny" style="letter-spacing:.08em;font-weight:800">EVRA</span>
        </div>
        ${p(T("app.c.recap.imageNote"), "a-tiny a-muted")}
      </div>
      ${p(T("app.c.recap.never"), "a-tiny a-muted")}`);
  }

  // ---------- Home v5: one next step, then pictures (the plan bar, the goal ring, a bounty, three tiles) ----------
  EV.copy.add({
    "app.c.nx.label": "Next step",
    "app.c.nx.collect.t": "Collect {collect}", "app.c.nx.collect.s": "Released to you. It opens with your X sign-in, and creators never pay EVRA.", "app.c.nx.collect.b": "Get paid",
    "app.c.nx.setup.big": "1 min", "app.c.nx.setup.t": "Finish setup", "app.c.nx.setup.s": "A few taps, right here in the app. Then Evra checks every offer for you.", "app.c.nx.setup.b": "Finish setup",
    "app.c.nx.stopped.big": "Off", "app.c.nx.stopped.t": "Evra is stopped", "app.c.nx.stopped.s": "You sent STOP. Your deals and money are still here. Send START to Evra to come back.", "app.c.nx.stopped.b": "Open Evra",
    "app.c.nx.offered.t": "Answer {brand}'s offer", "app.c.nx.offered.s": "{work}, post by {postBy}. Your rate card says {rate}.", "app.c.nx.offered.b": "See the offer",
    "app.c.nx.brand_agreed.t": "Confirm {amount} with {brand}", "app.c.nx.brand_agreed.s": "{brand} said yes to your rate. A quick yes makes it a deal.", "app.c.nx.brand_agreed.b": "Confirm with Evra",
    "app.c.nx.countered.t": "Waiting for {brand}", "app.c.nx.countered.s": "Evra asked for {rate}. Brands usually answer within a day.", "app.c.nx.countered.b": "Open the deal",
    "app.c.nx.agreed.t": "Waiting for {brand} to lock it", "app.c.nx.agreed.s": "Don't post yet. Evra tells you the moment your money is locked.", "app.c.nx.agreed.b": "Open the deal",
    "app.c.nx.locked.t": "Post by {postBy}", "app.c.nx.locked.s": "Your {amount} is locked for you. Post, then add your link.", "app.c.nx.locked.b": "Add your post link",
    "app.c.nx.changes.big": "1 change", "app.c.nx.changes.t": "Make {brand}'s change", "app.c.nx.changes.s": "They asked: “{note}”. Your {amount} stays locked.", "app.c.nx.changes.b": "Add your new link",
    "app.c.nx.posted.t": "{brand} is checking your post", "app.c.nx.posted.s": "No reply by {autoDay} approves it automatically.", "app.c.nx.posted.b": "Open the deal",
    "app.c.nx.disputed.big": "On hold", "app.c.nx.disputed.t": "A person at EVRA is deciding", "app.c.nx.disputed.s": "Within 2 working days. Your {amount} stays locked until then.", "app.c.nx.disputed.b": "Open the deal",
    "app.c.nx.waiting.big": "1 offer", "app.c.nx.waiting.t": "An offer is waiting for you", "app.c.nx.waiting.s": "{brand}'s brief waits until you ask Evra for it.", "app.c.nx.waiting.b": "Ask Evra",
    "app.c.nx.caught.t": "All caught up", "app.c.nx.caught.s": "When a brand wants you, Evra tells you {where}.", "app.c.nx.caught.b": "Message Evra",
    "app.c.nx.where.x": "here and in your X DMs", "app.c.nx.where.app": "here, in the app",
    "app.c.home.deal": "{brand} · {amount}",
    "app.c.home.goalSub": "of {target} {metric}",
    "app.c.home.goalWho": "EVRA's worker reads the post every 6 hours, from the platform. A sudden jump waits for a person before it counts.",
    "app.c.home.howMoney": "How your money moves",
    "app.c.home.bounty": "Bounty: {bountyBrand}",
    "app.c.home.bountyPer": "per approved {bountyWork}",
    "app.c.home.bountyLeft": "{bountyLeft} of {bountySpots} spots left · until {bountyBy}",
    "app.c.home.bountyIn": "I'm in", "app.c.home.bountyJoined": "You're in",
    "app.c.home.bountyJoinedLine": "Post your {bountyWork} by {bountyBy}, then send Evra the link. You're paid {bounty} when {bountyBrand} approves it.",
    "app.c.home.did": "What Evra did for you",
    "app.c.home.did.offers": "Offers checked", "app.c.home.did.counters": "Counters sent", "app.c.home.did.above": "Above your minimum",
  });
  // The one thing to do next: money first, then setup, then whatever the deal's stage asks of her.
  function nextStep(s) {
    const c = s.creator, st = s.deal.stage, v = vars(s), go = (r) => `data-route="${r}"`;
    const autoDay = dayOf((s.deal.postedDay ?? s.day) + D.deal.reviewDays);
    let id, big, attrs;
    if (coll(s)) [id, big, attrs] = ["collect", v.collect, 'data-act="paid"'];
    else if (c.stopped) [id, attrs] = ["stopped", go("creator/evra")];
    else if (!c.consent || !c.setup.done) [id, attrs] = ["setup", go("creator/setup")];
    else if (st === "offered") [id, big, attrs] = ["offered", v.offer, 'data-act="offer"'];
    else if (st === "brand_agreed") [id, big, attrs] = ["brand_agreed", v.amount, go("creator/evra")];
    else if (st === "countered") [id, big, attrs] = ["countered", v.rate, go("creator/deal")];
    else if (st === "agreed") [id, big, attrs] = ["agreed", v.amount, go("creator/deal")];
    else if (st === "locked") [id, big, attrs] = ["locked", D.deal.postBy.split(",")[0], go("creator/deal")];
    else if (st === "changes") [id, attrs] = ["changes", go("creator/deal")];
    else if (st === "posted") [id, big, attrs] = ["posted", autoDay, go("creator/deal")];
    else if (st === "disputed") [id, attrs] = ["disputed", go("creator/deal")];
    else if (st === "none" && s.deal.queued && (c.paused || c.followups === false)) [id, attrs] = ["waiting", go("creator/evra")];
    else [id, big, attrs] = ["caught", "✓", go("creator/evra")];
    return { id, big: big ?? EV.t(`app.c.nx.${id}.big`), attrs, v: { ...v, autoDay, where: EV.t(`app.c.nx.where.${c.lastCh === "app" ? "app" : "x"}`) } };
  }
  function nextCard(s) {
    const n = nextStep(s);
    return `<section class="k-next-card" aria-labelledby="c-next-t" data-next="${n.id}"><span class="a-tiny" style="opacity:.7;letter-spacing:.08em;text-transform:uppercase;font-weight:800">${T("app.c.nx.label")}</span>
      <span class="k-big">${esc(n.big)}</span><strong id="c-next-t" style="font-size:18px">${T(`app.c.nx.${n.id}.t`, n.v)}</strong>
      <p class="a-small" style="margin:0;opacity:.85">${T(`app.c.nx.${n.id}.s`, n.v)}</p><div>${btn(T(`app.c.nx.${n.id}.b`, n.v), n.attrs, "")}</div></section>`;
  }
  // The live deal as one bar: its parts (or the plan from its terms before agreement), one line, one button.
  function planCard(s) {
    const row = liveDeal(s), ms = partsOf(s);
    if (!row || (s.deal.stage === "none" && !ms.length)) return "";
    const v = vars(s), locked = s.links.lock?.used;
    const parts = ms.length ? ms.map((m) => ({ key: m.key, cents: m.cents, status: m.status === "pending" && !locked ? undefined : m.status })) : EV.kit.partsFromTerms(s.deal.terms, amountOf(s));
    const how = [EV.t("app.c.money.lockedLine"), EV.t("app.c.money.readyLine"), EV.t("app.c.cash.feeV", v)].map(esc).join(" ");
    return card("c-plan", `${T("app.c.home.deal", { ...v, amount: money(row.cents) })} ${statusOf(row, v)}`, ["G6.4", "G6.3", "U2"], `${EV.kit.planBar(parts, { cur: ui.cur })}
      <p style="margin:0" aria-live="polite">${T(`app.c.track.${trackId(s, row.stage)}`, v)}</p>${EV.kit.info(EV.t("app.c.home.howMoney"), how)}<div>${btn(T("app.c.track.open"), 'data-route="creator/deal"')}</div>`);
  }
  // The goal as a ring and the worker's checks as a line, in the goal's own metric (views, likes or impressions).
  function goalCard(s) {
    const k = s.deal.kpi, v = vars(s);
    if (!k) return planOf(s) === "kpi" && ["locked", "changes"].includes(s.deal.stage) ? card("c-kpi", T("app.c.kpi.h"), ["C10"], p(T("app.c.kpi.soon", v), "")) : "";
    const shown = k.status === "review" ? k.prev : k.value; // a held jump doesn't count until a person clears it
    return card("c-kpi", `${T("app.c.kpi.h")} ${badge(T(`app.c.kpi.st.${k.status}`), KTONE[k.status])}`, ["C10", "C9", "K10"], `<div class="a-row" style="flex-wrap:nowrap;gap:14px">${EV.kit.ring(shown, k.target, { label: compact(shown), sub: EV.t("app.c.home.goalSub", v), size: 112 })}<div style="flex:1;min-width:0">${EV.kit.spark(k.checks, k.target)}</div></div>
      <p style="margin:0" aria-live="polite">${T(`app.c.kpi.line.${k.status}`, v)}</p>${EV.kit.info("", esc(EV.t("app.c.home.goalWho")))}`);
  }
  // The open bounty (D.bounty): on Home only once Evra sent it; on Bounties and challenges always (full).
  function bountyCard(s, full = false) {
    const b = s.creator.bounty, v = vars(s);
    if (!full && b !== "sent" && b !== "joined") return "";
    const action = b === "joined" ? `${badge(T("app.c.home.bountyJoined"), "ok")}${p(T("app.c.home.bountyJoinedLine", v), "a-small")}`
      : b === "sent" ? `<div>${btn(T("app.c.home.bountyIn"), 'data-act="bountyjoin"', "")}</div>` : p(T(s.creator.notify.bounties ? "app.c.ch.b.none" : "app.c.ch.b.off"), "a-small");
    return card("c-bounty", T("app.c.home.bounty", v), ["C6"], `<div class="a-spread"><span><strong style="font-size:26px;font-variant-numeric:tabular-nums">${esc(v.bounty)}</strong> <span class="a-small a-muted">${T("app.c.home.bountyPer", v)}</span></span>${badge(T("app.c.home.bountyLeft", v), D.bounty.left ? "ok" : "")}</div>
      <div class="a-row">${D.bounty.rules.map((r) => badge(esc(r))).join("")}</div><div class="a-stack" style="gap:6px;justify-items:start" aria-live="polite">${action}</div>`);
  }
  // What Evra did, as three tiles counted from the log. Day one shows nothing rather than zeros (G6.1).
  function didTiles(s) {
    const L = s.log, min = minOf(s);
    if (!offersIn(s)) return "";
    const above = dealRows(s).filter((r) => has(r.seg.events, "offer_yes", (d) => d.by === "creator")).reduce((a, r) => a + Math.max(0, r.cents - min), 0);
    const items = [["offers", String(offersIn(s))], ["counters", String(count(L, "offer_counter") + count(L, "offer_sent", (d) => d.below_min))], ["above", money(above)]];
    return card("c-did", T("app.c.home.did"), ["G6.1"], `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${items.map(([id, n]) => `<div class="k-tile"><b style="font-size:20px">${esc(n)}</b><span>${T(`app.c.home.did.${id}`)}</span></div>`).join("")}</div>`);
  }

  screen("creator/home", {
    title: "Home", short: "Home", tab: 1, icon: I.home,
    render(ctx) {
      const s = ctx.state;
      return `${top(T("app.c.home.h1", vars(s)), "", ["DB1", "F2", "PB5", "K8"])}
        ${nextCard(s)}
        <div class="a-grid">${planCard(s)}${goalCard(s)}</div>
        ${bountyCard(s)}
        ${didTiles(s)}
        ${s.deal.stage === "none" ? matchesCard(s) : ""}
        ${recapCard(s)}`;
    },
  }, {
    title: "Creator Home",
    body: `<p>What Sara sees when she opens EVRA, built from pictures instead of paragraphs (aim: at most about two phone screens). Everything is read from the live story state, so it moves with the chats, the presets and "Run end to end".</p>
      <p><strong>Next step</strong> on top: one big number and one button. Money comes first ("Collect ₹21,000" opens the get-paid link), then setup ("Finish setup" opens the in-app setup: app users never get sent to X), then the deal's stage: answer the offer (the offer card), confirm with Evra, post by the date, make a change, wait for the review (with the plain auto-approval date), or "All caught up".</p>
      <p><strong>The deal</strong> as one plan bar (<code>EV.kit.planBar</code>) from <code>deal.milestones</code>, or from the terms before agreement, with one status line and an "i" for how the money moves. <strong>The goal</strong> as a ring plus the worker's checks (<code>EV.kit.ring</code>, <code>EV.kit.spark</code>) in the goal's own metric: views, likes or impressions. A held jump never counts until a person clears it.</p>
      <p>A <strong>bounty</strong> card once Evra sent one (I'm in sends <code>bounty_join</code>), <strong>What Evra did for you</strong> as three tiles counted from the log (left out on day one rather than zeros), matches while there's no deal, and the monthly recap after a payout.</p>`,
    plan: ["DB1", "F2", "PB5", "G6.1", "G6.3", "G6.4", "G6.5", "G6.6", "C10", "C6"],
    rules: ["One next step, one big number, one button", "Money ready to collect always comes first", "App users finish setup in the app, never in X", "Pictures over paragraphs; explanations behind an i", "No ₹0 tiles on day one", "A held reading never counts until a person clears it", "Sharing the recap is optional and earns nothing"],
  });

  // =====================================================================================
  // Deals (F3) and the deal room (F4, PB4, B1)
  // =====================================================================================
  EV.copy.add({
    "app.c.deals.h1": "Deals",
    "app.c.deals.lead": "Every deal, where it stands and who moves next.",
    "app.c.deals.filter": "Show deals by step",
    "app.c.deals.all": "All",
    "app.c.deals.sub": "{work} · deal {n} with {brand}",
    "app.c.deals.open": "Open",
    "app.c.deals.empty": "No deals yet. When a brand wants you, the deal shows here with every step.",
    "app.c.deals.emptyWord": "Nothing at {word} right now.",
    "app.c.deals.emptyHold": "Nothing is on hold. On hold is only for a dispute, and it always says why.",
    "app.c.deals.next.queued": "You: ask Evra for offers",
    "app.c.deals.next.paused": "You: message Evra to switch offers on",
    "app.c.deals.next.offered": "You: answer Evra",
    "app.c.deals.next.countered": "{brand}: answer your counter",
    "app.c.deals.next.brand_agreed": "You: confirm with Evra",
    "app.c.deals.next.agreed": "{brand}: lock the payment",
    "app.c.deals.next.locked": "You: post by {postBy}, then add your link",
    "app.c.deals.next.changes": "You: make the change, then add your new link",
    "app.c.deals.next.posted": "{brand}: approve your post",
    "app.c.deals.next.approved": "You: collect your {amount}",
    "app.c.deals.next.paid": "Receipt {receipt}",
    "app.c.deals.closed.declined": "Not agreed",
    "app.c.deals.closed.refunded": "Money back to {brand}",
    "app.c.deals.closed.ignored": "No answer",
    "app.c.deals.closed.cancelled": "Kill fee",
    "app.c.deals.closed.settled": "Settled at {pct}%",
    "app.c.deals.hold": "On hold: dispute",
    "app.c.deals.next.disputed": "EVRA: a person decides within 2 working days",
    "app.c.deals.next.collect": "You: collect {collect}",
    "app.c.deals.next.kpi": "Goal: {likes} of {target} {metric} by {kpiEnd}",
    "app.c.deals.next.kpiReview": "Goal: a sudden jump is with a person at EVRA",
    "app.c.deals.next.cancelled": "Kill fee {kill}, receipt {receipt}",
    "app.c.deals.next.settled": "Settled: {settle}, receipt {receipt}",
    // The deal room, following the MVP's (madeline/app/(app)/deals/[id]): term sheet, counter diff, checks, dispute, rating.
    "app.c.deal.of": "{share} of {amount}",
    "app.c.deal.ofKill": "Kill fee: {killPct}% of {amount}",
    "app.c.deal.ofSettled": "Settled at {pct}% of {amount}",
    "app.c.deal.ofMissed": "Without the goal bonus: the goal was missed",
    "app.c.terms.h": "Term sheet",
    "app.c.terms.window": "Posting window", "app.c.terms.windowV": "{start} to {postBy}", "app.c.terms.windowNot": "Opens when {brand} locks the money. Post by {postBy}.",
    "app.c.terms.rights": "Usage rights", "app.c.terms.rightsV": "Organic repost on {brand}'s own channels: Instagram, worldwide, 3 months. No paid ads.",
    "app.c.terms.excl": "Exclusivity", "app.c.terms.exclV": "None (0 days)",
    "app.c.terms.rev": "Revisions", "app.c.terms.revV": "1 round of changes",
    "app.c.terms.kill": "Kill fee", "app.c.terms.killV": "{killPct}% of what's still locked, if {brand} cancels before your post",
    "app.c.terms.review": "Review window", "app.c.terms.reviewV": "{reviewDays} days. No reply approves your post automatically.",
    "app.c.terms.disc": "Disclosure", "app.c.terms.discV": "#ad in the first line and the paid-partnership label",
    "app.c.terms.pay": "Payments",
    "app.c.terms.plan": "How {brand} pays",
    "app.c.terms.diff": "What the counter changed",
    "app.c.terms.diffTotal": "Total: {from} to {to}",
    "app.c.terms.fp": "Terms fingerprint {fp}",
    "app.c.terms.fpBoth": "Both sides approved these exact terms on {when}. Any change makes a new fingerprint, and both sides approve again.",
    "app.c.terms.fpNot": "Not agreed yet. When both sides say yes, they approve these exact terms.",
    "app.c.sum.h": "In plain words",
    "app.c.sum.lang": "Language of the summary",
    "app.c.sum.note": "Written by Evra from the term sheet above. The term sheet is what counts.",
    "app.c.lang.en": "English", "app.c.lang.ar": "العربية", "app.c.lang.hi": "हिन्दी",
    "app.c.live.h": "Live-post check",
    "app.c.live.live": "Live", "app.c.live.label": "Paid-partnership label", "app.c.live.on": "On", "app.c.live.off": "Off", "app.c.live.when": "Checked",
    "app.c.live.note": "EVRA's worker opened the post itself. The final payment needs a live post with the label, not just the brand's word.",
    "app.c.log.h": "Goal check log",
    "app.c.log.cap": "Every reading by EVRA's worker, every 6 hours, from the platform",
    "app.c.log.n": "Check", "app.c.log.when": "When", "app.c.log.likes": "Reading", "app.c.log.change": "Change", "app.c.log.held": "Held for a person",
    "app.c.log.empty": "No reading yet. The first check comes within 6 hours of the post.",
    "app.c.under": "Under the hood (not shown to users)",
    "app.c.under.att": "The oracle's signed reading",
    "app.c.under.value": "Value", "app.c.under.target": "Target", "app.c.under.observed": "Observed", "app.c.under.signer": "Signer", "app.c.under.sig": "Signature", "app.c.under.post": "Post",
    "app.c.under.how": "The oracle signs exactly what the worker saw. The locked payment checks this signature before it releases the goal part (release_attested).",
    "app.c.disp.h": "Dispute",
    "app.c.disp.ask": "Something wrong? Open a dispute",
    "app.c.disp.body": "A dispute freezes the money. A person at EVRA reads the brief, your post and both chats, and decides within 2 working days. While it's open, {brand} can't approve it.",
    "app.c.disp.btn": "Open a dispute",
    "app.c.disp.toast": "Dispute opened. Your money stays locked.",
    "app.c.disp.by": "Opened by", "app.c.disp.by.creator": "You", "app.c.disp.by.brand": "{brand}", "app.c.disp.since": "Opened", "app.c.disp.status": "Status",
    "app.c.disp.st.open": "Open: a person at EVRA decides within 2 working days",
    "app.c.disp.st.settled": "Settled at {pct}%",
    "app.c.disp.get": "You receive",
    "app.c.rate.h": "Rate {brand}",
    "app.c.rate.lead": "How was working with them? Your score joins their record once they have 5 rated deals.",
    "app.c.rate.n": "{n} of 5",
    "app.c.rate.done": "You gave them {n} of 5. Thank you.",
    "app.c.rate.wait": "You can rate them once every part of this deal is paid or closed.",
    "app.c.deal.h0": "Deal room",
    "app.c.deal.h1": "{title}",
    "app.c.deal.sub": "{brand} · {brandCity} · {work}",
    "app.c.deal.back": "All deals",
    "app.c.deal.none": "No deal yet. When a brand wants you, its deal room opens here: the terms, every step and your post link.",
    "app.c.deal.now": "Where it stands",
    "app.c.deal.answer": "Answer Evra",
    "app.c.deal.ask": "Ask Evra",
    "app.c.deal.collect": "Collect {collect}",
    "app.c.deal.paidLine": "Receipt {receipt}. Sent to {bank}.",
    "app.c.deal.form.label": "Your post link",
    "app.c.deal.form.labelNew": "Your new post link",
    "app.c.deal.form.hint": "It goes to {brand} to approve, the same as sending the link to Evra. Filled in with a made-up post for the demo.",
    "app.c.deal.form.btn": "Send to {brand}",
    "app.c.deal.err.empty": "Paste the link to your post.",
    "app.c.deal.err.url": "That isn't a link. It should start with https://",
    "app.c.deal.sent": "Sent to {brand} to approve.",
    "app.c.deal.change": "{brand} asked for a change",
    "app.c.deal.changeRule": "One round of changes. Your {amount} stays locked until they approve.",
    "app.c.deal.terms": "Terms",
    "app.c.terms.brand": "Brand", "app.c.terms.work": "Work", "app.c.terms.postBy": "Post by", "app.c.terms.usage": "Usage", "app.c.terms.label": "Label",
    "app.c.terms.receive": "You receive", "app.c.terms.receiveV": "{amount} in all, in the parts above",
    "app.c.terms.fee": "Your EVRA fee", "app.c.terms.feeV": "{zero}. Creators never pay EVRA.",
    "app.c.terms.ifNot": "If you don't post", "app.c.terms.ifNotV": "The locked money goes back to {brand} after {postBy}. Nothing is owed.",
    "app.c.deal.tl": "What happened",
    "app.c.deal.tlEmpty": "Nothing yet.",
    "app.c.deal.tlNext": "Up next · {next}",
    "app.c.tl.brief": "{brand} sent EVRA a brief: {work}, post by {postBy}.",
    "app.c.tl.offer": "@evra sent you {brand}'s offer: {offer} for {work}.",
    "app.c.tl.autoCounter": "{brand} offered {offer}, below your {min} minimum, so @evra asked for {rate}.",
    "app.c.tl.ignored": "No answer in 2 days.",
    "app.c.tl.paused": "Offers paused after two went unanswered.",
    "app.c.tl.unpaused": "You wrote to @evra, so offers are on again.",
    "app.c.tl.counter": "You countered at {rate}.",
    "app.c.tl.brandYes": "{brand} said yes to {rate}.",
    "app.c.tl.yesOffer": "You said yes to {offer}. The deal is made.",
    "app.c.tl.yesCounter": "You confirmed {rate}. The deal is made.",
    "app.c.tl.no": "You passed. Nothing was agreed.",
    "app.c.tl.brandNo": "{brand} said no. Nothing was agreed.",
    "app.c.tl.lockLink": "{brand} got the link to lock the payment.",
    "app.c.tl.locked": "{brand} locked your {amount}. It's held for you until they approve.",
    "app.c.tl.post": "You sent your post link in X.",
    "app.c.tl.postWeb": "You added your post link in the app.",
    "app.c.tl.changes": "{brand} asked for one change: “{note}”.",
    "app.c.tl.approved": "{brand} approved your post.",
    "app.c.tl.approvedWeb": "{brand} approved your post from its dashboard.",
    "app.c.tl.getpaid": "You opened your get-paid link.",
    "app.c.tl.linked": "You linked your X account to your payouts.",
    "app.c.tl.bank": "You saved your bank: {bank}.",
    "app.c.tl.received": "You received {cents}. Receipt {receipt}.",
    "app.c.tl.released.upfront": "{cents} released to you: your {upfrontPct}% upfront.",
    "app.c.tl.released.approval": "{cents} released to you on approval.",
    "app.c.tl.released.kpi": "{cents} released to you: the goal bonus.",
    "app.c.tl.released.kill": "{cents} released to you: the {killPct}% kill fee.",
    "app.c.tl.released.settled": "{cents} released to you: your {pct}% share.",
    "app.c.tl.liveCheck": "EVRA's worker checked your post: live, with the paid-partnership label.",
    "app.c.tl.approvedAuto": "No reply in {reviewDays} days, so your post was approved automatically.",
    "app.c.tl.kpiChecked": "EVRA's worker read {likes} {metric} on your Reel.",
    "app.c.tl.kpiFlagged": "A jump from {from} to {likes} {metric} was held for a person at EVRA.",
    "app.c.tl.kpiCleared": "A person at EVRA cleared the reading.",
    "app.c.tl.kpiRejected": "A person at EVRA set the jump aside. The goal goes on at {likes} {metric}.",
    "app.c.tl.kpiHit": "Goal met at {likes} {metric}. EVRA's oracle signed the reading.",
    "app.c.tl.kpiMissed": "The goal closed at {likes}, short of {target}, so that part went back.",
    "app.c.tl.cancelled": "{brand} cancelled before your post. You keep the kill fee: {kill}.",
    "app.c.tl.disputeMine": "You opened a dispute. The money stays locked until a person at EVRA decides.",
    "app.c.tl.disputeBrand": "{brand} opened a dispute. The money stays locked until a person at EVRA decides.",
    "app.c.tl.settled": "A person at EVRA settled the dispute: {pct}% to you.",
    "app.c.tl.refunded": "The deadline passed, so {brand} got the locked {amount} back. Nothing is owed.",
    "app.c.tl.stop": "You sent STOP. EVRA stopped messaging you on X.",
    "app.c.tl.start": "You sent START.",
  });
  // A deal's status chip: the money word, On hold with its reason, or a closed deal's own status (a kill fee, a settlement).
  const statusOf = (r, v) => (r.stage === "disputed" ? badge(T("app.c.deals.hold"), "bad") : r.word ? chip(r.word) : badge(T(`app.c.deals.closed.${r.stage}`, v), r.stage === "cancelled" || r.stage === "settled" ? "warn" : ""));
  const planBadge = (plan, v) => badge(T(`app.c.plan.badge.${plan}`, v), "violet");
  // Who moves next on the live deal (plain text): money to collect first, then a likes goal still open, then the stage.
  function nextOf(r, s, v) {
    const k = s.deal.kpi;
    if (r.live && coll(s)) return EV.t("app.c.deals.next.collect", v);
    if (r.live && k?.status === "watching") return EV.t("app.c.deals.next.kpi", v);
    if (r.live && k?.status === "review") return EV.t("app.c.deals.next.kpiReview", v);
    if (r.stage === "cancelled" || r.stage === "settled") return r.live && r.receipt ? EV.t(`app.c.deals.next.${r.stage}`, v) : "";
    return r.word && (r.live || r.stage === "paid") ? EV.t(`app.c.deals.next.${r.stage}`, v) : "";
  }
  function dealRow(r, s) {
    const v = { ...vars(s), n: r.n, amount: money(r.cents), receipt: r.receipt, upfrontPct: r.live ? vars(s).upfrontPct : D.pay.upfrontPct };
    const next = nextOf(r, s, v);
    return `<li style="flex-wrap:wrap;align-items:flex-start" data-deal="${r.n}">
      <span class="a-avatar" aria-hidden="true">${esc(EV.initials(D.brand.name))}</span>
      <div class="a-stack" style="gap:2px;flex:1 1 160px;min-width:0;justify-items:start"><strong>${esc(D.deal.title)}</strong>${p(T("app.c.deals.sub", v))}${planBadge(r.plan, v)}${next ? p(esc(next), "a-small") : ""}</div>
      <div class="a-stack" style="gap:4px;justify-items:end"><strong style="font-variant-numeric:tabular-nums">${esc(money(r.cents))}</strong>${statusOf(r, v)}</div>
      ${r.live ? btn(T("app.c.deals.open"), `data-route="creator/deal" aria-label="${T("app.c.deals.open")}: ${esc(D.deal.title)}"`) : ""}
    </li>`;
  }
  screen("creator/deals", {
    title: "Deals", short: "Deals", tab: 2, icon: I.deals,
    render(ctx) {
      const s = ctx.state, rows = dealRows(s).reverse();
      const opts = ["all", ...WORDS, "hold"].map((f) => [f, T(f === "all" ? "app.c.deals.all" : `app.c.word.${f}`), f === "all" ? rows.length : rows.filter((r) => r.word === f).length]);
      const shown = ui.deals === "all" ? rows : rows.filter((r) => r.word === ui.deals);
      const empty = !rows.length ? T("app.c.deals.empty") : ui.deals === "hold" ? T("app.c.deals.emptyHold") : T("app.c.deals.emptyWord", { word: EV.t(`app.c.word.${ui.deals}`) });
      return `${top(T("app.c.deals.h1"), T("app.c.deals.lead"), ["F3", "U2"])}
        ${filters("deals", T("app.c.deals.filter"), opts, ui.deals)}
        <section class="a-card" aria-live="polite" aria-label="${T("app.c.deals.h1")}">${list(shown.map((r) => dealRow(r, s)), empty)}</section>`;
    },
  }, {
    title: "Deals",
    body: `<p>Every deal Sara has, from the live story. The filter uses the money words (Offer, Agreed, Locked, Delivered and Paid, plus On hold), each with its count, so the same five words mean the same thing in the DMs, on the link pages and here.</p>
      <p>Each row says who moves next ("You: …", the brand or EVRA) and opens the deal room. Money to collect always comes first ("You: collect ₹X"), then a likes goal still open ("Likes goal: 1,980 of 3,000 by Thu 12 Nov"). Earlier deals are rebuilt from the event log: each brand GO starts one. Closed ones (passed, no answer, money back to the brand) show under All with a plain status, never a raw stage name.</p>
      <p><strong>How it pays.</strong> Every row carries its payment plan from the brand's brief: "Paid on approval", "30% upfront" or "Likes bonus".</p>
      <p><strong>The MVP's money rules.</strong> A disputed deal sits under On hold as "On hold: dispute"; a deal cancelled before the post shows "Kill fee" with the kill-fee amount; a settled dispute shows "Settled at 70%" with the settled amount, never the original price (PB1). A missed likes goal shows what she kept.</p>`,
    plan: ["F3", "U2", "G6.4", "PB1"],
    rules: ["Only the money words on chips; no raw stage names", "Changes keep a deal under Locked: the money stays locked", "Approved counts as Paid, ready to collect", "On hold always carries its reason", "A settled or cancelled deal shows what she gets, not the original price"],
  });

  function postForm(s, v) {
    const changes = s.deal.stage === "changes";
    return `<form class="a-stack" data-form="post" novalidate>
      <label class="a-label" for="c-post">${T(changes ? "app.c.deal.form.labelNew" : "app.c.deal.form.label")}</label>
      <input class="a-input" id="c-post" name="url" type="url" inputmode="url" autocomplete="off" required maxlength="200" value="${esc(D.deal.postUrl)}" aria-describedby="c-post-hint c-post-err" style="font-size:16px">
      ${p(T("app.c.deal.form.hint", v), "a-tiny a-muted").replace("<p ", '<p id="c-post-hint" ')}
      <p class="a-err" id="c-post-err" data-err aria-live="assertive" style="margin:0"></p>
      <div><button type="submit" class="a-btn a-btn--violet">${T("app.c.deal.form.btn", v)}</button></div>
    </form>`;
  }

  // ---------- the deal room's parts: payment schedule, term sheet, summary, checks, rating ----------
  const partLabel = (m, v) => T(m.key === "approval" && v.approvalPct !== 100 ? "app.c.part.approvalSome" : `app.c.part.${m.key}`, v);
  function partState(s, m) {
    if (m.status !== "pending") return m.status;
    if (s.deal.refunded) return "refunded";
    if (!s.links.lock.used) return "notLocked";
    return s.deal.stage === "disputed" ? "hold" : "pending";
  }
  const PTONE = { notLocked: "", pending: "violet", hold: "bad", released: "ok", collected: "ok", refunded: "" };
  // The payment schedule: each part with its trigger and where it stands (the MVP's term-sheet milestones).
  function schedule(s, v) {
    const ms = partsOf(s);
    if (!ms.length) return T(`app.c.plan.line.${planOf(s)}`, v); // before the deal is agreed: the plan in one line
    return `<ul class="a-list" data-schedule>${ms.map((m) => {
      const st = partState(s, m);
      return `<li style="align-items:flex-start;flex-wrap:wrap" data-part="${esc(m.key)}"><div class="a-stack" style="gap:2px;flex:1 1 140px;min-width:0"><span>${partLabel(m, v)}</span>${p(T(`app.c.part.when.${m.trigger}`, v), "a-tiny a-muted")}</div><div class="a-stack" style="gap:4px;justify-items:end"><span style="font-variant-numeric:tabular-nums">${esc(money(m.cents))}</span>${badge(T(`app.c.part.st.${st}`, v), PTONE[st])}</div></li>`;
    }).join("")}</ul>`;
  }
  // The fingerprint both sides approve (the MVP's termsHash): any change to the terms makes a new one.
  // shortcut: a 64-bit demo hash (FNV-1a and djb2) over the prototype's terms; the MVP hashes the stored term sheet with sha256.
  function fingerprint(s) {
    const t = s.deal.terms || {};
    const sheet = JSON.stringify([D.deal.deliverables, D.deal.postBy, amountOf(s), t.plan, t.upfrontPct, t.kpiPct, t.kpi, D.deal.reviewDays, D.deal.killFeePct, partsOf(s).filter((m) => ["lock", "approve", "kpi"].includes(m.trigger)).map((m) => [m.key, m.cents])]);
    let a = 2166136261, b = 5381;
    for (const ch of sheet) {
      a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
      b = Math.imul(b, 33) ^ ch.charCodeAt(0);
    }
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }
  function termSheet(s, v, row) {
    const lockedAt = row.seg.events.find((e) => e.name === "locked");
    const diff = s.deal.counterCents != null && s.deal.counterCents !== s.deal.offerCents ? [T("app.c.terms.diffTotal", { from: money(s.deal.offerCents), to: money(s.deal.counterCents) })] : [];
    const rows = [
      ["work", D.deal.deliverables.map(esc).join("<br>")],
      ["window", lockedAt ? T("app.c.terms.windowV", { ...v, start: dayOf(lockedAt.day) }) : T("app.c.terms.windowNot", v)],
      ["rights", T("app.c.terms.rightsV", v)], ["excl", T("app.c.terms.exclV")], ["rev", T("app.c.terms.revV")],
      ["kill", T("app.c.terms.killV", v)], ["review", T("app.c.terms.reviewV", v)], ["disc", T("app.c.terms.discV")],
    ];
    const tail = [["receive", T("app.c.terms.receiveV", v)], ["fee", T("app.c.terms.feeV", v)], ["ifNot", T("app.c.terms.ifNotV", v)]];
    const rowsOf = (list) => kv(list.map(([k, val]) => [T(`app.c.terms.${k}`), val]));
    // The schedule gets the card's full width: on a phone the key-value column is too narrow for each part's trigger.
    return card("c-dterms", T("app.c.terms.h"), ["B2", "F4"], `${rowsOf(rows)}
      <div class="a-stack" style="gap:2px"><strong class="a-small">${T("app.c.terms.pay")}</strong>${schedule(s, v)}</div>
      ${rowsOf(tail)}
      ${diff.length ? `<div class="a-note" role="note" data-diff><strong>${T("app.c.terms.diff")}</strong>${bullets(diff)}</div>` : ""}
      <p class="a-tiny a-muted" style="margin:0"><code dir="ltr" data-fp>${T("app.c.terms.fp", { fp: fingerprint(s) })}</code><br>${T(partsOf(s).length ? "app.c.terms.fpBoth" : "app.c.terms.fpNot", { when: lastAt(s, "offer_yes", (d) => d.by === "creator") })}</p>`);
  }
  // The MVP's terms agent writes a summary in English, Arabic or Hindi; here five key lines are fixed translations.
  EV.copy.add({
    "app.c.sum.en.receive": "You receive {amount} from {brand} for {work}.",
    "app.c.sum.en.post": "Post by {postBy}, with #ad in the first line and the paid-partnership label on.",
    "app.c.sum.en.plan.approval": "You're paid in full when {brand} approves your post.",
    "app.c.sum.en.plan.upfront": "{upfrontPct}% ({upfront}) is yours when the money is locked, and the rest when {brand} approves.",
    "app.c.sum.en.plan.kpi": "{due} when {brand} approves, and {kpiAmount} more if the Reel reaches {target} {metric} within {kpiDays} days.",
    "app.c.sum.en.review": "No reply from {brand} within {reviewDays} days approves your post automatically.",
    "app.c.sum.en.kill": "If {brand} cancels before you post, you keep {killPct}% of what was locked.",
    "app.c.sum.ar.receive": "تحصلين على {amount} من {brand} مقابل {work}.",
    "app.c.sum.ar.post": "انشري بحلول {postBy}، مع #ad في السطر الأول وتفعيل علامة الشراكة المدفوعة.",
    "app.c.sum.ar.plan.approval": "يُدفع لكِ المبلغ كاملًا عندما توافق {brand} على منشورك.",
    "app.c.sum.ar.plan.upfront": "{upfrontPct}% ({upfront}) لكِ عند حجز المبلغ، والباقي عند موافقة {brand} على المنشور.",
    "app.c.sum.ar.plan.kpi": "{due} عند موافقة {brand}، و{kpiAmount} إضافية إذا وصل الريل إلى {target} إعجاب خلال {kpiDays} يومًا.",
    "app.c.sum.ar.review": "إذا لم ترد {brand} خلال {reviewDays} أيام، تتم الموافقة على منشورك تلقائيًا.",
    "app.c.sum.ar.kill": "إذا ألغت {brand} الصفقة قبل أن تنشري، تحتفظين بنسبة {killPct}% مما تم حجزه.",
    "app.c.sum.hi.receive": "{work} के लिए आपको {brand} से {amount} मिलेंगे।",
    "app.c.sum.hi.post": "{postBy} तक पोस्ट करें, कैप्शन की पहली लाइन में #ad और पेड-पार्टनरशिप लेबल के साथ।",
    "app.c.sum.hi.plan.approval": "{brand} के आपकी पोस्ट मंज़ूर करते ही पूरा पैसा आपको मिलता है।",
    "app.c.sum.hi.plan.upfront": "पैसा लॉक होते ही {upfrontPct}% ({upfront}) आपका, और बाक़ी {brand} की मंज़ूरी पर।",
    "app.c.sum.hi.plan.kpi": "{brand} की मंज़ूरी पर {due}, और अगर रील {kpiDays} दिनों में {target} लाइक्स तक पहुँचे तो {kpiAmount} और।",
    "app.c.sum.hi.review": "अगर {brand} {reviewDays} दिनों में जवाब न दे, तो आपकी पोस्ट अपने-आप मंज़ूर हो जाती है।",
    "app.c.sum.hi.kill": "अगर {brand} आपकी पोस्ट से पहले डील रद्द करे, तो लॉक की गई रकम का {killPct}% आपका रहता है।",
  });
  // Latin names and amounts keep their order inside Arabic or Hindi when wrapped in <bdi> (U4).
  const bdi = (html, words) => [...new Set(words)].reduce((h, w) => (w ? h.split(esc(w)).join(`<bdi>${esc(w)}</bdi>`) : h), html);
  const LANGS = ["en", "ar", "hi"];
  function summaryCard(s, v) {
    const lang = ui.sum || ui.lang;
    const lines = ["receive", "post", `plan.${planOf(s)}`, "review", "kill"].map((k) => bdi(T(`app.c.sum.${lang}.${k}`, v), [v.brand, v.work, v.postBy, v.amount, v.upfront, v.due, v.kpiAmount]));
    return card("c-dsum", T("app.c.sum.h"), ["U4"], `${filters("sum", T("app.c.sum.lang"), LANGS.map((l) => [l, T(`app.c.lang.${l}`)]), lang)}
      <div lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}" aria-live="polite" data-summary>${bullets(lines)}</div>${p(T("app.c.sum.note"), "a-tiny a-muted")}`);
  }
  function liveCard(s) {
    const lc = s.deal.liveCheck;
    if (!lc) return "";
    return card("c-dlive", T("app.c.live.h"), ["C10"], `${kv([[T("app.c.live.live"), T(lc.live ? "app.c.yes" : "app.c.no")], [T("app.c.live.label"), T(lc.label ? "app.c.live.on" : "app.c.live.off")], [T("app.c.live.when"), esc(EV.when(lc.day, lc.time))]])}${p(T("app.c.live.note"))}`);
  }
  // Every reading of the worker, with a held jump marked; the oracle's signed reading stays under the hood.
  function likesLog(s) {
    const k = s.deal.kpi;
    if (!k) return "";
    const held = k.status === "review" ? k.checks.length - 1 : -1;
    const rows = k.checks.map((c, i) => `<tr><td>${i + 1}</td><td>${esc(EV.when(c.day, c.time))}</td><td style="text-align:right;font-variant-numeric:tabular-nums">${esc(likes(c.value))}</td><td>${i ? esc(`+${likes(c.value - k.checks[i - 1].value)}`) : ""}${i === held ? ` ${badge(T("app.c.log.held"), "warn")}` : ""}</td></tr>`).join("");
    const a = k.attestation;
    const under = a ? `<details data-under><summary class="a-small" style="padding:10px 0;min-height:44px;cursor:pointer">${T("app.c.under")}</summary><div class="a-stack" style="padding-bottom:10px"><strong class="a-small">${T("app.c.under.att")}</strong>
      ${kv([["value", likes(a.value)], ["target", likes(a.target)], ["observed", a.observed], ["signer", a.signer], ["sig", a.sig], ["post", a.post]].map(([key, val]) => [T(`app.c.under.${key}`), `<code dir="ltr" style="overflow-wrap:anywhere">${esc(val)}</code>`]))}
      ${p(T("app.c.under.how"), "a-tiny a-muted")}</div></details>` : "";
    const table = k.checks.length ? `<div class="a-scroll-x"><table class="a-table"><caption class="a-tiny a-muted" style="caption-side:bottom;text-align:start;padding-top:6px">${T("app.c.log.cap")}</caption><thead><tr><th scope="col">${T("app.c.log.n")}</th><th scope="col">${T("app.c.log.when")}</th><th scope="col" style="text-align:right">${T("app.c.log.likes")}</th><th scope="col">${T("app.c.log.change")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : p(T("app.c.log.empty"));
    return card("c-dlog", `${T("app.c.log.h")} ${badge(T(`app.c.kpi.st.${k.status}`), KTONE[k.status])}`, ["C10", "K10"], `${table}<p style="margin:0" aria-live="polite">${T(`app.c.kpi.line.${k.status}`, vars(s))}</p>${under}`);
  }
  // Once every part is paid or closed she can rate the brand (the MVP's rateDeal; R5). The score stays in this app.
  function rateCard(s) {
    if (!s.deal.receipts?.length) return "";
    const v = vars(s), done = partsOf(s).every((m) => m.status === "collected" || m.status === "refunded"), mine = ui.rated[s.dealNo] || 0;
    const stars = [1, 2, 3, 4, 5].map((n) => btn(String(n), `data-act="rate" data-v="${n}" aria-pressed="${mine === n}" aria-label="${T("app.c.rate.n", { n })}"`, mine === n ? "a-btn--sm" : "a-btn--ghost a-btn--sm")).join("");
    return card("c-drate", T("app.c.rate.h", v), ["R5", "C8"], done ? `${p(T("app.c.rate.lead"))}<div class="a-row" role="group" aria-label="${T("app.c.rate.h", v)}">${stars}</div><p class="a-small" style="margin:0" aria-live="polite">${mine ? T("app.c.rate.done", { n: mine }) : ""}</p>` : p(T("app.c.rate.wait")));
  }
  screen("creator/deal", {
    title: "Deal room", nav: false, icon: I.deals,
    render(ctx) {
      const s = ctx.state, row = liveDeal(s), v = vars(s);
      const back = `<div>${btn(T("app.c.deal.back"), 'data-route="creator/deals"')}</div>`;
      if (!row) return `${back}${top(T("app.c.deal.h0"), "", ["F4", "PB4", "B1"])}<section class="a-card a-empty">${p(T("app.c.deal.none"))}<div>${xBtn(T("app.c.openX"))}</div></section>`;
      const st = row.stage, d = s.deal.dispute;
      const form = st === "locked" || st === "changes" ? postForm(s, v) : "";
      const collectBtn = (cls) => `<div>${btn(T("app.c.deal.collect", v), 'data-act="paid"', cls)}</div>`;
      // One primary per stage: money ready to collect, unless a post is due (then the post form leads).
      const action = coll(s) ? `${collectBtn(form ? "a-btn--ghost" : "a-btn--violet")}${form}` : form || {
        offered: () => xBtn(T("app.c.deal.answer"), "a-btn--violet"),
        brand_agreed: () => xBtn(T("app.c.deal.answer"), "a-btn--violet"),
        queued: () => xBtn(T("app.c.deal.ask"), "a-btn--violet"),
        paused: () => xBtn(T("app.c.deal.ask"), "a-btn--violet"),
      }[st]?.() || (s.deal.receipt && ["paid", "cancelled", "settled"].includes(st) ? p(T("app.c.deal.paidLine", v), "a-small") : "");
      const change = s.deal.changesNote ? `<div class="a-note" role="note"><strong>${T("app.c.deal.change", v)}</strong><br>“${esc(s.deal.changesNote)}”<br><span class="a-tiny a-muted">${T("app.c.deal.changeRule", v)}</span></div>` : "";
      const of = st === "cancelled" ? "app.c.deal.ofKill" : st === "settled" ? "app.c.deal.ofSettled" : s.deal.kpi?.status === "missed" ? "app.c.deal.ofMissed" : null;
      // The MVP's dispute: either side, after the post. Here the creator's side sends creator_dispute (the same as replying DISPUTE).
      const dispute = st === "posted" || st === "changes"
        ? `<details data-dispute><summary class="a-small" style="padding:10px 0;min-height:44px;cursor:pointer">${T("app.c.disp.ask")}</summary><div class="a-stack" style="padding-bottom:6px">${p(T("app.c.disp.body", v), "a-small")}<div>${btn(T("app.c.disp.btn"), 'data-act="dispute"')}</div></div></details>`
        : d ? `<div class="a-stack" role="group" aria-labelledby="c-ddisp" style="gap:6px"><strong id="c-ddisp" class="a-small">${T("app.c.disp.h")}</strong>${kv([[T("app.c.disp.by"), T(`app.c.disp.by.${d.by}`, v)], [T("app.c.disp.since"), esc(EV.when(d.day, d.time))], [T("app.c.disp.status"), T(`app.c.disp.st.${d.status}`, v)], ...(d.status === "settled" ? [[T("app.c.disp.get"), esc(v.settle)]] : [])])}</div>` : "";
      const tl = timeline(s);
      const done = ["paid", "cancelled", "settled"].includes(st) && !coll(s) && !["watching", "review"].includes(s.deal.kpi?.status);
      const nx = done ? "" : nextOf(row, s, v);
      const next = nx ? `<li class="a-muted" style="display:grid;gap:2px;justify-content:stretch">${T("app.c.deal.tlNext", { next: nx })}</li>` : "";
      return `${back}${top(T("app.c.deal.h1", v), T("app.c.deal.sub", v), ["F4", "PB4", "B1", "C14"])}
        ${card("c-dnow", T("app.c.deal.now"), ["G6.4", "X7", "PB1"], `<div class="a-spread"><span class="a-big">${esc(money(row.cents))}</span><span class="a-row">${planBadge(row.plan, v)}${statusOf(row, v)}</span></div>
          ${of ? p(T(of, v)) : ""}
          ${row.word ? steps(st) : ""}
          <p style="margin:0" aria-live="polite">${T(`app.c.track.${trackId(s, st)}`, v)}</p>
          ${change}${action}${dispute}`)}
        <div class="a-grid">${termSheet(s, v, row)}${summaryCard(s, v)}</div>
        <div class="a-grid">
          ${liveCard(s)}${likesLog(s)}${rateCard(s)}
          ${card("c-dtl", T("app.c.deal.tl"), ["PB4"], tl.length || next ? `<ol class="a-list">${tl.map((e) => `<li style="display:grid;gap:2px;justify-content:stretch"><time class="a-tiny a-muted">${esc(e.when)}</time><span>${esc(e.text)}</span></li>`).join("")}${next}</ol>` : p(T("app.c.deal.tlEmpty")))}
        </div>`;
    },
  }, {
    title: "Deal room",
    body: `<p>The live Glow Co. deal, following the MVP's Deal Room (<code>madeline/app/(app)/deals/[id]</code>, with the term sheet from <code>lib/deals/terms.ts</code> and the defaults from <code>lib/deals/create.ts</code>): where it stands, one next step, the term sheet, a summary in three languages, the checks EVRA's worker made, the dispute, a rating, and a human timeline with local dates. No raw stage names, IDs or seconds.</p>
      <p><strong>Where it stands.</strong> The amount she gets (a kill fee or a settlement shows what she keeps, with its share of the original, PB1), the plan badge and the money word, the step tracker, and one action: Collect when anything is released, the post-link form while the money is locked or after a change request, or the X DMs while an offer waits. The form sends <code>post_submitted {url}</code>, the same step as pasting the link to @evra in X, so the brand gets the same APPROVE or CHANGES message: the channel bridge in both directions.</p>
      <p><strong>Term sheet.</strong> The MVP's default terms: the deliverables and the posting window, usage rights (organic repost on the brand's own channels, Instagram, worldwide, 3 months, no paid ads), exclusivity 0 days, 1 revision, a 25% kill fee, a 5-day review window that approves automatically, and the disclosure ("#ad in the first line and the paid-partnership label"). The payment schedule lists each part (upfront, on approval, the likes bonus, and after a cancellation or a dispute the kill fee or the settlement) with its trigger and status. A counter shows what it changed in plain words, as the MVP's <code>diffTerms</code> does ("Total: ₹35,000 to ₹42,000"). The terms fingerprint is a short hash both sides approve; any change makes a new one.</p>
      <p><strong>Checks.</strong> The live-post check (live, label on, when) is what the final payment waits for, instead of the brand's checkbox (C10). With a likes goal, every reading of the worker is in a table, and a held jump is marked. When the goal is met, the oracle's signed reading (value, observed time, signer, signature) sits in a closed "Under the hood (not shown to users)" box.</p>
      <p><strong>Dispute.</strong> After the post she can open a dispute (<code>creator_dispute</code>, the same as replying DISPUTE): the money freezes until a person at EVRA splits it. The card then shows who opened it, when, and the settled amount once it's decided.</p>
      <p><strong>In plain words.</strong> The MVP's terms agent summarises the term sheet in English, Arabic or Hindi; here five key lines are fixed translations. Arabic sets <code>dir="rtl"</code>, and names and amounts sit in <code>&lt;bdi&gt;</code> so they read in the right order (U4).</p>
      <p><strong>Rating.</strong> Once every part is paid or closed, she can rate the brand from 1 to 5 (the MVP's <code>rateDeal</code>); it stays in this app, and joins the brand's record after 5 rated deals (R5).</p>
      <p>Her EVRA fee is ₹0. The brand's 5% never appears on her side.</p>`,
    plan: ["F4", "PB4", "B1", "B2", "X7", "C10", "C14", "PB1", "U4", "R5"],
    rules: ["One primary action for each stage", "The post-link form shows only while the money is Locked", "Local dates in plain sentences", "The creator never sees the brand's fee", "The link is checked before it is sent, and sent once", "Every part names its trigger", "The final payment needs a live post with the label", "A dispute freezes the money until a person decides", "Under the hood stays closed and is never user copy"],
  });

  // =====================================================================================
  // Money (F7, PB3, B4)
  // =====================================================================================
  EV.copy.add({
    "app.c.money.h1": "Money",
    "app.c.money.lead": "Your money per part, what's ready to collect, and every payout with its receipt. Creators never pay EVRA.",
    "app.c.money.demo": "Prototype: made-up money. Nothing real moves.",
    "app.c.cash.h": "Collect now",
    "app.c.cash.ready": "Released to you and ready to collect:",
    "app.c.cash.btn": "Collect {collect} now",
    "app.c.cash.btn0": "Collect",
    "app.c.cash.none": "Nothing to collect right now. When a part is released (upfront, on approval, a goal bonus, a kill fee or a settlement), you collect it here or from the link in X.",
    "app.c.cash.to": "To",
    "app.c.cash.noBank": "No bank yet. You add it once on the get-paid page, never in DMs.",
    "app.c.cash.fee": "Fee",
    "app.c.cash.feeV": "{zero}, always. No cash-out fee and no fee for speed.",
    "app.c.cash.opens": "Opens with",
    "app.c.cash.opensV": "Your X login (@{handle}) only",
    "app.c.parts.h": "This deal's parts",
    "app.c.parts.lead": "How the locked money for {title} is released.",
    "app.c.parts.none": "No deal agreed yet. When one is, each part shows here with its trigger.",
    "app.c.parts.kill": "Kill fee: {brand} cancelled before your post, so you keep {killPct}% of what was still locked ({kill}). The rest went back.",
    "app.c.parts.settled": "Settlement: a person at EVRA split the locked money {pct}/{rest}. You receive {settle}, with no fee taken from it.",
    "app.c.payouts.h": "Payouts and receipts",
    "app.c.payouts.empty": "No payouts yet. Each one shows here with its receipt.",
    "app.c.payouts.when": "{when} · sent to {bank}",
    "app.c.payouts.receipt": "Receipt {receipt}",
    "app.c.rc.from": "From", "app.c.rc.for": "For", "app.c.rc.part": "Part", "app.c.rc.amount": "You received", "app.c.rc.fee": "EVRA fee", "app.c.rc.feeV": "{zero}", "app.c.rc.when": "Paid", "app.c.rc.to": "Sent to",
  });
  EV.copy.add({ "app.c.money.how": "How your money works", "app.c.cash.ready.t": "Ready to collect" });
  screen("creator/money", {
    title: "Money", short: "Money", tab: 3, icon: I.money,
    render(ctx) {
      const s = ctx.state, v = vars(s), pays = payouts(s), ms = partsOf(s);
      const ready = ms.filter((m) => m.status === "released");
      const cash = coll(s) ? `<section class="k-next-card" aria-labelledby="c-cash-t"><span class="a-tiny" style="opacity:.7;letter-spacing:.08em;text-transform:uppercase;font-weight:800" id="c-cash-t">${T("app.c.cash.ready.t")}</span><span class="k-big">${esc(v.collect)}</span>
          <p class="a-small" style="margin:0;opacity:.85">${ready.map((m) => `${partLabel(m, v)}: ${esc(money(m.cents))}`).join(" · ")}</p><div>${btn(T("app.c.need.collect.btn"), 'data-act="paid"', "")}</div></section>` : "";
      // Locked / Ready / Paid (and Back, only when something went back) as tiles: one number each.
      const tiles = buckets(s).filter(([w, c]) => w !== "back" || c).map(([w, c]) => `<div class="k-tile" data-bucket="${w}"><b style="font-size:20px">${esc(money(c))}</b><span>${T(`app.c.money.b.${w}`)}</span></div>`).join("");
      const bar = ms.length ? EV.kit.planBar(ms.map((m) => ({ key: m.key, cents: m.cents, status: partState(s, m) === "notLocked" ? undefined : m.status })), { cur: ui.cur }) : "";
      const split = s.deal.killCents != null ? p(T("app.c.parts.kill", v), "a-small") : s.deal.settleCents != null ? p(T("app.c.parts.settled", v), "a-small") : "";
      const rows = pays.slice().reverse().map((x) => `<li style="display:block" data-receipt="${esc(x.receipt)}"><div class="a-spread"><strong>${esc(D.deal.title)}</strong><strong style="font-variant-numeric:tabular-nums">${esc(money(x.cents))}</strong></div>
        ${p(T("app.c.payouts.when", { when: x.when, bank: v.bank }))}${x.parts.length ? `<div class="a-row">${x.parts.map((m) => badge(partLabel(m, v))).join("")}</div>` : ""}
        <details><summary style="padding:10px 0;min-height:44px;cursor:pointer">${T("app.c.payouts.receipt", { receipt: x.receipt })}</summary>
          ${kv([["from", esc(D.brand.name)], ["for", `${esc(D.deal.title)}, ${esc(D.deal.work)}`], ...(x.parts.length ? [["part", x.parts.map((m) => partLabel(m, v)).join(", ")]] : []), ["amount", esc(money(x.cents))], ["fee", T("app.c.rc.feeV", v)], ["when", esc(x.when)], ["to", esc(v.bank)]].map(([k, val]) => [T(`app.c.rc.${k}`), val]))}
        </details></li>`);
      const how = `${p(T("app.c.money.lead"), "")}${kv([[T("app.c.cash.to"), s.creator.bank ? esc(s.creator.bank) : T("app.c.cash.noBank")], [T("app.c.cash.fee"), T("app.c.cash.feeV", v)], [T("app.c.cash.opens"), T("app.c.cash.opensV", v)]])}${p(T("app.c.money.demo"), "a-tiny a-muted")}`;
      return `${top(T("app.c.money.h1"), "", ["F7", "PB3", "B4"])}
        ${cash}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px" aria-label="${T("app.c.money.h")}" role="group">${tiles}</div>
        ${card("c-parts", T("app.c.parts.h"), ["F4", "PB1", "G6.3", "U2"], ms.length ? `${bar}${schedule(s, v)}${split}` : p(T("app.c.parts.none")))}
        ${card("c-payouts", T("app.c.payouts.h"), ["G5.5", "G5.1"], list(rows, T("app.c.payouts.empty")))}
        ${EV.kit.info(EV.t("app.c.money.how"), how)}`;
    },
  }, {
    title: "Money",
    body: `<p>Her money in the lean style: a "Ready to collect" card (one big number, which parts, one button to the get-paid link) whenever anything is released and not yet collected (<code>EV.engine.collectable</code>); then Locked, Ready to collect and Paid as three tiles (Back to the brand only when something went back); this deal's parts as one plan bar plus the parts list with each trigger and status; and every payout with its receipt.</p>
      <p>The bank, the zero fee and "opens with your X sign-in" sit behind an "i". Each collection is one payout with its own receipt (EVR-2026-0001, then EVR-2026-0001-2 for the next part of the same deal). A kill fee or a settlement gets one plain line under the parts.</p>
      <p>There is no creator fee of any kind, and no crypto words: money is Locked, Ready to collect, Paid and sent to the bank.</p>`,
    plan: ["F7", "PB3", "B4", "G6.3", "G5.5", "PB1", "F4"],
    rules: ["Creators never pay: no cash-out fee and no fee for speed", "Bank details masked, never collected in DMs", "Receipts name the brand, the work, the part and the amount", "Each payout gets its own receipt", "No crypto words"],
  });

  // =====================================================================================
  // Inbox (F12, C1)
  // =====================================================================================
  EV.copy.add({
    "app.c.inbox.h1": "Inbox",
    "app.c.inbox.lead": "Your chat with Evra and your other messages in one place. Offers are spotted and checked against your rate.",
    "app.c.inbox.evra": "Evra",
    "app.c.inbox.evraSub": "Your chat with Evra, on X and in the app",
    "app.c.inbox.evraBtn": "Open your chat with Evra",
    "app.c.inbox.evraEmpty": "No messages yet. Say hi to Evra to start.",
    "app.c.inbox.evraStopped": "You sent STOP. Evra won't message you until you send START.",
    "app.c.inbox.evraOffer": "Offer spotted: {brand} offered {offer}. Your rate card says {rate}.",
    "app.c.inbox.sample": "Instagram and email show sample messages. They appear only after you connect them, and EVRA keeps them only with your OK.",
    "app.c.inbox.filter": "Show messages by kind",
    "app.c.inbox.l.all": "All", "app.c.inbox.l.offer": "Offers", "app.c.inbox.l.collab": "Collabs", "app.c.inbox.l.fan": "Fans", "app.c.inbox.l.spam": "Spam",
    "app.c.inbox.ch.igdm": "Instagram DM", "app.c.inbox.ch.igc": "Instagram comment", "app.c.inbox.ch.email": "Email",
    "app.c.inbox.under": "Offer spotted: {amount} for {what}, {pct}% under your rate ({rate}).",
    "app.c.inbox.over": "Offer spotted: {amount} for {what}, {pct}% above your rate ({rate}).",
    "app.c.inbox.what.reel": "a Reel", "app.c.inbox.what.stories2": "2 Stories",
    "app.c.inbox.draft": "Draft in your voice. Nothing sends without your tap.",
    "app.c.inbox.copy": "Copy the draft",
    "app.c.inbox.flag.payFirst": "Looks like a scam: it asks you to pay first. Real brands never do. EVRA won't draft a reply.",
    "app.c.inbox.flag.followers": "Looks like a scam: it sells followers. EVRA won't draft a reply.",
    "app.c.inbox.empty": "Nothing here.",
  });
  // Sample messages from channels Sara would connect herself. Made up.
  const INBOX = [
    { id: "spice", ch: "igdm", label: "offer", from: "Spice Route Foods", by: "Priya, marketing", at: "Today, 09:12", text: "Hi Sara! Your Stories last week did really well for us. We're launching a masala chai range and would love one Reel. We can do ₹25,000. Interested?", offer: { rupees: 25000, what: "reel" }, draft: `Hi Priya, thank you! My rate for one Reel is ${money(RC.reel)}, with one round of edits. If that works, I'll send it through EVRA so the payment is locked before I post.` },
    { id: "nimbus", ch: "email", label: "offer", from: "Nimbus", by: "Kabir, growth", at: "Today, 08:40", text: "Hey Sara, Nimbus here. Would you do 2 Stories on how you budget for skincare? We have ₹12,000 for it.", offer: { rupees: 12000, what: "stories2" }, draft: "Hi Kabir! Happy to. ₹12,000 for 2 Stories works for me. I'll send the terms through EVRA so we both see the same thing before I post." },
    { id: "riya", ch: "igc", label: "fan", from: "Riya Kapoor", by: "@riya.k on your monsoon skincare Reel", at: "Today, 07:55", text: "Which sunscreen is this?? Need one that survives Mumbai humidity", draft: "It's a gel SPF 50, no white cast! I'm testing a new one on a humid day next week, stay tuned." },
    { id: "zoya", ch: "igdm", label: "collab", from: "Zoya Ali", by: "@zoya_wears", at: "Yesterday, 21:30", text: "Collab Reel? GRWM: your skincare, my outfit. Friday shoot?", draft: "Yes! Friday works. Let's post it as a Collab so it lands on both our profiles." },
    { id: "promo", ch: "igdm", label: "spam", from: "Unknown account", by: "@promo_83921", at: "Yesterday, 18:02", text: "Congrats! You're selected for our paid campaign. Pay a ₹2,000 registration fee to confirm your slot.", flag: "payFirst" },
    { id: "grow", ch: "igdm", label: "spam", from: "Follower seller", by: "@grow_88412", at: "Yesterday, 16:45", text: "Get 10K real followers in 24 hours. DM GROW now", flag: "followers" },
  ];
  const RATE_FOR = { reel: RC.reel, stories2: 2 * RC.story };
  function spotted(m) {
    const cents = rs(m.offer.rupees), rate = RATE_FOR[m.offer.what];
    return T(cents < rate ? "app.c.inbox.under" : "app.c.inbox.over", { amount: money(cents), what: EV.t(`app.c.inbox.what.${m.offer.what}`), pct: Math.round(Math.abs(1 - cents / rate) * 100), rate: money(rate) });
  }
  const msgRow = (m) => `<li style="display:block"><details><summary style="padding:10px 0;min-height:44px;cursor:pointer"><strong>${esc(m.from)}</strong> <span class="a-tiny a-muted">${T(`app.c.inbox.ch.${m.ch}`)} · ${esc(m.by)} · ${esc(m.at)}</span></summary>
      <div class="a-stack" style="padding:0 0 10px">
        ${p(esc(m.text), "")}
        ${m.offer ? note(spotted(m)) : ""}
        ${m.flag ? note(T(`app.c.inbox.flag.${m.flag}`), "bad") : ""}
        ${m.draft ? `<div class="a-stack" data-copybox style="gap:6px">${p(T("app.c.inbox.draft"), "a-tiny a-muted")}<p class="a-small" data-copytext style="margin:0;background:var(--mist);padding:10px 12px;border-radius:12px">${esc(m.draft)}</p><div>${btn(T("app.c.inbox.copy"), 'data-act="copy"')}</div></div>` : ""}
      </div></details></li>`;
  screen("creator/inbox", {
    title: "Inbox", section: "Work", icon: I.inbox,
    render(ctx) {
      const s = ctx.state, v = vars(s);
      const thread = s.threads.creator.filter((m) => m.from !== "system");
      const last = thread[thread.length - 1];
      const line = s.creator.stopped ? T("app.c.inbox.evraStopped") : last ? esc(clip(last.text)) : T("app.c.inbox.evraEmpty");
      const shown = INBOX.filter((m) => ui.inbox === "all" || m.label === ui.inbox);
      const opts = ["all", "offer", "collab", "fan", "spam"].map((l) => [l, T(`app.c.inbox.l.${l}`), l === "all" ? INBOX.length : INBOX.filter((m) => m.label === l).length]);
      return `${top(T("app.c.inbox.h1"), T("app.c.inbox.lead"), ["F12", "G1.2", "C1"])}
        ${card("c-evra", T("app.c.inbox.evra"), ["B1"], `<div class="a-row" style="align-items:flex-start;flex-wrap:nowrap"><span class="a-avatar" aria-hidden="true">EV</span><div class="a-stack" style="gap:2px;min-width:0">${p(`${T("app.c.inbox.evraSub")}${last ? ` · ${esc(EV.when(last.day, last.time))}` : ""}`, "a-tiny a-muted")}<p style="margin:0" aria-live="polite">${line}</p></div></div>
          ${s.deal.stage === "offered" ? note(T("app.c.inbox.evraOffer", v)) : ""}
          <div>${btn(T("app.c.inbox.evraBtn"), 'data-route="creator/evra"', "a-btn--violet")}</div>`)}
        ${note(T("app.c.inbox.sample"))}
        ${filters("inbox", T("app.c.inbox.filter"), opts, ui.inbox)}
        <section class="a-card" aria-label="${T("app.c.inbox.h1")}">${list(shown.map(msgRow), T("app.c.inbox.empty"))}</section>`;
    },
  }, {
    title: "Inbox",
    body: `<p>One place for Sara's messages. The first row is her live chat with Evra, the same thread on X and in the app, with a button that opens the Evra tab (she stays in the app). When an offer is waiting there, it is spotted and checked against her rate card.</p>
      <p>Below are sample Instagram and email messages, labelled as samples: other channels appear only after she connects them and agrees to EVRA keeping them. Offers are spotted with how far they sit under or over her rate. Scams get a plain warning and no drafted reply.</p>
      <p>Drafts are in her voice, and nothing sends without her tap; in this prototype they can only be copied. From the Creator OS plan: C1 (inbox, triage, offer detection, drafts).</p>`,
    plan: ["F12", "G1.2", "B1"],
    rules: ["Storing other DMs needs the creator's consent", "Nothing sends without the creator's tap", "Scam warnings in plain words, with no drafted reply"],
  });

  // =====================================================================================
  // Find work (F8, K4/K5)
  // =====================================================================================
  EV.copy.add({
    "app.c.work.h1": "Find work",
    "app.c.work.lead": "Briefs that fit you, each with a fit score and why. Nothing goes to a brand without your yes.",
    "app.c.work.filter": "Show briefs",
    "app.c.work.f.all": "All", "app.c.work.f.fits": "Fits you (70+)", "app.c.work.f.saved": "Saved",
    "app.c.work.fit": "Fit {n}",
    "app.c.work.parts": "How the {n} adds up",
    "app.c.work.part": "{label}: {got} of {max}",
    "app.c.work.p.niche": "Niche", "app.c.work.p.audience": "Audience and place", "app.c.work.p.budget": "Budget", "app.c.work.p.platforms": "Platforms", "app.c.work.p.quality": "Quality", "app.c.work.p.reliability": "Reliability",
    "app.c.work.budget": "{budget} for {work}. Your price: {price}.",
    "app.c.work.posted": "Posted {when}",
    "app.c.work.save": "Save", "app.c.work.saved": "Saved",
    "app.c.work.live": "Sent to you as an offer",
    "app.c.work.liveSub": "{work} · post by {postBy}",
    "app.c.work.held": "Held back",
    "app.c.work.heldSub": "These don't reach you, and each says why. A blocker is never just a low score.",
    "app.c.work.empty.all": "No briefs right now.",
    "app.c.work.empty.saved": "Nothing saved yet. Save a brief to come back to it.",
    "app.c.work.empty.fits": "No brief fits at 70 or more right now.",
    "app.c.work.more": "More ways to find work",
    "app.c.work.go.requests": "Requests", "app.c.work.go.challenges": "Challenges", "app.c.work.go.collectives": "Collectives", "app.c.work.go.brands": "Brands",
    "app.c.work.aud.public": "Public", "app.c.work.aud.invite": "Invite only", "app.c.work.aud.collective": "Collective only", "app.c.work.aud.founding": "Founding first look",
    "app.c.work.audHint.public": "Every creator on EVRA can see it.",
    "app.c.work.audHint.invite": "Only the creators the brand names. It named you.",
    "app.c.work.audHint.collective": "Only active members of Mumbai Beauty Creators.",
    "app.c.work.audHint.founding": "Founding Creators see it first, for 24 hours. Then it's public.",
    "app.c.work.interested": "I'm interested",
    "app.c.work.interestSent": "Interest sent: {brand} gets a first offer from you at {price}, from your rate card. Nothing is agreed until you both approve the terms.",
    "app.c.work.interestToast": "Interest sent. Nothing is agreed until you both approve the terms.",
  });
  // Fit score parts and their points (Creator OS plan K4). The parts always add up to the score.
  const PARTS = [["niche", 30], ["audience", 20], ["budget", 20], ["platforms", 10], ["quality", 10], ["reliability", 10]];
  const fit = (b) => Math.round(PARTS.reduce((a, [, pts], i) => a + pts * b.p[i], 0));
  const BRIEFS = [
    { id: "sahara", aud: "founding", brand: "Sahara Studio", where: "Fashion · Abu Dhabi", title: "Winter looks for India", rupees: 42000, work: "1 Reel + 2 Stories", price: RC.reel + 2 * RC.story, posted: "Wed 28 Oct", p: [1, 1, 1, 1, 1, 0.5], why: ["Beauty looks are half the brief", "Aimed at India", "Budget meets your price", "Instagram", "4.8% engagement", "New on EVRA: no payment record yet"] },
    { id: "nimbus", aud: "public", brand: "Nimbus", where: "Consumer app · Bengaluru", title: "Skin Diary launch", rupees: 26000, work: "1 Reel", price: RC.reel, posted: "Tue 27 Oct", p: [1, 1, 0.7, 1, 1, 1], why: ["Skincare is one of your niches", "Aimed at India", "Budget is 88% of your Reel rate", "Instagram", "4.8% engagement", "Paid its creators on time"] },
    { id: "lumi", aud: "collective", brand: "Lumi Skin Lab", where: "Skincare · Singapore", title: "Night serum for humid cities", rupees: 30000, work: "1 Reel", price: RC.reel, posted: "Mon 26 Oct", p: [1, 0.5, 1, 1, 1, 0.5], why: ["Skincare is one of your niches", "Half its buyers are in India", "Budget meets your Reel rate", "Instagram", "4.8% engagement", "New on EVRA"] },
    { id: "brew", aud: "invite", brand: "Brew Bros Coffee", where: "Café · Dubai", title: "Morning routine Reels", rupees: 24000, work: "1 Reel", price: RC.reel, posted: "Sun 25 Oct", p: [0, 1, 0.7, 1, 1, 1], why: ["Lifestyle sits next to beauty, not in it", "Aimed at India: its first Mumbai café", "Budget is 82% of your Reel rate", "Instagram", "4.8% engagement", "Paid its last creator on time"] },
  ];
  const HELD = [["Spice Route Foods", "Monsoon snacks, 1 Reel", "Budget is under half your price"], ["Brightline Labs", "Skin tablets launch", "The brand has 2 disputes in its last 5 deals"]];
  function briefRow(b, s) {
    const n = fit(b), saved = !!ui.saved[`b-${b.id}`], sent = !!ui.saved[`i-${b.id}`];
    const price = money(Math.max(rs(b.rupees), minOf(s))); // the MVP opens the deal at the budget or her minimum, whichever is higher
    return `<li style="display:grid;gap:6px;justify-content:stretch" data-brief="${b.id}">
      <div class="a-spread"><strong>${esc(b.brand)} · ${esc(b.title)}</strong>${badge(T("app.c.work.fit", { n }), n >= 70 ? "ok" : "")}</div>
      ${p(`${esc(b.where)} · ${T("app.c.work.posted", { when: b.posted })}`, "a-tiny a-muted")}
      <div class="a-row">${badge(T(`app.c.work.aud.${b.aud}`), b.aud === "public" ? "" : "ink")}<span class="a-tiny a-muted">${T(`app.c.work.audHint.${b.aud}`)}</span></div>
      ${p(T("app.c.work.budget", { budget: money(rs(b.rupees)), work: b.work, price: money(b.price) }), "a-small")}
      ${bullets(b.why.map(esc))}
      <details><summary style="padding:10px 0;min-height:44px;cursor:pointer" class="a-small">${T("app.c.work.parts", { n })}</summary>${bullets(PARTS.map(([k, max], i) => T("app.c.work.part", { label: EV.t(`app.c.work.p.${k}`), got: Math.round(max * b.p[i]), max })))}</details>
      ${sent ? `<p class="a-note a-note--ok" style="margin:0" role="status">${T("app.c.work.interestSent", { brand: b.brand, price })}</p>` : ""}
      <div class="a-row">${sent ? "" : btn(T("app.c.work.interested"), `data-act="interest" data-v="${b.id}" aria-label="${T("app.c.work.interested")}: ${esc(b.brand)}"`, "")}${btn(T(saved ? "app.c.work.saved" : "app.c.work.save"), `data-act="save" data-v="b-${b.id}" aria-pressed="${saved}" aria-label="${T(saved ? "app.c.work.saved" : "app.c.work.save")}: ${esc(b.brand)}"`)}</div>
    </li>`;
  }
  screen("creator/work", {
    title: "Find work", section: "Work", icon: I.work,
    render(ctx) {
      const s = ctx.state, v = vars(s), row = liveDeal(s);
      const pick = { all: () => true, fits: (b) => fit(b) >= 70, saved: (b) => ui.saved[`b-${b.id}`] };
      const opts = ["all", "fits", "saved"].map((f) => [f, T(`app.c.work.f.${f}`), BRIEFS.filter(pick[f]).length]);
      const shown = BRIEFS.filter(pick[ui.work] || pick.all).sort((a, b) => fit(b) - fit(a));
      const liveCard = row ? card("c-wlive", T("app.c.work.live"), ["G1.1"], `<div class="a-spread"><strong>${esc(D.deal.title)}</strong><span class="a-row">${planBadge(row.plan, v)}${statusOf(row, v)}</span></div>${p(T("app.c.work.liveSub", v))}<div>${btn(T("app.c.track.open"), 'data-route="creator/deal"')}</div>`) : "";
      return `${top(T("app.c.work.h1"), T("app.c.work.lead"), ["F8", "G6.5", "K4"])}
        <nav class="a-row" aria-label="${T("app.c.work.more")}">${["requests", "challenges", "collectives", "brands"].map((k) => btn(T(`app.c.work.go.${k}`), `data-route="creator/${k}"`, "a-btn--ghost a-btn--sm")).join("")}</nav>
        ${liveCard}
        ${filters("work", T("app.c.work.filter"), opts, ui.work)}
        <section class="a-card" aria-label="${T("app.c.work.h1")}">${list(shown.map((b) => briefRow(b, s)), T(`app.c.work.empty.${ui.work}`))}</section>
        ${card("c-held", T("app.c.work.held"), ["R5"], `${p(T("app.c.work.heldSub"))}${list(HELD.map(([brand, title, why]) => `<li style="display:grid;gap:2px;justify-content:stretch"><strong>${esc(brand)} · ${esc(title)}</strong>${p(T("app.c.why", { why }))}</li>`), "")}`)}`;
    },
  }, {
    title: "Find work",
    body: `<p>Mirrors the MVP's Find work (<code>madeline/app/(app)/opportunities</code>, <code>lib/opportunities</code>): briefs that fit Sara, ranked by a fit score out of 100 with the reasons behind it. The score's parts (niche 30, audience and place 20, budget 20, platforms 10, quality 10, reliability 10) always add up to the score, and the breakdown sits under each brief. This is the Creator OS plan's match engine (K4).</p>
      <p><strong>Brief types</strong>, as in the MVP: Public (every creator sees it), Invite only (only the creators the brand names), Collective only (active members of one collective) and Founding first look (Founding Creators see it first, for 24 hours, then it's public). Each brief says which, and why she can see it.</p>
      <p><strong>I'm interested</strong> is the MVP's one-tap interest: it opens a deal with a first offer at the brief's budget or her minimum, whichever is higher, and tells the brand. Nothing is agreed until both sides approve the terms. Here it stays in this app.</p>
      <p>Held-back briefs never reach her, and each says why: a blocker such as a budget under half her price, or a brand with disputes, is never just a low score. When Glow Co.'s brief has come in, it shows at the top as the offer it became, with its payment plan. The links on top go to Requests, Challenges, Collectives and Brands, as in the MVP.</p>`,
    plan: ["F8", "G6.5", "R5", "K4"],
    rules: ["Every suggestion says why", "Score parts add up to the score", "Blockers are shown with their reason, never hidden as a low score", "Nothing is sent to a brand without the creator's yes", "Each brief says who can see it"],
  });

  // =====================================================================================
  // Requests (the MVP's /requests): typed asks from brands, short of a funded deal
  // =====================================================================================
  EV.copy.add({
    "app.c.rq.h1": "Requests",
    "app.c.rq.lead": "Asks from brands, short of a funded deal. Each one closes after 7 days without a reply.",
    "app.c.rq.t.paid_collab": "Paid collab", "app.c.rq.t.seeding": "Product seeding", "app.c.rq.t.event": "Event or appearance", "app.c.rq.t.feedback_call": "Paid feedback call", "app.c.rq.t.licence": "Content licence",
    "app.c.rq.st.new": "New", "app.c.rq.st.replied": "Replied", "app.c.rq.st.expired": "Expired",
    "app.c.rq.open": "Waiting for you", "app.c.rq.past": "Answered and closed",
    "app.c.rq.from": "From {brand} · {at}",
    "app.c.rq.closes": "Closes in {n} days", "app.c.rq.closes1": "Closes tomorrow",
    "app.c.rq.link": "Reply link", "app.c.rq.linkV": "Opens without sign-in, valid for 14 days. It came in the request's email too.",
    "app.c.rq.remind": "Reminder", "app.c.rq.remindV": "EVRA reminds you once, on day 6. On day 7 the request closes with a polite note to the brand.",
    "app.c.rq.reminded": "EVRA reminded you today, once. It closes tomorrow if you don't reply.",
    "app.c.rq.accept": "Accept", "app.c.rq.decline": "Decline",
    "app.c.rq.acceptToast": "Accepted. The brand hears it at once.",
    "app.c.rq.declineToast": "Declined. Thanks for letting them know.",
    "app.c.rq.ans.accept": "You accepted.", "app.c.rq.ans.decline": "You declined.",
    "app.c.rq.ans.expired": "Closed after 7 days with no reply. The brand got a polite note.",
    "app.c.rq.dealNote": "A paid collab you accept opens a deal room: the money is locked before you post, as always.",
    "app.c.rq.declineNote": "If you decline, brands see a reason only once 3 or more creators give it, and never your name.",
    "app.c.rq.empty": "No requests waiting. Brands find you through your kit.",
  });
  // Typed requests from brands (made up). Answered ones carry how fast she replied: that feeds Quick to respond.
  const REQ_TYPES = [["paid_collab", true], ["seeding", true], ["event", false], ["feedback_call", true], ["licence", false]]; // the MVP's types; on = open on her kit
  const REQUESTS = [
    { id: "brew", brand: "Brew Bros Coffee", type: "paid_collab", ask: "Your rate for 1 Reel?", text: "We're opening our first Mumbai café in November. One morning-routine Reel, posted in the first week. What's your rate?", at: "Today, 08:15", age: 1, status: "new", token: "q7Rk2Wd" },
    { id: "lumi", brand: "Lumi Skin Lab", type: "seeding", ask: "Can we send you our night serum?", text: "No obligation to post. We'd love your honest take on it.", at: "Fri 23 Oct", age: 6, status: "new", token: "q2Hn8Lp" },
    { id: "spice", brand: "Spice Route Foods", type: "event", ask: "Diwali tasting in Bandra, Sun 8 Nov?", at: "Mon 26 Oct", status: "replied", answer: "accept", hours: 3 },
    { id: "sahara", brand: "Sahara Studio", type: "licence", ask: "Can we show your monsoon-look Reel in our stores?", at: "Thu 22 Oct", status: "replied", answer: "decline", hours: 5 },
    { id: "nimbus", brand: "Nimbus", type: "feedback_call", ask: "A 20-minute call about our skin diary app?", at: "Mon 19 Oct", status: "expired" },
  ];
  // "Quick to respond" (the MVP's responseBadge): the median first reply over her answered requests is under 24 hours.
  function quick() {
    const h = REQUESTS.filter((r) => r.hours != null).map((r) => r.hours).sort((a, b) => a - b);
    const mid = Math.floor(h.length / 2), median = h.length % 2 ? h[mid] : (h[mid - 1] + h[mid]) / 2;
    return { quick: h.length > 0 && median < 24, h: median, n: h.length };
  }
  const RQTONE = { new: "violet", replied: "ok", expired: "" };
  function requestRow(r) {
    const answer = ui.req[r.id] || r.answer, st = ui.req[r.id] ? "replied" : r.status, left = 7 - (r.age || 0);
    const head = `<div class="a-spread"><strong>${T(`app.c.rq.t.${r.type}`)}</strong><span class="a-row">${badge(T(`app.c.rq.st.${st}`), RQTONE[st])}${st === "new" ? badge(T(left <= 1 ? "app.c.rq.closes1" : "app.c.rq.closes", { n: left }), "warn") : ""}</span></div>${p(T("app.c.rq.from", { brand: r.brand, at: r.at }), "a-tiny a-muted")}<p style="margin:0"><strong>${esc(r.ask)}</strong>${r.text ? ` ${esc(r.text)}` : ""}</p>`;
    if (st !== "new") return `<li style="display:grid;gap:6px;justify-content:stretch" data-req="${r.id}">${head}${p(T(answer ? `app.c.rq.ans.${answer}` : "app.c.rq.ans.expired"), "a-small")}</li>`;
    return `<li style="display:grid;gap:6px;justify-content:stretch" data-req="${r.id}">${head}
      ${kv([[T("app.c.rq.link"), `<code dir="ltr" style="overflow-wrap:anywhere">${esc(`https://evra.world/q/${r.token}`)}</code><br><span class="a-tiny a-muted" style="font-weight:400">${T("app.c.rq.linkV")}</span>`], [T("app.c.rq.remind"), T(left <= 1 ? "app.c.rq.reminded" : "app.c.rq.remindV")]])}
      ${p(T(r.type === "paid_collab" ? "app.c.rq.dealNote" : "app.c.rq.declineNote"), "a-tiny a-muted")}
      <div class="a-row">${btn(T("app.c.rq.accept"), `data-act="req" data-v="${r.id}:accept" aria-label="${T("app.c.rq.accept")}: ${esc(r.brand)}"`, "")}${btn(T("app.c.rq.decline"), `data-act="req" data-v="${r.id}:decline" aria-label="${T("app.c.rq.decline")}: ${esc(r.brand)}"`)}</div>
    </li>`;
  }
  screen("creator/requests", {
    title: "Requests", section: "Work", icon: I.requests,
    render() {
      const open = REQUESTS.filter((r) => !ui.req[r.id] && r.status === "new"), past = REQUESTS.filter((r) => !open.includes(r)), q = quick();
      return `${top(T("app.c.rq.h1"), T("app.c.rq.lead"), ["B1", "R4", "G1.3"])}
        ${q.quick ? `<p class="a-row" style="margin:0">${badge(T("app.c.kit.quick"), "ok")}<span class="a-tiny a-muted">${T("app.c.kit.quickWhy", q)}</span></p>` : ""}
        ${card("c-rqopen", T("app.c.rq.open"), ["B1", "R4"], `<div aria-live="polite">${list(open.map(requestRow), T("app.c.rq.empty"))}</div>`)}
        ${card("c-rqpast", T("app.c.rq.past"), ["G1.3"], list(past.map(requestRow), ""))}`;
    },
  }, {
    title: "Requests",
    body: `<p>Mirrors the MVP's Requests (<code>madeline/app/(app)/requests</code>, with <code>lib/requests</code> and the reminder job in <code>lib/jobs/requests.ts</code>): typed asks a brand sends from her kit's request menu, short of a funded deal. The types are the MVP's: a paid collab ("Your rate for 1 Reel?"), product seeding, an event or appearance, a paid feedback call, a content licence.</p>
      <p>Each request has a <strong>reply link</strong> that opens without sign-in for 14 days (it also arrives by email), and a <strong>reminder</strong>: EVRA reminds her once on day 6, and on day 7 the request closes with a polite note to the brand, so nobody waits forever and nobody is nagged. Statuses are New, Replied and Expired.</p>
      <p>Accept and Decline stay in this app. In the MVP, accepting a paid collab opens a deal room, where the money is locked before she posts; a decline reason reaches brands only once 3 or more creators give it, and never with her name. The "Quick to respond" badge is the MVP's: the median first reply over her answered requests is under 24 hours, computed here from the fixtures.</p>`,
    plan: ["B1", "R4", "G1.3"],
    rules: ["One reminder, on day 6; closed on day 7", "Reply links open without sign-in and expire", "Decline reasons are shown only in aggregate", "The badge is computed, never claimed"],
  });

  // =====================================================================================
  // Challenges (the MVP's /challenges): a set price per approved video
  // =====================================================================================
  EV.copy.add({
    "app.c.ch.h1": "Bounties and challenges",
    "app.c.ch.b.off": "Bounties are off, so Evra didn't send you this one. Turn them back on below to get ones like it.",
    "app.c.ch.b.none": "Evra sends you bounties like this one when a brand posts one that fits you.",
    "app.c.ch.b.prefs": "Bounties from Evra", "app.c.ch.b.prefsSub": "Evra sends them where you last talked, at most 3 messages a week.",
    "app.c.ch.b.more": "More like this", "app.c.ch.b.fewer": "Fewer", "app.c.ch.b.stop": "Stop bounties",
    "app.c.ch.b.on": "On", "app.c.ch.b.offShort": "Off", "app.c.ch.b.saved": "Saved. Evra follows this from now on.",
    "app.c.ch.chH": "Challenges",
    "app.c.ch.lead": "A set price for every video a brand approves. Bounties come from Evra when one fits you; challenges are open to everyone.",
    "app.c.ch.per": "per approved video",
    "app.c.ch.slots": "{left} of {slots} slots left",
    "app.c.ch.cap": "You can enter once.",
    "app.c.ch.label": "Link to your video",
    "app.c.ch.hint": "A public link to the video you made for this challenge. Filled in with a made-up link for the demo.",
    "app.c.ch.btn": "Send a video",
    "app.c.ch.sentToast": "Sent. The brand reviews it within 3 days.",
    "app.c.ch.st.review": "In review", "app.c.ch.st.paid": "Approved and paid",
    "app.c.ch.review": "Sent {when}. The brand approves or passes within 3 days. If it's approved, {price} reaches you in seconds.",
    "app.c.ch.paid": "Approved {when}: {price} reached you {secs} seconds later.",
    "app.c.ch.how": "How it works",
    "app.c.ch.how1": "The brand locks the whole budget before anyone makes a video.",
    "app.c.ch.how2": "You make one video and send its link here.",
    "app.c.ch.how3": "The brand approves or passes. An approval pays you in seconds, from the locked money.",
    "app.c.ch.how4": "Your fee is {zero}, either way. The video already exists when it's approved, so there's no kill fee.",
  });
  const CHALLENGES = [
    { id: "brew", brand: "Brew Bros Coffee", title: "Your morning coffee, in 15 seconds", rupees: 2100, slots: 20, left: 12, brief: "A 15 to 30 second vertical video of your morning with a Brew Bros cold brew. Natural light, no voice-over needed.", demo: "https://www.instagram.com/reel/DEMObrewbros/" },
    { id: "spice", brand: "Spice Route Foods", title: "Masala chai, three ways", rupees: 1500, slots: 30, left: 4, brief: "Three ways you drink masala chai, in under 30 seconds.", done: { when: "Tue 27 Oct, 16:40", secs: 6 } },
  ];
  function challengeCard(c) {
    const price = money(rs(c.rupees)), mine = ui.entries[c.id], id = `c-ch-${c.id}`;
    const status = mine ? `${badge(T("app.c.ch.st.review"), "warn")}${p(T("app.c.ch.review", { when: mine.when, price }), "a-small")}`
      : c.done ? `${badge(T("app.c.ch.st.paid"), "ok")}${p(T("app.c.ch.paid", { ...c.done, price }), "a-small")}`
      : `<form class="a-stack" data-form="challenge" data-v="${c.id}" novalidate>
          <label class="a-label" for="${id}">${T("app.c.ch.label")}</label>
          <input class="a-input" id="${id}" name="url" type="url" inputmode="url" autocomplete="off" required maxlength="200" value="${esc(c.demo || "")}" aria-describedby="${id}-hint ${id}-err" style="font-size:16px">
          ${p(T("app.c.ch.hint"), "a-tiny a-muted").replace("<p ", `<p id="${id}-hint" `)}
          <p class="a-err" id="${id}-err" data-err aria-live="assertive" style="margin:0"></p>
          <div><button type="submit" class="a-btn a-btn--violet">${T("app.c.ch.btn")}</button></div>
        </form>`;
    return card(`${id}-h`, `${esc(c.brand)} · ${esc(c.title)}`, ["C6"], `<div class="a-spread"><span><strong class="a-big" style="font-size:24px">${esc(price)}</strong> <span class="a-small a-muted">${T("app.c.ch.per")}</span></span>${badge(T("app.c.ch.slots", c), c.left ? "ok" : "")}</div>
      ${p(esc(c.brief), "a-small")}${p(T("app.c.ch.cap"), "a-tiny a-muted")}<div class="a-stack" style="gap:6px;justify-items:start" aria-live="polite">${status}</div>`);
  }
  screen("creator/challenges", {
    title: "Bounties and challenges", section: "Work", icon: I.challenge,
    render(ctx) {
      const n = ctx.state.creator.notify, on = (k) => (k === "stop" ? !n.bounties : n.bounties && n.freq === k);
      const prefs = card("c-bprefs", `${T("app.c.ch.b.prefs")} ${badge(T(n.bounties ? "app.c.ch.b.on" : "app.c.ch.b.offShort"), n.bounties ? "ok" : "")}`, ["C6", "R4"], `${p(T("app.c.ch.b.prefsSub"))}<div class="a-row">${["more", "fewer", "stop"].map((k) => btn(T(`app.c.ch.b.${k}`), `data-act="bpref" data-v="${k}" aria-pressed="${on(k)}"`)).join("")}</div>`);
      return `${top(T("app.c.ch.h1"), T("app.c.ch.lead"), ["C6", "F8"])}
        <div class="a-grid">${bountyCard(ctx.state, true)}${prefs}</div>
        <h2 class="a-h2">${T("app.c.ch.chH")}</h2>
        <div class="a-grid">${CHALLENGES.map(challengeCard).join("")}</div>
        ${card("c-chhow", T("app.c.ch.how"), ["C6", "G5.4"], bullets([1, 2, 3, 4].map((i) => T(`app.c.ch.how${i}`, vars(ctx.state)))))}`;
    },
  }, {
    title: "Bounties and challenges",
    body: `<p><strong>Bounties</strong> (engine v5): the open bounty from Brew Bros Coffee (a set price per approved Reel, its rules as chips, the deadline and the spots honestly left). Evra sends one only to creators who said yes to bounties, where she last talked; once sent, I'm in sends <code>bounty_join</code>. More like this, Fewer and Stop bounties send the same words as the DM's quick replies (with <code>ch: "app"</code>) while a bounty is waiting, and otherwise save the setting with <code>notify_saved</code>.</p>
      <p><strong>Challenges</strong> mirror the MVP's Challenges (<code>madeline/app/(app)/challenges</code>, <code>lib/challenges.ts</code>): a brand pays a set price for every video it approves, from a budget locked before anyone starts (the price times the slots). Here Brew Bros Coffee pays ₹2,100 per approved video, with 12 of 20 slots left.</p>
      <p>Sara sends a video link (checked like the post link: a real https link, sent once). The entry shows "In review", and the app logs <code>challenge_submitted</code> in the story's event log. In the MVP, approving an entry opens a one-step deal, locks it and releases it at once, so the creator is paid in seconds with a receipt; the earlier Spice Route entry shows that state. There's no kill fee, because the work exists when it's approved. Each creator can enter once.</p>
      <p>The entries are local to this app, and a challenge payout here is a fixture: it doesn't enter Money, which reads only the story's deal.</p>`,
    plan: ["C6", "F8", "G5.4"],
    rules: ["The whole budget is locked before anyone makes a video", "Paid only on approval, in seconds", "No creator fee and no kill fee", "One entry per creator"],
  });

  // =====================================================================================
  // Collectives (the MVP's /collectives): groups that get booked together
  // =====================================================================================
  EV.copy.add({
    "app.c.co.h1": "Collectives",
    "app.c.co.lead": "Private groups where creators share rates, ask questions and get booked together.",
    "app.c.co.mine": "Your collectives",
    "app.c.co.members": "{n} members",
    "app.c.co.role.member": "Member",
    "app.c.co.k.city": "City", "app.c.co.k.founding": "Founding Creators", "app.c.co.k.ugc": "UGC squad", "app.c.co.k.niche": "Niche",
    "app.c.co.private": "The member list is private unless members agree.",
    "app.c.co.briefs": "Briefs sent to your collectives",
    "app.c.co.to": "To {name} · {work} · {budget} each",
    "app.c.co.left": "{left} of {slots} places left",
    "app.c.co.sent": "Interest sent. {brand} picks from the members who said yes, and you're booked only on your own yes to the terms.",
    "app.c.co.how": "How booking works",
    "app.c.co.how1": "A brand sends one brief to a whole collective. Only active members see it.",
    "app.c.co.how2": "Members who want it say I'm interested. Nobody is put forward without their own yes.",
    "app.c.co.how3": "Each booked creator gets her own deal: her own terms and her own locked money, paid on approval.",
    "app.c.co.how4": "The collective takes no cut of anyone's pay.",
    "app.c.co.discover": "Discover",
    "app.c.co.join": "Ask to join", "app.c.co.joined": "Join request sent",
    "app.c.co.joinHint": "The owner or a moderator approves new members.",
  });
  const COLLECTIVES = [
    { id: "mumbai", name: "Mumbai Beauty Creators", kind: "city", members: 48, about: "Beauty and skincare creators in Mumbai: rate checks, brand questions, group bookings." },
    { id: "founding", name: "Founding Creators", kind: "founding", members: 63, about: "The first 100 creators on EVRA. First-look briefs reach you 24 hours before everyone else." },
  ];
  const COLL_OTHERS = [
    { id: "gulfugc", name: "Gulf UGC Squad", kind: "ugc", members: 22, about: "UGC creators making product videos for Gulf brands." },
    { id: "skin", name: "Skincare Explained", kind: "niche", members: 31, about: "Creators who explain ingredients simply." },
  ];
  const COLL_BRIEFS = [
    { id: "lumi", brand: "Lumi Skin Lab", title: "Night serum for humid cities", to: "mumbai", work: "1 Reel", rupees: 30000, slots: 5, left: 3 },
    { id: "sahara", brand: "Sahara Studio", title: "Winter looks: one shoot, four creators", to: "founding", work: "1 Reel + 2 Stories", rupees: 42000, slots: 4, left: 4 },
  ];
  const groupRow = (g, extra) => `<li style="display:grid;gap:4px;justify-content:stretch" data-group="${g.id}"><div class="a-spread"><strong>${esc(g.name)}</strong><span class="a-row">${badge(T(`app.c.co.k.${g.kind}`))}${extra}</span></div>${p(`${T("app.c.co.members", { n: g.members })} · ${esc(g.about)}`)}</li>`;
  screen("creator/collectives", {
    title: "Collectives", section: "Work", icon: I.collective,
    render() {
      const briefs = COLL_BRIEFS.map((b) => {
        const sent = !!ui.saved[`i-co-${b.id}`], to = COLLECTIVES.find((g) => g.id === b.to);
        return `<li style="display:grid;gap:6px;justify-content:stretch" data-cbrief="${b.id}"><div class="a-spread"><strong>${esc(b.brand)} · ${esc(b.title)}</strong>${badge(T("app.c.co.left", b), "ok")}</div>
          ${p(T("app.c.co.to", { name: to.name, work: b.work, budget: money(rs(b.rupees)) }), "a-small")}
          ${sent ? `<p class="a-note a-note--ok" style="margin:0" role="status">${T("app.c.co.sent", b)}</p>` : `<div>${btn(T("app.c.work.interested"), `data-act="interest" data-v="co-${b.id}" aria-label="${T("app.c.work.interested")}: ${esc(b.brand)}"`, "")}</div>`}</li>`;
      });
      const others = COLL_OTHERS.map((g) => {
        const asked = !!ui.saved[`j-${g.id}`];
        return groupRow(g, "").replace("</li>", `<div>${btn(T(asked ? "app.c.co.joined" : "app.c.co.join"), `data-act="save" data-v="j-${g.id}" aria-pressed="${asked}" aria-label="${T(asked ? "app.c.co.joined" : "app.c.co.join")}: ${esc(g.name)}"`, "a-btn--ghost a-btn--sm")}</div></li>`);
      });
      return `${top(T("app.c.co.h1"), T("app.c.co.lead"), ["K6", "F8"])}
        <div class="a-grid">
          ${card("c-comine", T("app.c.co.mine"), ["K6"], `${list(COLLECTIVES.map((g) => groupRow(g, badge(T("app.c.co.role.member"), "ok"))), "")}${p(T("app.c.co.private"), "a-tiny a-muted")}`)}
          ${card("c-cohow", T("app.c.co.how"), ["K6", "G1.7"], bullets([1, 2, 3, 4].map((i) => T(`app.c.co.how${i}`))))}
        </div>
        ${card("c-cobriefs", T("app.c.co.briefs"), ["F8", "K4"], `<div aria-live="polite">${list(briefs, "")}</div>`)}
        ${card("c-coother", T("app.c.co.discover"), ["K6"], `${p(T("app.c.co.joinHint"))}${list(others, "")}`)}`;
    },
  }, {
    title: "Collectives",
    body: `<p>Mirrors the MVP's Collectives (<code>madeline/app/(app)/collectives</code>): private groups where creators share rates, ask questions and get booked together. Sara is a member of two (a city group, Mumbai Beauty Creators, and Founding Creators); others can be discovered, and the owner or a moderator approves a join request.</p>
      <p><strong>Briefs sent to a collective</strong> are the MVP's "collective only" briefs: only active members see them. She says I'm interested, as on Find work.</p>
      <p><strong>How booking works</strong>: one brief to the whole group; nobody is put forward without her own yes; each booked creator gets her own deal with her own terms and locked money, paid on approval; the collective takes no cut. Member lists stay private unless members agree (the MVP's default).</p>
      <p>Interest and join requests stay in this app. The group feed, pinned posts and moderation from the MVP are left out at this size.</p>`,
    plan: ["K6", "F8", "K4"],
    rules: ["Only members see collective-only briefs", "Nobody is booked without their own yes", "Each creator gets her own deal and locked money", "Member lists are private by default"],
  });

  // =====================================================================================
  // Media kit (F10, U6)
  // =====================================================================================
  EV.copy.add({
    "app.c.kit.h1": "Media kit",
    "app.c.kit.lead": "The page brands see before they offer: your stats, where each number comes from, and your rates.",
    "app.c.kit.steps": "Your kit, live in 3 steps",
    "app.c.kit.s.basics": "Finish setup", "app.c.kit.s.basicsV": "Your niches, what you make and your minimum.",
    "app.c.kit.s.social": "Connect Instagram", "app.c.kit.s.socialV": "Brands see checked numbers, never screenshots.",
    "app.c.kit.s.live": "Your kit is live", "app.c.kit.s.liveV": "evra.world/@{handle}",
    "app.c.kit.open": "Open your public kit",
    "app.c.kit.notLive": "Your kit goes live once setup is done.",
    "app.c.kit.stats": "Stats, and where each number comes from",
    "app.c.kit.statsNote": "Connected numbers come from the platform. Self-reported ones are typed by you, and brands see that label.",
    "app.c.kit.src.connected": "Connected", "app.c.kit.src.self": "Self-reported",
    "app.c.kit.stat.igFollowers": "Instagram followers", "app.c.kit.stat.reelViews": "Average Reel views", "app.c.kit.stat.engagement": "Engagement", "app.c.kit.stat.audience": "Audience", "app.c.kit.stat.xFollowers": "X followers",
    "app.c.kit.rates": "Rate card",
    "app.c.kit.r.reel": "Instagram Reel, 30–45 seconds", "app.c.kit.r.story": "Instagram Story", "app.c.kit.r.pack": "Package: 1 Reel + 3 Stories",
    "app.c.kit.min": "Your minimum: {min}. Evra counters anything below it.",
    "app.c.kit.ratings": "Ratings",
    "app.c.kit.new": "New on EVRA: {n} of 5 paid deals. Ratings and badges show after 5, so brands see real records only.",
    "app.c.kit.quick": "Quick to respond",
    "app.c.kit.quickWhy": "Your median first reply over your last {n} requests: {h} hours. Brands see this badge on your kit while it stays under 24 hours.",
    "app.c.kit.menu": "Request menu",
    "app.c.kit.menuSub": "What brands can ask you for from your kit, short of a funded deal. Each request reaches you in Requests with a reply link.",
    "app.c.kit.menuNote": "Prototype: these switches stay in this app.",
    "app.c.kit.openRequests": "Open Requests",
  });
  // Instagram numbers count only once she connected it (state.creator.ig); X followers are hers to type, and labelled so.
  const kitStats = (ig) => [...(ig ? [["igFollowers", ig.followers.toLocaleString("en-IN"), "connected"], ["reelViews", "41,800", "connected"], ["engagement", `${D.creator.engagementPct}%`, "connected"], ["audience", "38% in Mumbai, 64% aged 18–34", "connected"]] : []), ["xFollowers", D.creator.followers.x.toLocaleString("en-IN"), "self"]];
  EV.copy.add({ "app.c.proof.ig": "Instagram ✓ {n}", "app.c.proof.igHidden": "Instagram ✓ {n} · hidden from brands", "app.c.proof.none": "Instagram not connected", "app.c.proof.connect": "Connect Instagram" });
  // The proof badge wherever her stats show: checked numbers only, never a claim.
  const proof = (s) => { const ig = s.creator.ig; return ig ? badge(T(ig.show ? "app.c.proof.ig" : "app.c.proof.igHidden", { n: compact(ig.followers) }), ig.show ? "ok" : "") : badge(T("app.c.proof.none")); };
  screen("creator/kit", {
    title: "Media kit", section: "Work", icon: I.kit,
    render(ctx) {
      const s = ctx.state, v = vars(s), live = has(s.log, "setup_done") || s.creator.setup.done;
      const st = [["basics", live], ["social", !!s.creator.ig], ["live", live]];
      const next = st.findIndex(([, ok]) => !ok);
      const q = quick();
      const menu = REQ_TYPES.map(([k, on]) => toggle(`data-pref="open-${k}"`, T(`app.c.rq.t.${k}`), ui.prefs[`open-${k}`] ?? on)).join("");
      return `${top(T("app.c.kit.h1"), T("app.c.kit.lead"), ["F10", "U6"])}
        ${q.quick ? `<p class="a-row" style="margin:0">${badge(T("app.c.kit.quick"), "ok")}<span class="a-tiny a-muted">${T("app.c.kit.quickWhy", q)}</span></p>` : ""}
        ${card("c-ksteps", T("app.c.kit.steps"), ["U6"], `<ol class="a-list">${st.map(([id, ok], i) => `<li style="align-items:flex-start"><div class="a-stack" style="gap:2px;min-width:0"><strong>${T(`app.c.kit.s.${id}`)}</strong>${p(T(`app.c.kit.s.${id}V`, v))}</div>${ok ? badge(T("app.c.done"), "ok") : i === next ? badge(T("app.c.next"), "violet") : ""}</li>`).join("")}</ol>
          ${live ? "" : p(T("app.c.kit.notLive"))}<div>${btn(T("app.c.kit.open"), 'data-act="kit"', "a-btn--violet")}</div>`)}
        <div class="a-grid">
          ${card("c-kstats", T("app.c.kit.stats"), ["F10"], `<div class="a-row">${proof(s)}${s.creator.ig ? "" : btn(T("app.c.proof.connect"), 'data-act="instagram"', "a-btn--ghost a-btn--sm")}</div>${p(T("app.c.kit.statsNote"))}<ul class="a-list">${kitStats(s.creator.ig).map(([k, val, src]) => `<li><div class="a-stack" style="gap:2px;min-width:0"><span class="a-small a-muted">${T(`app.c.kit.stat.${k}`)}</span><strong>${esc(val)}</strong></div>${badge(T(`app.c.kit.src.${src}`), src === "connected" ? "ok" : "warn")}</li>`).join("")}</ul>`)}
          ${card("c-krates", T("app.c.kit.rates"), ["G8.4"], `<ul class="a-list">${[["reel", RC.reel], ["story", RC.story], ["pack", D.deal.amountCents]].map(([k, c]) => `<li><span>${T(`app.c.kit.r.${k}`)}</span><strong style="font-variant-numeric:tabular-nums">${esc(money(c))}</strong></li>`).join("")}</ul>${p(T("app.c.kit.min", v))}`)}
        </div>
        <div class="a-grid">
          ${card("c-kmenu", T("app.c.kit.menu"), ["F10", "B1"], `${p(T("app.c.kit.menuSub"))}<div class="a-stack" style="gap:0">${menu}</div>${p(T("app.c.kit.menuNote"), "a-tiny a-muted")}<div>${btn(T("app.c.kit.openRequests"), 'data-route="creator/requests"')}</div>`)}
          ${card("c-kratings", T("app.c.kit.ratings"), ["R5"], p(T("app.c.kit.new", { n: s.creator.payouts })))}
        </div>`;
    },
  }, {
    title: "Media kit",
    body: `<p>The page brands see before they offer, as on the MVP's public kit at <code>/@handle</code> (<code>madeline/app/(public)/kit/[handle]</code>, edited from <code>/me</code>). Three steps make it live (U6): answer the setup (in the app or in X, wherever she is), connect Instagram, and the kit is live at evra.world/@sara_creates. Both steps tick from the story state: Instagram only once <code>state.creator.ig</code> exists, and the proof badge says "Instagram ✓ 32.4k" only then, else "Instagram not connected".</p>
      <p>Every stat carries its source: Connected (read from the platform) or Self-reported (typed by Sara, and shown to brands with that label). The rate card shows her prices and the minimum the agent counters below. Ratings and badges wait for 5 paid deals; until then the kit says New on EVRA, so brands only ever see real records.</p>
      <p><strong>Request menu.</strong> What brands can ask her for from the kit, short of a funded deal: a paid collab, product seeding, an event, a paid feedback call or a content licence (the MVP's request types). She picks which are open; each request lands in Requests with a reply link.</p>
      <p><strong>Quick to respond.</strong> The MVP's badge: the median first reply over her last 10 answered requests is under 24 hours. Here it's computed from the Requests fixtures, and it shows on her kit for brands.</p>`,
    plan: ["F10", "U6", "R5", "G8.4", "B1"],
    rules: ["Self-reported numbers are labelled for brands", "No badge before 5 paid deals", "Proof is real or labelled", "The Quick to respond badge is computed, never claimed"],
  });

  // =====================================================================================
  // Brands you've worked with (F14) and Insights (F13, C5)
  // =====================================================================================
  EV.copy.add({
    "app.c.brands.h1": "Brands you've worked with",
    "app.c.brands.lead": "Who you worked with, what they paid and how fast.",
    "app.c.brands.sum": "So far",
    "app.c.brands.earned": "Paid to you", "app.c.brands.repeat": "Repeat brands", "app.c.brands.speed": "Approval to paid",
    "app.c.brands.speedV": "{n} min",
    "app.c.brands.dash": "None yet",
    "app.c.brands.none": "No brands yet. They show here once a deal is agreed.",
    "app.c.brands.list": "Brands",
    "app.c.brands.stats": "{deals} agreed · {earned} paid",
    "app.c.brands.record": "Locked the money before you posted, every time.",
    "app.c.brands.repeatBadge": "Repeat",
    "app.c.brands.more": "Ask Evra for more work",
  });
  screen("creator/brands", {
    title: "Brands", section: "Work", icon: I.brands,
    render(ctx) {
      const s = ctx.state, rows = dealRows(s).filter((r) => has(r.seg.events, "offer_yes", (d) => d.by === "creator")), pays = payouts(s);
      const earned = pays.reduce((a, x) => a + x.cents, 0);
      const mins = pays.map((x) => {
        const a = x.seg.events.find((e) => e.name === "approved"), b = x.seg.events.find((e) => e.name === "received");
        return a && b ? (b.day - a.day) * 1440 + (b.time - a.time) : null;
      }).filter((n) => n != null);
      const head = `${top(T("app.c.brands.h1"), T("app.c.brands.lead"), ["F14"])}`;
      if (!rows.length) return `${head}<section class="a-card a-empty">${p(T("app.c.brands.none"))}</section>`;
      return `${head}
        ${card("c-bsum", T("app.c.brands.sum"), ["R5"], kv([[T("app.c.brands.earned"), esc(money(earned))], [T("app.c.brands.repeat"), esc(String(rows.length > 1 ? 1 : 0))], [T("app.c.brands.speed"), mins.length ? T("app.c.brands.speedV", { n: mins[mins.length - 1] }) : T("app.c.brands.dash")]]))}
        ${card("c-blist", T("app.c.brands.list"), ["F14"], `<ul class="a-list"><li style="flex-wrap:wrap;align-items:flex-start"><span class="a-avatar" aria-hidden="true">${esc(EV.initials(D.brand.name))}</span>
          <div class="a-stack" style="gap:2px;flex:1 1 180px;min-width:0"><strong>${esc(D.brand.name)} ${rows.length > 1 ? badge(T("app.c.brands.repeatBadge"), "violet") : ""}</strong>${p(`${esc((D.brands.find((b) => b.key === D.brand.key) || D.brand).category)} · ${esc(D.brand.city)}`)}${p(T("app.c.brands.stats", { deals: rows.length, earned: money(earned) }), "a-small")}${p(T("app.c.brands.record"), "a-small")}</div>
          ${xBtn(T("app.c.brands.more"))}</li></ul>`)}`;
    },
  }, {
    title: "Brands you've worked with",
    body: `<p>Every brand Sara has agreed a deal with, from the story: how many deals, what was paid, and how long approval took to turn into a payout. In the story that's only Glow Co.; after the second deal it carries a Repeat badge.</p>
      <p>The payment record is EVRA's own data (locked before posting, minutes from approval to paid), never X data. "Ask @evra for more work" opens the X DMs, because offers come through @evra.</p>`,
    plan: ["F14", "R5"],
    rules: ["Records come from EVRA's own deals", "Every number traces back to a deal"],
  });

  EV.copy.add({
    "app.c.ins.h1": "Insights",
    "app.c.ins.lead": "One date range for every card, and each number says where it comes from.",
    "app.c.ins.range": "Date range",
    "app.c.ins.r": "{n} days",
    "app.c.ins.cards": "Your numbers",
    "app.c.ins.earn": "Earnings", "app.c.ins.earnPaid": "{paid} paid", "app.c.ins.earnLocked": "{locked} locked or ready", "app.c.ins.earnNone": "Nothing yet",
    "app.c.ins.earnSrc": "Source: your EVRA deals, since you joined.",
    "app.c.ins.views": "Views", "app.c.ins.viewsSrc": "Source: Instagram, connected. Synced today.",
    "app.c.ins.eng": "Engagement", "app.c.ins.engSrc": "Source: Instagram, connected.",
    "app.c.ins.offers": "Offers", "app.c.ins.offersV": "{n} received · {a} answered",
    "app.c.ins.offersSrc": "Source: your chat with @evra.",
    "app.c.ins.pay": "What creators like you get paid",
    "app.c.ins.paySub": "For one Reel, from {sample} paid deals by beauty creators in {city}.",
    "app.c.ins.bar": "Your Reel rate {rate} sits between {low} and {high}.",
    "app.c.ins.low": "Low", "app.c.ins.you": "Your Reel rate", "app.c.ins.min": "Your minimum", "app.c.ins.high": "High",
    "app.c.ins.ask": "Ask EVRA",
    "app.c.ins.report": "Report", "app.c.ins.sources": "Sources", "app.c.ins.stepsH": "Steps",
    "app.c.ins.q1": "How much have I made from brand deals?",
    "app.c.ins.a1": "{paid} paid to you so far, plus {locked} locked or waiting for you to collect.",
    "app.c.ins.a1paid": "{paid} paid to you so far. Nothing is locked or waiting right now.",
    "app.c.ins.a1locked": "Nothing paid yet. {locked} is locked or waiting for you to collect.",
    "app.c.ins.a1none": "Nothing yet. Your first deal shows here once a brand agrees and locks the money.",
    "app.c.ins.s1": "Your payouts and receipts", "app.c.ins.s1b": "Your live deal with {brand}",
    "app.c.ins.st1": "Read your payouts", "app.c.ins.st1b": "Added them up in rupees", "app.c.ins.st1c": "Checked for money locked and waiting",
    "app.c.ins.q2": "Is {offer} for a Reel from Spice Route Foods fair?",
    "app.c.ins.a2": "It's inside what creators like you got ({low}–{high} in {sample} deals), but {pct}% under your Reel rate of {rate}. Asking for your rate is reasonable.",
    "app.c.ins.s2": "Inbox: Spice Route Foods, Instagram DM", "app.c.ins.s2b": "Your rate card", "app.c.ins.s2c": "{sample} paid EVRA deals by creators like you",
    "app.c.ins.st2": "Found the offer in your inbox", "app.c.ins.st2b": "Compared it with your rate card", "app.c.ins.st2c": "Compared it with paid deals by creators like you",
  });
  const RANGES = { 7: [21300, "5.1%"], 30: [96400, "4.8%"], 90: [241000, "4.6%"] }; // made-up Instagram numbers
  function answer(id, q, report, sources, stepIds) {
    return `<details><summary style="padding:10px 0;min-height:44px;cursor:pointer"><strong>${q}</strong></summary><div class="a-stack" style="padding-bottom:10px">
      ${kv([[T("app.c.ins.report"), report], [T("app.c.ins.sources"), bullets(sources)], [T("app.c.ins.stepsH"), `<ol class="a-small" style="margin:0;padding-left:18px">${stepIds.map((x) => `<li>${T(x)}</li>`).join("")}</ol>`]])}
    </div></details>`.replace("<details>", `<details data-q="${id}">`);
  }
  screen("creator/insights", {
    title: "Insights", section: "Work", icon: I.insights,
    render(ctx) {
      const s = ctx.state, v = vars(s), [views, eng] = RANGES[ui.range];
      const [locked, ready, paid] = buckets(s).map(([, c]) => c);
      const offers = offersIn(s), answered = answeredIn(s), held = locked + ready; // locked, or released and waiting for her to collect
      const earnLine = [paid && T("app.c.ins.earnPaid", { paid: money(paid) }), held && T("app.c.ins.earnLocked", { locked: money(held) })].filter(Boolean).join(" · ") || T("app.c.ins.earnNone");
      const a1 = paid && held ? "app.c.ins.a1" : paid ? "app.c.ins.a1paid" : held ? "app.c.ins.a1locked" : "app.c.ins.a1none";
      const pct = (c) => Math.round(((c - D.range.lowCents) / (D.range.highCents - D.range.lowCents)) * 100);
      const spice = rs(25000);
      return `${top(T("app.c.ins.h1"), T("app.c.ins.lead"), ["F13", "C5"])}
        ${filters("range", T("app.c.ins.range"), [7, 30, 90].map((n) => [String(n), T("app.c.ins.r", { n })]), ui.range)}
        ${card("c-icards", T("app.c.ins.cards"), ["F13"], `<ul class="a-list">${[
          ["earn", earnLine, "earnSrc"],
          ["views", esc(views.toLocaleString("en-IN")), "viewsSrc"],
          ["eng", esc(eng), "engSrc"],
          ["offers", T("app.c.ins.offersV", { n: offers, a: answered }), "offersSrc"],
        ].map(([k, val, src]) => `<li style="align-items:flex-start"><div class="a-stack" style="gap:2px;min-width:0"><span>${T(`app.c.ins.${k}`)}</span>${p(T(`app.c.ins.${src}`), "a-tiny a-muted")}</div><strong style="font-variant-numeric:tabular-nums;text-align:right">${val}</strong></li>`).join("")}</ul>`)}
        ${card("c-ipay", T("app.c.ins.pay"), ["G1.4"], `${p(T("app.c.ins.paySub", v))}
          <div class="a-meter" role="img" aria-label="${T("app.c.ins.bar", { rate: money(RC.reel), low: v.low, high: v.high })}"><i style="width:${pct(RC.reel)}%"></i></div>
          ${kv([[T("app.c.ins.low"), esc(v.low)], [T("app.c.ins.you"), esc(money(RC.reel))], [T("app.c.ins.min"), esc(v.min)], [T("app.c.ins.high"), esc(v.high)]])}`)}
        ${card("c-iask", T("app.c.ins.ask"), ["F13"], `${answer("earn", T("app.c.ins.q1"), T(a1, { paid: money(paid), locked: money(held) }), [T("app.c.ins.s1"), ...(liveDeal(s) ? [T("app.c.ins.s1b", v)] : [])], ["app.c.ins.st1", "app.c.ins.st1b", "app.c.ins.st1c"])}
          ${answer("fair", T("app.c.ins.q2", { offer: money(spice) }), T("app.c.ins.a2", { ...v, pct: Math.round((1 - spice / RC.reel) * 100), rate: money(RC.reel) }), [T("app.c.ins.s2"), T("app.c.ins.s2b"), T("app.c.ins.s2c", v)], ["app.c.ins.st2", "app.c.ins.st2b", "app.c.ins.st2c"])}`)}`;
    },
  }, {
    title: "Insights",
    body: `<p>Sara's numbers under one date range (7, 30 or 90 days), each card naming its source: her EVRA deals (live from the story), Instagram (connected, demo numbers) or her chat with @evra. Earnings ignore the range and count since she joined, and say so.</p>
      <p>"What creators like you get paid" uses the same range the bot quotes in the DMs (₹25,000–₹45,000 from 41 deals), with her Reel rate and minimum placed on it.</p>
      <p>Ask EVRA answers with a Report, its Sources and the Steps it took (Creator OS plan C5), so every answer can be checked.</p>`,
    plan: ["F13", "G1.4"],
    rules: ["Every metric names its source", "Real numbers only, with sample sizes", "X data never feeds a score"],
  });

  // =====================================================================================
  // Agent (F11, K2)
  // =====================================================================================
  EV.copy.add({
    "app.c.agent.h1": "What Evra knows",
    "app.c.agent.lead": "One Evra, one conversation on X and in the app. It checks offers, counters at your rate and never says yes for you.",
    "app.c.agent.pauseH": "Pause Evra",
    "app.c.agent.pause": "Pause Evra",
    "app.c.agent.pauseHint": "While paused it checks no offers and sends you none. Deals already agreed keep going.",
    "app.c.agent.pausedToast": "Evra is paused.",
    "app.c.agent.resumedToast": "Evra is back on.",
    "app.c.agent.st.on": "On: checking offers for you.",
    "app.c.agent.st.paused": "Paused by you.",
    "app.c.agent.st.auto": "Offers paused because two went unanswered. Message Evra to switch them back on.",
    "app.c.agent.st.stopped": "You sent STOP, so Evra sends you nothing. Send START to Evra to come back.",
    "app.c.agent.st.new": "Evra starts once you finish setup.",
    "app.c.agent.policy": "What Evra does, and never does",
    "app.c.agent.own": "On its own", "app.c.agent.asks": "Only with your yes", "app.c.agent.never": "Never",
    "app.c.agent.own.1": "Checks every offer against your niches and minimum",
    "app.c.agent.own.2": "Counters below your minimum, at your rate card",
    "app.c.agent.own.3": "Pauses offers after two go unanswered",
    "app.c.agent.asks.1": "Saying yes or no to an offer",
    "app.c.agent.asks.2": "Confirming a deal when a brand says yes",
    "app.c.agent.asks.3": "Sending you offer DMs",
    "app.c.agent.never.1": "Says yes for you",
    "app.c.agent.never.2": "Locks, approves or moves money",
    "app.c.agent.never.3": "Asks for bank details in DMs",
    "app.c.agent.never.4": "Posts for you",
    "app.c.agent.extra": "Extra rules",
    "app.c.agent.fixed": "From setup",
    "app.c.agent.x.counter": "Counter anything below my minimum, at my rate card",
    "app.c.agent.x.hold": "Hold back brands I skip, and show why in Find work",
    "app.c.agent.x.intro": "Draft a yes to beauty introductions, for my tap",
    "app.c.agent.x.remind": "Remind me 2 days before a post is due",
    "app.c.agent.x.note": "Prototype: these two switches stay in this app.",
    "app.c.agent.runs": "What Evra did lately",
    "app.c.agent.runsEmpty": "Nothing yet. Evra starts after setup.",
    "app.c.agent.d.done": "Done", "app.c.agent.d.you": "You decided",
    "app.c.agent.run.setup": "Saved your rules from setup.",
    "app.c.agent.run.range": "Showed you what creators like you get, from {sample} deals.",
    "app.c.agent.run.offer": "Checked {brand}'s brief against your rules and sent you the offer.",
    "app.c.agent.run.offerWhy": "{offer} clears your {min} minimum, and it fits your niches.",
    "app.c.agent.run.autoCounter": "Asked {brand} for {rate}, because {offer} is below your {min} minimum.",
    "app.c.agent.run.counter": "Sent your counter at {rate}, with the data behind it.",
    "app.c.agent.run.ignored": "No answer in 2 days, so it offered once more.",
    "app.c.agent.run.ignoredAgain": "No answer again in 2 days.",
    "app.c.agent.run.paused": "Paused your offers after two went unanswered.",
    "app.c.agent.run.checkin": "Asked once whether to change your minimum or niches.",
    "app.c.agent.run.stop": "Stopped every message when you sent STOP.",
    "app.c.agent.run.agentPaused": "You paused Evra.",
    "app.c.agent.run.agentOn": "You switched Evra back on.",
    "app.c.agent.run.mode": "You set Evra to {mode}.",
    // The MVP's three modes (madeline/app/(app)/me: Manual, Copilot, Delegate).
    "app.c.agent.modeH": "How much Evra does for you",
    "app.c.agent.modeLead": "Three modes. In every one, it never says yes for you and never moves money.",
    "app.c.agent.mode.manual": "Manual", "app.c.agent.mode.copilot": "Copilot", "app.c.agent.mode.delegate": "Delegate",
    "app.c.agent.modeHint.manual": "It reads every offer and flags problems. You do everything else.",
    "app.c.agent.modeHint.copilot": "It also drafts counters with the data behind them. Nothing is sent until you tap.",
    "app.c.agent.modeHint.delegate": "It may counter inside your range by itself and decline clear mismatches. Saying yes always takes your tap.",
    "app.c.agent.modeUse": "Use", "app.c.agent.modeOn": "In use",
    "app.c.agent.modeToast": "Evra is on {mode}.",
    "app.c.agent.range": "Your range: it counters up to {range}% above an offer, and never below your {min} minimum.",
    "app.c.agent.dp.counter": "With {brand}'s {offer} offer, Delegate would counter at {to} by itself and wait for their answer.",
    "app.c.agent.dp.counterCapped": "With {brand}'s {offer} offer, Delegate would counter at {to}, the most your range allows (your rate card says {rate}), and wait for their answer.",
    "app.c.agent.dp.wait": "With {brand}'s {offer} offer, Delegate would wait: it already meets your rate, so the yes is yours to give.",
    "app.c.agent.dp.decline": "With {brand}'s {offer} offer, Delegate would decline politely: it's under half your minimum.",
    "app.c.agent.dp.none": "When an offer arrives, this shows what Delegate would do with it.",
    "app.c.agent.neverYes": "Delegate never accepts. Confirming a deal always takes your own YES.",
    "app.c.agent.modeNote": "Prototype: your mode is saved with the story. Evra still asks you before every counter in the chat, whatever the mode.",
  });
  // The MVP's Delegate rule (madeline/lib/deals/agent.ts delegatePlan), decided in code, not by a model: counter
  // inside her range, decline clear mismatches, otherwise wait. There is no branch that says yes for her.
  const MODES = ["manual", "copilot", "delegate"];
  const RANGE_PCT = 15; // the MVP's default counter range
  function delegatePlan(offer, min, wanted, rangePct = RANGE_PCT) {
    if (offer < min * 0.5) return { act: "decline" };
    if (offer >= Math.max(wanted, min)) return { act: "wait" };
    const ceiling = Math.floor(offer * (1 + rangePct / 100));
    const total = Math.min(Math.max(wanted, min, offer), Math.max(ceiling, min));
    return total > offer ? { act: "counter", cents: total, capped: total < wanted } : { act: "wait" };
  }
  const agentMode = (s) => s.log.filter((e) => e.name === "agent_mode" && MODES.includes(e.data.mode)).pop()?.data.mode || "copilot"; // the MVP's default
  const RUNS = {
    setup_done: () => ["setup", "done"],
    first_value_sent: (d) => (d.kind === "rate_range" ? ["range", "done"] : null),
    offer_sent: (d) => (d.below_min ? ["autoCounter", "done"] : ["offer", "done", "offerWhy"]),
    offer_counter: () => ["counter", "you"],
    offer_ignored: (d) => [d.n >= 2 ? "ignoredAgain" : "ignored", "done"],
    offers_paused: () => ["paused", "done"],
    checkin_sent: () => ["checkin", "done"],
    stop: (d) => (d.who === "creator" ? ["stop", "done"] : null),
    agent_paused: (d) => [d.on ? "agentPaused" : "agentOn", "you"],
    agent_mode: (d) => (MODES.includes(d.mode) ? ["mode", "you", null, { mode: EV.t(`app.c.agent.mode.${d.mode}`) }] : null),
  };
  function modeCard(s, v) {
    const mode = agentMode(s), plan = delegatePlan(s.deal.offerCents, minOf(s), D.deal.amountCents);
    const dp = !liveDeal(s) ? "none" : plan.act === "counter" && plan.capped ? "counterCapped" : plan.act;
    return card("c-amode", T("app.c.agent.modeH"), ["F11", "K2"], `${p(T("app.c.agent.modeLead"), "")}
      <ul class="a-list">${MODES.map((m) => `<li style="align-items:flex-start;flex-wrap:wrap" data-mode="${m}"><div class="a-stack" style="gap:2px;flex:1 1 200px;min-width:0"><strong>${T(`app.c.agent.mode.${m}`)}</strong>${p(T(`app.c.agent.modeHint.${m}`))}</div>${btn(T(mode === m ? "app.c.agent.modeOn" : "app.c.agent.modeUse"), `data-act="mode" data-v="${m}" aria-pressed="${mode === m}" aria-label="${T(mode === m ? "app.c.agent.modeOn" : "app.c.agent.modeUse")}: ${T(`app.c.agent.mode.${m}`)}"`, mode === m ? "a-btn--sm" : "a-btn--ghost a-btn--sm")}</li>`).join("")}</ul>
      <div class="a-stack" style="gap:6px" aria-live="polite" data-delegate>${p(T("app.c.agent.range", { ...v, range: RANGE_PCT }), "a-small")}${p(T(`app.c.agent.dp.${dp}`, { ...v, to: money(plan.cents || 0) }), "a-small")}${note(T("app.c.agent.neverYes"), "ok")}</div>
      ${p(T("app.c.agent.modeNote"), "a-tiny a-muted")}`);
  }
  EV.copy.add({
    "app.c.acc.h": "Connected accounts",
    "app.c.acc.x": "X", "app.c.acc.xV": "✓ @{handle} · signed in",
    "app.c.acc.ig": "Instagram", "app.c.acc.igV": "✓ @{ig} · {followers} followers · checked {when}",
    "app.c.acc.igNot": "Not connected. Brands see checked numbers, and views-based pay needs it.",
    "app.c.acc.igBtn": "Connect",
    "app.c.acc.show": "Show to brands", "app.c.acc.showHint": "Off keeps your checked numbers private. Brands then see “Instagram not connected”.",
  });
  function accountsCard(s) {
    const ig = s.creator.ig;
    const igRow = ig
      ? `<div class="a-stack" style="gap:2px;flex:1 1 180px;min-width:0"><strong>${T("app.c.acc.ig")}</strong><span class="a-small">${T("app.c.acc.igV", { ig: ig.handle, followers: ig.followers.toLocaleString("en-IN"), when: EV.when(ig.day, ig.time) })}</span>${toggle(`data-on="igshow"`, T("app.c.acc.show"), ig.show, T("app.c.acc.showHint"))}</div>`
      : `<div class="a-stack" style="gap:2px;flex:1 1 180px;min-width:0"><strong>${T("app.c.acc.ig")}</strong>${p(T("app.c.acc.igNot"))}</div>${btn(T("app.c.acc.igBtn"), 'data-act="instagram"')}`;
    return card("c-acc", T("app.c.acc.h"), ["B4", "F10"], `<ul class="a-list"><li style="flex-wrap:wrap"><div class="a-stack" style="gap:2px;min-width:0"><strong>${T("app.c.acc.x")}</strong><span class="a-small">${T("app.c.acc.xV", { handle: D.creator.handle })}</span></div>${badge(T("app.c.done"), "ok")}</li><li style="flex-wrap:wrap;align-items:flex-start">${igRow}</li></ul>`);
  }
  screen("creator/agent", {
    title: "What Evra knows", section: "You", icon: I.agent,
    render(ctx) {
      const s = ctx.state, c = s.creator, v = vars(s), mine = agentPaused(s);
      const status = c.stopped ? "stopped" : c.paused ? "auto" : mine ? "paused" : c.setup.done ? "on" : "new";
      const runs = s.log.map((e) => [e, RUNS[e.name] && RUNS[e.name](e.data || {})]).filter(([, r]) => r).slice(-6).reverse();
      const policy = ["own", "asks", "never"].map((k) => `<div class="a-stack" style="gap:4px"><strong class="a-small">${T(`app.c.agent.${k}`)}</strong>${bullets([1, 2, 3, 4].filter((i) => EV.copy.has(`app.c.agent.${k}.${i}`)).map((i) => T(`app.c.agent.${k}.${i}`)))}</div>`).join("");
      return `${top(T("app.c.agent.h1"), T("app.c.agent.lead"), ["F11", "G1.7", "K2", "G2.6"])}
        ${EV.kit.memory.html(ctx, "creator")}
        ${modeCard(s, v)}
        ${card("c-apause", T("app.c.agent.pauseH"), ["G7.2"], `${toggle(`data-on="pause" aria-describedby="c-astatus"`, T("app.c.agent.pause"), mine, T("app.c.agent.pauseHint"), c.stopped)}
          <p id="c-astatus" style="margin:0" aria-live="polite">${badge(T(`app.c.agent.st.${status}`), status === "on" ? "ok" : "")}</p>
          ${status === "new" ? `<div>${btn(T("app.c.nx.setup.b"), 'data-route="creator/setup"')}</div>` : status === "auto" || status === "stopped" ? `<div>${btn(T("app.c.nx.stopped.b"), 'data-route="creator/evra"')}</div>` : ""}`)}
        ${accountsCard(s)}
        ${EV.kit.info(EV.t("app.c.agent.policy"), policy)}
        <div class="a-grid">
          ${card("c-aruns", T("app.c.agent.runs"), ["G1.3"], list(runs.map(([e, [id, d, why, own]]) => `<li style="display:grid;gap:4px;justify-content:stretch"><div class="a-spread"><time class="a-tiny a-muted">${esc(EV.when(e.day, e.time))}</time>${badge(T(`app.c.agent.d.${d}`), d === "done" ? "ok" : "")}</div><span>${T(`app.c.agent.run.${id}`, { ...v, ...own })}</span>${why ? p(T("app.c.why", { why: EV.t(`app.c.agent.run.${why}`, v) })) : ""}</li>`), T("app.c.agent.runsEmpty")))}
          ${card("c-aextra", T("app.c.agent.extra"), ["F11"], `<ul class="a-list">${["counter", "hold"].map((k) => `<li><span>${T(`app.c.agent.x.${k}`)}</span>${badge(T("app.c.agent.fixed"))}</li>`).join("")}</ul>
            ${toggle('data-pref="intro"', T("app.c.agent.x.intro"), ui.prefs.intro)}${toggle('data-pref="remind"', T("app.c.agent.x.remind"), ui.prefs.remind)}
            ${p(T("app.c.agent.x.note"), "a-tiny a-muted")}`)}
        </div>`;
    },
    mount(root, ctx) {
      wire(root, ctx);
      EV.kit.memory.mount(root, ctx, "creator");
    },
  }, {
    title: "What Evra knows",
    body: `<p>One Evra, not an agent per person. On top, Evra's two contexts (<code>EV.kit.memory</code>): <strong>Always remember</strong>, the must-follow list with each item's source (setup, Instagram, the chat, the app; Evra asks before saving anything new, and she can add or remove items), and <strong>Chats</strong>, every message on every channel, tagged "Sent on X" or "Sent on App".</p>
      <p><strong>How much Evra does for you</strong>: the MVP's three modes (<code>madeline/app/(app)/me</code>, <code>lib/deals/agent.ts</code>): Manual (reads every offer and flags problems), Copilot (also drafts counters, sent only on her tap; the default) and Delegate (counters inside her range by itself and declines clear mismatches). Delegate <strong>never accepts</strong>: the rule is code (<code>delegatePlan</code>), with no branch that says yes. With Glow Co.'s ₹35,000 it would counter at ₹40,250, the most her 15% range allows, and wait. The mode is saved in the story's log (<code>agent_mode</code>).</p>
      <p><strong>Pause Evra</strong> is recorded in the log (<code>agent_paused</code>); the engine's own pause after two ignored offers shows too, and messaging Evra lifts it.</p>
      <p><strong>Connected accounts</strong>: X (signed in) and Instagram. Connect opens the Instagram link page in the app; once connected it shows the checked handle, followers and when, with a "Show to brands" switch (<code>ig_show</code>). What Evra does on its own, only with her yes, and never sits behind an "i"; below are what Evra did lately (from the log) and the extra rules.</p>`,
    plan: ["F11", "G1.7", "G7.2", "G7.4", "G2.6", "K2", "B4"],
    rules: ["Never says yes for anyone, in any mode", "Delegate counters only inside the creator's range", "Evra asks before saving anything to Always remember", "Every remembered item shows where it came from", "Brands see Instagram numbers only when connected and shown", "No brand can buy priority"],
  });

  // =====================================================================================
  // Invite (F17, G10): only after the first payout
  // =====================================================================================
  EV.copy.add({
    "app.c.inv.h1": "Invite a brand",
    "app.c.inv.gate": "Invites open after your first payout",
    "app.c.inv.gateWhy": "So nobody is asked before EVRA has paid you. Your first payout opens this page.",
    "app.c.inv.lead": "Know a brand that should pay creators this way?",
    "app.c.inv.label": "Your message: edit it, then send it yourself",
    "app.c.inv.text": "Hi! I just got paid for a brand deal through EVRA. The brand locks the money before I post, and I'm paid the moment they approve. If you work with creators, message @evra on X.",
    "app.c.inv.copy": "Copy the message",
    "app.c.inv.terms": "The terms, in full",
    "app.c.inv.t1": "You get 20% of EVRA's fee on every deal by a brand you refer, for life.",
    "app.c.inv.t2": "It depends only on that brand's deals, never on posting. Posting about EVRA earns nothing.",
    "app.c.inv.t3": "Nothing is sent for you. You choose who gets the message.",
    "app.c.inv.cap": "Founding Creator places are capped at 100, because each one is set up by hand. Demo number: 37 left.",
  });
  screen("creator/invite", {
    title: "Invite", section: "Grow", icon: I.invite,
    render(ctx) {
      const s = ctx.state;
      if (!paidOnce(s)) return `${top(T("app.c.inv.h1"), "", ["F17", "G10.1"])}<section class="a-card a-empty"><strong>${T("app.c.inv.gate")}</strong>${p(T("app.c.inv.gateWhy"))}</section>`;
      const text = ui.invite ?? EV.t("app.c.inv.text");
      return `${top(T("app.c.inv.h1"), T("app.c.inv.lead"), ["F17", "G10.2", "G5.7"])}
        ${card("c-imsg", T("app.c.inv.label"), ["G10.2"], `<div class="a-stack" data-copybox><textarea class="a-textarea" id="c-inv" aria-labelledby="c-imsg" data-in="invite" data-copytext rows="5" style="font-size:16px">${esc(text)}</textarea><div>${btn(T("app.c.inv.copy"), 'data-act="copy"', "a-btn--violet")}</div></div>`)}
        ${card("c-iterms", T("app.c.inv.terms"), ["G10.4", "G10.6"], `${bullets([T("app.c.inv.t1"), T("app.c.inv.t2"), T("app.c.inv.t3")])}${ctx.settings?.D11 ?? EV.settings().D11 ? p(T("app.c.inv.cap"), "a-small") : ""}`)}`;
    },
  }, {
    title: "Invite a brand",
    body: `<p>The Founding Creator referral (G10), opened only after Sara's first payout: before that the page explains why it's closed, so nobody is asked before EVRA has paid her.</p>
      <p>One ask, "Know a brand that should pay creators this way?", with editable text she copies and sends herself; nothing is sent for her. The terms are shown once, in full: 20% of EVRA's fee on a referred brand's deals, for life. The reward depends on brand deals, never on posting, so it isn't pay-to-engage under X's rules.</p>
      <p>Scarcity shows only when decision 11 (the Founding cap is real) is on, with the reason; otherwise there is no urgency at all. Creator-to-creator invites from the Page Flows prototype contacted people who never opted in, so they are left out.</p>`,
    plan: ["F17", "G10.1", "G10.2", "G10.4", "G10.5", "G10.6", "G5.7"],
    rules: ["No referral ask before the first payout", "The creator sends it herself", "The reward never depends on posting", "No urgency unless the cap is real"],
  });

  // =====================================================================================
  // Library (F19)
  // =====================================================================================
  EV.copy.add({
    "app.c.lib.h1": "Library",
    "app.c.lib.lead": "Short guides, tools and pay data, kept up to date.",
    "app.c.lib.filter": "Show",
    "app.c.lib.k.all": "All", "app.c.lib.k.tool": "Tools", "app.c.lib.k.guide": "Guides", "app.c.lib.k.pay": "Pay Index",
    "app.c.lib.updated": "Updated {date}",
    "app.c.lib.save": "Save", "app.c.lib.saved": "Saved",
    "app.c.lib.empty": "Nothing saved here yet.",
    "app.c.lib.offer.t": "Offer checker", "app.c.lib.offer.b": "Paste any offer into your chat with @evra. It checks the amount against your rate and against creators like you.",
    "app.c.lib.rate.t": "What should I charge?", "app.c.lib.rate.b": "Reply RATE to @evra for what creators like you got for a Reel, and how many deals that comes from.",
    "app.c.lib.locked.t": "How locked payments work", "app.c.lib.locked.b": "The brand pays first and EVRA holds the money for you. You post, the brand approves, and you're paid. If you don't post by the deadline, it goes back to the brand. You never pay a fee.",
    "app.c.lib.counter.t": "Counter without losing the deal", "app.c.lib.counter.b": "Counter at your rate card, not a random number, and say what's included. One counter is normal, and brands expect it.",
    "app.c.lib.label.t": "Label paid posts in India", "app.c.lib.label.b": "Turn on the paid-partnership label and put #ad near the start of the caption, as ASCI's guidelines ask.",
    "app.c.lib.index.t": "Beauty Reels in {city}", "app.c.lib.index.b": "{low}–{high} for one Reel, from {sample} paid deals by creators with 20k–50k followers.",
  });
  const LIB = [["offer", "tool", "28 Oct 2026"], ["rate", "tool", "28 Oct 2026"], ["locked", "guide", "26 Oct 2026"], ["counter", "guide", "22 Oct 2026"], ["label", "guide", "15 Oct 2026"], ["index", "pay", "28 Oct 2026"]];
  screen("creator/library", {
    title: "Library", section: "Grow", icon: I.library,
    render(ctx) {
      const v = vars(ctx.state);
      const opts = ["all", "tool", "guide", "pay"].map((k) => [k, T(`app.c.lib.k.${k}`), k === "all" ? LIB.length : LIB.filter((x) => x[1] === k).length]);
      const shown = LIB.filter(([, k]) => ui.lib === "all" || k === ui.lib);
      return `${top(T("app.c.lib.h1"), T("app.c.lib.lead"), ["F19"])}
        ${filters("lib", T("app.c.lib.filter"), opts, ui.lib)}
        <section class="a-card" aria-label="${T("app.c.lib.h1")}">${list(shown.map(([id, kind, date]) => {
          const saved = !!ui.saved[`l-${id}`];
          return `<li style="display:block"><details><summary style="padding:10px 0;min-height:44px;cursor:pointer"><strong>${T(`app.c.lib.${id}.t`, v)}</strong> ${badge(T(`app.c.lib.k.${kind}`))} <span class="a-tiny a-muted">${T("app.c.lib.updated", { date })}</span></summary>
            <div class="a-stack" style="padding-bottom:10px">${p(T(`app.c.lib.${id}.b`, v), "")}<div>${btn(T(saved ? "app.c.lib.saved" : "app.c.lib.save"), `data-act="save" data-v="l-${id}" aria-pressed="${saved}"`)}</div></div></details></li>`;
        }), T("app.c.lib.empty"))}</section>`;
    },
  }, {
    title: "Library",
    body: `<p>Short, dated guides, two tools that live in the DM (paste an offer, reply RATE) and the Pay Index line the bot quotes. A kind filter with counts, and Save on each item; saving stays in this app.</p>
      <p>Every item shows when it was last updated, and the pay data names its sample size. The Page Flows prototype's search box is left out at this size.</p>`,
    plan: ["F19"],
    rules: ["Pay data names its sample size", "Every item shows its update date"],
  });

  // =====================================================================================
  // Setup in the app (F1, U6): app users set up here, never sent to X (the founder's direction, 31 Oct)
  // =====================================================================================
  EV.copy.add({
    "app.c.su.title": "Get set up",
    // 1 Welcome
    "app.c.su.w.q": "Meet Evra, EVRA's AI", "app.c.su.w.sub": "Evra finds brand deals that fit you, asks for your rate and gets you paid when the brand approves.",
    "app.c.su.w.b1": "Glow Co. offered ₹25,000 for a Reel.", "app.c.su.w.b2": "Your minimum is ₹30,000, so I asked Glow Co. for ₹30,000.", "app.c.su.w.b3": "Agreed at ₹30,000 · paid on approval",
    "app.c.su.w.consent": "Evra is a bot run by EVRA. It keeps your chat so it can run your deals, and you can send STOP anytime. Privacy: evra.world/privacy",
    "app.c.su.w.btn": "Continue with X",
    // 2 Niches, 3 What you make
    "app.c.su.n.q": "What do you post about?", "app.c.su.n.sub": "Pick all that fit. Evra only sends offers in these.",
    "app.c.su.m.q": "What do you make?", "app.c.su.m.sub": "Pick all that fit.",
    "app.c.su.m.Reel": "Reels", "app.c.su.m.Reel.h": "Short vertical videos", "app.c.su.m.Story": "Stories", "app.c.su.m.Story.h": "24-hour posts, with a link sticker",
    "app.c.su.m.Post": "Posts", "app.c.su.m.Post.h": "Photos and carousels", "app.c.su.m.Video": "Long videos", "app.c.su.m.Video.h": "YouTube or longer Reels",
    // 4 Payoff
    "app.c.su.p.q": "What brands paid creators like you", "app.c.su.p.sub": "For one Reel, from {sample} paid deals by creators with 20k–50k followers.",
    "app.c.su.p.most": "{n} of {sample} deals paid {low}–{high}", "app.c.su.p.chart": "Paid deals for one Reel, by amount. {n} of {sample} paid {low} to {high}.",
    // 5 Minimum
    "app.c.su.r.q": "Your minimum for a Reel", "app.c.su.r.sub": "Evra counters anything below it, and you can change it anytime.", "app.c.su.r.band": "Most paid {low}–{high}", "app.c.su.r.label": "Your minimum for one Reel",
    // 6 Instagram
    "app.c.su.i.q": "Connect Instagram", "app.c.su.i.sub": "Brands see checked numbers, not screenshots. Goals paid on views need it too.",
    "app.c.su.i.reads": "EVRA reads", "app.c.su.i.readsV": "Your followers, and views and likes on posts in a deal",
    "app.c.su.i.never": "EVRA never", "app.c.su.i.neverV": "Posts for you, messages anyone or sees your password",
    "app.c.su.i.btn": "Connect Instagram", "app.c.su.i.done": "Connected: @{ig} · {followers} followers, checked",
    // 7 Meet Evra
    "app.c.su.e.q": "How Evra works for you", "app.c.su.e.sub": "One Evra, on X and in the app. It remembers what you agree on either.",
    "app.c.su.e.b1": "I check every offer against your niches and your minimum.", "app.c.su.e.b2": "I counter anything below your {min}.", "app.c.su.e.b3": "I never say yes for you. A quick yes or no from you is perfect.",
    // 8 Building, then where Evra reaches her
    "app.c.su.b.q": "Building your rate card",
    "app.c.su.b.s1": "Niches matched: {niches}", "app.c.su.b.s2": "{n} brands on EVRA work in your niches", "app.c.su.b.s3": "Range checked: your {min} is {where} {low}–{high}",
    "app.c.su.b.inside": "inside", "app.c.su.b.below": "below", "app.c.su.b.above": "above",
    "app.c.su.c.q": "Where should Evra reach you?",
    "app.c.su.c.x": "X DMs", "app.c.su.c.x.h": "Messages from @evra", "app.c.su.c.app": "App notifications", "app.c.su.c.app.h": "Here, in the EVRA app",
    "app.c.su.c.wa": "WhatsApp", "app.c.su.c.tg": "Telegram", "app.c.su.later": "Later",
    "app.c.su.f.q": "How often?", "app.c.su.f.normal": "Normal", "app.c.su.f.fewer": "Fewer", "app.c.su.f.more": "More",
    "app.c.su.last": "Start with Evra",
    // Done: the summary
    "app.c.su.done.h": "You're set, {first}", "app.c.su.done.line": "Evra checks every offer against these. Change them anytime.",
    "app.c.su.done.niches": "Posts about", "app.c.su.done.makes": "Makes", "app.c.su.done.min": "Minimum for a Reel", "app.c.su.done.ch": "Evra reaches you on", "app.c.su.done.freq": "How often",
    "app.c.su.edit": "Edit", "app.c.su.home": "Go to Home",
  });
  const NICHE_IC = { Beauty: "💄", Skincare: "🧴", Fashion: "👗", Food: "🍜", Fitness: "🏋️", Tech: "💻" };
  const MAKES = [["Reel", "🎬"], ["Story", "⭕"], ["Post", "🖼️"], ["Video", "▶️"]];
  // Which niches each fixture brand's category serves (D.brands), for "N brands work in your niches".
  const CAT_NICHES = { Skincare: ["Beauty", "Skincare"], Café: ["Food"], "Consumer app": ["Tech"], "Packaged food": ["Food"], Fashion: ["Fashion", "Beauty"] };
  // shortcut: made-up deal counts per ₹5k bin that add up to D.range.sample (41); swap for the Pay Index's real bins.
  const RANGE_BINS = [[20, 3], [25, 8], [30, 12], [35, 10], [40, 6], [45, 2]];
  const rupeesOf = (cents) => Math.round((cents * EV.RATES.INR) / 100);
  const inr = (r) => `₹${Math.round(r).toLocaleString("en-IN")}`;
  const lowR = () => Math.round(rupeesOf(D.range.lowCents) / 1000) * 1000, highR = () => Math.round(rupeesOf(D.range.highCents) / 1000) * 1000;
  const inBand = () => RANGE_BINS.filter(([k]) => k * 1000 >= lowR() && k * 1000 < highR()).reduce((a, [, n]) => a + n, 0);
  function rangeChart() {
    const w = 300, h = 130, bw = w / RANGE_BINS.length, max = Math.max(...RANGE_BINS.map(([, n]) => n));
    const label = EV.t("app.c.su.p.chart", { n: inBand(), sample: D.range.sample, low: inr(lowR()), high: inr(highR()) });
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${RANGE_BINS.map(([k, n], i) => {
      const bh = (n / max) * (h - 44), x = i * bw + 6, y = h - 22 - bh, on = k * 1000 >= lowR() && k * 1000 < highR();
      return `<rect x="${x}" y="${y}" width="${bw - 12}" height="${bh}" rx="6" fill="${on ? "#6a1fd0" : "#ddd2ec"}"/><text x="${x + (bw - 12) / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#222">${n}</text><text x="${x + (bw - 12) / 2}" y="${h - 6}" text-anchor="middle" font-size="10.5" fill="#666">₹${k}k</text>`;
    }).join("")}</svg>`;
  }
  // Sample chat bubbles: Evi on the left, the brand as a plain line, the outcome as a system line.
  const bubbles = (rows) => `<ol class="k-thread" style="max-height:none;padding:0">${rows.map(([who, text]) => (who === "sys" ? `<li class="k-sys"><strong>${esc(text)}</strong></li>`
    : `<li class="k-msg k-them"><span class="k-msg-av">${who === "evra" ? EV.evi(26) : `<span class="a-avatar" aria-hidden="true" style="width:26px;height:26px;font-size:10px">${esc(EV.initials(D.brand.name))}</span>`}</span><div class="k-msg-col"><div class="k-bubble">${esc(text)}</div></div></li>`)).join("")}</ol>`;
  const laterOpt = (k) => `<button type="button" class="k-opt" disabled aria-disabled="true" style="opacity:.55;cursor:not-allowed"><span class="k-ol"><strong>${T(`app.c.su.c.${k}`)}</strong><span>${T("app.c.su.later")}</span></span></button>`;

  const SETUP = EV.kit.wizard({
    key: "creator-setup",
    init: (ctx) => {
      const c = ctx.state.creator;
      return { niches: c.setup.niches.filter((n) => D.niches.includes(n)), makes: [...(c.setup.makes || [])], min: c.setup.minCents ? Math.round(rupeesOf(c.setup.minCents) / 1000) * 1000 : 30000, ch: c.setup.done ? c.lastCh : null, freq: c.notify?.freq || "normal" };
    },
    sample: () => ({ niches: ["Beauty", "Skincare"], makes: ["Reel", "Story"], min: 30000, ch: "app", freq: "normal" }),
    lastLabel: EV.t("app.c.su.last"),
    steps: [
      { id: "welcome", noNext: true, html: () => `${EV.evi(64, "Evra")}${EV.kit.q(EV.t("app.c.su.w.q"), EV.t("app.c.su.w.sub"))}
          ${bubbles([["brand", EV.t("app.c.su.w.b1")], ["evra", EV.t("app.c.su.w.b2")], ["sys", EV.t("app.c.su.w.b3")]])}
          <p class="a-tiny a-muted" style="margin:0">${T("app.c.su.w.consent")}</p>
          <div class="k-next"><button type="button" class="a-btn a-btn--violet a-btn--block" data-k-act="join">𝕏 ${T("app.c.su.w.btn")}</button></div>` },
      { id: "niches", ok: (a) => !!a.niches?.length, html: (a) => `${EV.kit.q(EV.t("app.c.su.n.q"), EV.t("app.c.su.n.sub"))}${EV.kit.options("niches", D.niches.map((n) => ({ v: n, label: n, icon: NICHE_IC[n] })), a.niches || [], { multi: true })}` },
      { id: "makes", ok: (a) => !!a.makes?.length, html: (a) => `${EV.kit.q(EV.t("app.c.su.m.q"), EV.t("app.c.su.m.sub"))}${EV.kit.options("makes", MAKES.map(([v, icon]) => ({ v, icon, label: EV.t(`app.c.su.m.${v}`), hint: EV.t(`app.c.su.m.${v}.h`) })), a.makes || [], { multi: true })}` },
      { id: "payoff", html: () => `${EV.kit.q(EV.t("app.c.su.p.q"), EV.t("app.c.su.p.sub", { sample: D.range.sample }))}<div class="a-card">${rangeChart()}<strong style="text-align:center">${T("app.c.su.p.most", { n: inBand(), sample: D.range.sample, low: inr(lowR()), high: inr(highR()) })}</strong></div>` },
      { id: "minimum", fmt: { min: (v) => inr(v) }, html: (a) => `${EV.kit.q(EV.t("app.c.su.r.q"), EV.t("app.c.su.r.sub"))}${EV.kit.ruler("min", { min: 10000, max: 80000, step: 1000, value: a.min ?? 30000, fmt: inr, band: [lowR(), highR()], bandLabel: EV.t("app.c.su.r.band", { low: inr(lowR()), high: inr(highR()) }), label: EV.t("app.c.su.r.label") })}` },
      {
        id: "instagram", ok: (a, ctx) => !!ctx.state.creator.ig,
        get skip() { return EV.state().creator.ig ? null : EV.t("kit.notNow"); },
        html: (a, ctx) => {
          const ig = ctx.state.creator.ig;
          return `${EV.kit.q(EV.t("app.c.su.i.q"), EV.t("app.c.su.i.sub"))}${EV.kit.facts([[EV.t("app.c.su.i.reads"), T("app.c.su.i.readsV")], [EV.t("app.c.su.i.never"), T("app.c.su.i.neverV")]])}
            ${ig ? `<p class="a-note a-note--ok" style="margin:0" role="status">✓ ${T("app.c.su.i.done", { ig: ig.handle, followers: ig.followers.toLocaleString("en-IN") })}</p>` : `<button type="button" class="a-btn a-btn--block" data-k-act="ig">${T("app.c.su.i.btn")}</button>`}`;
        },
      },
      { id: "evra", html: (a) => `${EV.evi(56, "Evra")}${EV.kit.q(EV.t("app.c.su.e.q"), EV.t("app.c.su.e.sub"))}${bubbles([1, 2, 3].map((i) => ["evra", EV.t(`app.c.su.e.b${i}`, { min: inr(a.min ?? 30000) })]))}` },
      {
        id: "reach", ok: (a) => !!a.ch && !!a.freq,
        html: (a) => {
          const where = (a.min ?? 30000) < lowR() ? "below" : (a.min ?? 30000) > highR() ? "above" : "inside";
          const n = D.brands.filter((b) => (CAT_NICHES[b.category] || []).some((x) => (a.niches || []).includes(x))).length;
          const stepsDone = [EV.t("app.c.su.b.s1", { niches: (a.niches || []).join(", ") }), EV.t("app.c.su.b.s2", { n }), EV.t("app.c.su.b.s3", { min: inr(a.min ?? 30000), where: EV.t(`app.c.su.b.${where}`), low: inr(lowR()), high: inr(highR()) })];
          return `<h2 class="a-h2" style="margin:0">${T("app.c.su.b.q")}</h2><ul class="a-list">${stepsDone.map((x) => `<li style="justify-content:flex-start;gap:10px"><span class="a-badge a-badge--ok" aria-hidden="true">✓</span><span>${esc(x)}</span></li>`).join("")}</ul>
            ${EV.kit.q(EV.t("app.c.su.c.q"))}${EV.kit.options("ch", ["x", "app"].map((k) => ({ v: k, label: EV.t(`app.c.su.c.${k}`), hint: EV.t(`app.c.su.c.${k}.h`), icon: k === "x" ? "𝕏" : EV.evi(22) })), a.ch ? [a.ch] : [])}
            <div class="k-opts">${laterOpt("wa")}${laterOpt("tg")}</div>
            <h2 class="a-h2" style="margin:0">${T("app.c.su.f.q")}</h2>${EV.kit.chips("freq", ["normal", "fewer"].map((k) => ({ v: k, label: EV.t(`app.c.su.f.${k}`) })), a.freq ? [a.freq] : [], { multi: false })}`;
        },
      },
    ],
    act(name, ds, ans, ctx) {
      if (name === "join") {
        SETUP.state().i = 1; // move on first: the consent re-renders the app
        ctx.dispatch({ t: "web", a: "app_join", data: { who: "creator" } });
      }
      if (name === "ig") ctx.openLink("instagram", { from: "app" });
    },
    finish(ans, ctx) {
      const edit = !!EV.state().creator.setup.done;
      ui.setupEdit = false;
      SETUP.reset();
      ctx.dispatch({ t: "web", a: "setup_saved", data: { niches: ans.niches, makes: ans.makes, minCents: rs(ans.min ?? 30000), avoid: null, ch: "app", ...(edit ? { edit: true } : {}) } });
      ctx.dispatch({ t: "web", a: "notify_saved", data: { notify: { offers: true, bounties: true, freq: ans.freq || "normal" }, freq: ans.freq || "normal", ch: ans.ch || "app" } });
    },
    doneHtml: (ans) => setupSummary({ niches: ans.niches || [], makes: ans.makes || [], min: inr(ans.min ?? 30000), ch: ans.ch || "app", freq: ans.freq || "normal" }),
  });
  function setupSummary(x, edit = false) {
    const rows = [["niches", esc(x.niches.join(", "))], ["makes", esc(x.makes.map((m) => EV.t(`app.c.su.m.${m}`)).join(", ") || EV.t("app.c.su.m.Reel"))], ["min", esc(x.min)], ["ch", T(CH_NAME[x.ch] || CH_NAME.x)], ["freq", T(`app.c.su.f.${x.freq}`)]];
    return `<div class="k-done">${EV.evi(56, "Evra")}<h1 class="k-q">${T("app.c.su.done.h", { first: D.creator.first })}</h1><p class="k-sub">${T("app.c.su.done.line")}</p></div>
      <section class="a-card">${kv(rows.map(([k, v]) => [T(`app.c.su.done.${k}`), v]))}${edit ? `<div class="a-row">${btn(T("app.c.su.edit"), 'data-act="setupEdit"')}${btn(T("app.c.su.home"), 'data-route="creator/home"')}</div>` : ""}</section>`;
  }
  function setupRender(ctx) {
    const c = ctx.state.creator;
    if (ctx.kitStep != null) return SETUP.render(ctx);
    if (c.setup.done && !ui.setupEdit) return `${setupSummary({ niches: c.setup.niches, makes: c.setup.makes || [], min: inr(rupeesOf(c.setup.minCents)), ch: c.lastCh, freq: c.notify?.freq || "normal" }, true)}<div class="a-row">${tags(["F1", "U6", "G2.1"])}</div>`;
    let html = SETUP.render(ctx);
    const w = SETUP.state();
    if (w && (w.finished || (c.consent && w.i === 0))) { // consent already given (in X or earlier here): start at the first question
      if (w.finished) SETUP.reset();
      else w.i = 1;
      html = SETUP.render(ctx);
    }
    return html;
  }
  const setupDef = (nav) => ({
    title: "Get set up", nav, section: "You", icon: I.home, render: setupRender,
    mount(root, ctx) {
      wire(root, ctx);
      SETUP.mount(root, ctx);
    },
  });
  const setupDoc = {
    title: "Get set up (in the app)",
    body: `<p>App users set up in the app: nothing sends them to X. Eight screens on <code>EV.kit.wizard</code> (one question each, a segmented bar, answer cards, one violet button that stays grey until she picks; answers kept if she leaves): (1) <strong>Welcome</strong>: Evi, a three-bubble sample deal and the consent line (a bot run by EVRA, keeps the chat, STOP anytime, privacy); "Continue with X" sends <code>app_join</code>. Skipped when she already said yes. (2) <strong>Niches</strong> (cards, multi) and (3) <strong>what she makes</strong>. (4) <strong>Payoff</strong>: what brands paid creators like her, as a small chart of the 41 deals, no question. (5) <strong>Minimum</strong> on a ruler (₹10k–₹80k) with the ₹25k–₹45k band. (6) <strong>Instagram</strong>: why, what EVRA reads and never does, the connect link (skippable; ✓ once connected). (7) <strong>Evra as a character</strong>: three bubbles of what it will and won't do. (8) <strong>Building your rate card</strong> with the real checks, then where Evra reaches her (X DMs or app; WhatsApp and Telegram later) and how often.</p>
      <p>Finish sends <code>setup_saved {niches, makes, minCents, avoid: null, ch: "app"}</code> then <code>notify_saved {notify: {offers, bounties}, freq, ch}</code>. Once set up, the screen is a "You're set, Sara" summary with Edit (re-runs with <code>edit: true</code>). <code>creator/onboarding</code> renders the same thing for older links.</p>`,
    plan: ["F1", "U6", "G2.1", "G2.6", "G3.2"],
    rules: ["Consent before anything is kept", "One question per screen, answers kept while she moves around", "Tap instead of type", "Payoff before the money question", "No ID checks or bank details at setup", "WhatsApp and Telegram shown as later, never as working"],
  };
  screen("creator/setup", setupDef(true), setupDoc);
  screen("creator/onboarding", setupDef(false), { ...setupDoc, title: "Get set up (old link)" });

  // =====================================================================================
  // Evra (tab 4): the one conversation, in the app, each message tagged with where it was sent
  // =====================================================================================
  screen("creator/evra", {
    title: "Evra", short: "Evra", tab: 4, icon: EV.evi(22, ""),
    render(ctx) {
      const c = ctx.state.creator;
      const setup = !c.stopped && (!c.consent || !c.setup.done) ? nextCard(ctx.state) : ""; // no chat-only setup here: the setup screens are one tap away
      return `${setup}${EV.kit.chat.html(ctx, "creator")}<div class="a-row">${tags(["B1", "G1.2", "G2.6"])}</div>`;
    },
    mount(root, ctx) {
      wire(root, ctx);
      EV.kit.chat.mount(root, ctx, "creator");
    },
  }, {
    title: "Evra in the app",
    body: `<p>Tab 4. The same single conversation Sara has with Evra on X, shown in the app (<code>EV.kit.chat</code>): every message carries "Sent on X" or "Sent on App", the quick replies are the chips the engine offers, and anything she types here goes to the engine as <code>{t: "dm", who: "creator", text, ch: "app"}</code>, so Evra answers in the app. Link cards open their one-job page in the app.</p>
      <p>Until she's set up, a Next step card on top opens the in-app setup screens, so the app never sends her to X to get started.</p>`,
    plan: ["B1", "G1.2", "G2.6"],
    rules: ["One conversation across X and the app", "Every message says where it was sent", "Typing here never sends anything to X", "Setup happens on the setup screens, not by sending her to X"],
  });

  // =====================================================================================
  // Studio, Community, Connections: lighter, and closed until the first payout (G6.8, decision 10)
  // =====================================================================================
  EV.copy.add({
    "app.c.studio.h1": "Studio",
    "app.c.studio.lead": "Plan and make your posts. EVRA never posts for you.",
    "app.c.studio.brief": "The brief",
    "app.c.studio.briefNone": "No brief yet. When a deal is agreed, its brief lands here.",
    "app.c.studio.hooks": "Hook ideas",
    "app.c.studio.script": "Script",
    "app.c.studio.caption": "Caption draft",
    "app.c.studio.week": "This week",
    "app.c.studio.draftNote": "Drafts in your voice. Change anything; nothing posts by itself.",
    "app.c.comm.h1": "Community",
    "app.c.comm.lead": "Fans who said YES to hearing from you. Nobody is messaged without it.",
    "app.c.comm.groups": "Groups",
    "app.c.comm.groupV": "{fans} fans · {opted} said YES",
    "app.c.comm.rules": "Rules",
    "app.c.comm.r1": "A fan joins only by replying YES to the exact message you approved.",
    "app.c.comm.r2": "Follow-ups only inside Instagram's 24-hour window.",
    "app.c.comm.r3": "STOP ends it at once.",
    "app.c.comm.r4": "Fan lists are never sold or shared.",
    "app.c.conn.h1": "Connections",
    "app.c.conn.lead": "Introductions happen only when both sides say yes. Contact details are never shared.",
    "app.c.conn.list": "Introductions",
    "app.c.conn.yes": "Say yes", "app.c.conn.no": "Not now",
    "app.c.conn.st.proposed": "Your turn", "app.c.conn.st.waiting": "Waiting for them", "app.c.conn.st.connected": "Connected",
    "app.c.conn.st.yes": "You said yes. They're asked next.", "app.c.conn.st.no": "Not now: this pair rests for 90 days.",
    "app.c.conn.yesToast": "You said yes. You connect only if they say yes too.",
    "app.c.conn.noToast": "Okay. This pair rests for 90 days.",
    "app.c.conn.rules": "Rules",
    "app.c.conn.r1": "At most 3 introductions a week.",
    "app.c.conn.r2": "The other side hears nothing until you say yes.",
    "app.c.conn.r3": "A yes connects you inside EVRA. Contact details never change hands.",
  });
  const STUDIO = {
    hooks: ["I wore SPF through a Mumbai afternoon. Here's my skin at 5 pm.", "Sunscreen that doesn't melt by noon? Let's test it.", "POV: your SPF finally has no white cast."],
    script: [["0–3 s", "Hook to camera, outside in midday light."], ["3–12 s", "Close-up: the gel goes on clear, no white cast."], ["12–25 s", "Commute, then a 1 pm check in a lift mirror: no shine."], ["25–35 s", "5 pm: say what you liked, in your own words."], ["35–40 s", "“Link in my Stories.” Paid-partnership label on."]],
    caption: "Mumbai humidity vs. my new SPF. Glow Co.'s gel SPF 50 lasted till 5 pm with no white cast and no shine. Link in my Stories. #ad",
    week: [["Fri 30 Oct", "Reel", "Monsoon-proof makeup in 60 seconds", "Planned"], ["Sat 31 Oct", "Collab Reel", "GRWM with Zoya: my skincare, her outfit", "Drafted"], ["Mon 2 Nov", "Reel", "Glow Co. SPF: a humid Mumbai day", "Drafted"], ["Mon 2 Nov", "3 Stories", "Glow Co. SPF with a link sticker", "Idea"]],
  };
  const SEGMENTS = [["Asked about SPF", "Asked about sunscreen in a comment or DM", 412, 121], ["Skincare regulars", "Commented 3 or more times on skincare posts in 30 days", 286, 74], ["New this month", "First comment or DM in October", 538, 46]];
  const INTROS = [
    { id: "rohan", name: "Rohan Desai", about: "Fitness creator · Pune", why: "Your audiences overlap: young women in Mumbai and Pune.", st: "proposed" },
    { id: "sahara", name: "Sahara Studio", about: "Fashion brand · Abu Dhabi", why: "Its winter brief pairs outfits with beauty looks for India. It said yes first.", st: "proposed" },
    { id: "kiran", name: "Kiran Rao", about: "Talent manager · Mumbai", why: "Works with beauty creators on deals in India and the Gulf.", st: "waiting" },
    { id: "aisha", name: "Aisha Rahman", about: "Lifestyle creator · Dubai", why: "Her Dubai audience and your India audience cover both markets for Gulf brands.", st: "connected" },
  ];
  screen("creator/studio", {
    title: "Studio", section: "Grow", icon: I.studio, locked: gate,
    render(ctx) {
      const s = ctx.state, v = vars(s), agreed = has(s.log, "offer_yes", (d) => d.by === "creator");
      return `${top(T("app.c.studio.h1"), T("app.c.studio.lead"), ["G6.8", "C3"])}
        ${card("c-tbrief", T("app.c.studio.brief"), ["G6.8"], agreed ? `<strong>${esc(D.deal.title)}</strong>${kv([[T("app.c.terms.work"), D.deal.deliverables.map(esc).join("<br>")], [T("app.c.terms.postBy"), esc(D.deal.postBy)], [T("app.c.terms.label"), esc(D.deal.disclosure)]])}` : p(T("app.c.studio.briefNone")))}
        ${agreed ? `<div class="a-grid">
          ${card("c-thooks", T("app.c.studio.hooks"), [], bullets(STUDIO.hooks.map(esc)))}
          ${card("c-tscript", T("app.c.studio.script"), [], kv(STUDIO.script.map(([at, line]) => [esc(at), esc(line)])))}
          ${card("c-tcap", T("app.c.studio.caption"), [], `<div class="a-stack" data-copybox><p data-copytext style="margin:0">${esc(STUDIO.caption)}</p>${p(T("app.c.studio.draftNote"), "a-tiny a-muted")}<div>${btn(T("app.c.inbox.copy"), 'data-act="copy"')}</div></div>`)}
        </div>` : ""}
        ${card("c-tweek", T("app.c.studio.week"), [], list(STUDIO.week.map(([day, format, title, st]) => `<li style="flex-wrap:wrap"><div class="a-stack" style="gap:2px;min-width:0"><strong>${esc(title)}</strong>${p(`${esc(day)} · ${esc(format)}`, "a-tiny a-muted")}</div>${badge(esc(st))}</li>`), ""))}`;
    },
  }, {
    title: "Studio",
    body: `<p>A lighter module: the agreed deal's brief, hook ideas, a script and a caption draft in Sara's voice, plus this week's plan. EVRA never posts for her; drafts can only be copied.</p>
      <p>With decision 10 on, Studio, Community and Connections stay closed until her first deal is paid (G6.8), so her first days are about one deal. The demo can switch decision 10 off to show everything.</p>`,
    plan: ["G6.8"],
    rules: ["EVRA never posts for the creator", "Closed until the first payout when decision 10 is on"],
  });
  screen("creator/community", {
    title: "Community", section: "Grow", icon: I.community, locked: gate,
    render() {
      return `${top(T("app.c.comm.h1"), T("app.c.comm.lead"), ["G6.8", "C4"])}
        ${card("c-cgroups", T("app.c.comm.groups"), ["G6.8"], list(SEGMENTS.map(([name, rule, fans, opted]) => `<li style="display:grid;gap:2px;justify-content:stretch"><div class="a-spread"><strong>${esc(name)}</strong>${badge(T("app.c.comm.groupV", { fans, opted }))}</div>${p(esc(rule))}</li>`), ""))}
        ${card("c-crules", T("app.c.comm.rules"), [], bullets([1, 2, 3, 4].map((i) => T(`app.c.comm.r${i}`))))}`;
    },
  }, {
    title: "Community",
    body: `<p>A lighter module: groups of fans who said YES to hearing from Sara, with how many are in each and how many opted in, and the rules that keep it consent-first (an exact-text YES, Instagram's 24-hour window, STOP at once, lists never shared). Numbers are made up.</p>
      <p>Closed until the first payout when decision 10 is on (G6.8).</p>`,
    plan: ["G6.8"],
    rules: ["Only fans who said YES", "STOP ends it at once", "Closed until the first payout when decision 10 is on"],
  });
  screen("creator/connections", {
    title: "Connections", section: "Grow", icon: I.link, locked: gate,
    render() {
      return `${top(T("app.c.conn.h1"), T("app.c.conn.lead"), ["G6.8", "K6"])}
        ${card("c-xlist", T("app.c.conn.list"), ["G6.8"], list(INTROS.map((x) => {
          const mine = ui.intro[x.id], st = mine || x.st;
          return `<li style="flex-wrap:wrap;align-items:flex-start"><span class="a-avatar" aria-hidden="true">${esc(EV.initials(x.name))}</span><div class="a-stack" style="gap:2px;flex:1 1 180px;min-width:0"><strong>${esc(x.name)}</strong>${p(esc(x.about), "a-tiny a-muted")}${p(T("app.c.why", { why: x.why }), "a-small")}${badge(T(`app.c.conn.st.${st}`), st === "connected" ? "ok" : "")}</div>
            ${st === "proposed" ? `<div class="a-row">${btn(T("app.c.conn.yes"), `data-act="intro" data-v="${x.id}:yes" aria-label="${T("app.c.conn.yes")}: ${esc(x.name)}"`)}${btn(T("app.c.conn.no"), `data-act="intro" data-v="${x.id}:no" aria-label="${T("app.c.conn.no")}: ${esc(x.name)}"`)}</div>` : ""}</li>`;
        }), ""))}
        ${card("c-xrules", T("app.c.conn.rules"), [], bullets([1, 2, 3].map((i) => T(`app.c.conn.r${i}`))))}`;
    },
  }, {
    title: "Connections",
    body: `<p>A lighter module: double opt-in introductions to brands, creators and managers, each with why it was suggested. Sara's yes is her own; she connects only if the other side says yes too, and contact details never change hands. Answers stay in this app.</p>
      <p>Closed until the first payout when decision 10 is on (G6.8).</p>`,
    plan: ["G6.8"],
    rules: ["Both sides say yes, or nothing happens", "At most 3 introductions a week", "Contact details never shared", "Closed until the first payout when decision 10 is on"],
  });

  // =====================================================================================
  // Notifications (F15, M2, R4) and Settings (F16, B4)
  // =====================================================================================
  EV.copy.add({
    "app.c.nt.h1": "Notifications",
    "app.c.nt.lead": "What Evra tells you, where, and only with your OK.",
    "app.c.ch.x": "X", "app.c.ch.app": "App",
    "app.c.nt.latest": "Latest from Evra",
    "app.c.nt.latestEmpty": "Nothing yet.",
    "app.c.nt.pushH": "Push when money moves",
    "app.c.nt.pushAsk": "Know the moment you're paid. EVRA only tells you when money is locked, paid or in your bank.",
    "app.c.nt.pushLater": "You're asked once, after your first Locked.",
    "app.c.nt.pushOn": "Turn on push notifications",
    "app.c.nt.amounts": "Show amounts on the lock screen",
    "app.c.nt.preview": "Lock-screen preview",
    "app.c.nt.pv.locked": "{brand} locked your payment.",
    "app.c.nt.pv.lockedAmt": "{brand} locked {amount} for your Reel.",
    "app.c.nt.pv.paid": "{brand} paid you. Open EVRA to see it.",
    "app.c.nt.pv.paidAmt": "{amount} from {brand} is on its way to your bank.",
    "app.c.nt.nudges": "Reminders, only with your OK",
    "app.c.nt.n1": "At most one reminder a week. Deal messages don't count.",
    "app.c.nt.n2": "STOP ends every reminder at once.",
    "app.c.nt.n3": "If you go quiet, EVRA doesn't DM you. A person looks first.",
    "app.c.nt.moments": "Deal moments",
    "app.c.nt.momentsSub": "Beyond offers and deal steps, @evra tells you at these moments, once each. This list is read from your chat.",
    "app.c.nt.m.half": "Halfway to your goal",
    "app.c.nt.m.hit": "Goal met: your bonus is released",
    "app.c.nt.m.missed": "Goal missed: that part went back",
    "app.c.nt.m.auto": "Approved automatically after {reviewDays} days with no reply",
    "app.c.nt.m.dispute": "A dispute opened: the money is frozen",
    "app.c.nt.m.settled": "A dispute settled: your share is released",
    "app.c.nt.m.sent": "Sent {when}",
    "app.c.nt.m.notSent": "Not sent: you haven't allowed follow-up DMs, so it waits here",
    "app.c.nt.m.not": "Not yet",
  });
  // The deal moments @evra tells her about once each, with the message that carries each one (core/copy.js).
  const MOMENTS = [["half", "c.kpiHalf"], ["hit", "c.kpiHit"], ["missed", "c.kpiMissed"], ["auto", "c.autoApproved"], ["dispute", "c.disputeOpen"], ["settled", "c.settled"]];
  function moments(s) {
    const happened = { half: !!s.deal.kpi?.half, hit: has(s.log, "kpi_hit"), missed: has(s.log, "kpi_missed"), auto: has(s.log, "approved", (d) => d.via === "auto"), dispute: has(s.log, "dispute_opened"), settled: has(s.log, "dispute_settled") };
    return MOMENTS.map(([id, tpl]) => {
      const m = s.threads.creator.filter((x) => x.tpl === tpl).pop();
      return { id, state: m ? "sent" : happened[id] ? "notSent" : "not", when: m ? EV.when(m.day, m.time) : "" };
    });
  }
  EV.copy.add({
    "app.c.nt.what": "What Evra tells you, and where", "app.c.nt.kind": "Kind",
    "app.c.nt.k.offers": "Offers", "app.c.nt.k.bounties": "Bounties", "app.c.nt.k.updates": "Deal updates", "app.c.nt.k.money": "Money",
    "app.c.nt.laterLine": "WhatsApp and Telegram: later.", "app.c.nt.freq": "How often",
    "app.c.nt.save": "Save", "app.c.nt.saved": "Saved. Evra follows this from now on.",
    "app.c.nt.last": "Where you last talked", "app.c.nt.lastV": "{ch} · {when}", "app.c.nt.lastNone": "You haven't written to Evra yet.",
    "app.c.nt.lastWhy": "Evra answers where you last talked to it, so a chat never jumps channels on you.",
    "app.c.nt.openEvra": "Open Evra",
    "app.c.nt.stoppedNote": "You sent STOP, so Evra sends you nothing until you send START.",
  });
  screen("creator/notifications", {
    title: "Notifications", section: "You", icon: I.bell,
    render(ctx) {
      const s = ctx.state, c = s.creator, v = vars(s), n = c.notify || {}, lastCh = c.lastCh === "app" ? "app" : "x";
      const push = !!ui.prefs.push, amt = !!ui.prefs.amounts, lockedOnce = has(s.log, "locked");
      const latest = s.threads.creator.filter((m) => m.from === "bot").slice(-3).reverse();
      const mine = s.threads.creator.filter((m) => m.from === "creator").pop();
      // A kind is on when the engine says so; which column is ticked is what she saved here, else where she last talked.
      const cell = (k, ch) => { const g = ui.nt?.[k]; return !!n[k] && (g && (g.x || g.app) ? !!g[ch] : ch === lastCh); };
      const grid = `<table class="a-table"><thead><tr><th scope="col">${T("app.c.nt.kind")}</th>${["x", "app"].map((ch) => `<th scope="col" style="text-align:center">${T(`app.c.ch.${ch}`)}</th>`).join("")}</tr></thead><tbody>${NT_KINDS.map((k) => `<tr><th scope="row" style="font-size:14px;text-transform:none;letter-spacing:0;color:var(--ink);vertical-align:middle">${T(`app.c.nt.k.${k}`)}</th>${["x", "app"].map((ch) => `<td style="text-align:center"><label style="display:inline-flex;min-width:44px;min-height:44px;align-items:center;justify-content:center;cursor:pointer"><input type="checkbox" name="${k}-${ch}"${cell(k, ch) ? " checked" : ""} aria-label="${T(`app.c.nt.k.${k}`)}: ${T(CH_NAME[ch])}" style="width:20px;height:20px;accent-color:var(--violet)"></label></td>`).join("")}</tr>`).join("")}</tbody></table>`;
      const freq = `<fieldset class="a-row" style="border:0;padding:0;margin:0"><legend class="a-label">${T("app.c.nt.freq")}</legend>${NT_FREQ.map((f) => `<label class="a-check" style="min-height:44px;align-items:center"><input type="radio" name="freq" value="${f}"${(n.freq || "normal") === f ? " checked" : ""}><span>${T(`app.c.su.f.${f}`)}</span></label>`).join("")}</fieldset>`;
      const pv = (k) => `<div style="background:var(--ink);color:#fff;border-radius:14px;padding:10px 12px;display:grid;gap:2px"><span class="a-tiny" style="letter-spacing:.08em;font-weight:800">EVRA</span><span class="a-small">${T(`app.c.nt.pv.${k}${amt ? "Amt" : ""}`, v)}</span></div>`;
      return `${top(T("app.c.nt.h1"), T("app.c.nt.lead"), ["F15", "M2", "R4"])}
        ${c.stopped ? note(T("app.c.nt.stoppedNote")) : ""}
        ${card("c-nwhat", T("app.c.nt.what"), ["G3.2", "G7.1"], `<form class="a-stack" data-form="notify">${grid}${p(T("app.c.nt.laterLine"), "a-tiny a-muted")}${freq}<div><button type="submit" class="a-btn a-btn--violet">${T("app.c.nt.save")}</button></div></form>`)}
        ${card("c-nlast", T("app.c.nt.last"), ["G3.4"], `<strong>${mine ? T("app.c.nt.lastV", { ch: EV.t(`app.c.ch.${lastCh}`), when: EV.when(mine.day, mine.time) }) : T("app.c.nt.lastNone")}</strong>${p(T("app.c.nt.lastWhy"))}
          ${list(latest.map((m) => `<li style="display:grid;gap:2px;justify-content:stretch"><span class="a-tiny a-muted">${esc(EV.when(m.day, m.time))} · <span class="k-chtag k-chtag--${esc(m.ch || "x")}">${esc(EV.t("kit.ch.label", { ch: EV.t(`kit.ch.${m.ch || "x"}`) }))}</span></span><span class="a-small">${esc(clip(m.text))}</span></li>`), T("app.c.nt.latestEmpty"))}<div>${btn(T("app.c.nt.openEvra"), 'data-route="creator/evra"')}</div>`)}
        ${card("c-nmoments", T("app.c.nt.moments"), ["G3.4", "C10"], `${p(T("app.c.nt.momentsSub"))}<ul class="a-list">${moments(s).map((m) => `<li style="flex-wrap:wrap" data-moment="${m.id}"><span style="flex:1 1 180px;min-width:0">${T(`app.c.nt.m.${m.id}`, v)}</span>${badge(T(`app.c.nt.m.${m.state}`, m), m.state === "sent" ? "ok" : m.state === "notSent" ? "warn" : "")}</li>`).join("")}</ul>`)}
        ${card("c-npush", T("app.c.nt.pushH"), ["M2"], `${p(T("app.c.nt.pushAsk"), "a-small")}${lockedOnce ? toggle('data-pref="push"', T("app.c.nt.pushOn"), push) : p(T("app.c.nt.pushLater"))}
          ${toggle('data-pref="amounts"', T("app.c.nt.amounts"), amt)}
          <div class="a-stack" aria-label="${T("app.c.nt.preview")}" role="group">${p(T("app.c.nt.preview"), "a-tiny a-muted")}${pv("locked")}${pv("paid")}</div>`)}
        ${EV.kit.info(EV.t("app.c.nt.nudges"), bullets([T("app.c.nt.n1"), T("app.c.nt.n2"), T("app.c.nt.n3")]))}`;
    },
  }, {
    title: "Notifications",
    body: `<p>What Evra tells Sara and where, only with her OK. A grid of kinds (offers, bounties, deal updates, money) by channel (X and the app; WhatsApp and Telegram are marked "later", never shown as working), plus how often (normal, fewer or more). Save sends <code>notify_saved {notify, freq, ch}</code>: a kind is on if any channel is ticked, and the channel with more ticks becomes where Evra writes (the engine keeps one channel per person for now).</p>
      <p><strong>Where you last talked</strong> reads <code>creator.lastCh</code> and her last message, with the latest from Evra (each tagged with its channel) and a button to the Evra tab. <strong>Deal moments</strong> (halfway to the goal, goal met or missed, auto-approval, a dispute opened or settled) read her chat: sent when, or waiting because she hasn't allowed follow-up DMs.</p>
      <p>Push (M2) is asked once, after her first Locked, and only for Locked, Paid and In your bank, with amounts off the lock screen unless she turns them on. The reminder rules (R4) sit behind an "i".</p>`,
    plan: ["F15", "M2", "R4", "G3.2", "G7.1", "G3.4", "C10"],
    rules: ["Nothing is on before consent", "STOP ends every message and reminder at once", "Channels that don't work yet say later", "Evra answers where she last talked", "Push only for Locked, Paid and In your bank", "Amounts hidden on the lock screen by default"],
  });

  EV.copy.add({
    "app.c.set.h1": "Settings",
    "app.c.set.linked": "Linked accounts",
    "app.c.set.x": "X account",
    "app.c.set.xV": "@{handle}",
    "app.c.set.xLinked": "Linked to your payouts since {when}.",
    "app.c.set.xNot": "Not linked to payouts. You choose on your get-paid page, and the box starts unticked.",
    "app.c.set.chat": "Chat with Evra",
    "app.c.set.chatOn": "Kept since {when}, to run your deals.",
    "app.c.set.chatOff": "Not kept.",
    "app.c.set.bank": "Bank",
    "app.c.set.bankV": "{bank}. Only the last 4 digits are ever shown.",
    "app.c.set.bankNo": "Not saved. You add it once on the get-paid page, never in DMs.",
    "app.c.set.signIn": "Sign-in", "app.c.set.signInV": "With X. No password.",
    "app.c.set.stop": "Stop all messages",
    "app.c.set.stopBody": "Sending STOP to Evra, on X or here in the app, is this switch: it ends every message at once. Locked money still reaches you here, with your X login. Send START to come back.",
    "app.c.set.now.on": "Right now: EVRA can message you on X.",
    "app.c.set.now.stopped": "Right now: stopped. EVRA sends you nothing on X.",
    "app.c.set.now.none": "Right now: EVRA hasn't messaged you.",
    "app.c.set.stopBtn": "Send STOP to Evra",
    "app.c.set.startBtn": "Send START to Evra",
    "app.c.set.data": "Privacy and your data",
    "app.c.set.kept": "EVRA keeps your chat with @evra, your answers and your deals. It never reads your other DMs, and your X data never feeds a score.",
    "app.c.set.privacy": "Privacy policy: evra.world/privacy",
    "app.c.set.download": "Download my data",
    "app.c.set.downloadToast": "Prototype: your data would download here.",
    "app.c.set.delete": "Delete my account",
    "app.c.set.deleteBody": "Open deals finish first: locked money still comes to you, or goes back to the brand if you don't post. Then everything is deleted.",
    "app.c.set.deleteLabel": "Type DELETE to confirm",
    "app.c.set.deleteToast": "Prototype: nothing was deleted.",
    // the MVP's /me: payout accounts, data export, language, money display, text size and manager links
    "app.c.set.pay": "Payout accounts",
    "app.c.set.payDefault": "Default",
    "app.c.set.payNone": "No payout account yet. You add it the first time you're paid, on the get-paid page, never in DMs.",
    "app.c.set.payAdd": "Add a payout account",
    "app.c.set.payAddToast": "Prototype: a new account is added on the secure bank page after your X login. Nothing was saved.",
    "app.c.set.payRule": "Payouts go only to a bank account in your name. There's no withdrawal to any other kind of account.",
    "app.c.set.display": "Language, money and text",
    "app.c.set.lang": "Language", "app.c.set.cur": "Show money in", "app.c.set.text": "Text size",
    "app.c.set.cur.INR": "₹ INR", "app.c.set.cur.AED": "AED", "app.c.set.cur.USD": "$ USD",
    "app.c.set.text.s": "Standard", "app.c.set.text.m": "Large", "app.c.set.text.l": "Largest",
    "app.c.set.preview": "Preview",
    "app.c.set.curNote": "This only changes how amounts read in the app. Your payouts still arrive in rupees.",
    "app.c.set.langNote": "In this prototype the language sets your deal summary and this preview. The rest of the app is in English.",
    "app.c.set.mgr": "Your manager",
    "app.c.set.mgrLead": "Invite a manager with a link that does only what you choose. You can remove them anytime.",
    "app.c.set.mgrCan": "They can", "app.c.set.mgrCant": "They can't",
    "app.c.set.mgrCan1": "Get a copy of the request types you pick, each with a link to read and reply",
    "app.c.set.mgrCan2": "See whether those requests are open, answered or closed",
    "app.c.set.mgrCant1": "Receive your money: payouts always go to you",
    "app.c.set.mgrCant2": "Agree a deal, change terms or say yes for you",
    "app.c.set.mgrCant3": "See your bank details, your chat with @evra or your sign-in",
    "app.c.mgr.email": "Your manager's email",
    "app.c.mgr.types": "Copy them on",
    "app.c.mgr.btn": "Create the invite link",
    "app.c.mgr.err": "Enter your manager's email, like name@agency.com.",
    "app.c.mgr.toast": "Invite link ready. Send it to your manager yourself.",
    "app.c.mgr.invited": "Invited", "app.c.mgr.scope": "Copied on", "app.c.mgr.scopeNone": "No request types yet",
    "app.c.mgr.link": "Invite link", "app.c.mgr.linkV": "Works once, only for that email, for 7 days.",
    "app.c.mgr.remove": "Remove manager",
    "app.c.set.export": "Preview what's in it",
    "app.c.set.exportNote": "Your account, your answers, your deals with each part, your payouts and receipts. Bank details stay masked.",
  });
  // Her data, as the export would hold it (the MVP's /api/me download). Built from the same readings the screens use.
  function exportData(s) {
    const c = s.creator;
    return {
      account: { name: D.creator.name, handle: `@${D.creator.handle}`, city: D.creator.city, signIn: "X", linkedToPayouts: !!c.linked, chatKept: !!c.consent, offerDMs: c.followups === true },
      setup: { niches: c.setup.niches, minimumForAReel: c.setup.minCents ? money(c.setup.minCents) : "", skip: c.setup.avoid || "" },
      payoutAccount: c.bank || "",
      evra: { mode: agentMode(s), paused: agentPaused(s) },
      deals: dealRows(s).map((r) => ({ deal: r.n, title: D.deal.title, brand: D.brand.name, stage: r.stage, plan: r.plan, amount: money(r.cents), parts: r.live ? partsOf(s).map((m) => ({ part: m.key, amount: money(m.cents), status: m.status })) : [] })),
      payouts: payouts(s).map((x) => ({ receipt: x.receipt, amount: money(x.cents), paid: x.when })),
      events: s.log.length,
    };
  }
  function managerCard() {
    const m = ui.manager;
    const can = `<div class="a-grid">${[["mgrCan", [1, 2]], ["mgrCant", [1, 2, 3]]].map(([k, ns]) => `<div class="a-stack" style="gap:4px"><strong class="a-small">${T(`app.c.set.${k}`)}</strong>${bullets(ns.map((i) => T(`app.c.set.${k}${i}`)))}</div>`).join("")}</div>`;
    const body = m
      ? `${kv([[T("app.c.mgr.invited"), esc(m.email)], [T("app.c.mgr.scope"), m.types.length ? m.types.map((k) => T(`app.c.rq.t.${k}`)).join(", ") : T("app.c.mgr.scopeNone")], [T("app.c.mgr.link"), `<code dir="ltr" style="overflow-wrap:anywhere">https://evra.world/manager/m5Vt8Qa</code><br><span class="a-tiny a-muted" style="font-weight:400">${T("app.c.mgr.linkV")}</span>`]])}<div>${btn(T("app.c.mgr.remove"), 'data-act="unmanage"')}</div>`
      : `<form class="a-stack" data-form="manager" novalidate>
          <label class="a-label" for="c-mgr">${T("app.c.mgr.email")}</label>
          <input class="a-input" id="c-mgr" name="email" type="email" inputmode="email" autocomplete="off" maxlength="120" value="kiran@talentco.example" aria-describedby="c-mgr-err" style="font-size:16px">
          <p class="a-err" id="c-mgr-err" data-err aria-live="assertive" style="margin:0"></p>
          <fieldset class="a-stack" style="border:0;padding:0;margin:0;gap:0"><legend class="a-label">${T("app.c.mgr.types")}</legend>${REQ_TYPES.map(([k]) => toggle(`name="types" value="${k}"`, T(`app.c.rq.t.${k}`), k === "paid_collab")).join("")}</fieldset>
          <div><button type="submit" class="a-btn">${T("app.c.mgr.btn")}</button></div>
        </form>`;
    return card("c-smgr", T("app.c.set.mgr"), ["F16", "B4"], `${p(T("app.c.set.mgrLead"), "")}${can}<div aria-live="polite">${body}</div>`);
  }
  screen("creator/settings", {
    title: "Settings", section: "Account", icon: I.settings,
    render(ctx) {
      const s = ctx.state, c = s.creator, v = vars(s);
      const now = c.stopped ? "stopped" : c.consent ? "on" : "none";
      const preview = bdi(T(`app.c.sum.${ui.lang}.receive`, v), [v.brand, v.work, v.amount]);
      return `${top(T("app.c.set.h1"), "", ["F16", "B4"])}
        ${card("c-slinked", T("app.c.set.linked"), ["B4", "G5.3"], kv([
          [T("app.c.set.x"), `${T("app.c.set.xV", v)}<br><span class="a-small a-muted" style="font-weight:400">${c.linked ? T("app.c.set.xLinked", { when: lastAt(s, "account_linked") }) : T("app.c.set.xNot")}</span>`],
          [T("app.c.set.chat"), c.consent ? T("app.c.set.chatOn", { when: lastAt(s, "consent_yes", (d) => d.who === "creator") }) : T("app.c.set.chatOff")],
          [T("app.c.set.signIn"), T("app.c.set.signInV")],
        ]))}
        <div class="a-grid">
          ${card("c-spay", T("app.c.set.pay"), ["B4", "G5.2"], `${c.bank ? `<ul class="a-list"><li><span>${T("app.c.set.bankV", { bank: c.bank })}</span>${badge(T("app.c.set.payDefault"), "ok")}</li></ul>` : p(T("app.c.set.payNone"))}
            ${p(T("app.c.set.payRule"), "a-tiny a-muted")}<div>${btn(T("app.c.set.payAdd"), 'data-act="say" data-v="app.c.set.payAddToast"')}</div>`)}
          ${card("c-sdisplay", T("app.c.set.display"), ["U4", "PB6"], `<div class="a-stack" style="gap:4px"><span class="a-label">${T("app.c.set.lang")}</span>${filters("lang", T("app.c.set.lang"), LANGS.map((l) => [l, T(`app.c.lang.${l}`)]), ui.lang)}
              <p class="a-small" style="margin:0" lang="${ui.lang}" dir="${ui.lang === "ar" ? "rtl" : "ltr"}" aria-live="polite"><span class="a-tiny a-muted">${T("app.c.set.preview")}:</span> ${preview}</p>${p(T("app.c.set.langNote"), "a-tiny a-muted")}</div>
            <div class="a-stack" style="gap:4px"><span class="a-label">${T("app.c.set.cur")}</span>${filters("cur", T("app.c.set.cur"), ["INR", "AED", "USD"].map((k) => [k, T(`app.c.set.cur.${k}`)]), ui.cur)}${p(T("app.c.set.curNote"), "a-tiny a-muted")}</div>
            <div class="a-stack" style="gap:4px"><span class="a-label">${T("app.c.set.text")}</span>${filters("text", T("app.c.set.text"), ["s", "m", "l"].map((k) => [k, T(`app.c.set.text.${k}`)]), ui.text)}</div>`)}
        </div>
        ${managerCard()}
        ${card("c-sstop", T("app.c.set.stop"), ["G7.1", "X3"], `${p(T("app.c.set.stopBody"), "")}<p style="margin:0" aria-live="polite">${badge(T(`app.c.set.now.${now}`), now === "stopped" ? "" : "ok")}</p><div>${xBtn(T(c.stopped ? "app.c.set.startBtn" : "app.c.set.stopBtn"))}</div>`)}
        ${card("c-sdata", T("app.c.set.data"), ["X10", "F16"], `${p(T("app.c.set.kept"), "a-small")}${p(T("app.c.set.privacy"))}
          <div>${btn(T("app.c.set.download"), 'data-act="say" data-v="app.c.set.downloadToast"')}</div>
          <details data-export><summary style="padding:10px 0;min-height:44px;cursor:pointer">${T("app.c.set.export")}</summary><div class="a-stack" style="padding-bottom:10px">${p(T("app.c.set.exportNote"))}
            <pre tabindex="0" aria-label="${T("app.c.set.export")}" class="a-tiny" style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;background:var(--mist);padding:10px 12px;border-radius:12px">${esc(JSON.stringify(exportData(s), null, 2))}</pre></div></details>
          <details><summary style="padding:10px 0;min-height:44px;cursor:pointer"><strong>${T("app.c.set.delete")}</strong></summary><div class="a-stack" style="padding-bottom:10px">
            ${p(T("app.c.set.deleteBody"), "a-small")}
            <label class="a-label" for="c-del">${T("app.c.set.deleteLabel")}</label>
            <input class="a-input" id="c-del" data-in="delete" autocomplete="off" style="font-size:16px">
            <div>${btn(T("app.c.set.delete"), 'data-act="say" data-v="app.c.set.deleteToast" data-delete disabled')}</div>
          </div></details>`)}`;
    },
  }, {
    title: "Settings",
    body: `<p>Mirrors the MVP's account page (<code>madeline/app/(app)/me</code>). Linked accounts (B4), read from the story: the X account and whether it is linked to payouts (Sara ticks that herself on the get-paid page, and the box starts unticked), since when EVRA has kept the chat, and the sign-in.</p>
      <p><strong>Payout accounts.</strong> The bank, masked to its last 4 digits, as the default. "Add a payout account" is prototype-only and says so: a new account is added on the secure bank page after X login, never in DMs. Payouts go only to a bank account in her name; there is no withdrawal to any other kind of account.</p>
      <p><strong>Language, money and text</strong>, as in the MVP: English, Arabic or Hindi (here it sets the deal room's summary and a preview line, with right to left for Arabic; the rest of the prototype's copy is English); money shown in ₹ INR, AED or US$ across the creator app (her payouts still arrive in rupees); and three text sizes for the creator app's pages.</p>
      <p><strong>Your manager.</strong> The MVP's manager links: she invites a manager by email with a scoped link that copies them on the request types she picks, each with a link to read and reply. The card says plainly what they can and can't do: they never receive her money, never agree a deal or say yes for her, and never see her bank details, her chat with @evra or her sign-in. The email is checked before the link is made. It stays in this app.</p>
      <p>"Stop all messages" mirrors STOP in the DM rather than doing anything itself: STOP in X is the one switch, so there is never a second, out-of-sync way to stop. The card says what is true right now and opens the X DMs.</p>
      <p><strong>Your data.</strong> What EVRA keeps, the download (prototype-only), a preview of the export as JSON built from the same readings the screens use (her account, answers, deals with each part, payouts and receipts, the bank masked), and deletion, which says what happens to locked money.</p>`,
    plan: ["F16", "B4", "G7.1", "X10", "G5.3", "U4", "PB6", "G5.2"],
    rules: ["STOP in the DM is the only stop switch", "Locked money still reaches the creator after STOP", "Bank details masked, everywhere including the export", "Deletion explains what happens to open money", "A manager never receives the creator's money or says yes for her", "Money display changes the reading, never the payout currency"],
  });

  // For the smoke test and other views (for example ops): the same reading of the state the screens use.
  EV.creatorApp = { needs, dealRows, payouts, timeline, buckets, postUrlError, word: (stage) => WORD[stage] || null, moments, delegatePlan, fingerprint, exportData, quick, cur: () => ui.cur, zoom: () => ZOOM[ui.text] || "" };
})();
