// The pages a link opens (public/*: lock, paid, kit, invite, receipt) and the evra.world website (site/*:
// home, for creators, for brands, pricing, trust, compare, Pay Index, academy, free tools, Founding Creators, …).
// A link page never keeps its own idea of where the deal is: its step comes from EV.state(), so
// "Run end to end" (which dispatches the same engine events) and a founder tapping show the same screen.
// Engine v4: a deal is paid in parts (upfront, approval, a likes goal, a kill fee or a settled share). The lock page
// shows the schedule before Lock, and the get-paid page collects whatever is collectable (EV.engine.collectable).
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const esc = EV.esc;
  const BRAND_HI = "Hi, we're looking for creators"; // the fixed phrase a brand's DM link pre-fills
  const fee = (c) => Math.floor((c * D.deal.feePct) / 100);
  const inr = (c) => EV.money(c, "INR");
  const aed = (c) => EV.money(c, "AED");
  const usd = (c) => EV.money(c, "USD", true);
  const web = (a, data = {}) => ({ t: "web", a, data });
  const later = (fn) => setTimeout(fn, 0);
  const H = (html) => ({ html }); // a copy var that is already safe markup
  const bdi = (s) => H(`<bdi>${esc(s)}</bdi>`);
  // Copy with every var escaped. Templates are ours and hold no markup.
  // Decision D-1: the website headline. "autopilot" is the pitch line, kept out of product copy unless chosen.
  const HEADLINE = () => `site.tagline.${["chase", "approval", "autopilot"].includes(EV.settings().D1) ? EV.settings().D1 : "chase"}`;
  const T = (id, vars = {}) => {
    const safe = {};
    for (const k in vars) safe[k] = vars[k] != null && vars[k].html != null ? vars[k].html : esc(vars[k]);
    return EV.t(id, safe);
  };
  const A = (id, vars) => esc(EV.t(id, vars)); // copy inside an attribute

  const likes = (n) => Number(n || 0).toLocaleString("en-US");
  const dayLabel = (day) => EV.when(day, 600).split(",")[0]; // "Thu 12 Nov"
  const collectable = (s) => EV.engine.collectable(s);

  // ---------- payment plans: the deal's parts (milestones) ----------
  // Before agreement there are no milestones yet, so the parts come from the brief's terms, split by the engine's own rule.
  function planParts(terms, cents) {
    const t = terms || { plan: "approval" };
    const up = t.plan === "upfront" ? Math.round((cents * t.upfrontPct) / 100) : 0;
    const kp = t.plan === "kpi" ? Math.round((cents * t.kpiPct) / 100) : 0;
    return [up && { key: "upfront", cents: up }, { key: "approval", cents: cents - up - kp }, kp && { key: "kpi", cents: kp }].filter(Boolean).map((m) => ({ status: "pending", ...m }));
  }
  const amountOf = (s) => s.deal.amountCents ?? s.deal.counterCents ?? D.deal.amountCents;
  const partsOf = (s) => (s.deal.milestones?.length ? s.deal.milestones : planParts(s.deal.terms, amountOf(s)));
  const centsOf = (s, f) => partsOf(s).filter(f).reduce((a, m) => a + m.cents, 0);
  const KEY = { lock: "upfront", approve: "approval", kpi: "kpi", kill: "kill", settled: "settled" }; // payout_released {part} → milestone key
  // This deal's payouts, one per receipt, each with the parts it collected (the releases logged since the payout before).
  function payouts(s) {
    const groups = [];
    let cur = [];
    for (const e of since(s, "lock_link_sent")) {
      if (e.name === "payout_released") cur.push(KEY[e.data?.part] || e.data?.part);
      if (e.name === "received") (groups.push(cur), (cur = []));
    }
    return (s.deal.receipts || []).map((r, i) => ({ ...r, parts: groups[i] || [] }));
  }
  // The variables the payment plan adds to every page string (AED for the brand, ₹ for the creator).
  function planVars(s, amount) {
    const d = s.deal;
    const t = d.terms || { plan: "approval" };
    const part = (key) => centsOf(s, (m) => m.key === key);
    const up = part("upfront");
    const due = part("approval");
    const kc = part("kpi");
    const k = d.kpi;
    const days = k?.days ?? t.kpi?.days ?? D.pay.kpiDays;
    const paid = centsOf(s, (m) => m.status === "collected");
    const held = centsOf(s, (m) => m.status === "pending");
    const killEx = Math.floor(((amount - (t.plan === "upfront" ? up : 0)) * D.deal.killFeePct) / 100); // of what stays locked after the lock
    return {
      metric: k?.metric ?? t.kpi?.metric ?? D.pay.kpiMetric, plan: t.plan, upfrontPct: t.upfrontPct ?? D.pay.upfrontPct, kpiPct: t.kpiPct ?? D.pay.kpiPct,
      approvalPct: 100 - (t.plan === "upfront" ? t.upfrontPct : 0) - (t.plan === "kpi" ? t.kpiPct : 0),
      upfront: inr(up), aedUpfront: aed(up), due: inr(due), aedDue: aed(due), kpiAmount: inr(kc), aedKpi: aed(kc), aedKpiTotal: aed(kc + fee(kc)),
      target: likes(k?.target ?? t.kpi?.target ?? D.pay.kpiTarget), kpiDays: days, kpiEnd: k ? dayLabel(k.endDay) : EV.t("pub.kpi.after", { days }), likes: likes(k?.value), hours: D.pay.checkHours,
      reviewDays: D.deal.reviewDays, reviewEnd: d.postedDay != null ? dayLabel(d.postedDay + D.deal.reviewDays) : "",
      killPct: D.deal.killFeePct, aedKillEx: aed(killEx), kill: inr(d.killCents ?? 0), aedKill: aed(d.killCents ?? 0),
      settle: inr(d.settleCents ?? 0), aedSettle: aed(d.settleCents ?? 0), pct: d.dispute?.creatorPct ?? 70, aedBack: aed(d.backCents ?? 0),
      paidSoFar: inr(paid), aedPaid: aed(paid), aedPaidFee: aed(fee(paid)), held: inr(held), aedHeld: aed(held), note: d.changesNote || "",
    };
  }

  // The variables every page string can use, read from the story state.
  function V(s) {
    const amount = amountOf(s);
    const f = fee(amount);
    return {
      first: D.creator.first, creator: D.creator.name, handle: D.creator.handle, city: D.creator.city,
      brand: D.brand.name, brandCity: D.brand.city, category: D.brand.category, contact: D.brand.contact,
      work: D.deal.work, title: D.deal.title, postBy: D.deal.postBy,
      amount: inr(amount), aedAmount: aed(amount), aedFee: aed(f), total: aed(amount + f), inrFee: inr(f),
      usdAmount: usd(amount), usdFee: usd(f), usdTotal: usd(amount + f),
      bank: s.creator.bank || D.bank, receipt: s.deal.receipt || D.receipts.paid, email: s.brand.email || D.brand.email,
      ...planVars(s, amount),
    };
  }

  // ---------- the step each link page shows, from state alone (plus what this person typed or picked) ----------
  const AFTER_LOCK = ["locked", "changes", "posted", "approved", "paid", "cancelled", "disputed", "settled"];
  // This deal's (or this payout's) part of the event log: everything after the latest `name`.
  const since = (s, name) => s.log.slice(s.log.map((e) => e.name).lastIndexOf(name) + 1);
  // Something the deal did after the latest payout ends that payout's receipt view (the page shows where things stand instead).
  const MOVED = ["post_link_received", "kpi_checked", "kpi_missed", "dispute_opened", "refunded"];
  const justPaid = (s) => s.deal.receipts?.length > 0 && !since(s, "received").some((e) => MOVED.includes(e.name));
  // Whatever is collectable is paid out the same way: X sign-in (once per payout), the account and bank only if new, Receive.
  function paidStep(s, ui = {}) {
    if (ui.ticks != null) return "receiving";
    if (collectable(s) > 0) {
      if (!since(s, "payout_released").some((e) => e.name === "x_signin")) return "before";
      if (!s.creator.linked) return "link";
      return s.creator.bank ? "receive" : "bank";
    }
    return justPaid(s) ? "receipt" : "status";
  }
  // The steps this payout needs, fixed when it starts: a linked account and a saved bank drop theirs (2 steps on a repeat payout).
  function paidPlan(s) {
    const seen = since(s, "payout_released").map((e) => e.name);
    return ["X", (!s.creator.linked || seen.includes("account_linked")) && "Link", (!s.creator.bank || seen.includes("bank_saved")) && "Bank", "Get"].filter(Boolean);
  }
  // What the get-paid page is collecting now: one part's key, or "many" when several were released before she collected.
  function collecting(s) {
    const keys = (s.deal.milestones || []).filter((m) => m.status === "released").map((m) => m.key);
    if (keys.length !== 1) return "many";
    return keys[0] === "approval" && (s.deal.terms?.plan || "approval") === "approval" ? "full" : keys[0];
  }
  // Where the deal stands for the creator when there's nothing to collect.
  function statusKey(s) {
    const d = s.deal;
    if (["disputed", "refunded", "cancelled", "settled", "agreed", "declined", "changes", "posted"].includes(d.stage)) return d.stage;
    if (d.stage === "locked") return d.receipts?.length ? "lockedUp" : d.terms?.plan === "kpi" ? "lockedKpi" : "locked";
    if (d.stage === "paid") return d.kpi ? "kpi" : "all";
    return "not";
  }

  // Bank details are checked here and only a masked label ("HDFC ••4321") ever leaves the form.
  function checkBank(v) {
    const account = String(v.account || "").replace(/[\s-]/g, "");
    const ifsc = String(v.ifsc || "").trim().toUpperCase();
    const pan = String(v.pan || "").trim().toUpperCase();
    const errors = {};
    if (!String(v.holder || "").trim()) errors.holder = "pub.paid.eHolder";
    if (!/^\d{9,18}$/.test(account)) errors.account = "pub.paid.eAcct";
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) errors.ifsc = "pub.paid.eIfsc";
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) errors.pan = "pub.paid.ePan";
    return { errors, label: Object.keys(errors).length ? null : `${ifsc.slice(0, 4)} ••${account.slice(-4)}` };
  }
  // B1: a DM link to @evra with a fixed phrase. Personal data never goes in a URL.
  function composeUrl(text) {
    if (/\S+@\S+\.\S+|\+?\d[\d\s-]{7,}\d/.test(text)) throw new Error("A pre-filled DM is a fixed phrase: no email address or phone number");
    return `https://x.com/messages/compose?recipient_id=<@evra id>&text=${encodeURIComponent(text)}`;
  }
  // W5: the free offer check. Real inputs, the demo range from 41 past deals, and the reasons behind the score.
  function checkOffer(o) {
    const cents = Math.round((Number(o.rupees) / EV.RATES.INR) * 100);
    const why = [];
    let score = 100;
    if (cents < D.range.lowCents) (score -= 30), why.push("site.tools.wLow");
    else why.push(cents > D.range.highCents ? "site.tools.wHigh" : "site.tools.wIn");
    if (o.pay === "60") (score -= 25), why.push("site.tools.w60");
    else if (o.pay === "30") (score -= 10), why.push("site.tools.w30");
    else why.push("site.tools.wOk");
    if (o.usage === "forever") (score -= 20), why.push("site.tools.wForever");
    return { score, verdict: score >= 75 ? "site.tools.vFair" : score >= 50 ? "site.tools.vCareful" : "site.tools.vAsk", why };
  }
  console.assert(checkBank({ holder: "S K", account: "1234 5678 9012", ifsc: "hdfc0001234", pan: "abcde1234f" }).label === "HDFC ••9012" && Object.keys(checkBank({}).errors).length === 4, "public.js: bank rules");
  console.assert(composeUrl("rate").endsWith("&text=rate") && (() => { try { composeUrl("me@mail.com"); } catch { return true; } })(), "public.js: DM links carry no personal data");
  console.assert(checkOffer({ rupees: 20000, pay: "60", usage: "forever" }).score === 25 && checkOffer({ rupees: 42000, pay: "approval" }).score === 100, "public.js: offer check");

  // ---------- page plumbing ----------
  const LOCAL = { lang: "en" }; // what a person typed or picked; the story itself lives in EV.state()
  // Local UI for one link page, reset when the deal changes or the story is rebuilt (the log only grows within a story).
  function local(key, s, fresh) {
    const u = LOCAL[key];
    if (!u || u.deal !== s.dealNo || s.log.length < u.len) LOCAL[key] = { ...fresh(), deal: s.dealNo };
    LOCAL[key].len = s.log.length;
    return LOCAL[key];
  }
  const inspecting = () => typeof document !== "undefined" && document.body?.classList.contains("inspect-on");
  // Listeners go on the page root once; a re-render inside the same root keeps them.
  function wire(root, ctx, id, on) {
    root.__ctx = ctx;
    if (root.__pb) return;
    root.__pb = id;
    for (const type of Object.keys(on)) root.addEventListener(type, (e) => (type === "submit" && e.preventDefault(), inspecting() || on[type](e, root)));
  }
  function redraw(root) {
    const def = EV.screens.get(root.__pb);
    const ctx = { ...root.__ctx, state: EV.state(), settings: EV.settings() };
    root.innerHTML = def.render(ctx);
    def.mount(root, ctx);
  }
  // Dispatch, then redraw only if no host re-rendered the page for us (the labs and the shell redraw on every state change).
  function act(root, ev) {
    EV.dispatch(ev);
    if (root?.isConnected) redraw(root);
  }
  let refocus = null; // the field that had focus when the state changed, so a re-render doesn't drop it
  let fromState = false; // true while hosts re-render for a state change (not for a link being opened)
  EV.on("state", () => {
    const a = typeof document === "undefined" ? null : document.activeElement;
    refocus = a && a.id && a.closest?.(".pb, .st") ? a.id : null;
    fromState = true;
    later(() => (fromState = false));
  });
  function settle(root, ui) {
    const sel = ui?.focus || (refocus && `#${refocus}`);
    if (ui) ui.focus = null;
    const el = sel && root.querySelector(sel);
    if (el) (el.focus(), (refocus = null));
  }
  let live = null; // one live region that outlives re-renders, so "Locked" and "Paid" are announced
  function say(text) {
    if (typeof document === "undefined" || !document.body) return;
    if (!live) {
      live = document.createElement("div");
      live.className = "sr";
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }
    live.textContent = String(text).replace(/<[^>]+>/g, "");
  }
  // B1: back into the X thread. The lab shows that person's X app (with the phrase in the composer) and closes the sheet.
  function toX(root, who, text) {
    EV.emit("focus", { who });
    if (text) EV.emit("compose", { who, text });
    const done = root?.closest?.(".lab-sheet")?.querySelector("[data-sheet-close]");
    if (done && !root.contains(done)) done.click();
  }

  // ---------- shared pieces ----------
  const SPARK = '<path class="a" d="M50 2C53 30 66 44 98 48C80 50 66 52 56 57L45 47C48 36 50 20 50 2Z"/><path class="b" d="M50 98C47 70 34 56 2 52C20 50 34 48 44 43L55 53C52 64 50 80 50 98Z"/>';
  const spark = (meet) => `<svg class="pb-spark${meet ? " meet" : ""}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">${SPARK}</svg>`;
  const WORDS = ["offer", "agreed", "locked", "delivered", "paid"];
  const CHIP = { offer: "", agreed: "", locked: "a-badge--violet", delivered: "a-badge--warn", paid: "a-badge--ok" };
  const word = (w, tr = EV.t) => tr(`pub.w.${w}`);
  const chip = (w, tr) => `<span class="a-badge ${CHIP[w]}">${esc(word(w, tr))}</span>`;
  const h1 = (html) => `<h1 class="pb-h1" tabindex="-1">${html}</h1>`;
  // The one quote as three lines (the website's pricing and brand pages show it too).
  const quote = (v) => {
    const line = (label, a, u, cls) => `<div${cls ? ` class="${cls}"` : ""}><dt>${label}</dt><dd>${esc(a)}<small>${esc(u)}</small></dd></div>`;
    return `<dl class="pb-q">${line(T("pub.lock.qPrice", v), v.aedAmount, v.usdAmount)}${line(T("pub.lock.qFee"), v.aedFee, v.usdFee)}${line(T("pub.lock.qTotal"), v.total, v.usdTotal, "tot")}</dl>`;
  };
  const avatar = (name) => `<span class="a-avatar" aria-hidden="true">${esc(EV.initials(name))}</span>`;
  // R5 and G4.6: proof from EVRA's own records only, with how many.
  const proof = (n) => T(n === 0 ? "pub.proof.none" : n === 1 ? "pub.proof.one" : "pub.proof.many", { n });
  // The time between two logged events, in story minutes (real data from the log, never a made-up speed).
  // From the latest `b` back to the `a` before it, so a later deal's approval never pairs with an older payout.
  function minutesBetween(s, a, b) {
    const names = s.log.map((e) => e.name);
    const j = names.lastIndexOf(b);
    const i = j < 0 ? -1 : names.slice(0, j).lastIndexOf(a);
    if (i < 0) return null;
    return (s.log[j].day - s.log[i].day) * 1440 + (s.log[j].time - s.log[i].time);
  }
  const whenOf = (s, name) => { const e = s.log.filter((x) => x.name === name).pop(); return e ? EV.when(e.day, e.time) : "—"; };
  // Paid deals so far, from the log: a deal starts at its lock link and counts once it has a payout. A deal paid in parts
  // has several payouts (creator.payouts counts those), but it's still one paid deal.
  function paidDeals(s) {
    const deals = [];
    for (const e of s.log) {
      if (e.name === "lock_link_sent") deals.push([]);
      else if (e.name === "received" && deals.length) deals[deals.length - 1].push(e);
    }
    return deals.filter((d) => d.length);
  }
  // The latest payout and how long after its release it was collected: the invite's and the referral's proof card.
  const lastPayout = (s) => ({ cents: s.log.filter((e) => e.name === "received").pop()?.data?.cents, n: minutesBetween(s, "payout_released", "received") });
  // A part's name ("30% upfront", "Likes bonus"); on an all-on-approval deal the approval part is the full price.
  const partName = (key, v) => EV.t(`pub.part.${key === "approval" && v.plan === "approval" ? "full" : key}`, v);
  const partsLabel = (keys, v) => keys.map((k) => partName(k, v)).join(" + ") || EV.t("pub.part.payout");
  // One row per payout of this deal (one receipt each): its part, receipt number, time and amount.
  const payoutsCard = (list, v, tr = EV.t) => `<section class="pb-card pb-card--flat"><h2 class="pb-h2">${esc(tr("pub.payouts.h"))} ${EV.tag("G5.5")}</h2><ul class="a-list">${list.map((p) => `<li><span><strong>${esc(partsLabel(p.parts, v))}</strong><br><span class="pb-sub pb-small">${esc(p.no)} · ${esc(EV.when(p.day, p.time))}</span></span><bdi>${esc(inr(p.cents))}</bdi></li>`).join("")}</ul></section>`;

  // ---------- styles: one sheet for the link pages (.pb) and the website (.st); container queries via .ev-frame ----------
  const CSS = `
.pb,.st{font-size:16px;line-height:1.5;text-wrap:pretty}
.pb{display:grid;gap:16px;width:100%;max-width:560px;margin-inline:auto;align-content:start}
.pb h1,.pb h2,.st h1,.st h2,.st h3{text-wrap:balance}
.pb p,.st p{margin:0}
.pb-h1{font:400 30px/1.1 var(--f-display);letter-spacing:-.01em;margin:0}
.pb-h2{font-size:17px;font-weight:700;margin:0} .pb-h3{font-size:15px;font-weight:700;margin:0}
.pb-parts{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.pb-parts li{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between}
.st fieldset{border:0;padding:0;margin:0;display:grid;gap:8px;min-width:0} .st legend{font-weight:650;padding:0;margin-bottom:4px}
.pb-sub{color:var(--muted)} .pb-small{font-size:14px}
.pb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.pb-spread{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.pb-who{display:flex;gap:12px;align-items:center}
.pb-card{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;gap:12px;min-width:0}
.pb-card--flat{background:var(--mist)}
.pb-ink{background:var(--ink);color:#fff;border-color:var(--ink);line-height:1.55}
.pb-ink .pb-sub{color:#c9b6e4}
.pb-dash{border:2px dashed var(--line-strong);border-radius:16px;padding:16px;color:var(--ink-2)}
.pb-amt{font:400 44px/1 var(--f-display);font-variant-numeric:tabular-nums;margin:0}
.pb-q{display:grid;gap:8px;margin:0}
.pb-q>div{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.pb-q dd{margin:0;text-align:end;font-variant-numeric:tabular-nums;font-weight:600}
.pb-q small{display:block;font-size:13px;font-weight:400;color:#c9b6e4}
.pb-q .tot{border-top:1px solid #6e5a8a;padding-top:8px;font-weight:750;font-size:18px}
.pb-kv{display:grid;grid-template-columns:minmax(96px,38%) 1fr;gap:6px 12px;margin:0}
.pb-kv dt{color:var(--muted)} .pb-kv dd{margin:0;font-weight:600;overflow-wrap:anywhere;font-variant-numeric:tabular-nums} .pb-kv--plain dd{font-weight:400}
.pb-tl{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.pb-tl li{display:grid;grid-template-columns:14px 1fr;gap:10px}
.pb-tl li::before{content:"";width:12px;height:12px;margin-top:6px;border-radius:50%;border:2px solid var(--line-strong);box-sizing:border-box}
.pb-tl li[data-s=done]::before{background:var(--ink);border-color:var(--ink)}
.pb-tl li[data-s=now]{font-weight:700} .pb-tl li[data-s=now]::before{border:4px solid var(--violet)}
.pb-tl li[data-s=todo]{color:var(--muted)}
.pb-rail{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.pb-rail li{border-top:5px solid #3c3346;padding-top:6px;font-size:12.5px;color:#c9b6e4;overflow-wrap:anywhere}
.pb-rail li[data-s=done]{border-color:var(--lav);color:#fff;font-weight:650}
.pb-rail li[data-s=now]{border-color:var(--orchid);color:#fff;font-weight:750}
.pb-dotsrow{display:grid;justify-items:center;gap:4px}
.pb-dots{display:flex;gap:6px;margin:0;padding:0;list-style:none}
.pb-dots li{width:8px;height:8px;border-radius:8px;background:var(--line-strong)}
.pb-dots li[data-s=done]{background:var(--ink)} .pb-dots li[data-s=now]{width:22px;background:var(--violet)}
.pb-link{appearance:none;background:none;border:0;padding:0 4px;min-height:44px;color:var(--violet);text-decoration:underline;text-underline-offset:3px;cursor:pointer;font:inherit;font-size:14px;justify-self:center}
.pb-note{border:1px solid var(--line-strong);border-radius:12px;padding:10px 12px;background:var(--mist);font-size:14px}
.pb-form{display:grid;gap:14px}
.pb-field{display:grid;gap:4px}
.pb .a-label,.st .a-label{font-size:14px}
.pb .a-input,.st .a-input,.pb .a-textarea,.st .a-textarea,.st .a-select{font-size:16px;border-color:var(--line-strong);background:#fff}
.pb .a-err,.st .a-err{font-size:14px}
.pb .a-btn--ghost,.st .a-btn--ghost{border-color:var(--line-strong);color:var(--ink)}
.pb-code{font:600 22px/1 var(--mono);letter-spacing:.45em;text-align:center}
.pb .a-check,.st .a-check{min-height:44px;padding-block:6px;align-items:center}
.pb fieldset{border:0;padding:0;margin:0;display:grid;gap:8px}
.pb legend{font-weight:700;padding:0;margin-bottom:4px}
.pb-choice{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line-strong);border-radius:12px;padding:12px;min-height:44px;cursor:pointer;background:#fff}
.pb-choice:has(input:checked){border:2px solid var(--violet);background:var(--mist)}
.pb-choice input,.pb .a-check input,.st .a-check input{width:22px;height:22px;margin:2px 0 0;accent-color:var(--violet);flex:none}
.pb-seg{appearance:none;border:1px solid var(--line-strong);background:#fff;color:var(--ink);border-radius:999px;padding:6px 14px;min-height:44px;cursor:pointer;font:inherit;font-size:14px}
.pb-seg[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
.pb-spark{width:48px;height:48px;color:var(--violet);fill:currentColor}
.pb-spark path{transform-box:fill-box;transform-origin:center}
.pb-spark.meet .a{animation:pb-a .6s cubic-bezier(.2,.8,.2,1) both}.pb-spark.meet .b{animation:pb-b .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes pb-a{from{transform:rotate(-25deg) translate(-4%,-4%)}}@keyframes pb-b{from{transform:rotate(-25deg) translate(4%,4%)}}
.st-og-wrap{container-type:inline-size;min-width:0} /* the container sits on a wrapper: on the card itself, with aspect-ratio, layout took seconds */
.st-og{aspect-ratio:1200/630;border-radius:12px;padding:6cqi;display:grid;align-content:space-between;border:1px solid var(--line);min-width:0}
.st{display:grid;gap:32px;align-content:start;min-width:0}
.st section{display:grid;gap:12px;min-width:0}
.st-h1{font:400 42px/1.02 var(--f-display);letter-spacing:-.02em;margin:0}
.st-h2{font:400 28px/1.1 var(--f-display);margin:0}
.st-h3{font-size:17px;font-weight:700;margin:0}
.st-lead{font-size:18px;color:var(--ink-2)}
.st-dark{background:var(--ink);color:#fff;border-radius:16px;padding:20px}
.st-dark .pb-sub,.st-dark .st-lead{color:#e8def5}
.st-dark .a-btn{background:#fff;color:var(--ink);border-color:#fff}
.st-grid{display:grid;gap:12px}
.st-list{margin:0;padding-inline-start:20px;display:grid;gap:6px}
.st-faq details{border-bottom:1px solid var(--line)}
.st-faq summary{cursor:pointer;font-weight:650;min-height:44px;display:flex;align-items:center}
.st-faq details p{padding-bottom:12px}
.st-foot{display:flex;flex-wrap:wrap;gap:0 16px;border-top:1px solid var(--line);padding-top:8px;font-size:14px}
.st-og .l{font:400 6.7cqi/1.05 var(--f-display)} .st-og .m{font-size:2.8cqi;font-weight:700} .st-og .u{font-size:2.6cqi}
.st-og--lav{background:var(--lav)} .st-og--ink{background:var(--ink);color:#fff} .st-og--paper{background:#fff}
.st-meter{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;font-size:14px;font-weight:700;background:var(--mist);border:1px solid var(--line-strong)}
.st-meter[data-zero=true]{background:var(--warn-bg);color:var(--warn);border-color:var(--warn)}
.st .a-table{font-size:15px} .st .a-table tbody th{font-size:15px;text-transform:none;letter-spacing:0;color:var(--ink);font-weight:650}
.st-og .pb-spark{width:6.2cqi;height:6.2cqi} .st-og--ink .pb-spark{color:#fff}
/* one-job link pages (.lp): the kit's anatomy plus a few pieces of their own */
.lp{display:grid;align-content:start;min-width:0;margin:-14px;background:var(--shell)}
.lp .k-page{padding-top:14px}
.k-q em{font-style:italic;color:var(--violet)}
.lp-big{font:400 48px/1 var(--f-display);font-variant-numeric:tabular-nums;margin:0;letter-spacing:-.01em}
.lp-total{font-size:18px}
.lp-card{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;gap:10px;min-width:0}
.lp-person,.lp-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.lp-photo{width:64px;height:72px;flex:none;border-radius:6px;background:var(--lav);display:grid;place-items:center;font:400 26px var(--f-display);transform:rotate(-3deg);border:5px solid #fff;border-bottom-width:14px;box-shadow:var(--shadow);position:relative}
.lp-photo::before{content:"";position:absolute;top:-9px;left:50%;width:12px;height:12px;border-radius:50%;background:var(--violet);transform:translateX(-50%)}
.lp-photo--round{border-radius:50%;width:72px;height:72px;transform:none;border:3px solid #fff;box-shadow:0 0 0 2px #d62976}.lp-photo--round::before{display:none}
.lp-status{text-align:center;margin:0}
.lp-pickrow{display:grid;gap:6px}.lp-pickl{font-weight:650;font-size:14px}
.lp-fit{margin:0;text-align:center}
.lp-switch{display:flex;gap:12px;align-items:flex-start;min-height:44px;cursor:pointer}
.lp-switch input{appearance:none;width:44px;height:26px;border-radius:999px;background:var(--line-strong);position:relative;flex:none;cursor:pointer;margin:0;transition:background .15s}
.lp-switch input::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s}
.lp-switch input:checked{background:var(--violet)}.lp-switch input:checked::after{left:21px}
.lp-switch input:focus-visible{outline:2px solid var(--violet);outline-offset:2px}
.lp-ig{display:grid;gap:10px;justify-items:center;text-align:center;border:1px solid var(--line);border-radius:16px;padding:22px 16px;background:#fff}
.lp-ig-logo{font:italic 600 30px/1 Georgia,serif;margin:0}
.lp-ig-btn{background:#0095f6;border-color:#0095f6;color:#fff}
.lp-post{margin:0;aspect-ratio:4/5;max-height:340px;border-radius:16px;background:linear-gradient(160deg,#2a1146,#000 60%);color:#fff;display:grid;place-items:center;position:relative;overflow:hidden}
.lp-post figcaption{position:absolute;inset:auto 0 0;padding:12px 14px;display:grid;gap:2px;font-size:13px;background:linear-gradient(transparent,rgba(0,0,0,.7))}
.lp-play{width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:22px}
.lp-goal{display:grid;gap:10px;justify-items:center}
.lp-paid{display:grid;gap:16px}
@container frame (min-width: 720px){.lp{margin:-24px -28px}}
@container frame (min-width: 720px){
 .pb-h1{font-size:36px}
 .st-h1{font-size:64px} .st-2{grid-template-columns:repeat(2,minmax(0,1fr))} .st-3{grid-template-columns:repeat(3,minmax(0,1fr))}
 .st-hero{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:center;gap:28px}
}`;
  if (typeof document !== "undefined" && document.head && !document.getElementById("ev-public-css")) document.head.insertAdjacentHTML("beforeend", `<style id="ev-public-css">${CSS}</style>`);

  // ---------- strings the pages share ----------
  EV.copy.add({
    "pub.w.offer": "Offer", "pub.w.agreed": "Agreed", "pub.w.locked": "Locked", "pub.w.delivered": "Delivered", "pub.w.paid": "Paid",
    "pub.railL": "Where the deal is", "pub.st.done": " (done)", "pub.st.now": " (next)", "pub.st.todo": "",
    "pub.stepOf": "Step {n} of {total}: {label}",
    "pub.help": "Something wrong? Message @evra",
    "pub.backX": "Back to X",
    "pub.proof.none": "New on EVRA: no paid deals yet. Badges appear after 5 deals.",
    "pub.proof.one": "New on EVRA: 1 paid deal so far. Badges appear after 5 deals.",
    "pub.proof.many": "New on EVRA: {n} paid deals so far. Badges appear after 5 deals.",
    "pub.test": "Test dollars on a test network: no real money moves.",
    "pub.example": "Example",
    "pub.demo": "Demo data",
    // The parts a deal is paid in (engine v4), and the likes goal both sides watch.
    "pub.part.upfront": "{upfrontPct}% upfront", "pub.part.approval": "Approval part", "pub.part.full": "Full price", "pub.part.kpi": "Goal bonus",
    "pub.part.kill": "Kill fee ({killPct}%)", "pub.part.settled": "Settled share ({pct}%)", "pub.part.payout": "Payout",
    "pub.payouts.h": "Payouts for this deal",
    "pub.kpi.h": "Likes goal",
    "pub.kpi.after": "{days} days after the post",
    "pub.kpi.line.watching": "{likes} of {target} likes · next check in about {hours} hours · ends {kpiEnd}",
    "pub.kpi.line.review": "{likes} of {target} likes · held for a person at EVRA to check",
    "pub.kpi.line.hit": "{likes} of {target} likes · goal met",
    "pub.kpi.line.missed": "{likes} of {target} likes · the goal closed on {kpiEnd}",
    "pub.kpi.c.watching": "Your other {kpiAmount} is released when a reading passes {target}. EVRA's worker reads the Reel through your connected Instagram account.",
    "pub.kpi.c.review": "Your likes jumped very fast, so a person at EVRA is checking them before anything is released. Nothing for you to do.",
    "pub.kpi.c.hit": "Your other {kpiAmount} was released to you on a signed reading.",
    "pub.kpi.c.missed": "{brand} got the other {kpiAmount} back. What you were paid on approval stays yours.",
    "pub.kpi.b.watching": "The other {aedKpi} is released only on a signed reading at the goal. If the goal is missed, it comes back to you, fee included.",
    "pub.kpi.b.review": "The likes jumped faster than the Reel's history suggests, so a person at EVRA checks them before anything is released.",
    "pub.kpi.b.hit": "The other {aedKpi} was released to {first} on a signed reading.",
    "pub.kpi.b.missed": "The {aedKpiTotal} held for the goal is back with you.",
  }, {
    "pub.kpi.line.watching": { plan: ["C10"], rule: "Live from the worker's readings: the count, when it checks next and when the goal ends." },
    "pub.kpi.b.watching": { plan: ["C10", "B2"], rule: "Released only on a signed reading; a missed goal comes back with its fee." },
  });
  // EV.link(id) reads l.{id}.*: the lock and paid links have theirs in core/copy.js; these are the other public pages.
  EV.copy.add({
    "l.kit.url": "https://evra.world/@{handle}", "l.kit.title": "{creator} · media kit", "l.kit.desc": "Beauty and skincare creator · rate card and past deals", "l.kit.opens": "Public page, no sign-in", "l.kit.time": "1 min read",
    "l.invite.url": "https://evra.world/join/{handle}", "l.invite.title": "{creator} invited you to EVRA", "l.invite.desc": "Brand deals, paid on approval", "l.invite.opens": "Public page, no sign-in", "l.invite.time": "30 sec",
    "l.receipt.url": "https://payments.evra.world/{token}", "l.receipt.title": "Receipt · {brand} × @{handle}", "l.receipt.desc": "{work} · paid on approval", "l.receipt.opens": "Public page, no sign-in", "l.receipt.time": "10 sec read",
  });

  // =====================================================================================
  // The one-job link pages (pick., connections., deals., payments.). One anatomy for all of them: who it's for (linkTop),
  // one serif headline, answer cards or a ruler, facts with their source, Evra's notes, one violet button + "Not now",
  // a done screen (Evra says the same line in the chat), and the three edge states (used / expired / not you).
  // =====================================================================================
  const K = EV.kit;
  EV.copy.add({
    "pub.lp.receipt": "See the receipt",
    "pub.lp.demoX": "Prototype: no real X sign-in happens.",
    "pub.lp.signinX": "Sign in with *X*",
    "pub.lp.signinXs": "Once per browser. It proves you're @{who}, and EVRA only reads your handle and picture.",
    "pub.lp.continueAs": "Continue as @{who}",
  });
  const hl = (html) => html.replace(/\*([^*]+)\*/, "<em>$1</em>"); // one highlighted word per headline
  const Q = (id, v = {}, sub) => `<h1 class="k-q" tabindex="-1">${hl(T(id, v))}</h1>${sub ? `<p class="k-sub">${T(sub, v)}</p>` : ""}`;
  const cta = (label, act, on = true, more = "") => `<div class="k-next"><button type="button" class="a-btn a-btn--violet a-btn--block" data-act="${act}"${on ? "" : " disabled"}>${esc(label)}</button>${more}<button type="button" class="k-link" data-k-backchat>${esc(EV.t("kit.notNow"))}</button></div>`;
  const backChat = () => `<button type="button" class="a-btn a-btn--ghost a-btn--block" data-k-backchat>${esc(EV.t("kit.backChat"))}</button>`;
  const pillLine = (text, tone = "violet") => `<p class="lp-status">${K.pill(text, tone)}</p>`;
  const tagRow = (ids) => `<p class="pb-row">${ids.map(EV.tag).join("")}</p>`;
  const num = (n) => Number(n || 0).toLocaleString("en-US");
  const rs = (r) => `₹${Number(r).toLocaleString("en-IN")}`;
  const rupeeOf = (c) => Math.round((c * EV.RATES.INR) / 100);
  const fromRupees = (r) => Math.round((r / EV.RATES.INR) * 100);
  const dirhams = (c) => Math.round((c * EV.RATES.AED) / 100);
  const fromDirhams = (a) => Math.round((a / EV.RATES.AED) * 100);
  const ad = (a) => `AED ${Number(a).toLocaleString("en-US")}`;

  // The open event each page sends the first time its link is opened (lock and paid keep "opened" in the state).
  const OPEN_EV = { setup: "setup_open", brief: "brief_open", instagram: "ig_open", match: "match_open", offer: "offer_open", bounty: "bounty_open", lock: "lock_open", paid: "paid_open" };
  const OPENED = {};
  const linkMsg = (s, id) => ["creator", "brand"].map((w) => s.threads[w].filter((m) => m.link === id).pop()?.id).find(Boolean) || "";
  function opened(id) {
    const s = EV.state();
    const l = s?.links[id];
    if (!OPEN_EV[id] || !l?.sent || l.used) return;
    if (id === "lock" || id === "paid") return void (l.opened || EV.dispatch(web(OPEN_EV[id])));
    const key = `${s.dealNo}:${linkMsg(s, id)}`; // once per link sent, so a re-render never sends it again
    if (OPENED[id] === key) return;
    OPENED[id] = key;
    EV.dispatch(web(OPEN_EV[id], { ch: "x" }));
  }
  // Re-renders for a state change aren't someone opening the link; the first real view (and every action) is.
  const openLater = (id) => fromState || later(() => opened(id));
  // "Just finished in this view": the done screen shows instead of "Already used" until the story is rebuilt.
  const JUST = {};
  const logSig = (s, n) => { const e = s.log[n - 1]; return `${s.dealNo}|${n}|${e ? `${e.name}@${e.day}.${e.time}` : ""}`; };
  // Marked after the last dispatch, so the hosts (which re-rendered on that dispatch) render again with the done screen.
  const finished = (id) => ((JUST[id] = logSig(EV.state(), EV.state().log.length)), EV.emit("state", EV.state()));
  const isJust = (id, s) => !!JUST[id] && JUST[id] === logSig(s, +JUST[id].split("|")[1]);
  const USED_EV = { setup: ["setup_answer"], brief: ["brief_captured"], instagram: ["ig_connected"], match: ["brief_go"], offer: ["offer_yes", "offer_counter", "offer_no"], lock: ["locked"], paid: ["received"] };
  const usedWhen = (s, id) => { const e = s.log.filter((x) => (USED_EV[id] || []).includes(x.name)).pop(); return e ? EV.when(e.day, e.time) : undefined; };
  // The page frame: whose link it is, the page (or its edge state), and the lab-only edge-state switch.
  function lp(id, s, body) {
    const who = EV.LINKS[id]?.who || "creator";
    const pv = K.preview(id);
    const kind = pv !== "normal" ? pv : s.links[id]?.used && !isJust(id, s) ? "used" : "";
    return `<div class="lp" data-link-page="${esc(id)}" data-edge="${kind || "none"}">${K.linkTop(who)}<div class="k-page">${kind ? K.edge(kind, who, usedWhen(s, id)) : body()}</div>${K.previewBar(id)}</div>`;
  }
  // Clicks on [data-act] run acts[name]; answer cards outside a wizard ([data-k-pick]) run acts.pick.
  // The plan bar's parts: before the lock nothing is locked yet, so the parts carry no status.
  const partsNow = (s) => (AFTER_LOCK.includes(s.deal.stage) ? partsOf(s) : partsOf(s).map(({ key, cents }) => ({ key, cents })));
  const lpOn = (acts, more = {}) => ({ ...more, click(e, root) {
    const pick = e.target.closest("[data-k-pick]");
    if (pick && acts.pick && !pick.closest("[data-k-wiz]")) return acts.pick(pick, root);
    const el = e.target.closest("[data-act]");
    if (el && !el.disabled && acts[el.dataset.act]) acts[el.dataset.act](el, root);
  } });
  const lpMount = (id, on) => (root, ctx) => { wire(root, ctx, `public/${id}`, on); openLater(id); settle(root, null); };
  // A wizard page: reset a finished wizard once the story moved away from it (a preset, a step back), but not while
  // its own finish is dispatching (hosts re-render on each dispatch, before finished() marks it).
  let busy = false;
  const finishing = (id, fn) => { busy = true; try { fn(); } finally { busy = false; } finished(id); };
  function wizPage(id, W, s, ctx, doneNow) {
    if (ctx.kitStep == null && !busy && W.state()?.finished && !isJust(id, s)) W.reset();
    return lp(id, s, () => (ctx.kitStep == null && !W.state()?.finished && doneNow ? doneNow() : W.render(ctx)));
  }
  const wizMount = (id, W) => (root, ctx) => { W.mount(root, ctx); openLater(id); };
  const linkDocs = (id, title, body, plan, rules) => EV.docs.register(`screen.public/${id}`, { title, body, plan, rules });
  const reg = (id, title, render, mount, docs) => EV.screens.register(`public/${id}`, { title, group: "public", nav: false, render, mount, docs: `screen.public/${id}` });

  const NICHE_IC = { Beauty: "💄", Skincare: "🧴", Fashion: "👗", Food: "🍜", Fitness: "🏋️", Tech: "💻" };
  const MAKES = ["Reel", "Story", "Post", "Video"];
  const MAKE_IC = { Reel: "🎬", Story: "⏱️", Post: "🖼️", Video: "▶️" };
  const plural = (n, w) => `${n} ${n === 1 ? w : w === "Story" ? "Stories" : `${w}s`}`;

  // ---------- public/setup: niches, what she makes, her minimum (3 taps) ----------
  EV.copy.add({
    "pub.setup.q1": "What do you make *content* about?", "pub.setup.q1s": "Pick all that fit. Brands search by these.",
    "pub.setup.q2": "What do you *post*?", "pub.setup.q2s": "Pick everything you're happy to make for a brand.",
    "pub.setup.q3": "Your *minimum* for a Reel", "pub.setup.q3s": "Evra never sends you an offer below this.", "pub.setup.q3l": "Your minimum for a Reel",
    "pub.setup.band": "Creators like you got {low}–{high} ({sample} deals)",
    "pub.setup.n1": "Beauty creators in Mumbai were paid {low}–{high} for a Reel on EVRA ({sample} deals).",
    "pub.setup.n2": "You can change this anytime: just tell Evra in the chat.",
    "pub.setup.save": "Save my setup",
    "pub.setup.doneH": "You're set, {first}", "pub.setup.doneL": "Evra has your picks and only sends offers that fit them.",
    "pub.setup.fNiches": "Niches", "pub.setup.fMakes": "You make", "pub.setup.fMin": "Minimum", "pub.setup.src": "your picks",
    "pub.make.Reel": "Reel", "pub.make.Story": "Story", "pub.make.Post": "Post", "pub.make.Video": "Video",
    "pub.make.ReelH": "15 to 90 seconds", "pub.make.StoryH": "24 hours, with a link sticker", "pub.make.PostH": "A photo or a carousel", "pub.make.VideoH": "Longer video, like YouTube",
  });
  const setupFacts = (a) => K.facts([[EV.t("pub.setup.fNiches"), esc((a.niches || []).join(", ") || "—"), EV.t("pub.setup.src")], [EV.t("pub.setup.fMakes"), esc((a.makes || []).join(", ") || "—"), EV.t("pub.setup.src")], [EV.t("pub.setup.fMin"), esc(rs(a.min)), EV.t("pub.setup.src")]]);
  const SETUP = K.wizard({
    key: "pub.setup",
    init: (ctx) => {
      const c = ctx.state.creator.setup;
      return { niches: D.niches.filter((n) => (c.niches || []).some((x) => x.toLowerCase() === n.toLowerCase())), makes: [...(c.makes || [])], min: rupeeOf(c.minCents ?? D.creator.minCents) };
    },
    sample: () => ({ niches: ["Beauty", "Skincare"], makes: ["Reel", "Story"], min: 30000 }),
    steps: [
      { id: "niches", ok: (a) => a.niches?.length > 0, html: (a) => Q("pub.setup.q1", {}, "pub.setup.q1s") + K.options("niches", D.niches.map((n) => ({ v: n, label: n, icon: NICHE_IC[n] })), a.niches || [], { multi: true }) },
      { id: "makes", ok: (a) => a.makes?.length > 0, html: (a) => Q("pub.setup.q2", {}, "pub.setup.q2s") + K.options("makes", MAKES.map((m) => ({ v: m, label: EV.t(`pub.make.${m}`), hint: EV.t(`pub.make.${m}H`), icon: MAKE_IC[m] })), a.makes || [], { multi: true }) },
      {
        id: "min", fmt: { min: rs }, ok: (a) => a.min > 0,
        html: (a) => {
          const v = { low: inr(D.range.lowCents), high: inr(D.range.highCents), sample: D.range.sample };
          return Q("pub.setup.q3", {}, "pub.setup.q3s") + K.ruler("min", { min: 10000, max: 80000, step: 1000, value: a.min, fmt: rs, band: [rupeeOf(D.range.lowCents), rupeeOf(D.range.highCents)], bandLabel: EV.t("pub.setup.band", v), label: EV.t("pub.setup.q3l") }) + K.notes([EV.t("pub.setup.n1", v), EV.t("pub.setup.n2")]);
        },
      },
    ],
    lastLabel: EV.t("pub.setup.save"),
    finish: (a) => finishing("setup", () => {
      opened("setup");
      EV.dispatch(web("setup_saved", { niches: a.niches, makes: a.makes, minCents: fromRupees(a.min), ch: "x" }));
    }),
    doneHtml: (a) => K.done({ title: EV.t("pub.setup.doneH", { first: D.creator.first }), line: EV.t("pub.setup.doneL"), extra: setupFacts(a) }),
  });
  reg("setup", "Set up (pick.)", (ctx) => wizPage("setup", SETUP, ctx.state, ctx, ctx.state.creator.setup.done && (() => K.done({ title: EV.t("pub.setup.doneH", { first: D.creator.first }), line: EV.t("pub.setup.doneL"), extra: setupFacts(SETUP.state()?.ans || { niches: ctx.state.creator.setup.niches, makes: ctx.state.creator.setup.makes, min: rupeeOf(ctx.state.creator.setup.minCents ?? D.creator.minCents) }) }))), wizMount("setup", SETUP));
  linkDocs("setup", "Set up in 3 taps (pick.evra.world/…)", `<p><strong>What it's for.</strong> Sara's setup without typing: niches (answer cards, pick several), what she makes (Reel, Story, Post, Video) and her minimum on a ruler over the band real creators like her were paid (<code>D.range</code>). One question per screen, a segmented progress bar, and the button stays grey until she picks. Her answers are kept if she leaves and comes back.</p><p><strong>Events.</strong> <code>setup_open</code> on first view, <code>setup_saved {niches, makes, minCents, ch: "x"}</code> at the end; Evra confirms the picks in the chat. Opened again after saving: "Already used".</p>`, ["X4", "U6"], ["Tap instead of type", "One question per screen", "The minimum shows what creators like her got", "Done screen says the same line Evra says in the chat"]);

  // ---------- public/brief: what to post, who, budget, how to pay, then review (4 taps + review) ----------
  EV.copy.add({
    "pub.brief.q1": "What should creators *post*?", "pub.brief.q1s": "Tap a number for each. Most brands start with 1 Reel + 3 Stories.",
    "pub.brief.q2": "Who should Evra *look* for?", "pub.brief.q2s": "Pick niches, then slide to the smallest audience you'd take.",
    "pub.brief.fol": "At least {n} followers on Instagram", "pub.brief.folL": "Smallest audience",
    "pub.brief.fit": "{n} creators on EVRA fit right now", "pub.brief.fit1": "1 creator on EVRA fits right now", "pub.brief.fitNone": "Nobody on EVRA fits yet: try another niche or a smaller audience.",
    "pub.brief.q3": "Your *budget* for this", "pub.brief.q3s": "What the creator receives. EVRA's 5% goes on top, only for work you approve.", "pub.brief.q3l": "Budget",
    "pub.brief.band": "Creators like this got {low}–{high} ({sample} deals)",
    "pub.brief.total": "You'd pay {total} in all, with EVRA's 5% ({fee}).",
    "pub.brief.q4": "How do you want to *pay*?", "pub.brief.q4s": "Pick one. The creator sees exactly the same plan.",
    "pub.brief.p.approval": "All on approval", "pub.brief.p.approvalH": "Locked before she posts, paid when you approve the post.",
    "pub.brief.p.upfront": "Part upfront", "pub.brief.p.upfrontH": "A share goes to her when you lock, the rest on approval.",
    "pub.brief.p.kpi": "Part at a goal", "pub.brief.p.kpiH": "A share is paid only if the post reaches a goal you set.",
    "pub.brief.upPct": "Upfront share", "pub.brief.metric": "Goal", "pub.brief.target": "Target", "pub.brief.days": "Within", "pub.brief.kpiPct": "Share riding on the goal",
    "pub.brief.m.views": "Views", "pub.brief.m.likes": "Likes", "pub.brief.m.impressions": "Impressions",
    "pub.brief.daysV": "{n} days",
    "pub.brief.kpiInfoH": "How a goal is checked",
    "pub.brief.kpiInfo": "EVRA's worker reads the post every {hours} hours through the creator's connected Instagram account. The goal share is released only on a signed reading at the target; if the goal is missed, it comes back to you, fee included.",
    "pub.brief.q5": "Check your *brief*", "pub.brief.q5s": "Evra uses this to find your best match and shows you one person first.",
    "pub.brief.fWork": "What to post", "pub.brief.fWho": "Who", "pub.brief.fBudget": "Budget", "pub.brief.fPay": "How you pay", "pub.brief.src": "your picks",
    "pub.brief.whoV": "{niches} creators, {n}+ followers",
    "pub.brief.budgetV": "{budget} to the creator · {total} in all",
    "pub.brief.planV.approval": "All when you approve the post",
    "pub.brief.planV.upfront": "{pct}% when you lock, the rest on approval",
    "pub.brief.planV.kpi": "{pct}% if the post reaches {target} {metric} in {days} days, the rest on approval",
    "pub.brief.n1": "Nothing is booked until the creator says yes and you lock the money.",
    "pub.brief.n2": "No post by the deadline, and the money comes back to you.",
    "pub.brief.send": "Send to Evra",
    "pub.brief.haveH": "Your brief is with Evra", "pub.brief.haveL": "To change anything, just tell Evra in the chat.",
    "pub.brief.doneH": "Brief sent to Evra", "pub.brief.doneL": "Evra is finding your best match and will show you in the chat.",
    "pub.brief.text": "{work}, {budget} budget, {who}, {plan}",
  });
  const KPI_TARGETS = { views: [10000, 20000, 50000], likes: [1000, 3000, 5000], impressions: [20000, 50000, 100000] };
  const nicheOf = (c) => (c.key === D.creator.key ? [c.niche, ...D.creator.niches] : [c.niche]).map((n) => n.toLowerCase());
  const fits = (a) => D.creators.filter((c) => nicheOf(c).some((n) => (a.niches || []).some((x) => x.toLowerCase() === n)) && c.followers >= (a.minF || 0)).length;
  const workOf = (a) => ["Reel", "Story", "Post"].filter((w) => +a[`n${w}`] > 0).map((w) => plural(+a[`n${w}`], w)).join(" + ");
  const briefTerms = (a) => (a.plan === "upfront" ? { upfrontPct: +a.upPct } : a.plan === "kpi" ? { kpiPct: +a.kpiPct, kpi: { metric: a.metric, target: +a.target, days: +a.days } } : {});
  const briefPlanV = (a) => EV.t(`pub.brief.planV.${a.plan || "approval"}`, { pct: a.plan === "upfront" ? a.upPct : a.kpiPct, target: num(a.target), metric: a.metric, days: a.days });
  const choice = (key, label, opts, a) => `<div class="lp-pickrow"><span class="lp-pickl">${esc(label)}</span>${K.chips(key, opts, [String(a[key])], { multi: false })}</div>`;
  const BRIEF = K.wizard({
    key: "pub.brief",
    init: () => ({ nReel: "0", nStory: "0", nPost: "0", niches: [], minF: 10000, budget: Math.round(dirhams(D.deal.offerCents) / 50) * 50, plan: "", upPct: String(D.pay.upfrontPct), metric: D.pay.kpiMetric, target: String(D.pay.kpiTarget), days: String(D.pay.kpiDays), kpiPct: String(D.pay.kpiPct) }),
    sample: () => ({ nReel: "1", nStory: "3", nPost: "0", niches: ["Beauty", "Skincare"], minF: 10000, budget: 1550, plan: "kpi", upPct: "50", metric: "views", target: "20000", days: "14", kpiPct: "50" }),
    steps: [
      {
        id: "work", ok: (a) => !!workOf(a),
        html: (a) => Q("pub.brief.q1", {}, "pub.brief.q1s") + ["Reel", "Story", "Post"].map((w) => choice(`n${w}`, EV.t(`pub.make.${w}`), ["0", "1", "2", "3"].map((n) => ({ v: n, label: n })), a)).join(""),
      },
      {
        id: "who", ok: (a) => a.niches?.length > 0, fmt: { minF: (v) => EV.t("pub.brief.fol", { n: num(v) }) },
        html: (a) => {
          const n = fits(a);
          return Q("pub.brief.q2", {}, "pub.brief.q2s") + K.chips("niches", D.niches.map((x) => ({ v: x, label: `${NICHE_IC[x]} ${x}` })), a.niches || [], { multi: true })
            + K.ruler("minF", { min: 0, max: 100000, step: 5000, value: a.minF, fmt: (v) => EV.t("pub.brief.fol", { n: num(v) }), label: EV.t("pub.brief.folL") })
            + (a.niches?.length ? `<p class="lp-fit" aria-live="polite">${n ? `<strong>${T(n === 1 ? "pub.brief.fit1" : "pub.brief.fit", { n })}</strong>` : T("pub.brief.fitNone")}</p>` : "");
        },
      },
      {
        id: "budget", ok: (a) => a.budget > 0, fmt: { budget: ad },
        html: (a) => {
          const c = fromDirhams(a.budget);
          const v = { low: aed(D.range.lowCents), high: aed(D.range.highCents), sample: D.range.sample };
          return Q("pub.brief.q3", {}, "pub.brief.q3s") + K.ruler("budget", { min: 500, max: 4000, step: 50, value: a.budget, fmt: ad, band: [dirhams(D.range.lowCents), dirhams(D.range.highCents)], bandLabel: EV.t("pub.brief.band", v), label: EV.t("pub.brief.q3l") })
            + `<p class="lp-fit"><strong>${T("pub.brief.total", { total: aed(c + fee(c)), fee: aed(fee(c)) })}</strong></p>`;
        },
      },
      {
        id: "plan", ok: (a) => !!a.plan,
        html: (a) => {
          const c = fromDirhams(a.budget);
          const more = a.plan === "upfront" ? choice("upPct", EV.t("pub.brief.upPct"), [25, 50].map((p) => ({ v: String(p), label: `${p}%` })), a)
            : a.plan === "kpi" ? choice("metric", EV.t("pub.brief.metric"), ["views", "likes", "impressions"].map((m) => ({ v: m, label: EV.t(`pub.brief.m.${m}`) })), a)
              + choice("target", EV.t("pub.brief.target"), KPI_TARGETS[a.metric].map((n) => ({ v: String(n), label: num(n) })), a)
              + choice("days", EV.t("pub.brief.days"), [7, 14, 30].map((n) => ({ v: String(n), label: EV.t("pub.brief.daysV", { n }) })), a)
              + choice("kpiPct", EV.t("pub.brief.kpiPct"), [25, 50].map((p) => ({ v: String(p), label: `${p}%` })), a)
              + K.info(EV.t("pub.brief.kpiInfoH"), T("pub.brief.kpiInfo", { hours: D.pay.checkHours })) : "";
          return Q("pub.brief.q4", {}, "pub.brief.q4s") + K.options("plan", ["approval", "upfront", "kpi"].map((p) => ({ v: p, label: EV.t(`pub.brief.p.${p}`), hint: EV.t(`pub.brief.p.${p}H`), icon: { approval: "✅", upfront: "💸", kpi: "🎯" }[p] })), [a.plan])
            + (a.plan ? `${more}${K.planBar(K.partsFromTerms(EV.engine.terms(briefTerms(a)), c), { cur: "AED" })}` : "");
        },
      },
      {
        id: "review",
        html: (a) => {
          const c = fromDirhams(a.budget);
          return Q("pub.brief.q5", {}, "pub.brief.q5s") + K.facts([
            [EV.t("pub.brief.fWork"), esc(workOf(a)), EV.t("pub.brief.src")],
            [EV.t("pub.brief.fWho"), T("pub.brief.whoV", { niches: (a.niches || []).join(", "), n: num(a.minF) }), EV.t("pub.brief.src")],
            [EV.t("pub.brief.fBudget"), T("pub.brief.budgetV", { budget: aed(c), total: aed(c + fee(c)) }), EV.t("pub.brief.src")],
            [EV.t("pub.brief.fPay"), esc(briefPlanV(a)), EV.t("pub.brief.src")],
          ]) + K.planBar(K.partsFromTerms(EV.engine.terms(briefTerms(a)), c), { cur: "AED" }) + K.notes([EV.t("pub.brief.n1"), EV.t("pub.brief.n2")]);
        },
      },
    ],
    lastLabel: EV.t("pub.brief.send"),
    finish: (a) => finishing("brief", () => {
      opened("brief");
      const c = fromDirhams(a.budget);
      const who = EV.t("pub.brief.whoV", { niches: (a.niches || []).join(", "), n: num(a.minF) });
      EV.dispatch(web("brief_saved", { text: EV.t("pub.brief.text", { work: workOf(a), budget: aed(c), who, plan: briefPlanV(a).toLowerCase() }), offerCents: c, work: workOf(a), terms: briefTerms(a), ch: "x" }));
    }),
    doneHtml: () => K.done({ title: EV.t("pub.brief.doneH"), line: EV.t("pub.brief.doneL") }),
  });
  const briefHave = (s) => s.brand.brief && !["brief_ask", "brief_review"].includes(s.brand.stage) && (() => K.done({ title: EV.t("pub.brief.haveH"), line: EV.t("pub.brief.haveL") }));
  reg("brief", "Finish the brief (pick.)", (ctx) => wizPage("brief", BRIEF, ctx.state, ctx, briefHave(ctx.state)), wizMount("brief", BRIEF));
  linkDocs("brief", "The brief in 4 taps (pick.evra.world/…)", `<p><strong>What it's for.</strong> Glow Co.'s brief without a form: what to post (a number per type), who (niche chips, a follower slider and a live count of creators on EVRA who fit), the budget on an AED ruler over what creators like this got, with the total and EVRA's 5% shown under it, and how to pay as three honest plan cards (all on approval, part upfront with its %, or part at a goal: views, likes or impressions, a target, a number of days and the % riding on it). Each plan shows as one segmented bar. Then one review screen.</p><p><strong>Events.</strong> <code>brief_open</code>, then <code>brief_saved {text, offerCents, work, terms, ch: "x"}</code>; Evra answers in the chat with the brief and the best match.</p>`, ["X5", "B2", "C10"], ["Tap instead of type", "Totals include EVRA's 5%", "No plan is pre-picked", "A goal says how it's checked"]);

  // ---------- public/notify: what Evra sends and where, then how often ----------
  EV.copy.add({
    "pub.notify.q1": "Where should Evra *reach* you?", "pub.notify.q1s": "Pick a place for each, or turn it off.",
    "pub.notify.k.offers": "Offers from brands", "pub.notify.k.bounties": "Bounties (a set price per approved post)", "pub.notify.k.updates": "Deal updates", "pub.notify.k.money": "Money moves",
    "pub.notify.c.x": "On X", "pub.notify.c.app": "In the app", "pub.notify.c.off": "Off",
    "pub.notify.q2": "How *often*?", "pub.notify.q2s": "Evra never sends more than 3 offers a week.",
    "pub.notify.f.fewer": "Fewer", "pub.notify.f.fewerH": "Only the best fits", "pub.notify.f.normal": "Normal", "pub.notify.f.normalH": "Anything that fits your setup", "pub.notify.f.more": "More", "pub.notify.f.moreH": "Also near-fits and new bounties",
    "pub.notify.save": "Save",
    "pub.notify.doneH": "Saved", "pub.notify.doneL": "Evra only sends what you picked, where you picked it.",
  });
  const KINDS = ["offers", "bounties", "updates", "money"];
  const NOTIFY = K.wizard({
    key: "pub.notify",
    init: (ctx) => {
      const n = ctx.state.creator.notify;
      const a = { freq: n.freq || "normal" };
      for (const k of KINDS) a[`w_${k}`] = n[k] ? n.where?.[k] || ctx.state.creator.lastCh || "x" : "off";
      return a;
    },
    sample: () => ({ w_offers: "x", w_bounties: "x", w_updates: "app", w_money: "x", freq: "normal" }),
    steps: [
      { id: "where", html: (a) => Q("pub.notify.q1", {}, "pub.notify.q1s") + KINDS.map((k) => choice(`w_${k}`, EV.t(`pub.notify.k.${k}`), ["x", "app", "off"].map((c) => ({ v: c, label: EV.t(`pub.notify.c.${c}`) })), a)).join("") },
      { id: "freq", ok: (a) => !!a.freq, html: (a) => Q("pub.notify.q2", {}, "pub.notify.q2s") + K.options("freq", ["fewer", "normal", "more"].map((f) => ({ v: f, label: EV.t(`pub.notify.f.${f}`), hint: EV.t(`pub.notify.f.${f}H`) })), [a.freq]) },
    ],
    lastLabel: EV.t("pub.notify.save"),
    finish: (a) => finishing("notify", () => {
      const notify = { freq: a.freq, where: {} };
      for (const k of KINDS) (notify[k] = a[`w_${k}`] !== "off"), notify[k] && (notify.where[k] = a[`w_${k}`]);
      EV.dispatch(web("notify_saved", { notify, freq: a.freq, ch: "x" }));
    }),
    doneHtml: () => K.done({ title: EV.t("pub.notify.doneH"), line: EV.t("pub.notify.doneL") }),
  });
  reg("notify", "What Evra sends (pick.)", (ctx) => wizPage("notify", NOTIFY, ctx.state, ctx), wizMount("notify", NOTIFY));
  linkDocs("notify", "What Evra sends you (pick.evra.world/…)", `<p><strong>What it's for.</strong> Sara picks, for offers, bounties, deal updates and money moves, where Evra reaches her (on X, in the app, or off), then how often (fewer, normal, more). Two taps; nothing typed.</p><p><strong>Events.</strong> <code>notify_saved {notify: {offers, bounties, updates, money, where, freq}, freq, ch: "x"}</code>.</p>`, ["X3", "K5"], ["Every kind can be turned off", "Stay where the person is: each kind says where it arrives"]);

  // ---------- public/instagram: why, what EVRA reads, consent, Instagram's sign-in (mocked), checking, done ----------
  EV.copy.add({
    "pub.ig.h": "Prove your *numbers* once", "pub.ig.sub": "Brands on EVRA only see checked numbers. Connecting Instagram turns yours into a ✓.",
    "pub.ig.reads": "What EVRA reads", "pub.ig.readsV": "Followers, and views and likes on posts in a deal", "pub.ig.never": "What EVRA never does", "pub.ig.neverV": "Post, send messages, see your password or change anything",
    "pub.ig.keep": "How long", "pub.ig.keepV": "Until you disconnect, in one tap, in the chat or the app", "pub.ig.src": "EVRA's privacy policy",
    "pub.ig.consent": "Link @{ig} to @{handle} on X",
    "pub.ig.show": "Show my checked numbers to brands", "pub.ig.showH": "You can turn this off anytime.",
    "pub.ig.go": "Continue with Instagram",
    "pub.ig.mockH": "Instagram", "pub.ig.mockP": "EVRA wants to read your followers and post stats.",
    "pub.ig.mockAs": "Continue as {ig}", "pub.ig.mockNote": "Prototype mock: the real step is Instagram's own sign-in page. EVRA never sees your password.",
    "pub.ig.checkH": "Checking your *numbers*", "pub.ig.t1": "Signed in on Instagram", "pub.ig.t2": "Reading your followers", "pub.ig.t3": "Checking your recent posts",
    "pub.ig.sim": "Simulated in this prototype.",
    "pub.ig.doneH": "✓ {n} followers, checked now", "pub.ig.doneL": "Brands looking for creators like you see it with a ✓.",
    "pub.ig.claim": "You told Evra {claim} earlier. Instagram says {n}, and brands only ever see the checked number, so you're all set.",
    "pub.ig.connH": "Instagram is *connected*", "pub.ig.connL": "@{ig}: {n} followers, checked {when}.",
    "pub.ig.fFollowers": "Followers", "pub.ig.fSrc": "Instagram · checked {when}",
  });
  const igUi = (s) => local("ig", s, () => ({ step: "why", consent: false, show: true, ticks: 0 }));
  const igShow = (on) => `<label class="lp-switch"><input type="checkbox" role="switch" id="lp-ig-show"${on ? " checked" : ""}><span><strong>${T("pub.ig.show")}</strong><br><span class="pb-sub pb-small">${T("pub.ig.showH")}</span></span></label>`;
  function igRender(ctx) {
    const s = ctx.state;
    const ui = igUi(s);
    const ig = s.creator.ig;
    const v = { ig: D.creator.igHandle, handle: D.creator.handle };
    return lp("instagram", s, () => {
      if (ig && (isJust("instagram", s) || ui.step === "done")) {
        const n = num(ig.followers);
        const claim = s.creator.igClaim && Math.abs(s.creator.igClaim - ig.followers) >= 1000 ? `<p class="pb-note">${T("pub.ig.claim", { claim: num(s.creator.igClaim), n })}</p>` : "";
        return K.done({ title: EV.t("pub.ig.doneH", { n }), line: EV.t("pub.ig.doneL"), extra: claim + igShow(ig.show) });
      }
      if (ig) return `${Q("pub.ig.connH")}<p class="k-sub">${T("pub.ig.connL", { ...v, n: num(ig.followers), when: EV.when(ig.day, ig.time) })}</p>${igShow(ig.show)}${backChat()}${tagRow(["K3a"])}`;
      if (ui.step === "ig") {
        return `<div class="lp-ig"><p class="lp-ig-logo">${T("pub.ig.mockH")}</p><span class="lp-photo lp-photo--round">${esc(EV.initials(D.creator.name))}</span><p><strong>${esc(D.creator.igHandle)}</strong></p><p class="pb-sub pb-small">${T("pub.ig.mockP")}</p>
          <button type="button" class="a-btn a-btn--block lp-ig-btn" data-act="igok">${T("pub.ig.mockAs", v)}</button></div><p class="pb-note pb-small">${T("pub.ig.mockNote")}</p>${tagRow(["K3a", "K0b"])}`;
      }
      if (ui.step === "checking") {
        const rows = ["t1", "t2", "t3"].map((k, i) => `<li data-s="${i < ui.ticks ? "done" : i === ui.ticks ? "now" : "todo"}"><span>${T(`pub.ig.${k}`)}</span></li>`).join("");
        return `${Q("pub.ig.checkH")}<ol class="pb-tl">${rows}</ol><p class="pb-sub pb-small">${T("pub.ig.sim")}</p>`;
      }
      return `${Q("pub.ig.h", {}, "pub.ig.sub")}${K.facts([[EV.t("pub.ig.reads"), T("pub.ig.readsV"), EV.t("pub.ig.src")], [EV.t("pub.ig.never"), T("pub.ig.neverV"), EV.t("pub.ig.src")], [EV.t("pub.ig.keep"), T("pub.ig.keepV"), ""]])}
        <label class="a-check"><input type="checkbox" id="lp-ig-consent"${ui.consent ? " checked" : ""}><span>${T("pub.ig.consent", v)}</span></label>${igShow(ui.show)}
        ${cta(EV.t("pub.ig.go"), "ig", ui.consent)}${tagRow(["K3a", "K0b", "X3"])}`;
    });
  }
  // Instagram's own sign-in, then the checks one by one (simulated), then the engine stores the checked number.
  function igCheck(root, ui) {
    const deal = EV.state().dealNo;
    ui.step = "checking";
    ui.ticks = 1;
    redraw(root);
    const tick = () => {
      if (LOCAL.ig !== ui || EV.state().dealNo !== deal) return;
      ui.ticks += 1;
      if (ui.root?.isConnected) redraw(ui.root);
      if (ui.ticks < 3) return void setTimeout(tick, 600);
      ui.step = "done";
      EV.dispatch(web("ig_connected", { followers: D.creator.followers.instagram, show: ui.show }));
      finished("instagram");
    };
    setTimeout(tick, 600);
  }
  const IG_ON = lpOn({
    ig: (el, root) => { const ui = igUi(EV.state()); opened("instagram"); ui.step = "ig"; redraw(root); },
    igok: (el, root) => igCheck(root, igUi(EV.state())),
  }, {
    change(e, root) {
      const ui = igUi(EV.state());
      if (e.target.id === "lp-ig-consent") return (ui.consent = e.target.checked), redraw(root);
      if (e.target.id !== "lp-ig-show") return;
      ui.show = e.target.checked;
      if (EV.state().creator.ig) act(root, web("ig_show", { show: ui.show }));
    },
  });
  reg("instagram", "Connect Instagram (connections.)", igRender, (root, ctx) => { igUi(EV.state()).root = root; lpMount("instagram", IG_ON)(root, ctx); });
  linkDocs("instagram", "Prove your Instagram numbers (connections.evra.world/…)", `<p><strong>What it's for.</strong> Sara turns her follower count into a checked number brands can trust. The page says why, what EVRA reads and what it never does, then asks for a clear, unticked consent ("Link @sara.glow to @sara_creates on X") and whether brands may see the checked numbers. "Continue with Instagram" opens Instagram's own sign-in (mocked here, with no password field), then the checks tick one by one.</p><p><strong>Done.</strong> "✓ 32,400 followers, checked now", and a kind note if she told Evra a different number earlier (<code>creator.igClaim</code>). <strong>Events.</strong> <code>ig_open</code>, <code>ig_connected {followers, show}</code>, <code>ig_show {show}</code>.</p>`, ["K3a", "K0b", "X3"], ["Consent starts unticked", "No password ever on an EVRA page", "Brands only see checked numbers", "A different claim gets a kind note, never blame"]);

  // ---------- public/match: someone the brand should meet, with checked numbers and why she fits ----------
  EV.copy.add({
    "pub.match.h": "Someone you should *meet*", "pub.match.who": "@{handle} · {niche} · {city}", "pub.match.niche": "Beauty and skincare",
    "pub.match.ig": "Instagram", "pub.match.igV": "{n} followers ✓", "pub.match.igSrc": "Instagram · checked {when}", "pub.match.igNo": "Not connected yet", "pub.match.igNoSrc": "only checked numbers show here",
    "pub.match.eng": "Engagement", "pub.match.x": "X", "pub.match.xV": "{n} followers", "pub.match.xSrc": "X profile",
    "pub.match.rate": "Rate", "pub.match.rateV": "{low}–{high} for {work}", "pub.match.rateSrc": "her setup on EVRA",
    "pub.match.past": "Paid deals", "pub.match.pastNone": "New on EVRA", "pub.match.pastN": "{n} paid on EVRA", "pub.match.pastSrc": "EVRA's records",
    "pub.match.rating": "Rating", "pub.match.ratingV": "Shows from 5 deals",
    "pub.match.n1": "She makes beauty and skincare Reels for humid cities, which is what an SPF launch needs.",
    "pub.match.n2": "Your budget ({aedOffer}) is inside what creators like her got ({low}–{high}).",
    "pub.match.n3": "Nothing is booked until she says yes and you lock the money.",
    "pub.match.go": "Send her the offer", "pub.match.no": "Not her",
    "pub.match.noLine": "Okay. Tell Evra in the chat what to look for instead.",
    "pub.match.st.offered": "Offer sent · waiting for {first}", "pub.match.st.countered": "{first} countered · your call in the chat", "pub.match.st.agreed": "{first} said yes",
    "pub.match.st.declined": "{first} passed this time", "pub.match.st.on": "Deal on with {first}", "pub.match.st.wait": "Evra sends offers once you say GO",
    "pub.match.doneH": "Offer sent to {first}", "pub.match.doneL": "Evra tells you in the chat the moment she answers.",
  });
  const photo = (name) => `<span class="lp-photo" aria-hidden="true">${esc(EV.initials(name))}</span>`;
  function creatorFacts(s, cur) {
    const ig = s.creator.ig;
    const min = s.creator.setup.minCents ?? D.creator.minCents;
    const shown = ig?.show;
    const n = paidDeals(s).length;
    return K.facts([
      [EV.t("pub.match.ig"), shown ? T("pub.match.igV", { n: num(ig.followers) }) : T("pub.match.igNo"), shown ? EV.t("pub.match.igSrc", { when: EV.when(ig.day, ig.time) }) : EV.t("pub.match.igNoSrc")],
      ...(shown ? [[EV.t("pub.match.eng"), esc(`${D.creator.engagementPct}%`), EV.t("pub.match.igSrc", { when: EV.when(ig.day, ig.time) })]] : []),
      [EV.t("pub.match.x"), T("pub.match.xV", { n: num(D.creator.followers.x) }), EV.t("pub.match.xSrc")],
      [EV.t("pub.match.rate"), T("pub.match.rateV", { low: EV.money(min, cur), high: EV.money(Math.max(min, D.deal.amountCents), cur), work: D.deal.work }), EV.t("pub.match.rateSrc")],
      [EV.t("pub.match.past"), n ? T("pub.match.pastN", { n }) : T("pub.match.pastNone"), EV.t("pub.match.pastSrc")],
      [EV.t("pub.match.rating"), T("pub.match.ratingV"), EV.t("pub.match.pastSrc")],
    ]);
  }
  const matchUi = (s) => local("match", s, () => ({ no: false }));
  function matchRender(ctx) {
    const s = ctx.state;
    const ui = matchUi(s);
    const v = { first: D.creator.first, aedOffer: aed(s.deal.offerCents), low: aed(D.range.lowCents), high: aed(D.range.highCents) };
    return lp("match", s, () => {
      if (isJust("match", s)) return K.done({ title: EV.t("pub.match.doneH", v), line: EV.t("pub.match.doneL") });
      const st = s.deal.stage;
      const stKey = st === "offered" ? "offered" : st === "countered" || st === "brand_agreed" ? "countered" : st === "agreed" ? "agreed" : st === "declined" ? "declined" : AFTER_LOCK.includes(st) ? "on" : "wait";
      const can = s.brand.stage === "brief_review";
      const card = `<div class="lp-card"><div class="lp-person">${photo(D.creator.name)}<div><p class="pb-h2">${esc(D.creator.name)}</p><p class="pb-sub pb-small">${T("pub.match.who", { handle: D.creator.handle, niche: EV.t("pub.match.niche"), city: D.creator.city })}</p></div></div>${creatorFacts(s, "AED")}</div>`;
      const foot = ui.no ? `<p class="pb-note" role="status">${T("pub.match.noLine")}</p>${backChat()}`
        : can ? cta(EV.t("pub.match.go"), "go", true, `<button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="no">${T("pub.match.no")}</button>`)
          : `${pillLine(EV.t(`pub.match.st.${stKey}`, v), stKey === "agreed" || stKey === "on" ? "ok" : "violet")}${backChat()}`;
      return `${Q("pub.match.h")}${card}${K.notes([EV.t("pub.match.n1"), EV.t("pub.match.n2", v), EV.t("pub.match.n3")])}${foot}${tagRow(["K4", "K6", "X5"])}`;
    });
  }
  const MATCH_ON = lpOn({
    go: (el, root) => { opened("match"); EV.dispatch(web("match_go")); finished("match"); if (root.isConnected) redraw(root); },
    no: (el, root) => { opened("match"); matchUi(EV.state()).no = true; act(root, web("match_no")); },
  });
  reg("match", "Someone you should meet (connections.)", matchRender, lpMount("match", MATCH_ON));
  linkDocs("match", "Someone you should meet (connections.evra.world/…)", `<p><strong>What it's for.</strong> Boardy-style: lead with the match and why she fits. Sara's card (initials in a pinned-photo frame, niche, city), her checked numbers per platform with their source (Instagram ✓ only when she connected it and allowed brands to see it), her rate range, paid deals and rating from EVRA's own records ("New on EVRA" and "Shows from 5 deals" until there are some), and Evra's notes on why she fits. One button: "Send her the offer" (<code>match_go</code>, the same as GO in the chat), or "Not her".</p><p>Afterwards the status line says where it stands ("Offer sent · waiting for Sara").</p>`, ["K4", "K6", "X5"], ["Brands only see checked numbers", "Proof from EVRA's own records, never invented", "One action: send the offer"]);

  // ---------- public/offer: the creator answers an offer on one card ----------
  EV.copy.add({
    "pub.offer.h": "An offer from *{brand}*", "pub.offer.big": "{offer}",
    "pub.offer.work": "Work", "pub.offer.postBy": "Post by", "pub.offer.pay": "How you're paid", "pub.offer.usage": "Usage rights", "pub.offer.label": "Label", "pub.offer.src": "{brand}'s brief",
    "pub.offer.nAbove": "It's above your minimum of {min}.", "pub.offer.nBelow": "It's under your minimum of {min}: Counter asks for {rate}.",
    "pub.offer.nLock": "{brand} locks the money before you post, and it goes back to them only if you don't post.",
    "pub.offer.nNew": "{brand} is new on EVRA, so nothing you see here comes from ratings yet.",
    "pub.offer.yes": "Accept {offer}", "pub.offer.counter": "Counter at {rate}", "pub.offer.no": "Pass",
    "pub.offer.noneH": "No offer *yet*", "pub.offer.st.none": "Evra sends one here when a brand fits your setup.", "pub.offer.st.countered": "You countered at {rate} · waiting for the brand",
    "pub.offer.st.agreed": "You said yes · the brand is locking the money", "pub.offer.st.declined": "You passed on this one", "pub.offer.st.on": "Deal on",
    "pub.offer.done.yes": "You said yes", "pub.offer.done.yesL": "The brand locks the money next. Don't post until Evra says it's locked.",
    "pub.offer.done.counter": "Counter sent", "pub.offer.done.counterL": "Evra sent {rate} to the brand. A quick yes or no is coming.",
    "pub.offer.done.no": "Passed", "pub.offer.done.noL": "Evra told the brand. No reason needed.",
  });
  const offerUi = (s) => local("offer", s, () => ({ did: "" }));
  function offerRender(ctx) {
    const s = ctx.state;
    const ui = offerUi(s);
    const min = s.creator.setup.minCents ?? D.creator.minCents;
    const rate = inr(s.deal.counterCents ?? Math.max(D.deal.amountCents, min));
    const v = { brand: D.brand.name, offer: inr(s.deal.offerCents), min: inr(min), rate };
    return lp("offer", s, () => {
      if (isJust("offer", s) && ui.did) return K.done({ title: EV.t(`pub.offer.done.${ui.did}`, v), line: EV.t(`pub.offer.done.${ui.did}L`, v) });
      const st = s.deal.stage;
      if (st === "none") return `${Q("pub.offer.noneH")}<p class="k-sub">${T("pub.offer.st.none")}</p>${backChat()}${tagRow(["X5"])}`;
      const approvals = s.log.filter((e) => e.name === "approved").length;
      const facts = K.facts([
        [EV.t("pub.offer.work"), D.deal.deliverables.map((d) => K.pill(d)).join(" "), EV.t("pub.offer.src", v)],
        [EV.t("pub.offer.postBy"), esc(D.deal.postBy), EV.t("pub.offer.src", v)],
        [EV.t("pub.offer.usage"), esc(D.deal.usage), EV.t("pub.offer.src", v)],
        [EV.t("pub.offer.label"), esc(D.deal.disclosure), EV.t("pub.offer.src", v)],
      ]);
      const plan = `<div class="lp-card"><p class="pb-h3">${T("pub.offer.pay")}</p>${K.planBar(s.deal.milestones?.length ? partsNow(s) : K.partsFromTerms(s.deal.terms, s.deal.offerCents), { cur: "INR" })}</div>`;
      const notes = K.notes([EV.t(s.deal.offerCents >= min ? "pub.offer.nAbove" : "pub.offer.nBelow", v), EV.t("pub.offer.nLock", v), ...(approvals ? [] : [EV.t("pub.offer.nNew", v)])]);
      const stKey = st === "none" ? "none" : st === "countered" || st === "brand_agreed" ? "countered" : st === "agreed" ? "agreed" : st === "declined" ? "declined" : "on";
      const foot = st === "offered"
        ? `<div class="k-next"><button type="button" class="a-btn a-btn--violet a-btn--block" data-act="yes">${T("pub.offer.yes", v)}</button><button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="counter">${T("pub.offer.counter", v)}</button><div class="lp-row" style="justify-content:center"><button type="button" class="k-link" data-act="no">${T("pub.offer.no")}</button><button type="button" class="k-link" data-k-backchat>${esc(EV.t("kit.notNow"))}</button></div></div>`
        : `${pillLine(EV.t(`pub.offer.st.${stKey}`, v), stKey === "agreed" || stKey === "on" ? "ok" : "violet")}${backChat()}`;
      return `${Q("pub.offer.h", v)}<p class="lp-big">${esc(v.offer)}</p>${facts}${plan}${notes}${foot}${tagRow(["X5", "B2"])}`;
    });
  }
  const offerAct = (did) => (el, root) => { opened("offer"); offerUi(EV.state()).did = did; EV.dispatch(web(`offer_${did}`)); finished("offer"); if (root.isConnected) redraw(root); };
  const OFFER_ON = lpOn({ yes: offerAct("yes"), counter: offerAct("counter"), no: offerAct("no") });
  reg("offer", "An offer (deals.)", offerRender, lpMount("offer", OFFER_ON));
  linkDocs("offer", "An offer on one card (deals.evra.world/…)", `<p><strong>What it's for.</strong> Sara answers an offer without typing: the amount, the work as chips, the post-by date with its time zone, how she's paid as one bar, usage rights and the label rule, each with its source, and Evra's notes (above or under her minimum, and that the money is locked before she posts). Accept (<code>offer_yes</code>), Counter at her rate (<code>offer_counter</code>) or Pass (<code>offer_no</code>), the same as the reply words in the chat. Afterwards a status line says where it stands.</p>`, ["X5", "B2"], ["Lead with the amount", "Every fact says where it came from", "A quick yes or no is perfect"]);

  // ---------- public/review: the brand checks the post, then approves, asks for one change, or disputes ----------
  EV.copy.add({
    "pub.review.h": "{first}'s post is *live*", "pub.review.reel": "Reel · @{handle}",
    "pub.review.live": "Live", "pub.review.label": "Paid-partnership label", "pub.review.yes": "✓ Yes", "pub.review.no": "✗ Not found",
    "pub.review.src": "EVRA's check · {when}", "pub.review.auto": "Approves itself on", "pub.review.autoV": "{date}, if you don't reply", "pub.review.autoSrc": "the terms you locked",
    "pub.review.releases": "Approving releases {aedDue} to {first}.",
    "pub.review.n1": "It's live and labelled, as your brief asked.", "pub.review.n1b": "Something's missing: ask for a change before you approve.",
    "pub.review.approve": "Approve and release {aedDue}", "pub.review.change": "Ask for a change", "pub.review.changeUsed": "You've used your one change for this post.",
    "pub.review.noteL": "What should she change?", "pub.review.noteHint": "One round of changes. Evra passes it on word for word.", "pub.review.send": "Send the change",
    "pub.review.dispute": "Something's wrong? Open a dispute",
    "pub.review.disputeP": "The money stays locked and a person at EVRA looks at the brief, the post and both chats, within 2 working days.", "pub.review.disputeGo": "Open a dispute",
    "pub.review.st.none": "Nothing to review yet: Evra sends this when {first} posts", "pub.review.st.changes": "Change asked: “{note}” · {first} is on it",
    "pub.review.st.approved": "Approved · {aedDue} released to {first}", "pub.review.st.disputed": "Dispute open · a person at EVRA decides", "pub.review.st.done": "This deal is closed",
    "pub.review.done.approve": "Approved", "pub.review.done.approveL": "{aedDue} is on its way to {first}.",
    "pub.review.done.change": "Change sent", "pub.review.done.changeL": "Evra passed your note to {first}. The money stays locked until you approve.",
    "pub.review.done.dispute": "Dispute opened", "pub.review.done.disputeL": "The money stays locked. You'll hear from a person at EVRA within 2 working days.",
  });
  const reviewUi = (s) => local("review", s, () => ({ mode: "", note: "", did: "" }));
  function reviewRender(ctx) {
    const s = ctx.state;
    const ui = reviewUi(s);
    const d = s.deal;
    const v = { ...V(s), first: D.creator.first, handle: D.creator.handle };
    return lp("review", s, () => {
      if (isJust("review", s) && ui.did) return K.done({ title: EV.t(`pub.review.done.${ui.did}`, v), line: EV.t(`pub.review.done.${ui.did}L`, v) });
      const st = d.stage;
      if (st !== "posted") {
        const k = st === "changes" ? "changes" : ["approved", "paid", "settled"].includes(st) ? "approved" : st === "disputed" ? "disputed" : ["cancelled", "refunded", "declined"].includes(st) ? "done" : "none";
        return `${Q("pub.review.h", v)}${pillLine(EV.t(`pub.review.st.${k}`, { ...v, note: d.changesNote || "" }), k === "approved" ? "ok" : "violet")}${backChat()}${tagRow(["X7", "C10"])}`;
      }
      const lc = d.liveCheck || {};
      const when = lc.day != null ? EV.when(lc.day, lc.time) : EV.when(s.day, s.time);
      const post = `<figure class="lp-post"><span class="lp-play" aria-hidden="true">▶</span><figcaption><strong>${T("pub.review.reel", v)}</strong><span>${esc(String(d.postUrl || D.deal.postUrl).replace(/^https?:\/\/(www\.)?/, ""))}</span></figcaption></figure>`;
      const facts = K.facts([
        [EV.t("pub.review.live"), T(lc.live === false ? "pub.review.no" : "pub.review.yes"), EV.t("pub.review.src", { when })],
        [EV.t("pub.review.label"), T(lc.label === false ? "pub.review.no" : "pub.review.yes"), EV.t("pub.review.src", { when })],
        [EV.t("pub.review.auto"), T("pub.review.autoV", { date: dayLabel((d.postedDay ?? s.day) + D.deal.reviewDays) }), EV.t("pub.review.autoSrc")],
      ]);
      const ok = lc.live !== false && lc.label !== false;
      const plan = `<div class="lp-card"><p class="pb-small">${T("pub.review.releases", v)}</p>${K.planBar(partsNow(s), { cur: "AED" })}</div>`;
      const changeForm = `<form class="pb-form" data-form="change" novalidate><div class="pb-field"><label class="a-label" for="lp-note">${T("pub.review.noteL")}</label><textarea class="a-textarea" id="lp-note" rows="3" aria-describedby="lp-note-hint">${esc(ui.note)}</textarea><p class="pb-sub pb-small" id="lp-note-hint">${T("pub.review.noteHint")}</p></div><button type="submit" class="a-btn a-btn--violet a-btn--block" data-needtext${ui.note.trim() ? "" : " disabled"}>${T("pub.review.send")}</button></form>`;
      const disputeBox = `<div class="lp-card"><p>${T("pub.review.disputeP")}</p><button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="disputeGo">${T("pub.review.disputeGo")}</button></div>`;
      const foot = ui.mode === "change" ? changeForm : ui.mode === "dispute" ? disputeBox
        : `<div class="k-next"><button type="button" class="a-btn a-btn--violet a-btn--block" data-act="approve">${T("pub.review.approve", v)}</button>${d.changes >= 1 ? `<p class="pb-sub pb-small" style="text-align:center">${T("pub.review.changeUsed")}</p>` : `<button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="change">${T("pub.review.change")}</button>`}<button type="button" class="k-link" data-act="dispute">${T("pub.review.dispute")}</button></div>`;
      return `${Q("pub.review.h", v)}${post}${facts}${plan}${K.notes([EV.t(ok ? "pub.review.n1" : "pub.review.n1b"), EV.t("pub.review.releases", v)])}${foot}${tagRow(["X7", "C10", "PB1"])}`;
    });
  }
  const reviewDone = (did, ev) => (root) => { reviewUi(EV.state()).did = did; EV.dispatch(ev); finished("review"); if (root.isConnected) redraw(root); };
  const REVIEW_ON = lpOn({
    approve: (el, root) => reviewDone("approve", web("brand_approve"))(root),
    change: (el, root) => { Object.assign(reviewUi(EV.state()), { mode: "change", focus: "#lp-note" }); redraw(root); },
    dispute: (el, root) => { reviewUi(EV.state()).mode = "dispute"; redraw(root); },
    disputeGo: (el, root) => reviewDone("dispute", web("brand_dispute"))(root),
  }, {
    input(e, root) {
      if (e.target.id !== "lp-note") return;
      reviewUi(EV.state()).note = e.target.value;
      const b = root.querySelector("[data-needtext]");
      if (b) b.disabled = !e.target.value.trim();
    },
    submit(e, root) {
      if (e.target.dataset.form !== "change") return;
      const note = reviewUi(EV.state()).note.trim();
      if (note) reviewDone("change", web("brand_changes", { note }))(root);
    },
  });
  reg("review", "Review the post (deals.)", reviewRender, (root, ctx) => { lpMount("review", REVIEW_ON)(root, ctx); settle(root, reviewUi(EV.state())); });
  linkDocs("review", "Review the post (deals.evra.world/…)", `<p><strong>What it's for.</strong> Glow Co. checks Sara's post in one place: the post (a mock preview here), EVRA's checks (live ✓, paid-partnership label ✓, from <code>deal.liveCheck</code>), and the date it approves itself if they don't reply, as a plain date with no timer. Then one violet button, "Approve and release AED …" (<code>brand_approve</code>), one round of changes with a note (<code>brand_changes {note}</code>), or a dispute behind a short explanation (<code>brand_dispute</code>).</p>`, ["X7", "C10", "PB1"], ["No countdowns: the auto-approval date is a plain date", "One round of changes", "Disputes are decided by a person"]);

  // ---------- public/goal: the goal as a ring and the worker's checks ----------
  EV.copy.add({
    "pub.goal.h": "Your *goal*", "pub.goal.of": "of {target} {metric}",
    "pub.goal.fGoal": "Goal", "pub.goal.fGoalV": "{target} {metric} in {days} days", "pub.goal.fEnd": "Deadline", "pub.goal.fRide": "Riding on it", "pub.goal.fCheck": "Checks",
    "pub.goal.fCheckV": "Every {hours} hours · released by EVRA's oracle at the goal", "pub.goal.src": "the terms {brand} locked",
    "pub.goal.st.watching": "Watching · {left} {metric} to go", "pub.goal.st.review": "Held: a person at EVRA is checking a sudden jump",
    "pub.goal.st.hit": "Goal hit ✓ · {kpiAmount} released to you", "pub.goal.st.missed": "Goal missed · that part went back to the brand",
    "pub.goal.st.frozen": "Paused while a dispute is open", "pub.goal.st.closed": "Closed: the deal ended early",
    "pub.goal.n1": "If the goal isn't hit by {kpiEnd}, that part goes back to the brand. What you got on approval stays yours.",
    "pub.goal.n2": "Readings come from your connected Instagram account, never from screenshots.",
    "pub.goal.waitH": "Your goal starts when you *post*", "pub.goal.waitL": "{target} {metric} within {days} days of posting releases {kpiAmount} more.",
    "pub.goal.noneH": "No goal on this *deal*", "pub.goal.noneL": "This deal is paid on approval, with nothing riding on views or likes.",
  });
  function goalRender(ctx) {
    const s = ctx.state;
    const k = s.deal.kpi;
    const t = s.deal.terms || {};
    const pv = EV.engine.planVars(s, amountOf(s));
    return lp("goal", s, () => {
      if (!k) {
        if (!t.kpi) return `${Q("pub.goal.noneH")}<p class="k-sub">${T("pub.goal.noneL")}</p>${backChat()}${tagRow(["C10"])}`;
        return `${Q("pub.goal.waitH")}<p class="k-sub">${T("pub.goal.waitL", { target: num(t.kpi.target), metric: t.kpi.metric, days: t.kpi.days, kpiAmount: pv.kpiAmount })}</p>${backChat()}${tagRow(["C10"])}`;
      }
      const v = { ...pv, target: num(k.target), metric: k.metric, days: k.days, left: num(Math.max(0, k.target - k.value)), hours: D.pay.checkHours, brand: D.brand.name };
      const tone = k.status === "hit" ? "ok" : k.status === "missed" ? "warn" : "violet";
      return `${Q("pub.goal.h")}<div class="lp-goal">${K.ring(k.value, k.target, { label: num(k.value), sub: EV.t("pub.goal.of", v), size: 140 })}${K.spark(k.checks, k.target)}</div>
        ${pillLine(EV.t(`pub.goal.st.${k.status}`, v), tone)}
        ${K.facts([[EV.t("pub.goal.fGoal"), T("pub.goal.fGoalV", v), EV.t("pub.goal.src", v)], [EV.t("pub.goal.fEnd"), esc(dayLabel(k.endDay)), EV.t("pub.goal.src", v)], [EV.t("pub.goal.fRide"), esc(v.kpiAmount), EV.t("pub.goal.src", v)], [EV.t("pub.goal.fCheck"), T("pub.goal.fCheckV", v), ""]])}
        ${K.notes([EV.t("pub.goal.n1", v), EV.t("pub.goal.n2")])}${backChat()}${tagRow(["C10"])}`;
    });
  }
  reg("goal", "Your goal (deals.)", goalRender, lpMount("goal", lpOn({})));
  linkDocs("goal", "Your goal (deals.evra.world/…)", `<p><strong>What it's for.</strong> A page to keep: the goal as a ring and the worker's checks as a chart against the target line (views, likes or impressions, whichever the plan says), the deadline, the amount riding on it, and how it's checked: every 6 hours, released by EVRA's oracle at the goal. States: watching, held for review, hit, missed.</p>`, ["C10"], ["Pictures instead of paragraphs", "Metric-aware", "What happens if it's missed, said plainly"]);

  // ---------- public/bounty: a set price per approved post ----------
  EV.copy.add({
    "pub.bounty.h": "{bounty} per approved *{work}*",
    "pub.bounty.fBrand": "Brand", "pub.bounty.fReward": "Reward", "pub.bounty.fRewardV": "{bounty} for each {work} they approve", "pub.bounty.fBy": "Post by",
    "pub.bounty.fSpots": "Spots", "pub.bounty.fSpotsV": "{left} of {spots} left", "pub.bounty.src": "{brand}'s bounty", "pub.bounty.rules": "The rules",
    "pub.bounty.n1": "You're paid the same way as a deal: when the brand approves your post.", "pub.bounty.n2": "Evra only sends bounties to creators who said yes to them.",
    "pub.bounty.join": "I'm in",
    "pub.bounty.st.joined": "You're in · post by {by}", "pub.bounty.st.closed": "This bounty isn't open to you right now",
    "pub.bounty.doneH": "You're in", "pub.bounty.doneL": "Post your {work} by {by}, then send Evra the link in the chat.",
    "pub.bounty.moreH": "More like this?", "pub.bounty.more": "More like this", "pub.bounty.fewer": "Fewer",
  });
  function bountyRender(ctx) {
    const s = ctx.state;
    const B = D.bounty;
    const v = { bounty: inr(B.cents), work: B.work, brand: B.brand, by: B.by, left: B.left, spots: B.spots };
    return lp("bounty", s, () => {
      if (isJust("bounty", s)) return K.done({ title: EV.t("pub.bounty.doneH"), line: EV.t("pub.bounty.doneL", v) });
      const b = s.creator.bounty;
      const freq = s.creator.notify.freq;
      const more = `<section class="lp-card"><p class="pb-h3">${T("pub.bounty.moreH")}</p><div class="k-chips">${["more", "fewer"].map((f) => `<button type="button" class="k-chip" data-act="freq" data-v="${f}" aria-pressed="${freq === f}">${T(`pub.bounty.${f}`)}</button>`).join("")}</div></section>`;
      const foot = b === "sent" ? cta(EV.t("pub.bounty.join"), "join") : `${pillLine(EV.t(b === "joined" ? "pub.bounty.st.joined" : "pub.bounty.st.closed", v), b === "joined" ? "ok" : "")}${backChat()}`;
      return `${Q("pub.bounty.h", v)}${K.facts([[EV.t("pub.bounty.fBrand"), esc(B.brand), EV.t("pub.bounty.src", v)], [EV.t("pub.bounty.fReward"), T("pub.bounty.fRewardV", v), EV.t("pub.bounty.src", v)], [EV.t("pub.bounty.fBy"), esc(B.by), EV.t("pub.bounty.src", v)], [EV.t("pub.bounty.fSpots"), T("pub.bounty.fSpotsV", v), EV.t("pub.bounty.src", v)]])}
        <div class="lp-card"><p class="pb-h3">${T("pub.bounty.rules")}</p><div class="k-chips">${B.rules.map((r) => K.pill(r)).join("")}</div></div>
        ${K.notes([EV.t("pub.bounty.n1"), EV.t("pub.bounty.n2")])}${foot}${more}${tagRow(["K5"])}`;
    });
  }
  const BOUNTY_ON = lpOn({
    join: (el, root) => { opened("bounty"); EV.dispatch(web("bounty_join")); finished("bounty"); if (root.isConnected) redraw(root); },
    freq: (el, root) => act(root, web("notify_saved", { notify: el.dataset.v === "more" ? { bounties: true, freq: "more" } : { freq: "fewer" }, ch: "x" })),
  });
  reg("bounty", "A bounty (deals.)", bountyRender, lpMount("bounty", BOUNTY_ON));
  linkDocs("bounty", "A bounty (deals.evra.world/…)", `<p><strong>What it's for.</strong> An open call with a set price for every approved post (<code>D.bounty</code>): the brand, the reward per approved Reel, the rules as chips, the deadline and the spots honestly left. One button, "I'm in" (<code>bounty_join</code>), and a "More like this?" footer that saves how often Evra sends bounties.</p>`, ["K5"], ["Spots left are real, never a fake countdown", "Paid on approval like any deal", "Sent only to creators who said yes to bounties"]);

  // ---------- public/lock: the honest paywall (plan, total, trust line, X sign-in once, method, Lock) ----------
  EV.copy.add({
    "pub.lock.h": "Lock the payment for {first}'s *post*", "pub.lock.sub": "{work} · post by {postBy}",
    "pub.lock.planH": "How {first} is paid", "pub.lock.qPrice": "{first}'s price", "pub.lock.qFee": "EVRA's 5%", "pub.lock.qTotal": "You pay", "pub.lock.src": "the deal you agreed",
    "pub.lock.t1": "Back to you if there's no post by {postBy}.", "pub.lock.t2": "No reply within {reviewDays} days of her post approves it automatically.",
    "pub.lock.t3": "Cancel before she posts and she keeps a {killPct}% kill fee ({aedKillEx}); the rest comes back to you.",
    "pub.lock.kpiH": "How the goal is checked", "pub.lock.kpiHow": "EVRA's worker reads the post every {hours} hours through {first}'s connected Instagram account. That part is released only on a signed reading at the goal; a missed goal comes back to you, fee included.",
    "pub.lock.about": "AED amounts are about. You're charged {usdTotal} in test dollars: no real money moves in this prototype.",
    "pub.lock.go": "Continue",
    "pub.lock.trust": "Held safely, and released only on the terms you agreed.",
    "pub.lock.payH": "How do you want to *pay*?", "pub.lock.payS": "Pick one. Nothing is added on.",
    "pub.lock.card": "Card", "pub.lock.cardHint": "This prototype never asks for card details.",
    "pub.lock.bank": "Bank transfer", "pub.lock.bankHint": "In this demo the transfer arrives at once.",
    "pub.lock.accept": "Locking accepts these terms: {first}'s price and EVRA's 5%, the plan above, approval after {reviewDays} days without a reply, the {killPct}% kill fee if you cancel before the post, and a person at EVRA deciding any dispute.",
    "pub.lock.lock": "Lock {total}",
    "pub.lock.doneH": "Locked ✓ {first} can start", "pub.lock.doneL": "Evra told her in the chat. You'll hear from Evra when she posts.",
    "pub.lock.doneUp": "{aedUpfront} went to {first} now, as agreed. Evra told her in the chat.",
    "pub.lock.notH": "Not ready to *lock* yet", "pub.lock.notP": "Both sides agree in the chat first. Evra sends you this link the moment they do.",
    "pub.lock.declinedP": "Nothing to lock: this offer was declined, so nothing was agreed.",
  }, {
    "pub.lock.qTotal": { plan: ["G4.1", "B2"], rule: "The brand's view of the one quote: creator's price · EVRA's 5% · You pay, before any sign-in." },
    "pub.lock.t1": { plan: ["G4.2"], rule: "Money back if there's no post: said in the trust line, never in small print." },
    "pub.lock.accept": { plan: ["G4.5", "B2"], rule: "Locking accepts the plan, the review window, the kill fee and how disputes are decided, so the page says so right above the button." },
  });
  const lockUi = (s) => local("lock", s, () => ({ go: false, method: "" }));
  function lockStep(s, ui) {
    const st = s.deal.stage;
    if (st !== "agreed") return "notready";
    if (!ui.go) return "review";
    return s.brand.signedIn ? "method" : "signin";
  }
  function lockRender(ctx) {
    const s = ctx.state;
    const ui = lockUi(s);
    const v = V(s);
    return lp("lock", s, () => {
      if (isJust("lock", s)) return K.done({ title: EV.t("pub.lock.doneH", v), line: EV.t(v.plan === "upfront" ? "pub.lock.doneUp" : "pub.lock.doneL", v), extra: `<button type="button" class="k-link" data-act="receipt">${T("pub.lp.receipt")}</button>` });
      const step = lockStep(s, ui);
      if (step === "notready") return `${Q("pub.lock.notH")}<p class="k-sub">${T(s.deal.stage === "declined" ? "pub.lock.declinedP" : "pub.lock.notP")}</p>${backChat()}${tagRow(["X6", "U1"])}`;
      const signedAtStart = s.brand.signedIn && !since(s, "lock_link_sent").some((e) => e.name === "code_ok");
      const steps = signedAtStart ? ["review", "method"] : ["review", "signin", "method"];
      const prog = `<div class="k-wiz-top">${K.progress(steps.indexOf(step) + 1, steps.length)}<span class="k-count">${esc(EV.t("kit.step", { n: steps.indexOf(step) + 1, total: steps.length }))}</span></div>`;
      const quote = K.facts([[T("pub.lock.qPrice", v), esc(v.aedAmount), EV.t("pub.lock.src")], [EV.t("pub.lock.qFee"), esc(v.aedFee), ""], [EV.t("pub.lock.qTotal"), `<strong class="lp-total">${esc(v.total)}</strong>`, ""]]);
      const plan = `<div class="lp-card"><p class="pb-h3">${T("pub.lock.planH", v)}</p>${K.planBar(partsNow(s), { cur: "AED" })}${v.plan === "kpi" ? K.info(EV.t("pub.lock.kpiH"), T("pub.lock.kpiHow", v)) : ""}</div>`;
      if (step === "review") {
        return `${prog}${Q("pub.lock.h", v, "pub.lock.sub")}<p class="lp-big">${esc(v.total)}</p>${plan}${quote}${K.notes([EV.t("pub.lock.t1", v), EV.t("pub.lock.t2", v), EV.t("pub.lock.t3", v)])}
          <p class="pb-sub pb-small">${T("pub.lock.about", v)}</p>${cta(EV.t("pub.lock.go"), "go")}${tagRow(["X6", "U1", "U5", "B2", "G4.2"])}`;
      }
      if (step === "signin") {
        return `${prog}${Q("pub.lp.signinX", {}, "")}<p class="k-sub">${T("pub.lp.signinXs", { who: D.brand.handle })}</p><div class="lp-person">${photo(D.brand.name)}<p><strong>${esc(D.brand.name)}</strong><br><span class="pb-sub pb-small">@${esc(D.brand.handle)} · 𝕏</span></p></div>
          ${cta(EV.t("pub.lp.continueAs", { who: D.brand.handle }), "xsign")}<p class="pb-sub pb-small">${T("pub.lp.demoX")}</p>${tagRow(["X6", "U1"])}`;
      }
      const m = ui.method;
      return `${prog}${Q("pub.lock.payH", {}, "pub.lock.payS")}${K.options("method", ["card", "bank"].map((k) => ({ v: k, label: EV.t(`pub.lock.${k}`), hint: EV.t(`pub.lock.${k}Hint`), icon: k === "card" ? "💳" : "🏦" })), m ? [m] : [])}
        ${quote}<p class="pb-small">${T("pub.lock.accept", v)}</p>${cta(EV.t("pub.lock.lock", v), "lock", !!m)}${tagRow(["X6", "U5", "G4.5"])}`;
    });
  }
  const LOCK_ON = lpOn({
    go: (el, root) => { opened("lock"); lockUi(EV.state()).go = true; redraw(root); },
    xsign: (el, root) => { opened("lock"); lockUi(EV.state()).go = true; say(EV.t("pub.lp.continueAs", { who: D.brand.handle })); act(root, web("lock_code_ok")); },
    lock: (el, root) => {
      const ui = lockUi(EV.state());
      if (!ui.method) return;
      opened("lock");
      EV.dispatch(web("lock_method", { method: ui.method }));
      EV.dispatch(web("lock_locked", { method: ui.method }));
      finished("lock");
      say(EV.t("pub.lock.doneH", V(EV.state())));
      if (root.isConnected) redraw(root);
    },
    receipt: (el, root) => root.__ctx?.go?.("public/receipt"),
    pick: (el, root) => { if (el.dataset.kPick === "method") (lockUi(EV.state()).method = el.dataset.v), redraw(root); },
  });
  reg("lock", "Lock the payment (payments.)", lockRender, lpMount("lock", LOCK_ON));
  linkDocs("lock", "Lock the payment (payments.evra.world/…)", `<p><strong>What it's for.</strong> The honest paywall: Glow Co. opens this link once both sides agree and locks Sara's price plus EVRA's 5%, so she can start. The plan as one segmented bar in AED (upfront, on approval, at the goal), the price, EVRA's 5% and the total as three plain lines, and the trust line: back to you if there's no post by the deadline, auto-approval after 5 days, the 25% kill fee. No strikethrough prices, no countdowns, nothing pre-ticked.</p><p><strong>Steps.</strong> Review → Sign in with X once per browser (<code>lock_code_ok</code>; skipped when this browser is already signed in) → card or bank → Lock (<code>lock_method</code>, <code>lock_locked</code>). Done: "Locked ✓ Sara can start" with the receipt link; Evra says it in both chats. Opened again: "Already used".</p>`, ["X6", "U1", "U5", "B2", "G4.1", "G4.2", "G4.5", "C10"], ["The full total, fee included, before any sign-in", "A trust line instead of pressure", "Nothing pre-selected", "One violet button"]);

  // =====================================================================================
  // public/paid: the creator gets paid (G5, U1, B4 linked accounts, U4 Arabic and Hindi; X8)
  // =====================================================================================
  EV.copy.add({
    "pub.lang": "Language",
    "pub.st.doing": " (in progress)",
    "pub.paid.from": "From {brand}",
    "pub.paid.fromSub": "{brandCity} · {category}",
    "pub.paid.h1": "{brand} approved your post",
    "pub.paid.full": "You receive the full amount",
    "pub.paid.about": "₹ is about: {usd} in test dollars, on a test network. No real money moves.",
    "pub.paid.steps": "{n} steps: {list}",
    "pub.paid.sep": ", ",
    "pub.paid.sX": "sign in with X", "pub.paid.sLink": "link your account", "pub.paid.sBank": "add your bank once", "pub.paid.sGet": "receive",
    "pub.paid.why": "Only you can open this link. Signing in with X proves you're {xhandle}. EVRA reads only your handle and picture.",
    "pub.paid.continue": "Continue as {xhandle}",
    "pub.paid.demoX": "Demo: no real X login happens.",
    "pub.paid.signedAs": "Signed in with X as {xhandle}",
    "pub.paid.linkH": "Link your account",
    "pub.paid.knownH": "Filled in for you",
    "pub.paid.kFrom": "From", "pub.paid.kAmount": "Amount", "pub.paid.kX": "X account", "pub.paid.kBank": "Bank",
    "pub.paid.keepH": "What EVRA keeps",
    "pub.paid.kWhat": "What", "pub.paid.kWhatV": "Your X handle, and your bank account and PAN once you add them.",
    "pub.paid.kWhy": "Why", "pub.paid.kWhyV": "To send your money and the tax paperwork.",
    "pub.paid.kWho": "Who sees it", "pub.paid.kWhoV": "EVRA and the licensed payout partner. Never the brand.",
    "pub.paid.kDel": "Deleting it", "pub.paid.kDelV": "Unlink under Linked accounts. That also stops every message from EVRA on X.",
    "pub.paid.consent": "Link my X account {xhandle} to my EVRA payouts",
    "pub.paid.linkGo": "Link and continue",
    "pub.paid.linked": "Account linked.",
    "pub.paid.bankH": "Add your bank once",
    "pub.paid.bankP": "Bank details only ever go on this page, never in a DM.",
    "pub.paid.fHolder": "Account holder", "pub.paid.fHolderHint": "The name on the bank account.",
    "pub.paid.fAccount": "Account number", "pub.paid.fAccountHint": "9 to 18 digits.",
    "pub.paid.fIfsc": "IFSC", "pub.paid.fIfscHint": "11 characters, like HDFC0001234.",
    "pub.paid.fPan": "PAN", "pub.paid.fPanHint": "10 characters, like ABCDE1234F.",
    "pub.paid.eHolder": "Enter the name on the account.",
    "pub.paid.eAcct": "Account numbers have 9 to 18 digits.",
    "pub.paid.eIfsc": "An IFSC looks like HDFC0001234: 4 letters, a zero, then 6 letters or digits.",
    "pub.paid.ePan": "A PAN looks like ABCDE1234F: 5 letters, 4 digits, then 1 letter.",
    "pub.paid.bankErr": "Check the bank details: {n} to fix.",
    "pub.paid.bankNote": "Only a masked label like HDFC ••4321 is kept. Demo: use made-up details; nothing leaves this page.",
    "pub.paid.bankSave": "Save bank details",
    "pub.paid.bankSaved": "Bank saved as {bank}.",
    "pub.paid.getH": "Receive your money",
    "pub.paid.accountsH": "Linked accounts",
    "pub.paid.aX": "X account", "pub.paid.aXV": "{xhandle} · linked",
    "pub.paid.aBank": "Payout destination",
    "pub.paid.aNote": "Payouts go to a bank account, nowhere else.",
    "pub.paid.receive": "Receive {amount}",
    "pub.paid.fee": "You pay nothing: {brand} paid EVRA's 5% on top.",
    "pub.paid.sendingH": "Sending {amount} to {bank}",
    "pub.paid.t1": "X login confirmed", "pub.paid.t2": "Amount checked", "pub.paid.t3": "Sent to your bank",
    "pub.paid.sim": "Simulated in this prototype: in the app each tick comes from the payout system as it really finishes.",
    "pub.paid.paidH": "Paid: {amount} is on its way to {bank}",
    "pub.paid.first": "First deal on EVRA",
    "pub.paid.rBrand": "Brand", "pub.paid.rPost": "Post", "pub.paid.rAmount": "You receive", "pub.paid.rBank": "Bank", "pub.paid.rId": "Receipt",
    "pub.paid.qH": "Work with {brand} again?",
    "pub.paid.qOpt": "Optional",
    "pub.paid.qYes": "Yes", "pub.paid.qNo": "No", "pub.paid.qSkip": "Skip",
    "pub.paid.qThanks": "Thanks, noted. Only EVRA sees this.",
    "pub.paid.qSkipped": "Skipped.",
    "pub.paid.refH": "Know a brand that should pay creators this way?",
    "pub.paid.refL": "A message you send them yourself",
    "pub.paid.refHint": "Edit it as you like. EVRA never sends it for you.",
    "pub.paid.refText": "Hi! I just got paid for a brand deal through EVRA. The brand locks the payment before I post and pays only for work it approves, plus a 5% fee. Creators pay nothing. If you work with creators, take a look: evra.world/join/{handle}",
    "pub.paid.refCopy": "Copy message",
    "pub.paid.refCopied": "Copied. Paste it into a DM or an email to the brand.",
    "pub.paid.refSelect": "Selected. Press Ctrl+C to copy it.",
    "pub.paid.refTerms": "If a brand you refer books creators, you get 20% of EVRA's fee on its deals. Posting about EVRA earns nothing.",
    // What this payout collects (engine v4: whatever is collectable), and why it was released.
    "pub.paid.what.upfront": "Your {upfrontPct}% upfront", "pub.paid.what.approval": "Your approval part", "pub.paid.what.full": "Your full price",
    "pub.paid.what.kpi": "Your goal bonus", "pub.paid.what.kill": "Your kill fee", "pub.paid.what.settled": "Your settled share ({pct}%)",
    "pub.paid.what.many": "Everything released to you so far",
    "pub.paid.reason.upfront": "{brand} locked the payment, so this part is yours now, before you post.",
    "pub.paid.reason.auto": "{brand} didn't reply within {reviewDays} days, so your post was approved automatically, as they agreed when they locked.",
    "pub.paid.reason.kpi": "Your Reel reached {target} {metric} ({likes} at the last check). EVRA's worker read it and signed the reading.",
    "pub.paid.reason.kill": "{brand} cancelled the deal before your post, so you keep {killPct}% of what was locked.",
    "pub.paid.reason.settled": "A person at EVRA settled the dispute: {pct}% of what was locked is yours.",
    "pub.paid.reason.many": "Released to you so far: {list}.",
    "pub.paid.rPart": "Part",
    "pub.paid.nextApprove": "Next: the other {due} is released when {brand} approves your post.",
    "pub.paid.nextKpi": "Next: {kpiAmount} more if the Reel reaches {target} {metric} by {kpiEnd}. EVRA's worker checks every {hours} hours.",
    "pub.paid.nextReview": "Next: a person at EVRA is checking a sudden jump in your {metric} before anything more is released.",
    // Where things stand when there's nothing to collect.
    "pub.paid.now.notH": "Not ready yet", "pub.paid.now.not": "Nothing to collect yet. @evra sends you this link the moment money is released to you.",
    "pub.paid.now.agreedH": "Waiting for {brand} to lock the payment", "pub.paid.now.agreed": "Don't post yet: @evra tells you the moment the money is locked for you.",
    "pub.paid.now.declinedH": "Nothing to collect", "pub.paid.now.declined": "This offer was declined, so nothing was agreed and nothing is owed.",
    "pub.paid.now.lockedH": "Your {amount} is locked for you", "pub.paid.now.locked": "Post {work} by {postBy}, then send @evra the post link. {due} is released when {brand} approves it.",
    "pub.paid.now.lockedKpi": "Post {work} by {postBy}, then send Evra the post link. {due} is released when {brand} approves it, and {kpiAmount} more if the Reel reaches {target} {metric} within {kpiDays} days.",
    "pub.paid.now.lockedUpH": "Your upfront part is paid", "pub.paid.now.lockedUp": "Post {work} by {postBy}, then send @evra the post link. The other {due} is released when {brand} approves it.",
    "pub.paid.now.changesH": "{brand} asked for a change", "pub.paid.now.changes": "“{note}”. Edit your post, then send @evra the new link. Your money stays locked.",
    "pub.paid.now.postedH": "Your post is with {brand}", "pub.paid.now.posted": "They approve it or ask for one change. No reply by {reviewEnd} approves it automatically, and {due} is released to you.",
    "pub.paid.now.kpiH": "Your likes goal", "pub.paid.now.kpi": "You've collected {paidSoFar} for this deal so far.",
    "pub.paid.now.allH": "All paid", "pub.paid.now.all": "You've collected {paidSoFar} for this deal. Each payout has its own receipt.",
    "pub.paid.now.disputedH": "Dispute open", "pub.paid.now.disputed": "The {held} still locked stays locked while a person at EVRA looks at the brief, the post and both chats. You'll hear back within 2 working days.",
    "pub.paid.now.cancelledH": "Deal cancelled", "pub.paid.now.cancelled": "{brand} cancelled before your post. You kept the {killPct}% kill fee: {kill}.",
    "pub.paid.now.settledH": "Dispute settled", "pub.paid.now.settled": "A person at EVRA settled the dispute: you received {settle}, {pct}% of what was locked.",
    "pub.paid.now.refundedH": "The post deadline passed", "pub.paid.now.refunded": "No post by {postBy}, so the locked money went back to {brand} automatically. Nothing is owed.",
  }, {
    "pub.paid.what.upfront": { plan: ["G5.1", "B2"], rule: "The page says what it's collecting: the upfront part, the approval part, a likes bonus, a kill fee or a settled share." },
    "pub.paid.now.kpi": { plan: ["C10", "G6.4"], rule: "Nothing to collect: the page shows where things stand (the likes goal, the review, a dispute) instead of an empty step." },
    "pub.paid.full": { plan: ["B2", "G5.1"], rule: "The creator's view of the quote: you receive the full price, never minus EVRA's fee." },
    "pub.paid.steps": { plan: ["G5.1"], rule: "Before X sign-in: the amount, the real step count, and why the login is needed." },
    "pub.paid.consent": { plan: ["G5.3", "B4"], rule: "Starts unticked, under a full-size note on what's kept." },
    "pub.paid.fee": { plan: ["G1.7", "B2"], rule: "Creators pay nothing. No fee line is ever shown to the creator." },
    "pub.paid.refH": { plan: ["G5.7", "G10.1", "G10.2"], rule: "Once, after the first payout, as text the creator sends herself." },
  });
  // U4: the key money strings in Arabic and Hindi. Drafts: a native speaker must check them.
  EV.copy.add({
    "pub.lang.ar": "اللغة", "pub.lang.hi": "भाषा",
    "pub.w.offer.ar": "عرض", "pub.w.agreed.ar": "متفق", "pub.w.locked.ar": "مقفل", "pub.w.delivered.ar": "تم التسليم", "pub.w.paid.ar": "مدفوع",
    "pub.w.offer.hi": "ऑफ़र", "pub.w.agreed.hi": "सहमत", "pub.w.locked.hi": "लॉक", "pub.w.delivered.hi": "डिलीवर", "pub.w.paid.hi": "भुगतान हुआ",
    "pub.railL.ar": "أين وصلت الصفقة", "pub.railL.hi": "डील कहाँ तक पहुँची",
    "pub.stepOf.ar": "الخطوة {n} من {total}: {label}", "pub.stepOf.hi": "चरण {n} / {total}: {label}",
    "pub.help.ar": "هل هناك مشكلة؟ راسل @evra", "pub.help.hi": "कुछ गड़बड़ है? @evra को मैसेज करें",
    "pub.backX.ar": "العودة إلى X", "pub.backX.hi": "X पर वापस जाएं",
    "pub.paid.from.ar": "من {brand}", "pub.paid.from.hi": "{brand} की ओर से",
    "pub.paid.h1.ar": "وافقت {brand} على منشورك", "pub.paid.h1.hi": "{brand} ने आपकी पोस्ट मंज़ूर कर दी",
    "pub.paid.full.ar": "المبلغ كاملًا لك", "pub.paid.full.hi": "पूरी रकम आपकी",
    "pub.paid.about.ar": "المبلغ بالروبية تقريبي: {usd} بدولارات تجريبية على شبكة تجريبية. لا تنتقل أموال حقيقية.",
    "pub.paid.about.hi": "₹ की रकम अनुमानित है: टेस्ट नेटवर्क पर {usd} टेस्ट डॉलर। असली पैसा नहीं जाता।",
    "pub.paid.steps.ar": "الخطوات ({n}): {list}", "pub.paid.steps.hi": "{n} चरण: {list}",
    "pub.paid.sep.ar": "، ",
    "pub.paid.sX.ar": "تسجيل الدخول عبر X", "pub.paid.sLink.ar": "ربط حسابك", "pub.paid.sBank.ar": "إضافة حسابك البنكي مرة واحدة", "pub.paid.sGet.ar": "الاستلام",
    "pub.paid.sX.hi": "X से साइन इन", "pub.paid.sLink.hi": "अपना खाता लिंक करना", "pub.paid.sBank.hi": "बैंक खाता एक बार जोड़ना", "pub.paid.sGet.hi": "पैसे पाना",
    "pub.paid.why.ar": "لا يفتح هذا الرابط أحد غيرك. تسجيل الدخول عبر X يثبت أنك {xhandle}. لا تقرأ EVRA سوى اسم المستخدم والصورة.",
    "pub.paid.why.hi": "यह लिंक सिर्फ़ आप खोल सकते हैं। X से साइन इन करने से साबित होता है कि आप {xhandle} हैं। EVRA सिर्फ़ आपका हैंडल और फ़ोटो देखता है।",
    "pub.paid.continue.ar": "المتابعة باسم {xhandle}", "pub.paid.continue.hi": "{xhandle} के रूप में आगे बढ़ें",
    "pub.paid.signedAs.ar": "تم تسجيل الدخول عبر X باسم {xhandle}", "pub.paid.signedAs.hi": "X से {xhandle} के रूप में साइन इन",
    "pub.paid.linkH.ar": "ربط حسابك", "pub.paid.linkH.hi": "अपना खाता लिंक करें",
    "pub.paid.linkGo.ar": "الربط والمتابعة", "pub.paid.linkGo.hi": "लिंक करें और आगे बढ़ें",
    "pub.paid.bankH.ar": "إضافة حسابك البنكي مرة واحدة", "pub.paid.bankH.hi": "अपना बैंक खाता एक बार जोड़ें",
    "pub.paid.getH.ar": "استلام أموالك", "pub.paid.getH.hi": "अपने पैसे पाएं",
    "pub.paid.receive.ar": "استلام {amount}", "pub.paid.receive.hi": "{amount} पाएं",
    "pub.paid.fee.ar": "لا شيء عليك: دفعت {brand} نسبة EVRA البالغة 5% فوق المبلغ.", "pub.paid.fee.hi": "आपको कुछ नहीं देना: EVRA का 5% {brand} ने ऊपर से दिया।",
    "pub.paid.sendingH.ar": "جارٍ إرسال {amount} إلى {bank}", "pub.paid.sendingH.hi": "{amount} {bank} में भेजे जा रहे हैं",
    "pub.paid.paidH.ar": "تم الدفع: {amount} في الطريق إلى {bank}", "pub.paid.paidH.hi": "भुगतान हो गया: {amount} {bank} में आ रहे हैं",
    "pub.paid.first.ar": "أول صفقة على EVRA", "pub.paid.first.hi": "EVRA पर पहली डील",
    "pub.paid.what.upfront.ar": "دفعتك المقدمة ({upfrontPct}%)", "pub.paid.what.upfront.hi": "आपका {upfrontPct}% अग्रिम",
    "pub.paid.what.approval.ar": "دفعتك عند الموافقة", "pub.paid.what.approval.hi": "मंज़ूरी पर आपका हिस्सा",
    "pub.paid.what.full.ar": "أجرك كاملًا", "pub.paid.what.full.hi": "आपकी पूरी रकम",
    "pub.paid.what.kpi.ar": "مكافأة الإعجابات لك", "pub.paid.what.kpi.hi": "लाइक्स पर आपका बोनस",
    "pub.paid.what.kill.ar": "رسوم الإلغاء لك", "pub.paid.what.kill.hi": "रद्द होने पर आपकी फ़ीस",
    "pub.paid.what.settled.ar": "حصتك بعد التسوية ({pct}%)", "pub.paid.what.settled.hi": "समझौते में आपका हिस्सा ({pct}%)",
    "pub.paid.what.many.ar": "كل ما أُفرج عنه لك حتى الآن", "pub.paid.what.many.hi": "अब तक आपके लिए जारी हुई रकम",
    "pub.paid.now.notH.ar": "ليس جاهزًا بعد", "pub.paid.now.notH.hi": "अभी तैयार नहीं",
    "pub.paid.now.not.ar": "لا شيء لاستلامه بعد. سيرسل لك @evra هذا الرابط فور الإفراج عن أموال لك.",
    "pub.paid.now.not.hi": "अभी लेने के लिए कुछ नहीं। आपके लिए पैसा जारी होते ही @evra आपको यह लिंक भेजेगा।",
    "pub.paid.now.agreedH.ar": "بانتظار أن تقفل {brand} الدفعة", "pub.paid.now.agreedH.hi": "{brand} के पेमेंट लॉक करने का इंतज़ार",
    "pub.paid.now.declinedH.ar": "لا شيء لاستلامه", "pub.paid.now.declinedH.hi": "लेने के लिए कुछ नहीं",
    "pub.paid.now.lockedH.ar": "{amount} مقفل لك", "pub.paid.now.lockedH.hi": "आपके {amount} आपके लिए लॉक हैं",
    "pub.paid.now.lockedUpH.ar": "تم دفع الجزء المقدم لك", "pub.paid.now.lockedUpH.hi": "आपका अग्रिम हिस्सा मिल गया",
    "pub.paid.now.changesH.ar": "طلبت {brand} تعديلًا", "pub.paid.now.changesH.hi": "{brand} ने एक बदलाव माँगा है",
    "pub.paid.now.postedH.ar": "منشورك لدى {brand}", "pub.paid.now.postedH.hi": "आपकी पोस्ट {brand} के पास है",
    "pub.paid.now.kpiH.ar": "هدف الإعجابات", "pub.paid.now.kpiH.hi": "आपका लाइक्स लक्ष्य",
    "pub.paid.now.allH.ar": "تم الدفع بالكامل", "pub.paid.now.allH.hi": "पूरा भुगतान हो गया",
    "pub.paid.now.disputedH.ar": "النزاع مفتوح", "pub.paid.now.disputedH.hi": "विवाद खुला है",
    "pub.paid.now.cancelledH.ar": "أُلغيت الصفقة", "pub.paid.now.cancelledH.hi": "डील रद्द हो गई",
    "pub.paid.now.settledH.ar": "تمت تسوية النزاع", "pub.paid.now.settledH.hi": "विवाद सुलझ गया",
    "pub.paid.now.refundedH.ar": "انتهت مهلة النشر", "pub.paid.now.refundedH.hi": "पोस्ट की समय-सीमा निकल गई",
    "pub.payouts.h.ar": "دفعات هذه الصفقة", "pub.payouts.h.hi": "इस डील के भुगतान",
  });

  EV.copy.add({
    "pub.paid.doneH": "On its way to {bank}", "pub.paid.doneL": "{amount} from {brand} · receipt {receipt}",
  });
  const LANGS = { en: ["English", "ltr"], ar: ["العربية", "rtl"], hi: ["हिन्दी", "ltr"] };
  const EMPTY_BANK = () => ({ holder: "", account: "", ifsc: "", pan: "" });
  const paidUi = (s) => local("paid", s, () => ({ ticks: null, consent: false, form: EMPTY_BANK(), errors: {}, ref: null, copied: "" }));
  const tickRow = (ui) => ["t1", "t2", "t3"].map((k, i) => {
    const st = i < ui.ticks ? "done" : i === ui.ticks ? "now" : "todo";
    return `<li data-s="${st}"><span>${T(`pub.paid.${k}`)}<span class="sr">${esc(EV.t(st === "now" ? "pub.st.doing" : `pub.st.${st}`))}</span></span></li>`;
  }).join("");
  // The goal as a small ring beside the parts, while it's open or just closed.
  function goalBit(s) {
    const k = s.deal.kpi;
    if (!k) return "";
    const v = { ...EV.engine.planVars(s, amountOf(s)), target: num(k.target), metric: k.metric, left: num(Math.max(0, k.target - k.value)) };
    return `<div class="lp-row">${K.ring(k.value, k.target, { label: num(k.value), sub: EV.t("pub.goal.of", v), size: 96 })}<p class="pb-small">${T(`pub.goal.st.${k.status}`, v)}</p></div>`;
  }

  function paidRender(ctx) {
    const s = ctx.state;
    const ui = paidUi(s);
    const lang = LOCAL.lang;
    const pick = (k) => (lang !== "en" && EV.copy.has(`${k}.${lang}`) ? `${k}.${lang}` : k);
    const tr = (k, vars) => EV.t(pick(k), vars); // plain text, for the shared pieces that escape
    const L = (k, vars) => T(pick(k), vars); // safe markup
    const h = (html) => `<h1 class="k-q" tabindex="-1">${html}</h1>`;
    return lp("paid", s, () => {
      const step = paidStep(s, ui);
      // The amount is what this payout collects (on the receipt, that receipt's own amount); with nothing to collect, the deal's price.
      const list = payouts(s);
      const last = list[list.length - 1];
      const cents = step === "receipt" ? last.cents : collectable(s) || amountOf(s);
      const v = { ...V(s), amount: inr(cents), usdAmount: usd(cents) };
      const b = { ...v, brand: bdi(v.brand), amount: bdi(v.amount), bank: bdi(v.bank), xhandle: bdi(`@${v.handle}`), usd: bdi(v.usdAmount) };
      const plan = paidPlan(s);
      const at = (k) => Math.max(0, plan.indexOf(k));
      const prog = (k) => `<div class="k-wiz-top">${K.progress(at(k) + 1, plan.length)}<span class="k-count">${esc(tr("pub.stepOf", { n: at(k) + 1, total: plan.length, label: tr(`pub.paid.s${k}`) }))}</span></div>`;
      const sw = `<div class="pb-row" style="justify-content:flex-end" role="group" aria-label="${esc(tr("pub.lang"))}">${Object.entries(LANGS).map(([k, [name]]) => `<button type="button" class="pb-seg" data-lang="${k}" lang="${k}" aria-pressed="${k === lang}">${esc(name)}</button>`).join("")}${EV.tag("U4")}</div>`;
      const wrap = (inner, tags) => `<div class="lp-paid" data-step="${step}" lang="${lang}" dir="${LANGS[lang][1]}">${sw}${inner}${tagRow(tags)}</div>`;
      const what = collecting(s);
      const released = (s.deal.milestones || []).filter((m) => m.status === "released").map((m) => m.key);
      const whatH = L(`pub.paid.what.${what}`, b);
      const reason = what === "approval" || what === "full" ? (s.deal.approvedVia === "auto" ? T("pub.paid.reason.auto", v) : L("pub.paid.h1", b)) : T(`pub.paid.reason.${what}`, { ...v, list: partsLabel(released, v) });
      // The money: one big amount, the parts as one bar (released ✓, paid, still locked) and the goal ring if there is one.
      const money = (kicker) => `<div class="lp-card">${kicker ? `<p class="pb-sub">${whatH}</p>` : ""}<p class="lp-big"><bdi>${esc(v.amount)}</bdi></p><p><strong>${L("pub.paid.full")}</strong> ${EV.tag("B2")}</p>${partsOf(s).length ? K.planBar(partsNow(s), { cur: "INR" }) : ""}${goalBit(s)}<p class="pb-sub pb-small">${L("pub.paid.about", b)}</p></div>`;
      const known = K.facts([[EV.t("pub.paid.kFrom"), `<bdi>${esc(v.brand)}</bdi>`, ""], [EV.t("pub.paid.kAmount"), `<bdi>${esc(v.amount)}</bdi>`, ""], [EV.t("pub.paid.kX"), `<bdi>@${esc(v.handle)}</bdi>`, "X"], ...(s.creator.bank ? [[EV.t("pub.paid.kBank"), `<bdi>${esc(s.creator.bank)}</bdi>`, ""]] : [])]);

      if (step === "status") {
        const key = statusKey(s);
        return wrap(`${h(L(`pub.paid.now.${key === "lockedKpi" ? "locked" : key}H`, b))}<p class="k-sub">${L(`pub.paid.now.${key}`, b)}</p>
          ${partsOf(s).length ? `<div class="lp-card">${K.planBar(partsNow(s), { cur: "INR" })}${goalBit(s)}</div>` : ""}${list.length ? payoutsCard(list, v, tr) : ""}${backChat()}`, ["G6.4", "U1", "X8"]);
      }
      if (step === "before") {
        const steps = H(plan.map((k) => L(`pub.paid.s${k}`)).join(tr("pub.paid.sep")));
        return wrap(`${prog("X")}${h(whatH)}<p class="k-sub">${reason}</p>${money(false)}
          <p><strong>${L("pub.paid.steps", { n: plan.length, list: steps })}</strong> ${EV.tag("G5.1")}</p><p class="pb-small">${L("pub.paid.why", b)}</p>
          ${cta(tr("pub.paid.continue", { xhandle: `@${v.handle}` }), "signin")}<p class="pb-sub pb-small">${T("pub.paid.demoX")}</p>`, ["U1", "PB8", "X8"]);
      }
      if (step === "link") {
        return wrap(`${prog("Link")}${h(L("pub.paid.linkH"))}<p class="pb-small">${L("pub.paid.signedAs", b)}</p>${known}
          ${K.facts(["What", "Why", "Who", "Del"].map((k) => [EV.t(`pub.paid.k${k}`), T(`pub.paid.k${k}V`), ""]))}
          <label class="a-check"><input type="checkbox" id="pb-consent"${ui.consent ? " checked" : ""}><span>${T("pub.paid.consent", b)}</span></label>
          ${cta(tr("pub.paid.linkGo"), "link", ui.consent)}`, ["B4", "G5.3", "X8"]);
      }
      if (step === "bank") {
        const field = (k, attrs) => {
          const err = ui.errors[k];
          const F = k[0].toUpperCase() + k.slice(1);
          return `<div class="pb-field"><label class="a-label" for="pb-${k}">${T(`pub.paid.f${F}`)}</label><input class="a-input" id="pb-${k}" spellcheck="false"${attrs} value="${esc(ui.form[k])}" aria-describedby="pb-${k}-hint${err ? ` pb-${k}-err` : ""}"${err ? ' aria-invalid="true"' : ""}><p class="pb-sub pb-small" id="pb-${k}-hint">${T(`pub.paid.f${F}Hint`)}</p>${err ? `<p class="a-err" id="pb-${k}-err">${T(err)}</p>` : ""}</div>`;
        };
        return wrap(`${prog("Bank")}${h(L("pub.paid.bankH"))}<p class="k-sub">${T("pub.paid.bankP")}</p>
          <form class="pb-form" data-form="bank" novalidate>${field("holder", ' autocomplete="name"')}${field("account", ' inputmode="numeric" autocomplete="off"')}${field("ifsc", ' autocapitalize="characters" autocomplete="off"')}${field("pan", ' autocapitalize="characters" autocomplete="off"')}
            <p class="pb-note">${T("pub.paid.bankNote")}</p>
            <button type="submit" class="a-btn a-btn--violet a-btn--block">${T("pub.paid.bankSave")}</button></form>`, ["G5.2", "B4", "X8"]);
      }
      if (step === "receive") {
        return wrap(`${prog("Get")}${h(L("pub.paid.getH"))}${money(true)}
          ${K.facts([[EV.t("pub.paid.aX"), T("pub.paid.aXV", b), "X"], [EV.t("pub.paid.aBank"), `<bdi>${esc(v.bank)}</bdi>`, ""]])}<p class="pb-sub pb-small">${T("pub.paid.aNote")}</p>
          ${cta(tr("pub.paid.receive", { amount: v.amount }), "receive")}<p class="pb-small">${L("pub.paid.fee", b)}</p>`, ["G5.4", "U1", "X8"]);
      }
      if (step === "receiving") return wrap(`${h(L("pub.paid.sendingH", b))}<ol class="pb-tl">${tickRow(ui)}</ol><p class="pb-sub pb-small">${T("pub.paid.sim")} ${EV.tag("G5.4")}</p>`, ["U1", "X8"]);
      // The payout just collected: done, its receipt, what's still to come, one optional question, then the referral ask once.
      const seen = since(s, "received");
      const answer = seen.filter((e) => e.name === "receipt_brand_answer").pop()?.data?.answer;
      const shown = s.creator.firstPayout && seen.some((e) => e.name === "referral_shown");
      const pending = (s.deal.milestones || []).filter((m) => m.status === "pending").map((m) => m.key);
      const next = s.deal.kpi?.status === "review" ? "nextReview" : pending.includes("approval") ? "nextApprove" : pending.includes("kpi") ? "nextKpi" : "";
      const extra = `${s.creator.firstPayout ? `<span class="a-badge a-badge--violet">${L("pub.paid.first")}</span>` : ""}
        <div class="lp-card" style="width:100%;text-align:start">${K.facts([[EV.t("pub.paid.rBrand"), `<bdi>${esc(v.brand)}</bdi>`, ""], [EV.t("pub.paid.rPart"), esc(partsLabel(last.parts, v)), ""], ...(s.deal.postUrl ? [[EV.t("pub.paid.rPost"), esc(String(s.deal.postUrl).replace(/^https?:\/\/(www\.)?/, "")), ""]] : []), [EV.t("pub.paid.rAmount"), `<bdi>${esc(v.amount)}</bdi>`, ""], [EV.t("pub.paid.rBank"), `<bdi>${esc(v.bank)}</bdi>`, ""], [EV.t("pub.paid.rId"), `<button type="button" class="k-link" style="justify-self:start" data-act="receipt">${esc(last.no)}</button>`, ""]])}</div>
        ${next ? `<p class="pb-note">${T(`pub.paid.${next}`, v)}</p>` : ""}${list.length > 1 ? payoutsCard(list, v, tr) : ""}
        <p class="pb-small">${L("pub.paid.fee", b)} ${T("pub.test")} ${EV.tag("G5.5")}</p>
        ${pending.includes("approval") ? "" : `<section class="lp-card" style="width:100%"><div class="pb-spread"><h2 class="pb-h2" id="pb-q" tabindex="-1">${T("pub.paid.qH", v)}</h2><span class="a-badge">${T("pub.paid.qOpt")}</span></div>
          ${answer ? `<p role="status">${T(answer === "skip" ? "pub.paid.qSkipped" : "pub.paid.qThanks")}</p>` : `<div class="pb-row">${["Yes", "No", "Skip"].map((k) => `<button type="button" class="a-btn a-btn--ghost" data-act="answer" data-answer="${k.toLowerCase()}">${T(`pub.paid.q${k}`)}</button>`).join("")}</div>`}
          <p>${EV.tag("G5.6")}</p></section>`}
        ${shown ? `<section class="lp-card" style="width:100%;text-align:start"><h2 class="pb-h2" id="pb-ref-h" tabindex="-1">${T("pub.paid.refH")} ${EV.tag("G5.7")}${EV.tag("G10.2")}</h2>
          <div class="pb-field"><label class="a-label" for="pb-ref">${T("pub.paid.refL")}</label><textarea class="a-textarea" id="pb-ref" rows="6" aria-describedby="pb-ref-hint">${esc(ui.ref ?? EV.t("pub.paid.refText", v))}</textarea><p class="pb-sub pb-small" id="pb-ref-hint">${T("pub.paid.refHint")}</p></div>
          <button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="copy">${T("pub.paid.refCopy")}</button>
          ${ui.copied ? `<p class="pb-small" role="status">${T(ui.copied)}</p>` : ""}
          <p class="pb-sub pb-small">${T("pub.paid.refTerms")} ${EV.tag("G10.6")}</p></section>` : ""}`;
      return wrap(K.done({ title: EV.t("pub.paid.doneH", { bank: v.bank }), line: EV.t("pub.paid.doneL", { amount: v.amount, brand: v.brand, receipt: last.no }), extra }), ["G1.5", "U1", "X8"]);
    });
  }

  // G5.4: tick the real steps one by one. Simulated here (and labelled so); the engine moves the money on the last tick.
  function receive(root, ui) {
    const deal = EV.state().dealNo;
    const still = () => LOCAL.paid === ui && EV.state().dealNo === deal && collectable(EV.state()) > 0;
    ui.ticks = 1; // the X login was confirmed when she signed in
    ui.focus = ".k-q";
    say(EV.t("pub.paid.t1"));
    redraw(root);
    const tick = () => {
      if (!still()) return void (ui.ticks = null);
      ui.ticks += 1;
      say(EV.t(`pub.paid.t${ui.ticks}`));
      if (ui.root?.isConnected) redraw(ui.root);
      setTimeout(ui.ticks < 3 ? tick : finish, 700);
    };
    const finish = () => {
      if (!still()) return void (ui.ticks = null);
      ui.ticks = null;
      ui.focus = ".k-q";
      EV.dispatch(web("paid_received"));
      finished("paid");
      say(EV.t("pub.paid.doneH", { bank: EV.state().creator.bank || D.bank }));
      if (ui.root?.isConnected) redraw(ui.root);
    };
    setTimeout(tick, 700);
  }
  function copyRef(root, ui) {
    const text = root.querySelector("#pb-ref")?.value ?? ui.ref ?? "";
    const edited = text !== EV.t("pub.paid.refText", V(EV.state()));
    const done = (ok) => {
      ui.copied = ok ? "pub.paid.refCopied" : "pub.paid.refSelect";
      say(EV.t(ui.copied));
      if (ok) return act(ui.root, web("referral_copied", { edited }));
      if (!ui.root?.isConnected) return;
      redraw(ui.root);
      ui.root.querySelector("#pb-ref")?.select();
    };
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else done(false);
  }
  const PAID_ON = {
    click(e, root) {
      const el = e.target.closest("[data-act], [data-lang]");
      if (!el || el.disabled) return;
      const ui = paidUi(EV.state());
      if (el.dataset.lang) return (LOCAL.lang = el.dataset.lang), (ui.focus = `[data-lang="${LOCAL.lang}"]`), redraw(root);
      const a = el.dataset.act;
      if (a === "receipt") return root.__ctx?.go?.("public/receipt");
      if (a === "receive") return receive(root, ui);
      if (a === "copy") return copyRef(root, ui);
      if (a === "signin") {
        ui.focus = ".k-q";
        opened("paid");
        say(EV.t("pub.paid.signedAs", { xhandle: `@${D.creator.handle}` }));
        return act(ui.root, web("paid_x_signin"));
      }
      if (a === "link" && ui.consent) {
        ui.focus = ".k-q";
        say(EV.t("pub.paid.linked"));
        return act(ui.root, web("paid_link_account"));
      }
      if (a === "answer") {
        const answer = el.dataset.answer;
        ui.focus = "#pb-q";
        say(EV.t(answer === "skip" ? "pub.paid.qSkipped" : "pub.paid.qThanks"));
        act(ui.root, web("paid_brand_answer", { answer }));
        const n = EV.state();
        // The one referral ask comes after the question is dealt with, and only after a first payout (G10.1).
        if (n.creator.firstPayout && !since(n, "received").some((x) => x.name === "referral_shown")) (ui.focus = "#pb-ref-h"), act(ui.root, web("referral_shown"));
      }
    },
    change(e, root) {
      if (e.target.id !== "pb-consent") return;
      const ui = paidUi(EV.state());
      ui.consent = e.target.checked;
      ui.focus = "#pb-consent";
      redraw(root);
    },
    input(e) {
      const ui = paidUi(EV.state());
      const k = e.target.id.replace(/^pb-/, "");
      if (k in ui.form) ui.form[k] = e.target.value;
      if (k === "ref") ui.ref = e.target.value;
    },
    submit(e, root) {
      if (e.target.dataset.form !== "bank") return;
      const ui = paidUi(EV.state());
      const r = checkBank(ui.form);
      ui.errors = r.errors;
      if (!r.label) {
        const bad = Object.keys(r.errors);
        ui.focus = `#pb-${bad[0]}`;
        say(`${EV.t("pub.paid.bankErr", { n: bad.length })} ${bad.map((k) => EV.t(r.errors[k])).join(" ")}`);
        return redraw(root);
      }
      ui.form = EMPTY_BANK(); // the full details are dropped here; only the masked label is kept
      ui.focus = ".k-q";
      say(EV.t("pub.paid.bankSaved", { bank: r.label }));
      act(ui.root, web("paid_bank_saved", { label: r.label }));
    },
  };
  function paidMount(root, ctx) {
    const ui = paidUi(EV.state());
    ui.root = root;
    wire(root, ctx, "public/paid", PAID_ON);
    openLater("paid");
    settle(root, ui);
  }
  reg("paid", "Get paid (payments.)", paidRender, paidMount);
  EV.docs.register("screen.public/paid", {
    title: "Get paid (payments.evra.world/…)",
    body: `<p><strong>What it's for.</strong> Sara opens this link whenever money is released to her, and it does one job: get whatever is collectable to her bank. Who it's for sits at the top ("For @sara_creates" with the X mark). The money is one big amount, with the parts as one bar (released ✓, paid, still locked) and the goal ring when there's a goal.</p>
<p><strong>Steps, from the state.</strong> Sign in with X for this payout (<code>paid_x_signin</code>), link the account with an unticked box under what's kept (<code>paid_link_account</code>, only once), the bank once (the only typing on any link page; checked IFSC and PAN, only a masked label is kept: <code>paid_bank_saved</code>), then Receive (<code>paid_received</code>), ticking the real steps (simulated here). Done: "On its way to HDFC ••4321" with the receipt and its link, what's still to come, one optional question about the brand and, after the first payout only, the referral text she sends herself.</p>
<p><strong>Nothing to collect.</strong> The page shows where things stand (locked, with the brand, the goal, a dispute). Opened again after Receive: "Already used". Arabic and Hindi for the key money strings (U4).</p>`,
    plan: ["G5.1", "G5.2", "G5.3", "G5.4", "G5.5", "G5.6", "G5.7", "G6.4", "G10.1", "G10.2", "U1", "U4", "B2", "B4", "C10", "PB8", "X8"],
    rules: ["Creators pay nothing: no creator fee anywhere", "X sign-in for every payout; the account and the bank are asked only once", "The consent box starts unticked", "Bank details only on this page, never in a DM; only a masked label is kept", "Nothing to collect: show where things stand"],
    under: `<p>Each payout is one <code>release</code> of a milestone (or the kill-fee or arbiter split) to the creator's balance, then a cash-out through the payout partner. A goal part is released only when EVRA's oracle has signed the reading the escrow checks.</p>`,
  });

  // =====================================================================================
  // public/kit, public/invite, public/receipt: the shareable pages (F10, U6, F17, G10, R5)
  // =====================================================================================
  const FOUNDING_NO = 47; // demo number, like her follower count
  const PLACES_LEFT = 412; // demo number, shown only when decision 11 says the Founding cap is real
  // Three packages priced from her own rate card (G8.4): the recommended one sits in the middle.
  const PACKAGES = () => {
    const r = D.creator.rateCard;
    return [["pub.kit.p1", 3 * r.story], ["pub.kit.p2", r.reel + 3 * r.story, true], ["pub.kit.p3", 2 * r.reel + 6 * r.story]];
  };
  const rateCard = (tag) => `<div class="st-grid st-3">${PACKAGES().map(([id, cents, pick]) => `<div class="pb-card${pick ? " pb-ink" : ""}">${pick ? `<span class="a-badge a-badge--violet" style="justify-self:start">${T("pub.kit.pick", { first: D.creator.first })}</span>` : ""}<h3 class="pb-h2">${T(id)}</h3><p class="pb-amt" style="font-size:32px">${esc(inr(cents))}</p><p class="pb-sub pb-small">${T("pub.kit.aboutAed", { aed: aed(cents) })}</p></div>`).join("")}</div><p class="pb-small">${T("pub.kit.rateP", { first: D.creator.first })} ${EV.tag(tag)}</p>`;
  // Paid deals so far, one row each, dated by their latest payout. shortcut: receipts are numbered by deal order, which holds while every paid deal is Glow Co.'s and reached a lock link; read real receipts when there are more brands.
  const paidRows = (s) => paidDeals(s).map((d, i) => `<li><span>${esc(D.brand.name)} · ${esc(D.deal.title)}</span><span class="pb-sub pb-small">${esc(`EVR-2026-${String(i + 1).padStart(4, "0")}`)} · ${esc(EV.when(d[d.length - 1].day, d[d.length - 1].time))}</span></li>`);
  const proofOn = () => !!EV.store.get("pub.proof", false); // the creator's consent to show her deal (site/referral)
  const capLine = (settings) => (settings?.D11 ? `<p class="pb-note">${T("pub.cap", { left: PLACES_LEFT })} ${EV.tag("G10.5")}</p>` : "");

  EV.copy.add({
    "pub.cap": "{left} of 1,000 Founding places left, because the 20% founding share is funded only for the first 1,000 creators. (Demo number.)",
    "pub.kit.sub": "@{handle} · {city}",
    "pub.kit.founding": "Founding Creator #{n}",
    "pub.kit.preview": "Preview: {first}'s kit goes live when she finishes 3 short questions in her DMs.",
    "pub.kit.live": "Live. Set up in {n} from her first DM to @evra (target: 5).",
    "pub.kit.statsH": "Audience",
    "pub.kit.ig": "Instagram followers", "pub.kit.eng": "Engagement", "pub.kit.self": "Self-reported",
    "pub.kit.noX": "EVRA never scores creators on their X data.",
    "pub.kit.rateH": "Rate card",
    "pub.kit.rateP": "Brands pay these prices plus EVRA's 5%, only on work they approve. {first} receives the full price.",
    "pub.kit.pick": "{first} recommends",
    "pub.kit.p1": "3 Stories", "pub.kit.p2": "1 Reel + 3 Stories", "pub.kit.p3": "2 Reels + 6 Stories",
    "pub.kit.aboutAed": "About {aed} for brands abroad",
    "pub.kit.pastH": "Paid deals on EVRA",
    "pub.kit.pastNone": "Paid deals show here, each with its receipt, once a brand approves one.",
    "pub.kit.offer": "Send {first} an offer",
    "pub.kit.offerHint": "Opens a DM to @evra on X. EVRA agrees the rate with her, and nothing is booked until she says yes.",
    "pub.kit.offerText": "I'd like to book @{handle}",
    "pub.inv.by": "{creator} invited you",
    "pub.inv.h1": "Brand deals, paid on approval",
    "pub.inv.p": "Evra, EVRA's AI, agrees brand deals in your X DMs. The brand locks the money first, and the creator is paid when the brand approves.",
    "pub.inv.ask": "Are you a creator or a brand?",
    "pub.inv.creator": "I'm a creator", "pub.inv.brand": "I'm a brand",
    "pub.inv.cP": "Free, always: you never pay to get paid. Message @evra and it asks you 3 short questions.",
    "pub.inv.bP": "You pay the creator's price plus 5%, only on posts you approve. No post by the deadline, and your money comes back.",
    "pub.inv.cta": "Message @evra",
    "pub.inv.ctaHint": "Opens a DM to @evra on X with “{text}” ready to send. Nothing is sent until you press send.",
    "pub.inv.proofH": "{first}'s own deal",
    "pub.inv.proof": "{brand} paid {first} {amount}. She collected it {n} minutes after it was released.",
    "pub.inv.proofBy": "Shared by {first}, from her own deal on EVRA. Test network.",
    "pub.inv.disclose": "{first} gets 20% of EVRA's fee on deals from brands she refers, paid by EVRA. Your price never changes.",
    "pub.inv.noCash": "Inviting creators earns no cash: Founding perks only.",
    "pub.rc.h1": "Receipt {receipt}",
    "pub.rc.sub": "{brand} × {creator} (@{handle})",
    "pub.rc.work": "Work", "pub.rc.post": "Post", "pub.rc.approved": "Approved", "pub.rc.paidAt": "Paid",
    "pub.rc.received": "{first} received", "pub.rc.receivedV": "{amount}, the full price",
    "pub.rc.brandPaid": "{brand} paid", "pub.rc.brandPaidV": "{total}, with EVRA's 5% ({aedFee})",
    "pub.rc.lockedAt": "Locked", "pub.rc.deadline": "Post deadline", "pub.rc.returned": "Back to {brand}", "pub.rc.returnedV": "{total}, the full amount",
    "pub.rc.refundP": "No post by the deadline, so the locked money went back to {brand} automatically. Nothing is owed by anyone.",
    "pub.rc.badgesH": "Trust badges",
    "pub.rc.bBrand": "{brand}: {n} approved on EVRA",
    "pub.rc.bCreator": "{first}: {n} paid on EVRA",
    "pub.rc.new": "New on EVRA",
    "pub.rc.howH": "How these are calculated",
    "pub.rc.how": "Counts come from EVRA's own deal records. A badge needs 5 deals; until then each side shows “New on EVRA”. After Paid, both sides rate each other once, and ratings show from 5 deals. Nothing here comes from X.",
    "pub.rc.tax": "Tax", "pub.rc.taxV": "GST for {first} (India) · VAT for {brand} (UAE), each on their own invoice",
    "pub.rc.pdf": "Download PDF", "pub.rc.pdfNote": "Prototype: the real app makes the PDF. Nothing is downloaded here.",
    "pub.rc.test": "Test network: this deal used test dollars and no real money moved. Rupee payouts start once the payout partner is live.",
    "pub.rc.emptyH": "No receipt yet",
    "pub.rc.emptyP": "A receipt appears here each time {first} collects a payout for this deal.",
    "pub.rc.earlier": "Earlier receipts: {n}.",
    "pub.rc.h1many": "{n} payouts, one receipt each",
    "pub.rc.auto": "(automatically, after {reviewDays} days without a reply)",
    "pub.rc.payoutsH": "Payouts",
    "pub.rc.receivedSoFar": "{amount} so far",
    "pub.rc.still": "Still locked", "pub.rc.stillV": "{aedHeld}, released only as agreed",
    "pub.rc.backV": "{back}, with its share of the fee",
  });

  // ---------- public/kit ----------
  function kitRender(ctx) {
    const s = ctx.state;
    const c = s.creator;
    const live = c.setup.done;
    const niches = (c.setup.niches.length ? c.setup.niches : D.creator.niches).map((n) => `<span class="a-badge">${esc(n[0].toUpperCase() + n.slice(1))}</span>`).join("");
    const first = s.log.find((e) => e.name === "dm_first" && e.data?.who === "creator");
    const done = s.log.find((e) => e.name === "setup_done");
    const mins = first && done ? Math.max(1, (done.day - first.day) * 1440 + done.time - first.time) : null;
    const rows = paidRows(s);
    return `<div class="pb" data-step="${live ? "live" : "preview"}" style="max-width:760px">
      ${live ? `<p class="pb-small pb-sub">${mins ? T("pub.kit.live", { n: mins === 1 ? "1 minute" : `${mins} minutes` }) : ""} ${EV.tag("U6")}</p>` : `<p class="pb-note" role="status">${T("pub.kit.preview", { first: D.creator.first })} ${EV.tag("U6")}</p>`}
      <div class="pb-who">${avatar(D.creator.name)}<div><h1 class="pb-h1" tabindex="-1">${esc(D.creator.name)}</h1><p class="pb-sub">${T("pub.kit.sub", V(s))}</p></div></div>
      <div class="pb-row">${niches}${live ? `<span class="a-badge a-badge--violet">${T("pub.kit.founding", { n: FOUNDING_NO })}</span> ${EV.tag("G10.4")}` : ""}</div>
      <p>${esc(D.creator.bio)}</p>
      <p class="pb-sub pb-small">${proof(paidDeals(s).length)} ${EV.tag("R5")}</p>
      <section class="pb-card"><h2 class="pb-h2">${T("pub.kit.statsH")}</h2><dl class="pb-kv"><dt>${T("pub.kit.ig")}</dt><dd>${esc(new Intl.NumberFormat("en-IN").format(D.creator.followers.instagram))} <span class="a-badge">${T("pub.kit.self")}</span></dd><dt>${T("pub.kit.eng")}</dt><dd>${esc(D.creator.engagementPct)}% <span class="a-badge">${T("pub.kit.self")}</span></dd></dl><p class="pb-sub pb-small">${T("pub.kit.noX")}</p></section>
      <section class="st-grid"><h2 class="pb-h2">${T("pub.kit.rateH")}</h2>${rateCard("G8.4")}</section>
      <section class="pb-card"><h2 class="pb-h2">${T("pub.kit.pastH")}</h2>${rows.length ? `<ul class="a-list">${rows.join("")}</ul>` : `<p class="pb-dash">${T("pub.kit.pastNone")}</p>`}</section>
      <button type="button" class="a-btn a-btn--violet a-btn--block" data-act="offer">${T("pub.kit.offer", { first: D.creator.first })}</button>
      <p class="pb-sub pb-small">${T("pub.kit.offerHint")} ${EV.tag("B1")}</p>
      <p class="pb-row">${["F10", "U6", "PB8"].map(EV.tag).join("")}</p></div>`;
  }
  const KIT_ON = { click(e, root) { if (e.target.closest("[data-act=offer]")) toX(root, "brand", EV.t("pub.kit.offerText", { handle: D.creator.handle })); } };
  EV.screens.register("public/kit", { title: "Media kit", group: "public", nav: false, render: (ctx) => lp("kit", ctx.state, () => kitRender(ctx)), mount: (root, ctx) => wire(root, ctx, "public/kit", KIT_ON), docs: "screen.public/kit" });
  EV.docs.register("screen.public/kit", {
    title: "Sara's public media kit (evra.world/@sara_creates)",
    body: `<p><strong>What it's for.</strong> The page Sara shares in her bio and that brands open before they book. It goes live the moment she finishes the 3 setup questions in her DMs, with no separate web onboarding (U6's "live kit in minutes", done the X way). Before that it shows as a labelled preview.</p>
<p><strong>What's on it, and why.</strong> Her niches (from her setup answers), bio and Instagram audience marked "Self-reported", and never anything scored from X. A rate card of three packages priced from her own rates, with the one she recommends in the middle (G8.4). Paid deals come from the event log with their receipts, and an empty slot says what will appear. Her record shows "New on EVRA" until 5 deals. One action: "Send Sara an offer", which opens a DM to @evra; nothing is booked until she says yes.</p>
<p><strong>From the state.</strong> Live or preview from <code>creator.setup.done</code>; minutes to a live kit from the first DM to <code>setup_done</code>; paid deals from <code>received</code> events.</p>`,
    plan: ["F10", "U6", "G8.4", "G10.4", "R5", "B1", "PB8"],
    rules: ["Proof is real or labelled: self-reported numbers say so", "X data never feeds a score", "Three real packages, recommended in the middle", "One action: message @evra"],
  });

  // ---------- public/invite ----------
  function inviteRender(ctx) {
    const s = ctx.state;
    const v = V(s);
    const role = LOCAL.invRole || null;
    const { cents, n } = lastPayout(s);
    const showProof = proofOn() && s.creator.payouts > 0 && n != null;
    const text = role === "brand" ? BRAND_HI : "rate";
    return `<div class="pb" data-step="${role || "ask"}">
      <div class="pb-who">${avatar(D.creator.name)}<div><p><strong>${T("pub.inv.by", v)}</strong></p><p class="pb-sub pb-small">@${esc(D.creator.handle)} · ${esc(D.creator.city)}</p></div></div>
      ${h1(T("pub.inv.h1"))}<p>${T("pub.inv.p")}</p>
      ${showProof ? `<figure class="pb-card pb-ink" style="margin:0"><p class="pb-h2">${T("pub.inv.proofH", v)}</p><p>${T("pub.inv.proof", { ...v, amount: inr(cents), n })}</p><figcaption class="pb-sub pb-small">${T("pub.inv.proofBy", v)} ${EV.tag("G10.3")}</figcaption></figure>` : ""}
      <div class="pb-card" role="group" aria-labelledby="pb-inv-q"><p id="pb-inv-q" class="pb-h2">${T("pub.inv.ask")} ${EV.tag("G9.2")}</p>
        <div class="pb-row">${["creator", "brand"].map((r) => `<button type="button" class="pb-seg" data-role="${r}" aria-pressed="${role === r}">${T(`pub.inv.${r}`)}</button>`).join("")}</div>
        ${role ? `<p>${T(role === "brand" ? "pub.inv.bP" : "pub.inv.cP")}</p>` : ""}</div>
      ${role ? `<button type="button" class="a-btn a-btn--violet a-btn--block" data-act="dm">${T("pub.inv.cta")}</button><p class="pb-sub pb-small">${T("pub.inv.ctaHint", { text })} ${EV.tag("B1")}</p>` : ""}
      <p class="pb-small">${T(role === "creator" ? "pub.inv.noCash" : "pub.inv.disclose", v)} ${EV.tag("G10.6")}</p>
      ${capLine(ctx.settings)}
      <p class="pb-row">${["F17", "G10.1", "PB8"].map(EV.tag).join("")}</p></div>`;
  }
  const INVITE_ON = {
    click(e, root) {
      const r = e.target.closest("[data-role]");
      if (r) return (LOCAL.invRole = r.dataset.role), (root.__focus = `[data-role="${r.dataset.role}"]`), redraw(root), root.querySelector(root.__focus)?.focus();
      if (e.target.closest("[data-act=dm]")) toX(root, LOCAL.invRole === "brand" ? "brand" : "creator", LOCAL.invRole === "brand" ? BRAND_HI : "rate");
    },
  };
  EV.screens.register("public/invite", { title: "Invite", group: "public", nav: false, render: (ctx) => lp("invite", ctx.state, () => inviteRender(ctx)), mount: (root, ctx) => wire(root, ctx, "public/invite", INVITE_ON), docs: "screen.public/invite" });
  EV.docs.register("screen.public/invite", {
    title: "The invite landing (evra.world/join/sara_creates)",
    body: `<p><strong>What it's for.</strong> The page someone opens from the message Sara sent them herself after her first payout. It says who invited them and what EVRA is, then asks one easy question: creator or brand?</p>
<p><strong>What's on it, and why.</strong> One action after the answer: "Message @evra", which opens X with a fixed phrase ready to send ("rate" for creators, a hello for brands), so consent still starts in the DM and nobody is messaged first. The referral is disclosed in plain words: Sara earns 20% of EVRA's fee on a referred brand's deals, paid by EVRA, and the brand's price never changes. Inviting creators earns no cash (F17). Sara's own deal shows as a proof card only if she ticked the box on the referral page, using real numbers from the log. Scarcity shows only when decision 11 makes the Founding cap real.</p>
<p><strong>Paths.</strong> Invites use <code>/join/</code> and receipts use <code>/r/</code>, so one path never means two things.</p>`,
    plan: ["F17", "G10.1", "G10.3", "G10.5", "G10.6", "G9.2", "B1", "PB8"],
    rules: ["Nobody is DMed first: the visitor sends the first message", "The reward depends on brand deals, never on posting", "Proof only with the creator's consent", "No urgency unless the cap is real"],
  });

  // ---------- public/receipt ----------
  function receiptRender(ctx) {
    const s = ctx.state;
    const v = V(s);
    const st = s.deal.stage;
    const has = st === "refunded" ? !!s.deal.receipt : s.deal.receipts.length > 0;
    const approvedN = s.log.filter((e) => e.name === "approved").length;
    const badges = `<section class="pb-card"><h2 class="pb-h2">${T("pub.rc.badgesH")} ${EV.tag("R5")}</h2>
      <ul class="a-list"><li><span>${T("pub.rc.bBrand", { ...v, n: approvedN })}</span><span class="a-badge">${T("pub.rc.new")}</span></li><li><span>${T("pub.rc.bCreator", { ...v, n: paidDeals(s).length })}</span><span class="a-badge">${T("pub.rc.new")}</span></li></ul>
      <details><summary class="pb-link" style="justify-content:flex-start;display:flex;align-items:center">${T("pub.rc.howH")}</summary><p class="pb-small">${T("pub.rc.how")}</p></details></section>`;
    const tax = `<section class="lp-card">${K.facts([[EV.t("pub.rc.tax"), T("pub.rc.taxV", v), ""]])}<button type="button" class="a-btn a-btn--ghost a-btn--block" data-act="pdf">${T("pub.rc.pdf")}</button>${LOCAL.pdf ? `<p class="pb-note pb-small" role="status">${T("pub.rc.pdfNote")}</p>` : ""}</section>`;
    const page = (step, inner) => `<div class="pb" data-step="${step}">${inner}${step === "empty" ? "" : tax}${badges}<p class="pb-sub pb-small">${T("pub.rc.test")}</p><p class="pb-row">${["R5", "U2", "PB8"].map(EV.tag).join("")}</p></div>`;
    if (!has) return page("empty", `${h1(T("pub.rc.emptyH"))}<p class="pb-dash">${T("pub.rc.emptyP", v)}${s.creator.payouts ? ` ${T("pub.rc.earlier", { n: s.creator.payouts })}` : ""}</p>`);
    const row = (k, val) => `<dt>${k}</dt><dd>${val}</dd>`;
    if (st === "refunded") {
      return page("refund", `<div class="pb-row">${spark(false)}</div>${h1(T("pub.rc.h1", v))}<p class="pb-sub">${T("pub.rc.sub", v)}</p><p>${T("pub.rc.refundP", v)}</p>
        <dl class="pb-kv">${row(T("pub.rc.work"), esc(D.deal.work))}${row(T("pub.rc.lockedAt"), esc(whenOf(s, "locked")))}${row(T("pub.rc.deadline"), esc(D.deal.postBy))}${row(T("pub.rc.returned", v), T("pub.rc.returnedV", v))}</dl>`);
    }
    // One receipt per payout (deal.receipts), each with its part; then what Sara got, what Glow Co. paid, and what's
    // still locked or came back (a missed likes goal, a kill fee or a settled dispute).
    const list = payouts(s);
    const got = list.reduce((a, p) => a + p.cents, 0);
    const kc = centsOf(s, (m) => m.key === "kpi");
    const back = s.deal.backCents ?? (s.deal.kpi?.status === "missed" ? kc + fee(kc) : 0);
    const whole = got === amountOf(s);
    const held = centsOf(s, (m) => m.status === "pending");
    const approved = s.deal.approvedVia ? `${esc(whenOf(s, "approved"))}${s.deal.approvedVia === "auto" ? ` ${T("pub.rc.auto", v)}` : ""}` : "";
    return page("paid", `<div class="pb-row">${spark(false)}${chip("paid")}</div>${h1(list.length > 1 ? T("pub.rc.h1many", { n: list.length }) : T("pub.rc.h1", { receipt: list[0].no }))}<p class="pb-sub">${T("pub.rc.sub", v)}</p>
      <dl class="pb-kv">${row(T("pub.rc.work"), esc(D.deal.work))}${s.deal.postUrl ? row(T("pub.rc.post"), esc(String(s.deal.postUrl).replace(/^https?:\/\/(www\.)?/, ""))) : ""}${approved ? row(T("pub.rc.approved"), approved) : ""}</dl>
      <section class="pb-card pb-card--flat"><h2 class="pb-h2">${T("pub.rc.payoutsH")} ${EV.tag("G5.5")}</h2><ul class="a-list">${list.map((p) => `<li><span><strong>${esc(p.no)}</strong><br><span class="pb-sub pb-small">${esc(partsLabel(p.parts, v))} · ${T("pub.rc.paidAt")} ${esc(EV.when(p.day, p.time))}</span></span><bdi>${esc(inr(p.cents))}</bdi></li>`).join("")}</ul></section>
      <dl class="pb-kv">${row(T("pub.rc.received", v), whole ? T("pub.rc.receivedV", { amount: inr(got) }) : held ? T("pub.rc.receivedSoFar", { amount: inr(got) }) : esc(inr(got)))}${row(T("pub.rc.brandPaid", v), T("pub.rc.brandPaidV", { ...v, total: aed(got + fee(got)), aedFee: aed(fee(got)) }))}${held ? row(T("pub.rc.still"), T("pub.rc.stillV", v)) : ""}${back ? row(T("pub.rc.returned", v), T("pub.rc.backV", { back: aed(back) })) : ""}</dl>`);
  }
  const RECEIPT_ON = { click(e, root) { if (e.target.closest("[data-act=pdf]")) (LOCAL.pdf = true), redraw(root); } };
  EV.screens.register("public/receipt", { title: "Receipt", group: "public", nav: false, render: (ctx) => lp("receipt", ctx.state, () => receiptRender(ctx)), mount: (root, ctx) => wire(root, ctx, "public/receipt", RECEIPT_ON), docs: "screen.public/receipt" });
  EV.docs.register("screen.public/receipt", {
    title: "The receipt (payments.evra.world/…)",
    body: `<p><strong>What it's for.</strong> A receipt either side can share: who, what, when, and how much, with nothing personal on it (no bank details, no email). It mirrors the MVP's receipt page (<code>/r/[receiptId]</code>: what kind of payment, the amount, the receipt ID, the date, EVRA's fee paid by the brand, the deal), shown for the whole deal.</p>
<p><strong>What's on it, and why.</strong> The work, the post and when it was approved (saying so when the review window approved it). Then every payout of the deal, one receipt each, with its part (30% upfront, approval part, likes bonus, kill fee or settled share), its amount and when it was paid. Then what Sara received (the full price once every part is paid), what Glow Co. paid (with EVRA's 5% on what was released), what's still locked, and what came back to the brand (a missed likes goal, a cancellation or a settled dispute). A missed post deadline shows a refund receipt instead. Trust badges come from EVRA's own counts and say "New on EVRA" until 5 deals, with "How these are calculated" one tap away (R5). The test-network line is honest: test dollars, and rupee payouts start once the payout partner is live.</p>
<p><strong>From the state.</strong> Payouts come from <code>deal.receipts</code>, and each one's part from the <code>payout_released</code> events before it. Before the first payout it says what will appear.</p>`,
    plan: ["R5", "U2", "G5.5", "PB1", "PB8"],
    rules: ["Proof is real or labelled", "One receipt per payout, each with its part", "A settled or cancelled deal shows the amounts that really moved", "No personal data on a public page", "Test money is labelled as test money"],
  });

  // =====================================================================================
  // The website (site/*): evra.world in the EVRA window's "site" role (W1–W5, G8, G9, G10)
  // =====================================================================================
  EV.copy.add({
    "site.word": "EVRA",
    "site.tagline.chase": "Brand deals, without the chase.",
    "site.tagline.approval": "Paid on approval.",
    "site.tagline.autopilot": "Deals on autopilot. Paid on approval.",
    "site.home.sub": "Agree in a DM. Get paid the moment the brand approves.",
    "site.for": "For Indian creators, and the brands around the world who book them.",
    "site.ask": "Are you a creator or a brand?",
    "site.ask.hint": "Pick one and the page fits you. You can switch anytime.",
    "site.im.creator": "I'm a creator", "site.im.brand": "I'm a brand",
    "site.join": "Join the waitlist",
    "site.join.b": "Message @evra",
    "site.join.creator": "Opens a DM to @evra on X with “rate” ready to send. Send it and you're on the list.",
    "site.join.brand": "Opens a DM to @evra on X with a hello ready to send. EVRA asks about your campaign there.",
    "site.joined": "X opened with the DM ready to send. Nothing is sent until you press send.",
    "site.ex.label": "Example deal, not a real one",
    "site.ex.pair": "{brand} → {first}",
    "site.ex.work": "{work} · post by {postBy}",
    "site.ex.chip": "Paid on approval",
    "site.ex.creatorLine": "{first} gets {amount} in her bank when {brand} approves the post.",
    "site.ex.brandLine": "{brand} pays {total}, EVRA's 5% included, and only after approving the post.",
    "site.pain.h": "Sound familiar?",
    "site.pain.c1": "Paid 60 to 120 days late, if at all.",
    "site.pain.c2": "Lowball offers in your DMs.",
    "site.pain.c3": "Fake “managers” who take a cut, or vanish.",
    "site.fix.c": "With EVRA the brand locks the money before you post, lowballs get a counter at your rate, and nobody takes a cut from you.",
    "site.pain.b1": "Paying up front for posts that never go live.",
    "site.pain.b2": "Weeks of back-and-forth to agree a rate.",
    "site.pain.b3": "Paying creators across borders and currencies.",
    "site.fix.b": "With EVRA the agent agrees the rate in your DMs, your money is held until you approve, and the creator is paid only then.",
    "site.how.h": "How it works",
    "site.how.c1": "Get found: DM @evra “rate” and answer 3 short questions.",
    "site.how.c2": "Agree: brands send offers, EVRA counters anything below your minimum, and only your YES makes a deal.",
    "site.how.c3": "Get paid: the brand locks the money before you post, and you're paid when they approve.",
    "site.how.b1": "Brief: DM @evra what you need, in one message.",
    "site.how.b2": "Approve: EVRA agrees each rate in your DMs, you lock the payment, and you approve the post.",
    "site.how.b3": "Pay: all when you approve, or in parts you choose (some upfront, or some at a likes goal). EVRA's 5% is charged only on what's released.",
    "site.tl.h": "Where your money is, in five words",
    "site.tl.offer": "A brand sends terms. Evra checks them.",
    "site.tl.agreed": "Both sides say yes. Nobody else can.",
    "site.tl.locked": "The brand's money is held. Paid when the work is approved.",
    "site.tl.delivered": "The post is in. Waiting for approval.",
    "site.tl.paid": "Approved means paid.",
    "site.aud.cH": "Creators", "site.aud.c": "Free, always. You never pay to get paid.",
    "site.aud.bH": "Brands", "site.aud.b": "5%, only on work you approve. Public prices, no demo call.",
    "site.sec.h": "Your money is safe before anyone starts",
    "site.sec.1": "The brand locks the money before the creator posts.",
    "site.sec.2": "It's released only on the terms both sides agreed: on approval, or in the parts the brand chose. A brand that stays silent for 5 days has approved.",
    "site.sec.3": "No post by the deadline, and it goes back to the brand automatically.",
    "site.sec.4": "Bank details go only on EVRA's own page, never in a DM.",
    "site.sec.partner": "Payout partner: integrating. Its name goes here once it's live.",
    "site.faq.h": "Questions",
    "site.faq.q1": "Do creators pay?", "site.faq.a1": "No. Brands pay EVRA's 5%, only on work they approve. Creators receive their full price.",
    "site.faq.q2": "When do I get paid?", "site.faq.a2": "When the brand approves your post, or in parts if the brand chose to pay some upfront or at a likes goal. Each time, EVRA DMs you a one-time link that opens only with your X login, and you collect there.",
    "site.faq.q3": "What if the brand disappears?", "site.faq.a3": "The money was locked before you posted, so it doesn't depend on them. If they don't answer your post within 5 days, it's approved automatically. If you don't post by the deadline, it goes back to the brand.",
    "site.faq.q4": "Is this real money yet?", "site.faq.a4": "Not yet. EVRA runs on test dollars on a test network while the payout partner is set up.",
    "site.faq.q5": "Will EVRA DM me out of the blue?", "site.faq.a5": "Never. EVRA replies only after you message it, asks before it keeps anything, and STOP ends every message at once.",
    "site.faq.q6": "What if the creator doesn't post?", "site.faq.a6": "Your money comes back automatically after the deadline. Nothing is owed by anyone.",
    "site.cta.h": "Your next deal, protected.",
    "site.foot.privacy": "Privacy: evra.world/privacy",
    "site.cr.h1": "Get found. Get paid. Keep your time.",
    "site.cr.sub": "Evra, EVRA's AI, brings you brand deals at your rate, right in your X DMs. You're paid when the brand approves, and you pay nothing.",
    "site.cr.wH": "What the agent does for you",
    "site.cr.w1": "Counters lowball offers at your rate, and shows the data behind it.",
    "site.cr.w2": "Never says yes for you: every deal waits for your YES.",
    "site.cr.w3": "At most 3 offers a week, and STOP ends them at once.",
    "site.cr.w4": "Asks for your bank once, on a secure page, never in a DM.",
    "site.cr.kit": "See an example media kit",
    "site.br.h1": "5%, only on work you approve.",
    "site.br.sub": "Book Indian creators from anywhere. Evra, EVRA's AI, agrees each deal in your X DMs, and the creator is paid only when you approve the post.",
    "site.br.qH": "One quote per deal",
    "site.br.qP": "Example: booking {first} for {work}.",
    "site.br.back": "No post by the deadline, and the full amount comes back to you.",
    "site.br.rc": "See what a receipt looks like",
    "site.pr.h1": "Free for creators. Brands pay 5%, only on work they approve.",
    "site.pr.cH": "Creators", "site.pr.cP": "No plan, no subscription, nothing to pick. You keep your full price, and payouts to your bank cost you nothing.",
    "site.pr.bH": "Brands", "site.pr.bP": "Of each deal you approve. Nothing per month, and nothing on work you don't approve.",
    "site.pr.noTiers": "That's the whole price list: no creator plans and no brand tiers.",
    "site.pr.dealH": "Priced per deal",
    "site.pr.dealP": "A brand in {brandCity} books {first} for {work}:",
    "site.pr.dealSum": "{aedAmount} + 5% = {total}",
    "site.pr.full": "See the full cost", "site.pr.hide": "Hide the full cost",
    "site.pr.f1": "You lock it before she posts, and it's held until you approve.",
    "site.pr.f2": "No post by {postBy}? All {total} comes back to you.",
    "site.pr.f3": "No subscription, no setup fee, nothing per month.",
    "site.pr.rH": "Rebooking, only if you ask",
    "site.pr.rL": "Rebook {first} every month: 3% instead of 5%, only if you book 3 months in a row",
    "site.pr.rP": "Each month: {aedAmount} + 3% = {rebookTotal}. Each month is still charged only when you approve that month's post. Book fewer than 3 months in a row and it's the usual 5%.",
    "site.pr.rNote": "Never pre-selected: the box starts unticked, and the condition sits right beside the discount.",
    "site.pr.cardH": "{first}'s rate card",
    "site.pr.cardP": "A preview from her media kit: three packages at her own prices, the one she recommends in the middle.",
    "site.cmp.h1": "EVRA vs how deals work today",
    "site.cmp.sub": "Most creator deals run on DMs, email, a spreadsheet and a bank transfer. Here's what changes.",
    "site.cmp.col0": "What matters", "site.cmp.today": "Today: inbox, spreadsheet, bank transfer", "site.cmp.evra": "EVRA",
    "site.cmp.r1": "Agreeing terms", "site.cmp.r1a": "Scattered DMs and email", "site.cmp.r1b": "One set of terms both sides approve",
    "site.cmp.r2": "Is the money there?", "site.cmp.r2a": "You find out after posting", "site.cmp.r2b": "Locked before you start",
    "site.cmp.r3": "Getting paid", "site.cmp.r3a": "Invoice, Net 30–90, chasing", "site.cmp.r3b": "When the brand approves",
    "site.cmp.r4": "Disagreements", "site.cmp.r4a": "You're on your own", "site.cmp.r4b": "The money stays locked while EVRA mediates",
    "site.cmp.r5": "Cost to creators", "site.cmp.r5a": "Bank fees and your time", "site.cmp.r5b": "Nothing",
    "site.cmp.note": "Comparisons with other platforms come later, each with its source.",
    // The three ways a brand can pay, and the rules every deal follows, each with a worked example in AED (pricing, for brands).
    "site.pay.h": "Three ways to pay",
    "site.pay.sub": "The brand picks one in its brief, and the creator sees it in the offer. Every part is locked before the creator starts.",
    "site.pay.aH": "All on approval",
    "site.pay.aP": "The default. The whole price is released when you approve the post.",
    "site.pay.aEx": "Example: you lock {total} for {first}'s {work}. When you approve her post, all {aedAmount} goes to her.",
    "site.pay.uH": "Part upfront",
    "site.pay.uP": "Write “{upfrontPct}% upfront” in the brief. That part goes to the creator the moment you lock, and the rest when you approve.",
    "site.pay.uEx": "Example: you lock {total}. {aedUpfront} goes to {first} at once, and {aedRest} when you approve her post.",
    "site.pay.kH": "Part at a likes goal",
    "site.pay.kP": "Write “half if the Reel hits {target} likes in {kpiDays} days”. EVRA's worker checks the post every {hours} hours through the creator's connected account, and that part is released only on a signed reading. Miss the goal, and it comes back to you with its fee.",
    "site.pay.kEx": "Example: {aedHalf} when you approve, and {aedHalf} more if the Reel reaches {target} likes within {kpiDays} days. If it ends at 2,050 likes, {aedHalfTotal} comes back to you.",
    "site.rules.h": "What every deal includes",
    "site.rules.rH": "A {reviewDays}-day review window",
    "site.rules.rP": "No reply to a delivered post in {reviewDays} days approves it automatically, so a creator is never left waiting on silence.",
    "site.rules.rEx": "Example: {first} delivers on {day1}. With no answer by {day2}, her post is approved that day and {aedAmount} is released.",
    "site.rules.kH": "A {killPct}% kill fee",
    "site.rules.kP": "A brand can cancel before the post. The creator keeps {killPct}% of what was still locked, and the rest comes back.",
    "site.rules.kEx": "Example: {brand} locks {total}, then cancels before {first} posts. She keeps {aedKill}, and {aedKillBack} goes back to the brand.",
    "site.rules.dH": "Disputes go to a person",
    "site.rules.dP": "After the post, either side can reply DISPUTE. The money stays locked, and a person at EVRA decides within 2 working days: pay, refund or split.",
    "site.rules.dEx": "Example: a 70/30 split. {first} gets {aedSettle}, and {aedSettleBack} goes back to the brand. EVRA's 5% is charged only on her share.",
    "site.pr.feeRule": "No fee on money that comes back to you: the 5% applies only to what's released to the creator.",
  });

  const ICON = (d) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  // Site-wide local UI. Nothing here is story state; the waitlist join is logged with a track event.
  const SITE = { role: null, cost: false, rebook: false, answer: "", answered: false, joined: false, checks: 3, result: null, offer: { rupees: "", pay: "", usage: "" }, err: {}, gate: "", gateSent: false, ref: null, copied: "", focus: null,
    tool: "rate", rate: { niche: D.niches[0], followers: "", cur: "INR" }, rateRes: null, ready: {}, readyRes: null, kit: { name: "", handle: "", niche: D.niches[0], ig: "", yt: "" } };
  const exV = () => V({ deal: { amountCents: D.deal.amountCents }, creator: {}, brand: {} }); // the example deal, whatever the story is doing
  const roleAsk = () => `<div class="pb-card" role="group" aria-labelledby="st-q"><p class="st-h3" id="st-q">${T("site.ask")} ${EV.tag("G9.2")}</p><div class="pb-row">${["creator", "brand"].map((r) => `<button type="button" class="pb-seg" data-role="${r}" aria-pressed="${SITE.role === r}">${T(`site.im.${r}`)}</button>`).join("")}</div>${SITE.role ? "" : `<p class="pb-sub pb-small">${T("site.ask.hint")}</p>`}</div>`;
  const joinBtn = (who = SITE.role === "brand" ? "brand" : "creator") => `<div class="st-grid"><button type="button" class="a-btn a-btn--violet" style="justify-self:start" data-act="join" data-who="${who}">${T(who === "brand" ? "site.join.b" : "site.join")}</button><p class="pb-sub pb-small">${T(`site.join.${who}`)}</p>${SITE.joined ? `<p class="pb-small" role="status">${T("site.joined")}</p>` : ""}</div>`;
  const exampleDeal = (who) => {
    const v = exV();
    return `<div class="pb-card pb-ink" role="group" aria-label="${A("site.ex.label")}"><span class="a-badge a-badge--warn" style="justify-self:start">${T("site.ex.label")}</span><p><strong>${T("site.ex.pair", v)}</strong></p><p class="pb-sub">${T("site.ex.work", v)}</p><p class="pb-amt">${esc(v.amount)}</p><span class="a-badge a-badge--ok" style="justify-self:start">${T("site.ex.chip")}</span><p class="pb-small">${T(who === "brand" ? "site.ex.brandLine" : "site.ex.creatorLine", v)}</p></div>`;
  };
  const list = (prefix, n, tag = "ul") => `<${tag} class="st-list">${Array.from({ length: n }, (_, i) => `<li>${T(`${prefix}${i + 1}`)}</li>`).join("")}</${tag}>`;
  // Worked examples for the website: the example deal split by the engine's own rules (D.pay, the review window, the kill fee,
  // and a 70/30 dispute). A cut gives the creator `pct` of what's locked; the brand gets the rest back, with the fee on it.
  function exPay() {
    const a = D.deal.amountCents;
    const up = Math.round((a * D.pay.upfrontPct) / 100);
    const half = Math.round((a * D.pay.kpiPct) / 100);
    const cut = (pct) => {
      const share = Math.floor((a * pct) / 100);
      return [aed(share), aed(a - share + fee(a) - fee(share))];
    };
    const [aedKill, aedKillBack] = cut(D.deal.killFeePct);
    const [aedSettle, aedSettleBack] = cut(70);
    return { ...exV(), upfrontPct: D.pay.upfrontPct, target: likes(D.pay.kpiTarget), kpiDays: D.pay.kpiDays, hours: D.pay.checkHours, aedUpfront: aed(up), aedRest: aed(a - up), aedHalf: aed(half), aedHalfTotal: aed(half + fee(half)), aedKill, aedKillBack, aedSettle, aedSettleBack, day1: dayLabel(2), day2: dayLabel(2 + D.deal.reviewDays) };
  }
  const payWays = () => {
    const v = exPay();
    const card = (p, k) => `<div class="pb-card"><h3 class="st-h3">${T(`site.${p}.${k}H`, v)}</h3><p>${T(`site.${p}.${k}P`, v)}</p><p class="pb-note pb-small">${T(`site.${p}.${k}Ex`, v)}</p></div>`;
    return `<section><h2 class="st-h2">${T("site.pay.h")} ${EV.tag("B2")}${EV.tag("C10")}</h2><p>${T("site.pay.sub")}</p><div class="st-grid st-3">${["a", "u", "k"].map((k) => card("pay", k)).join("")}</div></section>
      <section><h2 class="st-h2">${T("site.rules.h")} ${EV.tag("X7")}${EV.tag("F7")}${EV.tag("PB1")}</h2><div class="st-grid st-3">${["r", "k", "d"].map((k) => card("rules", k)).join("")}</div></section>`;
  };
  const faq = (ids) => `<section class="st-faq"><h2 class="st-h2">${T("site.faq.h")}</h2>${ids.map((i) => `<details><summary>${T(`site.faq.q${i}`)}</summary><p>${T(`site.faq.a${i}`)}</p></details>`).join("")}</section>`;
  const foot = () => `<footer class="st-foot">${["home", "creators", "brands", "pricing", "trust", "compare", "payindex", "academy", "tools", "founding", "waitlist"].map((id) => `<button type="button" class="pb-link" data-route="site/${id}">${esc(EV.screens.get(`site/${id}`)?.title || id)}</button>`).join("")}<span class="pb-sub" style="align-self:center">${T("site.foot.privacy")}</span></footer>`;
  // A page section from numbered copy: site.{key}H, then site.{key}.1…n as paragraphs ("p") or list items ("ul"/"ol").
  const block = (key, kind, n, vars) => {
    const items = Array.from({ length: n }, (_, i) => T(`site.${key}.${i + 1}`, vars));
    return `<section><h2 class="st-h2">${T(`site.${key}H`, vars)}</h2>${kind === "p" ? items.map((x) => `<p>${x}</p>`).join("") : `<${kind} class="st-list">${items.map((x) => `<li>${x}</li>`).join("")}</${kind}>`}</section>`;
  };
  const tags = (ids) => `<p class="pb-row">${ids.map(EV.tag).join("")}</p>`;
  const st = (inner, attrs = "") => `<div class="st"${attrs}>${inner}${foot()}</div>`;

  function homeRender() {
    const who = SITE.role === "brand" ? "brand" : "creator";
    const k = who[0];
    return st(`<section class="st-hero st-grid"><div class="st-grid">
        <h1 class="st-h1" tabindex="-1">${T(HEADLINE())}</h1>
        <p class="st-lead">${T("site.home.sub")}</p>${joinBtn()}
        <p class="pb-sub pb-small">${T("site.for")} ${EV.tag("W2")}${EV.tag("G9.1")}</p></div>${exampleDeal(who)}</section>
      ${roleAsk()}
      <section><h2 class="st-h2">${T("site.pain.h")} ${EV.tag("G9.4")}</h2>${list(`site.pain.${k}`, 3)}<p>${T(`site.fix.${k}`)}</p></section>
      <section><h2 class="st-h2">${T("site.how.h")} ${EV.tag("G9.3")}</h2>${list(`site.how.${k}`, 3, "ol")}</section>
      <section><h2 class="st-h2">${T("site.tl.h")} ${EV.tag("U2")}</h2><ol class="pb-tl">${WORDS.map((w) => `<li data-s="done"><span><strong>${T(`pub.w.${w}`)}.</strong> ${T(`site.tl.${w}`)}</span></li>`).join("")}</ol></section>
      <section class="st-grid st-2"><div class="pb-card"><h3 class="st-h3">${T("site.aud.cH")}</h3><p>${T("site.aud.c")}</p></div><div class="pb-card"><h3 class="st-h3">${T("site.aud.bH")}</h3><p>${T("site.aud.b")}</p></div></section>
      <section class="st-dark"><h2 class="st-h2">${T("site.sec.h")}</h2>${list("site.sec.", 4)}<p class="pb-dash" style="color:#e8def5;border-color:#8a74a8">${T("site.sec.partner")}</p></section>
      ${faq([1, 2, 3, 4, 5])}
      <section class="st-dark"><h2 class="st-h2">${T("site.cta.h")}</h2>${joinBtn()}</section>
      ${tags(["W1", "W2", "G9.5"])}`, ` data-role="${who}"`);
  }
  function creatorsRender() {
    return st(`<section class="st-hero st-grid"><div class="st-grid"><h1 class="st-h1" tabindex="-1">${T("site.cr.h1")}</h1><p class="st-lead">${T("site.cr.sub")}</p>${joinBtn("creator")}</div>${exampleDeal("creator")}</section>
      <section><h2 class="st-h2">${T("site.pain.h")} ${EV.tag("G9.4")}</h2>${list("site.pain.c", 3)}<p>${T("site.fix.c")}</p></section>
      <section><h2 class="st-h2">${T("site.cr.wH")}</h2>${list("site.cr.w", 4)}</section>
      <section><h2 class="st-h2">${T("site.how.h")}</h2>${list("site.how.c", 3, "ol")}<button type="button" class="a-btn a-btn--ghost" style="justify-self:start" data-act="page" data-to="public/kit">${T("site.cr.kit")}</button></section>
      ${faq([1, 2, 5])}${tags(["W3", "W1"])}`);
  }
  function brandsRender() {
    const v = exV();
    return st(`<section class="st-hero st-grid"><div class="st-grid"><h1 class="st-h1" tabindex="-1">${T("site.br.h1")}</h1><p class="st-lead">${T("site.br.sub")}</p>${joinBtn("brand")}</div>
        <div class="pb-card pb-ink"><p class="st-h3">${T("site.br.qH")} ${EV.tag("B2")}</p><p class="pb-sub">${T("site.br.qP", v)}</p>${quote(v)}<p class="pb-sub pb-small">${T("pub.lock.trust")}</p></div></section>
      <section><h2 class="st-h2">${T("site.pain.h")} ${EV.tag("G9.4")}</h2>${list("site.pain.b", 3)}<p>${T("site.fix.b")}</p></section>
      <section><h2 class="st-h2">${T("site.how.h")}</h2>${list("site.how.b", 3, "ol")}<p>${T("site.br.back")}</p><button type="button" class="a-btn a-btn--ghost" style="justify-self:start" data-act="page" data-to="public/receipt">${T("site.br.rc")}</button></section>
      ${payWays()}
      ${faq([6, 1, 4])}${tags(["W3", "W1", "G8.2"])}`);
  }
  function pricingRender() {
    const v = exV();
    const rebookTotal = aed(D.deal.amountCents + Math.floor((D.deal.amountCents * 3) / 100));
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.pr.h1")} ${EV.tag("G8.1")}</h1>
        <div class="st-grid st-2"><div class="pb-card"><h2 class="st-h3">${T("site.pr.cH")}</h2><p class="pb-amt">₹0</p><p>${T("site.pr.cP")}</p></div><div class="pb-card pb-ink"><h2 class="st-h3">${T("site.pr.bH")}</h2><p class="pb-amt">5%</p><p>${T("site.pr.bP")}</p></div></div>
        <p class="pb-sub pb-small">${T("site.pr.noTiers")} ${T("site.pr.feeRule")}</p></section>
      <section class="pb-card"><h2 class="st-h3">${T("site.pr.dealH")} ${EV.tag("G8.2")}</h2><p>${T("site.pr.dealP", v)}</p><p class="st-h3">${T("site.pr.dealSum", v)}</p>
        <button type="button" class="a-btn a-btn--ghost" style="justify-self:start" data-act="cost" aria-expanded="${SITE.cost}" aria-controls="st-cost">${T(SITE.cost ? "site.pr.hide" : "site.pr.full")}</button>
        <div id="st-cost" class="st-grid"${SITE.cost ? "" : " hidden"}><div class="pb-card pb-ink">${quote(v)}</div><ul class="st-list">${[1, 2, 3].map((i) => `<li>${T(`site.pr.f${i}`, v)}</li>`).join("")}</ul></div></section>
      ${payWays()}
      <section class="pb-card"><h2 class="st-h3">${T("site.pr.rH")} ${EV.tag("G8.3")}</h2>
        <label class="a-check"><input type="checkbox" id="st-rebook"${SITE.rebook ? " checked" : ""}><span>${T("site.pr.rL", v)}</span></label>
        ${SITE.rebook ? `<p role="status">${T("site.pr.rP", { ...v, rebookTotal })}</p>` : ""}<p class="pb-sub pb-small">${T("site.pr.rNote")}</p></section>
      <section class="st-grid"><h2 class="st-h2">${T("site.pr.cardH", v)}</h2><p class="pb-sub">${T("site.pr.cardP")}</p>${rateCard("G8.4")}</section>
      ${tags(["G8", "W3"])}`);
  }
  function compareRender() {
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.cmp.h1")}</h1><p class="st-lead">${T("site.cmp.sub")}</p></section>
      <div class="a-scroll-x"><table class="a-table"><caption class="sr">${T("site.cmp.h1")}</caption><thead><tr><th scope="col">${T("site.cmp.col0")}</th><th scope="col">${T("site.cmp.today")}</th><th scope="col">${T("site.cmp.evra")}</th></tr></thead>
        <tbody>${[1, 2, 3, 4, 5].map((i) => `<tr><th scope="row">${T(`site.cmp.r${i}`)}</th><td>${T(`site.cmp.r${i}a`)}</td><td><strong>${T(`site.cmp.r${i}b`)}</strong></td></tr>`).join("")}</tbody></table></div>
      <p class="pb-sub pb-small">${T("site.cmp.note")}</p>${joinBtn()}${tags(["W3", "W1"])}`);
  }

  EV.copy.add({
    "site.wl.sub": "Evra, EVRA's AI, brings Indian creators brand deals from around the world, right in their X DMs, and gets them paid when the brand approves.",
    "site.wl.link": "The link it opens, with a fixed phrase and nothing personal in it:",
    "site.wl.qL": "What was your last brand deal, and how long did payment take? (optional)",
    "site.wl.qHint": "Skip it if you like. Joining works the same either way.",
    "site.wl.qSend": "Send answer",
    "site.wl.qThanks": "Thanks. That's the only question we'll ask.",
    "site.wl.pinH": "The pinned post on X",
    "site.wl.pinHandle": "@evra · Pinned",
    "site.wl.pinBy": "Automated account, run by EVRA",
    
    "site.wl.pin2": "Indian creators: Evra, EVRA's AI, brings you brand deals from around the world, right in your X DMs.",
    "site.wl.pin3": "Reply “in” and EVRA's bot will DM you.",
    "site.wl.pinNote": "Only people who reply “in” get a DM: EVRA never messages anyone first. The public replies are the social proof, and the real post shows only real ones.",
    "site.ref.h1": "Founding Creators",
    "site.ref.sub": "Bring a brand that should pay creators this way, and earn from its deals. Asked once, after your first payout.",
    "site.ref.noH": "No ask yet",
    "site.ref.noP": "Your referral message appears after your first payout, never during setup. {first} hasn't been paid yet.",
    "site.ref.askH": "Know a brand that should pay creators this way?",
    "site.ref.msgL": "Your message. Edit it, then send it yourself.",
    "site.ref.invite": "See the page they open",
    "site.ref.proofH": "A proof card from your own deal",
    "site.ref.proofL": "Show my {brand} deal on my card",
    "site.ref.proofHint": "Off until you tick it. None of your deals shows anywhere without your say-so.",
    "site.ref.proofTime": "Collected {n} minutes after it was released",
    "site.ref.proofBy": "Shared by {first}, from her own deal on EVRA. Test network.",
    "site.ref.termsH": "The terms, in full",
    "site.ref.kWho": "Who", "site.ref.kWhat": "What you get", "site.ref.kEx": "Example", "site.ref.kHow": "How it counts", "site.ref.kWhen": "When it's paid", "site.ref.kCost": "What it costs you",
    "site.ref.tWho": "Creators on EVRA. {first} is Founding Creator #{n}.",
    "site.ref.tWhoCap": "The first 1,000 creators on EVRA. {first} is Founding Creator #{n}.",
    "site.ref.tWhat": "20% of EVRA's fee on every deal from brands you refer, for life, and the Founding badge with your number on your kit.",
    "site.ref.tEx": "A brand you refer books a {amount} deal. EVRA's 5% fee is {inrFee}, paid by the brand. You get 20% of it: {cut}, on every deal that brand books.",
    "site.ref.tHow": "The brand joins through your link, and its deal is approved.",
    "site.ref.tWhen": "With each approved deal, to the bank you already use on EVRA.",
    "site.ref.tCost": "Nothing. Your own pay is never touched.",
    "site.ref.x": "The reward comes from brand deals, never from posting. Posting your card on X earns nothing, so EVRA never pays for posts, likes or replies.",
    "site.tools.h1": "Know your worth before you say yes.",
    "site.tools.sub": "Four free tools for creators. No sign-up, and nothing you type leaves this screen.",
    "site.tools.meter": "{n} of 3 free checks left today",
    "site.tools.amountL": "Offer for one Reel, in rupees", "site.tools.amountHint": "For example 30000.",
    "site.tools.amountErr": "Enter the offer in rupees, like 30000.",
    "site.tools.payL": "When does the brand pay?", "site.tools.usageL": "How long can the brand use your post?",
    "site.tools.choose": "Choose one",
    "site.tools.pay_approval": "When the post is approved", "site.tools.pay_30": "30 days after posting", "site.tools.pay_60": "60 days or more after posting",
    "site.tools.usage_3": "3 months", "site.tools.usage_forever": "No end date",
    "site.tools.pickErr": "Choose an answer.",
    "site.tools.check": "Check this offer",
    "site.tools.result": "{verdict} · {score}/100",
    "site.tools.vFair": "Looks fair", "site.tools.vCareful": "Go carefully", "site.tools.vAsk": "Ask for more",
    "site.tools.wLow": "Below what creators like you got: {low}–{high} in {sample} deals.",
    "site.tools.wIn": "Inside what creators like you got: {low}–{high} in {sample} deals.",
    "site.tools.wHigh": "Above the usual {low}–{high}: a strong offer.",
    "site.tools.w60": "Paid 60 days or more after posting: ask to be paid on approval.",
    "site.tools.w30": "Paid 30 days after posting: ask to be paid on approval.",
    "site.tools.wOk": "Paid on approval.",
    "site.tools.wForever": "Usage rights with no end date: ask for 3 months.",
    "site.tools.data": "Demo tool: the range comes from {sample} past deals in the demo data. Your result stays on this screen and never goes in a link.",
    "site.tools.gateH": "Save your results and get more checks with a free account",
    "site.tools.gateP": "An account keeps every check you run and gives you more each day.",
    "site.tools.gateL": "Email", "site.tools.gateBtn": "Send my code",
    "site.tools.gateErr": "Enter an email address, like name@mail.com.",
    "site.tools.gateSent": "Code sent. Your result stays on this screen.",
    "site.share.h1": "Share images",
    "site.share.sub": "What a link to EVRA looks like when it's shared: one 1200 × 630 image for each key page and each public kit.",
    "site.share.c1": "Get found. Get paid. Keep your time.",
    "site.share.c2": "5%, only on work you approve.",
    "site.share.c3": "{creator} · Beauty, skincare · {city}",
    "site.share.c4": "What creators really get paid, by niche",
    "site.share.kitNote": "A kit's image shows the rate range only if the creator made it public. Sara hasn't, so hers doesn't.",
    "site.404.h1": "This page moved.",
    "site.404.p": "The link may be old or mistyped. Nothing of yours was lost.",
    "site.404.home": "Home",
  });

  // The MVP's growth-site pages the prototype didn't have yet: trust, the Pay Index, the academy and Founding Creators,
  // plus the three other free tools (rate calculator, brand-ready score, media-kit builder) next to the offer check.
  EV.copy.add({
    // ---- site/trust: how money is protected, in plain words ----
    "site.tr.h1": "How payments work",
    "site.tr.lead": "Money is locked before work starts and released only on the terms both sides agreed. Here is how, in plain words.",
    "site.tr.testH": "This is a test version",
    "site.tr.testP": "EVRA runs on a test network with test dollars. They have no value and can't be cashed out. No real money moves until launch, and rupee payouts start once the licensed payout partner is live.",
    "site.tr.protH": "Payment protection",
    "site.tr.prot.1": "When a brand and a creator agree, the brand locks the creator's full price plus EVRA's 5% before the creator starts.",
    "site.tr.prot.2": "The money is released in the parts the brand chose in its brief: all on approval, part upfront when it locks, or part when the post reaches a likes goal. The brand sees every part, in its own currency, before it locks.",
    "site.tr.prot.3": "The creator posts and sends the link. The brand approves it or asks for one change. No reply in {reviewDays} days approves it automatically.",
    "site.tr.prot.4": "If the brand cancels before the post, the creator keeps a {killPct}% kill fee of what was still locked, and the rest goes back to the brand. No post by the deadline, and the money still locked goes back to the brand.",
    "site.tr.prot.5": "EVRA can't take money out of payment protection. It pays out only in the ways the deal allows: to the creator, back to the brand, or split after a dispute. If EVRA itself were ever down, a delivered post can still be paid once a longer backstop window has passed.",
    "site.tr.kpiH": "Likes goals",
    "site.tr.kpi.1": "EVRA's worker reads the post every {hours} hours through the creator's connected Instagram account and keeps every reading. The numbers come from the platform, never from the creator or the brand.",
    "site.tr.kpi.2": "The goal's part is released only on a signed reading: a record of the post, the count and the time, which EVRA signs and keeps. A jump that looks bought is held until a person checks it. If the goal isn't met in time, that part goes back to the brand automatically.",
    "site.tr.feesH": "Fees",
    "site.tr.fees.1": "Brands pay 5% of what's released to the creator, on top of the price. The total shows before the brand locks.",
    "site.tr.fees.2": "No fee on money that goes back to the brand. After a cancellation or a dispute, the fee applies only to the creator's share.",
    "site.tr.fees.3": "Creators never pay a fee to get paid.",
    "site.tr.rcH": "Receipts",
    "site.tr.rc.1": "Every payout gets its own receipt with a short reference: an upfront part, the approval part, a likes bonus, a kill fee or a settled share.",
    "site.tr.rc.2": "A receipt is shared only if you choose to share it, and it never shows bank details or email addresses.",
    "site.tr.linkH": "Get-paid links",
    "site.tr.link.1": "When money is released, @evra DMs the creator a one-time link that opens only with her X login, so a forwarded link is useless to anyone else.",
    "site.tr.link.2": "Each link is good for 30 days. If it isn't used in time, the money goes back to the brand automatically.",
    "site.tr.bankH": "Getting it to your bank",
    "site.tr.bank.1": "Payouts go to a bank account, nowhere else. Bank details go only on EVRA's own page, never in a DM, and only a masked label like HDFC ••4321 is kept.",
    "site.tr.bank.2": "Bank payouts in rupees start once the licensed payout partner is live. Its timing and any fee show before you confirm.",
    "site.tr.dispH": "Disputes",
    "site.tr.disp.1": "Automatic rules come first: a brand that stays silent past the review window has approved.",
    "site.tr.disp.2": "After the post, either side can reply DISPUTE. The money stays locked, and a person at EVRA looks at the brief, the post and both chats within 2 working days.",
    "site.tr.disp.3": "The decision pays the creator, refunds the brand, or splits it between them. The fee applies only to what the creator receives.",
    "site.tr.secH": "Security and privacy",
    "site.tr.sec.1": "Creators sign in with X and brands with a one-time email code. There are no passwords to steal.",
    "site.tr.sec.2": "Sign-in codes and one-time links are stored only as one-way hashes.",
    "site.tr.sec.3": "EVRA staff will never ask for your sign-in code.",
    "site.tr.sec.4": "Personal data never goes in a link or a URL.",
    "site.tr.sec.5": "Agents propose and people decide: the bot never says yes for anyone or moves money without a person's yes, and every action is logged.",
    "site.tr.sec.6": "STOP ends every message from EVRA at once, and money you're owed still reaches you.",
    // ---- site/payindex: what creators get paid, from the demo fixture ----
    "site.pi.h1": "What creators in India get paid",
    "site.pi.lead": "Typical prices for one Instagram Reel, by niche and follower band, with how many deals each number comes from.",
    "site.pi.demo": "These numbers are computed from {n} made-up deals in the prototype, not real ones. On the live site, prices from real EVRA deals replace them.",
    "site.pi.caption": "One Reel, in rupees: the median, with the middle half of prices below it",
    "site.pi.niche": "Niche",
    "site.pi.band": "{band} followers",
    "site.pi.cell": "{low} to {high} · {n} deals",
    "site.pi.none": "Not enough data",
    "site.pi.howH": "How it's computed",
    "site.pi.how1": "Prices from the last 90 days, grouped by niche and follower band.",
    "site.pi.how2": "Each cell shows the median price and the middle half of prices (the 25th to 75th percentile).",
    "site.pi.how3": "Cells with fewer than 5 prices stay hidden.",
    "site.pi.how4": "A price is the creator's fee for one Reel, before usage rights, exclusivity or rush, and before EVRA's fee to the brand.",
    "site.pi.how5": "@evra's rate tip uses the same numbers: beauty creators with 10k to 50k followers got {low} to {high} in {sample} deals.",
    "site.pi.cta": "Know your number, then name it first.",
    "site.pi.calc": "Open the rate calculator",
    // ---- site/academy ----
    "site.ac.h1": "Run your creator business like a business.",
    "site.ac.lead": "Short, practical guides for creators. Free, no sign-up.",
    "site.ac.listH": "Guides",
    "site.ac.min": "{n} min read",
    "site.ac.open": "Open below",
    "site.ac.demo": "This demo opens one guide. The others are on the live site.",
    "site.ac.note": "Guides, not legal, tax or investment advice. Where a guide states a rule, it links the source.",
    "site.ac.reel.t": "How to price a Reel", "site.ac.reel.d": "Start from your views, check the market range, price the Reel on its own and charge for the extras.",
    "site.ac.rights.t": "Usage rights explained", "site.ac.rights.d": "Paid ads, partnership ads, likeness and duration: how to limit and price each one before you agree.",
    "site.ac.disclosure.t": "Disclosure rules in India", "site.ac.disclosure.d": "ASCI's labels and timing rules for every paid, gifted or discounted post.",
    "site.ac.safe.t": "Getting paid safely: red flags in brand DMs", "site.ac.safe.d": "How to spot fake offers and bad deals before you post, and what a safe offer includes.",
    "site.ac.plans.t": "Part upfront or a likes bonus?", "site.ac.plans.d": "When to ask for part of the fee before you post, and when a bonus for hitting a likes goal is worth it.",
    "site.ac.updated": "Updated 29 October 2026 · {n} min read",
    "site.ac.reel.views.h": "Start from views, not followers",
    "site.ac.reel.views.1": "Brands pay for attention. Your follower count decides which creators a brand compares you with; your recent views decide what you're worth among them.",
    "site.ac.reel.views.2": "Before you set a number, note three things from your last ten Reels: average views, engagement (likes, comments, saves and shares divided by views) and where your audience lives.",
    "site.ac.reel.range.h": "Find your market range",
    "site.ac.reel.range.1": "Look at what creators like you charge: same niche, a similar following. The Pay Index shows a range with its sample size. Beauty creators with 10k to 50k followers got {low} to {high} for one Reel in {sample} deals (demo data).",
    "site.ac.reel.range.2": "Pick a number inside the range, in the upper half if your views or engagement beat your follower band.",
    "site.ac.reel.one.h": "Price the Reel on its own",
    "site.ac.reel.one.1": "One Reel should cover the idea, filming, editing, one round of changes and posting. Write that down, so “one Reel” means the same thing to you and the brand.",
    "site.ac.reel.one.2": "Stories, feed posts and content-only videos get their own prices. A content-only video is priced on your time and skill, not your reach.",
    "site.ac.reel.extras.h": "Charge for the extras",
    "site.ac.reel.extras.1": "Your base rate covers your post, on your account, for your audience. Usage rights (the brand reusing your Reel in its ads), exclusivity, rush delivery and raw footage are add-ons.",
    "site.ac.reel.extras.2": "Price each one for a set period, add them up and show the total, so the brand sees what each extra costs.",
    "site.ac.reel.packs.h": "Make packages",
    "site.ac.reel.packs.1": "Bundles make yes easy: one Reel plus three Stories, or two Reels and six Stories a month. A small discount for a bigger commitment is fine. A discount for “exposure” is not.",
    "site.ac.reel.first.h": "Name your number first",
    "site.ac.reel.first.1": "The first number on the table anchors the rest. When a brand asks for your rate, or for your budget, send your rate card.",
    "site.ac.reel.paid.h": "Ask how you'll be paid",
    "site.ac.reel.paid.1": "A fair price paid 60 days late is worth less than it looks. Ask for the money to be locked before you post.",
    "site.ac.reel.paid.2": "On EVRA you can also ask for part upfront, or agree a likes bonus: part of the price released if the Reel reaches a goal, checked by EVRA's worker every {hours} hours.",
    "site.ac.related": "Related",
    "site.ac.goIndex": "The Pay Index", "site.ac.goCalc": "Rate calculator",
    // ---- site/founding: the Founding Creators programme ----
    "site.fd.h1": "Founding Creators: for the creators who build EVRA with us.",
    "site.fd.h1Cap": "1,000 places for the creators who build EVRA with us.",
    "site.fd.lead": "A founder badge with your number, and 20% of EVRA's fee on every deal from brands you refer, for life. Creators never pay anything.",
    "site.fd.getH": "What you get",
    "site.fd.badgeH": "A founder badge with your number", "site.fd.badgeP": "On your media kit, so brands know you were here first. {first} is Founding Creator #{n}.",
    "site.fd.shareH": "20% of EVRA's fee, for life", "site.fd.shareP": "On every deal from brands you bring to EVRA, paid when that deal's money is released to its creator.",
    "site.fd.firstH": "A first look and a direct line", "site.fd.firstP": "A first look at new briefs for Founding Creators, and a private group with the founders.",
    "site.fd.freeH": "Nothing to pay, ever", "site.fd.freeP": "Creators never pay a fee to get paid, Founding or not, so there's no plan to unlock.",
    "site.fd.howH": "How the fee share works",
    "site.fd.howP": "Say a brand you referred approves a {amount} deal. It pays EVRA's 5% ({inrFee}) on top, and {cut} of that (20%) goes to you. The creator still receives the full {amount}.",
    "site.fd.disclose": "Posting about EVRA because of the fee share? Label it as an ad, as ASCI's rules in India ask.",
    "site.fd.q1": "Who gets a place?", "site.fd.a1": "Every creator who finishes setup in their DMs during the pilot. Your number is yours to keep.",
    "site.fd.a1Cap": "The first 1,000 creators who finish setup in their DMs. Your number is yours to keep.",
    "site.fd.q2": "Does it cost anything?", "site.fd.a2": "No. Creators never pay a fee to get paid.",
    "site.fd.q3": "When can I refer a brand?", "site.fd.a3": "Your referral message appears after your first payout, never during setup.",
    "site.fd.refer": "Your referral page",
    // ---- site/tools: the four free tools ----
    "site.tools.pick": "Free tools",
    "site.tools.t.rate": "Rate calculator", "site.tools.t.offer": "Offer checker", "site.tools.t.ready": "Brand-ready score", "site.tools.t.kit": "Media kit",
    "site.tools.offerH": "Is this offer fair?",
    "site.tools.offerP": "Enter the numbers from a brand's offer and see how it compares, with the reasons.",
    "site.tools.replyH": "A reply you can send",
    "site.tools.rHi": "Thanks for the offer!",
    "site.tools.rRate": "My rate for this is {rate}, in line with what creators like me get.",
    "site.tools.rPay": "I work with the payment locked before I post and released when you approve.",
    "site.tools.rUse": "Usage is for 3 months; longer is extra.",
    "site.tools.rEnd": "Happy to go ahead on those terms.",
    "site.rc.h": "What should I charge for a Reel?",
    "site.rc.p": "From the Pay Index's demo deals: the middle half of prices for your niche and follower band, with how many deals.",
    "site.rc.niche": "Niche", "site.rc.followers": "Instagram followers", "site.rc.followersHint": "For example 25000.",
    "site.rc.cur": "Show in", "site.rc.go": "Show my rate",
    "site.rc.err": "Enter your follower count, like 25000.",
    "site.rc.asked": "Typical rate · one Reel · {niche} · {band} followers",
    "site.rc.range": "{low} to {high}",
    "site.rc.median": "Median {median}: the middle half of {n} prices from the demo deals.",
    "site.rc.addOns": "Add usage rights, exclusivity and rush on top of this base rate. AED and dollar amounts are about.",
    "site.rc.none": "Not enough prices for this niche and follower band yet. A range appears once at least 5 prices exist.",
    "site.rd.h": "How brand-ready are you?",
    "site.rd.p": "15 quick questions on your rate card, terms, disclosure, response time and portfolio.",
    "site.rd.o2": "Yes", "site.rd.o1": "Partly", "site.rd.o0": "No",
    "site.rd.area.rate": "Rate card", "site.rd.area.terms": "Terms", "site.rd.area.disc": "Disclosure", "site.rd.area.resp": "Response time", "site.rd.area.port": "Portfolio",
    "site.rd.q.rc1": "Do you have a written rate card with a price for each kind of post?",
    "site.rd.q.rc2": "Do you know what creators with an audience like yours charge?",
    "site.rd.q.rc3": "Do you charge extra for usage rights, exclusivity and rush jobs?",
    "site.rd.q.te1": "Do you get the work, dates, fee and payment date in writing before you start?",
    "site.rd.q.te2": "Do your terms limit where, and for how long, a brand can reuse your post?",
    "site.rd.q.te3": "Do you ask for the payment to be locked, or part upfront, before you start?",
    "site.rd.q.di1": "Do you label paid or gifted posts where viewers see it first, like #ad in the first line?",
    "site.rd.q.di2": "Do you know ASCI's rules on labelling ads in India?",
    "site.rd.q.di3": "Do you switch on the platform's paid-partnership label on sponsored posts?",
    "site.rd.q.rs1": "Do you reply to a brand's first message within 24 hours?",
    "site.rd.q.rs2": "Is there a clear way for brands to reach you, like a business email in your bio?",
    "site.rd.q.rs3": "Do you have saved replies for your rates, your dates and your media kit?",
    "site.rd.q.po1": "Is your media kit up to date, with your audience numbers?",
    "site.rd.q.po2": "Can you show past brand work with results, like views or saves?",
    "site.rd.q.po3": "Is your best work easy to find, pinned or in your highlights?",
    "site.rd.left": "{n} of 15 left",
    "site.rd.all": "All answered",
    "site.rd.go": "See my score",
    "site.rd.err": "Answer all 15 questions first ({n} left).",
    "site.rd.scoreL": "Your brand-ready score",
    "site.rd.score": "{score}/100 · {level}",
    "site.rd.l.ready": "Brand-ready", "site.rd.l.almost": "Almost there", "site.rd.l.start": "Getting started",
    "site.rd.startH": "Where to start", "site.rd.doneH": "You're ready",
    "site.rd.done": "Put your rate card and media kit where brands can find them, and ask for the payment to be locked on every deal.",
    "site.rd.tip.rate": "Write a rate card with a price for each kind of post, plus add-ons for usage rights, exclusivity and rush.",
    "site.rd.tip.terms": "Get every deal in writing, limit usage rights, and ask for the money to be locked before you start.",
    "site.rd.tip.disc": "Label every paid or gifted post where people see it first, and switch on the paid-partnership label.",
    "site.rd.tip.resp": "Reply to brands within 24 hours, even just to say when you'll answer properly. Saved replies make it easy.",
    "site.rd.tip.port": "Keep a live media kit with recent numbers, plus three pieces of brand work with results.",
    "site.rd.go.rate": "Open the rate calculator", "site.rd.go.terms": "Read the guide", "site.rd.go.disc": "Read the guide", "site.rd.go.resp": "Check an offer", "site.rd.go.port": "Build your kit",
    "site.rd.private": "Your answers stay on this screen. Nothing is saved or sent.",
    "site.mk.h": "Preview your media kit",
    "site.mk.name": "Name (optional)", "site.mk.handle": "Instagram handle", "site.mk.niche": "Niche",
    "site.mk.ig": "Instagram followers", "site.mk.yt": "YouTube subscribers",
    "site.mk.private": "Nothing you type here leaves this screen.",
    "site.mk.preview": "Preview · not verified",
    "site.mk.yourName": "Your name",
    "site.mk.line": "@{handle} · {niche} creator",
    "site.mk.reach": "Total reach",
    "site.mk.igLine": "Instagram: {n} followers", "site.mk.ytLine": "YouTube: {n} subscribers",
    "site.mk.igNone": "Instagram: not added", "site.mk.ytNone": "YouTube: not added",
    "site.mk.url": "evra.world/@{handle} · Made with EVRA",
    "site.mk.claim": "Claim this as my kit",
    "site.mk.claimHint": "Opens a DM to @evra. Your kit goes live when you finish 3 short questions there, with your stats marked self-reported until you connect your accounts.",
  });

  function waitlistRender(ctx) {
    const who = SITE.role === "brand" ? "brand" : "creator";
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1">${T(HEADLINE())} ${EV.tag("G9.1")} ${EV.tag("D-1")}</h1><p class="st-lead">${T("site.wl.sub")}</p></section>
      ${roleAsk()}
      <section class="st-grid st-2"><div class="st-grid"><h2 class="st-h2">${T("site.how.h")} ${EV.tag("G9.3")}</h2>${list(`site.how.${who[0]}`, 3, "ol")}</div>${exampleDeal(who)}</section>
      <section class="pb-card">${joinBtn(who)}<p class="pb-small">${T("site.wl.link")} ${EV.tag("B1")}</p><code class="mono" style="overflow-wrap:anywhere">${esc(composeUrl(who === "brand" ? BRAND_HI : "rate"))}</code>
        ${ctx.settings?.D11 ? `<p class="pb-note">${T("pub.cap", { left: PLACES_LEFT })} ${EV.tag("G9.5")}</p>` : ""}</section>
      <section class="pb-card pb-card--flat"><span class="a-badge" style="justify-self:start">${T("pub.paid.qOpt")}</span>
        <form class="pb-form" data-form="research" novalidate><div class="pb-field"><label class="a-label" for="st-research">${T("site.wl.qL")}</label><textarea class="a-textarea" id="st-research" rows="3" aria-describedby="st-research-hint">${esc(SITE.answer)}</textarea><p class="pb-sub pb-small" id="st-research-hint">${T("site.wl.qHint")} ${EV.tag("G9.6")}</p></div>
          <button type="submit" class="a-btn a-btn--ghost" style="justify-self:start" data-needtext${SITE.answer.trim() ? "" : " disabled"}>${T("site.wl.qSend")}</button>${SITE.answered ? `<p class="pb-small" role="status">${T("site.wl.qThanks")}</p>` : ""}</form></section>
      <section class="pb-card"><h2 class="st-h3">${T("site.wl.pinH")} ${EV.tag("G9.7")}</h2>
        <article class="pb-card pb-card--flat"><div class="pb-who"><span class="a-avatar" aria-hidden="true">E</span><div><p><strong>${T("site.word")}</strong> <span class="pb-sub">${T("site.wl.pinHandle")}</span></p><p class="pb-sub pb-small">${T("site.wl.pinBy")}</p></div></div><p>${T(HEADLINE())}</p><p>${T("site.wl.pin2")}</p><p><strong>${T("site.wl.pin3")}</strong></p></article>
        <p class="pb-small">${T("site.wl.pinNote")}</p></section>
      ${tags(["G9", "W2"])}`);
  }
  function referralRender(ctx) {
    const s = ctx.state;
    const v = V(s);
    const paid = s.creator.payouts > 0;
    const { cents, n } = lastPayout(s);
    const proofOk = proofOn();
    const ex = { ...exV(), n: FOUNDING_NO, cut: inr(Math.floor((fee(D.deal.amountCents) * 20) / 100)) };
    const terms = [["Who", ctx.settings?.D11 ? "site.ref.tWhoCap" : "site.ref.tWho"], ["What", "site.ref.tWhat"], ["Ex", "site.ref.tEx"], ["How", "site.ref.tHow"], ["When", "site.ref.tWhen"], ["Cost", "site.ref.tCost"]];
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.ref.h1")}</h1><p class="st-lead">${T("site.ref.sub")}</p></section>
      ${paid ? `<section class="pb-card"><h2 class="st-h3">${T("site.ref.askH")} ${EV.tag("G10.2")}</h2>
          <div class="pb-field"><label class="a-label" for="st-ref">${T("site.ref.msgL")}</label><textarea class="a-textarea" id="st-ref" rows="5">${esc(SITE.ref ?? EV.t("pub.paid.refText", v))}</textarea></div>
          <button type="button" class="a-btn" style="justify-self:start" data-act="copyref">${T("pub.paid.refCopy")}</button>${SITE.copied ? `<p class="pb-small" role="status">${T(SITE.copied)}</p>` : `<p class="pb-sub pb-small">${T("pub.paid.refHint")}</p>`}
          <button type="button" class="pb-link" style="justify-self:start" data-act="page" data-to="public/invite">${T("site.ref.invite")}</button></section>`
        : `<section class="pb-dash"><h2 class="st-h3">${T("site.ref.noH")} ${EV.tag("G10.1")}</h2><p>${T("site.ref.noP", v)}</p></section>`}
      <section class="pb-card"><h2 class="st-h3">${T("site.ref.proofH")} ${EV.tag("G10.3")}</h2>
        <label class="a-check"><input type="checkbox" id="st-proof"${proofOk ? " checked" : ""}${paid ? "" : " disabled"}><span>${T("site.ref.proofL", v)}</span></label><p class="pb-sub pb-small">${T("site.ref.proofHint")}</p>
        ${proofOk && paid && n != null ? `<figure class="pb-card pb-ink" style="margin:0"><div class="pb-who">${avatar(D.creator.name)}<p><strong>${esc(D.creator.name)}</strong> <span class="pb-sub">@${esc(D.creator.handle)}</span></p></div><p class="st-h3">${esc(D.brand.name)}</p><p class="pb-amt">${esc(inr(cents))}</p><p>${T("site.ref.proofTime", { n })}</p><figcaption class="pb-sub pb-small">${T("site.ref.proofBy", v)}</figcaption></figure>` : ""}</section>
      <section class="pb-card"><h2 class="st-h3">${T("site.ref.termsH")} ${EV.tag("G10.4")}</h2>
        <dl class="pb-kv pb-kv--plain">${terms.map(([k, id]) => `<dt>${T(`site.ref.k${k}`)}</dt><dd>${T(id, ex)}</dd>`).join("")}</dl>
        <p class="pb-small">${T("site.ref.x")} ${EV.tag("G10.6")}</p>
        ${ctx.settings?.D11 ? `<p class="pb-note">${T("pub.cap", { left: PLACES_LEFT })} ${EV.tag("G10.5")}</p>` : ""}</section>
      ${tags(["G10", "F17"])}`, ' style="max-width:860px"');
  }
  // ---------- site/trust: how money is protected (the MVP's /trust, in plain words) ----------
  function trustRender() {
    const v = { reviewDays: D.deal.reviewDays, killPct: D.deal.killFeePct, hours: D.pay.checkHours };
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.tr.h1")}</h1><p class="st-lead">${T("site.tr.lead")}</p></section>
      <section class="pb-card pb-card--flat"><h2 class="st-h3">${T("site.tr.testH")} ${EV.tag("PB3")}</h2><p>${T("site.tr.testP")}</p></section>
      ${block("tr.prot", "p", 5, v)}${block("tr.kpi", "p", 2, v)}${block("tr.fees", "ul", 3, v)}${block("tr.rc", "p", 2, v)}${block("tr.link", "p", 2, v)}${block("tr.bank", "p", 2, v)}
      <p class="pb-dash">${T("site.sec.partner")}</p>${block("tr.disp", "ol", 3, v)}${block("tr.sec", "ul", 6, v)}
      ${tags(["W1", "W3", "B3", "C10", "PB1", "F16"])}`);
  }

  // ---------- the Pay Index fixture (demo data) ----------
  // Deals per niche and follower band as [count, lowest ₹, highest ₹], spread evenly between the two. Beauty 10k–50k
  // reproduces D.range, the range @evra quotes in the DMs (₹25,000–₹45,000 from 41 deals).
  const BANDS = [["1k–10k", 0], ["10k–50k", 10000], ["50k–250k", 50000], ["250k+", 250000]]; // [label, from followers]
  const PAY = {
    Beauty: [[22, 6000, 18000], [41, 15000, 55000], [17, 40000, 120000], [3, 150000, 300000]],
    Skincare: [[15, 5000, 15000], [28, 14000, 48000], [9, 35000, 95000], [2, 120000, 200000]],
    Fashion: [[19, 5000, 16000], [33, 15000, 50000], [21, 45000, 140000], [6, 150000, 400000]],
    Food: [[24, 4000, 12000], [36, 12000, 40000], [14, 30000, 90000], [4, 100000, 250000]],
    Fitness: [[12, 4000, 13000], [25, 12000, 42000], [8, 30000, 85000], [1, 100000, 100000]],
    Tech: [[7, 8000, 20000], [19, 20000, 60000], [11, 50000, 150000], [5, 150000, 350000]],
  };
  const PAY_TOTAL = Object.values(PAY).flat().reduce((a, [n]) => a + n, 0);
  const rupees = (r) => Math.round((r / EV.RATES.INR) * 100); // ₹ → the US cents EV.money takes
  const bandOf = (followers) => BANDS.reduce((b, [, from], i) => (followers >= from ? i : b), 0);
  // The MVP's rule (lib/tools/payIndex): the median and the middle half (25th–75th percentile); under 5 prices stays hidden.
  function payCell(niche, band) {
    const [n, lo, hi] = PAY[niche]?.[band] || [0, 0, 0];
    if (n < 5) return { n };
    const xs = Array.from({ length: n }, (_, i) => Math.round(lo + ((hi - lo) * i) / (n - 1)));
    const at = (p) => rupees(xs[Math.min(n - 1, Math.floor(p * (n - 1)))]);
    return { n, low: at(0.25), median: at(0.5), high: at(0.75) };
  }
  console.assert((({ n, low, high }) => n === D.range.sample && low === D.range.lowCents && high === D.range.highCents)(payCell("Beauty", 1)) && !payCell("Beauty", 3).low && bandOf(32400) === 1 && bandOf(500) === 0, "public.js: the Pay Index reproduces the DMs' rate range");

  // ---------- site/payindex: what creators get paid (the MVP's /pay-index) ----------
  function payIndexRender() {
    const v = { low: inr(D.range.lowCents), high: inr(D.range.highCents), sample: D.range.sample, n: PAY_TOTAL };
    const cell = (niche, i) => {
      const c = payCell(niche, i);
      return `<td>${c.low ? `<strong>${esc(inr(c.median))}</strong><br><span class="pb-sub pb-small">${T("site.pi.cell", { low: inr(c.low), high: inr(c.high), n: c.n })}</span>` : `<span class="pb-sub pb-small">${T("site.pi.none")}</span>`}</td>`;
    };
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.pi.h1")}</h1><p class="st-lead">${T("site.pi.lead")}</p>
        <p class="pb-note"><span class="a-badge a-badge--warn">${T("pub.demo")}</span> ${T("site.pi.demo", v)} ${EV.tag("K0b")}</p></section>
      <div class="a-scroll-x" role="region" aria-labelledby="st-pi-cap" tabindex="0"><table class="a-table"><caption id="st-pi-cap" class="pb-sub pb-small" style="text-align:start">${T("site.pi.caption")}</caption>
        <thead><tr><th scope="col">${T("site.pi.niche")}</th>${BANDS.map(([b]) => `<th scope="col">${T("site.pi.band", { band: b })}</th>`).join("")}</tr></thead>
        <tbody>${D.niches.map((niche) => `<tr><th scope="row">${esc(niche)}</th>${BANDS.map((_, i) => cell(niche, i)).join("")}</tr>`).join("")}</tbody></table></div>
      <section><h2 class="st-h2">${T("site.pi.howH")} ${EV.tag("G1.4")}</h2><ul class="st-list">${[1, 2, 3, 4, 5].map((i) => `<li>${T(`site.pi.how${i}`, v)}</li>`).join("")}</ul></section>
      <section class="st-dark"><h2 class="st-h2">${T("site.pi.cta")}</h2><button type="button" class="a-btn" style="justify-self:start" data-route="site/tools" data-open-tool="rate">${T("site.pi.calc")}</button></section>
      ${tags(["F19", "W1", "K0b"])}`);
  }

  // ---------- site/academy: the guide list, with one guide open (the MVP's /academy and /academy/[slug]) ----------
  const ARTICLES = [["reel", 0], ["rights", 4], ["disclosure", 5], ["safe", 3], ["plans", 3]]; // [id, minutes]; "reel" opens here and counts its own
  const REEL = [["views", 2], ["range", 2], ["one", 2], ["extras", 2], ["packs", 1], ["first", 1], ["paid", 2]]; // [section, paragraphs]
  function academyRender() {
    const v = { low: inr(D.range.lowCents), high: inr(D.range.highCents), sample: D.range.sample, hours: D.pay.checkHours };
    const paras = (k, n) => Array.from({ length: n }, (_, i) => `site.ac.reel.${k}.${i + 1}`);
    const words = REEL.flatMap(([k, n]) => [`site.ac.reel.${k}.h`, ...paras(k, n)]).map((id) => EV.t(id, v)).join(" ").split(/\s+/).length;
    const mins = Math.max(1, Math.round(words / 200)); // the MVP's reading time: 200 words a minute
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.ac.h1")}</h1><p class="st-lead">${T("site.ac.lead")}</p></section>
      <section><h2 class="st-h2">${T("site.ac.listH")} ${EV.tag("F19")}</h2>
        <ul class="a-list">${ARTICLES.map(([id, m]) => `<li><span><strong>${id === "reel" ? `<button type="button" class="pb-link" style="padding:0;text-align:start" data-article="${id}">${T(`site.ac.${id}.t`)}</button>` : T(`site.ac.${id}.t`)}</strong><br><span class="pb-sub pb-small">${T(`site.ac.${id}.d`)}</span></span><span class="pb-sub pb-small" style="white-space:nowrap">${id === "reel" ? T("site.ac.open") : T("site.ac.min", { n: m })}</span></li>`).join("")}</ul>
        <p class="pb-sub pb-small">${T("site.ac.demo")}</p></section>
      <article class="pb-card" aria-labelledby="st-article-h"><h2 class="st-h2" id="st-article-h" tabindex="-1">${T("site.ac.reel.t")}</h2><p class="st-lead">${T("site.ac.reel.d")}</p><p class="pb-sub pb-small">${T("site.ac.updated", { n: mins })}</p>
        ${REEL.map(([k, n]) => `<section><h3 class="st-h3">${T(`site.ac.reel.${k}.h`)}</h3>${paras(k, n).map((id) => `<p>${T(id, v)}</p>`).join("")}</section>`).join("")}
        <h3 class="st-h3">${T("site.ac.related")}</h3><div class="pb-row"><button type="button" class="a-btn a-btn--ghost" data-route="site/payindex">${T("site.ac.goIndex")}</button><button type="button" class="a-btn a-btn--ghost" data-route="site/tools" data-open-tool="rate">${T("site.ac.goCalc")}</button></div></article>
      <p class="pb-sub pb-small">${T("site.ac.note")}</p>${tags(["F19", "W1", "G1.4"])}`, ' style="max-width:860px"');
  }

  // ---------- site/founding: the Founding Creators programme (the MVP's /founding); a cap only when decision 11 says it's real ----------
  function foundingRender(ctx) {
    const cap = !!ctx.settings?.D11;
    const v = { ...exV(), n: FOUNDING_NO, cut: inr(Math.floor((fee(D.deal.amountCents) * 20) / 100)) };
    const qa = [[1, cap ? "site.fd.a1Cap" : "site.fd.a1"], [2, "site.fd.a2"], [3, "site.fd.a3"]];
    return st(`<section class="st-hero st-grid"><div class="st-grid"><h1 class="st-h1" tabindex="-1">${T(cap ? "site.fd.h1Cap" : "site.fd.h1")}</h1><p class="st-lead">${T("site.fd.lead")}</p>${joinBtn("creator")}</div>
        <div class="pb-card pb-ink"><div class="pb-who">${avatar(D.creator.name)}<p><strong>${esc(D.creator.name)}</strong> <span class="pb-sub">@${esc(D.creator.handle)}</span></p></div><span class="a-badge a-badge--violet" style="justify-self:start">${T("pub.kit.founding", { n: FOUNDING_NO })}</span></div></section>
      ${cap ? `<p class="pb-note">${T("pub.cap", { left: PLACES_LEFT })} ${EV.tag("G10.5")}</p>` : ""}
      <section><h2 class="st-h2">${T("site.fd.getH")} ${EV.tag("G10.4")}</h2><div class="st-grid st-2">${["badge", "share", "first", "free"].map((k) => `<div class="pb-card"><h3 class="st-h3">${T(`site.fd.${k}H`)}</h3><p>${T(`site.fd.${k}P`, v)}</p></div>`).join("")}</div></section>
      <section class="pb-card"><h2 class="st-h3">${T("site.fd.howH")}</h2><p>${T("site.fd.howP", v)}</p><p class="pb-small">${T("site.ref.x")} ${EV.tag("G10.6")}</p><p class="pb-sub pb-small">${T("site.fd.disclose")}</p></section>
      <section class="st-faq"><h2 class="st-h2">${T("site.faq.h")}</h2>${qa.map(([i, a]) => `<details><summary>${T(`site.fd.q${i}`)}</summary><p>${T(a)}</p></details>`).join("")}</section>
      <button type="button" class="a-btn a-btn--ghost" style="justify-self:start" data-route="site/referral">${T("site.fd.refer")}</button>
      ${tags(["G10", "G10.4", "G9.5", "F17"])}`);
  }

  // ---------- site/tools: the MVP's four free tools, one tab at a time, each on local inputs only ----------
  const TOOLS = ["rate", "offer", "ready", "kit"];
  const errP = (k) => (SITE.err[k] ? `<p class="a-err" id="st-${k}-err">${T(SITE.err[k])}</p>` : "");
  const digits = (x) => Number(String(x).replace(/\D/g, "")) || 0;
  const compact = (n) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  const options = (list, cur) => list.map((x) => `<option value="${esc(x)}"${x === cur ? " selected" : ""}>${esc(x)}</option>`).join("");
  function toolsRender() {
    const tool = TOOLS.includes(SITE.tool) ? SITE.tool : "rate";
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.tools.h1")}</h1><p class="st-lead">${T("site.tools.sub")}</p>
        <div class="pb-row" role="group" aria-label="${A("site.tools.pick")}">${TOOLS.map((k) => `<button type="button" class="pb-seg" data-tool="${k}" aria-pressed="${k === tool}">${T(`site.tools.t.${k}`)}</button>`).join("")}${EV.tag("F19")}</div></section>
      ${{ rate: rateTool, offer: offerTool, ready: readyTool, kit: kitTool }[tool]()}
      ${tags(["W5", "F19", "G1.4", "U6"])}`);
  }
  // Rate calculator (the MVP's /tools/rate-calculator): the Pay Index cell for this niche and follower band.
  function rateTool() {
    const r = SITE.rate;
    const res = SITE.rateRes;
    const bad = !!SITE.err.rfol;
    const c = res && payCell(res.niche, res.band);
    const m = (cents) => EV.money(cents, r.cur);
    return `<section class="pb-card"><h2 class="st-h3">${T("site.rc.h")} ${EV.tag("G1.4")}</h2><p class="pb-sub pb-small">${T("site.rc.p")}</p>
      <form class="pb-form" data-form="rate" novalidate>
        <div class="pb-field"><label class="a-label" for="st-rniche">${T("site.rc.niche")}</label><select class="a-select" id="st-rniche">${options(D.niches, r.niche)}</select></div>
        <div class="pb-field"><label class="a-label" for="st-rfol">${T("site.rc.followers")}</label><input class="a-input" id="st-rfol" inputmode="numeric" autocomplete="off" value="${esc(r.followers)}" aria-describedby="st-rfol-hint${bad ? " st-rfol-err" : ""}"${bad ? ' aria-invalid="true"' : ""}><p class="pb-sub pb-small" id="st-rfol-hint">${T("site.rc.followersHint")}</p>${errP("rfol")}</div>
        <div class="pb-field"><label class="a-label" for="st-rcur">${T("site.rc.cur")}</label><select class="a-select" id="st-rcur">${options(["INR", "AED", "USD"], r.cur)}</select></div>
        <button type="submit" class="a-btn a-btn--violet" style="justify-self:start">${T("site.rc.go")}</button></form></section>
      ${res ? `<section class="pb-card pb-card--flat" id="st-rate-result" tabindex="-1"><p class="pb-sub pb-small">${T("site.rc.asked", { niche: res.niche, band: BANDS[res.band][0] })}</p>
        ${c.low ? `<p class="pb-amt" style="font-size:32px">${T("site.rc.range", { low: m(c.low), high: m(c.high) })}</p><p>${T("site.rc.median", { median: m(c.median), n: c.n })}</p><p class="pb-sub pb-small">${T("site.rc.addOns")}</p>` : `<p>${T("site.rc.none")}</p>`}
        <p class="pb-row"><span class="a-badge a-badge--warn">${T("pub.demo")}</span><button type="button" class="pb-link" data-route="site/payindex">${T("site.ac.goIndex")}</button></p></section>` : ""}`;
  }
  // Offer checker (the MVP's /tools/offer-checker reads a pasted DM with AI; here the offer's numbers are checked on the
  // page): a score with its reasons, a reply you can send, and W5's meter and friendly gate.
  function offerTool() {
    const o = SITE.offer;
    const left = SITE.checks;
    const r = SITE.result;
    const rv = { low: inr(D.range.lowCents), high: inr(D.range.highCents), sample: D.range.sample };
    const err = (k) => (SITE.err[k] ? ` aria-invalid="true" aria-describedby="st-${k}-err"` : "");
    const select = (k, opts) => `<div class="pb-field"><label class="a-label" for="st-${k}">${T(`site.tools.${k}L`)}</label><select class="a-select" id="st-${k}"${err(k)}><option value="">${T("site.tools.choose")}</option>${opts.map((x) => `<option value="${x}"${o[k] === x ? " selected" : ""}>${T(`site.tools.${k}_${x}`)}</option>`).join("")}</select>${errP(k)}</div>`;
    const has = (w) => r.why.includes(`site.tools.${w}`);
    const reply = r && ["rHi", has("wLow") && "rRate", (has("w60") || has("w30")) && "rPay", has("wForever") && "rUse", "rEnd"].filter(Boolean).map((id) => EV.t(`site.tools.${id}`, { rate: inr(Math.round((D.range.lowCents + D.range.highCents) / 2)) })).join(" ");
    return `<section class="st-grid"><h2 class="st-h2">${T("site.tools.offerH")}</h2><p>${T("site.tools.offerP")}</p>
        <p class="st-meter" data-zero="${left === 0}" style="justify-self:start">${T("site.tools.meter", { n: left })}</p>${EV.tag("W5")}</section>
      <form class="pb-form pb-card" data-form="check" novalidate>
        <div class="pb-field"><label class="a-label" for="st-rupees">${T("site.tools.amountL")}</label><input class="a-input" id="st-rupees" inputmode="numeric" value="${esc(o.rupees)}" aria-describedby="st-rupees-hint${SITE.err.rupees ? " st-rupees-err" : ""}"${SITE.err.rupees ? ' aria-invalid="true"' : ""}><p class="pb-sub pb-small" id="st-rupees-hint">${T("site.tools.amountHint")}</p>${errP("rupees")}</div>
        ${select("pay", ["approval", "30", "60"])}${select("usage", ["3", "forever"])}
        <button type="submit" class="a-btn a-btn--violet" style="justify-self:start"${left ? "" : " disabled"}>${T("site.tools.check")}</button></form>
      ${r ? `<section class="pb-card" id="st-result" tabindex="-1"><h2 class="st-h3">${T("site.tools.result", { verdict: EV.t(r.verdict), score: r.score })}</h2><ul class="st-list">${r.why.map((w) => `<li>${T(w, rv)}</li>`).join("")}</ul>
        <h3 class="pb-h3">${T("site.tools.replyH")}</h3><p class="pb-note">${esc(reply)}</p><p class="pb-sub pb-small">${T("site.tools.data", rv)}</p></section>` : ""}
      ${left === 0 ? `<section class="pb-card pb-card--flat"><h2 class="st-h3">${T("site.tools.gateH")}</h2><p>${T("site.tools.gateP")}</p>
        <form class="pb-form" data-form="gate" novalidate><div class="pb-field"><label class="a-label" for="st-gate">${T("site.tools.gateL")}</label><input class="a-input" id="st-gate" type="email" autocomplete="email" value="${esc(SITE.gate)}"${err("gate")}>${errP("gate")}</div>
          <button type="submit" class="a-btn" style="justify-self:start">${T("site.tools.gateBtn")}</button>${SITE.gateSent ? `<p class="pb-small" role="status">${T("site.tools.gateSent")}</p>` : ""}</form></section>` : ""}`;
  }
  // Brand-ready score (the MVP's /tools/brand-ready): 15 questions in 5 areas; yes 2 points, partly 1; per-area and total %.
  const READY = [["rate", ["rc1", "rc2", "rc3"]], ["terms", ["te1", "te2", "te3"]], ["disc", ["di1", "di2", "di3"]], ["resp", ["rs1", "rs2", "rs3"]], ["port", ["po1", "po2", "po3"]]];
  const READY_QS = READY.flatMap(([, qs]) => qs);
  function scoreReady(a) {
    const pct = (qs) => Math.round((50 * qs.reduce((t, q) => t + a[q], 0)) / qs.length);
    const areas = Object.fromEntries(READY.map(([k, qs]) => [k, pct(qs)]));
    const score = pct(READY_QS);
    return { score, areas, weakest: READY.map(([k]) => k).filter((k) => areas[k] < 100).sort((x, y) => areas[x] - areas[y]), level: score >= 80 ? "ready" : score >= 50 ? "almost" : "start" };
  }
  console.assert(scoreReady(Object.fromEntries(READY_QS.map((q) => [q, 2]))).score === 100 && scoreReady(Object.fromEntries(READY_QS.map((q) => [q, q.startsWith("rc") ? 0 : 1]))).weakest[0] === "rate", "public.js: brand-ready score");
  function readyTool() {
    const a = SITE.ready;
    const left = READY_QS.filter((q) => a[q] == null).length;
    const r = SITE.readyRes;
    const TIP = { rate: ["data-tool", "rate"], terms: ["data-route", "site/academy"], disc: ["data-route", "site/academy"], resp: ["data-tool", "offer"], port: ["data-tool", "kit"] };
    return `<form class="pb-form pb-card" data-form="ready" novalidate><h2 class="st-h3">${T("site.rd.h")}</h2><p class="pb-sub pb-small">${T("site.rd.p")}</p>
        ${READY.map(([k, qs]) => `<section><h3 class="pb-h3">${T(`site.rd.area.${k}`)}</h3>${qs.map((q) => `<fieldset><legend>${T(`site.rd.q.${q}`)}</legend><div class="pb-row">${[2, 1, 0].map((p) => `<label class="pb-choice"><input type="radio" name="st-rd-${q}" id="st-rd-${q}-${p}" value="${p}"${a[q] === p ? " checked" : ""}><span>${T(`site.rd.o${p}`)}</span></label>`).join("")}</div></fieldset>`).join("")}</section>`).join("")}
        <div class="pb-row"><button type="submit" class="a-btn a-btn--violet">${T("site.rd.go")}</button><span class="pb-sub pb-small">${T(left ? "site.rd.left" : "site.rd.all", { n: left })}</span></div>
        ${SITE.err.ready ? `<p class="a-err" role="alert">${T("site.rd.err", { n: left })}</p>` : ""}</form>
      ${r ? `<section class="pb-card pb-card--flat" id="st-ready-result" tabindex="-1"><p class="pb-sub pb-small">${T("site.rd.scoreL")}</p><p class="pb-amt" style="font-size:36px">${T("site.rd.score", { score: r.score, level: EV.t(`site.rd.l.${r.level}`) })}</p>
        <ul class="pb-parts">${READY.map(([k]) => `<li style="display:grid;gap:4px"><span class="pb-spread"><span>${T(`site.rd.area.${k}`)}</span><strong>${r.areas[k]}</strong></span><div class="a-meter" aria-hidden="true"><i style="width:${r.areas[k]}%"></i></div></li>`).join("")}</ul>
        <h3 class="pb-h3">${T(r.weakest.length ? "site.rd.startH" : "site.rd.doneH")}</h3>
        ${r.weakest.length ? `<ul class="st-list">${r.weakest.slice(0, 3).map((k) => `<li><strong>${T(`site.rd.area.${k}`)}:</strong> ${T(`site.rd.tip.${k}`)} <button type="button" class="pb-link" ${TIP[k][0]}="${TIP[k][1]}">${T(`site.rd.go.${k}`)}</button></li>`).join("")}</ul>` : `<p>${T("site.rd.done")}</p>`}
        <p class="pb-sub pb-small">${T("site.rd.private")}</p></section>` : ""}`;
  }
  // Media-kit builder (the MVP's /tools/media-kit): a live kit card from what's typed; nothing leaves the screen.
  function kitCard() {
    const k = SITE.kit;
    const handle = String(k.handle).trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 30) || "yourhandle";
    const ig = digits(k.ig);
    const yt = digits(k.yt);
    return `<figcaption><span class="a-badge a-badge--warn">${T("site.mk.preview")}</span></figcaption>
      <p class="st-h3" style="overflow-wrap:anywhere">${k.name.trim() ? esc(k.name.trim()) : T("site.mk.yourName")}</p><p class="pb-sub">${T("site.mk.line", { handle, niche: k.niche })}</p>
      <p class="pb-sub pb-small">${T("site.mk.reach")}</p><p class="pb-amt">${esc(compact(ig + yt))}</p>
      <ul class="st-list"><li>${ig ? T("site.mk.igLine", { n: compact(ig) }) : T("site.mk.igNone")}</li><li>${yt ? T("site.mk.ytLine", { n: compact(yt) }) : T("site.mk.ytNone")}</li></ul>
      <p class="pb-small" style="overflow-wrap:anywhere">${T("site.mk.url", { handle })}</p>`;
  }
  function kitTool() {
    const k = SITE.kit;
    const field = (id, attrs) => `<div class="pb-field"><label class="a-label" for="st-kit-${id}">${T(`site.mk.${id}`)}</label><input class="a-input" id="st-kit-${id}" autocomplete="off"${attrs} value="${esc(k[id])}"></div>`;
    return `<section class="st-grid st-2" style="align-items:start">
      <form class="pb-form pb-card" data-form="kit" novalidate><h2 class="st-h3">${T("site.mk.h")} ${EV.tag("U6")}</h2>
        ${field("name", ' maxlength="60"')}${field("handle", ' maxlength="31" spellcheck="false" autocapitalize="none"')}
        <div class="pb-field"><label class="a-label" for="st-kit-niche">${T("site.mk.niche")}</label><select class="a-select" id="st-kit-niche">${options(D.niches, k.niche)}</select></div>
        ${field("ig", ' inputmode="numeric"')}${field("yt", ' inputmode="numeric"')}<p class="pb-sub pb-small">${T("site.mk.private")}</p></form>
      <div class="st-grid"><figure class="pb-card pb-ink" id="st-kit-card" style="margin:0">${kitCard()}</figure>
        <button type="button" class="a-btn a-btn--violet" style="justify-self:start" data-act="join" data-who="creator">${T("site.mk.claim")}</button><p class="pb-sub pb-small">${T("site.mk.claimHint")}</p></div></section>`;
  }
  function shareRender(ctx) {
    const v = V(ctx.state);
    const cards = [["lav", "site.share.c1", "for-creators"], ["ink", "site.share.c2", "for-brands"], ["paper", "site.share.c3", `@${D.creator.handle}`], ["lav", "site.share.c4", "pay-index"]];
    return st(`<section class="st-grid"><h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.share.h1")}</h1><p class="st-lead">${T("site.share.sub")}</p></section>
      <div class="st-grid st-2">${cards.map(([bg, id, path]) => `<figure class="st-grid" style="margin:0"><div class="st-og-wrap"><div class="st-og st-og--${bg}" role="img" aria-label="${A(id, v)}"><p class="pb-row">${spark(false)}<strong style="letter-spacing:.1em;font-size:3cqi">${T("site.word")}</strong></p><p class="l">${T(id, v)}</p><p class="u">${T("l.site")}</p></div></div><figcaption class="pb-sub pb-small">${T("l.site")}/${esc(path)}</figcaption></figure>`).join("")}</div>
      <p class="pb-small">${T("site.share.kitNote")}</p>${tags(["W4"])}`);
  }
  function notFoundRender() {
    return st(`<section class="st-grid" style="justify-items:center;text-align:center;padding-block:32px">${spark(false)}<h1 class="st-h1" tabindex="-1" style="font-size:40px">${T("site.404.h1")}</h1><p class="st-lead">${T("site.404.p")}</p>
        <div class="pb-row" style="justify-content:center"><button type="button" class="a-btn" data-route="site/home">${T("site.404.home")}</button><button type="button" class="a-btn a-btn--ghost" data-act="dm">${T("pub.inv.cta")}</button></div></section>
      ${tags(["W4", "U3", "B1"])}`);
  }

  // One set of handlers for every site page; links to other site pages use the shell's data-route.
  const isEmail = (x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x).trim());
  const redo = (root, focus) => ((SITE.focus = focus), redraw(root));
  const updateKit = (root) => {
    const card = root.querySelector("#st-kit-card"); // only the card changes, so the field being typed in keeps its caret
    if (card) card.innerHTML = kitCard();
  };
  const SITE_ON = {
    click(e, root) {
      const r = e.target.closest("[data-role]");
      if (r) return (SITE.role = r.dataset.role), redo(root, `[data-role="${SITE.role}"]`);
      const tool = e.target.closest("[data-tool]");
      if (tool) return (SITE.tool = tool.dataset.tool), redo(root, `[data-tool="${SITE.tool}"]`);
      const open = e.target.closest("[data-open-tool]");
      if (open) SITE.tool = open.dataset.openTool; // and the shell follows its data-route to site/tools
      if (e.target.closest("[data-article]")) return redo(root, "#st-article-h");
      const el = e.target.closest("[data-act]");
      const a = el?.dataset.act;
      if (a === "join") {
        const who = el.dataset.who === "brand" ? "brand" : "creator";
        toX(root, who, who === "brand" ? BRAND_HI : "rate");
        SITE.joined = true;
        SITE.focus = `[data-act=join]`;
        return act(root, { t: "track", name: "waitlist_join", data: { role: SITE.role || "unanswered", who, page: root.__pb } });
      }
      if (a === "page") return root.__ctx?.go?.(el.dataset.to);
      if (a === "dm") return toX(root, "creator", "HELP");
      if (a === "cost") return (SITE.cost = !SITE.cost), redo(root, "[data-act=cost]");
      if (a === "copyref") {
        const text = root.querySelector("#st-ref")?.value ?? "";
        const edited = text !== EV.t("pub.paid.refText", V(EV.state()));
        const done = (ok) => {
          SITE.copied = ok ? "pub.paid.refCopied" : "pub.paid.refSelect";
          say(EV.t(SITE.copied));
          if (ok) return act(root, web("referral_copied", { edited }));
          if (root.isConnected) redo(root, "#st-ref"), root.querySelector("#st-ref")?.select();
        };
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
        else done(false);
      }
    },
    input(e, root) {
      const t = e.target;
      if (t.id === "st-rupees") SITE.offer.rupees = t.value.replace(/\D/g, "");
      if (t.id === "st-gate") SITE.gate = t.value;
      if (t.id === "st-ref") SITE.ref = t.value;
      if (t.id === "st-rfol") SITE.rate.followers = t.value;
      if (t.id?.startsWith("st-kit-")) (SITE.kit[t.id.slice(7)] = t.value), updateKit(root);
      if (t.id === "st-research") {
        SITE.answer = t.value;
        const b = root.querySelector("[data-needtext]");
        if (b) b.disabled = !t.value.trim();
      }
    },
    change(e, root) {
      const t = e.target;
      if (t.id === "st-pay" || t.id === "st-usage") SITE.offer[t.id.slice(3)] = t.value;
      if (t.id === "st-rebook") return (SITE.rebook = t.checked), redo(root, "#st-rebook");
      if (t.id === "st-proof") return EV.store.set("pub.proof", t.checked), redo(root, "#st-proof");
      if (t.id === "st-rniche") SITE.rate.niche = t.value;
      if (t.id === "st-rcur") return (SITE.rate.cur = t.value), SITE.rateRes && redo(root, "#st-rcur"); // a shown range switches currency at once
      if (t.id === "st-kit-niche") return (SITE.kit.niche = t.value), updateKit(root);
      if (t.name?.startsWith("st-rd-")) {
        SITE.ready[t.name.slice(6)] = +t.value;
        if (SITE.readyRes) SITE.readyRes = scoreReady(SITE.ready); // a shown score follows a changed answer
        SITE.err.ready = "";
        return redo(root, `#${t.id}`);
      }
    },
    submit(e, root) {
      const f = e.target.dataset.form;
      if (f === "research" && SITE.answer.trim()) {
        SITE.answered = true;
        SITE.focus = "#st-research";
        say(EV.t("site.wl.qThanks"));
        return act(root, { t: "track", name: "waitlist_research_answer", data: { role: SITE.role || "unanswered" } }); // never the answer text itself
      }
      if (f === "check" && SITE.checks > 0) {
        const o = SITE.offer;
        SITE.err = {};
        if (!(Number(o.rupees) > 0)) SITE.err.rupees = "site.tools.amountErr";
        if (!o.pay) SITE.err.pay = "site.tools.pickErr";
        if (!o.usage) SITE.err.usage = "site.tools.pickErr";
        const bad = Object.keys(SITE.err);
        if (bad.length) return say(EV.t(SITE.err[bad[0]])), redo(root, `#st-${bad[0]}`);
        SITE.result = checkOffer(o);
        SITE.checks -= 1;
        say(EV.t("site.tools.result", { verdict: EV.t(SITE.result.verdict), score: SITE.result.score }));
        return redo(root, "#st-result");
      }
      if (f === "gate") {
        SITE.err = isEmail(SITE.gate) ? {} : { gate: "site.tools.gateErr" };
        SITE.gateSent = !SITE.err.gate;
        say(EV.t(SITE.gateSent ? "site.tools.gateSent" : "site.tools.gateErr"));
        return redo(root, "#st-gate");
      }
      if (f === "rate") {
        const n = digits(SITE.rate.followers);
        SITE.err = n ? {} : { rfol: "site.rc.err" };
        if (!n) return say(EV.t("site.rc.err")), redo(root, "#st-rfol");
        SITE.rateRes = { niche: SITE.rate.niche, band: bandOf(n) };
        const c = payCell(SITE.rateRes.niche, SITE.rateRes.band);
        say(c.low ? EV.t("site.rc.range", { low: EV.money(c.low, SITE.rate.cur), high: EV.money(c.high, SITE.rate.cur) }) : EV.t("site.rc.none"));
        return redo(root, "#st-rate-result");
      }
      if (f === "ready") {
        const missing = READY_QS.filter((q) => SITE.ready[q] == null);
        if (missing.length) return (SITE.err.ready = "site.rd.err"), say(EV.t("site.rd.err", { n: missing.length })), redo(root, `#st-rd-${missing[0]}-2`);
        SITE.err.ready = "";
        SITE.readyRes = scoreReady(SITE.ready);
        say(EV.t("site.rd.score", { score: SITE.readyRes.score, level: EV.t(`site.rd.l.${SITE.readyRes.level}`) }));
        return redo(root, "#st-ready-result");
      }
    },
  };

  // ---------- register the site screens, each with its docs ----------
  function site(id, def, doc) {
    EV.screens.register(`site/${id}`, { group: "site", section: "Website", ...def, nav: false, mount: (root, ctx) => (wire(root, ctx, `site/${id}`, SITE_ON), settle(root, SITE)), docs: `screen.site/${id}` });
    EV.docs.register(`screen.site/${id}`, doc);
  }
  site("home", { title: "Home", short: "Home", tab: 1, icon: ICON('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'), render: homeRender }, {
    title: "evra.world: the home page",
    body: `<p><strong>What it's for.</strong> One job: get a creator (or a brand) to message @evra. The first screen holds only the headline, one subhead and one button (W2), and the headline is the strongest thing on it (G9.1). Squint at it: the headline reads first, the one violet button second.</p>
<p><strong>In order.</strong> Hero with a labelled example deal card (G9.3) → "Are you a creator or a brand?" (G9.2), which switches the copy below → the frustrations creators name themselves (late pay, lowballs, fake managers; G9.4) → how it works → the five money words with one line each (U2) → who pays what → a dark security section with an honest "Payout partner: integrating" slot → FAQ → one closing call to action. There's no stats row: it renders nothing until the figures are real (W1).</p>
<p><strong>The button.</strong> "Join the waitlist" opens X with "rate" ready to send (in the lab, Sara's X app with the phrase in the composer). Nobody is messaged first. It logs <code>waitlist_join</code>. No countdown and no "spots left" (G9.5).</p>
<p><strong>The headline is decision D-1, and you can switch it.</strong> The design plan and the PRD retire "autopilot" from product copy (W2, D-1), and B3's word guard lists it; the growth plan (G9.1) makes "Deals on autopilot. Paid on approval." the headline. The Decisions menu switches between "Brand deals, without the chase." (the design plan's pick, the default), "Paid on approval." and the pitch line. The X pinned post follows the same choice.</p>`,
    plan: ["W1", "W2", "G9.1", "G9.2", "G9.3", "G9.4", "G9.5", "U2"],
    rules: ["One main action per page", "Example data is labelled as an example", "No made-up urgency", "Stats render nothing until they're real"],
  });
  site("creators", { title: "For creators", short: "Creators", tab: 2, icon: ICON('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'), render: creatorsRender }, {
    title: "evra.world/for-creators",
    body: `<p><strong>What it's for.</strong> The page a creator lands on from a share or a search. Hero line "Get found. Get paid. Keep your time." (W3), then the frustrations in their own words, what the agent does (counters at your rate, never says yes for you, at most 3 offers a week, STOP ends them, bank details only on a secure page), how it works, and three FAQs. One action: join the waitlist by DM. A secondary link opens Sara's public kit, so creators see what they get.</p>`,
    plan: ["W3", "W1", "G9.4", "G1.7"],
    rules: ["The agent never says yes for anyone", "Creators pay nothing", "One main action"],
  });
  site("brands", { title: "For brands", short: "Brands", tab: 3, icon: ICON('<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/>'), render: brandsRender }, {
    title: "evra.world/for-brands",
    body: `<p><strong>What it's for.</strong> Brands deciding whether to book through EVRA. The hero says the price in one line, "5%, only on work you approve." (W3), next to the one quote every deal gets: the creator's price, EVRA's fee (5%) and You pay (B2). Then the brand's frustrations, Brief · Approve · Pay, the money-back rule, a link to a public receipt, and three FAQs. One action: "Message @evra", which opens X with a fixed hello. It mirrors the MVP's <code>/for-brands</code>.</p>
<p><strong>Three ways to pay, and the rules (engine v4).</strong> All on approval (the default), part upfront (released at the lock) or part at a likes goal (checked every 6 hours by EVRA's worker, released only on a signed reading, back to the brand with its fee if missed). Then what every deal includes: the 5-day review window, the 25% kill fee and disputes decided by a person. Each card has one worked example in AED, computed from the example deal with the engine's own rules, not typed in. The same section is on Pricing.</p>`,
    plan: ["W3", "W1", "B2", "G8.2", "C10", "X7", "F7", "PB1"],
    rules: ["Fees and totals at normal size, no asterisks", "Every way to pay and every rule has a worked example in AED", "Money back if there's no post", "One main action"],
  });
  site("pricing", { title: "Pricing", short: "Pricing", tab: 4, icon: ICON('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'), render: pricingRender }, {
    title: "evra.world/pricing",
    body: `<p><strong>What it's for.</strong> The whole price on one screen. One plain headline: free for creators, brands pay 5% only on approved work (G8.1). The creator side has no plan table at all, so nothing reads like a sales pitch.</p>
<p><strong>What's on it, and why.</strong> Per-deal pricing with a low-commitment "See the full cost" button that opens the quote and the money-back rule (G8.2). Rebooking at 3% sits behind an unticked box, with its condition right beside the discount (G8.3). Sara's rate card shows three packages priced from her own rates, the recommended one in the middle (G8.4). Every number comes from the deal data and the 5% rule, not typed in.</p>
<p><strong>Three ways to pay, and the rules (engine v4).</strong> The brand chooses all on approval, part upfront or part at a likes goal; every deal has the 5-day review window, the 25% kill fee and disputes decided by a person. Each has one worked example in AED from the example deal (AED 1,836 + 5%): AED 551 upfront and AED 1,285 on approval; AED 918 on approval and AED 918 at 3,000 likes (AED 964 back if missed); a kill fee of AED 459 with AED 1,446 back; a 70/30 split of AED 1,285 and AED 578. The fee applies only to what's released.</p>
<p><strong>MVP parity.</strong> It mirrors the MVP's <code>/pricing</code>: public prices, creators never pay a fee, 5% of released value only on approved work, no fee on refunds ("Rules we keep").</p>
<p><strong>Conflicts settled.</strong> The MVP's and the design prototype's creator Pro tier and brand plans break "creators pay nothing" and per-deal pricing, so they're gone here. The Page Flows prototype's 1% instant cash-out fee is gone too: payouts cost creators nothing.</p>`,
    plan: ["G8", "G8.1", "G8.2", "G8.3", "G8.4", "W3", "B2", "C10", "X7", "F7", "PB1"],
    rules: ["Creators pay nothing, ever", "Every way to pay and every rule has a worked example in AED", "No fee on money that goes back to the brand", "Nothing pre-selected", "Discount conditions sit next to the discount", "Real packages only"],
  });
  site("trust", { title: "Trust", icon: ICON('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'), render: trustRender }, {
    title: "evra.world/trust: how payments work",
    body: `<p><strong>What it's for.</strong> How money is protected, in plain words, for anyone deciding whether to trust EVRA with a deal. It mirrors the MVP's <code>/trust</code>: a "This is a test version" callout, then payment protection, fees, receipts, payment links, cash-out, disputes, and security and privacy.</p>
<p><strong>What it says.</strong> The brand locks the price plus 5% before the creator starts; it's released in the parts the brand chose (all on approval, part upfront, part at a likes goal); no reply in 5 days approves; cancelling before the post leaves the creator a 25% kill fee; EVRA can't take money out and pays only in the ways the deal allows, with a backstop if EVRA were ever down. Likes goals: the worker reads the post every 6 hours through the creator's connected account, a signed reading releases the part, a jump that looks bought waits for a person, and a missed goal goes back. Every payout has its own receipt; get-paid links open only with the creator's X login and expire after 30 days; payouts go to a bank only.</p>
<p><strong>What changed from the MVP.</strong> The MVP's trust page is the one public page allowed to name the payment rails. The prototype keeps the stricter word rule (B3, with no exception for this page), so it says "test network" and "test dollars" honestly and describes the protection itself instead of naming the technology. The payout-partner slot stays empty until a partner is live.</p>`,
    plan: ["W1", "W3", "B3", "C10", "PB1", "PB3", "F16"],
    rules: ["Plain words and an honest test-network note", "No crypto words, even here", "Every promise matches what the engine does: parts, the review window, the kill fee, disputes, likes goals", "No partner name until one is live"],
  });
  site("compare", { title: "Compare", icon: ICON('<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/>'), render: compareRender }, {
    title: "evra.world/compare",
    body: `<p><strong>What it's for.</strong> W3's compare page opens with how deals work today (inbox, spreadsheet, bank transfer) against EVRA, in five rows: agreeing terms, whether the money is there, getting paid, disagreements and the cost to creators. Comparisons with named platforms wait until each has a source. It's a real table with a caption and row headers, and it scrolls sideways on a phone.</p>`,
    plan: ["W3", "W1"],
    rules: ["No claims without a source", "One main action"],
  });
  site("payindex", { title: "Pay Index", icon: ICON('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), render: payIndexRender }, {
    title: "evra.world/pay-index: what creators get paid",
    body: `<p><strong>What it's for.</strong> What creators in India get paid for one Reel, by niche and follower band, so a creator knows her number before she names it. It mirrors the MVP's <code>/pay-index</code>: per cell the median, the middle half of prices (25th to 75th percentile) and how many prices it comes from; cells under 5 prices stay hidden; the whole table is labelled while it's sample data.</p>
<p><strong>Real numbers only.</strong> Every number is computed when the page renders, with the MVP's percentile rule, from a fixture of demo deals in this file, and the page says they're demo data. The Beauty, 10k to 50k cell reproduces the range @evra quotes in the DMs (₹25,000 to ₹45,000 from 41 deals); a self-check fails if they ever drift apart. The rate calculator on Free tools reads the same cells.</p>
<p><strong>Smaller than the MVP.</strong> India and Reels only (the prototype's creators are in India); the MVP also covers the UAE and Stories, posts, TikToks, Shorts and UGC.</p>`,
    plan: ["F19", "G1.4", "K0b", "W1"],
    rules: ["Every number shows its sample size", "Cells with fewer than 5 prices stay hidden", "Demo data is labelled as demo data", "The same numbers as the DMs' rate tip"],
  });
  site("academy", { title: "Academy", icon: ICON('<path d="M2 8l10-5 10 5-10 5z"/><path d="M6 10v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>'), render: academyRender }, {
    title: "evra.world/academy: guides for creators",
    body: `<p><strong>What it's for.</strong> Short, practical guides for creators, free and with no sign-up. It mirrors the MVP's <code>/academy</code> (the guide list with descriptions and reading times) and <code>/academy/[slug]</code> (one guide open, its sections, an "Updated" line and related links).</p>
<p><strong>What's on it.</strong> Five guides, of which this demo opens one: "How to price a Reel", adapted from the MVP's "Pricing your work". Its range comes from the Pay Index with its sample size, and its last section points at the new ways to be paid (part upfront, a likes bonus). The reading time is counted from the guide's own words at 200 a minute, like the MVP. The note says guides aren't legal, tax or investment advice.</p>`,
    plan: ["F19", "W1", "G1.4"],
    rules: ["Guides, not legal, tax or investment advice", "Numbers come from the Pay Index, with the sample size", "Free, no sign-up"],
  });
  site("waitlist", { title: "Waitlist", icon: ICON('<path d="M4 5h16v11H9l-5 4z"/>'), render: waitlistRender }, {
    title: "evra.world/waitlist",
    body: `<p><strong>What it's for.</strong> Joining the waitlist is just a DM: the button opens <code>https://x.com/messages/compose?recipient_id=&lt;@evra id&gt;&amp;text=rate</code>, a fixed phrase with nothing personal in it (B1). The tagline is the strongest element, the easy question comes first, and how it works plus a labelled example deal come before the ask (G9.1–G9.3).</p>
<p><strong>Also on it.</strong> One optional research question about the visitor's last deal (G9.6); only the fact that it was answered is logged, never the text. The pinned post: "Reply 'in' and EVRA's bot will DM you" (G9.7), so only people who ask get a DM. When decision 11 makes the Founding cap real, one line says how many places are left and why; otherwise there's no urgency anywhere (G9.5).</p>`,
    plan: ["G9", "G9.1", "G9.2", "G9.3", "G9.5", "G9.6", "G9.7", "B1"],
    rules: ["X's rules: nobody is messaged first", "Pre-filled DM text is a fixed phrase", "Scarcity only when it's real, with its reason", "No personal data in URLs or analytics"],
  });
  site("founding", { title: "Founding Creators", icon: ICON('<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>'), render: foundingRender }, {
    title: "evra.world/founding: Founding Creators",
    body: `<p><strong>What it's for.</strong> The Founding Creators programme in one page: what a founding creator gets and how the fee share works. It mirrors the MVP's <code>/founding</code>: the seats, the perks (a founder badge with your number, 20% of EVRA's fee on every deal from brands you refer, for life, a first look and a direct line), a worked example of the fee share, and a short FAQ.</p>
<p><strong>A real cap, or none (decision 11).</strong> With decision 11 on, the headline says 1,000 places and one line says how many are left and why (the 20% share is funded only for the first 1,000). With it off, there's no number and no "places left" anywhere (G9.5, G10.5).</p>
<p><strong>What changed from the MVP.</strong> The MVP's "Pro free for 12 months" is gone, because the prototype has no creator plans: creators never pay anything. The referral itself, asked only after a first payout, is on the Founding referral page; this page links to it.</p>`,
    plan: ["G10", "G10.4", "G10.5", "G10.6", "G9.5", "F17"],
    rules: ["A real cap with its reason, or no urgency at all", "The reward depends on brand deals, never on posting", "Creators never pay anything", "Full terms shown once"],
  });
  site("referral", { title: "Founding referral", icon: ICON('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3 2.2 3.5 5"/>'), render: referralRender }, {
    title: "evra.world/founding/refer: your referral",
    body: `<p><strong>What it's for.</strong> The Founding Creator referral, built so it can't feel like a scheme. The ask exists only after the first payout (G10.1): before that the page says "No ask yet". After it, the message is editable text Sara sends herself (G10.2); copying logs <code>referral_copied</code>.</p>
<p><strong>What's on it, and why.</strong> A proof card from her own deal, shown only after she ticks the box, with her latest payout and the real minutes from its release to its collection, from the log (G10.3); the invite page shows it only then too. The terms appear once, in full: 20% of EVRA's fee on referred brands' deals, for life, with a worked example from the 5% (G10.4). The reward depends on brand deals, never on posting, so it isn't paying for engagement (G10.6). The Founding cap shows only when decision 11 says it's real (G10.5).</p>`,
    plan: ["G10", "G10.1", "G10.2", "G10.3", "G10.4", "G10.5", "G10.6", "F17"],
    rules: ["No referral ask before the first payout", "Proof only with consent", "The reward never depends on posting", "No urgency unless the cap is real"],
  });
  site("tools", { title: "Free tools", icon: ICON('<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'), render: toolsRender }, {
    title: "evra.world/tools: four free tools",
    body: `<p><strong>What it's for.</strong> Free tools that are useful before any account. It mirrors the MVP's <code>/tools</code> and its four tools, one tab at a time, each working only on what's typed on the page:</p>
<ul><li><strong>Rate calculator</strong> (<code>/tools/rate-calculator</code>): niche, followers and a currency (₹, AED or $) give the Pay Index range for that band, with the median and the sample size, or "not enough prices" under 5.</li>
<li><strong>Offer checker</strong> (<code>/tools/offer-checker</code>): the MVP reads a pasted DM with AI; this prototype checks the offer's numbers instead (amount against the 41-deal range, when it's paid, how long the brand can use the post) and gives a score, the reasons and a reply you can send. W5's meter ("3 of 3 free checks left today", warning colour and words at 0) and the value-framed gate with an email code apply here.</li>
<li><strong>Brand-ready score</strong> (<code>/tools/brand-ready</code>): the MVP's 15 questions in 5 areas (rate card, terms, disclosure, response time, portfolio), answered Yes, Partly or No, scored per area and in total, with where to start.</li>
<li><strong>Media-kit builder</strong> (<code>/tools/media-kit</code>): name, handle, niche and follower counts draw a live kit card marked "Preview · not verified"; "Claim this as my kit" opens a DM to @evra.</li></ul>
<p>Results stay on screen and never go in a URL. The MVP's "email me my result" for the brand-ready score isn't here.</p>`,
    plan: ["W5", "F19", "G1.4", "U6", "F10"],
    rules: ["Each tool works on local inputs only; nothing typed leaves the page", "Gates say what an account gives you", "Results never go in a URL", "Demo data is labelled", "Rates come from the Pay Index, with the sample size"],
  });
  site("share", { title: "Share images", icon: ICON('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>'), render: shareRender }, {
    title: "Share images (1200 × 630)",
    body: `<p><strong>What it's for.</strong> W4's share images, drawn as CSS cards at the real 1200 × 630 ratio: for creators, for brands, Sara's kit and the Pay Index. Each has the spark and wordmark, one serif line and "evra.world", on lavender, ink or paper. A kit's image shows a rate range only if the creator made it public, and Sara hasn't.</p>`,
    plan: ["W4"],
    rules: ["One line per image", "Nothing private on a public image"],
  });
  site("404", { title: "Not found (404)", icon: ICON('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6M12 17h.01"/>'), render: notFoundRender }, {
    title: "The 404 page",
    body: `<p><strong>What it's for.</strong> One shared not-found page (W4, U3): the spark, "This page moved.", one sentence, then Home as the primary button and "Message @evra" as the secondary, so it has one clear next step.</p>`,
    plan: ["W4", "U3", "B1"],
    rules: ["One primary action", "No blame in the copy"],
  });

  // For the smoke test and other renderers: the rules the pages run on.
  EV.pub = { lockStep, paidStep, paidPlan, collecting, statusKey, payouts, planParts, payCell, scoreReady, checkBank, composeUrl, checkOffer };
})();
