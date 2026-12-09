// The story as a script: every step is one event for the engine. A preset is a point in a script,
// rebuilt by replaying from a fresh state, so every preset is exactly what the real flow would produce.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const c = (text, label, docs) => ({ ev: { t: "dm", who: "creator", text }, who: "creator", label, docs });
  const b = (text, label, docs) => ({ ev: { t: "dm", who: "brand", text }, who: "brand", label, docs });
  const w = (a, data, label, page, docs) => ({ ev: { t: "web", a, data }, who: page, label, docs });
  const time = (days, label, docs) => ({ ev: { t: "time", days }, who: "clock", label, docs });
  // One reading by EVRA's worker: the post's count (likes, views or impressions) at a check.
  const m = (value, label, docs) => ({ ev: { t: "metric", value }, who: "worker", label, docs });
  // A named checkpoint: presets say "up to the lock" instead of counting steps.
  const at = (key, step) => Object.assign(step, { key });
  const upto = (list, key) => list.slice(0, list.findIndex((st) => st.key === key) + 1);

  // ---- the shared pieces of every story ----
  const SETUP = [
    at("first_dm", c("rate", "Sara taps EVRA's DM link and sends \"rate\"", "consent")),
    at("consent", c("YES", "Sara says YES; Evra sends the 30-second setup card", "setup")),
    w("setup_open", { ch: "x" }, "Sara opens the setup card from the DM", "setup", "tap"),
    at("setup_done", w("setup_saved", { niches: ["Beauty", "Skincare"], makes: ["Reel", "Story"], minCents: D.creator.minCents, avoid: null }, "Sara taps beauty, skincare, Reels and Stories, and slides her minimum to $355", "setup", "tap")),
    at("followups", c("YES", "Sara allows offers and bounties (at most 3 a week)", "followups")),
    at("ig_claim", c("I also have an Instagram with 50k followers", "Sara mentions her Instagram; Evra sends the connect card", "igClaim")),
    w("ig_open", {}, "Sara opens the connect card", "instagram", "igProof"),
    at("ig_done", w("ig_connected", { followers: D.creator.followers.instagram, show: true }, "Sara signs in on Instagram: 32,400 followers, checked", "instagram", "igProof")),
  ];
  const BRAND_START = [
    at("brand_first", b("Hi, we're looking for creators", "Glow Co. messages @evra for the first time", "brandStart")),
    at("brand_consent", b("YES", "Glow Co. says YES to its consent message", "brandStart")),
  ];
  const BRIEF_TEXT = at("brief", b(D.deal.briefText, "Glow Co. sends the brief in one message; Evra echoes it and shows the best match with checked numbers", "brief"));
  const briefPage = (terms, label) => [
    w("brief_open", {}, "Glow Co. opens the brief card", "brief", "briefPage"),
    at("brief", w("brief_saved", { text: D.deal.briefText, offerCents: D.deal.offerCents, work: D.deal.work, terms }, label, "brief", "plan")),
  ];
  const DEAL = [
    at("go", b("GO", "Glow Co. says GO: Sara gets the offer, with why it fits her", "offer")),
    at("counter", c("COUNTER", "Sara counters at her rate card", "counter")),
    at("brand_yes", b("YES", "Glow Co. agrees to $500", "brandYes")),
    at("agreed", c("YES", "Sara confirms; Glow Co. gets the lock card", "agreed")),
  ];
  const LOCK = [
    w("lock_open", {}, "Glow Co. opens the lock card", "lock", "lock"),
    w("lock_code_ok", {}, "Glow Co. signs in with X (once per browser)", "lock", "lock"),
    w("lock_method", { method: "card" }, "Glow Co. picks how to pay", "lock", "lock"),
    at("locked", w("lock_locked", { method: "card" }, "Glow Co. locks $525", "lock", "locked")),
  ];
  const POST = [
    at("post_eve", time(8, "Eight days pass: the night before the deadline, Evra sends Sara the brief's checklist", "postDay")),
    at("posted", c(D.deal.postUrl, "Sara posts and sends the link; Glow Co. gets the review card", "posted")),
  ];
  const collectFirst = (what, docs, lastDocs) => [
    w("paid_open", {}, `Sara opens the get-paid card for ${what}`, "paid", docs),
    w("paid_x_signin", {}, "Sara signs in with X", "paid", docs),
    w("paid_link_account", {}, "Sara ticks \"link my X account\"", "paid", docs),
    w("paid_bank_saved", { label: D.bank }, "Sara adds her bank once", "paid", docs),
    at("received", w("paid_received", {}, `Sara collects ${what}`, "paid", lastDocs || docs)),
  ];
  const collectAgain = (what) => [
    w("paid_open", {}, "Sara opens the new get-paid card", "paid", "paid"),
    w("paid_x_signin", {}, "Sara signs in with X again", "paid", "paid"),
    w("paid_received", {}, `Sara collects ${what}`, "paid", "received"),
  ];

  // The main story, start to finish: paid on approval.
  const MAIN = [
    ...SETUP, ...BRAND_START, BRIEF_TEXT, ...DEAL, ...LOCK, ...POST,
    at("approved", b("APPROVE", "Glow Co. approves; Sara gets the get-paid card", "approved")),
    ...collectFirst("$500", "paid", "received"),
    w("paid_brand_answer", { answer: "yes" }, "Sara answers the optional brand question", "paid", "receipt"),
    w("referral_shown", {}, "The one referral ask appears", "paid", "receipt"),
  ];

  // Half upfront, half once it's posted and approved: chosen on the brief page.
  const UPFRONT = [
    ...SETUP, ...BRAND_START, ...briefPage({ upfrontPct: 50 }, "Glow Co. picks on the brief page: half upfront, half after the post is approved"),
    ...DEAL, ...LOCK,
    ...collectFirst("her $250 upfront", "upfront"),
    ...POST,
    b("APPROVE", "Glow Co. approves; the other half is released", "approved"),
    ...collectAgain("the other $250"),
  ];
  // Half on approval, half at a views goal checked by EVRA's worker and released by the oracle.
  const KPI = [
    ...SETUP, ...BRAND_START, ...briefPage({ kpiPct: 50, kpi: { metric: "views", target: 20000, days: 14 } }, "Glow Co. picks on the brief page: half on approval, half at 20,000 views in 14 days"),
    ...DEAL, ...LOCK, ...POST,
    b("APPROVE", "Glow Co. approves; the first half is released", "approved"),
    ...collectFirst("the first $250", "paid"),
    time(2, "Two days pass", "kpiWatch"),
    m(6400, "EVRA's worker checks the Reel: 6,400 views", "kpiWatch"),
    time(2, "Two more days", "kpiWatch"),
    at("kpi_half", m(11800, "Next check: 11,800 views, past halfway", "kpiWatch")),
    time(2, "Two more days", "kpiWatch"),
    m(21300, "21,300 views: goal met. Evra shows both sides the count and asks Glow Co. to confirm", "kpiHit"),
    at("kpi_hit", b("CONFIRM", "Glow Co. confirms; the other half is released", "kpiHit")),
    ...collectAgain("the other $250"),
  ];

  // Each preset = a list of steps to replay. Most are prefixes of a story, so they resume it exactly.
  const PRESETS = [
    { id: "fresh", label: "Never talked to Evra", steps: [], focus: "creator", note: "Both chats are empty. Send a first DM as Sara or Glow Co., join in the app, or press Run end to end." },
    { id: "midsetup", label: "Talked: typed question 1, then left", steps: [MAIN[0], MAIN[1], c("1, 2", "Sara types her niches instead of using the card", "setup")], focus: "creator", note: "Sara said YES and typed her niches, then left. Her next message resumes at question 2, and the setup card still works." },
    { id: "onboarded", label: "Set up, waiting for offers", steps: upto(MAIN, "followups"), focus: "creator", note: "Sara set up on the tap page and allowed offers and bounties. No brand has sent a brief yet, and her Instagram isn't connected." },
    { id: "ig_claimed", label: "Mentioned Instagram: connect card waiting", steps: upto(MAIN, "ig_claim"), focus: "creator", note: "Sara said she has 50k on Instagram. Evra sent the connect card; until she connects, brands only see checked numbers." },
    { id: "ig_connected", label: "Instagram proven, waiting for offers", steps: upto(MAIN, "ig_done"), focus: "creator", note: "Instagram shows 32,400, so that's what brands see. Evra told her kindly, and saved it to Always remember." },
    { id: "followups_no", label: "Said NO to offer DMs", steps: [...upto(MAIN, "setup_done"), c("NO", "Sara says NO to offer and bounty DMs", "followups"), ...BRAND_START, BRIEF_TEXT, DEAL[0]], focus: "brand", note: "Sara declined offer DMs, so Glow Co.'s brief waits. She sees it only if she asks." },
    { id: "offer_waiting", label: "Offer waiting for Sara", steps: upto(MAIN, "go"), focus: "creator", note: "Glow Co. saw Sara's checked numbers and said GO. Sara has an offer with why it fits her: COUNTER, YES or NO." },
    { id: "awaiting_brand", label: "Countered: waiting for the brand", steps: upto(MAIN, "counter"), focus: "brand", note: "Sara countered at $500. Glow Co. needs to answer YES or NO." },
    { id: "awaiting_confirm", label: "Brand said yes: waiting for Sara", steps: upto(MAIN, "brand_yes"), focus: "creator", note: "Glow Co. agreed to Sara's rate. Sara confirms to make it a deal." },
    { id: "awaiting_lock", label: "Agreed: waiting for the brand to lock", steps: upto(MAIN, "agreed"), focus: "brand", note: "The deal is agreed. Glow Co. has the lock card and hasn't used it yet." },
    { id: "lock_nudge", label: "Brand hasn't locked: one nudge each", steps: [...upto(MAIN, "agreed"), time(1, "A day passes without the lock", "lockNudge")], focus: "brand", note: "A day without the lock: Glow Co. gets one nudge with the card, and Sara is told not to post yet." },
    { id: "awaiting_post", label: "Locked: waiting for Sara's post", steps: upto(MAIN, "locked"), focus: "creator", note: "The money is locked. Sara posts, then sends the link." },
    { id: "post_eve", label: "The night before the deadline: the checklist", steps: upto(MAIN, "post_eve"), focus: "creator", note: "Evra sends Sara the brief's must-dos the evening before the post is due, with the time zone." },
    { id: "awaiting_approval", label: "Posted: waiting for approval", steps: upto(MAIN, "posted"), focus: "brand", note: "Sara sent her post. Glow Co. has the review card: APPROVE or CHANGES." },
    { id: "review_day", label: "Brand silent 4 days: the reminder", steps: [...upto(MAIN, "posted"), time(4, "Four days pass with no reply", "reviewDay")], focus: "brand", note: "The day before the post approves itself, Glow Co. gets one reminder saying exactly what happens next." },
    { id: "changes", label: "Brand asked for changes", steps: [...upto(MAIN, "posted"), b("CHANGES: show the texture closer", "Glow Co. asks for one change", "changes")], focus: "creator", note: "Glow Co. used its one round of changes. The money stays locked." },
    { id: "awaiting_payout", label: "Approved: waiting for Sara to collect", steps: upto(MAIN, "approved"), focus: "creator", note: "Glow Co. approved. Sara has the get-paid card and hasn't opened it." },
    { id: "paid", label: "Paid (first deal)", steps: upto(MAIN, "received"), focus: "creator", note: "Sara collected $500. The receipt closes both chats." },
    { id: "paused", label: "Offers paused (ignored twice)", steps: [...upto(MAIN, "go"), time(2, "Two days pass: Sara ignores the offer", "ignored"), time(2, "Two more days: she ignores it again", "paused")], focus: "creator", note: "Offers pause themselves after two ignored offers. They switch back on when Sara writes." },
    { id: "checkin", label: "Declined 3 offers: check-in", steps: [...upto(MAIN, "go"), c("NO", "Sara passes", "declined"), b("GO", "Glow Co. tries again", "offer"), c("NO", "Sara passes again", "declined"), b("GO", "Glow Co. tries once more", "offer"), c("NO", "Sara passes a third time", "checkin")], focus: "creator", note: "After three passes in a row Evra asks once whether to change her minimum or niches." },
    { id: "stopped", label: "STOP sent while money is locked", steps: [...upto(MAIN, "locked"), c("STOP", "Sara sends STOP", "stop")], focus: "creator", note: "STOP works at once. The locked money still reaches Sara through the website." },
    { id: "refunded", label: "Deadline missed: money back to brand", steps: [...upto(MAIN, "locked"), time(10, "Ten days pass with no post", "refund")], focus: "brand", note: "No post by Sat 7 Nov, so the locked money goes back to Glow Co." },
    { id: "second_deal", label: "Second deal (bank already saved)", steps: [...upto(MAIN, "received"), b("GO", "Glow Co. books Sara again", "offer"), c("YES", "Sara takes it at $415", "agreed"), w("lock_open", {}, "Glow Co. opens the new lock card", "lock", "lock"), w("lock_code_ok", {}, "Glow Co. is already signed in", "lock", "lock"), w("lock_locked", {}, "Glow Co. locks the payment", "lock", "locked"), c(D.deal.postUrl, "Sara posts", "posted"), b("APPROVE", "Glow Co. approves", "approved")], focus: "creator", note: "A repeat deal: the get-paid page is two steps, because her bank is saved." },
  ];

  // Group labels for the state menu.
  const GROUP = { main: "Main story: paid on approval", setup: "Setting up: X, the app, Instagram", paths: "Other paths", upfront: "Half upfront", kpi: "Half at a views goal", rules: "MVP rules: review window, cancel, dispute", evra: "Evra's voice: bounties, nudges, memory" };
  for (const p of PRESETS) p.group = p.group || (p.steps.every((st, i) => st === MAIN[i]) ? GROUP.main : GROUP.paths);
  const notice = [...upto(MAIN, "ig_done"), w("ig_changed", { followers: 41200 }, "EVRA's worker sees her Instagram jump to 41,200; Evra asks why", "creator", "notice")];
  PRESETS.push(
    { id: "app_signup", group: GROUP.setup, label: "Joined in the app, never on X", steps: [w("app_join", { who: "creator" }, "Sara joins in the EVRA app and says yes there", "creator", "appSetup"), w("setup_saved", { niches: ["Beauty", "Skincare"], makes: ["Reel", "Story"], minCents: D.creator.minCents, avoid: null, ch: "app" }, "Sara answers the setup screens in the app", "creator", "appSetup"), w("notify_saved", { notify: { offers: true, bounties: true }, ch: "app" }, "Sara picks where Evra reaches her", "creator", "appSetup")], focus: "creator", note: "Sara set up entirely in the app: nothing sent her to X. Her chat with Evra lives in the app's Evra tab." },
    { id: "brand_app", group: GROUP.setup, label: "Brand briefed in the app", steps: [...upto(MAIN, "ig_done"), w("app_join", { who: "brand" }, "Glow Co. joins in the EVRA app", "brand", "appSetup"), w("brief_saved", { text: D.deal.briefText, offerCents: D.deal.offerCents, work: D.deal.work, terms: { upfrontPct: 50 }, ch: "app" }, "Glow Co. picks its brief on the app's brief screens", "brand", "briefPage")], focus: "brand", note: "Glow Co. joined and briefed in the app; Evra's echo and the match arrive in the app's Evra tab, not on X." },
    { id: "plan_upfront", group: GROUP.upfront, label: "Half upfront: collected, waiting for the post", steps: upto(UPFRONT, "received"), focus: "creator", note: "Glow Co. picked half upfront on the brief page. Locking released $250 to Sara at once, and she collected it. The other half waits for the approved post." },
    { id: "kpi_watching", group: GROUP.kpi, label: "Views goal: half paid, watching views", steps: upto(KPI, "kpi_half"), focus: "creator", note: "Half on approval, half if the Reel reaches 20,000 views in 14 days. The first $250 is paid, and EVRA's worker has the Reel at 11,800 views." },
    { id: "kpi_review", group: GROUP.kpi, label: "Views goal: a sudden jump held for a person", steps: [...upto(KPI, "kpi_half"), time(2, "Two more days", "kpiReview"), m(26000, "The views jump from 11,800 to 26,000 in one check", "kpiReview")], focus: "creator", note: "A jump that big between two checks looks bought, so nothing is released until a person clears it in ops → Worker." },
    { id: "kpi_hit", group: GROUP.kpi, label: "Views goal met: the other half is ready", steps: upto(KPI, "kpi_hit"), focus: "creator", note: "The Reel passed 20,000 views by Instagram's count. Glow Co. confirmed, the other $250 was released, and Sara has a new get-paid card." },
    { id: "kpi_self", group: GROUP.kpi, label: "Views goal met, brand silent: Sara releases it", steps: [...upto(KPI, "kpi_hit").slice(0, -1), time(5, "Five days pass with no reply from Glow Co.", "kpiHit"), c("RELEASE", "Sara releases her goal payment herself", "kpiHit")], focus: "creator", note: "Glow Co. never confirmed. After the 5-day review window Sara replied RELEASE and the other $250 was released, so nobody can be ghosted." },
    { id: "kpi_missed", group: GROUP.kpi, label: "Views goal missed: that half goes back", steps: [...upto(KPI, "received"), time(2, "Two days pass", "kpiWatch"), m(6400, "The worker reads 6,400 views", "kpiWatch"), time(4, "Four more days", "kpiWatch"), m(10500, "10,500 views, past halfway", "kpiWatch"), time(4, "Four more days", "kpiWatch"), m(14200, "14,200 views", "kpiWatch"), time(4, "The 14 days end", "kpiMissed")], focus: "brand", note: "Fourteen days ended at 14,200 views. The $250 held for the goal, and its fee, went back to Glow Co. Sara keeps what she was paid on approval." },
    { id: "auto_approved", group: GROUP.rules, label: "Brand silent 5 days: approved automatically", steps: [...upto(MAIN, "posted"), time(5, "Five days pass with no reply from Glow Co.", "autoApprove")], focus: "creator", note: "Glow Co. didn't answer Sara's post for 5 days, so it was approved automatically, as the brand agreed when it locked (the MVP's review window)." },
    { id: "cancelled", group: GROUP.rules, label: "Cancelled before the post: kill fee", steps: [...upto(MAIN, "locked"), b("CANCEL DEAL", "Glow Co. cancels before the post", "cancel")], focus: "brand", note: "Glow Co. cancelled after locking but before Sara posted. She keeps the 25% kill fee ($125), and the rest went back to the brand." },
    { id: "disputed", group: GROUP.rules, label: "Dispute open: the money is frozen", steps: [...upto(MAIN, "posted"), b("DISPUTE", "Glow Co. disputes the post", "dispute")], focus: "brand", note: "Glow Co. disputed Sara's post instead of approving. The money stays locked until a person at EVRA decides (ops → Disputes)." },
    { id: "settled", group: GROUP.rules, label: "Dispute settled 70/30", steps: [...upto(MAIN, "posted"), b("DISPUTE", "Glow Co. disputes the post", "dispute"), b("SPLIT 70", "Glow Co. offers Sara 70%", "settled"), c("AGREE", "Sara agrees; both signed, so the money moves", "settled")], focus: "creator", note: "Glow Co. and Sara both signed a 70/30 split. Sara gets $350 with a new get-paid card, and the rest went back to Glow Co." },
    { id: "bounty_sent", group: GROUP.evra, label: "Bounty sent where Sara last talked", steps: [...upto(MAIN, "ig_done"), w("bounty_post", {}, "Glow Co. posts a bounty; Evra sends it to Sara on X", "creator", "bounty")], focus: "creator", note: "Sara said yes to bounties, so Evra sent this one on X, where she last talked to it, with a card and four quick replies." },
    { id: "bounty_joined", group: GROUP.evra, label: "Joined a bounty", steps: [...upto(MAIN, "ig_done"), w("bounty_post", {}, "Glow Co. posts a bounty", "creator", "bounty"), c("I'm in", "Sara joins it", "bounty")], focus: "creator", note: "Sara joined. She posts by the bounty's date and sends the link here." },
    { id: "bounty_blocked", group: GROUP.evra, label: "Bounty not sent: no permission", steps: [...upto(MAIN, "setup_done"), c("NO", "Sara says NO to offer and bounty DMs", "followups"), w("bounty_post", {}, "A bounty is posted", "creator", "bounty")], focus: "creator", note: "Sara never said yes to bounty messages, so nothing was sent. She'll see it in the app." },
    { id: "notice", group: GROUP.evra, label: "Evra noticed a change and asks", steps: notice, focus: "creator", note: "The worker saw her Instagram jump 27%. Evra asks about it instead of guessing; her answer is offered to Always remember." },
    { id: "memory_saved", group: GROUP.evra, label: "Saved to Always remember", steps: [...notice, c("Yes, a new skincare series", "Sara explains", "notice"), c("YES", "Sara says yes to remembering it", "notice")], focus: "creator", note: "Evra asked before saving. The note now shows under What Evra knows → Always remember, with where it came from." },
  );
  // The whole stories "Run end to end" can play, one per way to pay.
  const STORIES = [
    { id: "approval", label: "Paid on approval", steps: MAIN },
    { id: "upfront", label: "Half upfront", steps: UPFRONT },
    { id: "kpi", label: "Half at 20,000 views", steps: KPI },
  ];

  function replay(steps) {
    let s = EV.engine.init(EV.settings());
    for (const step of steps) s = EV.engine.apply(s, step.ev, EV.settings());
    return s;
  }

  EV.scenarios = {
    MAIN,
    PRESETS,
    preset: (id) => PRESETS.find((p) => p.id === id),
    STORIES,
    story: (id) => STORIES.find((st) => st.id === id) || STORIES[0],
    // The story a list of steps follows from its start (presets are prefixes of a story), or null.
    storyOf: (steps) => STORIES.find((st) => steps.every((x, i) => x === st.steps[i])) || null,
    replay,
    // The runner's script for "Run end to end": always the main story, from a fresh state.
    e2e: () => MAIN,
  };

  // ---------- docs for each kind of step (the docs panel shows these while the story runs) ----------
  const step = (id, title, body, plan, rules, under) => EV.docs.register(`step.${id}`, { title, body, plan, rules, under });
  step("consent", "The first DM, and consent", "<p>Sara taps EVRA's DM link, which opens X with \"rate\" ready to send. EVRA never messages anyone first. Its first reply says it's a bot, who runs it, what it will keep, and how to stop.</p><p>Nothing is stored and nothing is set up until she replies YES.</p>", ["G2.1", "G3.1", "X4", "B1"], ["X's rules: DM only after the person writes first", "Say it's a bot and who runs it", "STOP works at once"]);
  step("setup", "Setup in three short questions", "<p>Each question says what the answer does for her, is numbered \"1 of 3\", and is saved as soon as she answers. If she leaves halfway, her next message picks up at the same question.</p><p>The easiest question comes first, and the last one can be skipped with one word.</p>", ["G2.3", "G2.4", "G2.5", "G2.6", "G2.2"], ["One question per message", "Answers saved as they arrive"]);
  step("firstValue", "Value before any ask", "<p>Before asking for anything else, the bot sums up the rules it will follow for her and shows a real rate range from past deals, with the sample size.</p>", ["G2.7", "G1.4", "G1.7"], ["Real numbers only, with sample sizes"]);
  step("followups", "Asking for offer DMs at the moment it helps", "<p>With decision 8 on, the first YES only covers the chat and the account. Permission for offer DMs is asked right after setup, saying exactly what she'll get: at most 3 a week, and STOP ends them.</p><p>If she says NO, offers wait until she asks for them.</p>", ["G3.1", "G3.2", "G3.3"], ["X's rules: follow-up DMs need permission", "Say exactly what people will get and how often"]);
  step("brandStart", "The brand's side starts the same way", "<p>Glow Co. messages @evra first too, and gets the same kind of consent message, written for a brand.</p>", ["X4"], ["Consent first for brands too"]);
  step("brief", "One brief, one quote", "<p>The brand sends the brief in one message (or taps the brief card). Evra echoes it as one quote: the offer, EVRA's 5% and the total, charged only on posts the brand approves. Then it shows the best match with numbers it has checked (Instagram ✓ if she connected it), and GO is the brand's yes to sending her the offer.</p>", ["B2", "G4.1", "X5"], ["Fees and totals up front, at normal size"]);
  step("offer", "The offer reaches the creator", "<p>The offer leads with the facts she can check at a glance (brand, work, deadline, amount against her rate card) and ends with the three reply words.</p><p>It goes out only if she allowed offer DMs, isn't paused, and is under 3 offers this week.</p>", ["G1.1", "G1.2", "G3.4", "G7.4"], ["At most three replies", "Never says yes for anyone", "Caps: 3 offers a week; no brand can buy priority"]);
  step("counter", "The counter shows its work", "<p>The bot acknowledges at once, shows the data behind the counter (the range from 41 deals) and says when she'll hear back.</p><p>The brand sees the counter in its own currency.</p>", ["G1.3", "G1.4"], ["Acknowledge every message at once"]);
  step("brandYes", "The peak moment", "<p>\"Glow Co. said yes to your rate: $500.\" It's the high point of the deal, so it should feel like one. Sara still confirms it herself.</p>", ["G1.5"], ["Only the person's own YES moves their side"]);
  step("agreed", "Agreed: the brand gets the lock link", "<p>Sara is told not to post until the money is locked. Glow Co. gets a one-time link with the total in its preview, plus what happens next.</p>", ["G1.7", "B1", "G4.2"], ["DM → page → back to X"]);
  step("lock", "The lock-payment page", "<p>Before any sign-in, the page shows Sara's rate, EVRA's 5% and the total, then a timeline instead of small print. The brand signs in with an emailed code, with buttons that open the right inbox.</p><p>Nothing is pre-selected, and there's one action per screen.</p>", ["G4.1", "G4.2", "G4.3", "G4.4", "G4.5", "G4.6", "U1", "U5"], ["Nothing pre-ticked", "One action per screen"]);
  step("locked", "Locked: protected for both sides", "<p>The brand's money is held until it approves the post. It goes back to the brand if Sara doesn't post by the deadline. Sara is told it's \"your $500 locked for you\".</p>", ["G1.6", "G4.7"], ["Money moves only on approval"]);
  step("posted", "The post goes to the brand", "<p>Sara sends the post link in the DM. The brand gets it with two replies: APPROVE pays her, and CHANGES (one round) keeps the money locked.</p>", ["X7"], ["APPROVE releases once"]);
  step("changes", "One round of changes", "<p>The brand's note reaches Sara word for word, and the money stays locked. A second CHANGES is refused politely.</p>", ["X7"], ["The money stays locked during changes"]);
  step("approved", "Approved: the get-paid link", "<p>Sara gets a one-time link that opens only with her X login. The DM says so, so a forwarded link is useless to anyone else.</p>", ["G1.5", "G5.1"], ["The link opens only for the right X account"]);
  step("paid", "The get-paid page", "<p>The page shows the amount and the real number of steps before X sign-in, and explains why the login is needed.</p><p>Then come the unticked \"link my X account\" box under a plain note on what's kept, bank details once, and Receive.</p>", ["G5.1", "G5.2", "G5.3", "G5.4", "B4"], ["Consent box starts unticked", "Bank details only on the website, never in DMs"]);
  step("received", "Paid, and the receipt", "<p>Each step ticks as it really finishes. The receipt names the brand, the post and the amount, and a paid message closes both chats.</p>", ["G5.4", "G5.5", "G1.5"], ["Progress is never faked"]);
  step("receipt", "After the payout", "<p>One optional question about this brand, and the referral ask, only after a first payout. The ask comes as editable text the creator sends herself.</p>", ["G5.6", "G5.7", "G10.1", "G10.2"], ["No referral ask before a payout", "The reward depends on brand deals, never on posting"]);
  step("ignored", "An ignored offer", "<p>No reply in two days counts as ignored. The next offer says offers will pause unless she replies.</p>", ["G7.2"], ["Pause instead of nagging"]);
  step("paused", "Offers pause themselves", "<p>After a second ignored offer, offers stop. Brands are told no creator is ready, and the moment Sara writes again they switch back on.</p>", ["G7.2"], ["Silence never turns into a stream of DMs"]);
  step("declined", "A pass", "<p>When Sara passes, both sides hear it at once. Nothing is agreed, and no guilt copy is used.</p>", ["G7.3"], ["No shame or guilt"]);
  step("checkin", "The check-in after three passes", "<p>One message asks whether to change her minimum or her niches, instead of letting her drift away.</p>", ["G7.3"], ["Ask once, early"]);
  step("stop", "STOP", "<p>STOP clears consent and sends one neutral confirmation. It says what stopped, what happens to locked money (it still arrives, via the website), and how to come back. Then silence.</p>", ["G7.1"], ["STOP at once", "No survey, warning or offer"]);
  step("plan", "The brief picks how to pay", "<p>Glow Co. says how it wants to pay in the brief, in plain words: all on approval (the default), part upfront (\"30% upfront\") or part at a goal (\"half if the Reel hits 3,000 likes in 14 days\"). The bot echoes the plan next to the one quote, and Sara's offer shows it as one line.</p><p>Each plan becomes parts of the same locked payment (the MVP's milestones), each with its own trigger: the lock, the approval or the likes goal.</p>", ["B2", "G4.1", "C10"], ["The brand sees the whole schedule before it locks", "Every part is locked up front; nothing is promised that isn't locked"]);
  step("upfront", "Part upfront", "<p>With an upfront part, locking the money releases that part to Sara at once (30%, $150). She collects it on the same get-paid page, with X login, before she posts. The rest stays locked until Glow Co. approves.</p>", ["G4.1", "G5.1"], ["Upfront money is hers at once", "The rest still needs the approval"]);
  step("kpiWatch", "The likes goal: EVRA's worker checks", "<p>From the moment Sara posts, EVRA's worker reads the Reel every 6 hours through her connected Instagram account and keeps every reading. Sara hears once, at halfway. Both dashboards show the live count, the last check and the deadline.</p><p>A jump bigger than 60% of the goal between two checks looks bought, so it's held for a person and nothing is released until they clear it.</p>", ["C10", "C9", "K10"], ["Readings come from the platform, never from the creator", "Bought likes never release money", "One progress DM, at halfway"]);
  step("kpiHit", "Goal met: the brand confirms", "<p>When a reading passes the goal inside the window, Evra shows both sides the platform's own count and asks the brand to confirm. The brand replies CONFIRM and the goal's part is released; if the brand stays silent for the 5-day review window, the creator can release it herself. EVRA's count never moves money on its own. Sara gets a new get-paid link, and Glow Co. is told the goal was met.</p>", ["C10", "G1.5"], ["Released only when the brand confirms, or by the creator after the review window", "Each payout gets its own receipt"]);
  step("kpiMissed", "Goal missed: that part goes back", "<p>If the window ends below the goal, the goal's part and its fee go back to the brand automatically. What Sara was paid on approval stays hers, and each chat gets one line saying so.</p>", ["C10", "G4.2"], ["Money back is automatic", "Earned money is never taken back"]);
  step("kpiReview", "A suspicious jump is held for a person", "<p>The worker saw the likes jump far faster than the post's history suggests. The reading isn't trusted until a person checks it in ops → Worker: clear it and the oracle signs, or reject it and the goal stays open with the honest count.</p>", ["K10", "C10"], ["People decide anything that looks like fraud", "The creator is told once, without blame"]);
  step("autoApprove", "Silence approves after 5 days", "<p>The MVP's review window: when a brand doesn't answer a delivered post in 5 days, the post is approved automatically, as the brand agreed when it locked. The lock page and the post DM both say so.</p><p>On-chain, a backstop lets anyone release after the window plus 9 days, so the creator is paid even if EVRA is down.</p>", ["X7", "F6"], ["The brand agreed to the review window before locking", "A creator is never left waiting on a silent brand"]);
  step("cancel", "Cancel before the post: the kill fee", "<p>Before the post, the brand can reply CANCEL DEAL or cancel in its dashboard. Sara keeps the 25% kill fee of what was still locked; the rest and its fee go back to the brand. After the post, cancelling isn't possible, and DISPUTE is the way.</p>", ["F6", "F7"], ["A cancellation still pays the creator a share", "\"CANCEL\" alone means STOP, so a deal needs \"CANCEL DEAL\""]);
  step("dispute", "A dispute freezes the money", "<p>Either side can reply DISPUTE after the post. The money stays locked, both get the same message, and a person at EVRA reviews the brief, the post and both chats within 2 working days (ops → Disputes).</p>", ["PB1"], ["Disputes are decided by a person, never by the bot"]);
  step("settled", "Settled: the split", "<p>EVRA's arbiter splits what was locked (70/30 here). Sara gets her share with a new get-paid link, and every screen shows the settled amount, not the original price. EVRA's fee is charged only on her share.</p>", ["PB1"], ["The settled amount is what shows everywhere"]);
  step("tap", "Setup on one tap page", "<p>Instead of typing numbers, Sara taps the card in the DM. One page, three taps: what she posts about, what she makes, and her minimum on a ruler drawn over what creators like her are paid. Evra repeats her picks back in the chat, so the chat stays the record. Typing the answers still works.</p>", ["G2.3", "G2.4", "U1"], ["Tap, don't type", "One question per screen, a progress bar, Continue stays grey until you pick", "The chat confirms whatever the page saved"]);
  step("igClaim", "\"I also have an Instagram\"", "<p>Sara mentions her Instagram in the chat. Evra doesn't trust the number she typed: it sends a connect card instead, so brands only ever see checked numbers.</p>", ["K3"], ["Brands only see checked numbers", "X's rules: linking an X account to another account needs a clear yes first"]);
  step("igProof", "Proving the Instagram account", "<p>The connect page says what EVRA reads (followers and post stats) and never does (post, read messages), asks for a clear yes to link it to her X account, then hands over to Instagram's own sign-in. The checked count replaces what she typed, kindly.</p>", ["K3", "C10"], ["Instagram's own sign-in is the proof", "Show to brands is her choice"], "<p>Real use needs an Instagram creator or business account and Meta's app review (Instagram API with Instagram Login). The same connection lets the worker read views for goal payments.</p>");
  step("briefPage", "The brief on a tap page", "<p>Glow Co. taps the brief card: what to post (with counts), who, a budget slider with a live count of creators who fit, and how to pay as three plan cards with the full total.</p>", ["B2", "G4.1"], ["Only the product description is typed", "Every plan card shows the total including EVRA's 5%"]);
  step("postDay", "The night-before checklist", "<p>Like a day-of briefing: the deadline with its time zone, the brief's must-say points, the label reminder, and what to send back.</p>", ["G7.4"], ["Exact times with the time zone", "One briefing, not a stream of reminders"]);
  step("lockNudge", "One nudge when something didn't happen", "<p>A day after the deal without the lock, Glow Co. gets one nudge with the card, and Sara hears why she should wait. Evra says what it did and what happens next.</p>", ["G7.2"], ["Ask once, then say what happens next", "A quick yes or no is perfect"]);
  step("reviewDay", "The day before auto-approval", "<p>One reminder to the brand: what happens tomorrow, and the exact replies that change it.</p>", ["X7"], ["Say what happens next", "No ticking timers"]);
  step("bounty", "Bounties, where she last talked", "<p>A bounty is an open call: a set price for every approved video. Evra sends a fitting one only to creators who said yes to bounties, on the channel they used last, with four quick replies: I'm in, More like this, Fewer, Stop bounties.</p>", ["G3.4"], ["X's rules: no follow-up DMs without permission", "At most 3 messages a week", "Every bounty asks if they want more like it"]);
  step("notice", "Evra notices a change and asks", "<p>EVRA's worker sees a connected account change (here, a 27% follower jump). Evra asks about it instead of guessing, and offers to keep the answer in Always remember, only with a yes.</p>", ["K2"], ["Only connected accounts, never scraped profiles", "Nothing is saved to memory without a yes"]);
  step("appSetup", "Set up where you are: the app", "<p>Someone who opens the EVRA app sets up in the app: the same consent, the same questions as taps, and the same Evra in the app's Evra tab. Nothing sends them to X, and nothing sends X users to the app.</p>", ["G2.3"], ["Setup happens in the medium the person is using", "One account, one Evra, whatever the medium"]);
  step("refund", "Deadline missed: money back", "<p>No post by the deadline means the locked money goes back to the brand automatically, with a receipt. Nothing is owed by anyone.</p>", ["G4.2"], ["Money back if no post"]);
})();
