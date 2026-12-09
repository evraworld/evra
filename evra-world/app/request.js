// Page Flows F5: "+ New" → Request a payment, in three steps (What → Message → Share).
// Sara builds a link a brand opens to lock the money; the card beside it shows exactly what the brand will see.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const esc = EV.esc;
  const T = (id, v) => esc(EV.t(id, v));
  const RC = D.creator.rateCard;
  const R = { step: 0, brand: "glow", reels: 1, stories: 3, postBy: "2026-11-07", plan: "approval", upPct: D.pay.upfrontPct, kpiPct: D.pay.kpiPct, target: D.pay.kpiTarget, days: D.pay.kpiDays, short: false, text: null, status: "" };
  const STEPS = ["what", "message", "share"];
  const LINK = "https://evra.world/f/r8Tq2mX"; // demo token
  // The choices a brand can be offered (engine v4's plans). Only these values are ever kept.
  const CHOICES = { upPct: [10, 20, 30, 40, 50], kpiPct: [25, 50], target: [1000, 3000, 5000, 10000], days: [7, 14, 30] };

  EV.copy.add({
    "app.c.req.h1": "Request a payment",
    "app.c.req.lead": "A link the brand opens to lock the money. You post once it's locked, and you're paid as the parts are released.",
    "app.c.req.what": "What", "app.c.req.message": "Message", "app.c.req.share": "Share",
    "app.c.req.who": "Who's it for? (optional)", "app.c.req.anyone": "Anyone with the link",
    "app.c.req.reels": "Reels", "app.c.req.stories": "Stories", "app.c.req.each": "{price} each",
    "app.c.req.less": "One less: {item}", "app.c.req.more": "One more: {item}",
    "app.c.req.postBy": "Post by",
    "app.c.req.youGet": "You get {amount}. {brand} pays EVRA's 5% on top, so nothing comes out of yours.",
    "app.c.req.none": "Add at least one Reel or Story.",
    "app.c.req.next": "Next", "app.c.req.back": "Back", "app.c.req.done": "Done",
    // How should they pay? All on approval, part upfront, or part at a likes goal.
    "app.c.req.plan": "How should they pay?",
    "app.c.req.plan.approval": "All on approval", "app.c.req.planHint.approval": "Paid in full when they approve your post.",
    "app.c.req.plan.upfront": "Part upfront", "app.c.req.planHint.upfront": "A share is yours as soon as they lock the money. The rest on approval.",
    "app.c.req.plan.kpi": "Part at a likes goal", "app.c.req.planHint.kpi": "A share on approval, the rest if the Reel reaches a likes goal.",
    "app.c.req.planNoReel": "A likes goal needs at least one Reel.",
    "app.c.req.upPct": "Upfront share", "app.c.req.kpiPct": "Share at the goal", "app.c.req.target": "Likes goal", "app.c.req.days": "Within",
    "app.c.req.pctV": "{n}%", "app.c.req.likesV": "{n} likes", "app.c.req.daysV": "{n} days of posting",
    "app.c.req.pay.approval": "You pay when you approve the post.",
    "app.c.req.pay.upfront": "{pct}% is released to me when you lock, the rest when you approve the post.",
    "app.c.req.pay.kpi": "{rest}% when you approve the post, and {pct}% if the Reel reaches {target} likes within {days} days.",
    "app.c.req.draftLabel": "Your message, drafted by @evra. Edit anything.",
    "app.c.req.draft.full": "Hi {contact}! My rate for {work} is {amount}, posted by {date}. {pay} Lock the payment with this link and I'll start. Anything not earned comes back to you, and all of it if I don't post.",
    "app.c.req.draft.short": "{work} for {amount}, posted by {date}. {pay} Lock it here and I'll start:",
    "app.c.req.shorter": "Rewrite shorter", "app.c.req.longer": "Use the full draft",
    "app.c.req.link": "Your link", "app.c.req.expires": "Expires in 14 days",
    "app.c.req.copyLink": "Copy link", "app.c.req.copyAll": "Copy message and link",
    "app.c.req.copied": "Copied.", "app.c.req.copyFail": "Couldn't copy here. Select the text and copy it.",
    "app.c.req.sendNote": "Send it the way you already talk to {brand}: an X DM, WhatsApp or email. EVRA never messages a brand for you.",
    "app.c.req.seeH": "What {brand} will see",
    "app.c.req.see.price": "{creator}'s price", "app.c.req.see.fee": "EVRA fee (5%)", "app.c.req.see.total": "You pay",
    "app.c.req.see.pay": "How you pay",
    "app.c.req.see.part.all": "All of it ({amount}) when you approve the post",
    "app.c.req.see.part.upfront": "{pct}% ({amount}) to {creator} when you lock",
    "app.c.req.see.part.approval": "{pct}% ({amount}) when you approve the post",
    "app.c.req.see.part.kpi": "{pct}% ({amount}) if the Reel reaches {target} likes within {days} days of posting",
    "app.c.req.see.kpiNote": "EVRA checks the likes every 6 hours. A missed goal comes back to you.",
    "app.c.req.see.note": "The 5% is charged only on what's released. Money back if there's no post by {date}.",
    "app.c.req.anyBrand": "the brand", "app.c.req.there": "there",
  });

  const brandOf = () => D.brands.find((b) => b.key === R.brand) || null;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const work = () => [R.reels && plural(R.reels, "Reel", "Reels"), R.stories && plural(R.stories, "Story", "Stories")].filter(Boolean).join(" + ");
  const cents = () => R.reels * RC.reel + R.stories * RC.story;
  const mine = (c) => EV.money(c, EV.creatorApp?.cur?.() || "USD"); // the creator's money display (Settings)
  const likes = (n) => Number(n).toLocaleString("en-US");
  const dateLabel = () => new Date(`${R.postBy}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  // A likes goal is on the Reel, so it needs one; anything unknown falls back to "all on approval".
  const plan = () => (R.plan === "kpi" && !R.reels ? "approval" : ["upfront", "kpi"].includes(R.plan) ? R.plan : "approval");
  // The parts the money is released in, rounded as the engine rounds them (core/engine.js buildMilestones).
  function parts() {
    const c = cents(), pl = plan();
    if (pl === "upfront") {
      const up = Math.round((c * R.upPct) / 100);
      return [["upfront", up, R.upPct], ["approval", c - up, 100 - R.upPct]];
    }
    if (pl === "kpi") {
      const k = Math.round((c * R.kpiPct) / 100);
      return [["approval", c - k, 100 - R.kpiPct], ["kpi", k, R.kpiPct]];
    }
    return [["all", c, 100]];
  }
  const vars = () => {
    const b = brandOf(), pl = plan(), pct = pl === "upfront" ? R.upPct : R.kpiPct;
    const base = { brand: b ? b.name : EV.t("app.c.req.anyBrand"), contact: b?.key === "glow" ? D.brand.contact : EV.t("app.c.req.there"), work: work(), amount: mine(cents()), date: dateLabel(), creator: D.creator.first, pct, rest: 100 - pct, target: likes(R.target), days: R.days };
    return { ...base, pay: EV.t(`app.c.req.pay.${pl}`, base) };
  };
  const draft = () => R.text ?? EV.t(R.short ? "app.c.req.draft.short" : "app.c.req.draft.full", vars());

  function stepper(key, label, price) {
    const n = R[key];
    return `<div class="a-spread"><div><strong>${T(label)}</strong><div class="a-tiny a-muted">${T("app.c.req.each", { price: mine(price) })}</div></div>
      <div class="a-row" style="flex-wrap:nowrap"><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-req="less" data-v="${key}" aria-label="${T("app.c.req.less", { item: EV.t(label) })}" ${n ? "" : "disabled"}>−</button><output class="a-h2" style="min-width:2ch;text-align:center" aria-live="polite">${n}</output><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-req="more" data-v="${key}" aria-label="${T("app.c.req.more", { item: EV.t(label) })}" ${n >= 9 ? "disabled" : ""}>+</button></div></div>`;
  }
  const pick = (field, label, fmt) => `<label class="a-label">${T(label)}<select class="a-select" data-req-field="${field}">${CHOICES[field].map((n) => `<option value="${n}" ${R[field] === n ? "selected" : ""}>${T(fmt, { n: field === "target" ? likes(n) : n })}</option>`).join("")}</select></label>`;
  function planHtml() {
    const pl = plan();
    const radio = (k) => `<label class="a-check"><input type="radio" name="req-plan" value="${k}" data-req-field="plan" ${pl === k ? "checked" : ""} ${k === "kpi" && !R.reels ? "disabled" : ""}><span>${T(`app.c.req.plan.${k}`)}<br><span class="a-tiny a-muted">${T(k === "kpi" && !R.reels ? "app.c.req.planNoReel" : `app.c.req.planHint.${k}`)}</span></span></label>`;
    const extra = pl === "upfront" ? pick("upPct", "app.c.req.upPct", "app.c.req.pctV")
      : pl === "kpi" ? `<div class="a-grid" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">${pick("kpiPct", "app.c.req.kpiPct", "app.c.req.pctV")}${pick("target", "app.c.req.target", "app.c.req.likesV")}${pick("days", "app.c.req.days", "app.c.req.daysV")}</div>` : "";
    return `<fieldset class="a-stack" style="border:0;padding:0;margin:0"><legend class="a-label">${T("app.c.req.plan")}</legend>${["approval", "upfront", "kpi"].map(radio).join("")}</fieldset>${extra}`;
  }

  function stepHtml(v) {
    if (R.step === 0) {
      return `<label class="a-label">${T("app.c.req.who")}<select class="a-select" data-req-field="brand"><option value="">${T("app.c.req.anyone")}</option>${D.brands.map((b) => `<option value="${esc(b.key)}" ${b.key === R.brand ? "selected" : ""}>${esc(b.name)} · ${esc(b.city)}</option>`).join("")}</select></label>
        ${stepper("reels", "app.c.req.reels", RC.reel)}${stepper("stories", "app.c.req.stories", RC.story)}
        <label class="a-label">${T("app.c.req.postBy")}<input class="a-input" type="date" data-req-field="postBy" value="${esc(R.postBy)}" min="2026-10-30"></label>
        ${planHtml()}
        ${cents() ? `<p class="a-note a-note--ok" style="margin:0">${T("app.c.req.youGet", v)}</p>` : `<p class="a-note a-note--warn" style="margin:0">${T("app.c.req.none")}</p>`}
        <div class="a-row"><button type="button" class="a-btn" data-req="next" ${cents() ? "" : "disabled"}>${T("app.c.req.next")}</button></div>`;
    }
    if (R.step === 1) {
      return `<label class="a-label">${T("app.c.req.draftLabel")}<textarea class="a-textarea" rows="5" data-req-field="text">${esc(draft())}</textarea></label>
        <div class="a-row"><button type="button" class="a-btn a-btn--ghost a-btn--sm" data-req="draft">${T(R.short ? "app.c.req.longer" : "app.c.req.shorter")}</button></div>
        <div class="a-row"><button type="button" class="a-btn a-btn--ghost" data-req="back">${T("app.c.req.back")}</button><button type="button" class="a-btn" data-req="next">${T("app.c.req.next")}</button></div>`;
    }
    return `<div class="a-stack"><div class="a-spread"><strong>${T("app.c.req.link")}</strong><span class="a-badge a-badge--warn">${T("app.c.req.expires")}</span></div>
        <code class="a-input" style="display:block;overflow-wrap:anywhere;min-height:0">${esc(LINK)}</code></div>
      <div class="a-row"><button type="button" class="a-btn" data-req="copyLink">${T("app.c.req.copyLink")}</button><button type="button" class="a-btn a-btn--ghost" data-req="copyAll">${T("app.c.req.copyAll")}</button></div>
      <p class="a-small" style="margin:0" aria-live="polite">${R.status ? T(R.status) : ""}</p>
      <p class="a-small a-muted" style="margin:0">${T("app.c.req.sendNote", v)}</p>
      <div class="a-row"><button type="button" class="a-btn a-btn--ghost" data-req="back">${T("app.c.req.back")}</button><button type="button" class="a-btn a-btn--violet" data-req="done">${T("app.c.req.done")}</button></div>`;
  }

  function render() {
    const v = vars();
    const fee = Math.floor((cents() * D.deal.feePct) / 100);
    const steps = `<ol class="a-steps" aria-label="Steps">${STEPS.map((k, i) => `<li data-s="${i < R.step ? "done" : i === R.step ? "now" : "todo"}" ${i === R.step ? 'aria-current="step"' : ""}>${T(`app.c.req.${k}`)}</li>`).join("")}</ol>`;
    // The brand sees the schedule in its own currency: each part, its share and what releases it.
    const schedule = parts().map(([k, c, pct]) => `<li>${T(`app.c.req.see.part.${k}`, { ...v, pct, amount: EV.money(c, "AED") })}</li>`).join("");
    const see = `<aside class="a-card a-card--ink" aria-labelledby="req-see"><h2 class="a-h2" id="req-see">${T("app.c.req.seeH", v)}</h2>
      <dl class="a-kv"><dt>${T("app.c.req.see.price", v)}</dt><dd>${esc(EV.money(cents(), "AED"))}</dd><dt>${T("app.c.req.see.fee")}</dt><dd>${esc(EV.money(fee, "AED"))}</dd><dt>${T("app.c.req.see.total")}</dt><dd>${esc(EV.money(cents() + fee, "AED"))}</dd></dl>
      <div class="a-stack" style="gap:4px" aria-live="polite" data-schedule><strong class="a-small">${T("app.c.req.see.pay")}</strong><ul class="a-small" style="margin:0;padding-inline-start:18px;display:grid;gap:4px">${schedule}</ul>${plan() === "kpi" ? `<p class="a-tiny a-muted" style="margin:0">${T("app.c.req.see.kpiNote")}</p>` : ""}</div>
      <p class="a-small a-muted" style="margin:0">${esc(work() || "—")} · ${T("app.c.req.see.note", v)}</p></aside>`;
    return `<header class="a-stack"><h1 class="a-h1">${T("app.c.req.h1")}</h1><p class="a-lead">${T("app.c.req.lead")}</p><div class="a-row">${["F5", "B2", "G4.1", "C10"].map(EV.tag).join(" ")}</div></header>
      <div class="a-grid"><section class="a-card" aria-label="${T(`app.c.req.${STEPS[R.step]}`)}">${steps}${stepHtml(v)}</section>${see}</div>`;
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      R.status = "app.c.req.copied";
    } catch {
      R.status = "app.c.req.copyFail";
    }
  }

  function mount(root, ctx) {
    if (root.style) root.style.zoom = EV.creatorApp?.zoom?.() || ""; // Settings → Text size
    const redraw = (focus) => {
      root.innerHTML = render();
      if (focus) root.querySelector(focus)?.focus();
    };
    root.addEventListener("click", async (e) => {
      const el = e.target.closest("button[data-req]");
      if (!el || el.disabled) return;
      const a = el.dataset.req;
      if (a === "less" || a === "more") R[el.dataset.v] = Math.max(0, Math.min(9, R[el.dataset.v] + (a === "more" ? 1 : -1)));
      else if (a === "next") {
        R.step = Math.min(2, R.step + 1);
        R.status = "";
        if (R.step === 2) ctx.dispatch({ t: "track", name: "payment_request_created", data: { cents: cents(), brand: R.brand || null, plan: plan() } });
      } else if (a === "back") (R.step = Math.max(0, R.step - 1)), (R.status = "");
      else if (a === "draft") (R.short = !R.short), (R.text = null);
      else if (a === "copyLink") await copy(LINK);
      else if (a === "copyAll") await copy(`${draft()} ${LINK}`);
      else if (a === "done") {
        Object.assign(R, { step: 0, text: null, short: false, status: "" });
        return ctx.go("creator/home");
      }
      // The track dispatch above re-renders the whole app; otherwise redraw just this screen.
      if (root.isConnected) redraw(`[data-req="${a}"]${el.dataset.v ? `[data-v="${el.dataset.v}"]` : ""}`);
    });
    root.addEventListener("change", (e) => {
      const f = e.target.dataset.reqField;
      if (!f) return;
      if (CHOICES[f]) {
        const n = Number(e.target.value);
        if (CHOICES[f].includes(n)) R[f] = n; // only the offered values are kept
      } else R[f] = e.target.value;
      if (f !== "text") (R.text = null), redraw(f === "plan" ? `[data-req-field="plan"][value="${plan()}"]` : `[data-req-field="${f}"]`);
    });
    root.addEventListener("input", (e) => {
      if (e.target.dataset.reqField === "text") R.text = e.target.value;
    });
  }

  EV.screens.register("creator/request", { group: "creator", section: "Work", title: "Request a payment", icon: "＋", render, mount, docs: "screen.creator/request" });
  EV.docs.register("screen.creator/request", {
    title: "Request a payment (+ New)",
    body: `<p><strong>What it's for.</strong> Sara already has a brand in mind, outside EVRA's matching. She builds a payment link in three steps and sends it herself. The brand opens it, sees the quote and locks the money, then the deal runs like any other: post, approve, get paid.</p>
<p><strong>What → Message → Share.</strong> Who it's for is optional. Steppers for Reels and Stories use her rate card, and a date sets the deadline. The "You get" box says the brand pays EVRA's 5% on top. @evra drafts the message, with "Rewrite shorter". The last step gives the link, a 14-day expiry and copy buttons. The card beside every step shows exactly what the brand will see: her price, EVRA's 5% and the total, in AED.</p>
<p><strong>How should they pay?</strong> The same three plans a brand can ask for in its brief (engine v4): all on approval; part upfront (10% to 50%, released to her when the brand locks, the rest on approval); or part at a likes goal (25% or 50% of the amount, a goal of 1,000 to 10,000 likes, within 7, 14 or 30 days of posting; the rest on approval). A likes goal needs a Reel. "What the brand will see" lists each part in AED with what releases it, and for a goal says EVRA checks every 6 hours and a missed goal comes back to the brand. The drafted message says the plan in one sentence. Only the offered values are ever kept.</p>
<p><strong>Changed from Page Flows F5.</strong> No QR code and no WhatsApp or email buttons: Sara sends the link herself, because EVRA never messages a brand first. The popover's "Send an offer to a brand" is folded into this flow. The brief-side "+ New" items (Post a brief, Invite creators) live in the brand app's menu.</p>`,
    plan: ["F5", "B2", "G4.1", "C10"],
    rules: ["Creators pay nothing: the brand pays the 5% on top", "EVRA never messages a brand for the creator", "The brand sees the full cost and the whole schedule before anything else", "A likes goal needs a Reel, and a missed goal goes back to the brand"],
  });
})();
