/* The creator's get-paid link (G5, with G10.1 and G10.2 on the receipt): what Sara sees once Glow Co. approves her post.
   Standalone prototype on made-up data: no real X login, and bank details never leave this page. */
const root = P.mount({
  page: "paid",
  title: "Get-paid link",
  lead: `What Sara sees once Glow Co. approves her post: sign in with X, add her bank once, receive ${P.money(P.state().amountCents ?? P.DEAL.amountCents, "INR")}, then a receipt. Made-up data; nothing leaves this browser.`,
  tasks: ["G5"],
});

const D = { ...P.DEAL, amountCents: P.state().amountCents ?? P.DEAL.amountCents }; // the amount agreed in the DMs
const AMOUNT = P.money(D.amountCents, "INR"); // ₹42,000
const POST = "Reel posted 6 Nov";
const PAID_ON = "8 Nov 2026";
const TICKS = ["X login confirmed", "Amount checked", "Sent to your bank"];
const REF_TEXT = "Hi! I just got paid for a brand deal through EVRA. The brand pays first, and the creator is paid as soon as the brand approves the post. Creators pay nothing; brands pay 5% only on approved work. Worth a look if you work with creators: evra.world";
const X_PATH = "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z";
const xMark = (named) => `<svg class="gp-x" viewBox="0 0 24 24" fill="currentColor" focusable="false" ${named ? 'role="img" aria-label="X"' : 'aria-hidden="true"'}><path d="${X_PATH}"/></svg>`;
const FIELDS = [
  ["holder", "Account holder", "The name on the bank account.", ""],
  ["account", "Account number", "9 to 18 digits.", ' inputmode="numeric"'],
  ["ifsc", "IFSC", "11 characters, like HDFC0001234.", ' autocapitalize="characters"'],
  ["pan", "PAN", "10 characters, like ABCDE1234F.", ' autocapitalize="characters"'],
];
const EMPTY = { holder: "", account: "", ifsc: "", pan: "" };

// The bank form's rules. Only the label (bank code from the IFSC plus the last 4 digits) is ever kept.
function checkBank(v) {
  const account = v.account.replace(/[\s-]/g, "");
  const ifsc = v.ifsc.trim().toUpperCase();
  const pan = v.pan.trim().toUpperCase();
  const errors = {};
  if (!v.holder.trim()) errors.holder = "Enter the name on the account.";
  if (!/^\d{9,18}$/.test(account)) errors.account = "Account numbers have 9 to 18 digits.";
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) errors.ifsc = "An IFSC looks like HDFC0001234: 4 letters, a zero, then 6 letters or digits.";
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) errors.pan = "A PAN looks like ABCDE1234F: 5 letters, 4 digits, 1 letter.";
  return { errors, label: Object.keys(errors).length ? null : `${ifsc.slice(0, 4)} ••${account.slice(-4)}` };
}
console.assert(checkBank({ holder: "S K", account: "1234 5678 9012", ifsc: "hdfc0001234", pan: "abcde1234f" }).label === "HDFC ••9012" && Object.keys(checkBank(EMPTY).errors).length === 4, "paid.js: bank rules");

const WHERE = {
  "G5.1": "Before X sign-in (story stage approved)",
  "G5.2": "After sign-in; the bank too, from the second payout",
  "G5.3": "Right above the unticked consent box",
  "G5.4": "Receive: three ticks, one at a time",
  "G5.5": "Receipt (story stage paid)",
  "G5.6": "Receipt: one optional question",
  "G5.7": "Receipt, first payout only",
  "G10.1": "Nowhere before the first payout, and not on later receipts",
  "G10.2": "Receipt: one line, plus text you copy and send yourself",
};
const ideaTitle = (id) => (window.IDEAS || []).find((i) => i.id === id)?.title ?? "";

// Local UI only; the story lives in P.state(). It starts over whenever the story stage changes.
// hadBank: a bank was saved before this visit, so this is a repeat payout with fewer steps.
const fresh = () => {
  const s = P.state();
  return { stage: s.stage, hadBank: !!s.bank, signedIn: false, linked: false, consent: false, form: { ...EMPTY }, errors: {}, ticks: -1, answer: "", refText: REF_TEXT, copied: false };
};
let ui = fresh();
let focusNext = null;
let timer = 0;
let referralLogged = false;
const resetUi = () => {
  clearTimeout(timer);
  ui = fresh();
};

root.innerHTML = `
  <div class="gp-wrap">
    <div class="gp-demo" role="group" aria-labelledby="gp-demo-t">
      <strong class="p-small" id="gp-demo-t">Demo controls</strong>
      <label class="p-small" for="gp-stage">Story stage</label>
      <select class="p-select" id="gp-stage">${P.STAGES.map((s) => `<option value="${s}">${s}</option>`).join("")}</select>
      <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="reset">Reset this page</button>
    </div>
    <section class="p-card gp-phone" aria-label="The get-paid page, as Sara sees it">
      <p class="gp-url">evra.world/g/r4m9tb</p>
      <div id="gp-view"></div>
    </section>
    <section class="p-card p-card--flat gp-side" aria-labelledby="gp-legend-h">
      <h2 id="gp-legend-h">Where each idea shows</h2>
      <ol class="gp-legend">${Object.entries(WHERE).map(([id, where]) => `<li>${P.ideaTag(id)} ${P.esc(ideaTitle(id))} <span class="p-muted">· ${where}</span></li>`).join("")}</ol>
      <p class="p-small">To see a repeat payout, set the story back to approved after the receipt: 2 steps, the bank filled in, no badge and no referral ask.</p>
    </section>
  </div>
  <p class="p-sr" aria-live="polite" id="gp-live"></p>`;

const view = root.querySelector("#gp-view");
const live = root.querySelector("#gp-live");
const stageSel = root.querySelector("#gp-stage");
const say = (text) => (live.textContent = text);

// ---------- pieces ----------
const heading = (text) => `<h2 id="gp-h" tabindex="-1">${text}</h2>`;
const labels = () => (ui.hadBank ? ["Sign in", "Receive"] : ["Sign in", "Link", "Bank", "Receive"]);
const bar = (i) => P.steps(labels(), i);
const identity = `<div class="gp-id"><span class="p-avatar" aria-hidden="true">${P.initials(D.creator)}</span><span class="gp-grow"><strong>@${D.handle}</strong><br><span class="p-small p-muted">${D.creator} · signed in with X</span></span>${xMark(true)}</div>`;

function known(s) {
  return `<div data-idea-anchor>
    <p class="gp-cap">Filled in for you ${P.ideaTag("G5.2")}</p>
    <dl class="p-kv">
      <dt>From</dt><dd>${D.brand}</dd>
      <dt>Amount</dt><dd>${AMOUNT}</dd>
      <dt>X account</dt><dd>@${D.handle}</dd>
      ${s.bank ? `<dt>Bank</dt><dd>${P.esc(s.bank)}</dd>` : ""}
    </dl>
  </div>`;
}

// ---------- screens ----------
function notReady() {
  return `${heading(`Not ready yet: ${D.brand} hasn't approved your post`)}
    <a href="dm.html">Open the X DMs</a>
    <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="approve">Demo shortcut: mark the post approved</button>`;
}

function before() {
  const count = ui.hadBank ? "2 steps: sign in with X, receive. Your bank is saved." : "4 steps: sign in with X, link your account, add your bank once, receive";
  return `${heading(`${D.brand} approved your post`)}
    <div data-idea-anchor>
      <p class="p-big">${AMOUNT}</p>
      <p class="p-muted">for ${D.work} ${P.ideaTag("G5.1")}</p>
    </div>
    ${bar(0)}
    <p><strong>${count}</strong></p>
    <p>Only you can open this link. Signing in with X proves it's you; EVRA reads only your handle and picture.</p>
    <button type="button" class="p-btn p-btn--block" data-act="signin">${xMark(false)} Continue as @${D.handle}</button>
    <p class="p-small p-muted">Demo: no real X login happens.</p>`;
}

function link(s) {
  return `${identity}
    ${bar(1)}
    ${heading("Link your account")}
    ${known(s)}
    <section class="gp-disclose" aria-labelledby="gp-keep" data-idea-anchor>
      <div class="gp-cap"><h3 id="gp-keep">What EVRA keeps</h3>${P.ideaTag("G5.3")}</div>
      <dl class="gp-dl">
        <dt>What</dt><dd>Your bank account and PAN.</dd>
        <dt>Why</dt><dd>To send your money and the tax paperwork.</dd>
        <dt>Who sees it</dt><dd>EVRA and the licensed payout partner.</dd>
        <dt>Deleting it</dt><dd>One tap in settings.</dd>
      </dl>
    </section>
    <label class="p-check"><input type="checkbox" id="gp-consent"${ui.consent ? " checked" : ""}><span>Link my X account @${D.handle} to my EVRA payouts</span></label>
    <button type="button" class="p-btn p-btn--block" id="gp-continue" data-act="link"${ui.consent ? "" : " disabled"}>Continue</button>`;
}

function bankForm(s) {
  const field = ([key, label, hint, extra]) => {
    const err = ui.errors[key];
    return `<div class="gp-field">
      <label class="p-label" for="gp-${key}">${label}</label>
      <input class="p-input" id="gp-${key}" autocomplete="off"${extra} value="${P.esc(ui.form[key])}" aria-describedby="gp-${key}-hint${err ? ` gp-${key}-err` : ""}"${err ? ' aria-invalid="true"' : ""}>
      <p class="p-small p-muted" id="gp-${key}-hint">${hint}</p>
      ${err ? `<p class="p-error" id="gp-${key}-err">${err}</p>` : ""}
    </div>`;
  };
  return `${identity}
    ${bar(2)}
    ${heading("Add your bank once")}
    ${known(s)}
    <form class="p-stack" data-form="bank" novalidate>
      ${FIELDS.map(field).join("")}
      <p class="p-note">Demo: use made-up details; nothing leaves this browser.</p>
      <button type="submit" class="p-btn p-btn--block">Save bank details</button>
    </form>`;
}

function ready(s) {
  return `${identity}
    ${bar(labels().length - 1)}
    ${heading("Receive your money")}
    ${known(s)}
    <div class="p-stack" data-idea-anchor>
      <button type="button" class="p-btn p-btn--violet p-btn--block" data-act="receive">Receive ${AMOUNT}</button>
      <p class="p-small">Rate ${P.money(100, "INR")} = ${P.money(100)} (indicative) · EVRA fee ${P.money(0, "INR")} · ${D.brand} paid the 5% ${P.ideaTag("G5.4")}</p>
    </div>`;
}

function receiving(s) {
  const sr = { done: " (done)", now: " (in progress)", todo: "" };
  return `${identity}
    ${bar(labels().length - 1)}
    ${heading(`Sending ${AMOUNT} to ${P.esc(s.bank ?? "your bank")}`)}
    <div data-idea-anchor>
      <ol class="p-timeline">${TICKS.map((t, i) => {
        const st = i < ui.ticks ? "done" : i === ui.ticks ? "now" : "todo";
        return `<li data-state="${st}">${t}${sr[st] ? `<span class="p-sr">${sr[st]}</span>` : ""}</li>`;
      }).join("")}</ol>
      <p class="p-small p-muted" style="margin-top:10px">Simulated here; in the app each tick comes from the payout system. ${P.ideaTag("G5.4")}</p>
    </div>`;
}

function referral() {
  return `<section class="gp-box" aria-labelledby="gp-ref-h" data-idea-anchor>
    <div class="gp-cap"><h3 id="gp-ref-h">Know a brand that should pay creators this way?</h3>${P.ideaTag("G5.7")}${P.ideaTag("G10.1")}${P.ideaTag("G10.2")}</div>
    <label class="p-label" for="gp-ref">A message you can send them yourself</label>
    <textarea class="p-textarea" id="gp-ref" rows="6" aria-describedby="gp-ref-hint">${P.esc(ui.refText)}</textarea>
    <p class="p-small p-muted" id="gp-ref-hint">Edit it as you like. EVRA never sends it for you.</p>
    <button type="button" class="p-btn p-btn--ghost p-btn--block" id="gp-copy" data-act="copy">Copy message</button>
    ${ui.copied ? '<p class="p-small">Copied. Paste it into a DM or an email to the brand.</p>' : ""}
  </section>`;
}

function receipt(s) {
  const n = s.payouts || 0; // 0 when a reviewer jumped straight to paid: still Sara's first payout
  const first = n <= 1;
  if (first && !referralLogged) {
    referralLogged = true;
    P.log("referral_shown");
  }
  const bank = P.esc(s.bank || D.bankDefault);
  const answers = [["yes", "Yes"], ["no", "No"], ["skip", "Skip"]];
  return `${heading(`Paid: ${AMOUNT} is on its way to ${bank}`)}
    <div class="p-stack" data-idea-anchor>
      <div class="gp-cap">${first ? '<span class="p-badge p-badge--violet">First deal on EVRA</span>' : ""}${P.ideaTag("G5.5")}</div>
      <dl class="p-kv">
        <dt>Brand</dt><dd>${D.brand}</dd>
        <dt>Post</dt><dd>${POST}</dd>
        <dt>Amount</dt><dd>${AMOUNT}</dd>
        <dt>Bank</dt><dd>${bank}</dd>
        <dt>Date</dt><dd>${PAID_ON}</dd>
        <dt>Receipt</dt><dd>${D.receipt.slice(0, -4)}${String(Math.max(n, 1)).padStart(4, "0")}</dd>
      </dl>
      <p class="p-small p-muted">EVRA fee ${P.money(0, "INR")} · ${D.brand} paid the 5%</p>
    </div>
    <section class="gp-box" aria-labelledby="gp-q" data-idea-anchor>
      <div class="gp-cap"><h3 id="gp-q" tabindex="-1">Work with ${D.brand} again?</h3><span class="p-badge">Optional</span>${P.ideaTag("G5.6")}</div>
      ${ui.answer
        ? `<p>${ui.answer === "skip" ? "Skipped." : "Thanks, noted."}</p>`
        : `<div class="p-row">${answers.map(([value, label]) => `<button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="answer" data-answer="${value}">${label}</button>`).join("")}</div>`}
    </section>
    ${first ? referral() : ""}`;
}

function body(s) {
  if (s.stage === "paid") return receipt(s);
  if (!P.reached("approved", s)) return notReady();
  if (!ui.signedIn) return before();
  if (ui.ticks >= 0) return receiving(s);
  if (!s.bank) return ui.linked ? bankForm(s) : link(s);
  return ready(s);
}

function render() {
  const s = P.state();
  if (s.stage !== ui.stage) resetUi();
  stageSel.value = s.stage;
  const keep = view.contains(document.activeElement) ? document.activeElement.id : "";
  view.innerHTML = body(s);
  const target = focusNext ? view.querySelector(focusNext) : keep ? document.getElementById(keep) : null;
  focusNext = null;
  target?.focus();
}

// ---------- actions ----------
// Simulated ticks, labeled as such on screen; in the app each one comes from the payout system.
function receive() {
  ui.ticks = 0;
  focusNext = "#gp-h";
  say(`Sending ${AMOUNT}.`);
  render();
  const tick = () => {
    ui.ticks += 1;
    say(TICKS[ui.ticks - 1]);
    render();
    timer = setTimeout(ui.ticks < TICKS.length ? tick : finish, 800);
  };
  timer = setTimeout(tick, 800);
}

function finish() {
  const n = (P.state().payouts || 0) + 1;
  P.log("received", { first: n === 1 });
  P.setState({ payouts: n, firstPayout: true }); // firstPayout: Sara has been paid at least once (referral.html unlocks on it)
  focusNext = "#gp-h";
  P.advance("paid"); // proto:state redraws the page as the receipt
}

async function copy() {
  const box = root.querySelector("#gp-ref");
  let ok = true;
  try {
    await navigator.clipboard.writeText(box.value);
  } catch {
    box.select();
    ok = !!document.execCommand?.("copy");
  }
  if (!ok) return say("Select the message and copy it.");
  P.log("referral_sent", { edited: box.value !== REF_TEXT });
  ui.copied = true;
  say("Copied. Paste it into a DM or an email to the brand.");
  render();
}

// ---------- events ----------
root.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  switch (el.dataset.act) {
    case "approve":
      focusNext = "#gp-h";
      return P.advance("approved"); // proto:state redraws the page
    case "reset":
      resetUi();
      say("This page is back to its first step.");
      return render();
    case "signin":
      ui.signedIn = true;
      P.log("x_signin");
      say(`Signed in as @${D.handle}.`);
      break;
    case "link":
      if (!ui.consent) return;
      ui.linked = true;
      P.log("account_linked");
      say("Account linked.");
      break;
    case "receive":
      return receive();
    case "answer":
      ui.answer = el.dataset.answer;
      P.log("receipt_brand_answer", { answer: ui.answer });
      say(ui.answer === "skip" ? "Skipped." : "Thanks, noted.");
      focusNext = "#gp-q";
      return render();
    case "copy":
      return copy();
    default:
      return;
  }
  focusNext = "#gp-h";
  render();
});

root.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "gp-ref") ui.refText = t.value;
  const key = t.id.replace(/^gp-/, "");
  if (Object.hasOwn(ui.form, key)) ui.form[key] = t.value;
});

root.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "gp-consent") {
    ui.consent = t.checked;
    root.querySelector("#gp-continue").disabled = !t.checked;
  }
  if (t.id === "gp-stage") {
    P.setState(t.value === "paid" ? { stage: t.value, firstPayout: true } : { stage: t.value }); // a story at paid means Sara was paid
    say(`Story moved to ${t.value}.`);
  }
});

root.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.form !== "bank") return;
  const r = checkBank(ui.form);
  ui.errors = r.errors;
  if (!r.label) {
    say(`Check the bank details. ${Object.values(r.errors).join(" ")}`);
    focusNext = `#gp-${Object.keys(r.errors)[0]}`;
    return render();
  }
  ui.form = { ...EMPTY }; // the full details are dropped here; only the masked label is kept
  P.log("bank_saved");
  say(`Bank saved as ${r.label}.`);
  focusNext = "#gp-h";
  P.setState({ bank: r.label }); // proto:state redraws the page with the bank filled in
});

P.on("proto:state", render); // the DM page may move the story in another tab
P.log("getpaid_opened");
render();
