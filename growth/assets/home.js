const root = P.mount({ page: "home", title: "Home", lead: "What Sara and Glow Co. see when they open EVRA: the agent's work, the money and the next step. Made-up data. Use the tabs, the views and the demo shortcut to see each state.", tasks: ["G6"] });

// Home (G6). The live Glow Co. deal follows the shared story (P.state().stage); everything else is made-up sample data.
// The amount agreed in the DMs (Sara may take the first offer); the fee is always 5% of it.
const D = { ...P.DEAL, amountCents: P.state().amountCents ?? P.DEAL.amountCents };
D.feeCents = Math.floor((D.amountCents * 5) / 100);
const inr = (cents) => P.money(cents, "INR");
const aed = (cents) => P.money(cents, "AED");
const STAGE_LABELS = { none: "Not started", offered: "Offer sent", countered: "Countered", agreed: "Deal agreed", locked: "Payment locked", posted: "Post sent", approved: "Approved", paid: "Paid" };

const MATCH_SETS = [
  [
    ["Lumi Skin Lab", "Skincare · Singapore", "Skincare is your niche, and it launches in India this winter."],
    ["Nimbus", "Wellness app · Bengaluru", "Its new skin diary needs creators who explain routines simply."],
    ["Spice Route Foods", "Packaged food · Mumbai", "Diwali gift boxes for Mumbai, where most of your audience lives."],
  ],
  [
    ["Sahara Studio", "Fashion · Abu Dhabi", "Its winter edit pairs outfits with beauty looks for India."],
    ["Brew Bros Coffee", "Café · Dubai", "Opening its first Mumbai café and wants morning-routine Reels."],
    ["Mane Studio", "Haircare · London", "A range made for Indian hair, and your followers are who it's for."],
  ],
  [
    ["Velvet Oud", "Fragrance · Riyadh", "A light day scent launching in India for buyers like your audience."],
    ["Zari Jewels", "Jewellery · Jaipur", "Wedding-season pieces that suit your get-ready Reels."],
    ["Haneul Beauty", "K-beauty · Seoul", "Entering India and looking for a Mumbai skincare voice."],
  ],
];

const MODULES = [
  ["Home", "What @evra did and what's next"],
  ["Deals", "Every deal and its steps"],
  ["Money", "Locked, waiting and paid"],
  ["Studio", "Plan and make your posts"],
  ["Community", "Meet other creators"],
  ["Insights", "What your audience likes"],
];

// A link from the overview (home.html#idea-G6.7) opens the tab and view that show that idea.
const hashIdea = location.hash.match(/^#idea-(G6\.\d)$/)?.[1];
let tab = hashIdea ? (hashIdea === "G6.7" ? "brand" : "creator") : P.store.get("homeTab") === "brand" ? "brand" : "creator";
let view = { "G6.1": "after", "G6.6": "after", "G6.2": "day1" }[hashIdea] ?? null; // null: follow the story
let matchSet = 0;
const matchBack = [];
let showProblem = false;
let showShare = false;
let showLaunch = false;

function render() {
  const key = document.activeElement?.dataset?.k; // data-k marks controls whose focus survives a re-render
  const real = P.state();
  const v = view ?? (real.firstPayout ? "after" : "day1");
  const preview = v === "after" && !P.reached("paid", real);
  const s = preview ? { ...real, stage: "paid", firstPayout: true } : real; // "after her first deal" before the story gets there
  root.innerHTML = `
    <div class="h-bar">
      <div class="h-tabs" role="tablist" aria-label="Whose Home">${tabButton("creator", "Creator: Sara")}${tabButton("brand", "Brand: Glow Co.")}</div>
      <label class="h-shortcut">Demo shortcut
        <select class="p-select" data-act="stage" data-k="stage">${P.STAGES.map((st) => `<option value="${st}"${st === real.stage ? " selected" : ""}>${STAGE_LABELS[st]}</option>`).join("")}</select>
      </label>
    </div>
    <div role="tabpanel" id="h-panel-creator" aria-labelledby="h-tab-creator"${tab === "creator" ? "" : " hidden"}>
      <fieldset class="h-view">
        <legend>Show Sara's Home</legend>
        <div class="p-row" style="--gap:8px">${viewRadio("day1", "Day one", v)}${viewRadio("after", "After her first deal", v)}</div>
      </fieldset>
      ${preview ? `<p class="p-note" style="margin-bottom:12px">Preview: the story is at “${P.esc(STAGE_LABELS[real.stage] ?? real.stage)}”, so this shows Home as it will look after the Glow Co. payout.</p>` : ""}
      <div class="p-stack" style="--gap:16px">
        ${v === "after" ? tally() : milestones(s)}
        <div class="p-grid" style="--min:300px">${money(s)}${tracker(s)}</div>
        ${matches()}
        ${v === "after" ? recap() : recapTeaser()}
        ${modules(s)}
      </div>
    </div>
    <div role="tabpanel" id="h-panel-brand" aria-labelledby="h-tab-brand"${tab === "brand" ? "" : " hidden"}>${brand(real)}</div>`;
  const el = key && root.querySelector(`[data-k="${key}"]`);
  (el?.disabled ? el.parentElement.querySelector(":scope > :not([disabled])") : el)?.focus();
}

const tabButton = (id, label) =>
  `<button type="button" role="tab" id="h-tab-${id}" aria-controls="h-panel-${id}" aria-selected="${tab === id}" tabindex="${tab === id ? 0 : -1}" data-act="tab" data-tab="${id}" data-k="tab-${id}">${label}</button>`;
const viewRadio = (value, label, v) => `<label class="h-seg"><input type="radio" name="home-view" value="${value}" data-k="view-${value}"${v === value ? " checked" : ""}> ${label}</label>`;
const head = (title, id) => `<div class="p-spread"><h2>${title}</h2>${P.ideaTag(id)}</div>`;

// G6.1: what the agent did, after her first deal.
function tally() {
  const items = [
    ["38", "offers screened", "Each checked against your niche and minimum"],
    ["4", "counters sent", "Each at or above your minimum"],
    [inr(D.amountCents - D.minCents), "earned above your minimum", `${D.brand} paid ${inr(D.amountCents)} against your ${inr(D.minCents)}`],
    ["1", "approval waiting", "A counter @evra drafted. It goes out only if you say yes."],
  ];
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("What @evra did for you", "G6.1")}
    <p class="p-small p-muted">A running count since you joined</p>
    <ul class="h-list h-tally">${items.map(([n, what, why]) => `<li><span class="h-num">${n}</span><strong>${what}</strong><span class="p-tiny p-muted">${why}</span></li>`).join("")}</ul>
    <p class="h-note">Prototype note: on day one, this spot is a milestone path instead of ₹0 counters. ${P.ideaTag("G6.2")}</p>
  </section>`;
}

// G6.2: day one, small steps ticked from the story instead of empty counters.
function milestones(s) {
  const steps = [
    ["Setup done", "3 questions in X DMs: your niche, your minimum, brands to skip", "Saved. @evra knows what you want.", P.reached("offered", s) || !!s.setup?.done],
    ["First match", "A brand that fits sends you an offer", `${D.brand}, ${D.brandCity} ${D.brandCategory}`, P.reached("offered", s)],
    ["First counter", "@evra asks for more when an offer is too low", `${inr(D.firstOfferCents)} offered, countered at ${inr(D.amountCents)}`, P.reached("countered", s)],
    ["First payout", "Money in your bank, paid by the brand", `${inr(D.amountCents)} from ${D.brand}`, s.firstPayout || P.reached("paid", s)],
  ];
  const done = steps.filter((x) => x[3]).length;
  const next = steps.findIndex((x) => !x[3]);
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("Your first steps", "G6.2")}
    <p class="p-small p-muted">${done ? `${done} of ${steps.length} done` : `Start with a DM to @evra on X. <a href="dm.html">Open X DMs</a>`}</p>
    <ol class="p-timeline">${steps.map(([title, todo, didIt, ok], i) => `
      <li data-state="${ok ? "done" : i === next ? "now" : "todo"}">
        <strong>${title}</strong> ${ok ? '<span class="p-badge p-badge--ok">Done</span>' : i === next ? '<span class="p-badge p-badge--violet">Next</span>' : ""}<br>
        <span class="p-small p-muted">${ok ? didIt : todo}</span>
      </li>`).join("")}
    </ol>
    <p class="h-note">Prototype note: after her first deal, a tally of @evra's work takes this spot. ${P.ideaTag("G6.1")}</p>
  </section>`;
}

// G6.3: three plainly labeled money states. Only the problem example is red.
function money(s) {
  const amount = inr(D.amountCents);
  const holder = { locked: "locked", posted: "waiting", approved: "paid", paid: "paid" }[s.stage];
  const empty = P.reached("locked", s) ? "None right now" : "Nothing yet";
  const rows = [
    ["locked", "Locked by the brand", "The brand paid first. It's held for you until the work is approved.", `${D.brand} · post by ${D.postBy}`],
    ["waiting", "Waiting for approval", "You posted. It's yours once the brand approves.", `${D.brand} is checking your post`],
    ["paid", "Paid", "Approved work, sent to your bank.", s.stage === "approved" ? `<span class="p-badge p-badge--violet">Ready to collect</span> Collect it with your <a href="paid.html">get-paid link</a>.` : `<span class="p-badge p-badge--ok">In your bank</span> From ${D.brand}`],
  ];
  const estimate = `Likely in your bank by the end of November: <strong>${amount}</strong> <span class="p-badge">Estimate</span><br><span class="p-tiny p-muted">It depends on ${D.brand} approving your post.</span>`;
  const foot = { agreed: `${D.brand} agreed to ${amount}. It shows here once they lock it.`, locked: estimate, posted: estimate }[s.stage] ?? (P.reached("agreed", s) ? "" : "Money shows here once a brand agrees and locks it.");
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("Your money", "G6.3")}
    <ul class="h-list h-money">${rows.map(([tone, label, plain, detail]) => `
      <li data-tone="${tone}">
        <div class="p-spread"><strong>${label}</strong><span class="p-num">${holder === tone ? amount : `<span class="p-muted">${empty}</span>`}</span></div>
        <span class="p-small p-muted">${plain}</span>
        ${holder === tone ? `<span class="p-small">${detail}</span>` : ""}
      </li>`).join("")}
      ${showProblem ? `<li data-tone="bad">
        <div class="p-spread"><strong>Payout failed: bank rejected the account</strong><span class="p-badge p-badge--bad">Needs you</span></div>
        <span class="p-small">Example only. Nothing is lost: fix your account number and EVRA sends it again.</span>
      </li>` : ""}
    </ul>
    ${foot ? `<p class="p-small">${foot}</p>` : ""}
    <label class="p-switch"><input type="checkbox" data-act="problem" data-k="problem"${showProblem ? " checked" : ""}> Show a problem example</label>
    <p class="h-note">Prototype note: red appears only for a real problem.</p>
  </section>`;
}

// G6.4: the live deal's real steps, from the story.
function tracker(s) {
  const done = ["agreed", "locked", "posted", "approved", "paid"].filter((st) => P.reached(st, s)).length;
  const say = {
    none: "No live deal yet. When @evra finds a brand that fits, its steps show here.",
    offered: `${D.brand} offered ${inr(D.firstOfferCents)}. @evra is checking it against your ${inr(D.minCents)} minimum.`,
    countered: `@evra countered at ${inr(D.amountCents)}. Waiting for ${D.brand} to answer.`,
    agreed: `Agreed at ${inr(D.amountCents)}. Waiting for ${D.brand} to lock the payment.`,
    locked: `${D.brand} locked ${inr(D.amountCents)} for you. Post by ${D.postBy}.`,
    posted: `Your post is live. Waiting for ${D.brand} to approve it.`,
    approved: `Approved. Collect ${inr(D.amountCents)} with your <a href="paid.html">get-paid link</a>.`,
    paid: `Paid. ${inr(D.amountCents)} is in your bank.`,
  }[s.stage] ?? "";
  return `<section class="p-card p-stack h-track" style="--gap:10px" data-idea-anchor>
    ${head(`Live deal: ${D.brand}`, "G6.4")}
    <p class="p-small p-muted">${D.brandCity} ${D.brandCategory} · ${D.work} · post by ${D.postBy}</p>
    ${P.steps(["Agreed", "Locked", "Posted", "Approved", "Paid"], s.stage === "none" ? -1 : done)}
    <p>${say}</p>
    <p class="p-tiny p-muted">Unfinished steps never send you extra DMs.</p>
  </section>`;
}

// G6.5: three genuinely different brands at a time, with a way back.
function matches() {
  const last = matchSet === MATCH_SETS.length - 1;
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("Matches this week", "G6.5")}
    <p class="p-small p-muted">Set ${matchSet + 1} of ${MATCH_SETS.length}. Each one says why @evra picked it.</p>
    <ul class="h-list h-matches">${MATCH_SETS[matchSet].map(([name, what, why]) => `<li><strong>${P.esc(name)}</strong><span class="p-tiny p-muted">${P.esc(what)}</span><span class="p-small">${P.esc(why)}</span></li>`).join("")}</ul>
    <div class="p-row" style="--gap:8px">
      <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="more" data-k="more"${last ? " disabled" : ""}>Show 3 different brands</button>
      <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="back" data-k="back"${matchBack.length ? "" : " disabled"}>Back to the previous set</button>
    </div>
    ${last ? `<p class="p-tiny p-muted">That's all ${MATCH_SETS.length * 3} matches this week. New ones arrive when brands post briefs.</p>` : ""}
  </section>`;
}

// G6.6: October as a short story. Sharing is optional and never rewarded.
function recap() {
  const pct = Math.round(((D.amountCents - D.minCents) / D.minCents) * 100);
  const beats = [
    ["Brands", `${D.brand} from ${D.brandCity} picked you for its SPF launch.`],
    ["Markets", "Your posts were seen in 2 markets: the UAE and India."],
    ["Your rate", `${inr(D.amountCents)} for ${D.work}, ${pct}% above your ${inr(D.minCents)} minimum.`],
    ["Received", `${inr(D.amountCents)}, in your bank.`],
  ];
  return `<section class="p-card p-card--ink p-stack" style="--gap:12px" data-idea-anchor>
    ${head("Your October", "G6.6")}
    <ol class="h-list h-beats">${beats.map(([k, text]) => `<li><span class="h-k">${k}</span><span>${text}</span></li>`).join("")}</ol>
    <div><button type="button" class="p-btn p-btn--violet p-btn--small" data-act="share" data-k="share" aria-expanded="${showShare}" aria-controls="h-share">Make a share image</button></div>
    <div id="h-share" class="p-stack" style="--gap:6px"${showShare ? "" : " hidden"}>
      <div class="h-share" role="img" aria-label="Share image preview. @${D.handle}, October: my first brand deal, ${pct}% above my minimum. ${D.brand}, ${D.brandCity}, seen in the UAE and India. EVRA, deals on autopilot.">
        <span class="p-small">@${D.handle} · October</span>
        <strong>My first brand deal, ${pct}% above my minimum</strong>
        <span class="p-small">${D.brand}, ${D.brandCity} · seen in the UAE and India</span>
        <span class="p-tiny">EVRA · deals on autopilot</span>
      </div>
      <p class="p-tiny p-muted">Preview only. No ₹ amounts on the image, and you choose whether to post it.</p>
    </div>
    <p class="p-tiny p-muted">Optional. Sharing earns you nothing: EVRA never rewards posts, per X's rules.</p>
  </section>`;
}

function recapTeaser() {
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("Your monthly recap", "G6.6")}
    <p class="p-small">After your first deal, @evra tells each month in 4 short lines: the brands, the markets, your rate against your minimum, and the ₹ you received.</p>
    <div><button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="see-after" data-k="see-after">See October's card</button></div>
  </section>`;
}

// G6.8: decision 10. The lock copy says "approved deal", so approval opens them (in the real app approval releases the money).
function modules(s) {
  const on = P.decision("D10");
  const locked = on && !P.reached("approved", s);
  const why = !on ? " Decision 10 is off, so all are open from day one." : locked ? " Decision 10 is on." : " Decision 10 is on, and her first deal is approved, so all are open.";
  return `<section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
    ${head("Your modules", "G6.8")}
    <ul class="h-list h-mods">${MODULES.map(([name, what], i) => {
      const shut = locked && i > 2;
      return `<li${shut ? " data-locked" : ""}><span><strong>${name}</strong>${shut ? ' <span class="p-badge">Locked</span>' : ""}</span><span class="p-tiny p-muted">${shut ? "Opens after your first approved deal" : what}</span></li>`;
    }).join("")}</ul>
    <p class="h-note">Prototype note: real app only; this demo keeps every page visible.${why}</p>
  </section>`;
}

// G6.7: the brand's Home starts from jobs, with the fee and total in view. Driven by the real story, not the creator's view.
function brand(s) {
  const total = D.amountCents + D.feeCents;
  const [status, tone] = P.reached("paid", s) ? ["Paid to Sara", "ok"] : P.reached("approved", s) ? ["Approved", "violet"] : P.reached("locked", s) ? ["Locked", "ink"] : P.reached("agreed", s) ? ["Not locked yet", ""] : ["Not agreed yet", ""];
  const pending = s.stage === "posted";
  const needsLock = P.reached("agreed", s) && !P.reached("locked", s);
  const lockText =
    P.reached("approved", s) ? "Nothing to lock right now."
    : P.reached("locked", s) ? `Done. ${aed(total)} is locked for Sara's deal.`
    : P.reached("agreed", s) ? `Sara agreed. Lock ${aed(total)} so she can start.`
    : "Nothing to lock yet. When a creator agrees, you lock the payment here, with the full cost shown first.";
  return `<div class="p-stack" style="--gap:16px">
    <section class="p-card p-stack" style="--gap:10px" data-idea-anchor>
      ${head("Jobs to do", "G6.7")}
      <dl class="p-kv">
        <dt>Sara's deal</dt><dd>${inr(D.amountCents)} · ${aed(D.amountCents)}</dd>
        <dt>EVRA's fee, 5%</dt><dd>${aed(D.feeCents)}</dd>
        <dt>Total</dt><dd>${aed(total)} <span class="p-badge${tone ? ` p-badge--${tone}` : ""}">${status}</span></dd>
      </dl>
      <p class="p-tiny p-muted">The fee applies only to approved work. Nothing extra is added or ticked for you.</p>
    </section>
    <div class="p-grid" style="--min:260px">
      <article class="p-card h-job">
        <h3>Approve pending posts (${pending ? 1 : 0})</h3>
        ${pending
          ? `<div class="h-post">
              <div class="p-row" style="--gap:10px"><span class="p-avatar" aria-hidden="true">${P.initials(D.creator)}</span><span><strong>${D.creator}</strong> <span class="p-small p-muted">@${D.handle}</span><br><span class="p-tiny p-muted">Instagram Reel · 0:38 · ${D.title}</span></span></div>
              <p class="p-small">“My 3-step SPF routine for Mumbai heat. #ad @${D.brandHandle}”</p>
            </div>
            <p class="p-small">Approving pays Sara ${aed(D.amountCents)}.</p>
            <div><a class="p-btn p-btn--violet" href="dm.html" data-act="job" data-job="approve">Reply APPROVE in X DMs</a></div>`
          : P.reached("approved", s)
            ? '<p class="p-small p-muted">Nothing waiting. You approved Sara\'s Reel.</p>'
            : `<p class="p-small p-muted">Nothing to approve yet. Posts show here as soon as creators share them.</p>
              <div><button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="show-post" data-k="show-post">Demo: show a post waiting</button></div>`}
      </article>
      <article class="p-card h-job">
        <h3>Launch with 5 creators</h3>
        <p class="p-small">One brief goes to 5 matched creators. You lock each payment only after that creator says yes.</p>
        <p class="p-small">5 deals like Sara's: about <strong>${aed(5 * total)}</strong>, fee included <span class="p-badge">Estimate</span></p>
        <div><button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="launch" data-k="launch" aria-expanded="${showLaunch}">Start the brief</button></div>
        ${showLaunch ? '<p class="h-note">Prototype note: the real app opens the brief here. Nothing is sent or charged.</p>' : ""}
      </article>
      <article class="p-card h-job">
        <h3>Lock a payment</h3>
        <p class="p-small">${lockText}</p>
        <div><a class="p-btn ${needsLock ? "p-btn--violet" : "p-btn--ghost"}" href="lock.html" data-act="job" data-job="lock">Open the lock link</a></div>
      </article>
    </div>
  </div>`;
}

function selectTab(next) {
  if (next === tab) return;
  tab = next;
  P.store.set("homeTab", tab);
  P.log("home_tab", { tab });
  render();
}

function setStage(stage) {
  P.log("demo_stage", { stage });
  P.setState({ stage, firstPayout: stage === "paid" }); // proto:state re-renders
}

root.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  if (act === "tab") return selectTab(el.dataset.tab);
  if (act === "job") return P.log("home_job", { job: el.dataset.job }); // a link: let it navigate
  if (act === "show-post") return setStage("posted");
  if (act === "more") {
    matchBack.push(matchSet);
    matchSet = Math.min(matchSet + 1, MATCH_SETS.length - 1);
    P.log("match_refresh", { set: matchSet + 1 });
  } else if (act === "back") {
    matchSet = matchBack.pop() ?? 0;
    P.log("match_back", { set: matchSet + 1 });
  } else if (act === "share") {
    showShare = !showShare;
    if (showShare) P.log("recap_share_preview", { month: "October" });
  } else if (act === "see-after") {
    view = "after";
    P.log("home_view", { view });
  } else if (act === "launch") {
    showLaunch = !showLaunch;
    if (showLaunch) P.log("home_job", { job: "launch" });
  } else return;
  render();
});

root.addEventListener("change", (e) => {
  const el = e.target;
  if (el.name === "home-view") {
    view = el.value;
    P.log("home_view", { view });
    render();
  } else if (el.dataset.act === "stage") setStage(el.value);
  else if (el.dataset.act === "problem") {
    showProblem = el.checked;
    P.log("money_problem_example", { shown: showProblem });
    render();
  }
});

root.addEventListener("keydown", (e) => {
  if (e.target.getAttribute?.("role") !== "tab" || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  e.preventDefault();
  selectTab(tab === "creator" ? "brand" : "creator");
  root.querySelector(`[data-k="tab-${tab}"]`).focus();
});

P.on("proto:state", () => {
  view = null; // the story moved, so the view follows it again
  render();
});
P.on("proto:decisions", render);
render();
