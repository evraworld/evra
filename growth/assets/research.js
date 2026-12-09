// G12: research and measurement. A neutral script for five creator calls, the behaviors that count, and a live funnel from this prototype's events.
const root = P.mount({
  page: "research",
  title: "Research and measurement",
  lead: "Five calls with real creators, the behaviors that count, and a live funnel built from your clicks in this prototype.",
  tasks: ["G12"],
});
const { esc, ideaTag, DEAL } = P;

const PRINCIPLES = Object.fromEntries((window.PLAN?.principles ?? []).map((p) => [p.name, p]));
const plink = (name) => `<a href="principles.html#principle-${PRINCIPLES[name]?.n}" title="${esc(PRINCIPLES[name]?.plain)}">${esc(name)}</a>`;
const code = (ev) => `<code>${esc(ev)}</code>`;

// G12.1: [ask, don't ask this, why it leads, the bias it invites]
const SCRIPT = [
  ["Their last deal", [
    ["Tell me about the last brand deal you did, from the first message to the money.", "Brands mostly reach you through cold DMs, right?", "It hands them the answer you hope to hear.", "Confirmation Bias"],
    ["How long did that payment take to arrive?", "Isn't it frustrating to wait months to get paid?", "It tells them what to feel.", "Observer-Expectancy Effect"],
    ["How did you settle on the price?", "Would you like an agent to negotiate for you?", "It's a pitch, and it asks them to predict the future.", "Survey Bias"],
  ]],
  ["Watch them use it, on their own phone", [
    ["Here's a DM from EVRA. Do whatever you'd normally do, and think out loud.", "Tap COUNTER and see what happens.", "It walks them down the path you built.", "Observer-Expectancy Effect"],
    ["What are you looking for right now?", "The button's at the bottom, see it?", "It rescues them. Note where they got stuck instead: drop-offs teach more than finishes.", "Survivorship Bias"],
    ["What do you expect to happen when you tap that?", "That was easy, right?", "It asks them to agree, not to tell you.", "Confirmation Bias"],
  ]],
  ["Close", [
    ["What, if anything, would stop you from using this on your next real deal?", "How likely are you to recommend EVRA, from 0 to 10?", "It's a polite score about the future, not about what happened.", "Survey Bias"],
    ["What should I have asked that I didn't?", "So you'll sign up when we launch?", "It assumes they want it as much as you do.", "False Consensus Effect"],
  ]],
];

const qa = ([ask, dont, why, bias]) => `<li>
  <div class="r-pair">
    <p class="r-ask"><span class="p-badge p-badge--ok">Ask</span><span>“${esc(ask)}”</span></p>
    <p class="r-dont"><span class="p-badge p-badge--bad">Don't ask this</span><span>“${esc(dont)}”</span></p>
  </div>
  <p class="p-tiny p-muted r-why">Why not: ${esc(why)} (${plink(bias)})</p>
</li>`;

let asked = 0;
const scriptHtml = SCRIPT.map(([title, items]) => {
  const start = asked + 1;
  asked += items.length;
  return `<h3>${esc(title)}</h3><ol class="r-script" start="${start}">${items.map(qa).join("")}</ol>`;
}).join("");

// The five-call tracker lives in P.store under "calls".
const saved = P.store.get("calls", []);
const calls = Array.from({ length: 5 }, (_, i) => ({ name: "", date: "", done: false, ...(Array.isArray(saved) ? saved[i] : null) }));
const doneText = () => `${calls.filter((c) => c.done).length} of 5 calls done`;
const callRow = (c, i) => `<li class="r-call">
  <label class="r-field"><span class="p-label">Call ${i + 1}: creator</span><input class="p-input" data-call="${i}" data-k="name" value="${esc(c.name)}" autocomplete="off"></label>
  <label class="r-field"><span class="p-label">Date<span class="p-sr"> of call ${i + 1}</span></span><input class="p-input" type="date" data-call="${i}" data-k="date" value="${esc(c.date)}"></label>
  <label class="p-check r-done"><input type="checkbox" data-call="${i}" data-k="done"${c.done ? " checked" : ""}> Done<span class="p-sr"> with call ${i + 1}</span></label>
</li>`;

// G12.2: [behavior, the question it answers, events that show it, the event it's measured against]
const BEHAVIORS = [
  ["Replies", "Do creators answer offers, and how fast?", ["offer_counter", "offer_yes", "offer_no"], "offer_sent"],
  ["Locks", "Do brands lock the money once they open the link?", ["locked"], "lock_opened"],
  ["Payouts", "Do creators reach the money once they open the get-paid link?", ["received"], "getpaid_opened"],
  ["STOP rate", "Do creators send STOP once offers start?", ["stop"], "offer_sent"],
];

// G12.3: the conversions Part 6 names, as [label, numerator, denominator], keyed by stage.
const CONV = {
  Start: ["Consent rate", "consent_yes", "dm_first"],
  Lock: ["Opened links that got locked", "locked", "lock_opened"],
  "Get paid": ["Opened links that reached received", "received", "getpaid_opened"],
};
const share = (a, b) => (b ? `${a} of ${b} (${Math.round((a / b) * 100)}%)` : "no data yet");
console.assert(share(1, 2) === "1 of 2 (50%)" && share(3, 0) === "no data yet", "research: share() is off");

root.innerHTML = `<div class="r-sections">
  <section class="p-card p-stack" style="--gap:12px" data-idea-anchor aria-labelledby="calls-h">
    <div class="p-spread"><h2 id="calls-h">Five creator calls: a neutral script</h2>${ideaTag("G12.1")}</div>
    <p class="p-small">Five creators from the waitlist, one call each. They use <code>/demo/x</code> and the get-paid page on their own phone, with their own X account, so you see real use, not a staged session (${plink("Hawthorne Effect")}).</p>
    <ul class="p-small r-list">
      <li>They drive; you watch. Don't explain or defend a screen: you're not the creator (${plink("False Consensus Effect")}).</li>
      <li>Ask about the last time, not "usually" or "would you".</li>
      <li>Write down what they do before what they say.</li>
    </ul>
    ${scriptHtml}
    <h3>After each call</h3>
    <ul class="p-small r-list">
      <li>Write it up the same day, and tie each finding to a task in the plan.</li>
      <li>Fix what most of the five hit first, one change at a time (${plink("Pareto Principle")}).</li>
    </ul>
    <h3>Tracker</h3>
    <ol class="r-calls" data-calls>${calls.map(callRow).join("")}</ol>
    <p class="p-small" data-calls-done aria-live="polite">${doneText()}</p>
    <p class="p-tiny p-muted">Saved in this browser only.</p>
  </section>

  <section class="p-card p-stack" style="--gap:12px" data-idea-anchor aria-labelledby="do-h">
    <div class="p-spread"><h2 id="do-h">Judge by what people do, not what they say</h2>${ideaTag("G12.2")}</div>
    <p class="p-small">A call tells you where to look. Behavior tells you what's true. Watch these four; their counts are in the funnel below.</p>
    <dl class="r-do">${BEHAVIORS.map(([label, question, evs, base]) => `<div><dt>${esc(label)}</dt><dd>${esc(question)} <span class="p-small p-muted">${evs.map(code).join(", ")} against ${code(base)}</span></dd></div>`).join("")}</dl>
    <h3>Why there's no NPS</h3>
    <p class="p-small">A 0–10 "how likely are you to recommend us?" score is noise: it asks about a future nobody can predict, and people answer to be polite (${plink("Survey Bias")}). Ask one thing about what just happened instead. The receipt asks "Work with ${esc(DEAL.brand)} again? Yes / No", and the answers feed brand vetting (<a href="cases.html#case-31">case study 31</a>).</p>
  </section>

  <section class="p-card p-stack" style="--gap:12px" data-idea-anchor aria-labelledby="funnel-h">
    <div class="p-spread"><h2 id="funnel-h">Live funnel</h2>${ideaTag("G12.3")}</div>
    <p class="p-note">Baseline first: the plan invents no targets. Count what happens on real traffic, then change one thing at a time. The numbers here are your clicks in this prototype.</p>
    <p class="p-small p-muted"><span data-total></span> · Bars compare how many events each stage has fired.</p>
    <ol class="r-funnel" data-funnel></ol>
    <div class="p-spread"><h3>Raw events: the latest 50</h3><button type="button" class="p-btn p-btn--ghost p-btn--small" data-clear>Clear events</button></div>
    <div class="p-table-wrap"><table class="p-table r-raw"><thead><tr><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Page</th><th scope="col">Data</th></tr></thead><tbody data-raw></tbody></table></div>
  </section>
</div>`;

const saveCall = (e) => {
  const el = e.target;
  if (!el.dataset.k) return;
  calls[el.dataset.call][el.dataset.k] = el.type === "checkbox" ? el.checked : el.value;
  P.store.set("calls", calls);
  root.querySelector("[data-calls-done]").textContent = doneText();
};
const tracker = root.querySelector("[data-calls]");
tracker.addEventListener("input", saveCall);
tracker.addEventListener("change", saveCall);
root.querySelector("[data-clear]").addEventListener("click", () => P.clearEvents());

function renderFunnel() {
  const all = P.events();
  const counts = {};
  for (const e of all) counts[e.name] = (counts[e.name] || 0) + 1;
  const stages = window.PLAN?.events ?? [];
  const totals = stages.map((s) => s.events.reduce((n, ev) => n + (counts[ev] || 0), 0));
  const max = Math.max(1, ...totals);
  const time = (t) => new Date(t).toLocaleTimeString("en-GB");

  root.querySelector("[data-total]").textContent = `${all.length} ${all.length === 1 ? "event" : "events"} in the log`;
  root.querySelector("[data-funnel]").innerHTML = stages.map((s, i) => {
    const c = CONV[s.stage];
    return `<li class="r-stage">
      <div class="p-spread"><h3>${esc(s.stage)}</h3><span class="p-small p-num">${totals[i]} ${totals[i] === 1 ? "event" : "events"}</span></div>
      <div class="r-bar" aria-hidden="true"><span style="width:${(100 * totals[i]) / max}%"></span></div>
      <ul class="r-evs">${s.events.map((ev) => `<li class="p-chip${counts[ev] ? "" : " r-zero"}">${code(ev)} <strong class="p-num">${counts[ev] || 0}</strong></li>`).join("")}</ul>
      ${c ? `<p class="p-small">${esc(c[0])}: <strong class="p-num">${share(counts[c[1]] || 0, counts[c[2]] || 0)}</strong> <span class="p-muted">(${code(c[1])} / ${code(c[2])})</span></p>` : ""}
      <p class="p-tiny p-muted">Watch: ${esc(s.metric)}</p>
    </li>`;
  }).join("");
  root.querySelector("[data-raw]").innerHTML = all.slice(-50).reverse().map((e) => `<tr><td class="p-num">${time(e.t)}</td><td>${code(e.name)}</td><td>${esc(e.page)}</td><td>${Object.keys(e.data || {}).length ? esc(JSON.stringify(e.data)) : '<span class="p-muted">—</span>'}</td></tr>`).join("")
    || `<tr><td colspan="4" class="p-muted">No events yet. Walk the story on <a href="dm.html">X DMs</a>, the <a href="lock.html">lock link</a> and the <a href="paid.html">get-paid link</a>; this page updates as you go.</td></tr>`;
}

renderFunnel();
P.on("proto:event", renderFunnel);
P.on("storage", renderFunnel);
