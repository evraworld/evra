// The demo engine: one state, one phone view, and the steps of the story.
// A step completes only when its action is tapped, by a person or by the seed run, so both paths are the same code.
import { initialState, STEPS } from './data.js';
import { renderPhone, renderRail, renderPanel } from './views.js';

const $ = (sel) => document.querySelector(sel);
const phoneEl = $('#phone-screen'), railEl = $('#rail'), panelEl = $('#panel');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let S, V, stepIdx, introRan, tapsDone, busy = false, playing = false, speed = 1, chain = 'stellar', runId = 0, toastTimer;
const wait = (ms) => new Promise((r) => setTimeout(r, ms / speed));
const DEFAULT = { creator: { x: 'dms', evra: 'home' }, brand: { x: 'dms', evra: 'home' }, viewer: { x: 'home', evra: 'markets' }, team: { x: 'home', evra: 'overview' } };

function reset() {
  S = initialState(); V = { role: null, app: 'picker', screen: null, sheet: null, overlay: null };
  stepIdx = 0; introRan = new Set(); tapsDone = new Set(); busy = false;
}

// ---------- rendering ----------
function unread() {
  if (!V.role) return { x: 0 };
  const n = (S.chats[V.role] || []).filter((m) => m.from === 'evra' && !m.seen && m.ch !== 'app').length; // the EVRA team has no chat
  return { x: n };
}

function render() {
  const step = STEPS[stepIdx];
  phoneEl.innerHTML = renderPhone(S, V, { step, unread: unread(), introDone: introRan.has(stepIdx) });
  railEl.innerHTML = renderRail(stepIdx, S.done);
  panelEl.innerHTML = renderPanel(S, stepIdx, { playing, speed, chain });
  // Messages in the open chat count as read; keep the chat scrolled to the newest one.
  if ((V.app === 'x' && V.screen === 'chat') || (V.app === 'evra' && V.screen === 'evra')) S.chats[V.role].forEach((m) => { m.seen = true; });
  phoneEl.querySelectorAll('[data-scroll="bottom"]').forEach((el) => { el.scrollTop = el.scrollHeight; });
  // Cue the next tap so a person exploring by hand knows what moves the story on.
  const cue = nextTap();
  if (cue && !playing) phoneEl.querySelectorAll(`[data-act="${cue}"]`).forEach((el) => el.classList.add('cue'));
  document.body.dataset.playing = playing ? '1' : '';
}

function nextTap() {
  const st = STEPS[stepIdx];
  if (!st || S.done) return null;
  return (st.taps || []).find((t) => !tapsDone.has(t)) || st.action || null;
}

// ---------- what steps can do ----------
function api(instant) {
  return {
    S,
    async say(role, from, msg, background = false) {
      const m = typeof msg === 'string' ? { text: msg } : { ...msg };
      if (!instant && !background) {
        S.typing[role] = from; render();
        await wait(from === 'me' ? 650 : Math.min(1800, 500 + m.text.length * 9));
        S.typing[role] = false;
      }
      S.chats[role].push({ from, ...m, ch: S.lastCh[role] || 'x', fresh: !instant });
      if (!instant) render();
    },
    ledger(e) { S.ledger.push(e); },
    view(v) { Object.assign(V, v); },
    toast(text) {
      if (instant) return;
      S.toast = text; clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { S.toast = null; render(); }, 2600 / speed);
    },
  };
}

async function runIntro(i, instant) {
  if (introRan.has(i) || !STEPS[i]) return;
  introRan.add(i);
  if (STEPS[i].intro) await STEPS[i].intro(api(instant));
  render();
}

async function completeStep(instant = false) {
  const i = stepIdx, st = STEPS[i];
  await runIntro(i, instant);
  if (st.outro) await st.outro(api(instant));
  stepIdx = i + 1; tapsDone = new Set();
  if (stepIdx >= STEPS.length) S.done = true;
  else if (!playing && !instant) await runIntro(stepIdx, false); // by hand, the next step sets itself up straight away
  render();
}

// ---------- taps ----------
// Each opener shows one one-job link page as a sheet over the chat.
const SHEETS = { 'open-setup': 'setup', 'open-ig': 'ig', 'open-brief': 'brief', 'open-lock': 'lock', 'open-getpaid': 'getpaid' };
const NAV = {
  ...Object.fromEntries(Object.entries(SHEETS).map(([k, v]) => [k, () => { V.sheet = v; }])),
  'signin-x': () => { S.getpaidSigned = true; },
  'close-sheet': () => { V.sheet = null; },
};

async function act(name) {
  if (busy) return;
  const st = STEPS[stepIdx];
  if (NAV[name]) { NAV[name](); if (st?.taps?.includes(name)) tapsDone.add(name); render(); return; }
  if (st && name === st.action && !S.done) {
    busy = true;
    try { await completeStep(false); } finally { busy = false; render(); }
    return;
  }
  // A tap that isn't the story's next move: say where the story is.
  if (st) { S.toast = `Next in the story: ${st.title}`; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = null; render(); }, 2600); }
}

function go(target) {
  if (target === 'picker') { Object.assign(V, { role: null, app: 'picker', screen: null, sheet: null }); return; }
  if (target.startsWith('role:')) { Object.assign(V, { role: target.slice(5), app: 'home', screen: null, sheet: null }); return; }
  if (!V.role) return;
  if (target === 'home') { Object.assign(V, { app: 'home', screen: null, sheet: null }); return; }
  const [app, screen] = target.split(':');
  Object.assign(V, { app, screen: screen || DEFAULT[V.role][app], sheet: null });
}

// ---------- the seed run ----------
async function showRole(role, my) {
  if (V.role === role) return;
  V.overlay = role; render(); await wait(1100); if (my !== runId) return;
  Object.assign(V, { role, app: 'home', screen: null, sheet: null, overlay: null }); render(); await wait(700);
}

async function tapEl(name, my) {
  for (let tries = 0; tries < 20 && my === runId; tries++) {
    const el = phoneEl.querySelector(`[data-act="${name}"]`);
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      el.classList.add('tapping'); await wait(700); if (my !== runId) return;
      await act(name); return;
    }
    await wait(150);
  }
}

async function play() {
  if (playing) return;
  if (S.done) { reset(); render(); }
  playing = true; const my = ++runId; render();
  if (!V.role) { await wait(600); }
  while (my === runId && stepIdx < STEPS.length) {
    const i = stepIdx, st = STEPS[i];
    await showRole(st.role, my); if (my !== runId) break;
    if (st.preview) { go(`${st.preview.app}:${st.preview.screen}`); render(); await wait(1700); if (my !== runId) break; }
    go(`${st.where.app}:${st.where.screen}`); render(); await wait(600); if (my !== runId) break;
    await runIntro(i, false); await wait(700); if (my !== runId) break;
    for (const t of st.taps || []) { if (tapsDone.has(t)) continue; await tapEl(t, my); await wait(900); if (my !== runId) break; }
    if (my !== runId) break;
    if (st.action) await tapEl(st.action, my);
    else { await wait(st.hold || 2600); if (my !== runId) break; await completeStep(false); }
    await wait(1100);
  }
  if (my === runId) { playing = false; render(); }
}

function pause() { playing = false; runId++; V.overlay = null; render(); if (STEPS[stepIdx]) runIntro(stepIdx, false); }

async function jump(k) {
  pause(); reset();
  for (let i = 0; i < k; i++) await completeStep(true);
  await runIntro(k, true);
  const st = STEPS[k];
  if (st) { Object.assign(V, { role: st.role }); go(`${st.where.app}:${st.where.screen}`); }
  render();
}

function gotoStep() {
  const st = STEPS[stepIdx]; if (!st) return;
  Object.assign(V, { role: st.role }); go(st.where.screen === 'chat' && S.lastCh[st.role] === 'app' ? 'evra:evra' : `${st.where.app}:${st.where.screen}`);
  for (const [tap, sh] of Object.entries(SHEETS)) if (st.taps?.includes(tap) && tapsDone.has(tap)) V.sheet = sh;
  render();
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act],[data-go],[data-ctl],[data-jump]');
  if (!t) return;
  const fromPerson = e.isTrusted;
  if (t.dataset.ctl) {
    const c = t.dataset.ctl;
    if (c === 'play') play();
    else if (c === 'pause') pause();
    else if (c === 'restart') { pause(); reset(); runIntro(0, true); render(); }
    else if (c === 'speed') { speed = speed === 1 ? 2 : 1; render(); }
    else if (c === 'goto') gotoStep();
    else if (c.startsWith('chain:')) { chain = c.slice(6); render(); }
    else if (c === 'sheet') document.body.classList.toggle('show-panel');
    return;
  }
  if (playing && fromPerson) return; // while the story plays, the phone belongs to the seed run
  if (t.dataset.jump) { jump(+t.dataset.jump); document.body.classList.remove('show-panel'); return; }
  if (t.dataset.go) { go(t.dataset.go); render(); return; }
  if (t.dataset.act) {
    // A reply tapped in the EVRA app's chat moves the conversation there; one tapped in X keeps it on X.
    const ch = t.closest('.evra') ? 'app' : t.closest('.x') ? 'x' : null;
    if (ch && V.role && S.lastCh[V.role] && !t.closest('.sheet')) S.lastCh[V.role] = ch;
    act(t.dataset.act);
  }
});

// Typing to Evra in the app: the step's reply moves the story on; anything else gets an answer in the same chat.
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-compose]');
  if (!f) return;
  e.preventDefault();
  const text = f.m.value.trim();
  if (!text || !V.role || playing || busy) return;
  S.lastCh[V.role] = 'app';
  const st = STEPS[stepIdx];
  if (st && st.role === V.role && st.chip && introRan.has(stepIdx) && text.toLowerCase() === st.chip.toLowerCase()) return act(st.action);
  const a = api(false);
  await a.say(V.role, 'me', text);
  await a.say(V.role, 'evra', 'Got it. It’s one conversation with me here and on X, so carry on wherever suits you.');
});

reset();
runIntro(0, true).then(render);
if (new URLSearchParams(location.search).has('play')) play();
