// Every idea in docs/GROWTH_DESIGN_PLAN.md Part 4, with an ID the founders can pick (★) and the screen that shows it.
// Principles and case studies are the task's, from Part 4. `decision` marks ideas that a founder decision (8–11) switches.
(function () {
  const TASKS = {
    G1: { page: "dm.html", principles: ["Hick's Law", "External Trigger", "Recognition Over Recall", "Serial Position Effect", "Miller's Law", "Mental Model", "Feedback Loop", "Labor Illusion", "Anchoring Bias", "Peak-End Rule", "Endowment Effect", "Halo Effect"], cases: [21, 24, 28] },
    G2: { page: "dm.html", principles: ["Aha! moment", "Reciprocity", "Spark Effect", "Pseudo-Set Framing", "Goal Gradient Effect", "Progressive Disclosure", "Hick's Law", "Commitment & Consistency", "Provide Exit Points"], cases: [2, 7, 14, 33, 41, 42] },
    G3: { page: "dm.html", principles: ["Reciprocity", "Commitment & Consistency", "Singularity Effect", "Feedforward", "Reactance", "Banner Blindness"], cases: [10, 29, 48, 51] },
    G4: { page: "lock.html", principles: ["Feedforward", "Framing", "Loss Aversion", "Anchoring Bias", "Law of Proximity", "Visual Hierarchy", "Fitts's Law", "Goal Gradient Effect", "Default Bias", "Cognitive Load", "Social Proof", "Peak-End Rule"], cases: [4, 17, 27, 34, 49, 50] },
    G5: { page: "paid.html", principles: ["Hick's Law", "Feedforward", "Zeigarnik Effect", "Temptation Bundling", "Labor Illusion", "Chronoception", "Peak-End Rule", "Delighters", "Endowment Effect", "Affect Heuristic", "Framing", "Negativity Bias"], cases: [1, 8, 20, 31, 37, 43] },
    G6: { page: "home.html", principles: ["Labor Illusion", "Goal Gradient Effect", "Zeigarnik Effect", "Shaping", "Delighters", "Availability Heuristic", "Negativity Bias", "Hick's Law", "Discoverability", "Progressive Disclosure", "Storytelling Effect", "Curiosity Gap"], cases: [5, 9, 15, 25, 35, 38, 45, 46] },
    G7: { page: "dm.html", principles: ["Provide Exit Points", "Reactance", "Peak-End Rule", "Noble Edge Effect"], cases: [13, 22, 26, 36, 40, 52] },
    G8: { page: "pricing.html", principles: ["Framing", "Anchoring Bias", "Unit Bias", "Noble Edge Effect", "Default Bias", "Decoy Effect", "Centre-Stage Effect"], cases: [3, 18, 32, 49] },
    G9: { page: "site.html", principles: ["Visual Hierarchy", "Contrast", "Spark Effect", "Cognitive Load", "Social Proof", "Curiosity Gap", "Framing", "Attentional Bias", "Bandwagon Effect", "Scarcity"], cases: [6, 11, 16, 19, 43, 44] },
    G10: { page: "referral.html", principles: ["Reciprocity", "Affect Heuristic", "Social Proof", "Scarcity", "Endowment Effect", "Bandwagon Effect", "Delighters"], cases: [12, 14, 23, 39, 47] },
    G11: { page: "pitch.html", principles: ["Storytelling Effect", "Singularity Effect", "Picture Superiority Effect", "Serial Position Effect", "Peak-End Rule", "Sensory Appeal", "Familiarity Bias", "Von Restorff Effect", "Hyperbolic Discounting", "Streisand Effect"], cases: [15, 28, 30] },
    G12: { page: "research.html", principles: ["Survivorship Bias", "Survey Bias", "Observer-Expectancy Effect", "False Consensus Effect", "Dunning-Kruger Effect", "Confirmation Bias", "Hawthorne Effect", "Pareto Principle"], cases: [31, 44] },
  };

  const LIST = [
    ["G1.1", "Key fact first, the reply words last, at most three replies"],
    ["G1.2", "Offers restate brand, work, amount against the minimum, and date; DETAILS for more"],
    ["G1.3", "Instant acknowledgement, and when they'll hear back"],
    ["G1.4", "The counter shows the real data behind it (range from 41 deals)"],
    ["G1.5", "Peak and end: \"Glow Co. said yes to your rate\" and a paid message that closes the deal"],
    ["G1.6", "Ownership words after the lock: \"Your ₹42,000 is locked for you\""],
    ["G1.7", "Plain words only: \"the brand pays first\", no escrow or wallet words"],

    ["G2.1", "The consent message leads with the payoff"],
    ["G2.2", "A labeled example offer right after YES", "D9"],
    ["G2.3", "Easiest question first: niches as six numbered options"],
    ["G2.4", "The minimum rate, with its payoff: \"I counter anything below it\""],
    ["G2.5", "Brands to avoid can be skipped (SKIP)"],
    ["G2.6", "\"1 of 3\" labels, and answers saved so a dropped chat resumes"],
    ["G2.7", "Rules summary, then first value, then an exit point"],

    ["G3.1", "Split consent: YES keeps the chat and makes the account; follow-ups asked separately", "D8"],
    ["G3.2", "The follow-up ask after setup says exactly what they'll get (at most 3 a week, STOP)"],
    ["G3.3", "One in-deal ask for creators who said NO: \"DM you when Glow Co. answers?\""],
    ["G3.4", "Every follow-up names a real stake (brand, amount, deadline)"],

    ["G4.1", "Rate, 5% fee and total as three plain lines before any sign-in"],
    ["G4.2", "A timeline instead of fine print, including money back if no post"],
    ["G4.3", "One action per screen, no header or footer exits"],
    ["G4.4", "\"Open Gmail / Open Outlook\" buttons that find the code email"],
    ["G4.5", "Nothing pre-selected and no fear copy"],
    ["G4.6", "Creator proof from real data only (ratings, with how many)"],
    ["G4.7", "After Lock: what happens next, and a way back to the DM"],

    ["G5.1", "Before X sign-in: the amount, the real step count and why the login is needed"],
    ["G5.2", "Everything known is pre-filled; only bank details are typed"],
    ["G5.3", "A full-size disclosure above the unticked consent box"],
    ["G5.4", "Real progress steps while the money moves, never a padded timer"],
    ["G5.5", "A receipt that names brand, post and amount, with a first-deal badge"],
    ["G5.6", "One optional question about this brand on the receipt"],
    ["G5.7", "The referral ask appears once, after the first payout"],

    ["G6.1", "A tally of the agent's work: offers screened, counters sent, ₹ above the minimum"],
    ["G6.2", "Day one: a milestone path instead of ₹0 counters"],
    ["G6.3", "Money in three labeled states; red only for real problems"],
    ["G6.4", "A step tracker for each live deal"],
    ["G6.5", "Matches as a set of three with reasons, a refresh and a way back"],
    ["G6.6", "A monthly recap card, optional to share, never rewarded"],
    ["G6.7", "Brand home starts from jobs to do, with fee and total visible"],
    ["G6.8", "Modules unlock step by step in the real app", "D10"],

    ["G7.1", "STOP: one neutral confirmation that says what happens to open money and how to collect it"],
    ["G7.2", "Offers pause themselves after ignored offers"],
    ["G7.3", "A single check-in after three declined offers"],
    ["G7.4", "Caps: at most 3 offers a week, and no brand can buy priority"],

    ["G8.1", "One plain headline: free for creators, 5% only on approved work"],
    ["G8.2", "Per-deal pricing and a low-commitment \"See the full cost\" button"],
    ["G8.3", "Retainers are opt-in only, with discount conditions beside the discount"],
    ["G8.4", "Rate card: three real packages, the recommended one in the middle"],

    ["G9.1", "One main action, the tagline strongest, and a squint test"],
    ["G9.2", "\"Are you a creator or a brand?\" first"],
    ["G9.3", "How it works and a labeled example deal card before the email"],
    ["G9.4", "Copy that names creators' frustrations in plain words"],
    ["G9.5", "No countdowns, wheels or \"spots left\" unless the cap is real", "D11"],
    ["G9.6", "One optional research question about their last deal"],
    ["G9.7", "The pinned post: \"Reply 'in' and EVRA's bot will DM you\""],

    ["G10.1", "No referral ask before the first payout"],
    ["G10.2", "One line on the receipt plus editable text the creator sends themselves"],
    ["G10.3", "A proof card from the creator's own real deal, with consent"],
    ["G10.4", "Full terms shown once, and a Founding number badge on the kit"],
    ["G10.5", "A real cap with its reason, or no urgency at all", "D11"],
    ["G10.6", "The reward depends on brand deals, never on posting (X's rules)"],

    ["G11.1", "Open the product row on a familiar X DM scene"],
    ["G11.2", "End with EVRA and the one ask in high contrast"],
    ["G11.3", "Quotes only from real Founding Creators"],

    ["G12.1", "Five creator calls with a neutral script, on their own phones"],
    ["G12.2", "Judge by what people do, not surveys; no NPS"],
    ["G12.3", "Track the funnel events before changing any copy"],
  ];

  window.IDEAS = LIST.map(([id, title, decision]) => {
    const task = id.split(".")[0];
    return { id, task, title, decision: decision ?? null, page: TASKS[task].page, principles: TASKS[task].principles, cases: TASKS[task].cases };
  });
})();
