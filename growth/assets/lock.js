/* The brand's lock-payment link (G4): what Layla at Glow Co. sees once both sides agree in the DMs.
   Standalone prototype on made-up data: nothing is charged and nothing leaves this browser. */
const root = P.mount({
  page: "lock",
  title: "Lock-payment link",
  lead: "What Layla at Glow Co. sees once she and Sara agree in the DMs: the full cost first, then an email code, then one Lock button. Made-up data; nothing is charged.",
  tasks: ["G4"],
});

// The amount agreed in the DMs (Sara may take the first offer); the fee is always 5% of it.
const D = { ...P.DEAL, amountCents: P.state().amountCents ?? P.DEAL.amountCents };
D.feeCents = Math.floor((D.amountCents * 5) / 100);
const TOTAL = D.amountCents + D.feeCents;
const LOCK = P.money(TOTAL, "AED"); // "AED 1,928": the Lock button and the timeline use the same total
const CODE = "246810";
const SENDER = "codes@evra.world";
const BACK = `If there's no post by ${D.postBy}, the money comes back to you.`;
const GMAIL = ["gmail", "Open Gmail", "https://mail.google.com/mail/u/0/#search/from%3Acodes%40evra.world+newer_than%3A1h"];
const OUTLOOK = ["outlook", "Open Outlook", "https://outlook.live.com/mail/0/"];
const OUTLOOK_WORK = ["outlook", "Open Outlook", "https://outlook.office.com/mail/"];

// G4.4: the inbox button comes from the email domain; work domains see both.
function inboxes(email) {
  const domain = email.split("@").pop().toLowerCase();
  if (domain === "gmail.com" || domain === "googlemail.com") return [GMAIL];
  if (["outlook.com", "hotmail.com", "live.com"].includes(domain)) return [OUTLOOK];
  return [GMAIL, OUTLOOK_WORK];
}
console.assert(inboxes("a@Gmail.com")[0] === GMAIL && inboxes("a@live.com")[0] === OUTLOOK && inboxes(D.brandEmail).length === 2, "lock.js: inbox shortcuts");

const WHERE = {
  "G4.1": "Review step, before any sign-in",
  "G4.2": "Review step, and again after Lock",
  "G4.3": "Review, Sign in, Lock: one button each",
  "G4.4": "After Send code. Try a gmail.com or outlook.com address",
  "G4.5": "Lock step: nothing picked for you, no add-ons",
  "G4.6": "Review step, under Sara's name",
  "G4.7": "After Lock: story stage locked or later",
};
const ideaTitle = (id) => (window.IDEAS || []).find((i) => i.id === id)?.title ?? "";

// Local UI only; the story itself lives in P.state(). It starts over whenever the story stage changes.
const fresh = () => ({ stage: P.state().stage, step: "review", email: D.brandEmail, sent: false, code: "", method: "", error: "" });
let ui = fresh();
let focusNext = null;

root.innerHTML = `
  <div class="lk-wrap">
    <div class="lk-demo" role="group" aria-labelledby="lk-demo-t">
      <strong class="p-small" id="lk-demo-t">Demo controls</strong>
      <label class="p-small" for="lk-stage">Story stage</label>
      <select class="p-select" id="lk-stage">${P.STAGES.map((s) => `<option value="${s}">${s}</option>`).join("")}</select>
      <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="reset">Reset this page</button>
    </div>
    <section class="p-card lk-phone" aria-label="The lock-payment page, as Layla sees it">
      <p class="lk-url">evra.world/f/k7q2xw</p>
      <div id="lk-view"></div>
    </section>
    <p class="p-note lk-side">The real page drops the header and footer links: one action per step, and the only links are the privacy policy and the inbox shortcuts. This prototype keeps its top bar so you can look around. ${P.ideaTag("G4.3")}</p>
    <section class="p-card p-card--flat lk-side" aria-labelledby="lk-legend-h">
      <h2 id="lk-legend-h">Where each idea shows</h2>
      <ol class="lk-legend">${Object.entries(WHERE).map(([id, where]) => `<li>${P.ideaTag(id)} ${P.esc(ideaTitle(id))} <span class="p-muted">· ${where}</span></li>`).join("")}</ol>
    </section>
  </div>
  <p class="p-sr" aria-live="polite" id="lk-live"></p>`;

const view = root.querySelector("#lk-view");
const live = root.querySelector("#lk-live");
const stageSel = root.querySelector("#lk-stage");
const say = (text) => (live.textContent = text);

// ---------- pieces ----------
const heading = (text) => `<h2 id="lk-h" tabindex="-1">${text}</h2>`;
const bar = (i) => `<div class="lk-bar">${P.steps(["Review", "Sign in", "Lock"], i)}${P.ideaTag("G4.3")}</div>`;
const both = (cents, exact) => `${P.money(cents, "AED", exact)} <small>${P.money(cents)}</small>`;

function timeline(s) {
  const items = [["agreed", "Agreed in the DMs"], ["locked", `You lock ${LOCK}`], ["posted", `Sara posts by ${D.postBy}`], ["approved", "You reply APPROVE in the DM"], ["paid", "Sara is paid"]];
  const sr = { done: " (done)", now: " (next)", todo: "" };
  return `<ol class="p-timeline">${items
    .map(([stage, label], i) => {
      const st = P.reached(stage, s) ? "done" : i === 0 || P.reached(items[i - 1][0], s) ? "now" : "todo";
      return `<li data-state="${st}">${label}${sr[st] ? `<span class="p-sr">${sr[st]}</span>` : ""}</li>`;
    })
    .join("")}</ol>`;
}

// ---------- screens ----------
function notReady() {
  return `${heading("Not ready to lock yet: both sides agree in the DMs first")}
    <a href="dm.html">Open the X DMs</a>
    <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="agree">Demo shortcut: mark the deal agreed</button>`;
}

function review(s) {
  return `${heading("Lock the payment for Sara's post")}
    <p class="p-muted">${D.work} · post by ${D.postBy}</p>
    ${bar(0)}
    <div class="lk-creator" data-idea-anchor>
      <span class="p-avatar" aria-hidden="true">${P.initials(D.creator)}</span>
      <div><strong>${D.creator}</strong> <span class="p-muted">@${D.handle} · ${D.city}</span><br><span aria-hidden="true">★</span> Rated ${D.ratings.stars} by ${D.ratings.count} brands ${P.ideaTag("G4.6")}</div>
    </div>
    <div data-idea-anchor>
      <p class="lk-cap">What you pay ${P.ideaTag("G4.1")}</p>
      <dl class="lk-lines">
        <div><dt>Sara's rate</dt><dd>${both(D.amountCents)}</dd></div>
        <div><dt>EVRA's 5% fee</dt><dd>${both(D.feeCents)}</dd></div>
        <div class="lk-sum"><dt>Total</dt><dd>${both(TOTAL)}</dd></div>
      </dl>
    </div>
    <div data-idea-anchor>
      <p class="lk-cap">What happens next ${P.ideaTag("G4.2")}</p>
      ${timeline(s)}
      <p style="margin-top:10px">${BACK}</p>
    </div>
    <button type="button" class="p-btn p-btn--block" data-act="next">Continue to sign in</button>`;
}

function emailStep() {
  const bad = !!ui.error;
  return `${heading("Sign in to lock")}
    ${bar(1)}
    <form class="p-stack" data-form="email" novalidate>
      <div class="lk-field">
        <label class="p-label" for="lk-email">Work email</label>
        <input class="p-input" id="lk-email" type="email" autocomplete="email" value="${P.esc(ui.email)}" aria-describedby="lk-email-hint${bad ? " lk-email-err" : ""}"${bad ? ' aria-invalid="true"' : ""}>
        <p class="p-small p-muted" id="lk-email-hint">We'll email you a 6-digit code from ${SENDER}.</p>
        ${bad ? `<p class="p-error" id="lk-email-err">${ui.error}</p>` : ""}
      </div>
      <button type="submit" class="p-btn p-btn--block">Send code</button>
    </form>`;
}

function codeStep() {
  const bad = !!ui.error;
  const shortcuts = inboxes(ui.email).map(([provider, label, href]) => `<a class="p-btn p-btn--ghost p-btn--small" href="${href}" target="_blank" rel="noopener" data-act="inbox" data-provider="${provider}">${label}<span class="p-sr"> (opens in a new tab)</span></a>`);
  return `${heading("Enter your code")}
    ${bar(1)}
    <p>We sent a 6-digit code to <strong>${P.esc(ui.email)}</strong> from ${SENDER}.</p>
    <div class="lk-row" data-idea-anchor>${shortcuts.join("")}${P.ideaTag("G4.4")}</div>
    <p class="p-note">Demo code: ${CODE}</p>
    <form class="p-stack" data-form="code" novalidate>
      <div class="lk-field">
        <label class="p-label" for="lk-code">6-digit code</label>
        <input class="p-input" id="lk-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${P.esc(ui.code)}"${bad ? ' aria-invalid="true" aria-describedby="lk-code-err"' : ""}>
        ${bad ? `<p class="p-error" id="lk-code-err">${ui.error}</p>` : ""}
      </div>
      <button type="submit" class="p-btn p-btn--block">Sign in</button>
    </form>
    <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="change-email">Use a different email</button>`;
}

function payStep() {
  const choice = (value, label, hint) =>
    `<label class="lk-choice"><input type="radio" name="method" id="lk-m-${value}" value="${value}"${ui.method === value ? " checked" : ""}><span><strong>${label}</strong><br><span class="p-small p-muted">${hint}</span></span></label>`;
  return `${heading("Lock the payment")}
    ${bar(2)}
    <p class="p-muted">Signed in as ${P.esc(ui.email)}</p>
    <form class="p-stack" data-form="lock" novalidate>
      <fieldset data-idea-anchor>
        <legend>How Glow Co. pays</legend>
        <p class="p-small p-muted">Pick one. There are no add-ons. ${P.ideaTag("G4.5")}</p>
        ${choice("card", "Demo card •••• 4242", "This demo never asks for card details.")}
        ${choice("bank", "Bank transfer", "In this demo the transfer arrives at once.")}
        ${ui.error ? `<p class="p-error">${ui.error}</p>` : ""}
      </fieldset>
      <button type="submit" class="p-btn p-btn--violet p-btn--block">Lock ${LOCK}</button>
    </form>`;
}

const AFTER = {
  locked: ["Locked", "Locked. We've told Sara on X. You'll get her post here to approve: reply APPROVE in the DM."],
  posted: ["Sara posted", "Sara has posted. Check it, then reply APPROVE in the DM to release the money."],
  approved: ["Released to Sara", "You replied APPROVE, so the money went to Sara."],
  paid: ["Released to Sara", "You replied APPROVE, and Sara has been paid."],
};
function after(s) {
  const [title, line] = AFTER[s.stage];
  return `${heading(title)}
    ${bar(3)}
    <p data-idea-anchor>${line} ${P.ideaTag("G4.7")}</p>
    <div data-idea-anchor>
      <p class="lk-cap">Where it stands ${P.ideaTag("G4.2")}</p>
      ${timeline(s)}
      ${P.reached("posted", s) ? "" : `<p style="margin-top:10px">${BACK}</p>`}
    </div>
    <a class="p-btn p-btn--ghost p-btn--block" href="dm.html">Back to the X DMs</a>`;
}

function body(s) {
  if (!P.reached("agreed", s)) return notReady();
  if (P.reached("locked", s)) return after(s);
  if (ui.step === "review") return review(s);
  if (ui.step === "signin") return ui.sent ? codeStep() : emailStep();
  return payStep();
}

function render() {
  const s = P.state();
  if (s.stage !== ui.stage) ui = fresh();
  stageSel.value = s.stage;
  const keep = view.contains(document.activeElement) ? document.activeElement.id : "";
  view.innerHTML = body(s);
  const target = focusNext ? view.querySelector(focusNext) : keep ? document.getElementById(keep) : null;
  focusNext = null;
  target?.focus();
}

function fail(message, field) {
  ui.error = message;
  say(message);
  focusNext = field;
  render();
}

// ---------- events ----------
root.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  switch (el.dataset.act) {
    case "inbox":
      return P.log("inbox_shortcut_used", { provider: el.dataset.provider }); // the link itself opens the inbox
    case "agree":
      focusNext = "#lk-h";
      return P.advance("agreed"); // proto:state redraws the page
    case "reset":
      ui = fresh();
      say("This page is back to its first step.");
      return render();
    case "next":
      ui.step = "signin";
      break;
    case "change-email":
      Object.assign(ui, { sent: false, code: "", error: "" });
      break;
    default:
      return;
  }
  focusNext = "#lk-h";
  render();
});

root.addEventListener("input", (e) => {
  if (e.target.id === "lk-email") ui.email = e.target.value;
  if (e.target.id === "lk-code") ui.code = e.target.value;
});

root.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "method") {
    ui.method = t.value;
    if (ui.error) {
      ui.error = "";
      render();
    }
  }
  if (t.id === "lk-stage") {
    P.setState(t.value === "paid" ? { stage: t.value, firstPayout: true } : { stage: t.value }); // a story at paid means Sara was paid
    say(`Story moved to ${t.value}.`);
  }
});

root.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target.dataset.form;
  if (form === "email") {
    ui.email = ui.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ui.email)) return fail("Enter an email address, like name@company.com.", "#lk-email");
    Object.assign(ui, { sent: true, code: "", error: "" });
    P.log("code_sent");
    say(`Code sent to ${ui.email}.`);
  } else if (form === "code") {
    if (ui.code.trim() !== CODE) return fail(`That code doesn't match. Use the demo code ${CODE}.`, "#lk-code");
    Object.assign(ui, { step: "pay", error: "" });
    P.log("code_ok");
    say("Signed in.");
  } else if (form === "lock") {
    if (!ui.method) return fail("Pick how to pay.", "#lk-m-card");
    P.log("locked", { method: ui.method });
    say(`Locked ${LOCK}.`);
    focusNext = "#lk-h";
    return P.advance("locked"); // proto:state redraws the page in its locked state
  }
  focusNext = "#lk-h";
  render();
});

P.on("proto:state", render); // the DM page may move the story in another tab
P.log("lock_opened");
render();
