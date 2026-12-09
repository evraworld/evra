/* G9 · The evra.world waitlist page inside a preview frame, plus @evra's pinned post on X.
   Made-up data. "Join the waitlist" only logs an event: nothing is sent and nothing leaves the page. */
const root = P.mount({
  page: "site",
  title: "Waitlist and pinned post",
  lead: "The evra.world landing page in a preview frame, and @evra's pinned post on X. One main action: message @evra on X.",
  tasks: ["G9"],
});

const D = P.DEAL;
const PLACES_LEFT = 412; // made up; shown only when decision 11 says the cap is real (same number as referral.js)
const ONE_LINER = "EVRA's AI agent connects Indian creators with brands worldwide on autopilot, and gets them paid on approval.";
const COPY = {
  creator: {
    sub: "EVRA's AI agent brings you brand deals from around the world, right in your X DMs. You're paid in rupees when the brand approves, and you pay nothing.",
    pains: ["Paid 60–120 days late, if at all.", "Lowball offers in your DMs.", "Fake “managers” who take a cut, or vanish."],
    fix: "With EVRA, the brand locks the money before you post, lowballs get a counter at your rate, and nobody takes a cut from you.",
    steps: [
      "DM @evra the word “rate” to see what creators like you get paid.",
      "Brands send offers. EVRA counters anything below your minimum, and you reply YES or NO.",
      "The brand locks the money before you post. You're paid in rupees when they approve.",
    ],
    paidLine: `${D.first} gets ${P.money(D.amountCents, "INR")} in her bank when ${D.brand} approves the post.`,
    dm: "rate",
  },
  brand: {
    sub: "Book Indian creators from anywhere. EVRA's AI agent agrees each deal in your X DMs, and you pay 5% only on work you approve.",
    pains: ["Paying up front for posts that never go live.", "Weeks of back-and-forth to agree a rate.", "Paying creators across borders and currencies."],
    fix: "With EVRA, the agent agrees the rate in DMs, your money is held until you approve, and the creator is paid in rupees.",
    steps: [
      "DM @evra what you need: the product, the market and your budget.",
      "EVRA's agent finds Indian creators who fit, and agrees each rate in DMs.",
      "Lock the payment. The creator is paid only when you approve the post.",
    ],
    paidLine: `${D.brand} paid ${P.money(D.amountCents + D.feeCents, "AED")}, the 5% fee included, and only after approving the post.`,
    dm: "brand",
  },
};
const JOINED = "On the live site, X opens with this DM ready to send. Nothing was sent from this prototype.";
const THANKS = "Thanks. That's the only question we'll ask.";
const REPLIED = `@evra sends @${D.handle} one DM: the consent message. Nobody who didn't reply gets a DM.`;
const REPLIES = [["Aisha", "aisha.makes"], ["Rohan", "rohan_eats"], ["Kavya", "kavya.fits"], ["Dev", "dev.travels"]];

let role = null; // null until answered; the sections below show the creator version meanwhile
let squint = false, joined = false, replied = false, answered = false, answer = "";

const reply = (name, handle) => `<li class="x-reply"><span class="p-avatar">${P.initials(name)}</span><span><strong>${name}</strong> <span class="p-muted">@${handle}</span><br>in</span></li>`;

function render() {
  const c = COPY[role ?? "creator"];
  const link = `https://x.com/messages/compose?recipient_id=<@evra id>&text=${c.dm}`;
  const capReal = P.decision("D11");
  root.innerHTML = `
  <div class="site-layout">
    <section class="p-card site-frame" aria-label="Landing page preview">
      <div class="site-bar">
        <span class="site-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="site-url">evra.world</span>
        <label class="p-switch"><input type="checkbox" data-squint${squint ? " checked" : ""}> Squint test</label>
        ${P.ideaTag("G9.1")}
      </div>
      <div class="site${squint ? " site--squint" : ""}" data-site>
        <p class="site-logo">EVRA</p>

        <div class="site-ask" role="group" aria-labelledby="site-q">
          <div class="p-row"><p id="site-q" class="site-q">Are you a creator or a brand?</p>${P.ideaTag("G9.2")}</div>
          <div class="p-row">
            ${["creator", "brand"].map((r) => `<button type="button" class="p-btn p-btn--ghost p-btn--small site-role" data-role="${r}" aria-pressed="${role === r}">I'm a ${r}</button>`).join("")}
          </div>
          ${role ? "" : '<p class="p-tiny p-muted">Pick one and the page changes to fit you.</p>'}
        </div>

        <div class="site-hero">
          <div class="p-spread"><h2 class="site-tagline">Deals on autopilot.<br>Paid on approval.</h2>${P.ideaTag("G9.1")}</div>
          <p class="site-sub">${role ? c.sub : ONE_LINER}</p>
        </div>

        <div class="site-block">
          <div class="p-row"><h3>Sound familiar?</h3>${P.ideaTag("G9.4")}</div>
          <ul class="site-list">${c.pains.map((x) => `<li>${x}</li>`).join("")}</ul>
          <p>${c.fix}</p>
        </div>

        <div class="site-block">
          <div class="p-row"><h3>How it works</h3>${P.ideaTag("G9.3")}</div>
          <ol class="site-list">${c.steps.map((x) => `<li>${x}</li>`).join("")}</ol>
          <div class="site-deal">
            <span class="p-badge p-badge--warn">Example</span>
            <p><strong>${D.brand}</strong> → <strong>${D.first}</strong> <span class="p-muted">· ${D.work}</span></p>
            <p class="site-deal__amt">${P.money(D.amountCents, "INR")}</p>
            <span class="p-badge p-badge--ok">Paid on approval</span>
            <p class="p-small">${c.paidLine}</p>
          </div>
        </div>

        <div class="site-block">
          ${capReal ? `<p class="site-cap">Founding Creators: ${PLACES_LEFT} of 1,000 places left, because the founding cut of 20% is funded only for the first 1,000. ${P.ideaTag("G9.5")}</p>` : ""}
          <button type="button" class="p-btn site-cta" data-act="join">Join the waitlist</button>
          <p class="p-small">It opens a DM to @evra on X, pre-filled with “${c.dm}”. Send it and you're on the list.</p>
          <code class="site-link">${P.esc(link)}</code>
          <p class="p-small p-muted" role="status" data-join-status>${joined ? JOINED : ""}</p>
        </div>

        <div class="site-opt">
          <div class="p-row"><span class="p-badge">Optional</span>${P.ideaTag("G9.6")}</div>
          <label class="p-label" for="site-research">What was your last brand deal, and how long did payment take? (optional)</label>
          <textarea id="site-research" class="p-textarea" rows="2" data-answer aria-describedby="site-research-hint">${P.esc(answer)}</textarea>
          <p id="site-research-hint" class="p-tiny p-muted">Skip it if you like. Joining works the same either way.</p>
          <div class="p-row">
            <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="answer"${answer.trim() ? "" : " disabled"}>Send answer</button>
            <span class="p-small p-muted" role="status" data-answer-status>${answered ? THANKS : ""}</span>
          </div>
        </div>
      </div>
    </section>

    <div class="p-stack">
      <section class="p-card p-stack" aria-labelledby="pin-h">
        <div class="p-spread"><h2 id="pin-h">The pinned post on X</h2>${P.ideaTag("G9.7")}</div>
        <article class="x-post">
          <div class="p-row"><span class="p-avatar p-avatar--ink">E</span><span><strong>EVRA</strong> <span class="p-muted">@evra · Pinned</span><br><span class="p-tiny p-muted">Automated account, run by EVRA</span></span></div>
          <p>Deals on autopilot. Paid on approval.</p>
          <p>Indian creators: EVRA's AI agent brings you brand deals from around the world, right in your X DMs.</p>
          <p><strong>Reply “in” and EVRA's bot will DM you.</strong></p>
        </article>
        <ul class="x-replies" aria-label="Replies">
          ${REPLIES.map(([n, h]) => reply(n, h)).join("")}
          ${replied ? reply(D.first, D.handle) : ""}
        </ul>
        <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="reply-in" aria-disabled="${replied}">${replied ? "You replied “in”" : `Reply “in” as @${D.handle}`}</button>
        <p class="p-small" role="status">${replied ? REPLIED : ""}</p>
        <p class="p-note">The public replies are the social proof: people see others joining. Only people who reply “in” get a DM, because X's rules allow no unsolicited DMs. These replies are made up; the real post shows only real ones.</p>
      </section>

      <section class="p-card p-stack" aria-labelledby="notes-h">
        <h2 id="notes-h">Notes for the founders</h2>
        <p class="p-note"><strong>Squint test.</strong> Tick it in the preview's top bar. Blurred, the tagline should still read first and the one violet button second.</p>
        <p class="p-note${capReal ? " p-note--ok" : ""}">${P.ideaTag("G9.5")} <strong>Decision 11 is ${capReal ? "on" : "off"}.</strong> ${capReal
          ? "The page shows the real number of Founding places left and why the cap exists. That follows guardrail 1: scarcity only when it's real, with its reason and the count. No countdown, no wheel, no “hurry”."
          : "The cap isn't real, so the page says nothing about scarcity: no count, no countdown, no “spots left”. That follows guardrail 1: no made-up urgency."} Flip it under Decisions, top right.</p>
      </section>
    </div>
  </div>`;
}

root.addEventListener("click", (e) => {
  const roleBtn = e.target.closest("[data-role]");
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (roleBtn) {
    role = roleBtn.dataset.role;
    P.log("waitlist_role", { role });
    render();
    root.querySelector(`[data-role="${role}"]`).focus();
  } else if (act === "join") {
    joined = true;
    P.log("waitlist_join", { role: role ?? "unanswered" });
    root.querySelector("[data-join-status]").textContent = JOINED;
  } else if (act === "answer" && answer.trim()) {
    answered = true;
    P.log("waitlist_research_answer", { role: role ?? "unanswered", answer: answer.trim() });
    root.querySelector("[data-answer-status]").textContent = THANKS;
  } else if (act === "reply-in" && !replied) {
    replied = true;
    P.log("pinned_reply_in", { handle: D.handle });
    render();
    root.querySelector('[data-act="reply-in"]').focus();
  }
});

root.addEventListener("change", (e) => {
  if (!e.target.matches("[data-squint]")) return;
  squint = e.target.checked;
  root.querySelector("[data-site]").classList.toggle("site--squint", squint);
  P.log("squint_test", { on: squint });
});

root.addEventListener("input", (e) => {
  if (!e.target.matches("[data-answer]")) return;
  answer = e.target.value;
  root.querySelector('[data-act="answer"]').disabled = !answer.trim();
});

P.on("proto:decisions", render);
render();
