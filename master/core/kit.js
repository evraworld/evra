// The shared kit: the parts every EVRA screen and one-job link page is built from (Appllama's patterns, EVRA's look).
// Setup template: a segmented progress bar, one question, answer cards or a ruler slider, one violet button that stays
// grey until you pick. Link pages: who it's for, facts with their source, Evra's notes, a done screen and three edge
// states. Plus Evra's in-app chat, the plan bar, the goal ring and chart, and the "i" sheets. Copy IDs kit.*.
window.EV = window.EV || {};
(function () {
  "use strict";
  const esc = EV.esc;
  const t = (id, v) => EV.t(id, v);
  EV.copy.add({
    "kit.continue": "Continue", "kit.back": "Back", "kit.step": "{n} of {total}", "kit.notNow": "Not now",
    "kit.for": "For @{handle}", "kit.forHint": "Signed in as @{handle} with X",
    "kit.backChat": "Back to your chat with Evra", "kit.backApp": "Back to the app",
    "kit.edge.used": "Already used", "kit.edge.used.line": "This link was used on {when}. Ask Evra for a new one: it takes a second.",
    "kit.edge.expired": "This link expired", "kit.edge.expired.line": "Links last 7 days. Ask Evra for a new one: it takes a second.",
    "kit.edge.notyou": "This link isn't yours", "kit.edge.notyou.line": "It was made for @{handle}, so nothing on it works for anyone else. If someone forwarded it, you can close it.",
    "kit.edge.preview": "Preview this page as", "kit.edge.normal": "Normal",
    "kit.source": "From {src}", "kit.notes": "Evra's notes", "kit.info": "How this works",
    "kit.chat.ph": "Message Evra", "kit.chat.send": "Send", "kit.chat.empty": "Say hi. Evra answers here, in the app, and remembers what you agreed on X.",
    "kit.ch.x": "X", "kit.ch.app": "App", "kit.ch.label": "Sent on {ch}",
    "kit.plan.upfront": "Upfront", "kit.plan.approval": "On approval", "kit.plan.kpi": "At the goal", "kit.plan.kill": "Kill fee", "kit.plan.settled": "Settled share",
    "kit.plan.st.pending": "locked", "kit.plan.st.released": "ready", "kit.plan.st.collected": "paid", "kit.plan.st.refunded": "back to brand",
  });

  // ---------- small pieces ----------
  const progress = (n, total) => `<div class="k-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${n}" aria-label="${esc(t("kit.step", { n, total }))}">${Array.from({ length: total }, (_, i) => `<i${i < n ? ' class="on"' : ""}></i>`).join("")}</div>`;
  const q = (title, sub) => `<h1 class="k-q">${esc(title)}</h1>${sub ? `<p class="k-sub">${esc(sub)}</p>` : ""}`;
  // Answer cards: icon left, circle (or tick) right; the picked one gets a violet border, a tint and a tick.
  const options = (name, opts, sel = [], { multi = false } = {}) => `<div class="k-opts" role="${multi ? "group" : "radiogroup"}">${opts.map((o) => {
    const on = sel.includes(o.v);
    return `<button type="button" class="k-opt" data-k-pick="${esc(name)}" data-v="${esc(o.v)}" data-multi="${multi ? 1 : 0}" ${multi ? `aria-pressed="${on}"` : `role="radio" aria-checked="${on}"`}>${o.icon ? `<span class="k-ic" aria-hidden="true">${o.icon}</span>` : ""}<span class="k-ol"><strong>${esc(o.label)}</strong>${o.hint ? `<span>${esc(o.hint)}</span>` : ""}</span><span class="k-tick" aria-hidden="true">${on ? "✓" : ""}</span></button>`;
  }).join("")}</div>`;
  const chips = (name, opts, sel = [], { multi = true } = {}) => `<div class="k-chips">${opts.map((o) => `<button type="button" class="k-chip" data-k-pick="${esc(name)}" data-v="${esc(o.v)}" data-multi="${multi ? 1 : 0}" aria-pressed="${sel.includes(o.v)}">${esc(o.label)}</button>`).join("")}</div>`;
  // A ruler slider: the big value, the range input, and an optional band (what creators like her are paid).
  function ruler(name, { min, max, step = 1, value, fmt = String, band, bandLabel, label }) {
    const pct = (v) => ((v - min) / (max - min)) * 100;
    return `<div class="k-ruler"><div class="k-rv" aria-live="polite">${esc(fmt(value))}</div>
      <div class="k-track">${band ? `<span class="k-band" style="left:${pct(band[0])}%;width:${pct(band[1]) - pct(band[0])}%"></span>` : ""}
      <input type="range" class="k-range" data-k-range="${esc(name)}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label || name)}" aria-valuetext="${esc(fmt(value))}"></div>
      <div class="k-ticks"><span>${esc(fmt(min))}</span>${band && bandLabel ? `<span class="k-bandl">${esc(bandLabel)}</span>` : ""}<span>${esc(fmt(max))}</span></div></div>`;
  }
  const next = (label, enabled, { skip } = {}) => `<div class="k-next"><button type="button" class="a-btn a-btn--violet a-btn--block" data-k-next ${enabled ? "" : "disabled"}>${esc(label || t("kit.continue"))}</button>${skip ? `<button type="button" class="k-link" data-k-skip>${esc(skip)}</button>` : ""}</div>`;
  const done = ({ title, line, back = "chat", extra = "" }) => `<div class="k-done"><div class="k-big-tick" aria-hidden="true">✓</div><h1 class="k-q">${esc(title)}</h1>${line ? `<p class="k-sub">${esc(line)}</p>` : ""}${extra}${back ? `<button type="button" class="a-btn a-btn--ghost a-btn--block" data-k-backchat>${esc(t(back === "app" ? "kit.backApp" : "kit.backChat"))}</button>` : ""}</div>`;
  const facts = (rows) => `<dl class="k-facts">${rows.map(([k, v, src]) => `<div><dt>${esc(k)}</dt><dd>${v}${src ? `<span class="k-src">${esc(t("kit.source", { src }))}</span>` : ""}</dd></div>`).join("")}</dl>`;
  const notes = (lines) => `<section class="k-notes" aria-label="${esc(t("kit.notes"))}"><div class="k-notes-h">${EV.evi(20)}<strong>${esc(t("kit.notes"))}</strong></div><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></section>`;
  const info = (title, html) => `<details class="k-info"><summary><span aria-hidden="true">ⓘ</span> ${esc(title || t("kit.info"))}</summary><div>${html}</div></details>`;
  const pill = (txt, tone = "") => `<span class="a-badge ${tone ? `a-badge--${tone}` : ""}">${esc(txt)}</span>`;

  // The top of every link page: Evi and EVRA on the left, whose page it is on the right (X shows the identity).
  function linkTop(who) {
    const D = EV.DATA;
    const handle = who === "brand" ? D.brand.handle : D.creator.handle;
    const ini = who === "brand" ? "GC" : "SK";
    return `<header class="k-ltop"><span class="k-brand">${EV.evi(22)}<strong>EVRA</strong></span><span class="k-for" title="${esc(t("kit.forHint", { handle }))}"><span class="k-av">${ini}</span>${esc(t("kit.for", { handle }))}<span class="k-x" aria-label="X">𝕏</span></span></header>`;
  }
  // used / expired / not you: the three ways a one-job link can't be used.
  function edge(kind, who, when) {
    const D = EV.DATA;
    const handle = who === "brand" ? D.brand.handle : D.creator.handle;
    return `<div class="k-edge">${EV.evi(56, "Evra")}<h1 class="k-q">${esc(t(`kit.edge.${kind}`))}</h1><p class="k-sub">${esc(t(`kit.edge.${kind}.line`, { handle, when: when || "Mon 2 Nov" }))}</p><button type="button" class="a-btn a-btn--ghost a-btn--block" data-k-backchat>${esc(t("kit.backChat"))}</button></div>`;
  }
  // A lab-only switch under every link page, so the founders can see the edge states.
  const PREVIEW = {};
  const previewBar = (id) => `<div class="k-preview" role="group" aria-label="${esc(t("kit.edge.preview"))}"><span>${esc(t("kit.edge.preview"))}</span>${["normal", "used", "expired", "notyou"].map((k) => `<button type="button" data-k-preview="${k}" data-id="${esc(id)}" aria-pressed="${(PREVIEW[id] || "normal") === k}">${esc(k === "normal" ? t("kit.edge.normal") : t(`kit.edge.${k}`))}</button>`).join("")}</div>`;

  // The plan as one bar: upfront, approval and goal parts, solid when paid or ready, hatched while locked.
  const PART_TONE = { upfront: "#6a1fd0", approval: "#000", kpi: "#a259f7", kill: "#7f4b00", settled: "#0b6e3c" };
  function planBar(parts, { cur = "INR", total } = {}) {
    const sum = total || parts.reduce((a, p) => a + p.cents, 0) || 1;
    return `<div class="k-plan"><div class="k-plan-bar">${parts.map((p) => `<span class="k-part k-part--${esc(p.status || "pending")}" style="width:${(p.cents / sum) * 100}%;--tone:${PART_TONE[p.key] || "#555"}" title="${esc(t(`kit.plan.${p.key}`))}"></span>`).join("")}</div>
      <ul class="k-plan-legend">${parts.map((p) => `<li><i style="--tone:${PART_TONE[p.key] || "#555"}" class="k-part--${esc(p.status || "pending")}"></i><span>${esc(t(`kit.plan.${p.key}`))}</span><strong>${esc(EV.money(p.cents, cur))}</strong>${p.status ? `<span class="a-tiny a-muted">${esc(t(`kit.plan.st.${p.status}`))}</span>` : ""}</li>`).join("")}</ul></div>`;
  }
  // The plan from terms before the deal has parts (brief pages, offers).
  function partsFromTerms(terms, cents) {
    return EV.engine.buildMilestones(terms || { plan: "approval" }, cents).map((m) => ({ key: m.key, cents: m.cents }));
  }
  // The goal as a ring, and the worker's checks against the target line.
  function ring(value, target, { label = "", sub = "", size = 120 } = {}) {
    const r = 46, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, (value || 0) / (target || 1)));
    return `<div class="k-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 110 110" width="${size}" height="${size}" aria-hidden="true"><circle cx="55" cy="55" r="${r}" fill="none" stroke="#ead1fd" stroke-width="10"/><circle cx="55" cy="55" r="${r}" fill="none" stroke="#6a1fd0" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 55 55)"/></svg><div class="k-ring-in"><strong>${esc(label)}</strong><span>${esc(sub)}</span></div></div>`;
  }
  function spark(checks, target, { w = 260, h = 70 } = {}) {
    const pts = [{ value: 0 }, ...(checks || [])];
    const max = Math.max(target, ...pts.map((p) => p.value)) * 1.08 || 1;
    const x = (i) => (pts.length < 2 ? 0 : (i / (pts.length - 1)) * (w - 8) + 4);
    const y = (v) => h - 6 - (v / max) * (h - 12);
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
    return `<svg class="k-spark" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="${esc(`${pts.length - 1} checks, target ${target}`)}"><line x1="0" x2="${w}" y1="${y(target)}" y2="${y(target)}" stroke="#a259f7" stroke-dasharray="4 4"/><polyline points="${line}" fill="none" stroke="#000" stroke-width="2"/>${pts.slice(1).map((p, i) => `<circle cx="${x(i + 1)}" cy="${y(p.value)}" r="3.2" fill="#6a1fd0"/>`).join("")}</svg>`;
  }

  // ---------- a link card: the DM card and the in-app card share one design ----------
  function card(L) {
    return `<button type="button" class="k-card" data-k-link="${esc(L.id)}"><span class="k-card-art">${EV.evi(30)}<span class="k-card-job">${esc(L.job)}</span></span><span class="k-card-body"><strong>${esc(L.title)}</strong><span>${esc(L.desc)}</span><span class="k-card-meta">${esc(L.site)}${L.time ? ` · ${esc(L.time)}` : ""}</span></span></button>`;
  }

  // ---------- the wizard: one question per screen, answers kept while the person moves around ----------
  // def = { key, steps: [{ id, html(ans, ctx), ok(ans) }], init(ctx) -> ans, finish(ans, ctx), doneHtml(ans, ctx), nextLabel?(i, ans) }
  const WIZ = {};
  EV.kit = EV.kit || {};
  function wizard(def) {
    const st = (ctx) => (WIZ[def.key] = WIZ[def.key] || { i: 0, ans: def.init ? def.init(ctx) : {}, finished: false });
    function render(ctx) {
      // The hub's Flows page shows any step on its own: ctx.kitStep picks it, with the def's sample answers.
      const w = ctx.kitStep != null ? { i: ctx.kitStep, ans: def.sample ? def.sample(ctx) : def.init ? def.init(ctx) : {}, finished: ctx.kitStep >= def.steps.length } : st(ctx);
      if (w.finished && def.doneHtml) return `<div class="k-wiz" data-k-wiz="${esc(def.key)}">${def.doneHtml(w.ans, ctx)}</div>`;
      const step = def.steps[Math.min(w.i, def.steps.length - 1)];
      const ok = step.ok ? step.ok(w.ans, ctx) : true;
      const label = def.nextLabel ? def.nextLabel(w.i, w.ans, ctx) : w.i === def.steps.length - 1 ? def.lastLabel || t("kit.continue") : t("kit.continue");
      return `<div class="k-wiz" data-k-wiz="${esc(def.key)}"><div class="k-wiz-top">${w.i > 0 ? `<button type="button" class="k-back" data-k-back aria-label="${esc(t("kit.back"))}">‹</button>` : `<span class="k-back-sp"></span>`}${progress(w.i + 1, def.steps.length)}<span class="k-count">${esc(t("kit.step", { n: w.i + 1, total: def.steps.length }))}</span></div>
        <div class="k-wiz-body">${step.html(w.ans, ctx)}</div>${step.noNext ? "" : next(label, ok, { skip: step.skip })}</div>`;
    }
    function mount(root, ctx) {
      // Looked up on every event, so a reset() (e.g. "Edit brief") starts clean without a full re-render.
      const cur = () => st(ctx);
      const redraw = () => {
        const host = root.querySelector(`[data-k-wiz="${def.key}"]`);
        if (host) host.outerHTML = render(ctx);
      };
      if (root.dataset.kWizBound === def.key) return;
      root.dataset.kWizBound = def.key;
      root.addEventListener("click", (e) => {
        const box = e.target.closest(`[data-k-wiz="${def.key}"]`);
        if (!box) return;
        const pick = e.target.closest("[data-k-pick]");
        if (pick) {
          const k = pick.dataset.kPick, v = pick.dataset.v;
          if (pick.dataset.multi === "1") {
            const set = new Set(cur().ans[k] || []);
            set.has(v) ? set.delete(v) : set.add(v);
            cur().ans[k] = [...set];
          } else cur().ans[k] = v;
          return redraw();
        }
        if (e.target.closest("[data-k-back]")) {
          cur().i = Math.max(0, cur().i - 1);
          return redraw();
        }
        if (e.target.closest("[data-k-skip]")) {
          const step = def.steps[cur().i];
          if (step.onSkip) step.onSkip(cur().ans, ctx);
          return advance();
        }
        if (e.target.closest("[data-k-next]")) {
          const step = def.steps[cur().i];
          if (step.ok && !step.ok(cur().ans, ctx)) return;
          if (step.onNext) step.onNext(cur().ans, ctx);
          return advance();
        }
        const act = e.target.closest("[data-k-act]");
        if (act && def.act) {
          def.act(act.dataset.kAct, act.dataset, cur().ans, ctx);
          return redraw();
        }
      });
      root.addEventListener("input", (e) => {
        const r = e.target.closest("[data-k-range]");
        if (r && root.contains(r)) {
          cur().ans[r.dataset.kRange] = +r.value;
          const box = r.closest(".k-ruler");
          const step = def.steps[cur().i];
          // update only the number while dragging; the full redraw happens on change
          if (box && step.fmt?.[r.dataset.kRange]) box.querySelector(".k-rv").textContent = step.fmt[r.dataset.kRange](+r.value, cur().ans);
          return;
        }
        const f = e.target.closest("[data-k-field]");
        if (f && root.contains(f)) cur().ans[f.dataset.kField] = f.value;
      });
      root.addEventListener("change", (e) => {
        if (e.target.closest("[data-k-range], [data-k-field]")) redraw();
      });
      function advance() {
        if (cur().i < def.steps.length - 1) {
          cur().i += 1;
          return redraw();
        }
        cur().finished = true;
        def.finish(cur().ans, ctx);
        redraw();
      }
    }
    return { render, mount, reset: () => delete WIZ[def.key], state: () => WIZ[def.key] };
  }

  // ---------- Evra in the app: the same conversation as X, each message tagged with where it was sent ----------
  function chatHtml(ctx, who) {
    const s = ctx.state;
    const thread = s.threads[who];
    const D = EV.DATA;
    const msgs = thread.map((m) => {
      if (m.from === "system") return `<li class="k-sys">${esc(m.text)}</li>`;
      const mine = m.from === who;
      const L = m.link ? EV.link(m.link) : null;
      return `<li class="k-msg ${mine ? "k-me" : "k-them"}">${mine ? "" : `<span class="k-msg-av">${EV.evi(26)}</span>`}<div class="k-msg-col"><div class="k-bubble">${esc(m.text).replace(/\n/g, "<br>")}</div>${L ? card(L) : ""}<span class="k-meta">${esc(EV.when(m.day, m.time))} · <span class="k-chtag k-chtag--${esc(m.ch || "x")}">${esc(t("kit.ch.label", { ch: t(`kit.ch.${m.ch || "x"}`) }))}</span></span></div></li>`;
    }).join("");
    const chipsList = EV.engine.chips(s, who).filter((c) => c.length < 60);
    return `<div class="k-chat" data-k-chat="${esc(who)}"><div class="k-chat-head">${EV.evi(34)}<div><strong>Evra</strong><span class="a-tiny a-muted">EVRA's AI · one conversation on X and in the app</span></div></div>
      <ol class="k-thread" aria-live="polite">${msgs || `<li class="k-sys">${esc(t("kit.chat.empty"))}</li>`}</ol>
      <div class="k-chat-foot">${chipsList.length ? `<div class="k-qr">${chipsList.map((c) => `<button type="button" class="k-chip" data-k-say="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
      <form class="k-compose" data-k-compose><input class="a-input" name="m" placeholder="${esc(t("kit.chat.ph"))}" aria-label="${esc(t("kit.chat.ph"))}" autocomplete="off"><button type="submit" class="a-btn a-btn--violet">${esc(t("kit.chat.send"))}</button></form></div></div>`;
  }
  function chatMount(root, ctx, who) {
    const th = root.querySelector(".k-thread");
    if (th) th.scrollTop = th.scrollHeight;
    const frame = root.closest(".ev-frame");
    if (frame) frame.scrollTop = frame.scrollHeight;
    root.querySelectorAll("[data-k-say]").forEach((b) => b.addEventListener("click", () => ctx.dispatch({ t: "dm", who, text: b.dataset.kSay, ch: "app" })));
    root.querySelector("[data-k-compose]")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = e.target.m.value.trim();
      if (v) ctx.dispatch({ t: "dm", who, text: v, ch: "app" });
    });
  }

  // Link cards and edge previews work anywhere (app screens, link pages, the X app).
  document.addEventListener("click", (e) => {
    const lc = e.target.closest?.("[data-k-link]");
    if (lc && !document.body.classList.contains("inspect-on")) {
      e.preventDefault();
      const inX = lc.closest(".x-app, [data-x-who]");
      return EV.openLink(lc.dataset.kLink, { from: inX ? `x-${inX.dataset.xWho || "creator"}` : "app" });
    }
    const pv = e.target.closest?.("[data-k-preview]");
    if (pv) {
      PREVIEW[pv.dataset.id] = pv.dataset.kPreview;
      EV.emit("state", EV.state()); // re-render whatever shows the page
    }
    const bc = e.target.closest?.("[data-k-backchat]");
    if (bc) {
      const sheet = bc.closest(".lab-sheet");
      sheet?.querySelector("[data-sheet-close]")?.click();
    }
  });

  // ---------- What Evra knows: Always remember (the must-follow context) and Chats (every message, every channel) ----------
  EV.copy.add({
    "kit.mem.h": "Always remember", "kit.mem.sub": "Evra follows these in every chat, on X and in the app. Each one says where it came from.",
    "kit.mem.empty": "Nothing yet. Evra only keeps what you tell it, and asks before saving anything new.",
    "kit.mem.add": "Add something Evra should always follow", "kit.mem.addBtn": "Add", "kit.mem.del": "Remove",
    "kit.mem.from": "From {src} · {when}",
    "kit.chats.h": "Chats", "kit.chats.sub": "One conversation with Evra, wherever it happened. {n} messages.", "kit.chats.filter": "Show",
    "kit.chats.all": "All", "kit.chats.x": "On X", "kit.chats.app": "In the app",
  });
  const MEMF = {};
  function memoryHtml(ctx, who) {
    const mem = ctx.state[who].memory || [];
    const th = ctx.state.threads[who];
    const f = MEMF[who] || "all";
    const shown = th.filter((m) => m.from !== "system" && (f === "all" || m.ch === f));
    return `<section class="a-card"><h2 class="a-h2">${esc(t("kit.mem.h"))}</h2><p class="a-small a-muted" style="margin:0">${esc(t("kit.mem.sub"))}</p>
      ${mem.length ? `<ul class="a-list">${mem.map((x) => `<li><span><strong>${esc(x.text)}</strong><br><span class="a-tiny a-muted">${esc(t("kit.mem.from", { src: x.src, when: EV.when(x.day, x.time) }))}</span></span><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-k-memdel="${esc(x.id)}">${esc(t("kit.mem.del"))}</button></li>`).join("")}</ul>` : `<p class="a-empty">${EV.evi(36)}<span>${esc(t("kit.mem.empty"))}</span></p>`}
      <form class="k-compose" data-k-memadd><input class="a-input" name="m" placeholder="${esc(t("kit.mem.add"))}" aria-label="${esc(t("kit.mem.add"))}"><button type="submit" class="a-btn a-btn--ghost">${esc(t("kit.mem.addBtn"))}</button></form></section>
      <section class="a-card"><div class="a-spread"><h2 class="a-h2">${esc(t("kit.chats.h"))}</h2><span class="k-chips" role="group" aria-label="${esc(t("kit.chats.filter"))}">${["all", "x", "app"].map((k) => `<button type="button" class="k-chip" data-k-memf="${k}" aria-pressed="${f === k}">${esc(t(`kit.chats.${k}`))}</button>`).join("")}</span></div>
      <p class="a-small a-muted" style="margin:0">${esc(t("kit.chats.sub", { n: shown.length }))}</p>
      <ol class="k-thread" style="max-height:360px">${shown.map((m) => `<li class="k-msg ${m.from === who ? "k-me" : "k-them"}"><div class="k-msg-col"><div class="k-bubble">${esc(m.text).replace(/\n/g, "<br>")}</div><span class="k-meta">${esc(EV.when(m.day, m.time))} · <span class="k-chtag k-chtag--${esc(m.ch || "x")}">${esc(t("kit.ch.label", { ch: t(`kit.ch.${m.ch || "x"}`) }))}</span></span></div></li>`).join("")}</ol></section>`;
  }
  function memoryMount(root, ctx, who) {
    root.querySelector("[data-k-memadd]")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = e.target.m.value.trim();
      if (v) ctx.dispatch({ t: "web", a: "mem_add", data: { who, text: v, ch: "app" } });
    });
    root.querySelectorAll("[data-k-memdel]").forEach((b) => b.addEventListener("click", () => ctx.dispatch({ t: "web", a: "mem_del", data: { who, id: b.dataset.kMemdel } })));
    root.querySelectorAll("[data-k-memf]").forEach((b) => b.addEventListener("click", () => {
      MEMF[who] = b.dataset.kMemf;
      EV.emit("state", EV.state());
    }));
  }

  Object.assign(EV.kit, {
    memory: { html: memoryHtml, mount: memoryMount },
    progress, q, options, chips, ruler, next, done, facts, notes, info, pill, linkTop, edge, previewBar, preview: (id) => PREVIEW[id] || "normal",
    planBar, partsFromTerms, ring, spark, card, wizard, chat: { html: chatHtml, mount: chatMount },
  });
})();
