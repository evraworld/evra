// The made-up cast and the one deal every screen and chat tells. Money is integer US cents, like the app.
window.EV = window.EV || {};
EV.RATES = { USD: 1, AED: 3.6725, INR: 84 };
EV.DATA = {
  today: "Thu 29 Oct 2026",
  startDay: { weekday: 4, date: 29, month: "Oct" }, // day 0 of the story clock
  creator: {
    key: "sara", name: "Sara Khan", first: "Sara", handle: "sara_creates", city: "Mumbai", country: "IN",
    niches: ["beauty", "skincare"], followers: { instagram: 32400, x: 6100 }, engagementPct: 4.8, igHandle: "sara.glow",
    rateCard: { reel: 35000, story: 5000 }, minCents: 35714, // ₹30,000
    bio: "Beauty and skincare for humid cities. Mumbai.",
  },
  brand: {
    key: "glow", name: "Glow Co.", handle: "glowco", city: "Dubai", country: "AE", category: "skincare",
    contact: "Layla", role: "brand manager", email: "layla@glowco.example",
    bio: "Clean skincare made for Gulf weather.",
  },
  bot: { name: "Evra", handle: "evra", runBy: "fahmin", bio: "Evra, EVRA's AI (automated account), run by @fahmin. Privacy: evra.world/privacy" },
  deal: {
    id: "deal-glow-sara", title: "Glow Co. SPF launch", work: "1 Reel + 3 Stories",
    deliverables: ["1 Instagram Reel, 30–45 seconds", "3 Stories with a link sticker"],
    usage: "Glow Co.'s own accounts for 3 months", disclosure: "Paid-partnership label on",
    offerCents: 41667, // ₹35,000, the budget in Glow's brief
    amountCents: 50000, // ₹42,000, Sara's rate card for this package
    feePct: 5, postBy: "Sat 7 Nov, 11:59 PM IST", postByDay: 9,
    reviewDays: 5, // the MVP's default: no reply in 5 days approves the post
    killFeePct: 25, // the MVP's default kill fee when a brand cancels before the post
    briefText: "SPF launch, 1 Reel + 3 Stories, ₹35k, post by 7 Nov, beauty creators in India",
    postUrl: "https://www.instagram.com/reel/DEMOglowspf/",
  },
  // How a brand can pay (the brief or the brief page says which): all on approval, part upfront at lock, part when the
  // post reaches a goal (likes, views or impressions), or a mix. The brief page's sliders start from these.
  pay: { upfrontPct: 50, kpiPct: 50, kpiTarget: 20000, kpiMetric: "views", kpiDays: 14, checkHours: 6 },
  briefs: {
    approval: "SPF launch, 1 Reel + 3 Stories, ₹35k, post by 7 Nov, beauty creators in India",
    upfront: "SPF launch, 1 Reel + 3 Stories, ₹35k, half upfront and half once it's posted and approved, post by 7 Nov, beauty creators in India",
    kpi: "SPF launch, 1 Reel + 3 Stories, ₹35k, half on approval and half if the Reel hits 20,000 views in 14 days, post by 7 Nov, beauty creators in India",
  },
  range: { lowCents: 29762, highCents: 53571, sample: 41 }, // ₹25,000–₹45,000 from 41 past deals
  tokens: { lock: "f7Kx2pQ", paid: "g9Qm4sT", setup: "s3Tp8aV", brief: "b5Rw2kE", notify: "n4Lc7yU", instagram: "i8Gh3mZ", match: "m2Xd9qW", offer: "o6Pv1rJ", review: "r7Na5tB", goal: "k1Ys4fC", bounty: "y9Ue2hD", receipt: "EVR-2026-0001" },
  // An open bounty: a set price for every approved video, sent to fitting creators who said yes to bounties.
  bounty: { brand: "Glow Co.", cents: 9524, work: "Reel", by: "Sun 15 Nov", spots: 12, left: 7, rules: ["15–30 seconds", "Show the SPF in daylight", "Paid-partnership label on", "India or the UAE"] },
  bank: "HDFC ••4321",
  receipts: { paid: "EVR-2026-0001", refund: "EVR-2026-0002" },
  niches: ["Beauty", "Skincare", "Fashion", "Food", "Fitness", "Tech"],
  // Sara's earlier EVRA deals: her deal record before this story (each one is an on-chain entry she owns).
  record: [
    { id: "r-seed1", brand: "Nimbus", title: "Budget skincare Stories", cents: 14286, outcome: "approved", approvedVia: "web", onTime: true, firstTry: true, when: "Mon 14 Sep" },
    { id: "r-seed2", brand: "Spice Route Foods", title: "Masala chai Reel", cents: 29762, outcome: "approved", approvedVia: "dm", onTime: true, firstTry: true, when: "Fri 2 Oct" },
    { id: "r-seed3", brand: "Brew Bros Coffee", title: "Cold brew Story set", cents: 17857, outcome: "approved", approvedVia: "auto", onTime: false, firstTry: true, when: "Tue 20 Oct" },
  ],
  // Paid early: lenders fund a pool that pays creators most of a locked deal before approval; the escrow repays it.
  // Limit = base + perDeal × clean deals (approved, on time, first try). EVRA pays the lenders' fee from its own 5%.
  pool: {
    advancePct: 80, baseLimitCents: 23809, perDealCents: 11905, lenderFeePct: 1, aprPct: 11.8, avgDays: 9, reserveNote: "a tenth of every lender fee",
    start: { tvlCents: 2380952, lentCents: 761905, earnedCents: 22024, reserveCents: 71429, lenders: 37, advances: 64, mineCents: 0 },
  },
  // Fixtures the dashboards share (screens may add their own in their files).
  creators: [
    { key: "sara", name: "Sara Khan", handle: "sara_creates", city: "Mumbai", niche: "Beauty", followers: 32400, reelCents: 35000 },
    { key: "arjun", name: "Arjun Mehta", handle: "arjun_eats", city: "Mumbai", niche: "Food", followers: 58200, reelCents: 45000 },
    { key: "meera", name: "Meera Iyer", handle: "meera_codes", city: "Bengaluru", niche: "Tech", followers: 44000, reelCents: 60000 },
    { key: "zoya", name: "Zoya Ali", handle: "zoya_wears", city: "Delhi", niche: "Fashion", followers: 87000, reelCents: 70000 },
    { key: "rohan", name: "Rohan Desai", handle: "rohan_lifts", city: "Pune", niche: "Fitness", followers: 24800, reelCents: 25000 },
  ],
  brands: [
    { key: "glow", name: "Glow Co.", city: "Dubai", category: "Skincare" },
    { key: "brew", name: "Brew Bros Coffee", city: "Dubai", category: "Café" },
    { key: "nimbus", name: "Nimbus", city: "Bengaluru", category: "Consumer app" },
    { key: "spice", name: "Spice Route Foods", city: "Mumbai", category: "Packaged food" },
    { key: "sahara", name: "Sahara Studio", city: "Abu Dhabi", category: "Fashion" },
  ],
};
