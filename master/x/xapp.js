// The fake X app: Sara's and Glow Co.'s DMs with the @evra bot, on a phone (inbox, chat, profile) or in a web
// window (conversation list + open chat). Every bot line comes from the engine's state; this file only adds X's own
// chrome, the @evra profile and two read-only decoy chats per account, all as x.* copy IDs.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const esc = EV.esc;
  const t = EV.t;

  EV.copy.add(
    {
      "x.inbox.title": "Messages",
      "x.inbox.you": "You: {text}",
      "x.inbox.empty": "No messages yet",
      "x.unread": "{n} unread",
      "x.signedIn": "Signed in as {name}",
      "x.automated": "Automated",
      "x.runBy": "run by @{handle}",
      "x.back": "Back",
      "x.log": "Messages with {name}",
      "x.chips": "Suggested replies",
      "x.composer.label": "Message {name}",
      "x.composer.placeholder": "Start a new message",
      "x.send": "Send",
      "x.inspect": "Inspect message {id}",
      "x.notify.now": "now",
      "x.profile.message": "Message",
      "x.profile.prefill": "rate",
      "x.profile.pinned": "Pinned",
      "x.profile.post": "Reply \"in\" and EVRA's bot will DM you. Three quick questions, then what creators like you get paid for a Reel.",
      "x.profile.replyingTo": "Replying to @{handle}",
      "x.profile.reply1": "in",
      "x.profile.reply2": "in. Tech reviews, Bengaluru",
      "x.profile.reply3": "in!",
      "x.decoy.readonly": "Demo chat: replies are off in this prototype.",
      "x.d.priya.name": "Priya · Spice Route",
      "x.d.priya.1": "Hi Sara! Loved your monsoon skincare Reel. We're launching a masala chai range in November. Open to a collab?",
      "x.d.priya.2": "Hi Priya, thank you! What did you have in mind?",
      "x.d.priya.3": "One Reel and two Stories. Can I send you the brief here?",
      "x.d.scam.name": "Brand Collab Manager ✓",
      "x.d.scam.1": "Congratulations Sara! You've been selected for a paid collab with a top beauty brand.",
      "x.d.scam.2": "To confirm your slot, pay a ₹2,000 registration fee today. Offer valid for 24 hours only.",
      "x.d.agency.name": "Ravi · Bright Reach Agency",
      "x.d.agency.1": "Hi Layla! We run creator campaigns across India and the Gulf. Retainers start at AED 9,000 a month. Free for a call this week?",
      "x.d.supplier.name": "Nadia · PackRight Supplies",
      "x.d.supplier.1": "Your 2,000 SPF tubes ship on Monday. I'll send tracking once they leave the warehouse.",
      "x.d.supplier.2": "Great, thanks Nadia!",
    },
    {
      "x.automated": { plan: ["X2"], rule: "X's label for automated accounts, next to the person who runs the bot." },
      "x.profile.post": { plan: ["X3"], rule: "The bot DMs only people who asked: a reply \"in\" here, or their own first DM through the DM link." },
      "x.profile.prefill": { plan: ["B1"], rule: "The DM link opens the chat with a fixed phrase ready to send, so no personal data rides in the link." },
      "x.d.scam.2": { rule: "Decoy: the pay-to-join DM creators already get. EVRA never asks a creator for money." },
    },
  );

  const ME = {
    creator: { name: D.creator.name, tint: "#f9c6d8" },
    brand: { name: D.brand.name, tint: "#fbe3a6" },
  };
  // Read-only chats so each inbox looks lived in: [who sent it, minutes since midnight]; the text is x.d.<id>.<n>.
  const DECOYS = {
    creator: [
      { id: "priya", handle: "priya_spiceroute", tint: "#ffd8b0", day: -1, msgs: [["them", 1082], ["me", 1090], ["them", 1092]] },
      { id: "scam", handle: "brandcollab_mgr", tint: "#d5dde3", day: -2, msgs: [["them", 580], ["them", 581]] },
    ],
    brand: [
      { id: "agency", handle: "brightreach_ravi", tint: "#cdeccf", day: -1, msgs: [["them", 965]] },
      { id: "supplier", handle: "packright_nadia", tint: "#ddd3f0", day: -3, msgs: [["them", 680], ["me", 694]] },
    ],
  };
  const TINTS = ["#ffe0b2", "#cfe3fb", "#f8bbd0"];
  const svg = (d, fill = true) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}/></svg>`;
  const ICON = {
    back: svg("M20 11H7.41l5.3-5.29-1.42-1.42L3.59 12l7.7 7.71 1.42-1.42L7.41 13H20z"),
    send: svg("M2.6 3.3 21.4 12 2.6 20.7l1.9-7.2L13.5 12l-9-1.5z"),
    bot: svg("M12 3v3M6 7h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 12h.01M15 12h.01M9.5 15.5h5", false),
    pin: svg("M15 3l6 6-3 1-4 4 1 5-2 1-4-5-5 5-1-1 5-5-5-4 1-2 5 1 4-4z"),
  };
  const DOTS = '<span class="x-dots" aria-hidden="true"><i></i><i></i><i></i></span>';

  // ---------- small pieces ----------
  const S = () => EV.state() || EV.engine.init(EV.settings());
  // "10:05" for today's messages, "28 Oct" for older ones (from the story clock).
  const short = (s, day, min) => (day === s.day ? EV.when(day, min).slice(-5) : EV.when(day, min).split(", ")[0].replace(/^\w+ /, ""));
  const lastOwn = (th, who) => th.map((m) => m.from).lastIndexOf(who);
  const linkify = (text) => String(text).split(/(https?:\/\/\S+)/).map((p, i) => (i % 2 ? `<span class="x-url">${esc(p)}</span>` : esc(p))).join("");
  const av = (name, tint, cls = "", label = "") => `<span class="x-av${cls ? ` ${cls}` : ""}" style="--av:${esc(tint)}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${esc(EV.initials(name.split(" · ")[0]))}</span>`;
  const evraAv = (cls = "") => `<span class="x-av x-av--evra${cls ? ` ${cls}` : ""}" aria-hidden="true">${EV.evi(40, "")}</span>`;
  const autoLabel = () => `<span class="x-auto">${ICON.bot}${esc(t("x.automated"))}</span>`;
  const autoIcon = () => `<span class="x-auto-ic" title="${esc(t("x.automated"))}">${ICON.bot}<span class="sr">${esc(t("x.automated"))}</span></span>`;
  const runBy = () => esc(t("x.runBy", { handle: D.bot.runBy }));
  const backBtn = (focus) => `<button type="button" class="x-icon-btn" data-xa="back" aria-label="${esc(t("x.back"))}"${focus ? " data-focus" : ""}>${ICON.back}</button>`;
  const info = (id) => `<button type="button" class="x-info" data-xa="inspect" data-v="${esc(id)}" aria-label="${esc(t("x.inspect", { id }))}" title="${esc(t("x.inspect", { id }))}">ⓘ</button>`;

  // ---------- the chat ----------
  // Link cards share the kit's design (EV.kit.card); its click handler opens them in this account's phone via data-x-who on the root.
  const card = (L) => EV.kit.card(L).replace('class="k-card"', `class="k-card x-kcard" data-link="${esc(L.id)}"`);
  // X shows only what was sent on X; messages sent in the app live in the app's Evra tab.
  const onX = (th) => th.filter((m) => m.ch !== "app");

  // anim: { [msg id]: start in ms } for messages that just arrived; bot messages "type" for 350ms first (CSS).
  function rows(list, who, anim) {
    return list.map((m) => {
      const d = anim ? anim[m.id] : undefined;
      const bot = m.from === "bot";
      const cls = d == null ? "" : bot ? " x-anim x-anim--bot" : " x-anim";
      const st = d == null ? "" : ` style="--d:${d}ms"`;
      if (m.from === "system") return `<div class="x-msg x-msg--sys${cls}"${st}><p class="x-sys" data-msg="${esc(m.id)}">${esc(m.text)}</p>${info(m.id)}</div>`;
      return `<div class="x-msg x-msg--${m.from === who ? "me" : "them"}${cls}"${st}>${d != null && bot ? DOTS : ""}<div class="x-col"><div class="x-bubble" data-msg="${esc(m.id)}">${linkify(m.text)}</div>${m.link ? card(EV.link(m.link)) : ""}<span class="x-time">${esc(EV.when(m.day, m.time))}</span></div>${info(m.id)}</div>`;
    }).join("");
  }
  const chipsHtml = (s, who) => EV.engine.chips(s, who).map((c) => `<button type="button" class="x-chip" data-xa="chip" data-v="${esc(c)}" title="${esc(c)}">${esc(c)}</button>`).join("");
  function composer(v) {
    const id = `x-ta-${v.uid}`;
    const draft = v.drafts[v.who] || "";
    return `<div class="x-compose"><label class="sr" for="${id}">${esc(t("x.composer.label", { name: D.bot.name }))}</label><textarea id="${id}" class="x-ta" rows="1" data-xa="ta" data-focus placeholder="${esc(t("x.composer.placeholder"))}">${esc(draft)}</textarea><button type="button" class="x-send" data-xa="send" aria-label="${esc(t("x.send"))}"${draft.trim() ? "" : " disabled"}>${ICON.send}</button></div>`;
  }
  function threadHtml(s, v, anim) {
    return `<header class="x-top">${v.layout === "phone" ? backBtn() : ""}<button type="button" class="x-who" data-xa="go" data-v="profile">${evraAv("x-av--sm")}<span class="x-who-text"><span class="x-who-name"><span class="x-name">${esc(D.bot.name)}</span>${autoLabel()}</span><span class="x-muted x-small x-ell">@${esc(D.bot.handle)} · ${runBy()}</span></span></button></header>
      <div class="x-scroll" data-scroll="log"><div class="x-intro">${evraAv("x-av--md")}<span class="x-name">${esc(D.bot.name)}</span><span class="x-muted">@${esc(D.bot.handle)}</span><span class="x-autoline">${autoLabel()}<span class="x-muted x-small">${runBy()}</span></span><p class="x-bio">${esc(D.bot.bio)}</p></div>
      <div class="x-log" role="log" aria-live="polite" aria-label="${esc(t("x.log", { name: D.bot.name }))}" data-log>${rows(onX(s.threads[v.who]), v.who, anim)}</div></div>
      <div class="x-foot"><div class="x-chips" role="group" aria-label="${esc(t("x.chips"))}" data-part="chips">${chipsHtml(s, v.who)}</div>${composer(v)}</div>`;
  }

  // ---------- inbox, profile, decoys ----------
  const row = (r) => `<button type="button" class="x-row${r.unread ? " x-row--unread" : ""}" data-xa="go" data-v="${esc(r.v)}"${r.current ? ' aria-current="true"' : ""}${r.focus ? " data-focus" : ""}>${r.av}<span class="x-row-main"><span class="x-row-top"><span class="x-name">${esc(r.name)}</span>${r.auto ? autoIcon() : ""}<span class="x-muted x-ell">@${esc(r.handle)}</span>${r.when ? `<span class="x-muted">· ${esc(r.when)}</span>` : ""}</span><span class="x-row-preview">${esc(r.preview)}</span></span>${r.unread ? `<span class="x-badge"><span aria-hidden="true">${r.unread}</span><span class="sr">${esc(t("x.unread", { n: r.unread }))}</span></span>` : ""}</button>`;
  function listHtml(s, v) {
    const th = onX(s.threads[v.who]);
    const web = v.layout === "web";
    const last = th.filter((m) => m.from !== "system").pop();
    const you = (mine, text) => (mine ? t("x.inbox.you", { text }) : text);
    const out = [row({
      v: "thread", av: evraAv(), name: D.bot.name, auto: true, handle: D.bot.handle,
      when: last ? short(s, last.day, last.time) : "", preview: last ? you(last.from === v.who, last.text) : t("x.inbox.empty"),
      unread: th.slice(v.seen[v.who] || 0).filter((m) => m.from === "bot").length, current: web && (v.view === "thread" || v.view === "profile"), focus: !web,
    })];
    for (const d of DECOYS[v.who]) {
      const name = t(`x.d.${d.id}.name`);
      const [from, min] = d.msgs[d.msgs.length - 1];
      out.push(row({ v: `decoy:${d.id}`, av: av(name, d.tint), name, handle: d.handle, when: short(s, d.day, min), preview: you(from === "me", t(`x.d.${d.id}.${d.msgs.length}`)), current: web && v.view === `decoy:${d.id}` }));
    }
    return out.join("");
  }
  function inboxHtml(s, v) {
    const me = ME[v.who];
    return `<header class="x-top">${av(me.name, me.tint, "x-av--sm", t("x.signedIn", { name: me.name }))}<h2 class="x-top-title">${esc(t("x.inbox.title"))}</h2></header><div class="x-scroll" data-scroll="list"><div data-part="list">${listHtml(s, v)}</div></div>`;
  }
  function profileHtml(s) {
    const post = (avatar, name, handle, day, min, body, auto) => `<article class="x-post">${avatar}<div class="x-post-main"><p class="x-post-head"><span class="x-name">${esc(name)}</span>${auto ? autoIcon() : ""}<span class="x-muted x-ell">@${esc(handle)} · ${esc(short(s, day, min))}</span></p>${body}</div></article>`;
    const replies = D.creators.filter((c) => c.key !== D.creator.key).slice(0, 3)
      .map((c, i) => post(av(c.name, TINTS[i]), c.name, c.handle, -2, 560 + i * 47, `<p class="x-muted x-small">${esc(t("x.profile.replyingTo", { handle: D.bot.handle }))}</p><p>${esc(t(`x.profile.reply${i + 1}`))}</p>`));
    return `<header class="x-top">${backBtn()}<span class="x-top-title">${esc(D.bot.name)}</span></header>
      <div class="x-scroll" data-scroll="profile"><div class="x-cover"></div>
        <div class="x-prof"><div class="x-prof-row">${evraAv("x-av--lg")}<button type="button" class="x-btn" data-xa="message" data-focus>${esc(t("x.profile.message"))}</button></div>
          <h2 class="x-prof-name">${esc(D.bot.name)}</h2><p class="x-muted">@${esc(D.bot.handle)}</p>
          <p class="x-autoline">${autoLabel()}<span class="x-muted x-small">${runBy()}</span></p><p class="x-bio">${esc(D.bot.bio)}</p></div>
        <p class="x-pin">${ICON.pin}${esc(t("x.profile.pinned"))}</p>
        ${post(evraAv(), D.bot.name, D.bot.handle, -2, 540, `<p>${esc(t("x.profile.post"))}</p>`, true)}${replies.join("")}</div>`;
  }
  function decoyHtml(s, v, d) {
    const name = t(`x.d.${d.id}.name`);
    const msgs = d.msgs.map(([from, min], i) => `<div class="x-msg x-msg--${from === "me" ? "me" : "them"}"><div class="x-col"><div class="x-bubble">${esc(t(`x.d.${d.id}.${i + 1}`))}</div><span class="x-time">${esc(EV.when(d.day, min))}</span></div></div>`).join("");
    return `<header class="x-top">${v.layout === "phone" ? backBtn(true) : ""}<span class="x-who x-who--static">${av(name, d.tint, "x-av--sm")}<span class="x-who-text"><span class="x-name">${esc(name)}</span><span class="x-muted x-small x-ell">@${esc(d.handle)}</span></span></span></header><div class="x-scroll" data-scroll="log"><div class="x-log">${msgs}</div></div><p class="x-readonly">${esc(t("x.decoy.readonly"))}</p>`;
  }
  const bannerHtml = (v) => (v.banner == null ? "" : `<button type="button" class="x-banner" data-xa="banner"><span class="x-banner-ic" aria-hidden="true">𝕏</span><span class="x-banner-main"><span class="x-banner-head"><strong>${esc(D.bot.name)}</strong><span class="x-muted">${esc(t("x.notify.now"))}</span></span><span class="x-banner-body">${esc(v.banner)}</span></span></button>`);

  function viewHtml(s, v, anim) {
    if (v.view === "profile") return profileHtml(s);
    const d = String(v.view).startsWith("decoy:") && DECOYS[v.who].find((x) => `decoy:${x.id}` === v.view);
    if (d) return decoyHtml(s, v, d);
    return v.view === "inbox" && v.layout === "phone" ? inboxHtml(s, v) : threadHtml(s, v, anim);
  }
  // The whole app for one account and one view. v = { uid, who, layout, view, seen, drafts, banner }.
  function html(s, v, anim) {
    const me = ME[v.who];
    const body = v.layout === "web"
      ? `<div class="x-web"><div class="x-rail"><span class="x-logo" role="img" aria-label="X">𝕏</span><span class="x-rail-me">${av(me.name, me.tint, "", t("x.signedIn", { name: me.name }))}</span></div>
          <section class="x-listcol" aria-label="${esc(t("x.inbox.title"))}"><header class="x-top"><h2 class="x-top-title">${esc(t("x.inbox.title"))}</h2></header><div class="x-scroll" data-scroll="list"><div data-part="list">${listHtml(s, v)}</div></div></section>
          <section class="x-pane">${viewHtml(s, v, anim)}</section></div>`
      : `<div class="x-view">${viewHtml(s, v, anim)}</div>`;
    return `${body}<div class="x-banner-host" role="status" data-part="banner">${bannerHtml(v)}</div>`;
  }

  // ---------- one mounted X app ----------
  let uid = 0;
  const sig = (m) => (m ? `${m.id}|${m.text}` : "");
  function mount(el, opts = {}) {
    const v = { uid: ++uid, who: opts.who === "brand" ? "brand" : "creator", layout: opts.layout === "web" ? "web" : "phone", view: null, prev: null, seen: { creator: 0, brand: 0 }, drafts: { creator: "", brand: "" }, banner: null, ghost: null, base: null, timer: 0 };
    // Our own root: the lab opens its in-app browser sheet inside `el` too, so never replace el's content.
    const root = document.createElement("div");
    root.className = `x-app x-app--${v.layout}`;
    root.dataset.xWho = v.who;
    el.appendChild(root);
    const q = (sel) => root.querySelector(sel);
    const thread = () => onX(S().threads[v.who]);
    const PART = { chips: () => chipsHtml(S(), v.who), list: () => listHtml(S(), v), banner: () => bannerHtml(v) };

    // Re-render while keeping focus (and the caret) and each scroller's position; chats can jump to the newest message.
    function paint(fn, toBottom) {
      const a = document.activeElement;
      const k = a && a !== root && root.contains(a) && a.dataset && a.dataset.xa ? { xa: a.dataset.xa, v: a.dataset.v, s: a.selectionStart, e: a.selectionEnd } : null;
      const tops = {};
      root.querySelectorAll("[data-scroll]").forEach((n) => (tops[n.dataset.scroll] = n.scrollTop));
      fn();
      root.querySelectorAll("[data-scroll]").forEach((n) => (n.scrollTop = toBottom && n.dataset.scroll === "log" ? n.scrollHeight : tops[n.dataset.scroll] || 0));
      if (!k) return;
      const n = [...root.querySelectorAll("[data-xa]")].find((x) => x.dataset.xa === k.xa && x.dataset.v === k.v);
      if (n && n !== document.activeElement) {
        n.focus({ preventScroll: true });
        if (k.xa === "ta" && k.s != null) n.setSelectionRange(k.s, k.e);
      }
    }
    const render = (anim, toBottom) => paint(() => (root.innerHTML = html(S(), v, anim)), toBottom);
    const refresh = (...names) => names.forEach((n) => root.querySelectorAll(`[data-part="${n}"]`).forEach((p) => (p.innerHTML = PART[n]())));
    const syncSend = () => {
      const b = q('[data-xa="send"]');
      const ta = q('[data-xa="ta"]');
      if (b && ta) b.disabled = !ta.value.trim();
    };

    function setView(view) {
      if (view === "profile" && v.view !== "profile") v.prev = v.view;
      v.view = view;
      if (view === "thread") {
        v.seen[v.who] = thread().length;
        v.banner = null;
        clearTimeout(v.timer);
      }
    }
    // The story was rebuilt (mount, a preset, a step back, another account): nothing in it counts as new.
    function rebase(th) {
      v.base = { who: v.who, len: th.length, sig: sig(th[th.length - 1]) };
      v.seen[v.who] = lastOwn(th, v.who) + 1; // whatever the person already answered, they've read
      v.banner = null;
      clearTimeout(v.timer);
      setView(!th.length ? "profile" : v.view === "thread" ? "thread" : v.layout === "web" ? "thread" : "inbox");
      v.prev = null;
    }
    function go(view, user) {
      if (view !== v.view) {
        setView(view);
        render(null, true);
      }
      const f = user && q("[data-focus]");
      if (f) {
        f.focus();
        if (f.setSelectionRange) f.setSelectionRange(f.value.length, f.value.length);
      }
    }
    const back = () => go(v.view === "profile" && v.prev && v.prev !== "profile" ? v.prev : v.layout === "web" ? "thread" : "inbox", true);
    function message() {
      // The DM link experience: an empty chat opens with "rate" ready to send.
      if (!thread().length && v.who === "creator" && !v.drafts.creator) v.drafts.creator = t("x.profile.prefill");
      go("thread", true);
    }
    function showBanner(text) {
      v.banner = text;
      refresh("banner");
      clearTimeout(v.timer);
      v.timer = setTimeout(() => {
        v.banner = null;
        refresh("banner");
      }, 3000);
    }
    // The lab "types" a step's text into the composer; it stays visible for a moment, then the draft comes back.
    function showGhost(text) {
      const ta = q('[data-xa="ta"]');
      if (!ta) return;
      ta.value = text;
      setTimeout(() => {
        if (ta.value === text) ta.value = v.drafts[v.who];
      }, 400);
    }
    function send(text) {
      const msg = String(text ?? "").trim();
      if (!msg) return;
      v.drafts[v.who] = "";
      const ta = q('[data-xa="ta"]');
      if (ta) ta.value = "";
      EV.emit("userDM");
      EV.dispatch({ t: "dm", who: v.who, text: msg });
      syncSend();
      q('[data-xa="ta"]')?.focus({ preventScroll: true });
    }

    function onState() {
      const th = thread();
      const b = v.base;
      const ghost = v.ghost;
      v.ghost = null;
      const appended = b && b.who === v.who && th.length >= b.len && th.length - b.len <= 8 && sig(th[b.len - 1]) === b.sig;
      if (!appended) {
        rebase(th);
        render(null, true);
      } else {
        const added = th.slice(b.len);
        v.base = { who: v.who, len: th.length, sig: sig(th[th.length - 1]) };
        const before = v.view;
        if (added.some((m) => m.from === v.who)) setView("thread"); // the person just sent this, so their app is on the chat
        else if (v.view === "thread") setView("thread");
        // New messages fade in one after another; when the lab typed the text, it shows in the composer first.
        const anim = {};
        let at = ghost != null ? 400 : 0;
        for (const m of added) {
          anim[m.id] = at;
          at += m.from === "bot" ? 350 : 120;
        }
        const log = before === v.view && q("[data-log]");
        if (log) {
          paint(() => {
            if (added.length) log.insertAdjacentHTML("beforeend", rows(added, v.who, anim));
            refresh("chips", "list");
          }, added.length > 0);
        } else render(anim, before !== v.view);
        const bot = added.filter((m) => m.from === "bot").pop();
        if (bot && v.view !== "thread") showBanner(bot.text);
      }
      if (ghost != null) showGhost(ghost);
    }

    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-xa]");
      if (!btn || btn.dataset.xa === "ta") return;
      // In inspect mode the lab catches clicks on messages and link cards (it listens further up), so don't act on them.
      if (document.body.classList.contains("inspect-on") && e.target.closest("[data-msg], [data-link]")) return;
      const val = btn.dataset.v;
      switch (btn.dataset.xa) {
        case "go": return go(val, true);
        case "back": return back();
        case "message": return message();
        case "chip": return send(val);
        case "send": return send(q('[data-xa="ta"]')?.value);
        case "inspect": return EV.inspect({ kind: "message", id: val });
        case "banner": return go("thread", true);
      }
    });
    root.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.target.dataset?.xa !== "ta") return;
      e.preventDefault();
      send(e.target.value);
    });
    root.addEventListener("input", (e) => {
      if (e.target.dataset?.xa !== "ta") return;
      v.drafts[v.who] = e.target.value;
      syncSend();
    });

    EV.on("state", onState);
    EV.on("focus", ({ who } = {}) => {
      // An empty chat stays on the profile (where people start), unless they're already in the chat.
      if (who === v.who) go(thread().length || v.view === "thread" ? "thread" : "profile");
    });
    EV.on("compose", ({ who, text } = {}) => {
      if (who !== v.who) return;
      v.ghost = String(text ?? "");
      const ta = q('[data-xa="ta"]');
      if (ta) ta.value = v.ghost;
    });

    rebase(thread());
    render(null, true);
    return {
      setWho(who) {
        if ((who !== "creator" && who !== "brand") || who === v.who) return;
        v.who = who;
        root.dataset.xWho = who;
        v.ghost = null;
        rebase(thread());
        render(null, true);
      },
    };
  }

  EV.x = {
    mount,
    // Pure render for tests and tools: the X app's HTML for a state, an account and a view.
    html: (state, o = {}) => html(state, { uid: 0, who: "creator", layout: "phone", view: "thread", seen: { creator: 0, brand: 0 }, drafts: { creator: "", brand: "" }, banner: null, ...o }, o.anim),
  };
})();
