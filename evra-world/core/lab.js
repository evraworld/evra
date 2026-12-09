// The lab: emulators on a stage, plus the toolbar (states, run end to end, step), and the side panel
// (Now = docs for this moment, Timeline, Inspector, Copy deck, Feedback). Mounted by mobile.html and web.html.
window.EV = window.EV || {};
(function () {
  "use strict";
  const esc = (s) => EV.esc(s);
  const S = EV.scenarios;
  const store = EV.store;
  const SPEEDS = [0.5, 1, 2, 4];

  let MODE = "mobile";
  let script = S.MAIN;
  let index = 0; // how many steps of `script` are applied; null = off-script (manual)
  let presetId = "fresh";
  let storyId = store.get("lab.story", "approval"); // which way to pay "Run end to end" plays
  const setStory = (id) => store.set("lab.story", (storyId = S.story(id).id));
  let playing = false;
  let timer = null;
  let tab = store.get("lab.tab", "now");
  let selected = null; // inspector target
  let lastStep = null;
  const devices = {}; // creatorX, brandX, app (+ sheets)
  // The docs panel can be hidden so the web lab's windows get the full width (the app's web layout starts at 720px).
  const panelKey = () => `lab.panel.${MODE}`;
  const panelOpen = () => store.get(panelKey(), MODE === "mobile" || window.innerWidth >= 1200);
  function setPanel(open) {
    store.set(panelKey(), open);
    document.querySelector(".lab")?.classList.toggle("lab--nopanel", !open);
    renderBar();
  }

  // ---------- feedback ----------
  const feedback = () => store.get("feedback", []);
  function addFeedback(item) {
    const list = feedback();
    list.push({ id: Date.now(), at: new Date().toLocaleString("en-GB"), preset: presetId, step: index, ...item });
    store.set("feedback", list);
    EV.emit("feedback", list);
  }

  // ---------- running the story ----------
  function delayFor(step) {
    const sp = EV.settings().speed || 1;
    const base = step.ev.t === "web" ? 900 : step.ev.t === "time" ? 1400 : 1300;
    return base / sp;
  }
  function focusFor(step) {
    if (!step) return;
    if (EV.LINKS[step.who]) openLinkIn(step.who, EV.LINKS[step.who].who);
    else if (step.who === "creator" || step.who === "brand") {
      closeSheets(step.who);
      EV.emit("focus", { who: step.who });
    }
  }
  // The runner's own dispatches stay on the script; anything else (a tap in a dashboard or on a
  // link page) takes the story off-script, so "step forward" never replays what was just done by hand.
  let scripted = 0;
  const scriptedDo = (fn) => {
    scripted += 1;
    try {
      return fn();
    } finally {
      scripted -= 1;
    }
  };
  function applyStep(step) {
    lastStep = step;
    const was = current()?.id;
    scriptedDo(() => {
      focusFor(step);
      if (step.ev.t === "dm") {
        EV.emit("compose", { who: step.who, text: step.ev.text });
      }
      EV.dispatch(step.ev);
    });
    index += 1;
    EV.emit("step", { index, step });
    if (current()?.id !== was) renderBar(); // the state menu follows the story
    if (tab !== "copy" && tab !== "feedback") renderSide(); // those two don't change with the story, and the deck is big
  }
  function stepForward() {
    if (index == null || index >= script.length) return stop();
    applyStep(script[index]);
  }
  function jumpTo(i) {
    stop();
    if (index == null) return;
    const steps = script.slice(0, i);
    EV.replaceState(S.replay(steps));
    index = i;
    lastStep = steps[steps.length - 1] || null;
    closeSheets();
    scriptedDo(() => focusFor(lastStep));
    EV.emit("step", { index, step: lastStep });
    renderBar();
    renderSide();
  }
  function play() {
    if (index == null || index >= script.length) return;
    playing = true;
    renderBar();
    const tick = () => {
      if (!playing) return;
      if (index >= script.length) return stop();
      const step = script[index];
      applyStep(step);
      timer = setTimeout(tick, delayFor(step));
    };
    tick();
  }
  function stop() {
    playing = false;
    clearTimeout(timer);
    renderBar();
  }
  function loadPreset(id) {
    stop();
    const p = S.preset(id) || S.PRESETS[0];
    presetId = p.id;
    store.set("lab.preset", p.id);
    // Stay on the chosen story when the state belongs to it; otherwise follow the story the state comes from.
    const sel = S.story(storyId);
    const story = p.steps.every((st, i) => st === sel.steps[i]) ? sel : S.storyOf(p.steps);
    if (story && story.id !== storyId) setStory(story.id);
    script = story ? story.steps : p.steps;
    index = p.steps.length;
    lastStep = p.steps[p.steps.length - 1] || null;
    EV.replaceState(S.replay(p.steps));
    closeSheets();
    EV.emit("focus", { who: p.focus });
    if (lastStep && (lastStep.who === "lock" || lastStep.who === "paid")) scriptedDo(() => focusFor(lastStep));
    EV.emit("step", { index, step: lastStep });
    renderBar();
    renderSide();
  }
  function runE2E() {
    stop();
    presetId = "fresh";
    script = S.story(storyId).steps;
    index = 0;
    lastStep = null;
    EV.replaceState(EV.engine.init(EV.settings()));
    closeSheets();
    renderBar();
    renderSide();
    setTimeout(play, 300);
  }
  // Anything typed or tapped by hand takes the story off the script.
  function goManual() {
    if (index == null) return;
    playing = false; // a tap by hand while the story plays stops it there
    clearTimeout(timer);
    index = null;
    renderBar();
    renderSide();
  }

  // ---------- link pages: a browser sheet inside a phone, or a tab in the EVRA window ----------
  function publicHtml(id, frame) {
    const def = EV.screens.get(`public/${id}`);
    const ctx = { state: EV.state(), settings: EV.settings(), frame, role: EV.LINKS[id]?.who || "creator", route: `public/${id}`, go: (r) => devices.app?.go(r), dispatch: EV.dispatch, t: EV.t, money: EV.money, esc: EV.esc, tag: EV.tag, inspect: EV.inspect, openLink: EV.openLink, toast: () => {} };
    if (!def) return { html: `<div class="a-page"><div class="a-note a-note--warn">The page <code>public/${esc(id)}</code> isn't built yet.</div></div>`, def: null, ctx };
    try {
      return { html: `<main class="a-page" data-screen="public/${esc(id)}">${def.render(ctx)}</main>`, def, ctx };
    } catch (err) {
      console.error(err);
      return { html: `<div class="a-page"><div class="a-note a-note--bad">public/${esc(id)} failed: <code>${esc(err.message)}</code></div></div>`, def: null, ctx };
    }
  }
  const sheets = {}; // who -> link id open in that phone's in-app browser
  function renderSheet(who) {
    const host = devices[who + "Screen"];
    if (!host) return;
    host.querySelector(".lab-sheet")?.remove();
    const id = sheets[who];
    if (!id) return;
    const L = EV.link(id);
    const { html, def, ctx } = publicHtml(id, "phone");
    const el = document.createElement("div");
    el.className = "lab-sheet";
    el.style.cssText = "position:absolute;inset:0;z-index:40;background:#fff;display:flex;flex-direction:column;animation:labUp .25s ease-out";
    el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line);background:#f7f7f9">
        <button type="button" class="a-btn a-btn--ghost a-btn--sm" data-sheet-close>Done</button>
        <span class="inspectable" data-link="${esc(id)}" title="Inspect this link" style="flex:1;font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">🔒 ${esc(L.url.replace("https://", ""))}</span>
      </div><div class="ev-frame" style="flex:1">${html}</div>`;
    host.appendChild(el);
    el.querySelector("[data-sheet-close]").addEventListener("click", () => {
      delete sheets[who];
      renderSheet(who);
    });
    if (def?.mount) def.mount(el.querySelector(".a-page"), ctx);
  }
  function openLinkIn(id, who) {
    if (MODE === "mobile") {
      sheets[who] = id;
      renderSheet(who);
    } else {
      devices.web?.openTab(id);
    }
  }
  function closeSheets(only) {
    for (const who of Object.keys(sheets)) if (!only || only === who) delete sheets[who];
    if (MODE === "mobile") ["creator", "brand", "app"].forEach(renderSheet);
    else if (!only) devices.web?.reset(); // a new state starts with just the app tab
  }
  EV.openLink = (id, opts = {}) => {
    const who = opts.from === "x-creator" ? "creator" : opts.from === "x-brand" ? "brand" : "app";
    openLinkIn(id, who);
    if (opts.from?.startsWith("x-")) goManual();
  };

  // ---------- inspector ----------
  EV.inspect = (target) => {
    if (!panelOpen()) setPanel(true);
    selected = target;
    tab = "inspect";
    store.set("lab.tab", tab);
    renderSide();
  };
  function findMsg(id) {
    const s = EV.state();
    for (const who of ["creator", "brand"]) {
      const m = s.threads[who].find((x) => x.id === id);
      if (m) return { m, who };
    }
    return null;
  }
  function suggestBox(kind, target, current) {
    return `<div class="fb a-stack" style="gap:6px;margin-top:12px">
      <label class="lab-caption" for="fb-note">What should it say or do instead?</label>
      <textarea id="fb-note" placeholder="e.g. Say “locked for you” instead of “held”, and put the deadline first."></textarea>
      <button type="button" class="a-btn a-btn--violet a-btn--sm" data-fb-save data-kind="${esc(kind)}" data-target="${esc(target)}" data-current="${esc(current)}">Save this note</button>
    </div>`;
  }
  function inspectorHtml() {
    const s = EV.state();
    let top = `<p class="a-small a-muted">Turn on <strong>Inspect</strong> in the toolbar, then click any message, link card or screen. You can also click the ⓘ on a message.</p>`;
    if (selected?.kind === "message") {
      const hit = findMsg(selected.id);
      if (hit) {
        const { m, who } = hit;
        const tplIds = (m.tpl || "").split(" + ").filter(Boolean);
        const meta = tplIds.map((t) => EV.copy.meta(t)).find((x) => x.plan) || {};
        top = `<div class="docs"><h2>Message ${esc(m.id)}</h2>
          <dl class="kv"><dt>Chat</dt><dd>${who === "creator" ? "Sara ↔ @evra" : "Glow Co. ↔ @evra"}</dd><dt>From</dt><dd>${esc(m.from)}</dd><dt>When</dt><dd>${esc(EV.when(m.day, m.time))}</dd><dt>Copy ID</dt><dd><code>${esc(m.tpl || "typed by the person")}</code></dd>${m.link ? `<dt>Link</dt><dd><a href="#" data-inspect-link="${esc(m.link)}">${esc(m.link)} link</a></dd>` : ""}</dl>
          ${tplIds.length ? `<h3>Template (what to edit)</h3>${tplIds.map((t) => `<div class="tpl">${esc(EV.copy.raw(t) ?? "")}</div>`).join("")}` : ""}
          <h3>As sent</h3><div class="tpl">${esc(m.text)}</div>
          ${meta.rule ? `<h3>Why it's written this way</h3><p>${esc(meta.rule)}</p>` : ""}
          ${meta.plan ? `<p>${meta.plan.map(EV.tag).join(" ")}</p>` : ""}
          ${suggestBox("copy", m.tpl || m.id, m.text)}</div>`;
      }
    } else if (selected?.kind === "link") {
      const L = EV.link(selected.id);
      const LINK_NAME = { lock: "Lock-payment link", paid: "Get-paid link", kit: "Public media kit", invite: "Invite link", receipt: "Public receipt" };
      top = `<div class="docs"><h2>${LINK_NAME[selected.id] || esc(selected.id)}</h2>
        <dl class="kv"><dt>URL</dt><dd><code>${esc(L.url)}</code></dd><dt>Token</dt><dd><code>${esc(L.token)}</code> (random; only its hash is stored)</dd><dt>One-time</dt><dd>${L.oneTime ? "Yes" : "No"}</dd><dt>Expires</dt><dd>${esc(L.expires)}</dd><dt>Opens with</dt><dd>${esc(L.opensWith)}</dd>${L.status ? `<dt>Status</dt><dd>${["sent", "opened", "used"].map((k) => `<span class="pill ${L.status[k] ? "pill--ok" : ""}">${k} ${L.status[k] ? "✓" : "—"}</span>`).join(" ")}</dd>` : ""}</dl>
        <h3>The preview card in the DM</h3><div class="tpl"><strong>${esc(L.title)}</strong>\n${esc(L.desc)}\n${esc(L.site)} · ${esc(L.time)}</div>
        <p class="a-tiny a-muted">Copy IDs: <code>l.${esc(L.id)}.title</code>, <code>l.${esc(L.id)}.desc</code>, <code>l.${esc(L.id)}.url</code></p>
        <h3>What the page receives</h3><div class="json">${esc(JSON.stringify(L.payload, null, 2))}</div>
        <p><button type="button" class="a-btn a-btn--sm" data-open-link="${esc(L.id)}">Open the page</button></p>
        ${suggestBox("link", `link:${L.id}`, `${L.title} · ${L.desc}`)}</div>`;
    } else if (selected?.kind === "screen") {
      const def = EV.screens.get(selected.id);
      const doc = def?.docs ? EV.docs.get(def.docs) : null;
      top = `<div class="docs"><h2>Screen: ${esc(def?.title || selected.id)}</h2><p><code>${esc(selected.id)}</code></p>${doc ? doc.body : ""}${doc?.plan?.length ? `<p>${doc.plan.map(EV.tag).join(" ")}</p>` : ""}${suggestBox("screen", selected.id, def?.title || selected.id)}</div>`;
    }
    const log = s.log.slice(-40).reverse();
    return `${top}
      <details class="docs" style="margin-top:14px"><summary>Story state (live)</summary><div class="json">${esc(JSON.stringify({ day: EV.when(s.day, s.time), creator: s.creator, brand: s.brand, deal: s.deal, links: s.links }, null, 2))}</div></details>
      <details class="docs" open><summary>Event log (${s.log.length})</summary><ol class="a-small mono" style="padding-left:18px;margin:8px 0 0">${log.map((e) => `<li><strong>${esc(e.name)}</strong> <span class="a-muted">${esc(EV.when(e.day, e.time))}</span>${Object.keys(e.data || {}).length ? ` <span class="a-muted">${esc(JSON.stringify(e.data))}</span>` : ""}</li>`).join("") || '<li class="a-muted">No events yet.</li>'}</ol></details>`;
  }

  // ---------- side panel tabs ----------
  // On the main story, the state it's in now is the latest checkpoint at or before this step.
  function current() {
    const cp = index == null ? null : S.PRESETS.filter((x) => x.steps.length <= index && x.steps.every((st, i) => st === script[i])).reduce((a, x) => (!a || x.steps.length >= a.steps.length ? x : a), null);
    return cp || S.preset(presetId);
  }
  function nowHtml() {
    const p = current();
    const doc = lastStep?.docs ? EV.docs.get(`step.${lastStep.docs}`) : EV.docs.get("step.consent");
    const planDoc = selected?.kind === "plan" ? EV.plans.get(selected.id) : null;
    return `<div class="docs">
      ${planDoc ? `<div class="plan-item"><strong>${esc(selected.id)} · ${esc(planDoc.title)}</strong><br><span class="a-small">${esc(planDoc.summary || "")}</span><br><span class="a-tiny a-muted">From ${esc(planDoc.source)}</span></div>` : ""}
      <p class="lab-caption">State</p>
      <h2>${esc(index == null ? "Manual: you're driving" : p?.label || "Custom")}</h2>
      <p>${esc(index == null ? "You typed or tapped something yourself, so the story left the script. Pick a state or press Run end to end to get back on it." : p?.note || "")}</p>
      ${lastStep ? `<p class="lab-caption" style="margin-top:14px">Last step${index != null ? ` · ${index} of ${script.length}` : ""}</p><p><strong>${esc(lastStep.label)}</strong></p>` : ""}
      ${doc ? `<h3>${esc(doc.title)}</h3>${doc.body}${doc.plan?.length ? `<p>${doc.plan.map(EV.tag).join(" ")}</p>` : ""}${doc.rules?.length ? `<h3>Rules it follows</h3><ul class="rules">${doc.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}${doc.under ? `<details><summary>Under the hood (not shown to users)</summary>${doc.under}</details>` : ""}` : ""}
    </div>`;
  }
  function timelineHtml() {
    if (index == null) return `<p class="a-small a-muted">Off-script while you drive by hand. Pick a state to see its timeline.</p>`;
    return `<p class="a-small a-muted">Click any step to rebuild the story up to that point. Steps marked ● are states you can also pick from the toolbar.</p>
      <ol class="tl">${script.map((st, i) => {
        const cp = S.PRESETS.find((p) => p.steps.length === i + 1 && p.steps[i] === st);
        return `<li data-state="${i < index - 1 ? "done" : i === index - 1 ? "now" : "todo"}"><button type="button" data-jump="${i + 1}"><span class="a-tiny a-muted">${i + 1}</span><span><span class="who">${esc(st.who)}</span> ${esc(st.label)}${cp ? ` <span class="cp" title="${esc(cp.label)}">● ${esc(cp.label)}</span>` : ""}</span></button></li>`;
      }).join("")}</ol>`;
  }
  function copyDeckHtml() {
    const q = (store.get("lab.copyq", "") || "").toLowerCase();
    const ids = EV.copy.ids().filter((id) => !q || id.toLowerCase().includes(q) || (EV.copy.raw(id) || "").toLowerCase().includes(q));
    const CAP = 150; // thousands of lines: drawing them all made every step take a second
    return `<p class="a-small a-muted">Every line the bot and the pages can say. Search, then save a note against any ID.</p>
      <input class="a-input" data-copyq placeholder="Search copy, e.g. offer, locked, STOP" value="${esc(q)}" aria-label="Search copy">
      <p class="a-tiny a-muted" aria-live="polite">${ids.length > CAP ? `Showing ${CAP} of ${ids.length}. Search to narrow it down.` : `${ids.length} lines`}</p>
      <ul class="a-list" style="margin-top:8px">${ids.slice(0, CAP).map((id) => `<li style="display:grid;gap:4px;justify-content:stretch"><div class="a-spread"><code>${esc(id)}</code><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-inspect-copy="${esc(id)}">Note</button></div><div class="a-small" style="white-space:pre-wrap">${esc(EV.copy.raw(id))}</div></li>`).join("")}</ul>`;
  }
  function feedbackHtml() {
    const list = feedback();
    return `<div class="a-spread"><p class="lab-caption" style="margin:0">Your notes (${list.length})</p><div class="a-row"><button type="button" class="a-btn a-btn--violet a-btn--sm" data-fb-copy ${list.length ? "" : "disabled"}>Copy for Claude</button><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-fb-clear ${list.length ? "" : "disabled"}>Clear</button></div></div>
      <p class="a-small a-muted">Notes are saved in this browser. "Copy for Claude" gives a list I can apply straight to the copy IDs, links and screens.</p>
      <p class="a-tiny" data-fb-out aria-live="polite"></p>
      <ol class="a-stack" style="padding-left:18px">${list.map((f) => `<li class="a-small"><div><span class="pill">${esc(f.kind)}</span> <code>${esc(f.target)}</code> <span class="a-muted">· state: ${esc(f.preset)}</span></div><div class="a-muted" style="white-space:pre-wrap">Now: ${esc(String(f.current).slice(0, 220))}</div><div style="white-space:pre-wrap"><strong>Change:</strong> ${esc(f.note)}</div><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-fb-del="${f.id}">Delete</button></li>`).join("") || '<li class="a-muted">No notes yet.</li>'}</ol>`;
  }
  const TABS = [["now", "Now"], ["timeline", "Timeline"], ["inspect", "Inspector"], ["copy", "Copy deck"], ["feedback", "Feedback"]];
  function renderSide() {
    const side = document.querySelector(".lab-side");
    if (!side) return;
    const n = feedback().length;
    side.innerHTML = `<div class="lab-tabs" role="tablist">${TABS.map(([id, label]) => `<button type="button" role="tab" class="lab-tab" aria-selected="${id === tab}" data-tab="${id}">${label}${id === "feedback" && n ? ` (${n})` : ""}</button>`).join("")}</div>
      <div class="lab-panel" role="tabpanel">${tab === "now" ? nowHtml() : tab === "timeline" ? timelineHtml() : tab === "inspect" ? inspectorHtml() : tab === "copy" ? copyDeckHtml() : feedbackHtml()}</div>`;
    if (tab === "timeline") side.querySelector("[data-state=now]")?.scrollIntoView({ block: "center" });
  }

  // ---------- toolbar ----------
  function renderBar() {
    const bar = document.querySelector(".lab-bar");
    if (!bar) return;
    const st = EV.settings();
    bar.innerHTML = `
      <span class="brand">EVRA<small>demo · ${{ mobile: "mobile lab", web: "web lab", app: "EVRA app" }[MODE]} · demo data</small></span>
      <label class="sr" for="lab-state">State</label>
      <select id="lab-state" class="lab-select" data-preset title="Set the story to a state">${[...new Set(S.PRESETS.map((p) => p.group))].map((g) => `<optgroup label="${esc(g)}">${S.PRESETS.filter((p) => p.group === g).map((p) => `<option value="${p.id}" ${p.id === current()?.id && index != null ? "selected" : ""}>${esc(p.label)}</option>`).join("")}</optgroup>`).join("")}${index == null ? '<option selected disabled>Manual (off-script)</option>' : ""}</select>
      <label class="sr" for="lab-story">Way to pay for Run end to end</label>
      <select id="lab-story" class="lab-select" data-story title="Which way to pay Run end to end plays">${S.STORIES.map((x) => `<option value="${x.id}" ${x.id === storyId ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select>
      <button type="button" class="lb lb--go" data-e2e title="Play the whole story from a fresh start">▶ Run end to end</button>
      <button type="button" class="lb" data-back ${index == null || index === 0 ? "disabled" : ""} title="Step back">◀</button>
      <button type="button" class="lb" data-play ${index == null || index >= script.length ? "disabled" : ""}>${playing ? "❚❚ Pause" : "▶ Play"}</button>
      <button type="button" class="lb" data-fwd ${index == null || index >= script.length ? "disabled" : ""} title="Step forward">▶|</button>
      <label class="lb" style="display:inline-flex;gap:6px;align-items:center">Speed <select class="lab-select" data-speed style="min-height:26px;padding:2px 4px">${SPEEDS.map((v) => `<option value="${v}" ${st.speed == v ? "selected" : ""}>${v}×</option>`).join("")}</select></label>
      <button type="button" class="lb" data-panel aria-pressed="${panelOpen()}" title="Show or hide the docs, inspector and notes panel">${panelOpen() ? "Hide panel" : "Show panel"}</button>
      <label class="lb" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-inspect-mode ${document.body.classList.contains("inspect-on") ? "checked" : ""}> Inspect</label>
      <details style="position:relative"><summary class="lb" style="list-style:none">Decisions</summary>
        <div class="a-card" style="position:absolute;top:40px;left:0;width:300px;color:var(--ink);z-index:50">
          <label class="a-small" style="display:grid;gap:4px">D-1 · Website headline<select class="a-select" data-setting-select="D1">${[["chase", "Brand deals, without the chase."], ["approval", "Paid on approval."], ["autopilot", "Deals on autopilot. Paid on approval. (pitch line)"]].map(([v, l]) => `<option value="${v}" ${st.D1 === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
          ${[["D8", "8 · Split consent: offer DMs asked after setup"], ["D9", "9 · Labeled example offer after YES"], ["D10", "10 · Unlock modules after the first deal"], ["D11", "11 · Founding Creator cap is real"]].map(([k, l]) => `<label class="a-check a-small"><input type="checkbox" data-setting="${k}" ${st[k] ? "checked" : ""}> ${l}</label>`).join("")}
          <label class="a-check a-small"><input type="checkbox" data-setting="tags" ${st.tags ? "checked" : ""}> Show plan tags</label>
          <p class="a-tiny a-muted" style="margin:0">Decisions 8 and 9 change the chat, so the current state is rebuilt with them.</p>
        </div></details>
      <span style="flex:1"></span>
      ${[["mobile", "Mobile lab"], ["web", "Web lab"], ["app", "EVRA app"]].filter(([m]) => m !== MODE).map(([m, l]) => `<a class="lb" href="${m === "app" ? "app" : m}.html" style="text-decoration:none">${l} →</a>`).join("")}
      <a class="lb" href="app.html#state=kpi_hit&route=ops/chain" style="text-decoration:none;background:#6d34d6;color:#fff;border-color:#6d34d6">On Stellar</a><a class="lb" href="index.html" style="text-decoration:none">About</a>`;
  }

  // ---------- one set of listeners for the whole lab ----------
  function wire(root) {
    root.addEventListener("click", (e) => {
      const t = e.target;
      // Inspect mode: a click on a message, link card or screen opens the inspector instead of acting.
      if (document.body.classList.contains("inspect-on") && !t.closest(".lab-bar, .lab-side")) {
        const msg = t.closest("[data-msg]");
        const link = t.closest("[data-link]");
        const screen = t.closest("[data-screen]");
        if (msg || link || screen) {
          e.preventDefault();
          e.stopPropagation();
          if (msg) EV.inspect({ kind: "message", id: msg.dataset.msg });
          else if (link) EV.inspect({ kind: "link", id: link.dataset.link });
          else EV.inspect({ kind: "screen", id: screen.dataset.screen });
          return;
        }
      }
      if (t.closest("[data-e2e]")) return runE2E();
      if (t.closest("[data-panel]")) return setPanel(!panelOpen());
      if (t.closest("[data-back]")) return jumpTo(Math.max(0, index - 1));
      if (t.closest("[data-fwd]")) return (stop(), stepForward(), renderBar());
      if (t.closest("[data-play]")) return playing ? stop() : play();
      const tb = t.closest("[data-tab]");
      if (tb) {
        tab = tb.dataset.tab;
        store.set("lab.tab", tab);
        return renderSide();
      }
      const jump = t.closest("[data-jump]");
      if (jump) return jumpTo(+jump.dataset.jump);
      const ol = t.closest("[data-open-link]");
      if (ol) return openLinkIn(ol.dataset.openLink, EV.LINKS[ol.dataset.openLink]?.who || "creator");
      const il = t.closest("[data-inspect-link]");
      if (il) return (e.preventDefault(), EV.inspect({ kind: "link", id: il.dataset.inspectLink }));
      const ic = t.closest("[data-inspect-copy]");
      if (ic) {
        selected = { kind: "message-copy", id: ic.dataset.inspectCopy };
        const id = ic.dataset.inspectCopy;
        tab = "inspect";
        renderSide();
        const panel = document.querySelector(".lab-panel");
        panel.insertAdjacentHTML("afterbegin", `<div class="docs"><h2>Copy <code>${esc(id)}</code></h2><div class="tpl">${esc(EV.copy.raw(id))}</div>${(EV.copy.meta(id).plan || []).map(EV.tag).join(" ")}${suggestBox("copy", id, EV.copy.raw(id))}</div><hr>`);
        return;
      }
      const save = t.closest("[data-fb-save]");
      if (save) {
        const note = document.getElementById("fb-note")?.value.trim();
        if (!note) return;
        addFeedback({ kind: save.dataset.kind, target: save.dataset.target, current: save.dataset.current, note });
        tab = "feedback";
        return renderSide();
      }
      const del = t.closest("[data-fb-del]");
      if (del) {
        store.set("feedback", feedback().filter((f) => String(f.id) !== del.dataset.fbDel));
        return renderSide();
      }
      if (t.closest("[data-fb-clear]")) {
        if (confirm("Clear all your notes?")) store.set("feedback", []);
        return renderSide();
      }
      if (t.closest("[data-fb-copy]")) return copyFeedback();
    });
    root.addEventListener("change", (e) => {
      const t = e.target;
      if (t.matches("[data-preset]")) return loadPreset(t.value);
      if (t.matches("[data-story]")) return setStory(t.value);
      if (t.matches("[data-speed]")) return EV.setSetting("speed", +t.value);
      if (t.matches("[data-inspect-mode]")) {
        document.body.classList.toggle("inspect-on", t.checked);
        if (t.checked) EV.inspect(selected || { kind: "none" });
        return;
      }
      if (t.matches("[data-setting-select]")) return EV.setSetting(t.dataset.settingSelect, t.value);
      if (t.matches("[data-setting]")) {
        const k = t.dataset.setting;
        EV.setSetting(k, t.checked);
        if (k === "tags") document.body.classList.toggle("no-tags", !t.checked);
        if ((k === "D8" || k === "D9") && index != null) jumpTo(index); // rebuild the same point with the new rule
      }
    });
    root.addEventListener("input", (e) => {
      if (e.target.matches("[data-copyq]")) {
        store.set("lab.copyq", e.target.value);
        const pos = e.target.selectionStart;
        renderSide();
        const inp = document.querySelector("[data-copyq]");
        inp?.focus();
        inp?.setSelectionRange(pos, pos);
      }
    });
  }
  async function copyFeedback() {
    const list = feedback();
    const text = ["Feedback from the EVRA demo (prototypes/master):", ...list.map((f, i) => `${i + 1}. [${f.kind} ${f.target}] (state: ${f.preset})\n   Now: ${String(f.current).replace(/\n/g, " / ")}\n   Change: ${f.note}`)].join("\n");
    const out = document.querySelector("[data-fb-out]");
    try {
      await navigator.clipboard.writeText(text);
      if (out) out.textContent = `Copied ${list.length} notes.`;
    } catch {
      if (out) out.textContent = "Couldn't copy automatically; select the notes and copy them.";
    }
  }

  // ---------- stages ----------
  function caption(text) {
    return `<p class="lab-caption">${esc(text)}</p>`;
  }
  // Toggle groups (EVRA role, X account) show which button is on.
  function press(attr, value) {
    document.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value)));
  }
  function phone(id) {
    return `<div class="dev-phone"><div class="dev-status"><span>9:41</span><span>●●● ▮</span></div><div class="dev-screen" id="${id}"></div></div>`;
  }
  function mountMobile(stage) {
    stage.innerHTML = `
      <div class="lab-device">${caption("X app · signed in as Sara (creator)")}${phone("dev-cx")}</div>
      <div class="lab-device">${caption("X app · signed in as Glow Co. (brand)")}${phone("dev-bx")}</div>
      <div class="lab-device"><div class="a-row" style="justify-content:center">${caption("EVRA app")}<span class="a-row" role="group" aria-label="EVRA app role">${["creator", "brand", "ops"].map((r) => `<button type="button" class="a-btn a-btn--ghost a-btn--sm" data-app-role="${r}">${r}</button>`).join("")}</span></div>${phone("dev-app")}</div>`;
    devices.creatorScreen = document.getElementById("dev-cx");
    devices.brandScreen = document.getElementById("dev-bx");
    devices.appScreen = document.getElementById("dev-app");
    devices.creatorX = EV.x?.mount(devices.creatorScreen, { who: "creator", layout: "phone" });
    devices.brandX = EV.x?.mount(devices.brandScreen, { who: "brand", layout: "phone" });
    devices.app = EV.app.mount(devices.appScreen, { role: (store.get("lab.appRole", "creator") === "site" ? "creator" : store.get("lab.appRole", "creator")), frame: "phone" });
    press("data-app-role", devices.app.role);
    stage.addEventListener("click", (e) => {
      const r = e.target.closest("[data-app-role]");
      if (r) {
        store.set("lab.appRole", r.dataset.appRole);
        devices.app.setRole(r.dataset.appRole);
        press("data-app-role", r.dataset.appRole);
      }
    });
    EV.on("state", () => ["creator", "brand", "app"].forEach((w) => sheets[w] && renderSheet(w)));
  }
  // The EVRA browser window: the app, plus a tab per link page opened. Used by the web lab and the app view.
  function mountEvraWindow(stage) {
    const appHost = document.getElementById("win-app");
    const appDiv = document.createElement("div");
    appDiv.style.cssText = "position:absolute;inset:0";
    appHost.appendChild(appDiv);
    devices.app = EV.app.mount(appDiv, { role: (store.get("lab.appRole", "creator") === "site" ? "creator" : store.get("lab.appRole", "creator")), frame: "web" });
    press("data-app-role", devices.app.role);
    const linkDiv = document.createElement("div");
    linkDiv.style.cssText = "position:absolute;inset:0;background:#fff";
    linkDiv.hidden = true;
    appHost.appendChild(linkDiv);
    const tabs = ["app"];
    let current = "app";
    const drawTabs = () => {
      document.getElementById("win-tabs").innerHTML = tabs.map((t) => `<button type="button" role="tab" aria-selected="${t === current}" data-wtab="${t}">${t === "app" ? "EVRA app" : EV.esc(EV.link(t).url.replace("https://", ""))}</button>`).join("");
      document.getElementById("win-url").textContent = current === "app" ? "app.evra.world" : EV.link(current).url.replace("https://", "");
      appDiv.hidden = current !== "app";
      linkDiv.hidden = current === "app";
      if (current !== "app") {
        const { html, def, ctx } = publicHtml(current, "web");
        linkDiv.innerHTML = `<div class="ev-frame" data-link="${EV.esc(current)}">${html}</div>`;
        if (def?.mount) def.mount(linkDiv.querySelector(".a-page"), ctx);
      }
    };
    devices.web = {
      openTab(id) {
        if (!tabs.includes(id)) tabs.push(id);
        current = id;
        drawTabs();
      },
      reset() {
        tabs.length = 1;
        current = "app";
        drawTabs();
      },
    };
    drawTabs();
    stage.addEventListener("click", (e) => {
      const wt = e.target.closest("[data-wtab]");
      if (wt) {
        current = wt.dataset.wtab;
        drawTabs();
      }
      const r = e.target.closest("[data-app-role]");
      if (r) {
        store.set("lab.appRole", r.dataset.appRole);
        current = "app";
        drawTabs();
        devices.app.setRole(r.dataset.appRole);
        press("data-app-role", r.dataset.appRole);
      }
    });
    EV.on("state", () => current !== "app" && drawTabs());
  }
  const roleButtons = (attr) => ["creator", "brand", "ops"].map((r) => `<button type="button" class="a-btn a-btn--ghost a-btn--sm" ${attr}="${r}">${r}</button>`).join(""); // the website is parked (31 Oct)
  const evraWindowHtml = (title) => `<div class="lab-device" style="justify-items:stretch;flex:1;min-width:min(100%,760px)">${caption(title)}
        <div class="dev-window"><div class="dev-tabs" role="tablist" id="win-tabs"></div><div class="dev-chrome"><span class="dev-dots"><i></i><i></i><i></i></span><span class="dev-url" id="win-url">app.evra.world</span>
          <span class="a-row" role="group" aria-label="EVRA role">${roleButtons("data-app-role")}</span></div>
          <div id="win-app" style="flex:1;min-height:0;position:relative"></div></div></div>`;
  // The EVRA product on its own: the phone app and the website/dashboard, both following the story state.
  function mountApp(stage) {
    stage.style.flexWrap = "wrap";
    stage.innerHTML = `
      <div class="lab-device"><div class="a-row" style="justify-content:center">${caption("EVRA phone app")}<span class="a-row" role="group" aria-label="Phone app role">${roleButtons("data-phone-role")}</span></div>${phone("dev-app")}</div>
      ${evraWindowHtml("EVRA on the web: the website and the dashboards")}`;
    devices.appScreen = document.getElementById("dev-app");
    const phoneRole = (store.get("lab.phoneRole", "creator") === "site" ? "creator" : store.get("lab.phoneRole", "creator"));
    devices.appPhone = EV.app.mount(devices.appScreen, { role: phoneRole, frame: "phone" });
    press("data-phone-role", phoneRole);
    mountEvraWindow(stage);
    stage.addEventListener("click", (e) => {
      const r = e.target.closest("[data-phone-role]");
      if (!r) return;
      store.set("lab.phoneRole", r.dataset.phoneRole);
      devices.appPhone.setRole(r.dataset.phoneRole);
      press("data-phone-role", r.dataset.phoneRole);
    });
  }
  function mountWeb(stage) {
    stage.style.flexDirection = "column";
    stage.style.alignItems = "stretch";
    stage.innerHTML = `
      <div class="lab-device" style="justify-items:stretch">${caption("X on the web")}
        <div class="dev-window" style="height:640px"><div class="dev-chrome"><span class="dev-dots"><i></i><i></i><i></i></span><span class="dev-url">x.com/messages</span>
          <span class="a-row" role="group" aria-label="Signed in to X as">${["creator", "brand"].map((w) => `<button type="button" class="a-btn a-btn--ghost a-btn--sm" data-x-as="${w}">${w === "creator" ? "As Sara" : "As Glow Co."}</button>`).join("")}</span></div>
          <div id="win-x" style="flex:1;min-height:0;position:relative"></div></div></div>
      ${evraWindowHtml("EVRA on the web")}`;
    const xHost = document.getElementById("win-x");
    let xAs = store.get("lab.xAs", "creator");
    devices.webX = EV.x?.mount(xHost, { who: xAs, layout: "web" });
    press("data-x-as", xAs);
    mountEvraWindow(stage);
    stage.addEventListener("click", (e) => {
      const xa = e.target.closest("[data-x-as]");
      if (xa) {
        xAs = xa.dataset.xAs;
        store.set("lab.xAs", xAs);
        devices.webX?.setWho?.(xAs);
        press("data-x-as", xAs);
      }
    });
    EV.on("focus", ({ who }) => {
      if ((who === "creator" || who === "brand") && who !== xAs) {
        xAs = who;
        devices.webX?.setWho?.(who);
        press("data-x-as", who);
      }
    });
  }

  EV.lab = {
    mount(root, opts = {}) {
      MODE = opts.mode || "mobile";
      document.body.classList.toggle("no-tags", !EV.settings().tags);
      root.innerHTML = `<div class="lab"><div class="lab-bar"></div><div class="lab-main"><div class="lab-stage" aria-label="Emulators"></div><aside class="lab-side" aria-label="Docs, inspector and feedback"></aside></div></div>`;
      root.querySelector(".lab").classList.toggle("lab--nopanel", !panelOpen());
      EV.boot();
      const stage = root.querySelector(".lab-stage");
      if (MODE === "mobile") mountMobile(stage);
      else if (MODE === "app") mountApp(stage);
      else mountWeb(stage);
      wire(root);
      // Typing or tapping in an X app takes the story off-script, and so does any dispatch the runner didn't make.
      EV.on("userDM", goManual);
      const dispatch = EV.dispatch;
      EV.dispatch = (event) => {
        if (!scripted) goManual();
        return dispatch(event);
      };
      EV.on("plan", (id) => {
        if (!panelOpen()) setPanel(true);
        selected = { kind: "plan", id };
        tab = "now";
        renderSide();
      });
      EV.on("state", () => tab === "inspect" && renderSide());
      EV.on("route", (d) => d?.route && press("data-app-role", d.route.split("/")[0]));
      // index.html links straight to a state, a step of the main story, or a screen:
      // mobile.html#state=awaiting_brand, web.html#step=14, mobile.html#route=brand/approvals
      const fromHash = (first) => {
        const hash = decodeURIComponent(location.hash);
        const state = hash.match(/state=(\w+)/)?.[1];
        const stepN = hash.match(/step=(\d+)/)?.[1];
        const story = hash.match(/story=(\w+)/)?.[1];
        if (story) setStory(story);
        if (first || state || stepN) loadPreset(state || (stepN ? "fresh" : store.get("lab.preset", "fresh")));
        if (stepN) jumpTo(Math.min(+stepN, script.length));
        const route = hash.match(/route=([\w/-]+)/)?.[1];
        if (route) {
          devices.app?.go(route);
          if (!route.startsWith("public/")) devices.appPhone?.go(route);
        }
        if (/run=e2e/.test(hash)) runE2E();
      };
      fromHash(true);
      // Same-page links only change the hash, so follow those too.
      window.addEventListener("hashchange", () => fromHash(false));
    },
  };
})();
