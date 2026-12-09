// Self-check for the story: run `node check.mjs`. Every step must be reachable by a tap or a timed hold.
import assert from 'node:assert/strict';
import { STEPS, ROLES, MARKETS, initialState } from './data.js';

const NAV = new Set(['open-setup', 'open-ig', 'open-brief', 'open-lock', 'open-getpaid', 'signin-x']);
const ids = new Set();
for (const s of STEPS) {
  assert.ok(!ids.has(s.id), `duplicate step ${s.id}`); ids.add(s.id);
  assert.ok(ROLES[s.role], `${s.id}: unknown role`);
  assert.ok(MARKETS[s.market], `${s.id}: unknown market`);
  assert.ok(s.action || s.hold, `${s.id}: needs an action or a hold`);
  assert.ok(['x', 'evra'].includes(s.where.app), `${s.id}: unknown app`);
  for (const t of s.taps || []) assert.ok(NAV.has(t), `${s.id}: tap ${t} has no handler`);
  if (s.chip) assert.equal(s.where.screen, 'chat', `${s.id}: chips only show in the X chat`);
  assert.ok(!/\bbet/i.test(s.title + s.caption), `${s.id}: say "back", not "bet"`);
}
assert.equal(initialState().record.length, 3);
// The v5 voice: one Evra in the DMs (never "AI agent" or "your agent"), and no crypto words in anything a user reads.
const said = [];
const fake = { S: initialState(), say: async (r, f, m) => said.push(typeof m === 'string' ? m : m.text + ' ' + m.link.title + ' ' + m.link.sub), ledger() {}, view() {}, toast: (t) => said.push(t) };
for (const s of STEPS) { await s.intro?.(fake); await s.outro?.(fake); }
for (const t of said) {
  assert.ok(!/(AI agent|your agent)/i.test(t), `agent wording: ${t.slice(0, 60)}`);
  assert.ok(!/(crypto|blockchain|wallet|token|stablecoin|usdc|stellar|bet(ting)?)/i.test(t), `crypto word: ${t.slice(0, 60)}`);
}
for (const u of said.join(' ').match(/[a-z]+\.evra\.world/g)) assert.ok(/^(pick|connections|deals|payments)\./.test(u), `link host ${u}`);
assert.equal(fake.S.ig.followers, 32400, 'Instagram shows the checked count');
assert.ok(fake.S.memory.creator.length >= 3, 'setup and Instagram fill Always remember');
console.log(`ok: ${STEPS.length} steps`);

// ---------- The session's rules, checked on every screen the phone can show, after every step ----------
const { renderPhone } = await import('./views.js');
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ');
const RULES = [
  [/\b(AI agent|your agent|agents?)\b/i, 'one Evra, never "agent"'],
  [/\b(crypto|blockchain|wallet|token|stablecoin|usdc|stellar|web3|on-?chain)\b/i, 'no crypto words for users'],
  [/\bbet(s|ting)?\b/i, 'say "back", never "bet"'],
  [/(message|talk to|go to|open|use) (Evra )?on X\b(?! if you prefer)|on X to get started|go to the dashboard|open the (EVRA )?app to/i, 'never send people to another app'],
  [/<s>|<del>|strikethrough|\bwas (AED|₹)/i, 'honest money: no struck-through prices'],
  [/\b\d+:\d\d:\d\d\b|ends in \d/i, 'no countdown timers'],
];
const S2 = initialState();
const fake2 = { S: S2, say: async (r, f, m) => S2.chats[r].push({ from: f, ...(typeof m === 'string' ? { text: m } : m), ch: S2.lastCh[r] }), ledger() {}, view() {}, toast() {} };
const screens = (role) => role === 'team'
  ? [['home'], ['evra', 'overview'], ['evra', 'conversations'], ['evra', 'disputes']]
  : [['home'], ['x', 'dms'], ['x', 'chat'], ['x', 'home'], ...({ creator: ['home', 'money', 'record', 'markets', 'evra'], brand: ['home', 'creators', 'campaigns', 'money', 'evra'], viewer: ['markets', 'market', 'lend', 'you', 'evra'] }[role]).map((s) => ['evra', s])];
let renders = 0;
for (let i = 0; i <= STEPS.length; i++) {
  if (i) { await STEPS[i - 1].intro?.(fake2); await STEPS[i - 1].outro?.(fake2); }
  const step = STEPS[i];
  for (const role of Object.keys(ROLES)) for (const [app, screen] of screens(role)) {
    const html = renderPhone(S2, { role, app, screen, sheet: null, overlay: null }, { step, unread: { x: 0 }, introDone: true });
    const text = strip(html); renders++;
    for (const [re, rule] of RULES) assert.ok(!re.test(text), `${rule}: ${role} ${app}:${screen} after step ${i}: "${text.match(re)?.[0]}"`);
    for (const d of text.match(/Sat 7 Nov[^.·]{0,20}/g) || []) assert.ok(/IST/.test(d), `deadline without a time zone on ${role} ${app}:${screen}: ${d}`);
    if (role === 'team') assert.ok(!/data-go="x/.test(html), 'the EVRA team has no X app and never chats with Evra');
    if (app === 'evra' && screen === 'evra') assert.ok(/data-compose/.test(html), `${role}: the app's Evra tab must be a real chat`);
    const mainBtns = (html.match(/class="btn( btn--block)?"/g) || []).length;
    assert.ok(mainBtns <= 1, `one main button per screen: ${role} ${app}:${screen} after step ${i} has ${mainBtns}`);
  }
  for (const sh of ['setup', 'ig', 'brief', 'lock', 'getpaid']) {
    const html = renderPhone(S2, { role: 'creator', app: 'x', screen: 'chat', sheet: sh, overlay: null }, { step, unread: { x: 0 }, introDone: true });
    const text = strip(html); renders++;
    for (const [re, rule] of RULES) assert.ok(!re.test(text), `${rule}: link page ${sh}: "${text.match(re)?.[0]}"`);
    assert.ok(/For @/.test(text) && /(pick|connections|deals|payments)\.evra\.world/.test(text), `link page ${sh}: who it's for, on an EVRA subdomain`);
  }
}
// Consent first: every conversation starts with the person's own message (X's rules), and STOP is offered.
for (const r of ['creator', 'brand']) assert.equal(S2.chats[r][0].from, 'me', `${r}: Evra never messages first`);
assert.ok(/STOP/.test(S2.chats.creator[1].text), 'the first reply says how to stop');
assert.ok(/bount/i.test(S2.chats.creator[1].text), 'bounties are covered by the consent before any bounty is sent');
// Every message records where it was sent; deadlines name their time zone; brands only see checked numbers.
assert.ok(Object.values(S2.chats).flat().every((m) => ['x', 'app'].includes(m.ch)), 'every message has a channel');
for (const m of Object.values(S2.chats).flat()) if (/Sat 7 Nov/.test(m.text)) assert.ok(/IST/.test(m.text), `deadline without a time zone: ${m.text.slice(0, 60)}`);
assert.ok(!S2.chats.brand.some((m) => /50,?000|50k/i.test(m.text)), 'brands never see the claimed follower count');
console.log(`ok: the session's rules hold on ${renders} screens`);
