// G11: the pitch video as a storyboard. "Say" lines are from MASTER_PLAN.md Appendix A; the frames are sketches to record from the demo.
const root = P.mount({
  page: "pitch",
  title: "Pitch video storyboard",
  lead: "The pitch script row by row: what Fahmin says, what's on screen, and the principles each row uses. The three ideas to add sit in rows 4, 6 and 7.",
  tasks: ["G11"],
});
const { esc, money, DEAL, ideaTag } = P;

const PRINCIPLES = Object.fromEntries((window.PLAN?.principles ?? []).map((p) => [p.name, p]));
const chip = (name) => `<a class="p-chip" href="principles.html#principle-${PRINCIPLES[name]?.n}" title="${esc(PRINCIPLES[name]?.plain)}">${esc(name)}</a>`;
const inr = (cents) => money(cents, "INR");
const secs = (t) => t.split(":").reduce((m, s) => m * 60 + Number(s), 0);
const dur = (time) => secs(time.split("–")[1]) - secs(time.split("–")[0]);

// One entry per script row. `before`/`after` are stage directions; `done` marks what the script already does.
const ROWS = [
  {
    name: "Intro", time: "0:00–0:06",
    say: "Hi, I'm Fahmin, and this is [Name]. We're the team behind EVRA.",
    screen: `Both of you in frame, with lower thirds "Fahmin · [role]" and "[Name] · [role]". Then cut to Fahmin alone.`,
    sound: "Soft whoosh in; the music bed starts.",
    principles: ["Serial Position Effect", "Sensory Appeal"],
  },
  {
    name: "The problem", time: "0:06–0:18",
    say: "Every brand deal starts with a connection. Today that connection runs on cold DMs, middlemen and trust, and the creator often waits two to four months to get paid.",
    screen: `Floating cards: a cold DM, "Agency fee", "Payment pending: 74 days". Stat chips: "55% of Indian creators lost deals: no verified way for brands to reach them · HashFame, 2025" and "60–120 days to get paid · exchange4media, 2025".`,
    sound: `Notification pings, one error buzz; a clock ticks under "two to four months".`,
    principles: ["Serial Position Effect", "Picture Superiority Effect", "Hyperbolic Discounting", "Sensory Appeal"],
    done: "The opening statistic",
  },
  {
    name: "What EVRA is", time: "0:18–0:27",
    say: "So we built EVRA: an AI agent that connects Indian creators with brands worldwide, on autopilot, and gets them paid on approval.",
    screen: `The line fills in word by word; "on autopilot" and "paid on approval" are underlined in purple.`,
    sound: "One soft pop.",
    principles: ["Hyperbolic Discounting"],
  },
  {
    name: "Sara's story", time: "0:27–0:52",
    say: "Sara, a beauty creator in Mumbai, DMs EVRA on X once. From then on, the agent finds her deals. A Dubai skincare brand wants a creator like her: EVRA connects them, negotiates at her rate, and waits for her yes. The brand locks the money before she posts. After approval, she taps one link, signs in with X, and gets paid in rupees.",
    screen: `Product concept: Sara's DM; an "Agent working" pulse; the brand's card and Sara's card joined by a line; the offer with her counter; "YES"; "Payment locked"; the post and "Approved"; the link, Sign in with X, "Receive"; a rupee credit alert. Small text: "Product concept".`,
    sound: `Typing taps; a snap when the cards join; a lock click on "locks"; a chime on "rupees".`,
    principles: ["Storytelling Effect", "Singularity Effect", "Picture Superiority Effect", "Peak-End Rule", "Sensory Appeal"],
    done: "Sara's story",
    idea: dmFrame,
  },
  {
    name: "Under the hood", time: "0:52–1:07",
    // The pitch is for ecosystem judges, so this row keeps the script's technical words (allowed in pitch cuts, not in user copy).
    say: "Under the hood, Sara's deal is a cross-border payment: dirhams in, stablecoins held in a smart-contract escrow, rupees out through licensed partners. She never touches crypto.",
    after: "Then your chain line.",
    screen: `A line on a map from Dubai to Mumbai: AED in → stablecoins in escrow (locked) → licensed partner → INR into Sara's bank. Small text: "Cash-out partners: integrating". Chain logo slot.`,
    sound: `A soft click; a "ka-ching" on "rupees".`,
    principles: ["Picture Superiority Effect", "Streisand Effect"],
    done: `The honest "integrating" label`,
  },
  {
    name: "Proof", time: "1:07–1:20",
    say: "In our test-network run, the creator was paid about eleven seconds after approval. Fifty creators and ten brands are on our waitlist. Brands pay five percent on approved work; creators never pay.",
    screen: `The real screen recording of the test-network payout, with an 11-second timer and the receipt. Then "~11 s · 50 creators + 10 brands · 5% brand fee" and "$400M a year on influencer marketing in India · Kofluence, 2026".`,
    sound: "Timer ticks, three soft pops.",
    principles: ["Streisand Effect", "Hyperbolic Discounting", "Picture Superiority Effect"],
    done: `The honest "test network" label`,
    idea: quoteSlot,
  },
  {
    name: "The close", time: "1:20–1:27",
    before: "Your event line, then:",
    say: "EVRA. Deals on autopilot, paid on approval.",
    screen: "Fahmin's face, then the end card: EVRA logo, the tagline, @evra, the contact line and a logo slot.",
    sound: "Closing whoosh; the bed fades out.",
    principles: ["Serial Position Effect", "Peak-End Rule"],
    done: "The tagline last",
    idea: endCard,
  },
];
console.assert(dur("0:27–0:52") === 25 && ROWS.every((r) => r.principles.every((p) => PRINCIPLES[p])), "pitch: row timing or a principle name is off");

// G11.1: the first frame of row 4, an offer arriving and the counter going out, in X's DM look.
function dmFrame() {
  const offer = `New offer: ${DEAL.brand}, ${DEAL.brandCity}\n${DEAL.work} · ${inr(DEAL.firstOfferCents)} · post by ${DEAL.postBy}\nAbove your ${inr(DEAL.minCents)} minimum, below your ${inr(DEAL.amountCents)} rate.\nReply COUNTER, YES or NO`;
  const counter = `Counter sent to ${DEAL.brand}: ${inr(DEAL.amountCents)}.\nCreators like you got ${inr(DEAL.rangeLowCents)}–${inr(DEAL.rangeHighCents)} in ${DEAL.sample} deals.\nI'll tell you when they answer.`;
  return `<div class="pitch-idea" data-idea-anchor>
    <div class="p-spread"><h3>Opening frame: a familiar X DM</h3>${ideaTag("G11.1")}</div>
    <figure class="pitch-figure">
      <div class="p-phone pitch-dm">
        <div class="p-phone__bar"><span aria-hidden="true">←</span><span class="p-avatar p-avatar--ink" aria-hidden="true">E</span><div><strong>EVRA</strong><div class="p-tiny p-muted">@evra · Automated</div></div></div>
        <div class="p-phone__body">
          <p class="p-msg p-msg--bot">${esc(offer)}</p>
          <p class="p-msg p-msg--me">COUNTER</p>
          <p class="p-msg p-msg--bot">${esc(counter)}</p>
        </div>
        <div class="p-phone__foot" aria-hidden="true"><div class="pitch-compose">Start a new message</div></div>
      </div>
      <figcaption class="p-small p-muted">Row 4 opens here: an offer arrives and Sara's counter goes out.</figcaption>
    </figure>
    <p class="p-note" data-note>Familiarity Bias: viewers know this screen from their own DMs, so the product row needs no explaining (<a href="cases.html#case-30">case study 30</a>). This is only a sketch. Record the real frame from <code>/demo/x</code> in the app, or from <a href="dm.html">dm.html</a> here, and use the same recording in both cuts.</p>
  </div>`;
}

// G11.3: a slot, never a made-up quote.
function quoteSlot() {
  return `<div class="pitch-idea" data-idea-anchor>
    <div class="p-spread"><h3>Creator quote</h3>${ideaTag("G11.3")}</div>
    <blockquote class="pitch-quote">[Quote from a real Founding Creator: add only when you have one]</blockquote>
    <p class="p-note p-note--warn" data-note>Invented testimonials aren't allowed. Quote only a real Founding Creator, with their consent (<a href="guardrails.html#guard-8">guardrail 8</a>). Until you have one, leave the slot out of the edit.</p>
  </div>`;
}

// G11.2: the last frame, EVRA and one ask.
function endCard() {
  return `<div class="pitch-idea" data-idea-anchor>
    <div class="p-spread"><h3>End card: EVRA and one ask</h3>${ideaTag("G11.2")}</div>
    <div class="pitch-end">
      <p class="pitch-end__name">EVRA</p>
      <p class="pitch-end__tag">Deals on autopilot. Paid on approval.</p>
      <a class="pitch-end__ask" href="dm.html">Message @evra on X</a>
    </div>
    <p class="p-note" data-note>White on black is the highest contrast there is, and the violet button is the only color, so the one ask is what people remember (Von Restorff Effect, Peak-End Rule). Here the button opens the X DMs screen.</p>
  </div>`;
}

function row(r, i) {
  const say = `${r.before ? `<span class="pitch-cue">[${esc(r.before)}]</span> ` : ""}“${esc(r.say)}”${r.after ? ` <span class="pitch-cue">[${esc(r.after)}]</span>` : ""}`;
  return `<li class="p-card pitch-row" id="row-${i + 1}">
    <div class="pitch-head">
      <span class="pitch-n" aria-hidden="true">${i + 1}</span>
      <div><h2><span class="p-sr">Row ${i + 1}: </span>${esc(r.name)}</h2><span class="p-small p-muted p-num">${esc(r.time)} · ${dur(r.time)} s</span></div>
      ${r.done ? `<span class="p-row" style="--gap:6px" data-note><span class="p-badge p-badge--ok">Done in the script</span><span class="p-small">${esc(r.done)}</span></span>` : ""}
    </div>
    <div class="p-grid">
      <dl class="pitch-dl">
        <dt>Say</dt><dd class="pitch-say">${say}</dd>
        <dt>On screen</dt><dd>${esc(r.screen)}</dd>
        <dt>Sound</dt><dd>${esc(r.sound)}</dd>
        <dt data-note>Principles</dt><dd class="p-row" style="--gap:6px" data-note>${r.principles.map(chip).join("")}</dd>
      </dl>
      ${r.idea ? r.idea() : ""}
    </div>
  </li>`;
}

const rec = !!P.store.get("pitchRecording", false);
root.innerHTML = `
  <div class="pitch-tools">
    <label class="p-switch"><input type="checkbox" data-rec${rec ? " checked" : ""}> Recording mode: hide the notes</label>
    <span class="p-small p-muted">${ROWS.length} rows · about ${ROWS.at(-1).time.split("–")[1]} · Fahmin speaks every line</span>
  </div>
  <p class="p-note pitch-legend" data-note>Green badges mark what the script already does. To hide the idea tags too, use <strong>Decisions → Hide idea tags</strong>.</p>
  <ol class="pitch-rows">${ROWS.map(row).join("")}</ol>`;

document.body.classList.toggle("pitch-rec", rec);
root.querySelector("[data-rec]").addEventListener("change", (e) => {
  P.store.set("pitchRecording", e.target.checked);
  document.body.classList.toggle("pitch-rec", e.target.checked);
});
