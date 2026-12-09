// Overview: how to use the prototype, your ★ picks, the four founder decisions, and every idea with a link to where it lives.
const root = P.mount({
  page: "index",
  title: "EVRA growth prototype",
  lead: "Every idea from <code>docs/GROWTH_DESIGN_PLAN.md</code> as a clickable prototype with made-up data. It runs in your browser only and never touches the EVRA app. Tap ☆ on anything you like, then copy your picks at the bottom of this page and send them to Claude to build into the app.",
});

const SCREENS = [
  ["dm.html", "X DMs with @evra", "The whole deal in DMs: consent, setup, the offer and counter, follow-up consent, STOP and pausing.", ["G1", "G2", "G3", "G7"]],
  ["lock.html", "Lock-payment link", "What the brand sees: the full cost up front, a timeline instead of fine print, inbox shortcuts.", ["G4"]],
  ["paid.html", "Get-paid link", "What the creator sees: honest steps, a plain disclosure, real progress, a receipt worth remembering.", ["G5"]],
  ["home.html", "Home", "Creator and brand home: the agent's work, milestones, money states, matches, the monthly recap.", ["G6"]],
  ["site.html", "Waitlist and pinned post", "One action, an example deal before the email, no fake urgency, the reply-'in' post.", ["G9"]],
  ["pricing.html", "Pricing", "Free for creators, 5% on approved work, per deal, opt-in retainers, a three-package rate card.", ["G8"]],
  ["referral.html", "Founding Creator referral", "Asked only after a first payout, a proof card with consent, honest scarcity.", ["G10"]],
  ["pitch.html", "Pitch storyboard", "The 90-second video, row by row, with the DM opening scene and the end card.", ["G11"]],
  ["research.html", "Research and measurement", "The creator call script, the live funnel from your clicks, no NPS.", ["G12"]],
];

function render() {
  const ideas = window.IDEAS;
  const likes = P.likes();
  const tasks = window.PLAN.tasks;
  const s = P.state();
  const byTask = Object.keys(tasks).map((t) => [t, ideas.filter((i) => i.task === t)]);
  const picked = ideas.filter((i) => likes.has(i.id));

  root.innerHTML = `
    <div class="p-grid" style="--min:260px">
      <section class="p-card p-stack" style="--gap:8px">
        <h2>How to use it</h2>
        <ol class="p-small" style="margin:0;padding-left:18px;display:grid;gap:4px">
          <li>Open a screen below and click through it. Start with <a href="dm.html">X DMs</a> and press <strong>Play the whole story</strong>.</li>
          <li>Every idea has a tag like ${P.ideaTag("G4.1", { keep: true })}. Click it to pick it ★.</li>
          <li>Your picks collect in <a href="#picks">Your picks</a>. Copy them and paste them to Claude.</li>
        </ol>
        <p class="p-tiny p-muted">The <strong>Decisions</strong> menu at the top flips founder decisions 8–11 live. <strong>Events</strong> (bottom right) shows the funnel events each click fires.</p>
      </section>
      <section class="p-card p-card--ink p-stack" style="--gap:6px">
        <span class="p-muted p-small">The story so far</span>
        <span class="p-big">${P.esc(stageLabel(s.stage))}</span>
        <span class="p-muted p-small">${P.DEAL.brand} × ${P.DEAL.creator} · ${P.DEAL.work} · ${P.money(P.DEAL.amountCents, "INR")}</span>
        <span class="p-small">${ideas.length} ideas · ${picked.length} picked · ${window.PLAN.principles.length} principles · ${window.PLAN.cases.length} case studies</span>
      </section>
    </div>

    <h2 style="margin:28px 0 12px">Screens</h2>
    <div class="p-grid" style="--min:260px">
      ${SCREENS.map(([href, title, text, ts]) => {
        const n = ideas.filter((i) => ts.includes(i.task)).length;
        const k = ideas.filter((i) => ts.includes(i.task) && likes.has(i.id)).length;
        return `<a class="p-card p-stack" style="--gap:6px;text-decoration:none;color:inherit" href="${href}">
          <div class="p-spread"><strong>${P.esc(title)}</strong><span class="p-badge p-badge--violet">${ts.join(" · ")}</span></div>
          <span class="p-small p-muted">${P.esc(text)}</span>
          <span class="p-tiny">${n} ideas${k ? ` · ${k} picked ★` : ""}</span>
        </a>`;
      }).join("")}
      <a class="p-card p-stack" style="--gap:6px;text-decoration:none;color:inherit" href="principles.html"><strong>The reference</strong><span class="p-small p-muted">All 106 principles, all 52 case studies, and the 13 guardrails, each linked to the ideas that use them.</span></a>
    </div>

    <section id="picks" class="p-card p-stack" style="--gap:10px;margin-top:28px" data-idea-anchor>
      <div class="p-spread">
        <h2>Your picks <span class="p-muted">(${picked.length})</span></h2>
        <div class="p-row" style="--gap:8px">
          <button type="button" class="p-btn p-btn--violet p-btn--small" data-copy ${picked.length ? "" : "disabled"}>Copy picks for Claude</button>
          <button type="button" class="p-btn p-btn--ghost p-btn--small" data-clear ${picked.length ? "" : "disabled"}>Clear picks</button>
        </div>
      </div>
      ${picked.length ? `<ul class="p-stack" style="--gap:6px;margin:0;padding-left:0;list-style:none">${picked.map((i) => `<li class="p-row" style="--gap:8px">${P.ideaTag(i.id, { keep: true })}<span>${P.esc(i.title)}</span><a class="p-small" href="${i.page}#idea-${i.id}">See it</a></li>`).join("")}</ul>` : `<p class="p-muted">Nothing picked yet. Tap ☆ on any idea, on any screen.</p>`}
      <p class="p-tiny p-muted" data-copied aria-live="polite"></p>
    </section>

    <section class="p-card p-stack" style="--gap:12px;margin-top:20px">
      <h2>Founder decisions 8–11</h2>
      <p class="p-small p-muted">These change how the screens behave. Flip them and click through again.</p>
      ${window.PLAN.decisions.map((d) => `<label class="p-check"><input type="checkbox" data-decision="D${d.n}" ${P.decision("D" + d.n) ? "checked" : ""}><span><strong>${d.n}. ${P.esc(d.title)}</strong><br><span class="p-small p-muted">${P.esc(d.text)}</span></span></label>`).join("")}
    </section>

    <h2 style="margin:28px 0 12px">All ${ideas.length} ideas, by task</h2>
    <div class="p-stack" style="--gap:16px">
      ${byTask.map(([t, list]) => `
        <section class="p-card p-stack" style="--gap:8px" id="task-${t}">
          <div class="p-spread"><h3>${t}. ${P.esc(tasks[t].title)}</h3><span class="p-small p-muted">${P.esc(tasks[t].when)}</span></div>
          <div class="p-table-wrap"><table class="p-table">
            <thead><tr><th>Pick</th><th>Idea</th><th>Where</th><th>Built on</th></tr></thead>
            <tbody>${list.map((i) => `
              <tr>
                <td>${P.ideaTag(i.id, { keep: true })}</td>
                <td>${P.esc(i.title)}${i.decision ? ` <span class="p-badge p-badge--warn">decision ${i.decision.slice(1)}</span>` : ""}</td>
                <td><a href="${i.page}#idea-${i.id}">See it</a></td>
                <td class="p-tiny p-muted">${i.principles.slice(0, 3).map(P.esc).join(", ")}${i.principles.length > 3 ? "…" : ""}<br>Cases ${i.cases.map((c) => `<a href="cases.html#case-${c}">${c}</a>`).join(", ")}</td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </section>`).join("")}
    </div>`;

  root.querySelectorAll("input[data-decision]").forEach((el) => el.addEventListener("change", () => P.setDecision(el.dataset.decision, el.checked)));
  root.querySelector("[data-copy]")?.addEventListener("click", copyPicks);
  root.querySelector("[data-clear]")?.addEventListener("click", () => {
    if (!confirm("Clear all your picks?")) return;
    P.store.set("likes", []);
    P.syncIdeaTags();
    render();
  });
  P.syncIdeaTags();
}

function stageLabel(stage) {
  return { none: "Not started", offered: "Offer sent", countered: "Countered", agreed: "Deal agreed", locked: "Payment locked", posted: "Post sent", approved: "Approved", paid: "Paid" }[stage] ?? stage;
}

async function copyPicks() {
  const picked = window.IDEAS.filter((i) => P.likes().has(i.id));
  const text = ["Build these ideas from the growth prototype (docs/GROWTH_DESIGN_PLAN.md) into the app:", ...picked.map((i) => `- ${i.id}: ${i.title} (prototype: ${i.page})`), "", `Decisions: ${Object.entries(P.decisions()).map(([k, v]) => `${k} ${v ? "yes" : "no"}`).join(", ")}`].join("\n");
  const out = root.querySelector("[data-copied]");
  try {
    await navigator.clipboard.writeText(text);
    out.textContent = `Copied ${picked.length} picks.`;
  } catch {
    out.textContent = "Couldn't copy automatically. Select the list above and copy it.";
  }
}

P.on("proto:likes", render);
P.on("proto:decisions", render);
P.on("proto:state", render);
render();
