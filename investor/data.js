// The story the demo tells: who is in it, the numbers, and the steps of the seed run.
// Every step is one real tap. Manual mode and the seed run use the same steps, so they can't drift apart.
// Numbers follow the master prototype's demo data (prototypes/master/core/data.js), and the voice follows its
// v5 direction: one Evra (never "your agent"), people stay in the app they're using, one-job links, tap don't type.

export const ROLES = {
  creator: { name: 'Sara Khan', first: 'Sara', handle: 'sara_creates', label: 'Creator', blurb: 'Beauty creator in Mumbai, 32.4K followers', avatar: 'assets/sara.jpg' },
  brand: { name: 'Glow Co.', first: 'Layla', handle: 'glowco', label: 'Brand', blurb: 'Skincare brand in Dubai, launching an SPF', initials: 'GC' },
  viewer: { name: 'Riya Shah', first: 'Riya', handle: 'riya_reads', label: 'Viewer', blurb: 'Fan who backs posts and lends to creators', avatar: 'assets/riya.jpg' },
  // EVRA's owners and developers. A dashboard only: the team never chats with Evra, so this role has no X app.
  team: { name: 'EVRA team', first: 'Team', handle: 'evraworld', label: 'EVRA team', blurb: 'Owners and developers only: totals, conversations, disputes', initials: 'EV' },
};

export const MARKETS = {
  deals: 'Deals', credit: 'Credit', reputation: 'Reputation', posts: 'Post markets', campaigns: 'Campaigns', lending: 'Lenders', ops: 'Running EVRA',
};

export const QUESTION = 'Will this Reel pass 20,000 views in 7 days?';

export function initialState() {
  return {
    chats: { creator: [], brand: [], viewer: [] },
    typing: { creator: false, brand: false, viewer: false },
    // One conversation per person, wherever it happens: Evra answers in the app they last used (X or EVRA).
    lastCh: { creator: 'x', brand: 'x', viewer: 'x' },
    deal: 'none', // asked → agreed → locked → posted → approved → paid
    setup: false, // Sara picked niches, work and rate on the tap page
    ig: null, // { followers, claim } once Instagram is connected and checked
    brief: null, // { plan } once Glow Co. picked on the brief page
    early: false,
    posted: false,
    getpaidSigned: false,
    market: { status: 'none', backers: 0, yesPct: 0, reading: null },
    riya: { backed: null, won: 0, lent: 0 },
    record: [
      { brand: 'Nimbus', title: 'Budget skincare Stories', inr: 12000, onTime: true, firstTry: true, when: 'Mon 14 Sep' },
      { brand: 'Spice Route Foods', title: 'Masala chai Reel', inr: 25000, onTime: true, firstTry: true, when: 'Fri 2 Oct' },
      { brand: 'Brew Bros Coffee', title: 'Cold brew Story set', inr: 15000, onTime: false, firstTry: true, when: 'Tue 20 Oct' },
    ],
    // Always remember: what Evra must follow in every chat, each with where it came from. Evra asks before adding.
    memory: { creator: [], brand: [], viewer: [{ text: 'Backs beauty and food posts', src: 'her picks' }] },
    campaign: 'none', // funded
    bounty: 'none', // sent
    pool: { tvl: 23809.52, lentPct: 32, apr: 11.8, reserve: 714.29 },
    creatorShare: 0,
    ledger: [],
    toast: null,
    done: false,
  };
}

const L = (what, amount, stellar) => ({ what, amount, stellar });
const remember = (S, role, text, src) => { if (!S.memory[role].some((m) => m.text === text)) S.memory[role].push({ text, src }); };

export const STEPS = [
  {
    id: 'hello', title: 'Sara messages Evra on X', market: 'deals', role: 'creator', where: { app: 'x', screen: 'chat' },
    action: 'sara-yes', chip: 'YES',
    caption: 'A creator starts with one DM, and sets up right there in X. Evra asks for consent before it stores anything or messages her again.',
    async intro(a) {
      await a.say('creator', 'me', 'Hi! What should I charge for a Reel?');
      await a.say('creator', 'evra', 'Hi Sara! I’m Evra, EVRA’s AI (a bot run by EVRA). Reply YES and I’ll set up your EVRA account linked to this X account, keep this chat so I can run your deals, and message you when a brand or a bounty fits you, or your money moves (at most 3 offers a week). Reply STOP anytime.');
    },
    async outro(a) {
      await a.say('creator', 'me', 'YES');
      await a.say('creator', 'evra', { text: 'You’re in. Tap the card to pick your niches, what you make and your rate: three taps, about 30 seconds. Typing works too.', link: { title: 'Set up in 30 seconds', sub: 'pick.evra.world · 3 taps', act: 'open-setup', job: 'Pick' } });
    },
  },
  {
    id: 'setup', title: 'Sara sets up on a tap page', market: 'deals', role: 'creator', where: { app: 'x', screen: 'chat' },
    taps: ['open-setup'], action: 'save-setup',
    caption: 'Choices are taps, not typing: one page, three questions, a slider for her rate. Evra repeats her picks back in the chat, so the chat stays the record.',
    async outro(a) {
      a.S.setup = true;
      remember(a.S, 'creator', 'Posts about beauty and skincare', 'setup page');
      remember(a.S, 'creator', 'Rate ₹42,000 for 1 Reel + 3 Stories; counter anything below', 'setup page');
      a.view({ sheet: null });
      await a.say('creator', 'evra', 'Got it from your picks: beauty and skincare, Reels and Stories, ₹42,000 for 1 Reel + 3 Stories. Creators like you get ₹35,000–₹48,000, so you’re right in the range.');
      await a.say('creator', 'evra', 'One thing I keep seeing: creators who asked for more than 40% upfront closed fewer deals this month. Part upfront is fine; all of it scares brands off.');
    },
  },
  {
    id: 'ig', title: 'Sara mentions her Instagram', market: 'reputation', role: 'creator', where: { app: 'x', screen: 'chat' },
    action: 'ig-claim', chip: 'I also have an Instagram with 50k followers',
    caption: 'Evra never trusts a typed follower count. It sends a connect card, so brands only ever see numbers it has checked.',
    async outro(a) {
      await a.say('creator', 'me', 'I also have an Instagram with 50k followers');
      await a.say('creator', 'evra', { text: 'Nice. Connect it so brands see the real number: one tap, about a minute. EVRA only reads your follower count and post stats. It never posts or reads your messages.', link: { title: 'Prove your Instagram numbers', sub: 'connections.evra.world · 1 min', act: 'open-ig', job: 'Connect' } });
    },
  },
  {
    id: 'proof', title: 'Instagram proves her numbers', market: 'reputation', role: 'creator', where: { app: 'x', screen: 'chat' },
    taps: ['open-ig'], action: 'ig-connect',
    caption: 'Instagram’s own sign-in is the proof, after a clear yes to link it to her X account. The checked count replaces the claimed one, kindly.',
    async outro(a) {
      a.S.ig = { followers: 32400, claim: 50000 };
      remember(a.S, 'creator', 'Instagram @sara.glow: 32,400 followers (checked)', 'Instagram');
      a.view({ sheet: null });
      a.toast('Instagram connected: 32,400 followers, checked');
      await a.say('creator', 'evra', 'Connected: @sara.glow, 32,400 followers, checked just now. You said 50,000; Instagram shows 32,400, so brands see 32,400 with a ✓.');
    },
  },
  {
    id: 'brief', title: 'Glow Co. briefs on a tap page', market: 'deals', role: 'brand', where: { app: 'x', screen: 'chat' },
    taps: ['open-brief'], action: 'save-brief',
    caption: 'The brand types only what it’s promoting. What to post, who, budget and how to pay are taps, with three honest plan cards: all on approval, half upfront, or part at a views goal.',
    async intro(a) {
      await a.say('brand', 'me', 'We’re launching an SPF in Dubai. Looking for beauty creators in India.');
      await a.say('brand', 'evra', { text: 'Got it. Tap the card to pick what to post, who, your budget and how you want to pay: about 4 taps.', link: { title: 'Finish your brief', sub: 'pick.evra.world · 4 taps', act: 'open-brief', job: 'Pick' } });
    },
    async outro(a) {
      a.S.brief = { plan: 'approval' };
      remember(a.S, 'brand', 'SPF launch: 1 Reel + 3 Stories, about AED 1,500 per creator, paid on approval', 'brief page');
      a.view({ sheet: null });
      await a.say('brand', 'evra', 'Here’s your brief: 1 Reel + 3 Stories from beauty creators in India, about AED 1,500 each, all paid when you approve. One quote: AED 1,500 + EVRA’s 5% (AED 75) = AED 1,575, charged only on work you approve.');
    },
  },
  {
    id: 'match', title: 'Evra shows Glow Co. the best match', market: 'deals', role: 'brand', where: { app: 'x', screen: 'chat' },
    action: 'glow-ask', chip: 'YES',
    caption: 'Evra leads with the match and why it fits, showing only checked numbers, and asks before it shares anything. Brands never see a claimed count.',
    async intro(a) {
      await a.say('brand', 'evra', 'Best match: Sara Khan (@sara_creates), beauty creator in Mumbai. Instagram ✓ 32,400 followers, checked. 3 paid deals on EVRA, all approved first try. Her rate is ₹42,000 (about AED 1,836). Want me to send her your offer? A quick yes or no is perfect.');
    },
    async outro(a) {
      a.S.deal = 'asked';
      await a.say('brand', 'me', 'YES');
      await a.say('brand', 'evra', 'Sent. Nothing is agreed until she says yes; I’ll tell you here the moment she answers.');
    },
  },
  {
    id: 'offer', title: 'Evra brings Sara the offer', market: 'deals', role: 'creator', where: { app: 'x', screen: 'chat' },
    action: 'sara-accept', chip: 'YES',
    caption: 'Evra counters at the creator’s own rate, says why the brand picked her, and waits for her yes. It never agrees for anyone.',
    async intro(a) {
      await a.say('creator', 'evra', 'Glow Co. (skincare, Dubai) wants 1 Reel + 3 Stories, posted by Sat 7 Nov, 11:59 PM IST. They offered AED 1,500, so I countered at your rate, ₹42,000. Why you: your Reels get 4.8% engagement, above what they asked for. Reply YES to accept.');
    },
    async outro(a) {
      a.S.deal = 'agreed';
      await a.say('creator', 'me', 'YES');
      await a.say('creator', 'evra', 'Deal agreed: ₹42,000 from Glow Co. for 1 Reel + 3 Stories. The brand pays first, and you’re paid when they approve. Don’t post yet: I’ll tell you when the payment is locked.');
    },
  },
  {
    id: 'lock', title: 'Glow Co. locks the payment', market: 'deals', role: 'brand', where: { app: 'x', screen: 'chat' },
    taps: ['open-lock'], action: 'lock',
    caption: 'The brand pays before any work starts, from a link that does one job and opens signed in with X. The money is held until the brand approves.',
    async intro(a) {
      await a.say('brand', 'evra', { text: 'Sara said yes. Lock the payment to start: AED 1,928, EVRA’s 5% included. It’s held until you approve her post.', link: { title: 'Lock AED 1,928 for Sara’s post', sub: 'payments.evra.world · 1 min', act: 'open-lock', job: 'Pay' } });
    },
    async outro(a) {
      a.S.deal = 'locked';
      a.ledger(L('Lock the brand’s payment', 'AED 1,928', 'escrow.create_and_fund'));
      a.view({ sheet: null });
      a.toast('Locked. Held until you approve the post.');
      await a.say('brand', 'evra', 'Locked. I’ve told Sara to post.');
      await a.say('creator', 'evra', 'Your ₹42,000 is locked for you. Post 1 Reel + 3 Stories by Sat 7 Nov, 11:59 PM IST, then send me the post link here.', true);
      await a.say('creator', 'evra', 'Want it sooner? I can pay you ₹33,600 today, before you post. It’s free: when Glow Co. approves, that part comes out of your payment automatically.', true);
    },
  },
  {
    id: 'early', title: 'Sara gets paid early', market: 'credit', role: 'creator', where: { app: 'evra', screen: 'money' },
    preview: { app: 'x', screen: 'chat' }, action: 'get-early',
    caption: 'Once the brand’s money is locked, a lender pool pays the creator up to 80% today, free. The locked payment repays the pool first.',
    async outro(a) {
      a.S.early = true;
      a.ledger(L('Pay early from the pool, with a lien on approval', '₹33,600', 'pool.advance → escrow.assign_part'));
      a.toast('₹33,600 is on its way to HDFC ••4321');
    },
  },
  {
    id: 'market', title: 'Glow Co. opens a post market', market: 'posts', role: 'brand', where: { app: 'evra', screen: 'campaigns' },
    action: 'open-market',
    caption: 'The brand funds a prize pool on the post. Anyone can back yes or no for free, so fans get a stake in the outcome without paying in.',
    async outro(a) {
      a.S.market = { status: 'open', backers: 0, yesPct: 0, reading: null };
      a.ledger(L('Brand funds the post-market prize pool', 'AED 1,000', 'market.fund'));
      a.toast('Post market open. Fans can back it from X.');
    },
  },
  {
    id: 'post', title: 'Sara posts and sends the link', market: 'deals', role: 'creator', where: { app: 'x', screen: 'chat' },
    preview: { app: 'x', screen: 'home' }, action: 'send-link', chip: 'x.com/sara_creates/status/1886',
    caption: 'The night before the deadline, Evra sends the brief’s checklist with the time zone. She posts as usual and drops the link in the chat; Evra keeps only the link, the post id and the time.',
    async intro(a) {
      a.S.posted = true;
      await a.say('creator', 'evra', 'Heads-up: your Glow Co. post is due tomorrow, Sat 7 Nov, 11:59 PM IST. Say “sweat-proof”, tag Glow Co., and turn on the paid-partnership label. Send me the link once it’s up.', true);
    },
    async outro(a) {
      a.S.deal = 'posted';
      await a.say('creator', 'me', 'x.com/sara_creates/status/1886');
      await a.say('creator', 'evra', 'Got it. Glow Co. will review it. Your post market is open too: fans can back your Reel to pass 20,000 views.');
    },
  },
  {
    id: 'back', title: 'Riya backs the post from X', market: 'posts', role: 'viewer', where: { app: 'x', screen: 'home' },
    action: 'back-yes',
    caption: 'Fans back the post right where they see it, inside the X post. Free to enter, with brand-funded prizes.',
    async intro(a) { a.S.market.backers = 1203; a.S.market.yesPct = 64; },
    async outro(a) {
      a.S.riya.backed = 'yes'; a.S.market.backers = 1204; a.S.market.yesPct = 64;
      a.ledger(L('Record a free backing', 'free', 'market.back'));
      a.toast('You backed yes. Free to enter.');
    },
  },
  {
    id: 'approve', title: 'Glow Co. approves the post', market: 'deals', role: 'brand', where: { app: 'x', screen: 'chat' },
    action: 'approve', chip: 'APPROVE',
    caption: 'EVRA checks the post is live with the paid-partnership label. One reply approves it, and the locked payment is released in seconds: the pool is repaid, then the creator gets the rest.',
    async intro(a) {
      await a.say('brand', 'evra', 'Sara posted: x.com/sara_creates/status/1886. EVRA checked it: live ✓, paid-partnership label ✓. Reply APPROVE, or CHANGES and what to fix. No reply in 5 days approves it automatically.');
    },
    async outro(a) {
      a.S.deal = 'approved';
      a.ledger(L('Release on approval; the pool is repaid first', 'AED 1,836', 'escrow.release → pool.repay'));
      await a.say('brand', 'me', 'APPROVE');
      await a.say('brand', 'evra', 'Approved. The payment is released: the early ₹33,600 is repaid and Sara gets the rest. Receipt sent.');
      await a.say('creator', 'evra', { text: 'Glow Co. approved your post! Get your ₹8,400 here. The link opens only with your X login (@sara_creates).', link: { title: 'Get your ₹8,400', sub: 'payments.evra.world · 1 min', act: 'open-getpaid', job: 'Get paid' } }, true);
    },
  },
  {
    id: 'collect', title: 'Sara collects the rest', market: 'deals', role: 'creator', where: { app: 'x', screen: 'chat' },
    taps: ['open-getpaid', 'signin-x'], action: 'receive',
    caption: 'The creator taps one link, signs in with X and gets paid. She never sees a wallet, a fee or a crypto word.',
    async outro(a) {
      a.S.deal = 'paid';
      a.ledger(L('Creator collects', '₹8,400', 'paylink.claim'));
      a.view({ sheet: null });
      a.toast('Paid: ₹8,400 is on its way to HDFC ••4321');
      await a.say('creator', 'evra', 'Paid: ₹8,400 is on its way to HDFC ••4321. Receipt EVR-2026-0001-2 · Glow Co. SPF launch · EVRA fee ₹0');
    },
  },
  {
    id: 'record', title: 'Her record grows', market: 'reputation', role: 'creator', where: { app: 'evra', screen: 'record' },
    hold: 3200,
    caption: 'Every finished deal writes an entry the creator owns and nobody can edit. Evra also notices changes on connected accounts and asks about them instead of guessing.',
    async intro(a) {
      if (!a.S.record.some((r) => r.brand === 'Glow Co.')) {
        a.S.record.push({ brand: 'Glow Co.', title: 'SPF launch Reel + 3 Stories', inr: 42000, onTime: true, firstTry: true, when: 'Fri 6 Nov', fresh: true });
        a.ledger(L('Write the deal record', '1 entry', 'record.append'));
        await a.say('creator', 'evra', 'Saw your Instagram jump to 41,200 followers this week, up 27%. New series? Tell me and I’ll keep it in mind for brands.', true);
      }
    },
  },
  {
    id: 'settle', title: 'The post market settles', market: 'posts', role: 'viewer', where: { app: 'evra', screen: 'market' },
    preview: { app: 'evra', screen: 'markets' }, action: 'collect-prize',
    caption: 'After 7 days EVRA’s oracle signs the post’s real view count and the contract pays the winners. The creator earns a share of every pool on her posts.',
    async intro(a) {
      a.S.market = { ...a.S.market, status: 'settled', reading: 24310 };
      a.S.creatorShare = 100;
      a.ledger(L('Oracle signs the reading; the market settles', '24,310 views', 'market.settle (ed25519_verify)'));
    },
    async outro(a) {
      a.S.riya.won = 2.1;
      a.ledger(L('Pay a winner', 'AED 2.10', 'claimable balance'));
      a.toast('AED 2.10 added to your EVRA balance');
    },
  },
  {
    id: 'challenge', title: 'Glow Co. runs a challenge', market: 'campaigns', role: 'brand', where: { app: 'evra', screen: 'campaigns' },
    action: 'fund-challenge',
    caption: 'One brand pool pays every approved creator. Evra sends the bounty only to creators who said yes to bounties, on the app they last used, and asks if they want more like it.',
    async outro(a) {
      a.S.campaign = 'funded'; a.S.bounty = 'sent';
      a.ledger(L('Brand funds a challenge pool', 'AED 4,200', 'campaign.fund'));
      a.toast('Challenge live: AED 350 per approved Reel, 12 spots');
      await a.say('creator', 'evra', 'Bounty that fits you: Glow Co. pays AED 350 (about ₹8,000) for every Reel they approve, until Sun 15 Nov. Reply I’M IN, or More like this, Fewer, Stop bounties.', true);
    },
  },
  {
    id: 'lend', title: 'Riya lends to the pool', market: 'lending', role: 'viewer', where: { app: 'evra', screen: 'lend' },
    action: 'lend',
    caption: 'Anyone can fund the paid-early pool and earn from real, locked brand deals, not token rewards.',
    async outro(a) {
      a.S.riya.lent = 500; a.S.pool.tvl += 500;
      remember(a.S, 'viewer', 'Lends to the paid-early pool', 'her lending');
      a.ledger(L('Lender adds money', '$500', 'pool.deposit → mint shares'));
      a.toast('$500 added to the pool');
    },
  },
  {
    id: 'team', title: 'The EVRA team sees it all', market: 'ops', role: 'team', where: { app: 'evra', screen: 'overview' },
    hold: 3600,
    caption: 'Owners and developers get a dashboard, not a chat: deals, creators, brands, conversations, money and disputes. Opening anyone’s conversation asks for a reason and is logged.',
  },
];
