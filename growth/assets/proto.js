/* EVRA growth prototype: the shared core every page loads after plan-data.js and ideas.js.
   Standalone, made-up data, browser storage only. It never talks to the EVRA app. */
(function () {
  "use strict";

  // ---------- storage ----------
  const NS = "evra-proto:";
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
        /* private mode: the prototype still works, it just forgets */
      }
    },
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  const on = (name, fn) => window.addEventListener(name, fn);

  // ---------- money: integer US cents, same display rates as the app ----------
  const RATES = { USD: 1, AED: 3.6725, INR: 84 };
  function money(cents, cur = "USD", exact = false) {
    const digits = exact ? 2 : 0;
    const n = new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format((cents / 100) * RATES[cur]);
    return cur === "INR" ? `₹${n}` : cur === "AED" ? `AED ${n}` : `$${n}`;
  }

  // ---------- the one deal the prototype walks through (same story as the /demo pages) ----------
  const DEAL = {
    brand: "Glow Co.", brandHandle: "glowco", brandCity: "Dubai", brandCategory: "skincare", brandContact: "Layla", brandEmail: "layla@glowco.example",
    creator: "Sara Khan", first: "Sara", handle: "sara_creates", city: "Mumbai", niche: "beauty and skincare",
    title: "Glow Co. SPF launch", work: "1 Reel + 3 Stories",
    deliverables: ["1 Instagram Reel, 30–45 seconds", "3 Stories with a link sticker"],
    firstOfferCents: 40000, // ₹33,600
    amountCents: 50000, // ₹42,000 · AED 1,836 · $500
    feeCents: 2500, // EVRA's 5%, paid by the brand, only on approved work
    minCents: 35714, // Sara's minimum for one Reel: ₹30,000
    rangeLowCents: 29762, rangeHighCents: 53571, sample: 41, // ₹25,000–₹45,000 from 41 past deals
    postBy: "Sat 7 Nov",
    ratings: { stars: 4.7, count: 3 },
    bankDefault: "HDFC ••4321",
    receipt: "EVR-2026-0001",
  };

  // ---------- the shared story state, so the DM page and the two link pages stay in step ----------
  const STAGES = ["none", "offered", "countered", "agreed", "locked", "posted", "approved", "paid"];
  const freshState = () => ({ stage: "none", consent: false, followups: null, stopped: false, setup: {}, bank: null, firstPayout: false });
  const state = () => ({ ...freshState(), ...store.get("state", {}) });
  function setState(patch) {
    const next = { ...state(), ...patch };
    store.set("state", next);
    emit("proto:state", next);
    return next;
  }
  const reached = (stage, s = state()) => STAGES.indexOf(s.stage) >= STAGES.indexOf(stage);
  function advance(stage) {
    if (!reached(stage)) setState({ stage });
    return state();
  }

  // ---------- events (G12): every meaningful step is a named event from the plan's Part 6 ----------
  let PAGE = "index";
  const events = () => store.get("events", []);
  function log(name, data = {}) {
    const list = events();
    list.push({ t: Date.now(), name, page: PAGE, data });
    store.set("events", list.slice(-500));
    emit("proto:event", { name, data });
    renderEvents();
  }
  function clearEvents() {
    store.set("events", []);
    renderEvents();
    emit("proto:event", {});
  }

  // ---------- founder decisions 8–11 as live switches ----------
  const DECISION_DEFAULTS = { D8: true, D9: true, D10: true, D11: false };
  const DECISION_LABELS = {
    D8: "8 · Split consent: follow-ups asked after setup",
    D9: "9 · Labeled example offer right after YES",
    D10: "10 · Unlock modules step by step (real app)",
    D11: "11 · The Founding Creator cap is real",
  };
  const decisions = () => ({ ...DECISION_DEFAULTS, ...store.get("decisions", {}) });
  const decision = (id) => !!decisions()[id];
  function setDecision(id, value) {
    store.set("decisions", { ...decisions(), [id]: !!value });
    emit("proto:decisions", decisions());
    document.querySelectorAll(`input[data-decision="${id}"]`).forEach((el) => (el.checked = !!value));
  }

  // ---------- idea tags and likes: how the founders pick what goes into the app ----------
  const ideaMap = () => Object.fromEntries((window.IDEAS || []).map((i) => [i.id, i]));
  const likes = () => new Set(store.get("likes", []));
  function toggleLike(id) {
    const s = likes();
    s.has(id) ? s.delete(id) : s.add(id);
    store.set("likes", [...s]);
    syncIdeaTags();
    emit("proto:likes", [...s]);
  }
  function ideaTag(id, opts = {}) {
    const idea = ideaMap()[id];
    const liked = likes().has(id);
    const title = idea ? `${id}: ${idea.title}. Click to ${liked ? "unpick" : "pick"} it.` : id;
    return `<button type="button" class="p-idea${opts.keep ? " p-idea--keep" : ""}" data-idea="${esc(id)}"${opts.strip ? " data-strip" : ""} aria-pressed="${liked}" title="${esc(title)}">${esc(id)} ${liked ? "★" : "☆"}</button>`;
  }
  function syncIdeaTags(root = document) {
    const s = likes();
    root.querySelectorAll(".p-idea[data-idea]").forEach((el) => {
      const liked = s.has(el.dataset.idea);
      el.setAttribute("aria-pressed", String(liked));
      el.textContent = `${el.dataset.idea} ${liked ? "★" : "☆"}`;
    });
    const n = s.size;
    document.querySelectorAll("[data-picks-count]").forEach((el) => (el.textContent = String(n)));
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".p-idea[data-idea]");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    toggleLike(el.dataset.idea);
  });

  // Jump to an idea from the index (page.html#idea-G4.1): scroll to its first tag outside the header strip.
  function focusHash() {
    const m = decodeURIComponent(location.hash).match(/^#idea-(.+)$/);
    if (!m) return;
    const tag = [...document.querySelectorAll(`.p-idea[data-idea]`)].find((el) => el.dataset.idea === m[1] && !el.hasAttribute("data-strip"));
    const target = tag?.closest("[data-idea-anchor], .p-card, section, li, tr") ?? tag;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.remove("p-flash");
    void target.offsetWidth;
    target.classList.add("p-flash");
  }
  on("hashchange", focusHash);

  // ---------- small render helpers ----------
  function steps(labels, current) {
    return `<ol class="p-steps">${labels.map((l, i) => `<li data-state="${i < current ? "done" : i === current ? "now" : "todo"}"${i === current ? ' aria-current="step"' : ""}>${esc(l)}</li>`).join("")}</ol>`;
  }

  // ---------- the shell: top bar, page head, events drawer ----------
  const PAGES = [
    ["index", "Overview", "index.html"],
    ["dm", "X DMs", "dm.html"],
    ["lock", "Lock link", "lock.html"],
    ["paid", "Get-paid link", "paid.html"],
    ["home", "Home", "home.html"],
    ["site", "Waitlist", "site.html"],
    ["pricing", "Pricing", "pricing.html"],
    ["referral", "Referral", "referral.html"],
    ["pitch", "Pitch", "pitch.html"],
    ["research", "Research", "research.html"],
    ["principles", "106 principles", "principles.html"],
    ["cases", "52 case studies", "cases.html"],
    ["guardrails", "Guardrails", "guardrails.html"],
  ];

  function mount({ page, title, lead = "", tasks = [] }) {
    PAGE = page;
    document.title = page === "index" ? title : `${title} · EVRA growth prototype`;
    const ui = store.get("ui", { hideTags: false });
    document.body.classList.toggle("p-hide-tags", !!ui.hideTags);
    const planTasks = window.PLAN?.tasks ?? {};
    const pageIdeas = (window.IDEAS || []).filter((i) => tasks.includes(i.task));
    document.body.innerHTML = `
      <a class="p-sr" href="#main">Skip to content</a>
      <header class="p-top">
        <div class="p-top__row">
          <a class="p-brand" href="index.html">EVRA<small>growth prototype · demo data</small></a>
          <nav class="p-nav" aria-label="Prototype screens">
            ${PAGES.map(([id, label, href]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
          </nav>
          <div class="p-top__tools">
            <a class="p-btn p-btn--ghost p-btn--small" href="index.html#picks" title="Ideas you picked">★ <span data-picks-count>0</span> picks</a>
            <details class="p-decisions" style="position:relative">
              <summary class="p-btn p-btn--ghost p-btn--small" style="list-style:none">Decisions</summary>
              <div class="p-card" style="position:absolute;right:0;top:44px;width:min(320px,90vw);z-index:70;display:grid;gap:10px">
                <strong>Founder decisions 8–11</strong>
                ${Object.keys(DECISION_LABELS).map((id) => `<label class="p-switch"><input type="checkbox" data-decision="${id}" ${decision(id) ? "checked" : ""}> ${DECISION_LABELS[id]}</label>`).join("")}
                <hr class="p-divider">
                <label class="p-switch"><input type="checkbox" data-ui="hideTags" ${ui.hideTags ? "checked" : ""}> Hide idea tags (for screenshots)</label>
                <button type="button" class="p-btn p-btn--ghost p-btn--small" data-reset>Reset the demo story</button>
              </div>
            </details>
          </div>
        </div>
      </header>
      <main class="p-page" id="main">
        <div class="p-head">
          <h1>${esc(title)}</h1>
          ${lead ? `<p class="p-lead">${lead}</p>` : ""}
          ${tasks.length ? `<p class="p-small p-muted">From the plan: ${tasks.map((t) => `<strong>${t}</strong> ${esc(planTasks[t]?.title ?? "")}`).join(" · ")}</p>` : ""}
          ${pageIdeas.length ? `<div class="p-ideas-strip" aria-label="Ideas on this screen">${pageIdeas.map((i) => ideaTag(i.id, { keep: true, strip: true })).join("")}</div>` : ""}
        </div>
        <div id="p-content"></div>
      </main>
      <button type="button" class="p-btn p-btn--small p-events-btn" data-events-toggle aria-expanded="false">Events <span data-events-count>0</span></button>
      <section class="p-card p-events" data-events aria-label="Event log">
        <div class="p-spread"><strong>Event log (G12)</strong><button type="button" class="p-btn p-btn--ghost p-btn--small" data-events-clear>Clear</button></div>
        <p class="p-tiny p-muted" style="margin:6px 0 8px">Each step fires a named event from the plan's Part 6, so the funnel can be measured before copy changes.</p>
        <ol data-events-list></ol>
      </section>`;

    document.querySelectorAll("input[data-decision]").forEach((el) => el.addEventListener("change", () => setDecision(el.dataset.decision, el.checked)));
    document.querySelector("input[data-ui=hideTags]").addEventListener("change", (e) => {
      store.set("ui", { ...store.get("ui", {}), hideTags: e.target.checked });
      document.body.classList.toggle("p-hide-tags", e.target.checked);
    });
    document.querySelector("[data-reset]").addEventListener("click", () => {
      if (!confirm("Reset the demo story and the event log? Your ★ picks and decisions stay.")) return;
      store.set("state", freshState());
      store.set("events", []);
      store.set("dm", null);
      emit("proto:reset");
      location.reload();
    });
    const toggle = document.querySelector("[data-events-toggle]");
    toggle.addEventListener("click", () => {
      const panel = document.querySelector("[data-events]");
      const open = panel.dataset.open !== "true";
      panel.dataset.open = String(open);
      toggle.setAttribute("aria-expanded", String(open));
    });
    document.querySelector("[data-events-clear]").addEventListener("click", clearEvents);
    syncIdeaTags();
    renderEvents();
    setTimeout(focusHash, 120);
    return document.getElementById("p-content");
  }

  function renderEvents() {
    const list = document.querySelector("[data-events-list]");
    const count = document.querySelector("[data-events-count]");
    if (!list || !count) return;
    const all = events();
    count.textContent = String(all.length);
    const time = (t) => new Date(t).toLocaleTimeString("en-GB");
    list.innerHTML = all.slice(-30).reverse().map((e) => `<li><strong>${esc(e.name)}</strong> <span class="p-muted">${esc(e.page)} · ${time(e.t)}</span>${Object.keys(e.data || {}).length ? `<br><span class="p-muted">${esc(JSON.stringify(e.data))}</span>` : ""}</li>`).join("") || '<li class="p-muted">No events yet. Click through a screen.</li>';
  }

  // Keep tabs in step: another tab locking the payment, picking an idea or flipping a decision.
  on("storage", (e) => {
    if (!e.key?.startsWith(NS)) return;
    const key = e.key.slice(NS.length);
    if (key === "state") emit("proto:state", state());
    if (key === "decisions") emit("proto:decisions", decisions());
    if (key === "likes") syncIdeaTags();
    if (key === "events") renderEvents();
  });

  window.P = { store, esc, initials, on, emit, money, RATES, DEAL, STAGES, state, setState, reached, advance, log, events, clearEvents, decisions, decision, setDecision, DECISION_LABELS, ideaTag, likes, toggleLike, syncIdeaTags, steps, mount, focusHash, PAGES };
})();
