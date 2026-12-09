// The docs hub (index.html). It reads the same engine and registries the labs use, so it can't drift from
// what the labs show: the story is replayed live with the current decisions, and coverage comes from what renders.
(function () {
  "use strict";
  const esc = EV.esc;
  const S = EV.scenarios;
  const MAIN = S.MAIN;
  const store = EV.store;

  // The hub only reads. A screen that dispatches while being rendered for coverage must not touch the
  // labs' saved story (same localStorage), so dispatch is a no-op here and state changes are silent.
  EV.dispatch = () => EV.state();
  const show = (st) => EV.replaceState(st, { silent: true });

  const open = (hash, label) => `<span class="hub-open">${label ? `${esc(label)}: ` : ""}<a href="mobile.html#${hash}">mobile lab</a> · <a href="web.html#${hash}">web lab</a></span>`;
  const WHO = { creator: "Sara", brand: "Glow Co.", lock: "Lock page", paid: "Get-paid page", clock: "Clock", worker: "EVRA's worker", ops: "EVRA ops" };
  const CHAT = { creator: "Sara ↔ @evra", brand: "Glow Co. ↔ @evra" };

  // ---------- the screenplay: replay steps and keep the messages each step produced ----------
  function screenplay(steps) {
    const set = EV.settings();
    let s = EV.engine.init(set);
    return steps.map((step) => {
      const n = { creator: s.threads.creator.length, brand: s.threads.brand.length };
      s = EV.engine.apply(s, step.ev, set);
      return { step, state: s, creator: s.threads.creator.slice(n.creator), brand: s.threads.brand.slice(n.brand) };
    });
  }
  const linkCard = (L) => `<div class="sp-card"><strong>${esc(L.title)}</strong><span>${esc(L.desc)}</span><span class="a-tiny a-muted">${esc(L.site)} · one-time link</span></div>`;
  function msgHtml(m, chat) {
    const ids = (m.tpl || "").split(" + ").filter(Boolean);
    const from = m.from === "bot" ? "@evra" : WHO[chat];
    return `<div class="sp-msg sp-msg--${esc(m.from)}">${m.from === "system" ? "" : `<span class="sp-from">${esc(from)} · ${esc(EV.when(m.day, m.time))}</span>`}<div class="sp-text">${esc(m.text)}</div>${m.link ? linkCard(EV.link(m.link)) : ""}${ids.length ? `<span class="sp-ids">${ids.map((id) => `<code>${esc(id)}</code>`).join("")}</span>` : ""}</div>`;
  }
  function docBlock(id) {
    const d = EV.docs.get(`step.${id}`);
    if (!d) return "";
    return `<div class="sp-doc docs"><h3>${esc(d.title)}</h3>${d.body}${d.plan?.length ? `<p>${d.plan.map(EV.tag).join(" ")}</p>` : ""}${d.rules?.length ? `<ul class="rules">${d.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}${d.under ? `<details><summary>Under the hood (never shown to users)</summary>${d.under}</details>` : ""}</div>`;
  }
  function rowsHtml(rows, from, hashFor) {
    let lastDoc = from > 0 ? rows[from - 1].step.docs : null;
    return rows.slice(from).map((r, j) => {
      const i = from + j;
      show(r.state); // link cards read the state they were sent in
      const doc = r.step.docs !== lastDoc ? docBlock(r.step.docs) : "";
      lastDoc = r.step.docs;
      const chats = ["creator", "brand"].filter((w) => r[w].length);
      const quiet = r.step.ev.t === "web" ? "Happens on a page. No DM." : r.step.ev.t === "time" ? "Nothing is sent." : r.step.ev.t === "metric" ? "A reading is stored. No DM." : "No reply.";
      return `${doc}<div class="sp-step"><span class="sp-n">${i + 1}</span><div>
        <div class="sp-head"><span><span class="sp-who">${esc(WHO[r.step.who] || r.step.who)}</span>${esc(r.step.label)}</span>${hashFor ? open(hashFor(i + 1), "Open here") : ""}</div>
        ${chats.length ? `<div class="sp-chats ${chats.length === 2 ? "sp-chats--2" : ""}">${chats.map((w) => `<div class="sp-chat"><p class="lab-caption">${CHAT[w]}</p>${r[w].map((m) => msgHtml(m, w)).join("")}</div>`).join("")}</div>` : `<p class="a-small a-muted" style="margin:4px 0 0">${quiet}</p>`}
      </div></div>`;
    }).join("");
  }

  // ---------- flows: every screen of a journey as a numbered phone thumbnail (Appllama's app pages) ----------
  const REPLAYED = {};
  const stateFor = (p) => REPLAYED[p] || (REPLAYED[p] = S.replay((S.preset(p) || S.PRESETS[0]).steps));
  // The state each one-job link page is shown at: the first point in the story where it makes sense.
  const LINK_AT = { setup: "midsetup", brief: "onboarded", notify: "onboarded", instagram: "ig_claimed", match: "offer_waiting", offer: "offer_waiting", review: "awaiting_approval", goal: "kpi_watching", bounty: "bounty_sent", lock: "awaiting_lock", paid: "awaiting_payout", receipt: "paid", kit: "paid", invite: "paid" };
  const MINI = ["setup", "brief", "notify", "instagram", "match", "offer", "review", "goal", "bounty", "lock", "paid", "receipt"];
  // steps: true renders the screen at ctx.kitStep = 0, 1, … (a kit wizard with its sample answers) until it stops changing.
  const FLOWS = [
    { id: "setup-app", title: "Creator setup in the app", sub: "Sara joins in the EVRA app and never goes to X: one question per screen, payoff between questions, Evra introduced, her plan built, then where Evra should reach her.",
      items: [{ route: "creator/setup", preset: "fresh", steps: true }] },
    { id: "setup-x", title: "Creator setup in X", sub: "The same setup where Sara already is: the DM conversation as it grows, then the tap page Evra sends (pick.).",
      items: [{ x: "creator", preset: "fresh", name: "Before the first DM" }, { x: "creator", preset: "midsetup", name: "Said yes, typed question 1" }, { x: "creator", preset: "onboarded", name: "Set up on the tap page" }, { x: "creator", preset: "ig_connected", name: "Instagram proven" }, { route: "public/setup", preset: "midsetup", steps: true }] },
    { id: "brief", title: "Brand brief", sub: "Glow Co. briefs in the app, or on the brief page from X: what to make, the budget on a ruler, and how to pay.",
      items: [{ route: "brand/briefs", preset: "onboarded", steps: true }, { route: "public/brief", preset: "onboarded", steps: true }] },
    { id: "money", title: "Money", sub: "Lock the payment, get paid, the receipt: honest money screens with the full total and when money comes back.",
      items: [{ route: "public/lock", preset: "awaiting_lock", steps: true }, { route: "public/paid", preset: "awaiting_payout", steps: true }, { route: "public/receipt", preset: "paid" }] },
    { id: "links", title: "Mini links", sub: "All twelve one-job link pages, each at the first state where it's sent.",
      items: MINI.map((id) => ({ route: `public/${id}`, preset: LINK_AT[id] })) },
    { id: "inside", title: "Inside the app", sub: "The tabs people come back to, and EVRA's admin-only ops dashboard.",
      items: [["creator/home", "offer_waiting", "Creator home"], ["creator/money", "paid", "Creator money"], ["creator/evra", "memory_saved", "Evra (creator)"], ["creator/agent", "memory_saved", "What Evra knows"], ["brand/home", "awaiting_approval", "Brand home"], ["brand/evra", "brand_app", "Evra (brand)"], ["ops/overview", "kpi_review", "Ops overview"], ["ops/conversations", "awaiting_approval", "Ops conversations"]].map(([route, preset, name]) => ({ route, preset, name })) },
  ];
  const plain = (h) => String(h).replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[k]).replace(/\s+/g, " ").trim();
  // One screen's thumbnail html, or why there isn't one. Ids are stripped so a thumbnail can't clash with the hub's.
  function paint(it) {
    const st = stateFor(it.preset);
    show(st);
    try {
      if (it.x) return EV.x?.html ? { html: `<div class="x-app x-app--phone">${EV.x.html(st, { who: it.x })}</div>` } : { missing: true };
      const def = EV.screens.get(it.route);
      if (!def) return { missing: true };
      const pub = def.group === "public";
      const ctx = { state: st, settings: EV.settings(), frame: "phone", role: pub ? EV.LINKS?.[it.route.slice(7)]?.who || "creator" : def.group, route: it.route, go() {}, dispatch: EV.dispatch, t: EV.t, money: EV.money, esc, tag: EV.tag, inspect() {}, openLink() {}, toast() {}, kitStep: it.step };
      const body = def.render(ctx) || "";
      const html = pub ? `<div class="ev-frame" data-link="${esc(it.route.slice(7))}">${body}</div>` : `<div class="ev-frame" data-role="${esc(def.group)}"><div class="a-shell"><main class="a-page" data-screen="${esc(it.route)}">${body}</main></div></div>`;
      return { html: html.replace(/\s(id|for)="[^"]*"/g, ""), title: def.title, head: plain(body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] || "") };
    } catch (err) {
      return { err: err.message };
    }
  }
  // A wizard becomes one item per step; the done screen repeats past the last step, so stop there.
  function expand(it) {
    if (!it.steps || !EV.screens.get(it.route)) return [{ it, r: paint(it) }];
    const out = [];
    for (let i = 0, prev = null; i < 14; i++) {
      const r = paint({ ...it, step: i });
      if (r.html === prev) break;
      prev = r.html;
      out.push({ it: { ...it, step: i }, r });
      if (!r.html) break;
    }
    if (out.length === 1) delete out[0].it.step; // not a wizard after all
    return out;
  }
  function tile({ it, r }, n) {
    const num = String(n).padStart(2, "0");
    const name = it.name || r.head || r.title || it.route;
    const where = it.x ? `X · Sara ↔ @evra` : it.route;
    const href = it.x ? `mobile.html#state=${it.preset}` : it.route.startsWith("public/") ? `mobile.html#state=${it.preset}&route=${it.route}` : `app.html#state=${it.preset}&route=${it.route}`;
    const target = `${it.x ? `x/${it.x} chat` : it.route}${it.step != null ? ` · step ${it.step + 1} (kitStep ${it.step})` : ""}`;
    const thumb = r.missing ? `<div class="fl-empty">${EV.evi(36)}<strong>Not built yet</strong><code>${esc(it.route)}</code></div>`
      : r.err ? `<div class="fl-empty" data-fl-err="${esc(`${it.route}: ${r.err}`)}"><strong>This screen failed</strong><code>${esc(r.err)}</code></div>`
      : `<div class="fl-scale" aria-hidden="true" inert>${r.html}</div>`;
    return `<figure class="fl-tile${r.missing ? " fl-tile--missing" : r.err ? " fl-tile--bad" : ""}">
      ${r.html ? `<a class="fl-box" href="${esc(href)}" aria-label="${esc(`Open ${num} · ${name} live`)}">${thumb}</a>` : `<div class="fl-box">${thumb}</div>`}
      <figcaption><strong>${esc(`${num} · ${name}`)}</strong><span class="a-tiny a-muted"><code>${esc(where)}</code> · <code>${esc(it.preset)}</code></span></figcaption>
      <details class="fl-note"><summary>Note on this screen</summary><textarea class="a-input" rows="3" data-fl-text aria-label="${esc(`Note on ${num} · ${name}`)}" placeholder="What should it say or do instead?"></textarea><button type="button" class="a-btn a-btn--sm" data-fl-save data-target="${esc(target)}" data-preset="${esc(it.preset)}" data-current="${esc(`${num} · ${name}`)}">Save note</button> <span class="a-tiny" data-fl-out aria-live="polite"></span></details></figure>`;
  }
  const flowBody = (f) => f.items.flatMap(expand).map((x, i) => tile(x, i + 1)).join("");
  // In a browser each flow paints when it scrolls near; without IntersectionObserver (tests) it paints at once.
  const LAZY = typeof IntersectionObserver === "function";
  function flows() {
    return `<h2>Flows</h2><p>Every journey screen by screen, like Appllama's app pages: each screen numbered and named, rendered live from the same engine at the state shown under it. Click a screen to open it live (setup steps open where the wizard was left). Leave a note under any screen: it joins Your notes and Copy for Claude. A grey tile is a screen that isn't built yet.</p>
      ${FLOWS.map((f) => `<div class="fl-flow" id="flow-${f.id}"><h3>${esc(f.title)}</h3><p class="a-small a-muted">${esc(f.sub)}</p><div class="fl-grid" data-flow="${f.id}">${LAZY ? `<button type="button" class="a-btn a-btn--ghost a-btn--sm" data-fl-show="${f.id}">Show screens</button>` : flowBody(f)}</div></div>`).join("")}`;
  }
  function fillFlow(el) {
    if (!el || el.dataset.done) return;
    el.dataset.done = "1";
    el.innerHTML = flowBody(FLOWS.find((f) => f.id === el.dataset.flow));
    // chats read from the bottom, like the real thing
    el.querySelectorAll(".x-scroll").forEach((x) => (x.scrollTop = x.scrollHeight));
    el.querySelectorAll(".fl-scale .ev-frame").forEach((f) => f.querySelector(".k-chat") && (f.scrollTop = f.scrollHeight));
  }
  function lazyFlows() {
    if (!LAZY) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (io.unobserve(e.target), fillFlow(e.target))), { rootMargin: "600px 0px" });
    document.querySelectorAll("[data-flow]").forEach((el) => io.observe(el));
  }

  // ---------- sections ----------
  function overview() {
    const screens = EV.screens.list();
    return `<p class="hub-eyebrow">Docs · ${esc(EV.DATA.today)}</p>
      <h1>EVRA master prototype</h1>
      <p class="hub-lead">The whole product in one clickable story: Evra (EVRA's AI) in X's DMs and in the EVRA app, the short one-job links it sends, and the app for creators, brands and EVRA's own ops. One engine runs it with made-up data, entirely in this browser.</p>
      <p>Sara Khan (<code>@${esc(EV.DATA.creator.handle)}</code>, a beauty creator in Mumbai) and Glow Co. (a skincare brand in Dubai) meet through Evra. Glow Co. sends a brief, Evra brings the match and why it fits, Sara counters at her rate, Glow Co. locks the money, Sara posts, Glow Co. approves, and Sara gets paid ₹42,000. Every screen reads the same story, so changing the state changes everything at once.</p>
      <h3>The direction (31 Oct 2026)</h3>
      <ul>
        <li><strong>Stay where the person is.</strong> X users set up, deal and get updates in X; app users do everything in the app. Nothing sends anyone to the other side and back.</li>
        <li><strong>One Evra, two contexts.</strong> There is one Evra, never “your agent”. Each person has <em>Chats</em> (every message, on every channel, tagged “Sent on X” or “Sent on App”) and <em>Always remember</em> (the must-follow facts, each with its source; Evra asks before saving).</li>
        <li><strong>Short one-job links</strong> on EVRA's own subdomains: <code>pick.</code> (tap pages: setup, brief, notify), <code>connections.</code> (Instagram, the match), <code>deals.</code> (offer, review, goal, bounty) and <code>payments.</code> (lock, get paid, receipt). Each is made for one person and one job; Evra confirms in the chat when it's done.</li>
        <li><strong>UI references:</strong> Appllama for tap-instead-of-type setup, payoff between questions and honest money screens; Boardy for Evra's voice (lead with the match, ask then report, exact times, honest limits).</li>
        <li><strong>The website is parked</strong> (see <a href="#parked">Parked: website</a>), and <strong>ops is admin-only</strong>: a dashboard for EVRA's owners and developers, who never chat with Evra.</li>
      </ul>
      <div class="hub-cta"><a class="a-btn a-btn--violet" href="mobile.html#run=e2e">▶ Run the whole story on phones</a><a class="a-btn" href="web.html#run=e2e">▶ Run it on the web</a><a class="a-btn a-btn--ghost" href="#flows">See every flow, screen by screen</a><a class="a-btn a-btn--ghost" href="mobile.html">Mobile lab</a><a class="a-btn a-btn--ghost" href="app.html">EVRA app</a></div>
      <ul class="hub-facts"><li><strong>${S.PRESETS.length}</strong> states to start from</li><li><strong>${S.STORIES.length}</strong> ways to pay, each a full story</li><li><strong>${screens.length}</strong> screens</li><li><strong>${EV.copy.ids().length}</strong> lines of copy, each with an ID</li><li><strong>${EV.plans.all().length}</strong> plan items tracked</li></ul>`;
  }
  function how() {
    return `<h2>How to use it</h2>
      <p>The <strong>mobile lab</strong> shows three phones: X signed in as Sara, X signed in as Glow Co., and the EVRA app (switch it between creator, brand and ops). Links open in the phone's in-app browser. The <strong>web lab</strong> shows X on the web with an account switch, and EVRA in a browser window, where links open as tabs. The <strong>EVRA app</strong> view shows only EVRA's own product: the phone app and the website with its dashboards, side by side, following the same story.</p>
      <ol class="hub-how">
        <li><strong>Pick a state</strong>The toolbar's state menu sets the story to any point: never talked to @evra, set up, offer waiting, waiting for the brand, locked, approved, paid, and the side paths.</li>
        <li><strong>Play it</strong>Pick a way to pay next to Run end to end (on approval, half upfront, or half at 20,000 views), then play everything from a fresh start. ◀ and ▶| step one event at a time, and the Timeline tab jumps to any step.</li>
        <li><strong>Talk to the bot yourself</strong>Type in either X phone, as Sara or as Glow Co., or tap a suggested reply. The engine answers by the same rules, and the story switches to Manual.</li>
        <li><strong>Inspect anything</strong>Turn on Inspect and click a message, a link card or a screen. You get its copy ID, the template, why it's written that way, its plan items, and for links the URL and what the page receives.</li>
        <li><strong>Say what it should be</strong>Under every inspected item: “What should it say or do instead?” Notes stay in this browser, listed under Your notes below.</li>
        <li><strong>Copy for Claude</strong>One button copies every note with its copy ID, link or screen, so each change lands exactly where you meant.</li>
      </ol>
      <p class="a-small a-muted">Decisions 8–11 change the rules live; see Decisions below. Plan chips like ${EV.tag("G4.1")} open the plan item they come from.</p>`;
  }
  function states() {
    const groups = [...new Set(S.PRESETS.map((p) => p.group))];
    return `<h2>States</h2><p>Each state is built by replaying the story's real events from a fresh start, so it's exactly what the live flow would produce. Open one straight from here. The groups follow the story: the main story, <strong>Setting up</strong> (on X, only in the app, Instagram proof, a brand briefing in the app), the two other ways to pay, the MVP's rules, and <strong>Evra's voice</strong> (bounties sent where the person last talked, noticing a change and asking, saving to Always remember).</p>
      <div class="a-scroll-x"><table class="a-table"><thead><tr><th scope="col">State</th><th scope="col">What's true</th><th scope="col">Open</th></tr></thead><tbody>${groups.map((g) => `<tr><th scope="rowgroup" colspan="3" style="background:var(--mist)">${esc(g)}</th></tr>${S.PRESETS.filter((p) => p.group === g).map((p) => `<tr><td><strong>${esc(p.label)}</strong><br><code class="a-tiny">${esc(p.id)}</code></td><td>${esc(p.note)}</td><td style="white-space:nowrap"><a href="mobile.html#state=${p.id}">mobile</a> · <a href="web.html#state=${p.id}">web</a> · <a href="app.html#state=${p.id}">app</a></td></tr>`).join("")}`).join("")}</tbody></table></div>`;
  }
  // The other two ways to pay, each shown from where it leaves the main story.
  function pay() {
    const shared = (steps) => {
      let k = 0;
      while (k < steps.length && steps[k] === MAIN[k]) k++;
      return k;
    };
    return `<h2>Ways to pay</h2>
      <p>Everything is paid on approval: the brand locks the whole amount before the creator posts, and nothing moves without a yes. The brand picks how on the brief page (<code>pick.</code>) or in plain words in the chat; the plan shows as one segmented bar, with the full total including EVRA's 5%, in the brief echo and in the creator's offer.</p>
      <ul>
        <li><strong>All on approval</strong> (the main story): everything is released when the brand approves the post.</li>
        <li><strong>Half upfront, half after the approved post</strong>: locking releases the first half to Sara at once, and the rest comes when the brand approves.</li>
        <li><strong>Part at a goal</strong> (views, likes or impressions, e.g. half at 20,000 views in 14 days): the rest comes on approval. EVRA's worker checks the post every 6 hours through Sara's connected account. When a reading passes the goal, EVRA's oracle signs it and that part is released. A missed goal sends that part back to the brand, and a jump that looks bought is held for a person (ops → Worker).</li>
        <li><strong>Mixes</strong>: an upfront part, an approval part and a goal part can be combined in one plan; each part has its own get-paid card and receipt.</li>
        <li><strong>The MVP's rules</strong> apply to every plan: no reply to a post in 5 days approves it automatically, cancelling before the post leaves the creator a 25% kill fee, and a dispute freezes the money until a person splits it.</li>
      </ul>
      <p class="a-small a-muted">Under the hood: upfront works with today's escrow. The oracle release and the per-part deadline are proposed contract changes, explained in ${open("route=ops/under", "ops → Under the hood")}.</p>
      ${S.STORIES.filter((x) => x.id !== "approval").map((x) => {
        const k = shared(x.steps);
        return `<div class="sp-branch" id="pay-${esc(x.id)}"><h3>${esc(x.label)}</h3><p>${open(`story=${x.id}&run=e2e`, "Play it end to end")}</p><p class="a-small a-muted">Same as the main story up to step ${k} (${esc(MAIN[k - 1].label)}), then:</p>${rowsHtml(screenplay(x.steps), k, (n) => `story=${x.id}&step=${n}`)}</div>`;
      }).join("")}`;
  }
  function story() {
    return `<h2>The whole story, word for word</h2>
      <p>Every step of the main story and every message it produces in both chats, written out by the engine with the current decisions. The grey code under a message is its copy ID: quote it to change that line. The violet notes explain each part of the flow and the rules it follows.</p>
      ${rowsHtml(screenplay(MAIN), 0, (n) => `step=${n}`)}`;
  }
  function branches() {
    const list = S.PRESETS.filter((p) => p.steps.length && !S.storyOf(p.steps));
    return `<h2>Other paths</h2><p>Where a story can go instead: saying no, going quiet, stopping, missing a deadline, changes, a missed likes goal, silence, cancelling, disputes and the second deal. Each one shares a story up to a point, then shows only what's different.</p>
      ${list.map((p) => {
        // The story this path leaves from: the one it shares the most steps with.
        const [base, k] = S.STORIES.map((x) => {
          let n = 0;
          while (n < p.steps.length && p.steps[n] === x.steps[n]) n++;
          return [x, n];
        }).reduce((a, b) => (b[1] > a[1] ? b : a));
        return `<div class="sp-branch" id="path-${esc(p.id)}"><h3>${esc(p.label)}</h3><p>${esc(p.note)} ${open(`state=${p.id}`, "Open")}</p><p class="a-small a-muted">Same as the "${esc(base.label)}" story up to step ${k}${k ? ` (${esc(base.steps[k - 1].label)})` : ""}, then:</p>${rowsHtml(screenplay(p.steps), k, null)}</div>`;
      }).join("")}`;
  }
  function links() {
    const ids = Object.keys(EV.LINKS || { lock: 1, paid: 1 });
    return `<h2>The one-job links</h2><p>Evra's messages carry short links on EVRA's own subdomains. Each one is made for one person and one job, opens signed in, and Evra confirms in the chat once it's done; money pages also ask for X sign-in once per browser. Here is what each preview says and what the page receives. See them all as screens under <a href="#flow-links">Flows → Mini links</a>.</p>
      <div class="a-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))">${ids.map((id) => {
        const at = LINK_AT[id] || "paid";
        show(stateFor(at));
        const L = EV.link(id);
        if (!L) return "";
        return `<div class="a-card a-card--flat"><h3 style="margin:0"><code>${esc(id)}</code> · ${esc(L.job || "")} · for ${esc(WHO[L.who || EV.LINKS?.[id]?.who] || L.who || "")}</h3>${linkCard(L)}
          <dl class="kv"><dt>URL</dt><dd><code>${esc(L.url)}</code></dd><dt>Opens with</dt><dd>${esc(L.opensWith)}</dd><dt>One-time</dt><dd>${L.oneTime === false ? "No" : "Yes. The token is random and only its hash is stored."}</dd><dt>Expires</dt><dd>${esc(L.expires)}</dd><dt>Copy IDs</dt><dd><code>l.${esc(id)}.title</code> <code>l.${esc(id)}.desc</code> <code>l.${esc(id)}.url</code> <code>l.${esc(id)}.opens</code></dd></dl>
          <details><summary class="lab-caption">What the page receives</summary><div class="json">${esc(JSON.stringify(L.payload, null, 2))}</div></details>
          <p style="margin:0">${open(`state=${at}&route=public/${id}`, "Open the page")}</p></div>`;
      }).join("")}</div>`;
  }
  // The website (site/*) is parked: its screens stay registered and are listed only under "Parked: website".
  const GROUPS = [["creator", "EVRA app · creator"], ["brand", "EVRA app · brand"], ["ops", "EVRA app · ops (admin only)"], ["public", "One-job link pages · opened from Evra's messages"]];
  function screens(groups = GROUPS) {
    const all = EV.screens.list();
    return `${groups === GROUPS ? `<h2>Every screen</h2><p>Open a screen to read what it's for, what's on it and why, with the plan items it covers. Every screen reacts to the story state.</p>` : ""}
      ${all.length ? groups.map(([g, label]) => {
        const list = all.filter((s) => s.group === g);
        if (!list.length) return "";
        return `<h3>${esc(label)} <span class="a-badge">${list.length}</span></h3><div class="hub-screens">${list.map((s) => {
          const d = s.docs ? EV.docs.get(s.docs) : null;
          return `<details class="hub-screen"><summary><span aria-hidden="true">${s.icon || "•"}</span><strong>${esc(s.title)}</strong><code class="a-tiny">${esc(s.id)}</code></summary>
            ${d ? `<div class="docs">${d.body || ""}${d.plan?.length ? `<p>${d.plan.map(EV.tag).join(" ")}</p>` : ""}${d.rules?.length ? `<ul class="rules">${d.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}</div>` : `<p class="a-small a-muted">No docs for this screen yet.</p>`}
            <p style="margin:6px 0 0">${open(`route=${s.id}`, "Open")}</p></details>`;
        }).join("")}</div>`;
      }).join("") : `<div class="a-note a-note--warn">No screens are registered yet.</div>`}`;
  }

  // ---------- coverage: which plan items actually show up, and where ----------
  const COVER_STATES = ["fresh", "onboarded", "offer_waiting", "awaiting_lock", "awaiting_approval", "changes", "awaiting_payout", "paid", "stopped", "refunded", "second_deal"];
  let COVER = null;
  function computeCoverage() {
    const onScreen = {};
    const inChat = {};
    const inDocs = {};
    const add = (map, id, where) => (map[id] = map[id] || new Set()).add(where);
    // ops/coverage lists every plan item by design, so it would count everything as covered.
    const defs = EV.screens.list().filter((d) => d.id !== "ops/coverage");
    for (const pid of COVER_STATES) {
      const st = S.replay(S.preset(pid).steps);
      show(st);
      for (const def of defs) {
        const ctx = { state: st, settings: EV.settings(), frame: "web", role: def.group, route: def.id, go() {}, dispatch: EV.dispatch, t: EV.t, money: EV.money, esc, tag: EV.tag, inspect() {}, openLink() {}, toast() {} };
        let html = "";
        try {
          html = def.render(ctx) || "";
        } catch {
          /* a screen that fails here shows its error in the lab; it just counts nothing */
        }
        for (const m of html.matchAll(/data-plan="([^"]+)"/g)) add(onScreen, m[1], def.id);
      }
    }
    // The link pages change at every step of the main story, so render them at each step too.
    for (let n = 14; n <= MAIN.length; n++) {
      const st = S.replay(MAIN.slice(0, n));
      show(st);
      for (const def of defs.filter((d) => d.group === "public")) {
        try {
          for (const m of (def.render({ state: st, settings: EV.settings(), frame: "web", role: def.group, route: def.id, go() {}, dispatch: EV.dispatch, t: EV.t, money: EV.money, esc, tag: EV.tag, inspect() {}, openLink() {}, toast() {} }) || "").matchAll(/data-plan="([^"]+)"/g)) add(onScreen, m[1], def.id);
        } catch {
          /* counted as nothing, like above */
        }
      }
    }
    for (const id of EV.copy.ids()) for (const p of EV.copy.meta(id).plan || []) add(inChat, p, id);
    for (const id of EV.docs.ids()) for (const p of EV.docs.get(id).plan || []) add(inDocs, p, id);
    COVER = { onScreen, inChat, inDocs };
    return COVER;
  }
  function coverage() {
    const { onScreen, inChat, inDocs } = computeCoverage();
    const items = EV.plans.all();
    const srcOf = (i) => i.source.split(" · ")[0]; // "· was B3" notes a renamed Page Flows item, same plan
    const sources = [...new Set(items.map(srcOf))];
    // A growth task (G4) is live when its ideas (G4.1 …) are.
    const live = (i) => onScreen[i.id] || inChat[i.id] || (/^G\d+$/.test(i.id) && items.some((k) => k.id.startsWith(`${i.id}.`) && (onScreen[k.id] || inChat[k.id])));
    const rows = sources.map((src) => {
      const list = items.filter((i) => srcOf(i) === src);
      return { src, list, live: list.filter(live), docsOnly: list.filter((i) => !live(i) && inDocs[i.id]), missing: list.filter((i) => !live(i) && !inDocs[i.id]) };
    });
    const gaps = rows.flatMap((r) => [...r.docsOnly.map((i) => [i, "docs only"]), ...r.missing.map((i) => [i, "missing"])]);
    const where = (i) => [...(onScreen[i.id] || [])].map((sid) => `<a href="web.html#route=${esc(sid)}"><code>${esc(sid)}</code></a>`).concat([...(inChat[i.id] || [])].map((cid) => `<code>${esc(cid)}</code>`)).join(" ");
    return `<h2>Plan coverage</h2>
      <p>Each screen is rendered in ${COVER_STATES.length} states and the plan chips it shows are collected, then joined with the bot's copy and the docs. “Live” means the item shows on a screen or shapes a chat message. “Docs only” means it's explained but not yet visible.</p>
      <div class="a-scroll-x"><table class="a-table hub-cov"><thead><tr><th scope="col">Plan</th><th scope="col">Items</th><th scope="col">Live</th><th scope="col">Docs only</th><th scope="col">Missing</th><th scope="col"><span class="sr">Share live</span></th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${esc(r.src)}</td><td>${r.list.length}</td><td>${r.live.length}</td><td>${r.docsOnly.length}</td><td>${r.missing.length}</td><td><div class="a-meter" role="img" aria-label="${Math.round((100 * r.live.length) / r.list.length)}% live"><i style="width:${(100 * r.live.length) / r.list.length}%"></i></div></td></tr>`).join("")}
      </tbody></table></div>
      ${gaps.length ? `<details class="hub-under"><summary>Gaps (${gaps.length})</summary><ul class="a-small">${gaps.map(([i, why]) => `<li>${EV.tag(i.id)} ${esc(i.title)} <span class="pill ${why === "missing" ? "pill--bad" : "pill--warn"}">${why}</span></li>`).join("")}</ul></details>` : `<p class="a-note a-note--ok">Every plan item shows on a screen or in a chat.</p>`}
      <details class="hub-under"><summary>Every plan item and where it shows (${items.length})</summary><div class="a-scroll-x"><table class="a-table"><thead><tr><th scope="col">Item</th><th scope="col">Where</th></tr></thead><tbody>${items.map((i) => `<tr><td>${EV.tag(i.id)} ${esc(i.title)}</td><td class="a-small">${where(i) || (inDocs[i.id] ? '<span class="a-muted">docs only</span>' : '<span class="a-muted">not yet</span>')}</td></tr>`).join("")}</tbody></table></div></details>
      <p>${open("route=ops/coverage", "Full matrix in ops → Coverage")}</p>`;
  }

  const PARITY = [
    ["Sign-in and onboarding", "Email codes and passkeys; onboarding for creators (Claude drafts the kit), brands (Claude reads the website) and managers", ["creator/onboarding", "public/lock", "brand/team", "creator/settings"]],
    ["Creator space", "Public media kit with rate card, request menu and a \"Quick to respond\" badge", ["public/kit", "creator/kit"]],
    ["Creator space", "How much Evra does for you: Manual, Copilot and Delegate (counters, never accepts)", ["creator/agent"]],
    ["Creator space", "Payout accounts, showcase and data export", ["creator/settings", "creator/kit"]],
    ["Deals", "Term sheets with usage rights, plain-word counter diffs, approvals with a fingerprint", ["creator/deal", "brand/terms"]],
    ["Deals", "Payment parts (milestones), delivery, the 5-day review window, one revision, the kill fee", ["creator/deal", "brand/approvals", "public/lock"]],
    ["Deals", "Disputes split by a person, ratings, invoices", ["ops/disputes", "creator/deal", "brand/money"]],
    ["Evra", "Kit drafts, offer reviews and drafts, term summaries in English, Arabic and Hindi, DM triage, scam checks, brand profiles", ["creator/agent", "creator/inbox", "creator/deal", "creator/brands"]],
    ["Money", "Balances, protected deals, payment links with claim and refund, receipts, withdrawals", ["creator/money", "creator/request", "public/paid", "public/receipt"]],
    ["Work and network", "Briefs (public, invite, collective, Founding first look), the fit-ranked feed, \"I'm interested\"", ["creator/work", "brand/briefs"]],
    ["Work and network", "Typed requests with reply links and reminders", ["creator/requests"]],
    ["Work and network", "Manager links, creator discovery, the brand directory, collectives", ["creator/settings", "brand/creators", "creator/brands", "creator/collectives"]],
    ["Challenges", "A set price per approved video, paid in seconds", ["creator/challenges", "brand/challenges"]],
    ["Ops", "Review queue, kit launcher, support views, disputes, message centre, needs a human, Home slots", ["ops/review", "ops/kits", "ops/support", "ops/disputes", "ops/messages", "ops/attention", "ops/slots"]],
    ["Jobs", "Auto-approval after the review window, payment-link refunds, request reminders", ["ops/worker", "creator/requests"]],
    ["Everywhere", "Phone width, English, Arabic and Hindi, three text sizes, money in USD, AED or INR", ["creator/settings", "public/paid"]],
    ["New in the prototype", "Half upfront, and part at a views, likes or impressions goal with a live worker and an oracle release", ["ops/worker", "creator/deal", "brand/approvals", "public/lock", "public/paid"]],
    ["New: one medium", "Creator setup in the app, one question per screen", ["creator/setup"]],
    ["New: one medium", "Evra in the app: one conversation with X, every message tagged with its channel", ["creator/evra", "brand/evra"]],
    ["New: one medium", "What Evra knows: Always remember and Chats", ["creator/agent", "brand/memory"]],
    ["New: one medium", "Where Evra reaches you (offers, bounties, updates, money; how often)", ["creator/notifications"]],
    ["New: one medium", "The brand's brief in the app, tap by tap", ["brand/briefs"]],
    ["New: one-job links", "pick.: setup, brief, notify", ["public/setup", "public/brief", "public/notify"]],
    ["New: one-job links", "connections.: Instagram, the match", ["public/instagram", "public/match"]],
    ["New: one-job links", "deals.: offer, review, goal, bounty", ["public/offer", "public/review", "public/goal", "public/bounty"]],
    ["New: one-job links", "payments.: lock, get paid, receipt", ["public/lock", "public/paid", "public/receipt"]],
    ["New: ops admin-only", "The owners' dashboard: overview, conversations, people", ["ops/overview", "ops/conversations", "ops/people"]],
  ];
  // Parked with the website: still in the MVP, not shown in the hub's nav.
  const PARITY_SITE = [
    ["Growth site", "For creators, for brands, pricing, trust, Founding Creators, Pay Index, comparisons, academy", ["site/creators", "site/brands", "site/pricing", "site/trust", "site/founding", "site/payindex", "site/compare", "site/academy"]],
    ["Growth site", "Free tools: rate calculator, offer checker, brand-ready score, media-kit builder", ["site/tools"]],
  ];
  const has = (r) => !!EV.screens.get(r);
  function parityTable(list) {
    const label = { ok: "In the prototype", warn: "Partly", bad: "Missing" };
    const rows = list.map(([area, what, routes]) => {
      const n = routes.filter(has).length;
      return { area, what, routes, status: n === routes.length ? "ok" : n ? "warn" : "bad" };
    });
    return { rows, html: `<div class="a-scroll-x"><table class="a-table"><thead><tr><th scope="col">Area</th><th scope="col">In the MVP</th><th scope="col">In the prototype</th><th scope="col">Where</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${esc(r.area)}</td><td>${esc(r.what)}</td><td><span class="pill pill--${r.status}">${label[r.status]}</span></td><td class="a-small">${r.routes.map((x) => (has(x) ? `<a href="${x.startsWith("public/") ? "mobile" : "app"}.html#route=${esc(x)}"><code>${esc(x)}</code></a>` : `<code style="opacity:.55" title="Not built yet">${esc(x)}</code>`)).join(" ")}</td></tr>`).join("")}
      </tbody></table></div>` };
  }
  function parity() {
    const { rows, html } = parityTable(PARITY);
    const routes = [...new Set(PARITY.flatMap((r) => r[2]))];
    const built = routes.filter(has).length;
    const left = rows.filter((r) => r.status !== "ok").length;
    return `<h2>MVP parity and coverage</h2>
      <p>What the real MVP (the <code>develop</code> branch, per its BUILD_REPORT) has, plus the routes the one-medium direction adds, and where each piece lives in this prototype. Status is checked live against the screens registered right now, so it can't drift. Nothing here touches the real app.</p>
      <p>${left ? `<span class="pill pill--warn">${left} of ${rows.length} not complete yet</span>` : `<span class="pill pill--ok">All ${rows.length} areas are in the prototype</span>`} <span class="pill">${built} of ${routes.length} routes registered</span></p>
      ${html}
      <p class="a-small a-muted">Left out on purpose: paying from a crypto wallet app, because user-facing copy never names wallets or chains. The MVP's testnet runs are linked under Under the hood. The website's rows are under <a href="#parked">Parked: website</a>.</p>`;
  }
  const DECISIONS = [
    ["D8", "Decision 8 · Split consent", "On: the first YES covers the chat and the account only, and permission for offer DMs (at most 3 a week) is asked right after setup. Off: one YES covers both, and the first message says so."],
    ["D9", "Decision 9 · A labeled example offer", "On: right after YES the bot shows a clearly labeled example offer, so the first real one isn't a surprise. Off: no example."],
    ["D10", "Decision 10 · Unlock modules after the first deal", "On: Studio, Community and Connections stay locked in the creator app until the first approved deal pays out. Off: everything is open from day one."],
    ["D11", "Decision 11 · The Founding Creator cap is real", "On: the website and pricing show the real cap and why it exists. Off: no urgency or scarcity anywhere."],
  ];
  const decCheck = ([k, title, body], st) => `<label class="a-check"><input type="checkbox" data-setting="${k}" ${st[k] ? "checked" : ""}><span><strong>${esc(title)}</strong><span class="a-small a-muted">${esc(body)}</span></span></label>`;
  function decisions() {
    const st = EV.settings();
    return `<h2>Decisions</h2><p>The open founder decisions 8–10 from MASTER_PLAN Part 9. Switching one here switches it in both labs too, and the story above is rewritten with it. The website's decisions (D-1, the headline, and 11, the Founding cap) are under <a href="#parked">Parked: website</a>.</p>
      <div class="hub-dec">${DECISIONS.filter(([k]) => k !== "D11").map((d) => decCheck(d, st)).join("")}</div>`;
  }
  // The website is parked: everything about it, collapsed, out of the nav but one click away.
  function parked() {
    const st = EV.settings();
    const site = EV.screens.list("site");
    return `<details class="hub-under"><summary>Parked: website (${site.length} screens, 2 decisions)</summary>
      <p>The evra.world website is parked while EVRA meets people where they already are (X and the app). Its screens stay registered and work at <code>app.html#route=site/home</code>, but the labs don't show the site role and the hub's nav leaves it out.</p>
      <h3>Website decisions</h3>
      <div class="hub-dec"><label class="a-check" for="d1"><span><strong>D-1 · The website headline</strong><span class="a-small a-muted">The design plan and the PRD keep “autopilot” for pitches only; the growth plan made it the headline. Shows on the home page and the pinned post.</span><select id="d1" class="a-select" data-setting-select="D1">${[["chase", "Brand deals, without the chase. (design plan's pick)"], ["approval", "Paid on approval."], ["autopilot", "Deals on autopilot. Paid on approval. (pitch line)"]].map(([v, l]) => `<option value="${v}" ${st.D1 === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></span></label>${DECISIONS.filter(([k]) => k === "D11").map((d) => decCheck(d, st)).join("")}</div>
      <h3>Website parity</h3>${parityTable(PARITY_SITE).html}
      ${screens([["site", "Website · evra.world"]])}</details>`;
  }
  function under() {
    const order = ["brandStart", "lock", "locked", "posted", "changes", "approved", "paid", "received", "receipt", "refund", "stop"];
    return `<h2>Under the hood</h2><p>What happens technically at each step on the test network. None of this reaches users: their copy says “locked”, “paid” and “receipt”. Function names are EVRA's real contract, and the two linked transactions are real test runs.</p>
      ${order.map((id) => {
        const d = EV.docs.get(`step.${id}`);
        return d?.under ? `<details class="hub-under"><summary>${esc(d.title)}</summary><div class="docs">${d.under}</div></details>` : "";
      }).join("")}
      <h3>The three test networks</h3>${EV.UNDER_RAILS || ""}`;
  }
  function built() {
    const items = EV.plans.all();
    const by = (src) => items.filter((i) => i.source.startsWith(src)).length;
    return `<h2>How it was built</h2>
      <p>This prototype is the three plans merged into one product, then checked against what renders.</p>
      <h3>What went in</h3>
      <ul>
        <li><strong>Page Flows UX plan</strong> (PAGEFLOWS_UX_PLAN.md): ${by("Page Flows")} items, features F1–F19 and the patterns PB1–PB9, and its built prototype at /proto.</li>
        <li><strong>Design implementation plan</strong> (DESIGN_IMPLEMENTATION_PLAN.md): ${by("Design")} items, from tokens and the logo kit to dashboards, retention, the website, the phone app and ads.</li>
        <li><strong>Growth design plan</strong> (GROWTH_DESIGN_PLAN.md): ${by("Growth")} items, the DM journey, onboarding, the money pages, the home screen and the measurement plan, plus its built prototype.</li>
        <li><strong>MASTER_PLAN.md</strong>: ${by("Master")} X MVP tasks, X1–X10, and the founder decisions.</li>
        <li><strong>Creator OS plan</strong> (CREATOR_OS_PLAN.md): ${by("Creator OS")} items, the kernel tasks K0a–K11 and module cards C1–C14 the dashboards draw on.</li>
        <li><strong>The ideas prototype and /demo</strong> for the dashboards' content.</li>
        <li><strong>The skills in .agents/skills</strong>: the eight Stellar skills shaped Under the hood (escrow calls, the transaction lifecycle, sign-in and cash-out standards), and impeccable shaped the design checks (one action per screen, real states, no fear copy, honest progress).</li>
      </ul>
      <h3>Conflicts, and how they were resolved</h3>
      <ul>
        <li>Page Flows had no consent step. The master adds it: nothing is kept until YES.</li>
        <li>Page Flows had no get-paid page with Sign in with X. The master adds it.</li>
        <li>Page Flows had no screen where a brand approves. The master adds the approvals queue and APPROVE in the DM, and they do the same thing.</li>
        <li>Page Flows charged creators 1% for instant cash-out. Removed: creators never pay.</li>
        <li>A Page Flows agent rule said yes on the creator's behalf. Removed: only the person's own YES moves their side.</li>
        <li>The creator's handle was written two ways. It's <code>sara_creates</code> everywhere.</li>
        <li>Page Flows' B1–B9 clashed with the design plan's B1–B5, so the Page Flows ones are PB1–PB9.</li>
      </ul>
      <h3>Rules every screen follows</h3>
      <ul><li>Consent first; STOP works at once; no DM without permission; the bot says it's a bot.</li><li>The same money words everywhere: offer, agreed, locked, delivered, paid. The fee is shown before anything is paid.</li><li>No crypto words in anything users see. Only ops and Under the hood name networks.</li><li>Real numbers only, with the sample size. No fake scarcity: decision 11 decides.</li></ul>`;
  }
  const feedback = () => store.get("feedback", []);
  function notes() {
    const list = feedback();
    return `<h2>Your notes</h2><p>Notes you leave in either lab, saved in this browser. Copy them and paste them to Claude: each one names the copy ID, link or screen to change.</p>
      <div class="a-row"><button type="button" class="a-btn a-btn--violet a-btn--sm" data-fb-copy ${list.length ? "" : "disabled"}>Copy for Claude</button><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-fb-clear ${list.length ? "" : "disabled"}>Clear all</button><span class="a-small" data-fb-out aria-live="polite"></span></div>
      <ol class="hub-notes">${list.map((f) => `<li class="a-small"><div><span class="pill">${esc(f.kind)}</span> <code>${esc(f.target)}</code> <span class="a-muted">· state: ${esc(f.preset)} · ${esc(f.at || "")}</span></div><div class="a-muted hub-pre">Now: ${esc(String(f.current).slice(0, 240))}</div><div class="hub-pre"><strong>Change:</strong> ${esc(f.note)}</div></li>`).join("") || '<li class="a-muted">No notes yet. In a lab, turn on Inspect, click a message, link or screen, and write what it should be.</li>'}</ol>`;
  }
  const PREFIX = [["c.", "Bot → creator (DMs)"], ["b.", "Bot → brand (DMs)"], ["s.", "System lines in the chats"], ["l.", "Link previews"], ["x.", "The X app"], ["pub.", "Link pages"], ["site.", "Website"], ["app.c.", "Creator app"], ["app.b.", "Brand app"], ["app.o.", "Ops"]];
  function copyDeck() {
    const ids = EV.copy.ids();
    const groupOf = (id) => PREFIX.filter(([p]) => id.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0]?.[1] || "Other";
    const groups = {};
    for (const id of ids) (groups[groupOf(id)] = groups[groupOf(id)] || []).push(id);
    return `<h2>Copy deck</h2><p>Every line the bot, the pages and the app can say, by ID. To leave a note on a line, use the Copy deck tab in a lab.</p>
      <label class="a-label" for="copy-q">Search ${ids.length} lines<input id="copy-q" class="a-input" placeholder="e.g. locked, STOP, offer" data-copy-q></label>
      ${Object.entries(groups).map(([g, list]) => `<details class="hub-copy" ${g.startsWith("Bot") ? "open" : ""}><summary>${esc(g)} <span class="a-badge">${list.length}</span></summary><ul class="a-list">${list.map((id) => `<li data-copy-text="${esc(`${id} ${EV.copy.raw(id)}`.toLowerCase())}"><div><code>${esc(id)}</code><div class="a-small hub-pre">${esc(EV.copy.raw(id))}</div></div></li>`).join("")}</ul></details>`).join("")}`;
  }

  // The on-chain layer for pitches: what each feature is, why it keeps money moving on-chain, and where to see it.
  function onchain() {
    const go = (href, label) => `<a class="a-btn a-btn--ghost" href="${href}">${esc(label)}</a>`;
    const F = [
      ["OC1", "Paid early from a lender pool", "Once the brand's money is locked, the creator can take up to 80% of it today, free. Lenders fund the pool and earn a fee EVRA pays from its own 5%. On approval the escrow repays the pool before the creator, through a lien set when the advance is paid.", "Every deal becomes a short, fully collateralised loan: deposits, advances and repayments on-chain, with yield that doesn't depend on crypto prices.", "web.html#state=early_offer&route=creator/money"],
      ["OC2", "The deal record", "Each finished deal writes one entry the creator owns: brand, amount, on time, first try, outcome. Nobody can edit it, not even EVRA. Clean deals raise the paid-early limit.", "A creator's work history becomes portable, checkable credit, built only from real paid deals.", "web.html#state=early_repaid&route=creator/record"],
      ["OC3", "Campaign pools", "A brand funds one pool for a bounty. Each approved video is paid from it in seconds; what's unspent goes back on the end date.", "One brand deposit fans out into many small creator payouts.", "web.html#state=bounty_joined&route=brand/challenges"],
      ["OC4", "Wallet pay links", "The lock and bounty links also open in a wallet: a SEP-7 link on Stellar. Card and bank stay the default.", "Crypto-native brands pay from inside an X post.", "web.html#state=awaiting_lock&route=ops/chain"],
      ["OC5", "One escrow on Stellar", "Every deal calls the same Soroban escrow on Stellar testnet. Ops lists every transaction a deal makes.", "A plain escrow deal makes 3 transactions (lock, release, collect). With the record it's 4; paid early, 6. Lender deposits and campaign pools add more.", "web.html#state=early_repaid&route=ops/chain"],
      ["OC6", "The lender page", "pool.evra.world: add money, see what's lent out, the 30-day rate and the loss reserve, and take out what isn't lent.", "Gives Stellar users a reason to hold money in EVRA.", "web.html#route=public/pool"],
    ];
    return `<p class="hub-eyebrow">For pitches</p><h2>The on-chain layer</h2>
      <p class="hub-lead">Escrow alone is a payment feature. These turn every brand deal into activity on-chain that keeps going: lending, records and pools. Users never see chain words; only ops does. Pick the network in the lab's Decisions menu or on ops → On-chain.</p>
      <ul class="a-list">${F.map(([id, title, what, why, href]) => `<li style="display:block"><div class="a-spread"><strong>${esc(title)}</strong>${EV.tag(id)}</div><p class="a-small" style="margin:4px 0">${esc(what)}</p><p class="a-small a-muted" style="margin:0 0 6px"><strong>Why it matters:</strong> ${esc(why)}</p>${go(href, "See it")}</li>`).join("")}</ul>
      <h3>Demo it in one go</h3><p>In a lab, pick <strong>Paid early, before the post</strong> next to Run end to end, then open ops → On-chain.</p>
      <div class="hub-cta">${go("web.html#state=early_repaid&route=ops/chain", "Web lab: ops → On-chain")}${go("mobile.html#state=early_offer", "Mobile lab: the offer to pay early")}</div>`;
  }

  const SECTIONS = [
    ["overview", "Overview", overview], ["how", "How to use it", how], ["flows", "Flows", flows], ["states", "States", states], ["story", "The whole story", story],
    ["pay", "Ways to pay", pay], ["onchain", "On-chain layer", onchain], ["paths", "Other paths", branches], ["parity", "MVP parity and coverage", parity], ["links", "The one-job links", links], ["screens", "Every screen", screens], ["coverage", "Plan coverage", coverage],
    ["decisions", "Decisions", decisions], ["under", "Under the hood", under], ["built", "How it was built", built], ["notes", "Your notes", notes], ["copy", "Copy deck", copyDeck],
    ["parked", null, parked], // not in the nav: the website is parked
  ];
  function render() {
    document.getElementById("toc").innerHTML = SECTIONS.filter(([, label]) => label).map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join("");
    document.getElementById("main").innerHTML = SECTIONS.map(([id, , fn]) => {
      try {
        return `<section id="${id}" aria-label="${esc(id)}">${fn()}</section>`;
      } catch (err) {
        console.error(err);
        return `<section id="${id}"><div class="a-note a-note--bad">This section failed: <code>${esc(err.message)}</code></div></section>`;
      }
    }).join("");
    document.body.classList.toggle("no-tags", !EV.settings().tags);
    lazyFlows();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  const rerender = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = fn();
  };

  // ---------- interactions ----------
  document.addEventListener("change", (e) => {
    if (e.target.dataset?.settingSelect) return EV.setSetting(e.target.dataset.settingSelect, e.target.value);
    const k = e.target.dataset?.setting;
    if (!k) return;
    EV.setSetting(k, e.target.checked);
    rerender("story", story);
    rerender("pay", pay);
    rerender("paths", branches);
  });
  document.addEventListener("input", (e) => {
    if (!e.target.matches("[data-copy-q]")) return;
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll("[data-copy-text]").forEach((li) => (li.hidden = !!q && !li.dataset.copyText.includes(q)));
    if (q) document.querySelectorAll(".hub-copy").forEach((d) => (d.open = !!d.querySelector("[data-copy-text]:not([hidden])")));
  });
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-plan-close]")) return (document.getElementById("plan-pop").hidden = true);
    const showBtn = e.target.closest("[data-fl-show]");
    if (showBtn) return fillFlow(showBtn.closest("[data-flow]"));
    // A note on a Flows screen: same storage and shape as the labs' notes, so Copy for Claude exports it.
    const save = e.target.closest("[data-fl-save]");
    if (save) {
      const box = save.closest(".fl-note");
      const text = box.querySelector("[data-fl-text]");
      const note = text.value.trim();
      if (!note) return text.focus();
      store.set("feedback", [...feedback(), { id: Date.now(), at: new Date().toLocaleString("en-GB"), preset: save.dataset.preset, step: null, kind: "screen", target: save.dataset.target, current: save.dataset.current, note }]);
      text.value = "";
      box.querySelector("[data-fl-out]").textContent = "Saved to Your notes.";
      return rerender("notes", notes);
    }
    if (e.target.closest("[data-fb-clear]")) {
      if (confirm("Clear all your notes?")) store.set("feedback", []);
      return rerender("notes", notes);
    }
    if (e.target.closest("[data-fb-copy]")) {
      const list = feedback();
      const text = ["Feedback from the EVRA master prototype (prototypes/master):", ...list.map((f, i) => `${i + 1}. [${f.kind} ${f.target}] (state: ${f.preset})\n   Now: ${String(f.current).replace(/\n/g, " / ")}\n   Change: ${f.note}`)].join("\n");
      const out = document.querySelector("[data-fb-out]");
      try {
        await navigator.clipboard.writeText(text);
        out.textContent = `Copied ${list.length} notes.`;
      } catch {
        out.textContent = "Couldn't copy automatically. Select the notes and copy them.";
      }
    }
  });
  // A plan chip shows its item, and where it shows if coverage has run.
  EV.on("plan", (id) => {
    const p = EV.plans.get(id);
    const pop = document.getElementById("plan-pop");
    const at = COVER ? [...(COVER.onScreen[id] || [])] : [];
    pop.innerHTML = `<div class="a-card"><div class="a-spread"><strong>${esc(id)} · ${esc(p?.title || "Unknown item")}</strong><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-plan-close aria-label="Close">✕</button></div>${p?.summary ? `<p class="a-small" style="margin:0">${esc(p.summary)}</p>` : ""}<p class="a-tiny a-muted" style="margin:0">From ${esc(p?.source || "?")}</p>${at.length ? `<p class="a-small" style="margin:0">Shows on: ${at.map((sid) => `<a href="web.html#route=${esc(sid)}"><code>${esc(sid)}</code></a>`).join(" ")}</p>` : ""}</div>`;
    pop.hidden = false;
  });
  // Notes added in a lab tab show up here without a reload.
  window.addEventListener("storage", (e) => {
    if (e.key === "evra-master:feedback") rerender("notes", notes);
  });

  render();
})();
