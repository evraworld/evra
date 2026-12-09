// The EVRA app inside an emulator frame: top bar, side nav on web, tab bar on phones, and a tiny router.
// Screens register themselves with EV.screens.register(...) in app/*.js; the shell never knows their insides.
window.EV = window.EV || {};
(function () {
  "use strict";
  const ROLE_HOME = { creator: "creator/home", brand: "brand/home", ops: "ops/overview", site: "site/home" };
  const ROLE_LABEL = { creator: "Sara · creator", brand: "Glow Co. · brand", ops: "EVRA ops · owners and developers only", site: "evra.world · website (parked)" };

  // The top bar's "+ New" menu (Page Flows F5) and account menu (PB6). Copy IDs app.s.*.
  EV.copy.add({
    "app.s.new": "+ New",
    "app.s.new.request": "Request a payment", "app.s.new.request.hint": "A link a brand opens to lock the money.",
    "app.s.new.pitch": "Pitch a brand", "app.s.new.pitch.hint": "Pick a brand and @evra drafts the pitch for your yes.",
    "app.s.new.brief": "Post a brief", "app.s.new.brief.hint": "About 4 taps. Only approved posts are charged.",
    "app.s.new.invite": "Invite creators", "app.s.new.invite.hint": "The top 5 matches for your brief.",
    "app.s.acct": "Account",
    "app.s.acct.kit": "Your media kit", "app.s.acct.settings": "Settings", "app.s.acct.team": "Team and limits", "app.s.acct.coverage": "Plan coverage",
    "app.s.acct.money.creator": "Showing money in {cur}",
    "app.s.acct.display": "Language, money and text size", "app.s.acct.money.brand": "Showing money in AED, with US$ for reference",
    "app.s.acct.text": "Larger text", "app.s.acct.signout": "Sign out", "app.s.acct.signedIn": "Prototype: you stay signed in.",
  });
  const ACCOUNT = {
    creator: { initials: "SK", name: "Sara Khan", sub: "@sara_creates · signed in with X", money: "app.s.acct.money.creator", items: [["kit", "app.s.acct.kit"], ["creator/settings", "app.s.acct.settings"]] },
    brand: { initials: "GC", name: "Glow Co. · Layla", sub: "layla@glowco.example", money: "app.s.acct.money.brand", items: [["brand/team", "app.s.acct.team"]] },
    ops: { initials: "EV", name: "EVRA ops", sub: "@fahmin", money: null, items: [["ops/coverage", "app.s.acct.coverage"]] },
  };
  const NEW = {
    creator: [["creator/request", "request"], ["creator/brands", "pitch"]],
    brand: [["brand/briefs", "brief"], ["brand/creators", "invite"]],
  };
  function topMenus(inst) {
    const a = ACCOUNT[inst.role];
    const n = NEW[inst.role];
    const pop = (html) => `<div class="a-card a-pop" role="menu">${html}</div>`;
    return `<span class="a-row" style="position:relative;flex-wrap:nowrap">
      ${n ? `<button type="button" class="a-btn a-btn--sm" data-menu="new" aria-haspopup="menu" aria-expanded="${inst.menu === "new"}">${EV.esc(EV.t("app.s.new"))}</button>` : ""}
      ${a ? `<button type="button" class="a-avatar a-acct" data-menu="acct" aria-haspopup="menu" aria-expanded="${inst.menu === "acct"}" aria-label="${EV.esc(EV.t("app.s.acct"))}">${a.initials}</button>` : ""}
      ${inst.menu === "new" && n ? pop(`${n.map(([route, k]) => `<button type="button" role="menuitem" class="a-pop-item" data-route="${route}"><strong>${EV.esc(EV.t(`app.s.new.${k}`))}</strong><span class="a-tiny a-muted">${EV.esc(EV.t(`app.s.new.${k}.hint`))}</span></button>`).join("")}${EV.tag("F5")}`) : ""}
      ${inst.menu === "acct" && a ? pop(`<div><strong>${EV.esc(a.name)}</strong><div class="a-tiny a-muted">${EV.esc(a.sub)}</div></div>
        ${a.items.map(([to, k]) => `<button type="button" role="menuitem" class="a-pop-item" ${to.includes("/") ? `data-route="${to}"` : `data-acct-link="${to}"`}>${EV.esc(EV.t(k))}</button>`).join("")}
        ${a.money ? `<p class="a-tiny a-muted" style="margin:0">${EV.esc(EV.t(a.money, { cur: EV.creatorApp?.cur?.() || "INR" }))}</p>` : ""}
        ${inst.role === "creator"
          ? `<button type="button" role="menuitem" class="a-pop-item" data-route="creator/settings">${EV.esc(EV.t("app.s.acct.display"))}</button>` // the creator's own Settings owns these, so the menu points there
          : `<label class="a-check a-small"><input type="checkbox" data-text-lg ${inst.textLg ? "checked" : ""}> ${EV.esc(EV.t("app.s.acct.text"))}</label>`}
        <button type="button" role="menuitem" class="a-pop-item" data-signout>${EV.esc(EV.t("app.s.acct.signout"))}</button>${EV.tag("PB6")}`) : ""}
    </span>`;
  }

  function ctxFor(inst) {
    return {
      state: EV.state(), settings: EV.settings(), frame: inst.frame, role: inst.role, route: inst.route,
      go: (r) => inst.go(r), dispatch: EV.dispatch, t: EV.t, money: EV.money, esc: EV.esc, tag: EV.tag,
      inspect: EV.inspect, openLink: EV.openLink, toast: (msg) => inst.toast(msg),
    };
  }

  // A screen can lock itself (decision 10: modules open after the first approved deal).
  function lockedReason(def, ctx) {
    try {
      return def.locked ? def.locked(ctx) : null;
    } catch {
      return null;
    }
  }

  function navHtml(inst, ctx) {
    const screens = EV.screens.list(inst.role).filter((s) => s.nav !== false);
    const groups = {};
    for (const s of screens) (groups[s.section || ""] = groups[s.section || ""] || []).push(s);
    return `<nav class="a-nav" aria-label="EVRA">${Object.entries(groups).map(([g, list]) => `${g ? `<div class="grp">${EV.esc(g)}</div>` : ""}${list.map((s) => `<button type="button" data-route="${s.id}" ${s.id === inst.route ? 'aria-current="page"' : ""}><span class="ic" aria-hidden="true">${s.icon || "•"}</span>${EV.esc(s.title)}${lockedReason(s, ctx) ? '<span class="lock" title="Opens after the first approved deal">🔒</span>' : ""}</button>`).join("")}`).join("")}</nav>`;
  }

  function tabsHtml(inst) {
    const tabs = EV.screens.list(inst.role).filter((s) => s.tab).sort((a, b) => a.tab - b.tab).slice(0, 4);
    const more = `${inst.role}/more`;
    return `<nav class="a-tabbar" aria-label="EVRA">${tabs.map((s) => `<button type="button" data-route="${s.id}" ${s.id === inst.route ? 'aria-current="page"' : ""}><span class="ic" aria-hidden="true">${s.icon || "•"}</span>${EV.esc(s.short || s.title)}</button>`).join("")}<button type="button" data-route="${more}" ${inst.route === more ? 'aria-current="page"' : ""}><span class="ic" aria-hidden="true">◉</span>You</button></nav>`;
  }

  function moreHtml(inst, ctx) {
    const screens = EV.screens.list(inst.role).filter((s) => s.nav !== false);
    return `<h1 class="a-h1">You</h1><p class="a-lead">What Evra knows, your accounts, notifications and settings, plus every other screen.</p><div class="a-card a-card--flat">${navHtml({ ...inst, route: "" }, ctx)}</div>`;
  }

  EV.app = {
    ROLE_HOME,
    // Mount the EVRA app into `el`. Returns a controller the lab uses to switch role or route.
    mount(el, { role = "creator", frame = "phone", route } = {}) {
      const inst = {
        el, role, frame, route: route || ROLE_HOME[role], toastMsg: null, toastTimer: null,
        go(r) {
          if (!r) return;
          if (r.startsWith("public/")) return EV.openLink(r.slice(7), { from: "app", route: r });
          const role2 = r.split("/")[0];
          if (ROLE_HOME[role2]) inst.role = role2;
          inst.route = r;
          inst.menu = null;
          inst.render(true);
          EV.emit("route", { frame: inst.frame, route: r });
        },
        setRole(r) {
          inst.role = r;
          inst.route = ROLE_HOME[r];
          inst.render(true);
        },
        toast(msg) {
          inst.toastMsg = msg;
          clearTimeout(inst.toastTimer);
          inst.render();
          inst.toastTimer = setTimeout(() => {
            inst.toastMsg = null;
            inst.render();
          }, 2600);
        },
        render(resetScroll = false) {
          const ctx = ctxFor(inst);
          const frameEl = inst.el.querySelector(".ev-frame");
          const keep = frameEl && !resetScroll ? frameEl.scrollTop : 0;
          const isMore = inst.route.endsWith("/more");
          const def = EV.screens.get(inst.route) || (!isMore && EV.screens.get(ROLE_HOME[inst.role]));
          if (!def && !isMore) inst.route = ROLE_HOME[inst.role];
          const reason = def ? lockedReason(def, ctx) : null;
          let body;
          try {
            body = isMore ? moreHtml(inst, ctx) : !def ? `<div class="a-note a-note--warn">The screen <code>${EV.esc(inst.route)}</code> isn't built yet.</div>` : reason ?`<div class="a-card a-empty"><div style="font-size:30px">🔒</div><strong>${EV.esc(def.title)} opens after your first approved deal</strong><span class="a-small">${EV.esc(reason)}</span>${EV.tag("G6.8")}</div>` : def.render(ctx);
          } catch (err) {
            body = `<div class="a-note a-note--bad"><strong>This screen failed to render.</strong><br><code>${EV.esc(err.message)}</code></div>`;
            console.error(err);
          }
          inst.el.innerHTML = `<div class="ev-frame" data-role="${inst.role}"${inst.textLg ? ' data-text="lg"' : ""}><div class="a-shell">
            <header class="a-top"><span class="a-logo a-row" style="gap:6px;flex-wrap:nowrap">${EV.evi(22)}EVRA</span><span class="a-small a-muted a-top-role">${EV.esc(ROLE_LABEL[inst.role])}</span>${topMenus(inst)}</header>
            <div class="a-body"><aside class="a-side">${navHtml(inst, ctx)}</aside><main class="a-page" data-screen="${EV.esc(inst.route)}">${body}</main></div>
            ${tabsHtml(inst)}
            ${inst.toastMsg ? `<div class="a-toast" role="status">${EV.esc(inst.toastMsg)}</div>` : ""}
          </div></div>`;
          const page = inst.el.querySelector(".a-page");
          if (def?.mount && !reason && !isMore) {
            try {
              def.mount(page, ctx);
            } catch (err) {
              console.error(err);
            }
          }
          const f = inst.el.querySelector(".ev-frame");
          if (f) f.scrollTop = keep;
        },
      };
      el.addEventListener("click", (e) => {
        const m = e.target.closest("[data-menu]");
        if (m && el.contains(m)) {
          inst.menu = inst.menu === m.dataset.menu ? null : m.dataset.menu;
          return inst.render();
        }
        const ol = e.target.closest("[data-acct-link]"); // not data-open-link: the lab handles that one itself
        if (ol) {
          inst.menu = null;
          inst.render();
          return EV.openLink(ol.dataset.acctLink, { from: "app" });
        }
        if (e.target.closest("[data-signout]")) {
          inst.menu = null;
          return inst.toast(EV.t("app.s.acct.signedIn"));
        }
        if (inst.menu && !e.target.closest(".a-pop")) {
          inst.menu = null;
          inst.render();
        }
        const r = e.target.closest("[data-route]");
        if (r && el.contains(r)) {
          e.preventDefault();
          inst.go(r.dataset.route);
        }
      });
      el.addEventListener("change", (e) => {
        if (!e.target.matches("[data-text-lg]")) return;
        inst.textLg = e.target.checked;
        inst.render();
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && inst.menu) {
          const which = inst.menu;
          inst.menu = null;
          inst.render();
          el.querySelector(`[data-menu="${which}"]`)?.focus();
        }
      });
      EV.on("state", () => inst.render());
      EV.on("settings", () => inst.render());
      inst.render(true);
      return inst;
    },
  };
})();
