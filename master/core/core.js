// The shared core: helpers, storage, the event bus, settings, state, links and the screen/docs registries.
// The lab (core/lab.js) replaces the default inspect/openLink/go hooks with real emulator behaviour.
window.EV = window.EV || {};
(function () {
  "use strict";
  const NS = "evra-master:";
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(NS + key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(NS + key, JSON.stringify(value));
      } catch {
        /* private mode or full storage: the prototype still runs, it just forgets on reload */
      }
    },
  };
  EV.store = store;

  EV.esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  EV.initials = (name) => String(name || "?").split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  EV.money = (cents, cur = "INR", exact = false) => {
    if (cents == null) return "—";
    const digits = exact ? 2 : 0;
    const n = new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format((cents / 100) * EV.RATES[cur]);
    return cur === "INR" ? `₹${n}` : cur === "AED" ? `AED ${n}` : `$${n}`;
  };
  // The story clock: day 0 is Thu 29 Oct 2026, minutes since midnight.
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  EV.when = (day, minutes) => {
    const d = new Date(Date.UTC(2026, 9, 29 + day)); // a real calendar, so any day before or after the story works
    const hh = String(Math.floor((minutes ?? 600) / 60) % 24).padStart(2, "0");
    const mm = String((minutes ?? 600) % 60).padStart(2, "0");
    return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}:${mm}`;
  };

  // ---------- event bus ----------
  const listeners = {};
  EV.on = (name, fn) => (listeners[name] = listeners[name] || []).push(fn);
  EV.emit = (name, detail) => (listeners[name] || []).slice().forEach((fn) => fn(detail));

  // ---------- settings: founder decisions and lab preferences ----------
  // D1 is the design plan's D-1 (the website headline): "chase", "approval" or "autopilot" (pitch line).
  // chain: which network the on-chain layer shows (Stellar testnet only); users never see it.
  const DEFAULTS = { D1: "chase", D8: true, D9: true, D10: true, D11: false, chain: "stellar", speed: 1, tags: true };
  EV.settings = () => ({ ...DEFAULTS, ...store.get("settings", {}) });
  EV.setSetting = (key, value) => {
    store.set("settings", { ...EV.settings(), [key]: value });
    EV.emit("settings", EV.settings());
  };

  // ---------- state: the engine owns the rules; the core keeps and broadcasts the result ----------
  let STATE = null;
  EV.state = () => STATE;
  EV.replaceState = (next, opts = {}) => {
    STATE = next;
    if (!opts.silent) store.set("state", next);
    EV.emit("state", next);
  };
  EV.dispatch = (event) => {
    const next = EV.engine.apply(STATE, event, EV.settings());
    EV.replaceState(next);
    return next;
  };
  EV.boot = () => {
    const saved = store.get("state", null);
    STATE = saved && saved.v === EV.engine.VERSION ? saved : EV.engine.init(EV.settings());
    EV.emit("state", STATE);
  };

  // ---------- links: one job each, on EVRA's own subdomains, made for one person ----------
  // who: whose link it is (the lab opens it in that person's phone). Copy: l.<id>.url|title|desc|opens|time.
  EV.LINKS = {
    setup: { who: "creator", job: "Pick" }, brief: { who: "brand", job: "Pick" }, notify: { who: "creator", job: "Pick" },
    instagram: { who: "creator", job: "Connect" }, match: { who: "brand", job: "Meet" },
    offer: { who: "creator", job: "Offer" }, review: { who: "brand", job: "Review" }, goal: { who: "creator", job: "Goal" }, bounty: { who: "creator", job: "Bounty" },
    lock: { who: "brand", job: "Pay" }, paid: { who: "creator", job: "Get paid" }, receipt: { who: "creator", job: "Receipt" },
    kit: { who: "brand", job: "Kit" }, invite: { who: "creator", job: "Invite" },
  };
  EV.link = (id) => {
    const s = STATE || EV.engine.init(EV.settings());
    const D = EV.DATA;
    const meta = EV.LINKS[id] || { who: "creator", job: "" };
    const amount = s.deal.amountCents ?? D.deal.amountCents;
    const fee = Math.floor((amount * D.deal.feePct) / 100);
    // The get-paid link is for what's ready to collect now (upfront, the approval part, a bonus, a kill fee or a share).
    const due = EV.engine.collectable(s) || s.deal.receipts?.at(-1)?.cents || amount;
    const k = s.deal.kpi;
    const metric = k?.metric ?? s.deal.terms?.kpi?.metric ?? D.pay.kpiMetric;
    const vars = {
      ...EV.engine.vars(s),
      token: D.tokens[id], creator: D.creator.name, handle: D.creator.handle, brand: D.brand.name, brandHandle: D.brand.handle, work: D.deal.work,
      amount: EV.money(id === "paid" ? due : amount, "INR"), aedTotal: EV.money(amount + fee, "AED"), offerAmount: EV.money(s.deal.offerCents, "INR"),
      goalNow: k ? `${Number(k.value).toLocaleString("en-US")} of ${Number(k.target).toLocaleString("en-US")} ${metric}` : `${Number(s.deal.terms?.kpi?.target ?? D.pay.kpiTarget).toLocaleString("en-US")} ${metric}`,
      receipt: s.deal.receipt || D.receipts.paid,
    };
    const parts = (s.deal.milestones || []).map((m) => `${m.key}: ${EV.money(m.cents, id === "lock" ? "AED" : "INR")}, released on ${m.trigger} (${m.status})`);
    const tt = (k2) => (EV.copy.has(`l.${id}.${k2}`) ? EV.t(`l.${id}.${k2}`, vars) : "");
    const base = {
      id, who: meta.who, job: meta.job,
      token: D.tokens[id],
      url: tt("url"),
      site: tt("url").replace(/^https:\/\//, "").split("/")[0] || EV.t("l.site"),
      title: tt("title"),
      desc: tt("desc"),
      opensWith: tt("opens"),
      time: tt("time"),
      expires: id === "lock" ? `${D.deal.postBy} (the post deadline)` : id === "paid" ? "30 days, then it goes back to the brand" : ["kit", "invite", "receipt", "goal"].includes(id) ? "Never: a page to keep" : "After it's used, or in 7 days",
      oneTime: !["kit", "invite", "receipt", "goal"].includes(id),
      route: `public/${id}`,
      status: s.links[id] || null,
    };
    const pub = { kit: { creator: `@${D.creator.handle}`, shows: "rate card, connected stats, past deals with receipts" }, invite: { from: `@${D.creator.handle}`, action: "Message @evra (nobody is DMed first)" }, receipt: { receipt: s.deal.receipt || D.receipts.paid, brand: D.brand.name, creator: `@${D.creator.handle}`, work: D.deal.work } }[id];
    base.payload = pub || (id === "lock"
      ? { deal: D.deal.id, brand: D.brand.name, creator: `@${D.creator.handle}`, deliverables: D.deal.deliverables, postBy: D.deal.postBy, amount: EV.money(amount, "AED"), fee: `${EV.money(fee, "AED")} (5%)`, total: EV.money(amount + fee, "AED"), plan: s.deal.terms?.plan || "approval", parts, reviewWindow: `${D.deal.reviewDays} days, then approved automatically`, killFee: `${D.deal.killFeePct}% if cancelled before the post`, refundRule: `Back to the brand if no post by ${D.deal.postBy}`, signIn: "Sign in with X, once per browser" }
      : id === "paid" ? { deal: D.deal.id, from: D.brand.name, to: `@${D.creator.handle}`, amount: EV.money(due, "INR"), parts, fee: "₹0 for the creator", signIn: "Sign in with X (must match @" + D.creator.handle + ")", bank: s.creator.bank ? `Saved: ${s.creator.bank}` : "Asked once, on the page", receipt: s.deal.receipt || "Issued after Receive" }
      : { for: `@${meta.who === "brand" ? D.brand.handle : D.creator.handle}`, job: base.title, signIn: base.opensWith, result: "Saved to the same EVRA account, and Evra confirms it in the chat" });
    return base;
  };

  // Evi: Evra's face. One character everywhere Evra appears (X picture, app chat, link pages, empty and loading states).
  EV.evi = (size = 28, label = "Evra") => `<svg class="evi" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${EV.esc(label)}"><path d="M32 2C35 20 44 29 62 32C44 35 35 44 32 62C29 44 20 35 2 32C20 29 29 20 32 2Z" fill="#7a2ee0"/><path d="M32 9C34 22 42 30 55 32C42 34 34 42 32 55C30 42 22 34 9 32C22 30 30 22 32 9Z" fill="#a259f7"/><circle cx="27" cy="30" r="2.7" fill="#fff"/><circle cx="37" cy="30" r="2.7" fill="#fff"/><path d="M27.5 36.5q4.5 3.6 9 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;

  // ---------- registries ----------
  const SCREENS = {};
  EV.screens = {
    register: (id, def) => (SCREENS[id] = { id, nav: true, ...def }),
    get: (id) => SCREENS[id],
    list: (group) => Object.values(SCREENS).filter((s) => !group || s.group === group),
  };
  const DOCS = {};
  EV.docs = {
    register: (id, doc) => (DOCS[id] = { id, plan: [], rules: [], ...doc }),
    get: (id) => DOCS[id],
    ids: () => Object.keys(DOCS),
  };

  // A plan chip: clicking it opens that plan item in the docs panel.
  EV.tag = (id) => {
    const p = EV.plans?.get(id);
    const title = p ? `${id}: ${p.title} (${p.source})` : id;
    return `<button type="button" class="ev-tag" data-plan="${EV.esc(id)}" title="${EV.esc(title)}">${EV.esc(id)}</button>`;
  };

  // ---------- lab hooks (the lab overrides these; outside the lab they just broadcast) ----------
  EV.inspect = (target) => EV.emit("inspect", target);
  EV.openLink = (id, opts = {}) => EV.emit("openLink", { id, ...opts });
  EV.go = (route) => EV.emit("route", route);

  document.addEventListener("click", (e) => {
    const tag = e.target.closest?.("[data-plan]");
    if (tag) {
      e.preventDefault();
      e.stopPropagation();
      EV.emit("plan", tag.dataset.plan);
    }
  });
})();
