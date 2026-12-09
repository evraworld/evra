const root = P.mount({ page: "dm", title: "X DMs with @evra", lead: "Sara Khan, a beauty creator in Mumbai, and Glow Co., a skincare brand in Dubai, each in their own X DM with EVRA's bot. Type as either person, tap a suggested reply, or play the whole story. Made-up data: nothing is sent anywhere.", tasks: ["G1", "G2", "G3", "G7"] });
// The X DM screen (G1, G2, G3, G7): Sara's and Glow Co.'s threads with @evra, run by one small, deterministic engine.
// Threads live in P.store("dm"). The deal stage is the shared story state, so lock.html and paid.html stay in step.

// ---------- data and copy ----------
const D = P.DEAL;
const CAP = 3; // offers per creator per week (G7.4)
const NICHES = ["Beauty", "Skincare", "Fashion", "Food", "Fitness", "Travel"];
const NAME = { sara: D.first, glow: D.brand };
const inr = (c) => P.money(c, "INR");
const aed = (c) => P.money(c, "AED");
const both = (c) => `${aed(c)} (${inr(c)})`;
const fromInr = (rupees) => Math.round((rupees * 100) / P.RATES.INR);
const withFee = (c) => c + Math.round(c / 20); // EVRA's 5% is paid by the brand
const listOf = (items) => new Intl.ListFormat("en-GB").format(items);
const RANGE = `${inr(D.rangeLowCents)}–${inr(D.rangeHighCents)} in ${D.sample} deals`;
const OPTS = NICHES.map((x, i) => `${i + 1} ${x}`);
const SAMPLE = {
  brief: `We need ${D.work} from a Mumbai beauty creator for our SPF launch. Budget ${P.money(D.firstOfferCents, "USD")}, post by 7 Nov.`,
  post: "https://www.instagram.com/reel/DEMOglowspf/",
  changes: "CHANGES: show the SPF texture up close",
};

const RULE = {
  bot: "Say it's a bot and who runs it, and answer only people who write first (X's automation rules).",
  consent: "Consent first: EVRA keeps nothing and sets nothing up until the person replies YES.",
  ask: "Ask for permission at the moment it helps, and say exactly what people get and how often.",
  progress: "Progress is never faked: the question count is real, and each answer is saved as it arrives.",
  data: "Numbers come only from real deal records, with the sample size.",
  noDm: "No unsolicited DMs: offers go only to creators who asked for them.",
  ownYes: "EVRA never says yes for anyone: only a person's own reply moves their side of a deal.",
  money: "Plain money words: the brand pays first, and the creator is paid when they approve.",
  stop: "Leaving takes one word: STOP works in any state, with no survey, offer or warning.",
  quiet: "No shame or guilt when people pass or go quiet.",
  caps: "Paying doesn't buy priority: at most 3 offers a week per creator, and no brand can buy extra DMs.",
};

const Q = {
  q1: `1 of 3: What do you post about?\n${OPTS.slice(0, 3).join(" · ")}\n${OPTS.slice(3).join(" · ")}\nReply 1 to 6. More than one is fine, like 1, 2.`,
  q2: `2 of 3: What's the least you'd take for one Reel? I counter anything below it.\nReply with an amount, like ${inr(D.minCents)}.`,
  q3: "3 of 3: Any brands or categories you won't work with?\nReply SKIP if there aren't any.",
};
const question = (k) => (S.sara.edit ? Q[k].replace(/^\d of 3: /, "") : Q[k]);

const T = {
  consent: (who) =>
    who === "glow"
      ? `Hi ${D.brand}! I'm EVRA's AI agent, a bot run by EVRA. I find creators in India for your brand, and they're paid only when you approve their post. Reply YES and I'll create your EVRA brand account linked to this X account and keep this chat to run your deals. Privacy: evra.world/privacy. Reply STOP anytime.`
      : // with decision 8 off, YES also grants offer DMs, so the consent text has to say so
        `Hi ${D.first}! I'm EVRA's AI agent, a bot run by EVRA. I bring you brand deals at your rate, and you're paid when the brand approves. Reply YES and I'll create your EVRA account linked to this X account${P.decision("D8") ? " and keep this chat to run your deals" : ", keep this chat to run your deals, and DM you when a brand wants you"}. Privacy: evra.world/privacy. Reply STOP anytime.`,
  example: `Example offer (not real)\nA skincare brand offers ${inr(fromInr(35000))} for 1 Reel, post by Fri 13 Nov.\nReal offers come in this shape. No need to answer this one.`,
  followups: () => `Want me to DM you when an offer clears your ${inr(S.sara.setup.minCents)} minimum? At most ${CAP} a week, and STOP ends them. Reply YES or NO.`,
  offer: () =>
    [
      `${D.brand} offers ${inr(D.firstOfferCents)} for ${D.work}, post by ${D.postBy}.`,
      `That clears your ${inr(S.sara.setup.minCents ?? D.minCents)} minimum. Your rate card says ${inr(D.amountCents)}.`,
      S.sara.ignored ? "No reply to the last offer, so I'll pause offers after this one unless you reply." : "",
      "DETAILS shows the full terms. I never say yes for you.",
      "Reply COUNTER, YES or NO.",
    ].filter(Boolean).join("\n"),
  offerShort: () => `${D.brand}'s offer is waiting: ${inr(D.firstOfferCents)} for ${D.work}, post by ${D.postBy}.\nReply COUNTER, YES or NO.`,
  terms: (open) =>
    [
      `Full terms from ${D.brand} (${D.brandCategory}, ${D.brandCity}):`,
      ...D.deliverables.map((x) => `• ${x}`),
      `• Post by ${D.postBy}; one revision allowed`,
      "• The brand pays first, and you're paid when they approve",
      "• EVRA's 5% is paid by the brand, never by you",
      open ? "Reply COUNTER, YES or NO." : "",
    ].filter(Boolean).join("\n"),
  peak: (c) => `${D.brand} said yes to your rate: ${inr(c)} for ${D.work}, post by ${D.postBy}.\nReply YES to confirm the deal, or NO.`,
  locked: (c) => `Your ${inr(c)} is locked for you. Post by ${D.postBy}, then send me the link.`,
  getPaid: (c) => `${D.brand} approved your post! Your ${inr(c)} is ready. The link opens only with your X login (@${D.handle}).`,
  paid: (c) => `Paid: ${inr(c)} is on its way to ${P.state().bank || "your bank"}.\nReceipt ${D.receipt} · ${D.title} · EVRA fee ${inr(0)}\nNice work, ${D.first}. Deal done.`,
  brief: () =>
    [
      "Here's your brief as I read it:",
      `• Work: ${D.work}`,
      `• Creators: ${D.niche}, ${D.city}`,
      `• Budget: ${both(D.firstOfferCents)}, plus EVRA's 5%, only on approved work`,
      `• Post by ${D.postBy}`,
      "Nobody is booked until the creator says yes. Reply GO to share it.",
    ].join("\n"),
  counter: (c) => `${D.creator} (@${D.handle}, beauty creator in ${D.city}) counters at ${both(c)} for ${D.work}, post by ${D.postBy}.\nCreators like her got ${RANGE}.\nReply YES or NO.`,
  fund: (c) => `${D.first} said yes: ${both(c)} for ${D.work}, post by ${D.postBy}.\nLock ${aed(withFee(c))}, her rate plus EVRA's 5% fee, so she can start. It's held until you approve her post, and comes back to you if she doesn't post by ${D.postBy}.`,
  lockedBrand: (c) => `Locked: ${aed(withFee(c))} is held for ${D.first}'s post. She's paid only when you approve, and it comes back to you if she doesn't post by ${D.postBy}.`,
  posted: (c) => `${D.first} posted: ${S.deal.post}\nApproving releases ${both(c)} to her. Your terms include one revision.\nReply APPROVE, or CHANGES and what to change.`,
};
const LINK = {
  lock: (c) => ({ href: "lock.html", label: `Lock ${aed(withFee(c))}`, sub: "evra.world · one-time link to lock the payment" }),
  paid: (c) => ({ href: "paid.html", label: `Get paid ${inr(c)}`, sub: `evra.world · opens only with @${D.handle}'s X login` }),
};

// ---------- state ----------
const thread = (extra) => ({ msgs: [], seen: false, ask: null, consent: false, stopped: false, ...extra });
const fresh = () => ({
  n: 0,
  lastStage: P.state().stage, // the last story stage this page has seen
  briefWaiting: false,
  deal: { cents: D.amountCents, brandYes: false, changes: 0, ping: null, post: "" },
  sara: thread({ followups: null, setup: {}, setupDone: false, edit: false, dropped: false, week: 0, ignored: 0, paused: false, declines: 0, checkedIn: false, valueSent: false }),
  glow: thread({ brief: false }),
  note: { what: "Tap a suggested reply under Sara's chat to start, or play the whole story.", tags: [], rule: RULE.noDm },
});
let S = P.store.get("dm", null) || fresh();
let play = null;
const save = () => P.store.set("dm", S);
// The other screens read these: Home ticks "setup done", and the link pages show the amount actually agreed.
const mirror = () => P.setState({ consent: S.sara.consent, followups: S.sara.followups, stopped: S.sara.stopped, setup: { ...S.sara.setup, done: !!S.sara.setupDone }, amountCents: S.deal.cents });
const stageNow = () => P.state().stage;
function setStage(stage) {
  S.lastStage = stage; // first: our own move is not news from another page
  P.setState({ stage });
}

// ---------- engine helpers ----------
const norm = (s) => s.trim().toLowerCase().replace(/[\s.!?]+$/, "").replace(/\s+/g, " ");
const WORDS = { yes: "yes|y|yeah|yep|yes please|haan", no: "no|n|nope|nah|no thanks|pass|not now", stop: "stop|stop all|unsubscribe|cancel|end|quit", start: "start|unstop|resume", skip: "skip|none|no|nothing|n/a" };
const is = (n, kind) => WORDS[kind].split("|").includes(n);
const URL_RE = /https?:\/\/\S+|\b(?:instagram|youtube|x)\.com\/\S+/i;
const parseNiches = (text) => NICHES.filter((x, i) => new RegExp(`(^|\\D)${i + 1}(\\D|$)`).test(text) || text.toLowerCase().includes(x.toLowerCase()));
function parseMoney(text) {
  const m = text.replace(/(\d),(?=\d)/g, "$1").match(/(\d+(?:\.\d+)?)\s*(k\b)?/i);
  if (!m) return null;
  const amount = Number(m[1]) * (m[2] ? 1000 : 1);
  const usd = /\$|usd|dollar/i.test(text);
  if (amount < (usd ? 10 : 500)) return null; // "1" or "3" is a count, not a rate
  return usd ? Math.round(amount * 100) : fromInr(amount);
}

const push = (who, from, text, tags = [], link = null) => S[who].msgs.push({ id: ++S.n, from, text, tags, link });
const bot = (who, text, tags, link) => push(who, "bot", text, tags, link);
const sys = (who, text) => push(who, "sys", text);
const note = (what, tags, rule) => (S.note = { what, tags, rule });
const canDm = (who) => S[who].consent && !S[who].stopped && (who === "glow" || S.sara.followups === true || S.deal.ping === true);
// Messages EVRA starts (deal news) need that person's permission; held ones show as a system line.
function notify(who, text, tags, link) {
  if (canDm(who)) return bot(who, text, tags, link);
  sys(who, S[who].stopped ? `Not sent: ${NAME[who]} said STOP.` : `Not sent: ${NAME[who]} hasn't allowed DMs about this, so it waits until ${who === "sara" ? "she writes" : "they write"}.`);
}
const matches = () => (S.sara.setup.niches || []).some((x) => x === "Beauty" || x === "Skincare") && !/glow|skincare/i.test(S.sara.setup.avoid || "");
const ready = () => S.sara.consent && !S.sara.stopped && S.sara.setupDone && !S.sara.paused && S.sara.followups === true && matches();
const canPull = () => S.briefWaiting && S.sara.setupDone && matches() && S.sara.week < CAP;
function firstValue(what) {
  if (S.sara.valueSent) return;
  S.sara.valueSent = true;
  P.log("first_value_sent", { what });
}

// ---------- engine: every person message goes through act() ----------
function act(who, raw) {
  const text = String(raw).trim().slice(0, 600);
  if (!text) return;
  const t = S[who];
  const n = norm(text);
  push(who, "me", text);
  if (!t.seen) {
    t.seen = true;
    P.log("dm_first", { who });
  }
  if (t.stopped) {
    if (is(n, "start")) {
      t.stopped = false;
      P.log("start", { who });
      askConsent(who, `${NAME[who]} sent START, so EVRA asks for consent again before anything else.`);
    } else note(`${NAME[who]} said STOP, so EVRA stays silent until START. No survey, no offer.`, ["G7.1"], RULE.stop);
  } else if (is(n, "stop")) stop(who);
  else if (!t.consent) onConsent(who, n);
  else if (who === "sara") onSara(text, n);
  else onGlow(text, n);
  if (who === "sara") deliverWaiting();
  mirror();
  save();
  render();
}

function askConsent(who, what) {
  S[who].ask = "consent";
  const tags = who === "sara" && P.decision("D8") ? ["G2.1", "G3.1"] : ["G2.1"];
  bot(who, T.consent(who), tags);
  note(what, tags, RULE.bot);
}

function onConsent(who, n) {
  const t = S[who];
  if (t.ask !== "consent") return askConsent(who, `${NAME[who]} wrote to @evra first, so EVRA may answer. Its first reply leads with the payoff, says it's a bot and who runs it, and asks for consent.`);
  if (is(n, "yes")) return who === "sara" ? saraYes() : glowYes();
  if (is(n, "no")) {
    t.ask = null;
    P.log("consent_no", { who });
    bot(who, "No problem. EVRA kept nothing from this chat. Message me anytime if you change your mind.");
    return note(`${NAME[who]} said NO. EVRA keeps nothing and sends nothing more.`, [], RULE.consent);
  }
  bot(who, "I can't keep this chat or set anything up until you say yes. Reply YES or NO.");
  note("Before YES, EVRA keeps nothing and sets nothing up.", ["G2.1"], RULE.consent);
}

function saraYes() {
  const t = S.sara;
  const split = P.decision("D8");
  t.consent = true;
  if (!split) t.followups = true; // decision 8 off: the first YES grants everything, the old way
  t.ask = "q1";
  P.log("consent_yes", { who: "sara" });
  const tags = split ? ["G3.1"] : [];
  if (P.decision("D9")) {
    bot("sara", T.example, ["G2.2"]);
    firstValue("example_offer");
    tags.push("G2.2");
  }
  bot("sara", `Thanks, ${D.first}, you're in. Three quick questions so I bring you the right offers.\n${question("q1")}`, ["G2.3", "G2.6"]);
  note(split ? "Sara said YES: EVRA may keep this chat and create her account. Offer DMs are a separate ask, after setup (decision 8)." : "Sara said YES, which also allows offer DMs: decision 8 is off, so one YES grants everything.", [...tags, "G2.3"], RULE.consent);
}

function glowYes() {
  Object.assign(S.glow, { consent: true, ask: "brief" });
  P.log("consent_yes", { who: "glow" });
  bot("glow", `Thanks, ${D.brand}, you're in. Send me your brief in one message: the work, your budget, the creators you want and the post-by date.`);
  note("Glow Co. said YES, so EVRA may keep this chat and DM Glow Co. about its deals.", [], RULE.consent);
}

function onSara(text, n) {
  const t = S.sara;
  const st = stageNow();
  if (t.paused) {
    t.paused = false;
    bot("sara", `Welcome back, ${D.first}. Offers are on again.`, ["G7.2"]);
    note("Sara wrote again, so paused offers restart.", ["G7.2"], RULE.quiet);
  }
  t.ignored = 0; // she wrote, so nothing is being ignored
  if (["q1", "q2", "q3"].includes(t.ask)) return onSetup(text, n);
  if (t.ask === "followups") return onFollowups(n);
  if (t.ask === "ping" && (is(n, "yes") || is(n, "no"))) return onPing(is(n, "yes"));
  if (t.ask === "checkin") {
    t.ask = null;
    if (/^rate\b/.test(n)) return editAsk("q2");
    if (/^niches?\b/.test(n)) return editAsk("q1");
    if (/^keep\b/.test(n)) {
      t.declines = 0;
      bot("sara", "Okay, nothing changes. I'll keep looking.");
      return note("Sara kept her settings, and EVRA won't ask again.", ["G7.3"], RULE.quiet);
    }
  }
  if (/^(details?|full terms)$/.test(n) && (st === "offered" || st === "countered")) {
    bot("sara", T.terms(st === "offered"), ["G1.2", "G1.7"]);
    return note("Sara asked for DETAILS. The offer stays short; the full terms come only on request.", ["G1.2", "G1.7"], RULE.money);
  }
  if (st === "offered" && /^counter\b/.test(n)) return counter();
  if ((st === "offered" || (st === "countered" && S.deal.brandYes)) && is(n, "yes")) return agree();
  if ((st === "offered" || st === "countered") && is(n, "no")) return saraNo();
  if (st === "locked" && URL_RE.test(text)) return posted(text.match(URL_RE)[0]);
  if (st === "none" && (/\boffers?\b/.test(n) || (ready() && canPull()))) return anyOffers();
  status("sara");
}

function onSetup(text, n) {
  const t = S.sara;
  const k = t.ask;
  if (t.dropped) {
    t.dropped = false;
    bot("sara", `Welcome back, ${D.first}. Your answers so far are saved.\n${question(k)}`, ["G2.6"]);
    return note("Sara came back. Her saved answers are kept, and EVRA resumes at the same question.", ["G2.6"], RULE.progress);
  }
  const picks = k === "q1" ? parseNiches(text) : null;
  const value = k === "q1" ? (picks.length ? picks : null) : k === "q2" ? parseMoney(text) : is(n, "skip") ? "" : text.slice(0, 80);
  if (value === null) {
    bot("sara", `I didn't catch that.\n${question(k)}`, ["G2.6"]);
    return note("EVRA couldn't read the answer, so it asks the same question again.", ["G2.6"], RULE.progress);
  }
  const field = { q1: "niches", q2: "minCents", q3: "avoid" }[k];
  t.setup[field] = value;
  P.log("setup_answer", { question: { q1: "niches", q2: "min_rate", q3: "avoid" }[k] });
  if (t.edit) {
    Object.assign(t, { edit: false, ask: null, declines: 0 });
    bot("sara", `Saved: ${k === "q1" ? listOf(value) : inr(value)}. I'll use it from now on.`);
    return note("One answer changed and saved. Nothing else is asked.", ["G7.3"], RULE.progress);
  }
  if (k === "q1") {
    t.ask = "q2";
    bot("sara", `Saved: ${listOf(value)}.\n${question("q2")}`, ["G2.4", "G2.6"]);
    return note("Each answer is saved the moment it arrives. Question 2 is the minimum, with its payoff: I counter anything below it.", ["G2.4", "G2.6"], RULE.progress);
  }
  if (k === "q2") {
    t.ask = "q3";
    bot("sara", `Saved: ${inr(value)}.\n${question("q3")}`, ["G2.5", "G2.6"]);
    return note("The last question can be skipped with one word.", ["G2.5", "G2.6"], RULE.progress);
  }
  setupDone();
}

function setupDone() {
  const t = S.sara;
  const s = t.setup;
  t.setupDone = true;
  P.log("setup_done");
  bot("sara", ["You're set, Sara. Here's how I'll work for you:", `• Only ${listOf(s.niches)} offers${s.avoid ? `, never from ${s.avoid}` : ""}`, `• I counter anything below ${inr(s.minCents)}`, "• I never say yes for you", "• The brand pays first, and you're paid when they approve"].join("\n"), ["G2.7", "G1.7"]);
  const where = s.minCents < D.rangeLowCents ? "below that range, so you could ask for more" : s.minCents > D.rangeHighCents ? "above that range, so offers may be rarer" : "inside that range";
  bot("sara", `Worth knowing: creators like you got ${RANGE}. Your ${inr(s.minCents)} minimum sits ${where}.`, ["G2.7"]);
  firstValue("rate_range");
  if (P.decision("D8")) {
    t.ask = "followups";
    bot("sara", T.followups(), ["G3.1", "G3.2"]);
    return note("Setup is done: the rules, then something useful. With decision 8, the follow-up ask comes now and says exactly what Sara gets.", ["G2.7", "G3.1", "G3.2"], RULE.ask);
  }
  t.ask = null;
  bot("sara", "That's it. I'll DM you when a brand wants you.", ["G2.7"]);
  note("Setup is done: the rules, something useful, then an exit point. Decision 8 is off, so her first YES already allowed offer DMs.", ["G2.7"], RULE.consent);
}

function onFollowups(n) {
  const t = S.sara;
  if (!is(n, "yes") && !is(n, "no")) {
    bot("sara", T.followups(), ["G3.2"]);
    return note("EVRA asks the follow-up question again, the same way. Without a YES it sends no offers.", ["G3.2"], RULE.ask);
  }
  t.followups = is(n, "yes");
  t.ask = null;
  P.log(t.followups ? "followups_yes" : "followups_no");
  bot("sara", t.followups ? "That's it. I'll DM you when a brand wants you." : "That's it. I won't DM you offers, and you can message me anytime.", ["G2.7"]);
  if (t.followups) return note("Sara said YES to offer DMs, asked right after setup, once she knew what she'd get. Then EVRA steps back.", ["G3.2", "G2.7"], RULE.ask);
  note("Sara said NO. EVRA sends her no offers but still answers her messages, and asks once more only inside a live deal.", ["G3.2", "G3.3"], RULE.ask);
}

function onPing(yes) {
  const st = stageNow();
  S.deal.ping = yes;
  S.sara.ask = null;
  P.log(yes ? "followups_yes" : "followups_no", { scope: "this deal" });
  bot("sara", yes ? `Okay. I'll DM you about this deal with ${D.brand} only.` : "Okay. Message me anytime to check on it.", ["G3.3"]);
  if (yes && ((st === "countered" && S.deal.brandYes) || ["locked", "approved", "paid"].includes(st))) statusMsg("sara"); // news that came in while she decided
  note(yes ? "Sara allowed DMs for this one deal only. Her NO to offer DMs still stands." : "Sara said NO again. EVRA won't ask a third time; she can check in by writing.", ["G3.3"], RULE.ask);
}

function editAsk(k) {
  Object.assign(S.sara, { edit: true, ask: k });
  bot("sara", question(k), [k === "q1" ? "G2.3" : "G2.4"]);
  note("Sara chose to change one setup answer, so EVRA asks just that question.", ["G7.3"], RULE.progress);
}

function deliverWaiting(line = "A matching creator is ready, so I've shared your brief. I'll tell you here when she answers.") {
  if (S.briefWaiting && stageNow() === "none" && ready() && S.sara.week < CAP) sendOffer(line);
}

function anyOffers() {
  const t = S.sara;
  if (canPull()) return sendOffer("A matching creator is ready, so I've shared your brief. I'll tell you here when she answers.", true);
  const capped = S.briefWaiting && t.week >= CAP;
  bot("sara", capped ? `You've had ${CAP} offers this week, my limit, so the next one waits until next week.` : t.followups === true ? "Nothing new right now. I'll DM you when a brand wants you." : "Nothing right now. Message me anytime to check.", [capped ? "G7.4" : "G1.3"]);
  note(capped ? "The weekly cap holds even when Sara asks." : "EVRA answers every message at once, even with nothing to offer.", [capped ? "G7.4" : "G1.3"], capped ? RULE.caps : RULE.noDm);
}

function sendOffer(glowLine, asked = false) {
  const t = S.sara;
  S.briefWaiting = false;
  S.deal = { cents: D.firstOfferCents, brandYes: false, changes: 0, ping: null, post: "" };
  if (D.firstOfferCents < t.setup.minCents) {
    // "I counter anything below it": an offer under her minimum is countered for her, not sent to her
    S.deal.cents = Math.max(D.amountCents, t.setup.minCents);
    setStage("countered");
    P.log("offer_counter", { auto: true });
    bot("glow", T.counter(S.deal.cents), ["G1.1"]);
    if (asked) counterAck();
    else sys("sara", `Not sent: ${inr(D.firstOfferCents)} is below Sara's minimum, so EVRA countered at ${inr(S.deal.cents)} for her.`);
    return note("The offer was below Sara's minimum, so EVRA countered at once without asking her, as setup promised.", ["G2.4", "G1.4"], RULE.ownYes);
  }
  t.week += 1;
  setStage("offered");
  P.log("offer_sent", { brand: D.brand, offersThisWeek: t.week });
  bot("glow", glowLine, ["G1.3"]);
  bot("sara", T.offer(), ["G1.1", "G1.2", "G3.4", ...(t.ignored ? ["G7.2"] : [])]);
  if (t.ignored) return note("Sara ignored the last offer, so this one says offers will pause unless she replies.", ["G7.2", "G1.1"], RULE.quiet);
  if (asked && t.followups !== true) return note("Sara said NO to offer DMs, but she asked, so EVRA answers with the waiting offer. A reply is not an unsolicited DM.", ["G3.1", "G1.2"], RULE.noDm);
  note("The brief goes only to a creator who asked for offers. The offer leads with brand, work, amount against her minimum and date; three reply words come last.", ["G1.1", "G1.2", "G3.4"], RULE.noDm);
}

function counter() {
  S.sara.declines = 0;
  S.deal.cents = D.amountCents;
  setStage("countered");
  P.log("offer_counter");
  counterAck();
  notify("glow", T.counter(S.deal.cents), ["G1.1"]);
  const asked = S.sara.ask === "ping";
  note(`Sara replied COUNTER. EVRA answers at once, says when she'll hear back, and shows the data behind her rate.${asked ? " She said NO to offer DMs, so EVRA asks once, for this deal only." : ""}`, ["G1.3", "G1.4", ...(asked ? ["G3.3"] : [])], RULE.data);
}

function counterAck() {
  const can = canDm("sara");
  bot("sara", `Done: I've asked ${D.brand} for ${inr(S.deal.cents)}.\nCreators like you got ${RANGE}; your rate card says ${inr(D.amountCents)}.\n${D.brand} usually answers within a day.${can ? " I'll DM you here." : ""}`, ["G1.3", "G1.4"]);
  if (!can) askPing("answers");
}

// G3.3: a creator who said NO to offer DMs is asked once, inside a live deal, for that deal only
function askPing(what) {
  if (S.deal.ping !== null) return;
  S.deal.ping = "asked";
  S.sara.ask = "ping";
  bot("sara", `DM you when ${D.brand} ${what}? Reply YES or NO.`, ["G3.3"]);
}

function agree() {
  const c = S.deal.cents;
  S.sara.declines = 0;
  setStage("agreed");
  P.log("offer_yes", { by: "creator", amount: inr(c) });
  const can = canDm("sara");
  bot("sara", `Deal agreed: ${inr(c)} from ${D.brand} for ${D.work}, post by ${D.postBy}.\nThe brand pays first, and you're paid when they approve.\nPlease don't post until the payment is locked.${can ? " I'll tell you when it is." : ""}`, ["G1.7"]);
  if (!can) askPing("locks the payment");
  notify("glow", T.fund(c), ["G1.7"], LINK.lock(c));
  note("Both sides said yes, each in their own chat. Glow Co. gets a one-time link to lock the payment on the web.", ["G1.7"], RULE.ownYes);
}

function saraNo() {
  const t = S.sara;
  setStage("none");
  P.log("offer_no", { by: "creator" });
  bot("sara", `Okay, I've told ${D.brand} you're passing. Nothing was agreed.`, ["G1.3"]);
  notify("glow", "The creator passed, so nothing was agreed. Reply GO to ask again.");
  note("Sara said NO. Nothing is agreed, and both sides hear it at once, with no guilt copy.", ["G1.3"], RULE.quiet);
  if (++t.declines >= 3 && !t.checkedIn) checkIn();
}

function checkIn() {
  const t = S.sara;
  t.checkedIn = true;
  t.ask = "checkin";
  bot("sara", `You've passed on ${t.declines} offers in a row. Want me to look for something different?\nReply RATE to change your minimum, NICHES to change your niches, or KEEP.`, ["G7.3", "G1.1"]);
  note("Three declined offers in a row, so EVRA checks in once instead of sending more of the same.", ["G7.3"], RULE.quiet);
}

function posted(url) {
  S.deal.post = url.slice(0, 200);
  setStage("posted");
  P.log("post_link_received");
  bot("sara", `Got it. I've sent your post to ${D.brand} to approve. They usually answer within a day.`, ["G1.3"]);
  notify("glow", T.posted(S.deal.cents), ["G1.1"]);
  note("Sara sent her post link. EVRA answers at once and says when she'll hear back.", ["G1.3"], RULE.money);
}

function onGlow(text, n) {
  const t = S.glow;
  const st = stageNow();
  if (t.ask === "brief") {
    if (text.length < 20) {
      bot("glow", "Send me the whole brief in one message: the work, your budget, the creators you want and the post-by date.");
      return note("EVRA asks for the whole brief in one message.", [], RULE.consent);
    }
    Object.assign(t, { brief: true, ask: null });
    bot("glow", T.brief(), ["G1.1"]);
    return note("Glow Co. sent a brief. EVRA echoes it as fixed fields and shares it with nobody until Glow Co. replies GO.", ["G1.1"], RULE.consent);
  }
  if (/^(go|go ahead)$/.test(n) && t.brief && st === "none") return go();
  if (st === "countered" && !S.deal.brandYes && is(n, "yes")) return brandYes();
  if (st === "countered" && !S.deal.brandYes && is(n, "no")) return brandNo();
  if (st === "posted" && /^approved?$/.test(n)) return approve();
  if (st === "posted" && /^changes?\b/.test(n)) return changes(text);
  status("glow");
}

function go() {
  const t = S.sara;
  S.briefWaiting = true;
  if (!ready()) {
    bot("glow", "No creator is ready yet: creators have to message EVRA and ask for offers first. I've kept your brief and will share it when one is.", ["G3.4"]);
    const why = !t.setupDone ? "No creator has finished setup yet" : t.followups !== true ? "Sara said NO to offer DMs, so she isn't sent this offer; she can still ask for it herself" : t.paused ? "Sara's offers are paused after two ignored offers" : "Sara's answers don't match this brief";
    return note(`${why}. EVRA asks nobody, and the brief waits.`, ["G3.4", "G3.1"], RULE.noDm);
  }
  if (t.week >= CAP) {
    bot("glow", `No matching creator can take another offer this week: EVRA sends each creator at most ${CAP} a week, and no brand can pay to skip that. I've kept your brief.`, ["G7.4"]);
    return note(`Sara has had ${CAP} offers this week, EVRA's cap. No brand can buy priority or extra DMs.`, ["G7.4"], RULE.caps);
  }
  sendOffer("Shared with a matching creator who asked for offers. Creators usually answer within a day; I'll tell you here.");
}

function brandYes() {
  const c = S.deal.cents;
  S.deal.brandYes = true;
  P.log("offer_yes", { by: "brand", amount: inr(c) });
  bot("glow", `Thanks. I've asked ${D.first} to confirm. Nothing is final until she says yes herself.`);
  notify("sara", T.peak(c), ["G1.5", "G3.4"]);
  note("Glow Co. said yes to Sara's rate: the peak moment. Its YES doesn't confirm for her; she says yes herself.", ["G1.5", "G3.4"], RULE.ownYes);
}

function brandNo() {
  const c = S.deal.cents;
  setStage("none");
  P.log("offer_no", { by: "brand" });
  bot("glow", "Okay, nothing was agreed.");
  notify("sara", `${D.brand} said no at ${inr(c)}, so nothing was agreed.`);
  note("Glow Co. said no. Sara hears it at once, in plain words.", ["G1.3"], RULE.ownYes);
}

function approve() {
  const c = S.deal.cents;
  setStage("approved");
  P.log("approved");
  bot("glow", `Approved. I've released ${both(c)} to ${D.first}. Thanks for working with EVRA.`);
  notify("sara", T.getPaid(c), ["G1.5", "G3.4"], LINK.paid(c));
  note("Glow Co. replied APPROVE, so the money is released once, and Sara gets a one-time get-paid link.", ["G1.5", "G1.7"], RULE.money);
}

function changes(text) {
  if (S.deal.changes >= 1) {
    bot("glow", `${D.first} already made the one revision in your terms. Reply APPROVE when you're happy.`);
    return note("The terms allow one revision and it's used, so nothing changed.", ["G1.1"], RULE.money);
  }
  S.deal.changes += 1;
  setStage("locked");
  P.log("changes_requested");
  const what = text.replace(/^changes?\s*:?\s*/i, "").slice(0, 200);
  bot("glow", `Sent to ${D.first}. That uses the one revision in your terms; the money stays locked.`);
  notify("sara", `${D.brand} asked for changes${what ? `: ${what}` : "."}\nUpdate your post, then send me the link again.`, ["G1.1"]);
  note("Glow Co. asked for changes, the one revision in the terms. The money stays locked.", ["G1.7"], RULE.money);
}

function stop(who) {
  const t = S[who];
  const st = stageNow();
  const sara = who === "sara";
  const held = ["locked", "posted", "approved"].includes(st);
  const open = ["offered", "countered", "agreed"].includes(st);
  const kept = sara ? Object.keys(t.setup).length > 0 : t.brief;
  Object.assign(t, { stopped: true, consent: false, ask: null });
  if (sara) Object.assign(t, { followups: false, setup: {}, setupDone: false, edit: false, dropped: false, paused: false, ignored: 0 });
  else t.brief = false;
  P.log("stop", { who });
  const deleted = kept ? ` and deleted your ${sara ? "setup answers" : "brief"}` : "";
  const money = !held ? "" : sara ? `\nYour ${inr(S.deal.cents)} from ${D.brand} still arrives; sign in at evra.world with X to collect it.` : `\nThe locked payment stays held for ${D.first}'s post; sign in at evra.world with X to manage it.`;
  bot(who, `Done. I've stopped all messages${deleted}.${money}\nReply START to come back.`, ["G7.1"]);
  if (open) {
    setStage("none");
    S.briefWaiting = false;
    notify(sara ? "glow" : "sara", sara ? "The creator can't take this offer any more, so nothing was agreed." : `${D.brand} withdrew the offer, so nothing was agreed.`);
  }
  note(`${NAME[who]} said STOP: consent cleared and one neutral confirmation, with no survey or offer, then silence until START.${held && sara ? " Money already locked still reaches her through the X sign-in." : ""}`, ["G7.1"], RULE.stop);
}

// Any message that doesn't answer an open ask: acknowledge at once and say where things stand.
function statusMsg(who) {
  const st = stageNow();
  const c = S.deal.cents;
  const d = S.deal;
  if (who === "sara") {
    const text = {
      none: S.sara.followups === true ? "Nothing new right now. I'll DM you when a brand wants you." : "Nothing new right now. Message me anytime, or ask me for offers.",
      offered: T.offerShort(),
      countered: d.brandYes ? T.peak(c) : `I've asked ${D.brand} for ${inr(c)}. They usually answer within a day.`,
      agreed: `Your deal is agreed. Please don't post until ${D.brand} locks the payment.`,
      locked: T.locked(c),
      posted: `Your post is with ${D.brand} to approve. They usually answer within a day.`,
      approved: T.getPaid(c),
      paid: T.paid(c),
    }[st];
    return bot("sara", text, [st === "countered" && d.brandYes ? "G1.5" : st === "locked" ? "G1.6" : "G1.3"], st === "approved" ? LINK.paid(c) : null);
  }
  const text = {
    none: S.glow.brief ? "Reply GO and I'll share your brief with matching creators." : "Send me your brief in one message: the work, your budget, the creators you want and the post-by date.",
    offered: "Your offer is with a matching creator. Nobody is booked until she says yes.",
    countered: d.brandYes ? `I've asked ${D.first} to confirm. Nothing is final until she says yes herself.` : T.counter(c),
    agreed: T.fund(c),
    locked: `The payment is locked. I'll send you ${D.first}'s post as soon as she shares it.`,
    posted: T.posted(c),
    approved: "Approved and released. Thanks for working with EVRA.",
    paid: `${D.first} has been paid. Receipt ${D.receipt}.`,
  }[st];
  bot("glow", text, ["G1.3"], st === "agreed" ? LINK.lock(c) : null);
}
function status(who) {
  statusMsg(who);
  note(`${NAME[who]}'s message didn't answer an open question, so EVRA says where things stand, at once.`, ["G1.3"], RULE.ownYes);
}

// ---------- demo buttons ----------
function dropChat() {
  S.sara.dropped = true;
  sys("sara", `${D.first} closes X mid-setup. Her answers so far are saved.`);
  note("Each answer is saved as it arrives, so a dropped chat resumes at the same question.", ["G2.6"], RULE.progress);
}

function ignoreOffer() {
  const t = S.sara;
  t.ignored += 1;
  P.log("offer_ignored", { inARow: t.ignored });
  sys("sara", `Two days pass. ${D.first} doesn't reply.`);
  setStage("none");
  S.briefWaiting = true;
  notify("glow", "No answer from the creator in 2 days, so nothing was agreed. I've kept your brief.");
  if (t.ignored < 2) {
    note("Sara ignored an offer. Nothing is agreed, and nobody is nagged.", ["G7.2"], RULE.quiet);
    return deliverWaiting("A matching creator is ready, so I've shared your brief again. I'll tell you here when she answers.");
  }
  t.paused = true;
  P.log("offers_paused");
  sys("sara", `Offers paused after two ignored in a row. They restart when ${D.first} writes.`);
  note("A second ignored offer pauses offers. No DM about it: the last offer already said so.", ["G7.2"], RULE.quiet);
}

function declineThree() {
  sys("sara", `Over the next weeks, ${D.first} replies NO to 3 offers in a row.`);
  S.sara.declines = 3;
  checkIn();
}

// Web steps: the lock and get-paid pages move the story; this page appends the DMs once.
function webPaid() {
  const s = P.state();
  P.setState({ firstPayout: true, bank: s.bank || D.bankDefault, payouts: (s.payouts || 0) + 1 }); // same fields paid.js writes on Receive
  P.advance("paid");
}

function onWebStage(st) {
  const c = S.deal.cents;
  if (st === "locked") {
    for (const who of ["sara", "glow"]) sys(who, `${D.brand} locked the payment on the web.`);
    notify("sara", T.locked(c), ["G1.6", "G3.4"]);
    notify("glow", T.lockedBrand(c), ["G1.7"]);
    note("Glow Co. locked the payment on the web. EVRA tells both sides on X, with ownership words for Sara.", ["G1.6", "G1.7"], RULE.money);
  }
  if (st === "paid") {
    for (const who of ["sara", "glow"]) sys(who, `${D.first} added her bank and tapped Receive on the web.`);
    notify("sara", T.paid(c), ["G1.5"]);
    notify("glow", `${D.first} has been paid. Receipt ${D.receipt}. Thanks for working with EVRA.`);
    note("The end of the deal: a paid message with the receipt closes it, so the last moment feels good.", ["G1.5"], RULE.money);
  }
}

function sync() {
  if (P.store.get("dm", S) === null) {
    // the header's reset on another page wrote null (blocked storage returns the fallback, so it never wipes the chat)
    S = fresh();
    save();
    return render(true);
  }
  const now = stageNow();
  const from = P.STAGES.indexOf(S.lastStage);
  const to = P.STAGES.indexOf(now);
  if (from === to) return;
  S.lastStage = now; // first, so nested proto:state events don't replay these stages
  if (to > from) P.STAGES.slice(from + 1, to + 1).forEach(onWebStage);
  save();
  render();
}

// ---------- playback ----------
function storySteps() {
  return [
    ["sara", "Hi EVRA"], ["sara", "YES"], ["sara", "1, 2"], ["sara", inr(D.minCents)], ["sara", "SKIP"],
    ...(P.decision("D8") ? [["sara", "YES"]] : []),
    ["glow", "Hi, we need creators in India"], ["glow", "YES"], ["glow", SAMPLE.brief], ["glow", "GO"],
    ["sara", "DETAILS"], ["sara", "COUNTER"], ["glow", "YES"], ["sara", "YES"],
    ["web", "lock"], ["sara", SAMPLE.post], ["glow", "APPROVE"], ["web", "paid"],
  ];
}
const runStep = ([who, text]) => (who !== "web" ? act(who, text) : text === "lock" ? P.advance("locked") : webPaid());

function playStory() {
  if (play) return stopPlay();
  const used = S.sara.msgs.length || S.glow.msgs.length || stageNow() !== "none";
  if (used && !confirm("Start over and play the whole story? This clears both chats.")) return;
  resetAll();
  const steps = storySteps();
  const tick = () => {
    const step = steps.shift();
    if (!step) return stopPlay();
    runStep(step);
    play = setTimeout(tick, 1000);
  };
  play = setTimeout(tick, 400);
  renderPanel();
}
function stopPlay() {
  clearTimeout(play);
  play = null;
  renderPanel();
}
function resetAll() {
  P.store.set("state", {}); // the story state only; picks, decisions and the event log stay
  S = fresh();
  save();
  render(true);
}

// ---------- rendering ----------
function chips(who) {
  const t = S[who];
  const st = stageNow();
  if (t.stopped) return [["START"]];
  let list = [];
  if (who === "sara") {
    if (t.ask === "consent") list = [["YES"], ["NO"]];
    else if (!t.consent) list = [["Hi EVRA"]];
    else if (t.dropped) list = [["Hi, I'm back"]];
    else if (t.ask === "q1") list = [["1, 2"], ["1"]];
    else if (t.ask === "q2") list = [[inr(D.minCents)], [inr(D.rangeLowCents)]];
    else if (t.ask === "q3") list = [["SKIP"], ["Alcohol brands"]];
    else if (t.ask === "followups" || t.ask === "ping") list = [["YES"], ["NO"]];
    else if (t.ask === "checkin") list = [["RATE"], ["NICHES"], ["KEEP"]];
    else if (st === "offered") list = [["COUNTER"], ["YES"], ["NO"]];
    else if (st === "countered" && S.deal.brandYes) list = [["YES"], ["NO"]];
    else if (st === "locked") list = [[SAMPLE.post, "Send the post link"]];
    else if (st === "none") list = [["Any offers for me?"]];
  } else {
    if (t.ask === "consent") list = [["YES"], ["NO"]];
    else if (!t.consent) list = [["Hi, we need creators in India"]];
    else if (t.ask === "brief") list = [[SAMPLE.brief, "Paste the brief"]];
    else if (st === "none" && t.brief) list = [["GO"]];
    else if (st === "countered" && !S.deal.brandYes) list = [["YES"], ["NO"]];
    else if (st === "posted") list = [["APPROVE"], [SAMPLE.changes, "CHANGES"]];
  }
  return [...list, ["STOP"]]; // at most 3 replies, plus STOP
}

function msgHtml(m) {
  if (m.from === "sys") return `<p class="p-msg p-msg--sys">${P.esc(m.text)}</p>`;
  const card = m.link ? `<a class="p-link-card" href="${P.esc(m.link.href)}"><div class="p-link-card__top">${P.esc(m.link.label)}</div><div class="p-link-card__bottom">${P.esc(m.link.sub)}</div></a>` : "";
  const tags = m.tags?.length ? `<div class="dm-tags">${m.tags.map((id) => P.ideaTag(id)).join("")}</div>` : "";
  return `<div class="dm-item"${tags ? " data-idea-anchor" : ""}><p class="p-msg p-msg--${m.from}"><span class="p-sr">${m.from === "bot" ? "EVRA" : "You"}: </span>${P.esc(m.text)}</p>${card}${tags}</div>`;
}

function phone(who, name, sub) {
  return `
    <section class="dm-col" aria-labelledby="dm-h-${who}">
      <div>
        <h2 id="dm-h-${who}">${P.esc(name)} <span aria-hidden="true">↔</span><span class="p-sr">and</span> @evra</h2>
        <p class="p-small p-muted">${P.esc(sub)}</p>
      </div>
      <div class="p-phone">
        <div class="p-phone__bar">
          <span class="p-avatar p-avatar--ink" aria-hidden="true">E</span>
          <p class="p-small"><strong>EVRA</strong> @evra <span class="p-muted">· Automated account · run by @fahmin</span></p>
        </div>
        <div class="p-phone__body" role="log" aria-live="polite" aria-label="Messages between ${P.esc(name)} and @evra" data-list="${who}"></div>
        <div class="p-phone__foot">
          <div class="p-replies" role="group" aria-label="Suggested replies for ${P.esc(name)}" data-chips="${who}"></div>
          <div class="dm-compose">
            <label class="p-sr" for="dm-in-${who}">Message @evra as ${P.esc(name)}</label>
            <input class="p-input" id="dm-in-${who}" data-input="${who}" autocomplete="off" maxlength="600">
            <button type="button" class="p-btn p-btn--small" data-send="${who}">Send</button>
          </div>
        </div>
      </div>
      <div class="p-stack" data-under="${who}"></div>
    </section>`;
}

const demoBtn = (act, label, on, tag) => `<span class="dm-demo"${tag ? " data-idea-anchor" : ""}><button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="${act}"${on ? "" : " disabled"}>${label}</button>${tag ? P.ideaTag(tag) : ""}</span>`;

function renderUnder(who) {
  const t = S[who];
  const st = stageNow();
  const box = root.querySelector(`[data-under="${who}"]`);
  if (who === "glow") {
    box.innerHTML = `<div class="p-row">${demoBtn("lock", "Glow Co. locks on the web (shortcut)", st === "agreed")}</div>
      <p class="p-tiny p-muted">Or open the lock link in Glow Co.'s chat. Demo buttons work when their step is live.</p>`;
    return;
  }
  const offerDms = t.followups === true ? "yes" : t.followups === false ? "no" : "not asked yet";
  box.innerHTML = `
    <p class="p-small" data-idea-anchor><strong>Offers this week: ${t.week} / ${CAP}</strong> ${P.ideaTag("G7.4")}<br><span class="p-muted">No brand can buy priority or extra DMs.</span></p>
    <p class="p-tiny p-muted">Chat kept: ${t.consent ? "yes" : "no"} · Offer DMs: ${offerDms}${t.paused ? " · Offers paused" : ""}${t.stopped ? " · Said STOP" : ""}</p>
    <div class="p-row">
      ${demoBtn("drop", "Drop the chat", t.consent && !t.dropped && ["q1", "q2", "q3"].includes(t.ask), "G2.6")}
      ${demoBtn("ignore", t.ignored ? "Ignore again" : "Sara ignores this offer", st === "offered", "G7.2")}
      ${demoBtn("declines", "Sara declines 3 offers", t.setupDone && !t.stopped && !t.checkedIn && !t.ask && st === "none", "G7.3")}
      ${demoBtn("paid", "Sara gets paid on the web (shortcut)", st === "approved")}
    </div>`;
}

let noteKey = "";
function renderPanel() {
  const n = S.note;
  const key = JSON.stringify(n);
  if (key !== noteKey) {
    noteKey = key;
    root.querySelector("[data-note]").innerHTML = `<p>${P.esc(n.what)}</p>${n.tags.length ? `<div class="dm-tags">${n.tags.map((id) => P.ideaTag(id)).join("")}</div>` : ""}<p class="p-small"><strong>Rule:</strong> ${P.esc(n.rule)}</p>`;
  }
  root.querySelector('[data-act="play"]').textContent = play ? "Stop playing" : "Play the whole story";
}

function renderDecisions() {
  const d8 = P.decision("D8");
  const d9 = P.decision("D9");
  root.querySelector("[data-decisions]").innerHTML = `
    <p class="p-small" data-idea-anchor>${P.ideaTag("G3.1")} <strong>Decision 8, split consent: ${d8 ? "on" : "off"}.</strong> ${d8 ? "YES keeps the chat and makes the account; offer DMs are asked for after setup." : "The first YES allows everything at once, the old way."}</p>
    <p class="p-small" data-idea-anchor>${P.ideaTag("G2.2")} <strong>Decision 9, example offer: ${d9 ? "on" : "off"}.</strong> ${d9 ? "One labeled example offer comes right after YES." : "Setup starts right after YES."}</p>
    <p class="p-tiny p-muted">Switch them under Decisions at the top. A change applies from the next step.</p>`;
}

function render(full = false) {
  for (const who of ["sara", "glow"]) {
    const box = root.querySelector(`[data-list="${who}"]`);
    const msgs = S[who].msgs;
    const shown = Number(box.dataset.n || 0);
    // append only, so screen readers announce just the new messages
    if (full || !shown || shown > msgs.length) box.innerHTML = msgs.length ? msgs.map(msgHtml).join("") : `<p class="p-msg p-msg--sys">${P.esc(NAME[who])} writes first. EVRA never DMs anyone first.</p>`;
    else box.insertAdjacentHTML("beforeend", msgs.slice(shown).map(msgHtml).join(""));
    box.dataset.n = String(msgs.length);
    box.scrollTop = box.scrollHeight;
    root.querySelector(`[data-chips="${who}"]`).innerHTML = chips(who)
      .map(([text, label = text]) => `<button type="button" class="p-reply" data-who="${who}" data-say="${P.esc(text)}">${P.esc(label)}</button>`)
      .join("");
    root.querySelector(`[data-input="${who}"]`).placeholder = who === "sara" && stageNow() === "offered" ? "Reply, or type DETAILS" : `Type as ${NAME[who]}`;
    renderUnder(who);
  }
  renderPanel();
}

root.innerHTML = `
  <div class="dm-layout">
    ${phone("sara", D.creator, `The creator · @${D.handle} · ${D.city}`)}
    ${phone("glow", D.brand, `The brand · @${D.brandHandle} · ${D.brandCity}`)}
    <aside class="p-card dm-panel" aria-labelledby="dm-shows">
      <h2 id="dm-shows">What this shows</h2>
      <div class="p-stack" data-note aria-live="polite"></div>
      <div class="p-row">
        <button type="button" class="p-btn p-btn--violet p-btn--small" data-act="play">Play the whole story</button>
        <button type="button" class="p-btn p-btn--ghost p-btn--small" data-act="reset">Reset chat</button>
      </div>
      <div class="p-stack" data-decisions></div>
      <div class="p-stack dm-map-wrap">
        <h3>Ideas on this screen</h3>
        <ul class="dm-map">${(window.IDEAS || []).filter((i) => ["G1", "G2", "G3", "G7"].includes(i.task)).map((i) => `<li data-idea-anchor>${P.ideaTag(i.id)} ${P.esc(i.title)}</li>`).join("")}</ul>
      </div>
    </aside>
  </div>`;

// ---------- events ----------
const demo = (fn) => {
  fn();
  mirror();
  save();
  render();
};
const ACTS = {
  play: playStory,
  reset: () => {
    if (!confirm("Clear both chats and the story state? Your picks, decisions and event log stay.")) return;
    stopPlay();
    resetAll();
  },
  drop: () => demo(dropChat),
  ignore: () => demo(ignoreOffer),
  declines: () => demo(declineThree),
  lock: () => P.advance("locked"),
  paid: webPaid,
};

root.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-say], button[data-send], button[data-act]");
  if (!b || b.disabled) return;
  const keyboard = e.detail === 0; // re-rendering drops focus, so give it back to keyboard users
  if (b.dataset.act) {
    ACTS[b.dataset.act]();
    if (keyboard) root.querySelector(`[data-act="${b.dataset.act}"]:not([disabled])`)?.focus();
    return;
  }
  const who = b.dataset.who || b.dataset.send;
  const input = root.querySelector(`[data-input="${who}"]`);
  if (b.dataset.send) {
    act(who, input.value);
    input.value = "";
  } else act(who, b.dataset.say);
  if (keyboard || b.dataset.send) input.focus();
});
root.addEventListener("keydown", (e) => {
  const input = e.target.closest("[data-input]");
  if (!input || e.key !== "Enter" || e.isComposing) return;
  e.preventDefault();
  act(input.dataset.input, input.value);
  input.value = "";
});

save();
renderDecisions();
render(true);
sync(); // catch up on stage changes made on the lock or get-paid page while this page was closed
P.on("proto:state", sync);
P.on("proto:decisions", renderDecisions);
window.addEventListener("focus", sync);
