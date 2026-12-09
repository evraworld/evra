// Generated from madeline/docs/GROWTH_DESIGN_PLAN.md by make_plan_data.py. Don't edit by hand.
window.PLAN = {
 "principles": [
  {
   "n": 1,
   "name": "Hick's Law",
   "plain": "More choices, slower decisions",
   "use": "Every DM that needs an answer offers at most three replies (COUNTER, YES, NO). Each link page shows one action",
   "where": "DM, Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 2,
   "name": "Confirmation Bias",
   "plain": "We look for proof of what we already think",
   "use": "Rate answers show the real range and sample size, even when it says the creator asks too much",
   "where": "DM · P1",
   "guard": true,
   "group": "Information"
  },
  {
   "n": 3,
   "name": "Priming",
   "plain": "What we see first colors what follows",
   "use": "The first value message (\"what creators like you get paid\") comes before any offer, so offers are judged against fair pay",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 4,
   "name": "Cognitive Load",
   "plain": "Mental effort a task takes",
   "use": "Setup is three questions, one per message. Bank details are entered once. No jargon anywhere",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 5,
   "name": "Anchoring Bias",
   "plain": "The first number sticks",
   "use": "Offers show the creator's rate card beside the brand's number. The lock page shows the creator's ask before the fee",
   "where": "DM, Lock · P1",
   "guard": true,
   "group": "Information"
  },
  {
   "n": 6,
   "name": "Nudge",
   "plain": "Gentle cues steer choices",
   "use": "When an offer is under the rate card, the bot suggests COUNTER first",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 7,
   "name": "Progressive Disclosure",
   "plain": "Show detail only when it's needed",
   "use": "DMs carry the short version. HELP, the dashboard and \"Full terms\" hold the rest",
   "where": "DM, Lock · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 8,
   "name": "Fitts's Law",
   "plain": "Big, close targets are easier to hit",
   "use": "Lock and Receive are full-width buttons within thumb reach on phones",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 9,
   "name": "Banner Blindness",
   "plain": "Repeated boxes get ignored",
   "use": "Deadlines and amounts go inside the message, never in a recurring footer",
   "where": "DM, Home · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 10,
   "name": "Decoy Effect",
   "plain": "A weaker third option boosts another",
   "use": "Only with real packages: a rate card of 1 Reel, Reel + Stories, and Reel + Stories + usage",
   "where": "Kit · P2",
   "guard": true,
   "group": "Information"
  },
  {
   "n": 11,
   "name": "Framing",
   "plain": "The same fact, said differently, decides differently",
   "use": "\"Paid only on work you approve\", \"creators keep 100%\", \"held until you approve\"",
   "where": "Lock, Site, DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 12,
   "name": "Attentional Bias",
   "plain": "We notice what's already on our mind",
   "use": "Creators worry about late pay, so every message leads with when they get paid",
   "where": "DM, Site · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 13,
   "name": "Empathy Gap",
   "plain": "We misjudge how we'll feel later",
   "use": "Creators set their minimum when calm (setup), and the agent holds it when a lowball arrives",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 14,
   "name": "Visual Anchors",
   "plain": "Elements that pull the eye",
   "use": "The amount is the anchor on the get-paid page; the total is the anchor on the lock page",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 15,
   "name": "Von Restorff Effect",
   "plain": "The odd one out is remembered",
   "use": "One violet primary action per screen; payment links render as cards in the DM",
   "where": "DM, all pages · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 16,
   "name": "Visual Hierarchy",
   "plain": "Prominence sets the reading order",
   "use": "Amount, then what it's for, then the one action, then the fine print",
   "where": "Lock, Paid, Home · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 17,
   "name": "Selective Attention",
   "plain": "Focus filters everything else out",
   "use": "The next step lives in the DM, where the person already looks",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 18,
   "name": "Survivorship Bias",
   "plain": "Forgetting the ones that failed",
   "use": "Study the 16 escrow marketplaces that lost at Colosseum; measure drop-offs, not only completions",
   "where": "Ops, Pitch · P0",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 19,
   "name": "Juxtaposition",
   "plain": "Close, similar items read as one",
   "use": "All deal terms sit in one card, with the rate and the offer side by side",
   "where": "Lock, DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 20,
   "name": "Signifiers",
   "plain": "Cues that show what something does",
   "use": "Link labels say \"one-time link · opens only with your X login\"; buttons are verbs",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 21,
   "name": "Contrast",
   "plain": "Heavier visual weight wins attention",
   "use": "Primary buttons are high contrast; secondary actions stay quiet",
   "where": "All · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 22,
   "name": "External Trigger",
   "plain": "A prompt that names the action",
   "use": "Every DM that needs a reply ends with the exact word to send",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 23,
   "name": "Centre-Stage Effect",
   "plain": "People pick the middle option",
   "use": "Put the package the creator recommends in the middle of the rate card",
   "where": "Kit · P2",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 24,
   "name": "Law of Proximity",
   "plain": "Things near each other seem related",
   "use": "The fee sits next to the amount it applies to, and the consent box sits right above Continue",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 25,
   "name": "Tesler's Law",
   "plain": "Complexity has to live somewhere",
   "use": "EVRA absorbs currency exchange, cash-out, tax paperwork and contracts; the creator only sees rupees",
   "where": "Paid · P2",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 26,
   "name": "Spark Effect",
   "plain": "Less effort, more action",
   "use": "Starting takes one tap: the DM link arrives pre-filled with \"rate\"",
   "where": "Site, DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 27,
   "name": "Feedback Loop",
   "plain": "Show what just happened",
   "use": "Every action gets an instant confirmation (Locked, Approved, Paid) and a receipt",
   "where": "DM · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 28,
   "name": "Expectations Bias",
   "plain": "Expectations shape judgment",
   "use": "Say what happens next and when; \"Not ready to lock yet\" explains why",
   "where": "DM, Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 29,
   "name": "Aesthetic-Usability Effect",
   "plain": "Beautiful feels easier",
   "use": "Polished money pages and a clean receipt earn trust",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Information"
  },
  {
   "n": 30,
   "name": "Social Proof",
   "plain": "We copy what others do",
   "use": "Real numbers only: \"41 deals like this in 90 days\", waitlist counts, brand ratings on the kit",
   "where": "Site, Kit, Lock · P1",
   "guard": true,
   "group": "Meaning"
  },
  {
   "n": 31,
   "name": "Scarcity",
   "plain": "Limited feels valuable",
   "use": "Only real limits: Founding Creators (first 1,000), 3 offers a week, drop windows with real dates",
   "where": "Site, Brand · P1",
   "guard": true,
   "group": "Meaning"
  },
  {
   "n": 32,
   "name": "Curiosity Gap",
   "plain": "We want the missing piece",
   "use": "\"Reply RATE to see what creators like you get paid\"; \"a beauty brand in Dubai viewed your kit\"",
   "where": "Site, DM, Kit · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 33,
   "name": "Mental Model",
   "plain": "Our picture of how things work",
   "use": "Keep the creator's picture: a brand pays, and money lands in their bank. No accounts to manage",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 34,
   "name": "Familiarity Bias",
   "plain": "We prefer the familiar",
   "use": "X DMs, Sign in with X, a bank form like every Indian bank's",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 35,
   "name": "Skeuomorphism",
   "plain": "Real-world look eases learning",
   "use": "A receipt that looks like a receipt; a padlock for locked money",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 36,
   "name": "Reciprocity",
   "plain": "Receiving makes us want to give back",
   "use": "Give first (rate check, offer check, kit) and ask later (a referral after the first payout)",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 37,
   "name": "Singularity Effect",
   "plain": "One person moves us more than many",
   "use": "The pitch tells Sara's story; the brand discovery shows individual creators",
   "where": "Pitch, Brand · P0",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 38,
   "name": "Variable Reward",
   "plain": "Unpredictable rewards excite",
   "use": "Allowed only for discovery (new matches arrive at different times), never around money",
   "where": "Home · P2",
   "guard": true,
   "group": "Meaning"
  },
  {
   "n": 39,
   "name": "Aha! moment",
   "plain": "When value first clicks",
   "use": "Creator: the first fair offer at their rate. Brand: an approved post paid out in seconds. Get there in the first minute of chat",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 40,
   "name": "Goal Gradient Effect",
   "plain": "Motivation rises near the finish",
   "use": "Setup \"1 of 3\"; the deal rail Offer → Agreed → Locked → Posted → Approved → Paid",
   "where": "DM, Deals · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 41,
   "name": "Occam's Razor",
   "plain": "The simpler answer often wins",
   "use": "One link, one button, one next step; no \"keep in dollars\" option",
   "where": "All · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 42,
   "name": "Noble Edge Effect",
   "plain": "We favor companies that do right",
   "use": "Creators never pay; money goes back if the post misses the deadline; \"we never say yes for you\"",
   "where": "Site, Pitch · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 43,
   "name": "Hawthorne Effect",
   "plain": "Being watched changes behavior",
   "use": "Research note: watch real creators use the flow on their own phones, not in a staged session",
   "where": "Ops · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 44,
   "name": "Halo Effect",
   "plain": "One trait colors the whole",
   "use": "A flawless first DM and receipt make EVRA feel trustworthy; one typo hurts everything",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 45,
   "name": "Miller's Law",
   "plain": "We hold about seven things in mind",
   "use": "DMs stay at five lines or fewer; HELP lists five things or fewer",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 46,
   "name": "Unit Bias",
   "plain": "One unit feels like the right amount",
   "use": "Price brands per deal (\"5% of each approved deal\"), not per month",
   "where": "Site · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 47,
   "name": "Flow State",
   "plain": "Fully absorbed in a task",
   "use": "Brands approve inside the DM without switching apps",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 48,
   "name": "Authority Bias",
   "plain": "Authorities' views weigh more",
   "use": "Show partner names only when real: a licensed cash-out partner, X's approval, ad-disclosure rules",
   "where": "Site, Lock · P2",
   "guard": true,
   "group": "Meaning"
  },
  {
   "n": 49,
   "name": "Pseudo-Set Framing",
   "plain": "Grouped tasks beg to be finished",
   "use": "\"3 quick questions\"; \"your kit: 4 of 5 done\"",
   "where": "DM, Kit · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 50,
   "name": "Group Attractiveness Effect",
   "plain": "Things look better in groups",
   "use": "Brands see a shortlist of three matched creators, not a feed",
   "where": "Brand · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 51,
   "name": "Curse of Knowledge",
   "plain": "Forgetting others lack our context",
   "use": "No escrow, SEP, TDS, VDA or blockchain words in user copy",
   "where": "All · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 52,
   "name": "Self-Initiated Triggers",
   "plain": "We act on reminders we set",
   "use": "Creators pick their own reminder (\"remind me Fri 6 pm to post\")",
   "where": "DM · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 53,
   "name": "Survey Bias",
   "plain": "Answers drift toward what's acceptable",
   "use": "Judge by behavior (accepted, locked, paid), not by survey answers",
   "where": "Ops · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 54,
   "name": "Cognitive Dissonance",
   "plain": "Clashing beliefs feel bad",
   "use": "If a creator leans toward taking less than their own minimum, the agent reminds them of their rule, without pressure",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 55,
   "name": "Feedforward",
   "plain": "Knowing what will happen before acting",
   "use": "\"You'll be charged AED 1,928, held until you approve\"; \"₹42,000 to HDFC ••4321 at ₹84\"",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 56,
   "name": "Hindsight Bias",
   "plain": "We overrate our past predictions",
   "use": "Keep the decision log in `MASTER_PLAN.md` and review outcomes against it",
   "where": "Ops · P3",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 57,
   "name": "Law of Similarity",
   "plain": "Things that look alike seem related",
   "use": "Each money state (locked, paid) looks the same in DMs, pages and the dashboard",
   "where": "All · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 58,
   "name": "Law of Prägnanz",
   "plain": "We read shapes in the simplest way",
   "use": "Simple icons and a simple money-flow diagram",
   "where": "Pitch, pages · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 59,
   "name": "Streisand Effect",
   "plain": "Hiding draws attention",
   "use": "Say \"test network\", \"integrating\" and the fees out loud",
   "where": "Pitch, Site · P0",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 60,
   "name": "Spotlight Effect",
   "plain": "We think others notice us more than they do",
   "use": "Creators worry about looking pushy when they ask for money; the agent asks for them, privately",
   "where": "DM · P1",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 61,
   "name": "Fresh Start Effect",
   "plain": "New beginnings motivate",
   "use": "Diwali, New Year and Ramadan campaigns; an opt-in \"update your 2027 rates\" note",
   "where": "Brand, DM · P2",
   "guard": false,
   "group": "Meaning"
  },
  {
   "n": 62,
   "name": "Labor Illusion",
   "plain": "Visible effort feels valuable",
   "use": "\"I checked 41 similar deals\" before a counter; \"overnight I read 6 briefs\" in the briefing",
   "where": "DM, Home · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 63,
   "name": "Default Bias",
   "plain": "We keep the default",
   "use": "Defaults protect the user: the minimum is enforced, the agent asks before acting, consent is unticked",
   "where": "Agent, Paid · P1",
   "guard": true,
   "group": "Time"
  },
  {
   "n": 64,
   "name": "Investment Loops",
   "plain": "What we invest in brings us back",
   "use": "Each deal grows the creator's rate card, ratings and record of paid work",
   "where": "Kit · P2",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 65,
   "name": "Loss Aversion",
   "plain": "Losing hurts more than winning pleases",
   "use": "\"If the post misses the deadline, your money comes back\"; protection framing, never fear",
   "where": "Lock, DM · P1",
   "guard": true,
   "group": "Time"
  },
  {
   "n": 66,
   "name": "Commitment & Consistency",
   "plain": "We stay consistent with past choices",
   "use": "A small yes (consent), then setup, then the deal; brands sign in, then lock",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 67,
   "name": "Sunk Cost Effect",
   "plain": "Past effort makes quitting hard",
   "use": "Never exploit it: STOP works the same after setup as before",
   "where": "DM · P1",
   "guard": true,
   "group": "Time"
  },
  {
   "n": 68,
   "name": "Reactance",
   "plain": "Pushing makes people push back",
   "use": "Every offer includes \"NO to pass\"; nothing is forced",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 69,
   "name": "Law of the Instrument",
   "plain": "Using one tool for everything",
   "use": "Not every step belongs in DMs: bank details and payments go to the web",
   "where": "Architecture · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 70,
   "name": "Temptation Bundling",
   "plain": "Pair a chore with a reward",
   "use": "The bank form sits right next to \"Receive ₹42,000\"",
   "where": "Paid · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 71,
   "name": "Dunning-Kruger Effect",
   "plain": "Beginners misjudge their level",
   "use": "Give new creators ranges with sample sizes, not a single magic price",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 72,
   "name": "Discoverability",
   "plain": "How easily features are found",
   "use": "HELP lists everything the bot does; the dashboard nav mirrors it",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 73,
   "name": "Second-Order Effect",
   "plain": "Consequences of consequences",
   "use": "Paying for posts can break X's rules, and auto-counters can tire brands: hence the caps and X's written answers",
   "where": "Ops · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 74,
   "name": "Decision Fatigue",
   "plain": "Many choices wear us out",
   "use": "Approvals are batched into one morning briefing; at most 3 offers a week",
   "where": "Home, DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 75,
   "name": "Observer-Expectancy Effect",
   "plain": "Researchers' hopes bias results",
   "use": "Neutral interview scripts with the 50 waitlist creators",
   "where": "Ops · P2",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 76,
   "name": "Weber's Law",
   "plain": "Small changes go unnoticed",
   "use": "Change the flow returning creators know in small steps",
   "where": "Ops · P2",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 77,
   "name": "Parkinson's Law",
   "plain": "Work fills the time it's given",
   "use": "Real deadlines: \"post by Sat 7 Nov\", and offers that expire in 72 hours",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 78,
   "name": "Affect Heuristic",
   "plain": "Our mood colors our judgment",
   "use": "Ask for a referral or rating right after the payout, when the creator feels good",
   "where": "Paid · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 79,
   "name": "Hyperbolic Discounting",
   "plain": "Now beats later",
   "use": "\"Paid when the brand approves\" against 60–120 days",
   "where": "Site, Pitch, Paid · P0",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 80,
   "name": "Chronoception",
   "plain": "Time feels different to each of us",
   "use": "Show progress while money moves (\"sending, step 2 of 3\")",
   "where": "Paid · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 81,
   "name": "Cashless Effect",
   "plain": "Money we don't see is easier to spend",
   "use": "The opposite for brands: show the real total in AED before Lock",
   "where": "Lock · P1",
   "guard": true,
   "group": "Time"
  },
  {
   "n": 82,
   "name": "Self-serving bias",
   "plain": "We credit ourselves and blame others",
   "use": "When a deal fails, explain it neutrally; when it works, credit the creator's post",
   "where": "DM · P2",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 83,
   "name": "Pareto Principle",
   "plain": "20% of causes, 80% of effects",
   "use": "Focus on the India-creator and Gulf-brand corridor and three flows: DM onboarding, lock and get-paid",
   "where": "Strategy · P0",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 84,
   "name": "Backfire Effect",
   "plain": "Pushing back hardens beliefs",
   "use": "Don't argue with a creator's price; show the data and let them decide",
   "where": "DM · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 85,
   "name": "False Consensus Effect",
   "plain": "Assuming others think like us",
   "use": "Founders aren't creators: test the copy on real creators",
   "where": "Ops · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 86,
   "name": "Bandwagon Effect",
   "plain": "Belief spreads as more join",
   "use": "Public \"in\" replies under the pinned post show others joining",
   "where": "Site · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 87,
   "name": "Barnum-Forer Effect",
   "plain": "Vague text feels personal",
   "use": "Briefings name real brands and real numbers, never generic praise",
   "where": "Home · P1",
   "guard": true,
   "group": "Time"
  },
  {
   "n": 88,
   "name": "IKEA Effect",
   "plain": "We value what we helped make",
   "use": "Creators build their rate card with the agent; brands co-write the brief",
   "where": "Kit, DM · P2",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 89,
   "name": "Planning Fallacy",
   "plain": "Things take longer than planned",
   "use": "Remind creators before deadlines; pad the Devcon plan",
   "where": "DM, Ops · P1",
   "guard": false,
   "group": "Time"
  },
  {
   "n": 90,
   "name": "Provide Exit Points",
   "plain": "Let people leave at the right time",
   "use": "After setup: \"That's it, I'll DM you when a brand wants you.\" STOP always works",
   "where": "DM · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 91,
   "name": "Peak-End Rule",
   "plain": "We remember the high point and the end",
   "use": "Peak: \"Glow Co. agreed to ₹42,000.\" End: the receipt. Make both feel good",
   "where": "DM, Paid · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 92,
   "name": "Sensory Appeal",
   "plain": "More senses, more engagement",
   "use": "Sound design in the pitch video; an optional payout sound",
   "where": "Pitch · P0",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 93,
   "name": "Zeigarnik Effect",
   "plain": "Unfinished tasks nag us",
   "use": "\"One step left: add your bank to receive ₹42,000\"; unfinished steps show on the deal rail",
   "where": "Paid, Home · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 94,
   "name": "Endowment Effect",
   "plain": "We value what's ours",
   "use": "After the lock, it's \"your ₹42,000\", locked for you",
   "where": "DM, Home · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 95,
   "name": "Chunking",
   "plain": "Grouped info is easier to hold",
   "use": "Deal terms in chunks (what, when, how much); bank fields grouped",
   "where": "Lock, Paid · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 96,
   "name": "Delighters",
   "plain": "Small, unexpected joys",
   "use": "A \"First deal on EVRA\" badge, the Founding Creator number, warm payout copy",
   "where": "Paid, Kit · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 97,
   "name": "Internal Trigger",
   "plain": "A feeling prompts the habit",
   "use": "Goal: when any brand DMs an offer, the creator's reflex is \"forward it to @evra\"",
   "where": "DM · P2",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 98,
   "name": "Picture Superiority Effect",
   "plain": "Pictures beat words",
   "use": "Infographics in the pitch, the money-flow diagram, visual receipts",
   "where": "Pitch · P0",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 99,
   "name": "Method of Loci",
   "plain": "Places help us remember",
   "use": "The pitch walks Sara's journey as places: DM, lock page, bank",
   "where": "Pitch · P0",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 100,
   "name": "Shaping",
   "plain": "Reward small steps toward a habit",
   "use": "Consent → setup → first rate check → first offer → first payout, each confirmed",
   "where": "DM · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 101,
   "name": "Recognition Over Recall",
   "plain": "Recognizing beats remembering",
   "use": "Suggested replies in every message, and a pre-filled DM link",
   "where": "DM · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 102,
   "name": "Storytelling Effect",
   "plain": "Stories stick better than facts",
   "use": "The pitch is Sara's story; the site carries real deal stories",
   "where": "Pitch, Site · P0",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 103,
   "name": "Negativity Bias",
   "plain": "Bad sticks harder than good",
   "use": "One surprise fee undoes ten good payouts: no surprises, fast fixes, scam warnings in the inbox",
   "where": "All · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 104,
   "name": "Availability Heuristic",
   "plain": "Recent, vivid examples dominate",
   "use": "Recent payout stories in the briefing and on the site; scams are vivid too, so make protection just as visible",
   "where": "Site, Home · P1",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 105,
   "name": "Spacing Effect",
   "plain": "Spaced repetition teaches",
   "use": "An opt-in weekly tip on pricing and negotiation",
   "where": "DM, email · P3",
   "guard": false,
   "group": "Memory"
  },
  {
   "n": 106,
   "name": "Serial Position Effect",
   "plain": "First and last are remembered",
   "use": "The key fact first and the action last in every DM; the pitch opens on the hook and ends on the tagline",
   "where": "DM, Pitch · P0",
   "guard": false,
   "group": "Memory"
  }
 ],
 "cases": [
  {
   "n": 1,
   "title": "Labor Perception Bias",
   "type": "Retention",
   "teaches": "On high-stakes tasks, instant results feel fake. Show real work, never a padded wait",
   "change": "On the get-paid page, tick each real step as it finishes: X login confirmed, amount checked, sent to bank",
   "tasks": [
    "G5"
   ],
   "partFive": false
  },
  {
   "n": 2,
   "title": "Too Good To Go: aha moments",
   "type": "Onboarding",
   "teaches": "Explain why before how, and show the real thing early",
   "change": "The consent DM opens with the payoff. One labeled example offer comes before the setup questions",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 3,
   "title": "Strava premium preview",
   "type": "Revenue",
   "teaches": "A gift dressed as a paywall reads as a sales pitch",
   "change": "Say \"free for creators\" plainly, and never show creators a plan comparison",
   "tasks": [
    "G8"
   ],
   "partFive": false
  },
  {
   "n": 4,
   "title": "Audible purchase",
   "type": "Revenue",
   "teaches": "Prices up front, no mental arithmetic, an instant confirmation, then back to the goal",
   "change": "The lock page shows amount + fee = total before sign-in, and says what happens after Lock",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 5,
   "title": "McDonald's kiosks",
   "type": "Onboarding",
   "teaches": "Menus built around goals speed choices. Hidden totals and default upsizing are the dark side",
   "change": "Brand home starts from the jobs to do. Fee and total stay visible, and nothing is upsized by default",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 6,
   "title": "Scarcity, used ethically",
   "type": "Other",
   "teaches": "Scarcity holds only when it's explained, respectful and true",
   "change": "Show a Founding Creator cap only if it's real, with the reason and the places left. No timers",
   "tasks": [
    "G9",
    "G10"
   ],
   "partFive": false
  },
  {
   "n": 7,
   "title": "Grammarly onboarding survey",
   "type": "Onboarding",
   "teaches": "Easy questions first, show how the answers shape the experience, never ask twice",
   "change": "Easiest setup question first. The first offer echoes the answers, and the agent's memory never asks again",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 8,
   "title": "Mine trial conversion",
   "type": "Revenue",
   "teaches": "Collect small yeses first, explain each step's payoff, soften scary permissions",
   "change": "Before X sign-in, the get-paid page shows the amount, the steps ahead and why the login is needed",
   "tasks": [
    "G5"
   ],
   "partFive": false
  },
  {
   "n": 9,
   "title": "Been delighters",
   "type": "Onboarding",
   "teaches": "Swap discouraging zeros for small steps, and make the key moment rewarding",
   "change": "On day one, Home shows a milestone path instead of ₹0 counters. The first receipt celebrates",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 10,
   "title": "Apple sleep reminder",
   "type": "Onboarding",
   "teaches": "Prompts that look familiar get ignored, and friction must serve the user",
   "change": "Follow-ups go only to creators who opted in, and each names a real stake, such as the brand's deadline",
   "tasks": [
    "G3"
   ],
   "partFive": false
  },
  {
   "n": 11,
   "title": "Three design blunders",
   "type": "Onboarding",
   "teaches": "Weak contrast, no hierarchy and shaming copy lose trust",
   "change": "One high-contrast action, one benefit line, a labeled example deal card, no shaming \"no thanks\"",
   "tasks": [
    "G9"
   ],
   "partFive": false
  },
  {
   "n": 12,
   "title": "Social proof",
   "type": "Other",
   "teaches": "Peers beat ads, but badges and numbers work only while people believe them",
   "change": "Founding Creators can share a proof card from one of their own real deals, with consent. No invented counts",
   "tasks": [
    "G10"
   ],
   "partFive": false
  },
  {
   "n": 13,
   "title": "Adobe \"free\" trials",
   "type": "Onboarding",
   "teaches": "Upsells before value and surprise exit fees destroy trust",
   "change": "Leaving is free and instant. The STOP confirmation says what happens to locked money",
   "tasks": [
    "G7"
   ],
   "partFive": false
  },
  {
   "n": 14,
   "title": "Letterboxd jobs-to-be-done",
   "type": "Onboarding",
   "teaches": "Teach by doing, offer fewer choices per step, and let long tasks pause without losing work",
   "change": "Each setup question says why it helps and shows \"1 of 3\". Answers are saved, so a dropped chat resumes",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 15,
   "title": "Spotify Wrapped",
   "type": "Retention",
   "teaches": "Recaps that are teased, told as a story and tied to identity get shared",
   "change": "A monthly recap card for creators. Posting it on X is optional and never rewarded",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 16,
   "title": "Temu's casino-like UX",
   "type": "Onboarding",
   "teaches": "Clutter, timers and spin-to-win wheels pressure people into spending",
   "change": "What not to do: no wheels, no countdowns, and every perk's conditions shown up front",
   "tasks": [
    "G9"
   ],
   "partFive": true
  },
  {
   "n": 17,
   "title": "GoDaddy checkout",
   "type": "Revenue",
   "teaches": "Pre-selected add-ons, fear labels and surprise totals break trust",
   "change": "The lock page shows rate, 5% fee and total as three plain lines. Nothing pre-ticked, no fear copy",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 18,
   "title": "Framing effect",
   "type": "Onboarding",
   "teaches": "The same facts framed differently lead to different choices. Protective framing is fine; hiding costs isn't",
   "change": "Pricing leads with \"only on work you approve\", uses low-commitment button words and is always literally true",
   "tasks": [
    "G8"
   ],
   "partFive": false
  },
  {
   "n": 19,
   "title": "Landing page psychology",
   "type": "Other",
   "teaches": "One action, grouped content, contrast on the core message, and an easy first question",
   "change": "The waitlist has one call to action, opens with \"Are you a creator or a brand?\", and is squint-tested before shipping",
   "tasks": [
    "G9"
   ],
   "partFive": false
  },
  {
   "n": 20,
   "title": "Apple vs Threads privacy",
   "type": "Onboarding",
   "teaches": "The more personal the data, the more you should disclose",
   "change": "A full-size note above the unticked bank-details box: what's kept, why, who sees it, how to delete it",
   "tasks": [
    "G5"
   ],
   "partFive": false
  },
  {
   "n": 21,
   "title": "Beehiiv subscription",
   "type": "Onboarding",
   "teaches": "Remind people where they are, show at most three suggestions, sound human",
   "change": "Every offer DM restates brand, work, amount against the minimum, and date. At most 3 offers at a time",
   "tasks": [
    "G1"
   ],
   "partFive": false
  },
  {
   "n": 22,
   "title": "Shortform offboarding",
   "type": "Other",
   "teaches": "Making cancellation easy is right; guilt wording is not",
   "change": "STOP gets one neutral confirmation, with no guilt and no \"are you sure?\"",
   "tasks": [
    "G7"
   ],
   "partFive": false
  },
  {
   "n": 23,
   "title": "Loom's growth",
   "type": "Onboarding",
   "teaches": "Receiving something makes people want to reply, so pre-fill the reply instead of repeating sign-up buttons",
   "change": "The referral ask goes on the receipt: one line plus editable, pre-filled text the creator sends themselves",
   "tasks": [
    "G10"
   ],
   "partFive": false
  },
  {
   "n": 24,
   "title": "Mental models",
   "type": "Onboarding",
   "teaches": "People judge a bot the way they'd judge a person, and new ideas land better in familiar shapes",
   "change": "Acknowledge every message at once, say when they'll hear back, and say \"the brand pays first\" instead of \"escrow\"",
   "tasks": [
    "G1"
   ],
   "partFive": false
  },
  {
   "n": 25,
   "title": "Zeigarnik effect",
   "type": "Retention",
   "teaches": "Unfinished tasks pull people back. Fake progress backfires, and so does holding their time hostage",
   "change": "Home has a step tracker for each deal, showing only real progress. Unfinished steps never trigger extra DMs",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 26,
   "title": "Typeform offboarding",
   "type": "Retention",
   "teaches": "Hidden cancel buttons, lists of what you'll lose and forced surveys backfire. End warmly",
   "change": "Leaving takes one step and ends with a warm goodbye. After several declined offers, EVRA asks once whether to adjust",
   "tasks": [
    "G7"
   ],
   "partFive": false
  },
  {
   "n": 27,
   "title": "Sniper links",
   "type": "Onboarding",
   "teaches": "\"Check your email\" is a dead end; link straight to a filtered inbox",
   "change": "After the code is sent, the lock page shows \"Open Gmail\" and \"Open Outlook\" buttons that search for EVRA's email",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 28,
   "title": "Amber Alert redesign",
   "type": "Retention",
   "teaches": "Lead with what can be grasped at a glance, give one action, and close the loop",
   "change": "Offer DMs open with the key facts and one reply. A \"paid\" message closes every deal",
   "tasks": [
    "G1"
   ],
   "partFive": false
  },
  {
   "n": 29,
   "title": "LinkedIn notification opt-in",
   "type": "Retention",
   "teaches": "Ask right after an action, name the person and the benefit, and get a soft yes before the hard ask",
   "change": "Right after a counter, ask: \"DM you when Glow Co. answers?\"",
   "tasks": [
    "G3"
   ],
   "partFive": false
  },
  {
   "n": 30,
   "title": "Balance ad",
   "type": "Onboarding",
   "teaches": "A familiar format, or the one item that looks different, stops the scroll. Clarity beats cleverness",
   "change": "The pitch opens on a familiar X DM scene, ends with the name and one ask in high contrast, and uses real quotes only",
   "tasks": [
    "G11"
   ],
   "partFive": false
  },
  {
   "n": 31,
   "title": "NPS surveys",
   "type": "Retention",
   "teaches": "Generic 0–10 surveys are noise; ask one thing about what just happened",
   "change": "The receipt asks one optional question about this brand only, and the answers feed brand vetting",
   "tasks": [
    "G5",
    "G12"
   ],
   "partFive": false
  },
  {
   "n": 32,
   "title": "Amazon purchase",
   "type": "Revenue",
   "teaches": "Pre-selected subscriptions and conditions revealed late are dark patterns",
   "change": "Any retainer is opt-in, and the conditions of any discount sit right next to it",
   "tasks": [
    "G8"
   ],
   "partFive": false
  },
  {
   "n": 33,
   "title": "Blinkist onboarding framework",
   "type": "Onboarding",
   "teaches": "Spend people's motivation only on what they came for; optional steps can be skipped",
   "change": "\"Brands to avoid\" can be skipped. The first DM after setup is pure value",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 34,
   "title": "Blinkist trial paywall",
   "type": "Revenue",
   "teaches": "Answer the biggest fear plainly, drop the fine print, then keep the promise",
   "change": "On the lock page, a timeline replaces the fine print: agreed, lock, post, APPROVE, paid",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 35,
   "title": "YouTube's paradox of choice",
   "type": "Retention",
   "teaches": "Offer a few genuinely different options and a clear way back",
   "change": "Matches come as a set of 3, each with a reason. Refreshing brings different brands, with a way back",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 36,
   "title": "Adobe cancellation",
   "type": "Popular",
   "teaches": "Hidden renewals, forced surveys and guilt turn leaving into a chore",
   "change": "STOP ends DMs at once. One confirmation lists what stopped and what still happens",
   "tasks": [
    "G7"
   ],
   "partFive": false
  },
  {
   "n": 37,
   "title": "Signal revenue",
   "type": "Revenue",
   "teaches": "Lead with why, make forms valid when they open, and end with a warm, human thank-you",
   "change": "The get-paid page is pre-filled when it opens. The receipt names the brand, the post and the amount",
   "tasks": [
    "G5"
   ],
   "partFive": false
  },
  {
   "n": 38,
   "title": "Brave vs Chrome",
   "type": "Popular",
   "teaches": "Look familiar, detect what you can instead of asking, and show the value every day",
   "change": "Home leads with a tally of what the agent did: offers screened, counters sent, ₹ above the minimum",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 39,
   "title": "Clubhouse retention",
   "type": "Popular",
   "teaches": "Hype without early value turns into churn. Asking for invites before any value is too early",
   "change": "The referral ask comes only after the first payout, with no invite-only or \"spots left\" pressure",
   "tasks": [
    "G10"
   ],
   "partFive": false
  },
  {
   "n": 40,
   "title": "Instagram's future",
   "type": "Popular",
   "teaches": "A product drifts toward whoever pays for it",
   "change": "Offers per creator stay capped, and brands can't buy priority or extra DMs",
   "tasks": [
    "G7"
   ],
   "partFive": true
  },
  {
   "n": 41,
   "title": "TikTok's feed",
   "type": "Popular",
   "teaches": "A few broad choices beat long lists; let behavior refine the rest",
   "change": "Niches start as about six broad options, refined from the offers each creator accepts and passes",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 42,
   "title": "Headspace jobs-to-be-done",
   "type": "Onboarding",
   "teaches": "Frame choices around the outcome, ask after the first value, fit home to the job",
   "change": "Setup questions are framed by what they get the creator. A summary of the agent's rules follows, then no more asks until an offer",
   "tasks": [
    "G2"
   ],
   "partFive": false
  },
  {
   "n": 43,
   "title": "HEY onboarding",
   "type": "Onboarding",
   "teaches": "Give an honest step count, pre-fill to create early ownership, offer help at the moment it's needed",
   "change": "The get-paid page shows the real number of steps and never adds one. Only bank details are typed",
   "tasks": [
    "G5"
   ],
   "partFive": false
  },
  {
   "n": 44,
   "title": "Product team pitfalls",
   "type": "Retention",
   "teaches": "Don't copy patterns blindly; test cheaply and filter feedback",
   "change": "One optional waitlist question about the creator's last brand deal, used to check each page before it's built",
   "tasks": [
    "G12"
   ],
   "partFive": false
  },
  {
   "n": 45,
   "title": "Tinder monetization",
   "type": "Popular",
   "teaches": "Split setup into steps and unlock features as confidence grows. Upsell tricks hurt",
   "change": "In the real app, Home, Deals and Money come first; other modules unlock after the first deal",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 46,
   "title": "Coronavirus dashboard",
   "type": "Onboarding",
   "teaches": "Add context, use calm colors, and say what's missing",
   "change": "Money appears in three labeled states, estimates are marked, and red is kept for real problems",
   "tasks": [
    "G6"
   ],
   "partFive": false
  },
  {
   "n": 47,
   "title": "Uber Eats scarcity",
   "type": "Revenue",
   "teaches": "A real, explained limit is ethical; an unexplained timer reads as manipulation",
   "change": "For Founding places, show the real number left and the reason, or no urgency at all",
   "tasks": [
    "G10"
   ],
   "partFive": false
  },
  {
   "n": 48,
   "title": "Hopper permission requests",
   "type": "Onboarding",
   "teaches": "Ask once the benefit is obvious, and recommend one action",
   "change": "Ask \"DM me when they reply?\" in one tap right after a counter, not during setup",
   "tasks": [
    "G3"
   ],
   "partFive": false
  },
  {
   "n": 49,
   "title": "Zapier upgrade",
   "type": "Retention",
   "teaches": "Price on the thing customers value, remove exits from checkout, end on value",
   "change": "The lock page has one action and no header or footer links. After Lock, it says what happens next",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 50,
   "title": "Trello onboarding",
   "type": "Onboarding",
   "teaches": "Remove navigation, ask one question about the use case, open the inbox for the confirmation",
   "change": "The lock page has an \"Open your inbox\" button for the code email",
   "tasks": [
    "G4"
   ],
   "partFive": false
  },
  {
   "n": 51,
   "title": "Sleepzy's five mistakes",
   "type": "Onboarding",
   "teaches": "Permission asks that come early or say little, and fake scarcity, breed distrust",
   "change": "The consent message lists exactly which DMs will come, how often, and how STOP works",
   "tasks": [
    "G3"
   ],
   "partFive": false
  },
  {
   "n": 52,
   "title": "Duolingo retention",
   "type": "Retention",
   "teaches": "Reminders should meet a real need; when one is ignored, pause",
   "change": "After an ignored offer, the next one says offers will pause. After a second, they pause",
   "tasks": [
    "G7"
   ],
   "partFive": false
  }
 ],
 "tasks": {
  "G1": {
   "title": "Make every DM easy to read and answer",
   "when": "P1: demo now, then X4, X5 and X7"
  },
  "G2": {
   "title": "Get creators to value within a minute of their first DM",
   "when": "P1: demo now, then X4"
  },
  "G3": {
   "title": "Ask for follow-up DMs at the moment they help",
   "when": "P1: demo now, then X3 and X4"
  },
  "G4": {
   "title": "The brand's lock-payment link",
   "when": "P1: demo now, then X6"
  },
  "G5": {
   "title": "The creator's get-paid link",
   "when": "P1: demo now, then X8"
  },
  "G6": {
   "title": "A Home that shows the value",
   "when": "P1 in the demo, P2 in the real app"
  },
  "G7": {
   "title": "STOP, pauses and leaving",
   "when": "P1: demo now, then X3 and X4"
  },
  "G8": {
   "title": "Pricing and how the fee is framed",
   "when": "P2"
  },
  "G9": {
   "title": "The site, waitlist and pinned post",
   "when": "P0 copy, then P1"
  },
  "G10": {
   "title": "The Founding Creator referral",
   "when": "P2"
  },
  "G11": {
   "title": "The pitch video",
   "when": "P0"
  },
  "G12": {
   "title": "Research and measurement",
   "when": "P1"
  }
 },
 "guardrails": [
  {
   "n": 1,
   "rule": "No made-up urgency",
   "detail": "Use scarcity only when it's real, and say why and how many are left. No countdown timers, spin-to-win wheels or invite-only theatre.",
   "cases": [
    6,
    16,
    39,
    47,
    51
   ]
  },
  {
   "n": 2,
   "rule": "Progress is never faked",
   "detail": "Progress bars and \"working…\" states must reflect real work.",
   "cases": [
    1,
    25
   ]
  },
  {
   "n": 3,
   "rule": "Nothing extra is pre-selected",
   "detail": "Consent boxes start unticked. No add-ons, retainers or upsells are ticked by default.",
   "cases": [
    17,
    32
   ]
  },
  {
   "n": 4,
   "rule": "Fees and totals sit next to the amount, at normal text size, before any sign-in",
   "detail": "No asterisks, no small print.",
   "cases": [
    4,
    17,
    34
   ]
  },
  {
   "n": 5,
   "rule": "No shame or guilt,",
   "detail": "especially in \"no thanks\" buttons and when people leave.",
   "cases": [
    11,
    22,
    52
   ]
  },
  {
   "n": 6,
   "rule": "Leaving takes one word or one step",
   "detail": "No survey, offer or warning gets in the way.",
   "cases": [
    13,
    26,
    36
   ]
  },
  {
   "n": 7,
   "rule": "Ask for permission at the moment it helps",
   "detail": "Say exactly what people will get and how often. Never ask during sign-up for something not yet needed.",
   "cases": [
    29,
    48,
    51
   ]
  },
  {
   "n": 8,
   "rule": "Social proof and authority come only from real data",
   "detail": "Show sample sizes. Quote only real people, and only with their consent.",
   "cases": [
    12,
    30
   ]
  },
  {
   "n": 9,
   "rule": "No gamification around money or offers",
   "detail": "No streaks, random rewards or casino loops.",
   "cases": [
    16,
    41,
    52
   ]
  },
  {
   "n": 10,
   "rule": "The more sensitive the data, the plainer the disclosure",
   "detail": "Bank and PAN details get a full-size, plain note.",
   "cases": [
    20
   ]
  },
  {
   "n": 11,
   "rule": "Paying doesn't buy priority",
   "detail": "Offers per creator stay capped. No brand can buy extra DMs.",
   "cases": [
    40
   ]
  },
  {
   "n": 12,
   "rule": "X's automation rules always apply:",
   "detail": "consent first; STOP at once; no unsolicited DMs; never paying for engagement.",
   "cases": []
  },
  {
   "n": 13,
   "rule": "No crypto words in user copy",
   "detail": "Part 2 tags principles that are easy to abuse as \"Guard\"; check those against this list first. These are Confirmation Bias, Anchoring Bias, Decoy Effect, Social Proof, Scarcity, Variable Reward, Authority Bias, Default Bias, Loss Aversion, Sunk Cost Effect, Cashless Effect and Barnum-Forer Effect.",
   "cases": []
  }
 ],
 "events": [
  {
   "stage": "Start",
   "events": [
    "dm_first",
    "consent_yes",
    "consent_no"
   ],
   "metric": "Consent rate"
  },
  {
   "stage": "Setup",
   "events": [
    "setup_answer",
    "setup_done",
    "first_value_sent"
   ],
   "metric": "Drop-off per question; time from first DM to first value (target: under a minute)"
  },
  {
   "stage": "Permission",
   "events": [
    "followups_yes",
    "followups_no"
   ],
   "metric": "Follow-up opt-in rate"
  },
  {
   "stage": "Offers",
   "events": [
    "offer_sent",
    "offer_counter",
    "offer_yes",
    "offer_no",
    "offer_ignored",
    "offers_paused"
   ],
   "metric": "Response rate; pause rate"
  },
  {
   "stage": "Lock",
   "events": [
    "lock_opened",
    "code_sent",
    "inbox_shortcut_used",
    "code_ok",
    "locked"
   ],
   "metric": "Share of opened links that get locked; time to lock"
  },
  {
   "stage": "Delivery",
   "events": [
    "post_link_received",
    "approved",
    "changes_requested"
   ],
   "metric": "Time from post to approval"
  },
  {
   "stage": "Get paid",
   "events": [
    "getpaid_opened",
    "x_signin",
    "account_linked",
    "bank_saved",
    "received"
   ],
   "metric": "Share of opened links that reach \"received\"; drop-off per step"
  },
  {
   "stage": "After",
   "events": [
    "receipt_brand_answer",
    "referral_shown",
    "referral_sent",
    "stop",
    "start"
   ],
   "metric": "Referral rate; STOP rate after offers"
  }
 ],
 "decisions": [
  {
   "n": 8,
   "title": "Splitting consent (G2, G3)",
   "text": "First-message YES would cover keeping the chat and creating the account. Follow-ups would be asked for separately, after setup. This changes X3 and X4's \"YES grants everything\", and it matches X's consent rules more closely."
  },
  {
   "n": 9,
   "title": "The example offer right after YES (G2)",
   "text": "It must be clearly labeled, so nobody mistakes it for a real brand."
  },
  {
   "n": 10,
   "title": "Unlocking modules step by step in the real app (G6),",
   "text": "while the demo keeps every page visible for pitching."
  },
  {
   "n": 11,
   "title": "Whether the Founding Creator cap is real (G9, G10)",
   "text": "If it isn't, the site and the receipt show no scarcity at all."
  }
 ]
};
