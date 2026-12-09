// Everything the phone, the story rail and the panel show, as HTML strings rendered from the state.
import { ROLES, MARKETS, QUESTION, STEPS } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const usd = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const avatar = (role, size = 40) => {
  const r = ROLES[role];
  return r.avatar
    ? `<img class="av" src="${r.avatar}" alt="" style="width:${size}px;height:${size}px">`
    : `<span class="av av--initials" style="width:${size}px;height:${size}px">${r.initials}</span>`;
};
const evraAvatar = (size = 40) => `<span class="av av--evra" style="width:${size}px;height:${size}px"><img src="assets/spark.png" alt=""></span>`;

// ---------- derived numbers ----------
export function recordStats(S) {
  const n = S.record.length, onTime = S.record.filter((r) => r.onTime).length, first = S.record.filter((r) => r.firstTry).length;
  const clean = S.record.filter((r) => r.onTime && r.firstTry).length;
  return { n, onTimePct: Math.round((onTime / n) * 100), firstPct: Math.round((first / n) * 100), earned: S.record.reduce((t, r) => t + r.inr, 0), limit: 20000 + clean * 10000 };
}
const dealAtLeast = (S, s) => ['none', 'asked', 'agreed', 'locked', 'posted', 'approved', 'paid'].indexOf(S.deal) >= ['none', 'asked', 'agreed', 'locked', 'posted', 'approved', 'paid'].indexOf(s);

// ---------- the phone ----------
export function renderPhone(S, V, ctx) {
  const dark = V.app === 'home';
  let body;
  if (V.app === 'picker') body = picker();
  else if (V.app === 'home') body = homeScreen(S, V.role, ctx);
  else if (V.app === 'x') body = xApp(S, V, ctx);
  else body = evraApp(S, V, ctx);
  return `
    <div class="status ${dark ? 'status--light' : ''}"><span>9:41</span><span class="island"></span><span class="status-icons" aria-hidden="true">●●● ▮</span></div>
    <div class="app-area">${body}</div>
    ${V.sheet ? sheet(S, V) : ''}
    ${S.toast ? `<div class="toast" role="status"><img src="assets/spark.png" alt=""><div><b>EVRA</b><span>${esc(S.toast)}</span></div></div>` : ''}
    ${V.overlay ? roleOverlay(V.overlay) : ''}
    <button class="home-bar ${dark ? 'home-bar--light' : ''}" data-go="home" aria-label="Go to the home screen"></button>`;
}

function picker() {
  return `<div class="picker">
    <img class="pk-logo" src="assets/logo-ink.png" alt="EVRA">
    <h1 class="pk-title">The market for creators</h1>
    <p class="pk-lead">Pick who you are. Each role gets its own X and EVRA app.</p>
    <div class="pk-roles">
      ${Object.entries(ROLES).map(([k, r]) => `
        <button class="pk-role" data-go="role:${k}">
          ${avatar(k, 52)}
          <span class="pk-role-text"><b>${r.label}</b><span>${esc(r.name)} · ${esc(r.blurb)}</span></span>
        </button>`).join('')}
    </div>
    <button class="pk-play" data-ctl="play">Play the whole story</button>
    <p class="pk-note">Prototype with demo data</p>
  </div>`;
}

function nextStepText(S, role) {
  if (role === 'creator') return {
    none: S.setup ? 'Set up. Evra is finding your first deal' : 'Say hi to Evra here, or on X if you prefer', asked: 'Evra is finding your next deal', agreed: 'Glow Co. is locking ₹42,000',
    locked: S.early ? '₹33,600 paid early. Post by Sat 7 Nov, 11:59 PM IST' : 'Post by Sat 7 Nov, 11:59 PM IST. ₹42,000 is locked for you',
    posted: 'Glow Co. is reviewing your post', approved: 'Collect your ₹8,400', paid: 'All paid. EVRA fee ₹0',
  }[S.deal];
  if (role === 'brand') return {
    none: S.brief ? 'Evra found your best match' : 'Tell Evra about your campaign here, or on X', asked: 'Evra is asking Sara', agreed: 'Lock AED 1,928 to start', locked: 'Sara is creating. Due Sat 7 Nov, 11:59 PM IST',
    posted: 'Review Sara’s post', approved: 'Done. Paid on approval', paid: 'Done. Paid on approval',
  }[S.deal];
  if (role === 'team') return `${teamStats(S).agreed} deals agreed · ${teamStats(S).disputes} open dispute · Evra running`;
  if (S.market.status === 'open') return S.riya.backed ? 'You backed Sara’s Reel. Settles in 7 days' : 'Sara’s Reel has an open market';
  if (S.market.status === 'settled') return S.riya.won ? `You won AED ${S.riya.won.toFixed(2)}` : 'Sara’s market settled. Collect your prize';
  return 'Open markets show up here';
}

function homeScreen(S, role, ctx) {
  const r = ROLES[role];
  const xBadge = ctx.unread.x ? `<span class="badge">${ctx.unread.x}</span>` : '';
  const lastEvra = [...(S.chats[role] || [])].reverse().find((m) => m.from === 'evra');
  return `<div class="home">
    <div class="home-who">${avatar(role, 34)}<span><b>${esc(r.name)}</b><small>${r.label}</small></span><button class="home-switch" data-go="picker">Switch role</button></div>
    <div class="widget">
      <div class="widget-head"><img src="assets/spark-light.png" alt=""><span>EVRA</span></div>
      <p class="widget-text">${esc(nextStepText(S, role))}</p>
    </div>
    <div class="home-grid">
      ${role === 'team' ? '' : `<button class="app-icon" data-go="x"><span class="icon icon--x">${xLogo()}</span><span class="app-name">X</span>${xBadge}</button>`}
      <button class="app-icon" data-go="evra"><span class="icon icon--evra"><img src="assets/spark-light.png" alt=""></span><span class="app-name">EVRA</span></button>
    </div>
    ${lastEvra ? (S.lastCh[role] === 'app'
      ? `<button class="widget widget--x" data-go="evra:evra"><span class="widget-head"><img src="assets/spark-light.png" alt=""><span>Evra in the app</span></span><span class="widget-msg">${esc(lastEvra.text)}</span></button>`
      : `<button class="widget widget--x" data-go="x:chat"><span class="widget-head"><span class="widget-x">${xLogo()}</span><span>Evra on X</span></span><span class="widget-msg">${esc(lastEvra.text)}</span></button>`) : ''}
    <div class="dock">
      ${role === 'team' ? '' : `<button class="app-icon" data-go="x" aria-label="X"><span class="icon icon--x">${xLogo()}</span></button>`}
      <button class="app-icon" data-go="evra" aria-label="EVRA"><span class="icon icon--evra"><img src="assets/spark-light.png" alt=""></span></button>
    </div>
  </div>`;
}

function roleOverlay(role) {
  const r = ROLES[role];
  return `<div class="role-overlay">${avatar(role, 88)}<p class="ro-now">Now</p><p class="ro-name">${esc(r.name)}</p><p class="ro-role">${r.label}</p></div>`;
}

// ---------- X ----------
const xLogo = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
const ICONS = {
  home: 'M12 3 2 11h3v9h6v-6h2v6h6v-9h3z',
  search: 'M10 3a7 7 0 1 0 4.2 12.6l5.1 5.1 1.4-1.4-5.1-5.1A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  bell: 'M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1z',
  mail: 'M3 5h18v14H3zm2 2v.5l7 4.5 7-4.5V7zm14 2.9-7 4.5-7-4.5V17h14z',
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${ICONS[name]}"/></svg>`;

function xApp(S, V, ctx) {
  const screen = V.screen || 'dms';
  let inner;
  if (screen === 'home') inner = xTimeline(S, V.role);
  else if (screen === 'chat') inner = xChat(S, V.role, ctx);
  else inner = xDms(S, V.role);
  const tab = (go, name, label, on) => `<button class="x-tab ${on ? 'is-on' : ''}" data-go="${go}" aria-label="${label}">${svg(name)}</button>`;
  return `<div class="x">
    ${inner}
    ${screen === 'chat' ? '' : `<nav class="x-tabs">${tab('x:home', 'home', 'Home', screen === 'home')}${tab('x:home', 'search', 'Search', false)}${tab('x:home', 'bell', 'Notifications', false)}${tab('x:dms', 'mail', 'Messages', screen === 'dms')}</nav>`}
  </div>`;
}

function xTimeline(S, role) {
  const m = S.market;
  const sara = S.posted ? `
    <article class="tweet">
      ${avatar('creator', 40)}
      <div class="tw-body">
        <p class="tw-head"><b>Sara Khan</b> <span>@sara_creates · 2h</span></p>
        <p>My Reel for Glow Co.’s SPF launch is live. Sunscreen that doesn’t leave a cast, finally.</p>
        <p class="tw-paid">Paid partnership with Glow Co.</p>
        <img class="tw-media" src="assets/reel.jpg" alt="Sara’s Reel for Glow Co.">
        ${m.status !== 'none' ? marketCard(S, role) : ''}
      </div>
    </article>` : '';
  return `
    <header class="x-head"><span class="x-head-av">${avatar(role, 30)}</span><span class="x-logo">${xLogo()}</span><span></span></header>
    <div class="x-feedtabs"><span class="is-on">For you</span><span>Following</span></div>
    <div class="x-scroll">
      ${sara}
      <article class="tweet">
        ${evraAvatar(40)}
        <div class="tw-body"><p class="tw-head"><b>EVRA</b> <span>@evraworld · 5h</span></p>
        <p>Creators: DM us “rate” and Evra will tell you what brands pay for work like yours. Then it finds the deals.</p></div>
      </article>
      <article class="tweet">
        ${avatar('brand', 40)}
        <div class="tw-body"><p class="tw-head"><b>Glow Co.</b> <span>@glowco · 1d</span></p>
        <p>Something bright is coming to Dubai. SPF launch, this Friday.</p></div>
      </article>
    </div>`;
}

function marketCard(S, role) {
  const m = S.market;
  const actions = m.status === 'settled'
    ? `<p class="mk-result">Settled: yes, ${m.reading.toLocaleString('en-US')} views</p>`
    : role === 'viewer' && !S.riya.backed
      ? `<div class="mk-actions"><button class="mk-yes" data-act="back-yes">Back yes</button><button class="mk-no" data-act="back-no">Back no</button></div>`
      : `<p class="mk-result">${S.riya.backed && role === 'viewer' ? 'You backed yes' : m.backers ? `${m.yesPct}% back yes` : 'Just opened. Fans back it free'}</p>`;
  return `<div class="mk-card">
    <p class="mk-brand"><img src="assets/spark.png" alt=""> EVRA post market</p>
    <p class="mk-q">${QUESTION}</p>
    ${actions}
    <p class="mk-meta">Prize AED 1,000 from Glow Co. · free to enter${m.backers ? ` · ${m.backers.toLocaleString('en-US')} backers` : ''}</p>
  </div>`;
}

function xDms(S, role) {
  const last = S.chats[role].at(-1);
  const others = {
    creator: [['Priya · Spice Route', 'One Reel and two Stories. Can I send…', '28 Oct'], ['Brand Collab', 'To confirm your slot, pay a ₹2,000 re…', '27 Oct']],
    brand: [['Meera Iyer', 'Loved the launch teaser! Rates attached…', '2 Nov']],
    viewer: [['Sara Khan', 'Thank you for backing my Reel!', '6 Nov']],
  }[role];
  return `
    <header class="x-head"><span class="x-head-av">${avatar(role, 30)}</span><b class="x-title">Messages</b><span></span></header>
    <div class="x-scroll">
      <button class="dm-row" data-go="x:chat">
        ${evraAvatar(48)}
        <span class="dm-text"><span class="dm-top"><b>Evra</b><span class="auto">Automated</span><span class="dm-handle">@evraworld</span></span>
        <span class="dm-prev">${last ? esc(last.text || last.link?.title || '') : 'Message Evra to get started'}</span></span>
      </button>
      ${others.map(([n, t, d]) => `<div class="dm-row dm-row--muted"><span class="av av--initials" style="width:48px;height:48px">${n[0]}</span><span class="dm-text"><span class="dm-top"><b>${esc(n)}</b><span class="dm-handle">${d}</span></span><span class="dm-prev">${esc(t)}</span></span></div>`).join('')}
    </div>`;
}

function xChat(S, role, ctx) {
  const msgs = S.chats[role].filter((m) => m.ch !== 'app').map((m) => {
    const cls = `msg msg--${m.from} ${m.fresh ? 'is-fresh' : ''}`;
    const link = m.link ? `<button class="msg-link" data-act="${m.link.act}"><span class="ml-art"><img src="assets/spark-light.png" alt=""><em>${esc(m.link.job || 'Open')}</em></span><span><b>${esc(m.link.title)}</b><small>${esc(m.link.sub)}</small></span></button>` : '';
    return `<div class="${cls}"><p>${esc(m.text)}</p>${link}</div>`;
  }).join('');
  const typing = S.typing[role] ? `<div class="msg msg--${S.typing[role]} msg--typing"><span></span><span></span><span></span></div>` : '';
  const st = ctx.step;
  const chip = st && ctx.introDone && !S.typing[role] && st.role === role && st.chip && st.where.screen === 'chat' ? `<button class="chip" data-act="${st.action}">${esc(st.chip)}</button>` : '';
  const empty = !msgs && !typing ? `<p class="chat-empty">${role === 'viewer' ? 'Evra tells you when posts you backed settle, and what your lending earned.' : 'Say hi to start.'}</p>` : '';
  return `
    <header class="x-head x-head--chat">
      <button class="x-back" data-go="x:dms" aria-label="Back">${svg('back')}</button>
      ${evraAvatar(32)}
      <span class="chat-who"><b>Evra</b> <span class="auto">Automated</span><small>@evraworld · run by EVRA</small></span>
    </header>
    <div class="x-scroll chat" data-scroll="bottom">${empty}${msgs}${typing}</div>
    ${S.chats[role].some((m) => m.ch === 'app') ? `<button class="chat-elsewhere" data-go="evra:evra">Part of this chat happened in the EVRA app</button>` : ''}
    <div class="chat-foot">${chip ? `<div class="chips">${chip}</div>` : ''}<div class="chat-input">Start a new message</div></div>`;
}

// ---------- EVRA app ----------
const TABS = {
  creator: [['home', 'Home'], ['money', 'Money'], ['record', 'Record'], ['markets', 'Markets'], ['evra', 'Evra']],
  brand: [['home', 'Home'], ['creators', 'Creators'], ['campaigns', 'Campaigns'], ['money', 'Money'], ['evra', 'Evra']],
  viewer: [['markets', 'Markets'], ['lend', 'Lend'], ['you', 'You'], ['evra', 'Evra']],
  team: [['overview', 'Overview'], ['conversations', 'Chats'], ['disputes', 'Disputes']],
};

function evraApp(S, V, ctx) {
  const role = V.role, screen = V.screen || TABS[role][0][0];
  const screens = {
    creator: { home: cHome, money: cMoney, record: cRecord, markets: cMarkets, evra: (S2, c) => evraTab(S2, 'creator', c) },
    brand: { home: bHome, creators: bCreators, campaigns: bCampaigns, money: bMoney, evra: (S2, c) => evraTab(S2, 'brand', c) },
    viewer: { markets: vMarkets, market: vMarket, lend: vLend, you: vYou, evra: (S2, c) => evraTab(S2, 'viewer', c) },
    team: { overview: tOverview, conversations: tConversations, disputes: tDisputes },
  }[role];
  const tabOn = screen === 'market' ? 'markets' : screen;
  const r = ROLES[role];
  return `<div class="evra">
    <header class="e-head"><img src="assets/spark.png" alt=""><b>EVRA</b><span>${esc(r.first)} · ${r.label.toLowerCase()}</span>${avatar(role, 30)}</header>
    <div class="e-scroll">${(screens[screen] || screens[TABS[role][0][0]])(S, ctx)}</div>
    <nav class="e-tabs">${TABS[role].map(([k, label]) => `<button class="${k === tabOn ? 'is-on' : ''}" data-go="evra:${k}">${label}</button>`).join('')}</nav>
  </div>`;
}

const next = (label, text, btn = '') => `<section class="e-next"><p class="e-next-label">${label}</p><p class="e-next-text">${esc(text)}</p>${btn}</section>`;
const tile = (big, small) => `<div class="tile"><b>${big}</b><span>${esc(small)}</span></div>`;
const pill = (t, tone = '') => `<span class="pill ${tone ? 'pill--' + tone : ''}">${esc(t)}</span>`;

function dealCard(S, who) {
  if (!dealAtLeast(S, 'agreed')) return '';
  const status = { agreed: 'Agreed', locked: 'Locked', posted: 'In review', approved: 'Approved', paid: 'Paid' }[S.deal];
  const amount = who === 'creator' ? '₹42,000' : 'AED 1,928';
  return `<section class="card">
    <div class="spread"><b>${who === 'creator' ? 'Glow Co.' : 'Sara’s deal'} · ${amount}</b>${pill(status, S.deal === 'paid' || S.deal === 'approved' ? 'ok' : '')}</div>
    <p class="muted">1 Reel + 3 Stories · post by Sat 7 Nov, 11:59 PM IST</p>
    <div class="bar"><span style="width:${{ agreed: 15, locked: 40, posted: 70, approved: 90, paid: 100 }[S.deal]}%"></span></div>
  </section>`;
}

function cHome(S) {
  return `<h1 class="e-h1">Hello, Sara</h1>
    ${next('Next step', nextStepText(S, 'creator'), S.deal === 'none' && !S.setup ? `<button class="btn btn--light" data-go="evra:evra">Talk to Evra</button>` : '')}
    ${dealCard(S, 'creator')}
    ${S.market.status !== 'none' ? `<section class="card"><div class="spread"><b>Post market on your Reel</b>${pill(S.market.status === 'settled' ? 'Settled' : 'Open')}</div><p class="muted">${QUESTION}</p><p class="muted">You earn 10% of every prize pool on your posts.</p></section>` : ''}`;
}

function cMoney(S) {
  const offer = dealAtLeast(S, 'locked') && !dealAtLeast(S, 'approved') && !S.early
    ? `<section class="card card--hi"><b>Get paid now</b><p class="big-line"><b>₹33,600</b> today, before you post. Free for you.</p>
       <p class="muted">When Glow Co. approves, it comes out of your ₹42,000 automatically, and the other ₹8,400 comes to you.</p>
       <button class="btn" data-act="get-early">Get ₹33,600 now</button></section>`
    : S.early ? `<section class="card"><div class="spread"><b>₹33,600 paid early</b>${pill(dealAtLeast(S, 'approved') ? 'Repaid' : 'Out', dealAtLeast(S, 'approved') ? 'ok' : '')}</div><p class="muted">Repaid automatically when Glow Co. approves. No fee.</p></section>` : '';
  const locked = dealAtLeast(S, 'locked') && !dealAtLeast(S, 'paid') ? 42000 - (S.early ? 33600 : 0) : 0;
  const paid = (S.early ? 33600 : 0) + (S.deal === 'paid' ? 8400 : 0);
  const st = recordStats(S);
  return `<h1 class="e-h1">Money</h1>${offer}
    <div class="tiles">${tile(inr(locked), 'Locked for you')}${tile(inr(paid), 'Paid to you')}${tile('₹0', 'EVRA fees')}</div>
    <p class="muted small">Your paid-early limit: ${inr(st.limit)}. Each deal you deliver on time, first try, adds ₹10,000.</p>`;
}

function cRecord(S) {
  const st = recordStats(S);
  return `<h1 class="e-h1">Your deal record</h1>
    <p class="muted">Every deal you finish through EVRA adds one entry here. Nobody can edit it, not even EVRA, and you can show it to any brand.</p>
    <div class="tiles tiles--2">${tile(st.n, 'deals')}${tile(st.onTimePct + '%', 'on time')}${tile(st.firstPct + '%', 'approved first try')}${tile(inr(st.earned), 'earned')}</div>
    <section class="card"><div class="spread"><b>What it unlocks</b></div><p>Paid-early limit: <b>${inr(st.limit)}</b></p><p class="muted">Brands see your on-time and first-try numbers, checked. It stays yours if you ever leave EVRA.</p></section>
    <section class="card"><b>Every deal</b>
      ${[...S.record].reverse().map((r) => `<div class="rec ${r.fresh ? 'is-fresh' : ''}"><div class="spread"><b>${esc(r.brand)}</b><b>${inr(r.inr)}</b></div><p class="muted">${esc(r.title)} · ${r.when}</p><div class="pills">${pill(r.onTime ? 'On time' : 'Late', r.onTime ? 'ok' : 'warn')}${r.firstTry ? pill('First try', 'ok') : ''}</div></div>`).join('')}
    </section>`;
}

function cMarkets(S) {
  const m = S.market;
  if (m.status === 'none') return `<h1 class="e-h1">Markets</h1><p class="muted">When a brand opens a market on one of your posts, it shows here, and you earn a share of the prize pool.</p>`;
  return `<h1 class="e-h1">Markets</h1><section class="card"><div class="spread"><b>Glow Co. SPF Reel</b>${pill(m.status === 'settled' ? 'Settled' : 'Open', m.status === 'settled' ? 'ok' : '')}</div>
    <p>${QUESTION}</p><p class="muted">${m.backers.toLocaleString('en-US')} backers · prize AED 1,000 from Glow Co.</p>
    <p>${m.status === 'settled' ? `Yes won with ${m.reading.toLocaleString('en-US')} views. <b>You earned AED ${S.creatorShare}.</b>` : 'You’ll earn 10% of the prize pool when it settles.'}</p></section>`;
}

function bHome(S) {
  const btn = S.deal === 'agreed' ? `<button class="btn btn--light" data-act="open-lock">Lock AED 1,928</button>` : S.deal === 'none' && !S.brief ? `<button class="btn btn--light" data-go="evra:evra">Talk to Evra</button>` : '';
  return `<h1 class="e-h1">Hello, <span class="vio">Layla</span></h1><p class="muted">One next step at a time. Every deal amount includes EVRA’s 5%.</p>
    ${next('Next step', nextStepText(S, 'brand'), btn)}${dealCard(S, 'brand')}`;
}

function bCreators(S) {
  const st = recordStats(S);
  const row = (name, meta, extra = '') => `<section class="card cr">${name === 'Sara Khan' ? avatar('creator', 52) : `<span class="av av--initials" style="width:52px;height:52px">${name[0]}</span>`}<div><b>${name}</b><p class="muted">${meta}</p>${extra}</div></section>`;
  return `<h1 class="e-h1">Creators</h1><p class="muted">Matched on what creators told Evra: niche, city, rate and the brands they’ll work with.</p>
    ${row('Sara Khan', 'Beauty · Mumbai', `<div class="pills">${S.ig ? pill('Instagram ✓ 32.4K, checked', 'ok') : pill('Instagram not connected')}${pill('X 6.1K')}</div><p class="small">Rate ₹42,000 for 1 Reel + 3 Stories · ${st.n} deals · ${st.onTimePct}% on time · ${st.firstPct}% first try</p><p class="small muted">Why Evra suggests her: her Reels get 4.8% engagement, above what you asked for.</p>`)}
    ${row('Zoya Ali', 'Fashion · Delhi', `<div class="pills">${pill('Instagram ✓ 87K, checked', 'ok')}</div>`)}
    ${row('Arjun Mehta', 'Food · Mumbai', `<div class="pills">${pill('Instagram not connected')}${pill('X 58.2K')}</div>`)}
    <p class="muted small">You only ever see numbers Evra has checked.</p>`;
}

function bCampaigns(S) {
  const m = S.market;
  const market = m.status === 'none'
    ? `<p class="muted">Fans back yes or no for free. You fund the prize; it settles on the post’s views after 7 days.</p><button class="btn" data-act="open-market">Open market · AED 1,000</button>`
    : `<p class="muted">${m.status === 'settled' ? `Settled: yes, ${m.reading.toLocaleString('en-US')} views` : `Open · ${m.backers ? m.backers.toLocaleString('en-US') + ' backers' : 'waiting for backers'}`}</p>`;
  const challenge = S.campaign === 'none'
    ? `<p class="muted">Set a price per approved video. Each approval is paid from one pool in seconds; what’s left comes back to you.</p><button class="${m.status === 'none' ? 'btn btn--ghost' : 'btn'}" data-act="fund-challenge">Fund AED 4,200</button>`
    : `<p class="muted">Funded. 12 spots open; each approved Reel is paid AED 350 in seconds.</p>`;
  return `<h1 class="e-h1">Campaigns</h1>
    <section class="card"><div class="spread"><b>Post market on Sara’s Reel</b>${pill(m.status === 'none' ? 'Draft' : m.status === 'settled' ? 'Settled' : 'Live', m.status === 'none' ? '' : 'ok')}</div><p>${QUESTION}</p>${market}</section>
    <section class="card"><div class="spread"><b>Challenge: AED 350 per approved Reel</b>${pill(S.campaign === 'none' ? 'Draft' : 'Live', S.campaign === 'none' ? '' : 'ok')}</div><p class="muted">12 spots · SPF launch</p>${challenge}</section>`;
}

function bMoney(S) {
  const locked = dealAtLeast(S, 'locked') && !dealAtLeast(S, 'approved') ? 'AED 1,928' : 'AED 0';
  const released = dealAtLeast(S, 'approved') ? 'AED 1,928' : 'AED 0';
  return `<h1 class="e-h1">Money</h1><div class="tiles tiles--2">${tile(locked, 'locked, waiting for approval')}${tile(released, 'released on approval')}${tile(S.market.status === 'none' ? 'AED 0' : 'AED 1,000', 'post-market prizes')}${tile(S.campaign === 'none' ? 'AED 0' : 'AED 4,200', 'challenge pool')}</div>
    <p class="muted small">You pay only for approved work. Anything unspent comes back.</p>`;
}

function vMarkets(S) {
  const m = S.market;
  const sara = m.status === 'none' ? '' : `<button class="card card--btn" data-go="evra:market"><div class="spread"><b>Sara Khan · Glow Co. Reel</b>${pill(m.status === 'settled' ? 'Settled' : 'Open', m.status === 'settled' ? 'ok' : '')}</div><p>${QUESTION}</p><p class="muted">Prize AED 1,000 · ${m.backers.toLocaleString('en-US')} backers</p></button>`;
  const soon = (q) => `<section class="card card--soft"><div class="spread"><b>${q}</b>${pill('Soon')}</div></section>`;
  return `<h1 class="e-h1">Back a post</h1><p class="muted">Brand-funded prizes. Free to enter.</p>${sara || '<p class="muted">No open markets yet.</p>'}
    ${soon('Will code SARA10 drive 500 orders by 30 Nov?')}${soon('Will the Glow Co. challenge reach 100 approved videos?')}`;
}

function vMarket(S) {
  const m = S.market;
  if (m.status === 'none') return vMarkets(S);
  const action = m.status === 'settled'
    ? (S.riya.won ? `<p class="win">You collected AED ${S.riya.won.toFixed(2)}</p>` : `<p class="win">Yes won. You backed yes.</p><button class="btn" data-act="collect-prize">Collect AED 2.10</button>`)
    : S.riya.backed ? `<p class="win">You backed yes</p>` : `<div class="mk-actions"><button class="mk-yes" data-act="back-yes">Back yes</button><button class="mk-no" data-act="back-no">Back no</button></div>`;
  return `<button class="e-back" data-go="evra:markets">Markets</button>
    <h1 class="e-h1 e-h1--q">${QUESTION}</h1>
    <p class="muted">Sara Khan’s Reel for Glow Co.</p>
    <div class="tiles">${tile('AED 1K', 'prize from Glow Co.')}${tile(m.backers.toLocaleString('en-US'), 'backers')}${tile((m.yesPct || 0) + '%', 'back yes')}</div>
    ${m.status === 'settled' ? `<section class="card card--hi"><b>Settled: yes</b><p>${m.reading.toLocaleString('en-US')} views on day 7, read from Sara’s analytics and signed by EVRA.</p></section>` : `<section class="card"><p class="muted">Settles on the post’s views on Fri 13 Nov. Free to enter; the prize is split among the winners.</p></section>`}
    ${action}`;
}

function vLend(S) {
  const p = S.pool;
  return `<h1 class="e-h1">Lend</h1><p class="muted">Fund creators’ paid-early pool. It’s repaid from brand payments that are already locked.</p>
    <div class="tiles tiles--2">${tile(usd(p.tvl), 'in the pool')}${tile(p.lentPct + '%', 'lent out to creators')}${tile(p.apr + '%', 'a year, last 30 days')}${tile(usd(p.reserve), 'loss reserve')}</div>
    ${S.riya.lent ? `<p class="win">You lent $${S.riya.lent}</p>` : `<button class="btn" data-act="lend">Add $500</button>`}
    <p class="muted small">Rates are past, never promised. Money out with creators can’t leave until it’s repaid.</p>`;
}

function vYou(S) {
  const rows = [
    S.riya.backed && `Backed yes on Sara’s Reel`,
    S.riya.won && `Won AED ${S.riya.won.toFixed(2)}`,
    S.riya.lent && `Lent $${S.riya.lent} to the paid-early pool`,
  ].filter(Boolean);
  return `<h1 class="e-h1">Riya</h1><p class="muted">Your backs, prizes and lending.</p>
    <section class="card">${rows.length ? rows.map((r) => `<p>${esc(r)}</p>`).join('') : '<p class="muted">Nothing yet. Back a post or lend to get started.</p>'}</section>`;
}

// ---------- one-job link pages ----------
const SHEET = {
  setup: { url: 'pick.evra.world/s3Tp8aV', who: 'creator', page: setupPage },
  ig: { url: 'connections.evra.world/i8Gh3mZ', who: 'creator', page: igPage },
  brief: { url: 'pick.evra.world/b5Rw2kE', who: 'brand', page: briefPage },
  lock: { url: 'payments.evra.world/f7Kx2pQ', who: 'brand', page: lockPage },
  getpaid: { url: 'payments.evra.world/g9Qm4sT', who: 'creator', page: getPaidPage },
};
function sheet(S, V) {
  const sh = SHEET[V.sheet];
  return `<div class="sheet"><div class="browser"><span class="lock-ic">🔒</span><span>${sh.url}</span><button data-act="close-sheet">Done</button></div>
    <div class="lp-top"><span class="lp-brand"><img src="assets/spark.png" alt=""><b>EVRA</b></span><span class="lp-for">${avatar(sh.who, 22)}For @${ROLES[sh.who].handle} <span class="lp-x">${xLogo()}</span></span></div>
    <div class="sheet-body">${sh.page(S)}</div></div>`;
}
const notes = (lines) => `<section class="lp-notes"><p class="lp-notes-h"><img src="assets/spark.png" alt=""> Evra’s notes</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>`;
const done = (title, line) => `<div class="lp-done"><span class="lp-tick">✓</span><h1 class="e-h1">${esc(title)}</h1><p class="muted">${esc(line)}</p><button class="btn btn--ghost btn--block" data-act="close-sheet">Back to your chat with Evra</button></div>`;
const opt = (label, hint, on, icon = '') => `<div class="opt ${on ? 'is-on' : ''}">${icon ? `<span class="opt-ic">${icon}</span>` : ''}<span class="opt-l"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</span><span class="opt-tick">${on ? '✓' : ''}</span></div>`;
const chipOn = (t, on) => `<span class="pchip ${on ? 'is-on' : ''}">${esc(t)}</span>`;

function setupPage(S) {
  if (S.setup) return done('You’re set, Sara', 'Beauty and skincare, Reels and Stories, ₹42,000 for 1 Reel + 3 Stories. Evra repeated it in your chat.');
  return `<div class="lp-prog"><i class="on"></i><i class="on"></i><i class="on"></i></div>
    <h1 class="e-h1">Set up in 30 seconds</h1>
    <p class="lp-q">What do you post about?</p>${opt('Beauty', '', true, '💄')}${opt('Skincare', '', true, '🧴')}${opt('Fashion', '', false, '👗')}
    <p class="lp-q">What do you make?</p><div class="pchips">${chipOn('Reels', true)}${chipOn('Stories', true)}${chipOn('Posts', false)}${chipOn('Videos', false)}</div>
    <p class="lp-q">Your rate for 1 Reel + 3 Stories</p>
    <section class="ruler"><b>₹42,000</b><div class="ruler-track"><span class="ruler-band"></span><span class="ruler-dot"></span></div><small>Creators like you get ₹35,000–₹48,000 (41 deals)</small></section>
    ${notes(['Evra counters anything below your rate and never says yes for you.', 'Offers and bounties come to your X DMs, at most 3 a week. STOP ends them.'])}
    <button class="btn btn--block" data-act="save-setup">Save my picks</button>`;
}

function igPage(S) {
  if (S.ig) return done('32,400 followers, checked', 'You said 50,000; Instagram shows 32,400, so that’s what brands see, with a ✓.');
  return `<h1 class="e-h1">Prove your Instagram numbers</h1>
    <p class="muted">Brands on EVRA only ever see numbers Evra has checked. It also lets EVRA read views for goal payments.</p>
    <section class="card"><div class="spread"><span>EVRA reads</span><b>Followers and post stats</b></div><div class="spread"><span>EVRA never</span><b>Posts or reads your messages</b></div></section>
    ${notes(['You sign in on Instagram itself, so nobody types a number.', 'You can hide it from brands anytime in the app.'])}
    <button class="btn btn--block" data-act="ig-connect">Yes, link @sara.glow to @sara_creates</button>
    <p class="muted small">Next: Instagram’s own sign-in (a mock in this prototype; real sign-in needs Meta’s app review).</p>`;
}

function briefPage(S) {
  if (S.brief) return done('Sent to matching creators', 'Evra will show you the best match in the chat, with checked numbers only.');
  const plan = (label, lines, on) => `<div class="opt opt--plan ${on ? 'is-on' : ''}"><span class="opt-l"><b>${esc(label)}</b>${lines.map((l) => `<small>${esc(l)}</small>`).join('')}</span><span class="opt-tick">${on ? '✓' : ''}</span></div>`;
  return `<div class="lp-prog"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></div>
    <h1 class="e-h1">Finish your brief</h1><p class="muted">SPF launch in Dubai</p>
    <p class="lp-q">What should creators post?</p><div class="pchips">${chipOn('1 Reel', true)}${chipOn('3 Stories', true)}${chipOn('Posts', false)}</div>
    <p class="lp-q">Who?</p><div class="pchips">${chipOn('Beauty', true)}${chipOn('India', true)}${chipOn('20K–50K followers', true)}</div><p class="muted small">48 creators fit</p>
    <p class="lp-q">Budget per creator</p><section class="ruler"><b>AED 1,500</b><div class="ruler-track"><span class="ruler-band"></span><span class="ruler-dot"></span></div><small>AED 1,575 with EVRA’s 5%, charged only on approved work</small></section>
    <p class="lp-q">How do you want to pay?</p>
    ${plan('All on approval', ['AED 1,575 total. All of it when you approve the post.'], true)}
    ${plan('Half upfront', ['AED 788 to the creator when you lock, AED 787 after you approve.'], false)}
    ${plan('Part at a views goal', ['Half on approval, half if the Reel reaches 20,000 views in 14 days.', 'Checked every 6 hours; released by EVRA’s oracle. A missed goal comes back to you.'], false)}
    <p class="muted small">Every plan is locked before work starts and comes back to you if nobody posts by the deadline.</p>
    <button class="btn btn--block" data-act="save-brief">Send to matching creators</button>`;
}

function lockPage(S) {
  const done = dealAtLeast(S, 'locked');
  return `<p class="pill pill--ok">Signed in as @glowco with X (once per browser)</p>
    <h1 class="e-h1">Lock the payment</h1>
    <p class="muted">Glow Co. × Sara Khan · 1 Reel + 3 Stories · post by Sat 7 Nov, 11:59 PM IST</p>
    <section class="card"><div class="spread"><span>Sara’s rate</span><b>AED 1,836</b></div><div class="spread"><span>EVRA’s 5%</span><b>AED 92</b></div><div class="spread total"><span>Total</span><b>AED 1,928</b></div></section>
    ${notes(['Held until you approve. No reply in 5 days approves it automatically.', 'Back to you if she doesn’t post by the deadline. Cancel before the post and she keeps a 25% kill fee.'])}
    <p class="muted small">Card or bank transfer.</p>
    ${done ? `<p class="win">Locked ✓ Sara can start</p>` : `<button class="btn btn--block" data-act="lock">Lock AED 1,928</button>`}`;
}

function getPaidPage(S) {
  const body = S.deal === 'paid'
    ? `<p class="win">Paid: ₹8,400 to HDFC ••4321</p><p class="muted small">Receipt EVR-2026-0001-2 · EVRA fee ₹0</p>`
    : !S.getpaidSigned
      ? `<button class="btn btn--block btn--x" data-act="signin-x">${xLogo()} Sign in with X</button><p class="muted small">This link opens only for @sara_creates.</p>`
      : `<section class="card cr">${avatar('creator', 44)}<div><b>@sara_creates</b><p class="muted small">Signed in with X</p></div></section>
         <label class="check"><input type="checkbox" checked disabled> Link my X account @sara_creates to my EVRA payouts</label>
         <button class="btn btn--block" data-act="receive">Receive ₹8,400</button><p class="muted small">To HDFC ••4321 · EVRA fee ₹0</p>`;
  return `<h1 class="e-h1">Get your ₹8,400</h1><p class="muted">From Glow Co. · SPF launch · approved</p>${body}`;
}

// ---------- the story rail and the panel ----------
export function renderRail(stepIdx, done) {
  return `<p class="rail-title">The story</p><ol class="steps">${STEPS.map((s, i) => {
    const state = done || i < stepIdx ? 'is-done' : i === stepIdx ? 'is-now' : '';
    return `<li><button class="step ${state}" data-jump="${i}"><span class="step-n">${i + 1}</span><span class="step-text"><b>${esc(s.title)}</b><small>${ROLES[s.role].label} · ${MARKETS[s.market]}</small></span></button></li>`;
  }).join('')}</ol>`;
}

export function renderPanel(S, stepIdx, { playing, speed, chain, nextTap }) {
  const st = STEPS[stepIdx];
  const now = S.done || !st
    ? `<p class="now-count">Story complete</p><h2 class="now-title">That’s the market for creators.</h2>
       <p class="now-caption">One Evra set Sara up inside X, proved her Instagram, matched her with checked numbers, ran the deal end to end, paid her early, wrote her record, let fans back her post and paid them, sent a bounty where she last talked, took in lender money, and showed the EVRA team the totals. Tap around any role, or play it again.</p>`
    : `<p class="now-count">Step ${stepIdx + 1} of ${STEPS.length} · ${ROLES[st.role].label}</p>
       <h2 class="now-title">${esc(st.title)}</h2>
       <p class="now-market">${MARKETS[st.market]}</p>
       <p class="now-caption">${esc(st.caption)}</p>
       ${playing ? '' : `<button class="ghost" data-ctl="goto">Show me where to tap</button>`}`;
  const ledger = S.ledger.length
    ? S.ledger.map((e) => `<li><span class="lg-what">${esc(e.what)}<small>${esc(e.amount)}</small></span><code>${esc(e.stellar)}</code></li>`).join('')
    : '<li class="lg-empty">Nothing has settled yet.</li>';
  return `
    <div class="controls">
      <button class="play" data-ctl="${playing ? 'pause' : 'play'}">${playing ? 'Pause' : S.done ? 'Play again' : stepIdx ? 'Resume the story' : 'Play the whole story'}</button>
      <button class="ghost" data-ctl="restart">Restart</button>
      <button class="ghost" data-ctl="speed" aria-label="Playback speed">${speed}×</button>
    </div>
    <section class="now">${now}</section>
    <section class="hood">
      <div class="hood-head"><h3>Under the hood</h3></div>
      <p class="hood-note">What each step settles. Users never see this. The escrow runs on Stellar testnet; credit, records and post markets are designed. Demo calls, not live transactions.</p>
      <ol class="ledger">${ledger}</ol>
    </section>`;
}

// ---------- Evra in the app: the same conversation as X, and Always remember ----------
function evraTab(S, role, ctx) {
  const mem = S.memory[role] || [];
  const chat = S.chats[role] || [];
  const st = ctx.step;
  const chip = st && ctx.introDone && !S.typing[role] && st.role === role && st.chip ? `<div class="chips"><button class="chip" data-act="${st.action}">${esc(st.chip)}</button></div>` : '';
  const msgs = chat.map((m) => {
    const link = m.link ? `<button class="msg-link" data-act="${m.link.act}"><span class="ml-art"><img src="assets/spark-light.png" alt=""><em>${esc(m.link.job || 'Open')}</em></span><span><b>${esc(m.link.title)}</b><small>${esc(m.link.sub)}</small></span></button>` : '';
    return `<div class="msg msg--${m.from} ${m.fresh ? 'is-fresh' : ''}"><p>${esc(m.text)}</p>${link}<small class="msg-ch">${m.ch === 'app' ? 'Sent in the app' : 'Sent on X'}</small></div>`;
  }).join('');
  const typing = S.typing[role] ? `<div class="msg msg--${S.typing[role]} msg--typing"><span></span><span></span><span></span></div>` : '';
  return `<div class="e-chat"><p class="muted small">One conversation with Evra, here and on X. Talk wherever you are.</p>
    <div class="chat e-chat-thread">${msgs || `<p class="chat-empty">Say hi. Evra answers here, and remembers everything you said on X.</p>`}${typing}</div>
    ${chip}<form class="e-compose" data-compose><input name="m" placeholder="Message Evra" aria-label="Message Evra" autocomplete="off"><button class="btn" type="submit">Send</button></form></div>
    ${evraKnows(S, role, mem)}`;
}
function evraKnows(S, role, mem) {
  const reach = role === 'creator' ? `<section class="card"><b>Where Evra reaches you</b><p class="muted small">Wherever you last talked to Evra (X or this app) · offers and bounties, at most 3 a week · deal and money updates. WhatsApp and Telegram later.</p></section>` : '';
  return `<section class="card"><b>Always remember</b><p class="muted small">Evra follows these in every chat. Each says where it came from, and Evra asks before adding anything.</p>
      ${mem.length ? mem.map((m) => `<div class="mem"><p>${esc(m.text)}</p><small>From ${esc(m.src)}</small></div>`).join('') : '<p class="muted">Nothing yet.</p>'}</section>
    ${reach}`;
}

// ---------- the EVRA team: owners and developers only ----------
export function teamStats(S) {
  const at = (s) => dealAtLeast(S, s) ? 1 : 0;
  return {
    agreed: 12 + at('agreed'), locked: 9 + at('locked'), paid: 7 + (S.deal === 'paid' ? 1 : 0),
    creators: 318, brands: 41, conversations: 1204 + ['creator', 'brand', 'viewer'].filter((r) => S.chats[r].length).length,
    held: 18240 + (dealAtLeast(S, 'locked') && !dealAtLeast(S, 'approved') ? 1928 : 0), paidAed: 52600 + (dealAtLeast(S, 'approved') ? 1928 : 0), disputes: 1,
  };
}
function tOverview(S) {
  const t = teamStats(S);
  const aed = (n) => 'AED ' + n.toLocaleString('en-US');
  return `<h1 class="e-h1">Overview</h1><p class="muted">Owners and developers only. Demo numbers plus the live story.</p>
    <div class="pchips">${chipOn('7 days', false)}${chipOn('30 days', true)}${chipOn('All', false)}</div>
    <div class="tiles">${tile(t.agreed, 'deals agreed')}${tile(t.locked, 'locked')}${tile(t.paid, 'paid')}${tile(t.creators, 'creators')}${tile(t.brands, 'brands')}${tile(t.conversations.toLocaleString('en-US'), 'conversations')}</div>
    <div class="tiles tiles--2">${tile(aed(t.held), 'money held')}${tile(aed(t.paidAed), 'money paid')}</div>
    <section class="card"><div class="spread"><b>Needs a person</b>${pill(t.disputes + ' open', 'warn')}</div><p class="muted small">1 dispute · 0 views readings held · 0 drafts waiting</p></section>
    <section class="card"><div class="spread"><b>Evra</b>${pill('Running', 'ok')}</div><p class="muted small">Pause Evra stops every message it writes. People’s own replies, consent and receipts still go out.</p></section>`;
}
function tConversations(S) {
  const rows = [
    ['creator', 'Sara Khan', `${S.chats.creator.length} messages`, S.deal === 'paid' ? '4 deals · ₹94,000 paid' : '3 deals'],
    ['brand', 'Glow Co.', `${S.chats.brand.length} messages`, dealAtLeast(S, 'locked') ? '1 deal · AED 1,928' : 'briefing'],
    ['viewer', 'Riya Shah', `${S.chats.viewer.length} messages`, S.riya.lent ? 'lent $500' : 'backer'],
  ];
  return `<h1 class="e-h1">Conversations</h1><p class="muted">Every chat, every channel. Opening one asks for a reason and is logged; bank details stay hidden.</p>
    <div class="pchips">${chipOn('All 1,204', true)}${chipOn('Creators 318', false)}${chipOn('Brands 41', false)}${chipOn('Needs a person 1', false)}</div>
    ${rows.map(([r, n, a, b]) => `<section class="card cr">${avatar(r, 44)}<div><b>${esc(n)}</b><p class="muted small">${esc(b)} · ${esc(a)} · last in ${S.lastCh[r] === 'app' ? 'the app' : 'X'}</p></div></section>`).join('')}
    <section class="card card--soft"><b>Who opened what, and why</b><p class="muted small">@fahmin · Brew Bros × Zoya · dispute · Thu 5 Nov, 16:20</p></section>`;
}
function tDisputes() {
  return `<h1 class="e-h1">Disputes</h1><p class="muted">A person decides every dispute. The money stays locked until then.</p>
    <section class="card"><div class="spread"><b>Brew Bros × Zoya Ali</b>${pill('Open', 'warn')}</div><p class="muted small">Brand says the label was missing. AED 1,100 locked. Opened Thu 5 Nov.</p><p class="muted small">Split options: 100/0, 70/30, 50/50, 0/100.</p></section>`;
}
