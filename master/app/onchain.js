// The on-chain layer on Stellar testnet:
// paid early from a lender pool, the deal record, campaign pools, wallet pay links, and the transaction log.
// Creators, brands and lenders never see chain words; only ops and the "Under the hood" notes name them.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA, P = D.pool, esc = EV.esc;
  const inr = (c) => EV.money(c, "INR");
  const aed = (c) => EV.money(c, "AED");
  const usd = (c) => EV.money(c, "USD", true);
  const chainOf = () => "stellar";

  // ---------- plan items for the new features (the generated plans file stays untouched) ----------
  const SRC = "On-chain layer (app/onchain.js)";
  const OC = [
    { id: "OC1", title: "Paid early from a lender pool", summary: "Once the brand's money is locked, the creator can take up to 80% of the approval part today, free. Lenders fund the pool; the escrow repays it on approval; EVRA pays the lenders' fee from its own 5%.", source: SRC },
    { id: "OC2", title: "The deal record", summary: "Every finished deal writes one entry the creator owns: brand, amount, on time, first try, outcome. It can't be edited, even by EVRA, and it raises the paid-early limit.", source: SRC },
    { id: "OC3", title: "Campaign pools", summary: "A brand funds one pool for a bounty; each approved video is paid from it in seconds, and what's unspent goes back at the end date.", source: SRC },
    { id: "OC4", title: "Wallet pay links", summary: "The one-job pay links also work from a Stellar wallet, as a SEP-7 link. Card and bank stay the default.", source: SRC },
    { id: "OC5", title: "One escrow on Stellar", summary: "Every deal calls the same Soroban escrow on Stellar testnet. Ops shows every transaction a deal makes.", source: SRC },
    { id: "OC6", title: "The lender page", summary: "pool.evra.world: lenders add money, see what's lent out, what it earned and the reserve, and take out what isn't lent.", source: SRC },
  ];
  const OC_BY = Object.fromEntries(OC.map((i) => [i.id, i]));
  const get0 = EV.plans.get, all0 = EV.plans.all;
  EV.plans.get = (id) => OC_BY[id] || get0(id);
  EV.plans.all = () => [...all0(), ...OC];

  // ---------- the two networks: what each step calls ----------
  const CHAINS = {
    stellar: {
      name: "Stellar testnet", net: "stellar:testnet", money: "USDC (test dollar EUSD on testnet)", speed: "about 5 s", fees: "under $0.001, paid by EVRA's sponsor account",
      keys: "Passkey smart accounts (C… addresses) with sponsored fees; testnet uses EVRA-held keys",
      record: "a Soroban persistent entry under the creator's address, plus an event", lp: "a SEP-41 share token",
      link: (id) => `web+stellar:tx?xdr=AAAA…&callback=url:https://payments.evra.world/sep7/${id}&origin_domain=evra.world`,
      linkName: "SEP-7 link (web+stellar)",
      explorer: "stellar.expert/explorer/testnet/tx/",
    },
  };
  // What each logged event does on-chain: [what, Stellar call].
  const CALLS = {
    locked: ["Lock the brand's payment", "escrow.create_and_fund(id, brand, creator, token, amounts, review_seconds, kill_fee_bps)"],
    "payout_released:lock": ["Release the upfront part", "escrow.release(id, 0)"],
    "payout_released:approve": ["Release on approval", "escrow.release(id, i)"],
    "payout_released:kpi": ["Release at the goal (oracle-signed)", "escrow.release_attested(id, i, payload, sig) → ed25519_verify"],
    dispute_opened: ["Freeze the part (dispute)", "escrow.dispute(id, i)"],
    dispute_settled: ["Split by the arbiter", "escrow.resolve(id, i, creator_bps)"],
    deal_cancelled: ["Cancel with the kill fee", "escrow.cancel(id) (kill_fee_bps 2500)"],
    refunded: ["Refund after the deadline", "escrow.refund_part(id, i)"],
    advance_taken: ["Pay early from the pool, with a lien on the approval part", "pool.advance(deal, creator, amount) → escrow.assign_part(id, i, pool, amount)"],
    advance_repaid: ["The escrow repays the pool (inside the release)", "escrow.release pays pool.repay(deal, amount, fee)"],
    advance_closed: ["Close an unused early payment", "pool.close(deal)"],
    record_added: ["Write the deal record", "record.append(creator, entry_hash, outcome)"],
    received: ["Creator collects (claim, then cash-out partner)", "paylink.claim(id, recipient) → SEP-31 payout"],
    pool_deposit: ["Lender adds money", "pool.deposit(lender, amount) → mint shares"],
    pool_withdraw: ["Lender takes money out", "pool.withdraw(lender, shares)"],
    bounty_post: ["Brand funds a campaign pool", "campaign.fund(id, brand, per_post, spots, ends)"],
  };
  const callKey = (e) => (e.name === "payout_released" ? `payout_released:${e.data.part}` : e.name);
  const onChain = (s) => s.log.filter((e) => CALLS[callKey(e)]);

  // Demo transaction ids, stable per event and network (real ones come from the network).
  function txId(chain, key) {
    let h = 2166136261;
    for (const ch of `${chain}|${key}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const next = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917)) >>> 0);
    const A = "0123456789abcdef";
    let out = "";
    for (let i = 0; i < 64; i++) out += A[next() % A.length];
    return out;
  }
  const short = (id) => `${id.slice(0, 8)}…${id.slice(-6)}`;
  const amountOf = (s, e) => e.data?.cents ?? (e.name === "locked" ? (s.deal.amountCents ?? s.deal.offerCents) + Math.floor(((s.deal.amountCents ?? s.deal.offerCents) * D.deal.feePct) / 100) : null);

  // ---------- small html helpers (ev.css a-* blocks only) ----------
  const tags = (ids) => ids.map(EV.tag).join(" ");
  const top = (h1, lead, plan) => `<header class="a-stack"><h1 class="a-h1">${h1}</h1>${lead ? `<p class="a-lead">${lead}</p>` : ""}<div class="a-row">${tags(plan)}</div></header>`;
  const card = (title, plan, body) => `<section class="a-card"><div class="a-spread"><h2 class="a-h2">${title}</h2><span class="a-row">${tags(plan)}</span></div>${body}</section>`;
  const kv = (rows) => `<dl class="a-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
  const p = (html, cls = "a-small a-muted") => `<p class="${cls}" style="margin:0">${html}</p>`;
  const badge = (text, tone = "") => `<span class="a-badge${tone ? ` a-badge--${tone}` : ""}">${text}</span>`;
  const btn = (label, attrs, cls = "a-btn--violet") => `<button type="button" class="a-btn ${cls}" ${attrs}>${label}</button>`;
  const tiles = (list) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px">${list.map(([v, l]) => `<div class="k-tile"><b style="font-size:18px">${v}</b><span>${l}</span></div>`).join("")}</div>`;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  // One listener for every on-chain button, in any frame of any lab.
  document.addEventListener("click", (e) => {
    const el = e.target.closest?.("[data-oc]");
    if (!el) return;
    const a = el.dataset.oc;
    if (a === "chain") return EV.setSetting("chain", el.dataset.v);
    if (a === "advance") return EV.dispatch({ t: "web", a: "advance_take" });
    if (a === "deposit" || a === "withdraw") return EV.dispatch({ t: "web", a: `pool_${a}`, data: { cents: +el.dataset.v } });
  });

  // ---------- creator: "Get paid now" on the Money screen ----------
  function earlyCard(s) {
    const a = s.deal.advance, o = EV.engine.advanceOffer(s), clean = EV.engine.cleanDeals(s);
    const limit = P.baseLimitCents + clean * P.perDealCents;
    const lim = p(`Your limit: ${esc(inr(limit))}. Each deal you deliver on time, first try, adds ${esc(inr(P.perDealCents))}. ${btn("See your deal record", 'data-route="creator/record"', "a-btn--ghost")}`, "a-tiny a-muted");
    if (o) {
      return card("Get paid now", ["OC1"], `${p(`<strong style="font-size:22px">${esc(inr(o.cents))}</strong> today, before you post. Free for you.`, "")}
        ${p(`When ${esc(D.brand.name)} approves, it comes out of your ${esc(inr(s.deal.amountCents))} automatically, and the other ${esc(inr(o.rest))} comes to you. ${esc(D.brand.name)}'s money is already locked, so nothing changes for them.`)}
        <div>${btn(`Get ${esc(inr(o.cents))} now`, 'data-oc="advance"')}</div>${lim}`);
    }
    if (!a) return "";
    const line = {
      open: a.collected ? `You got ${esc(inr(a.cents))} early. When ${esc(D.brand.name)} approves, the rest comes to you and the early part settles itself.` : `${esc(inr(a.cents))} is ready to collect now, on your get-paid link.`,
      repaid: `You got ${esc(inr(a.cents))} early. ${esc(D.brand.name)}'s approval settled it, so it's done.`,
      short: `You got ${esc(inr(a.cents))} early, and the deal paid you ${esc(inr(a.deductCents))}. EVRA covered the other ${esc(inr(a.shortCents))} for now; it comes off your next deal.`,
      unused: `You asked to be paid early but didn't collect it before the deal ended, so it was cancelled. Nothing to repay.`,
    }[a.status];
    return card("Paid early", ["OC1"], `${p(line, "")}${lim}`);
  }
  const moneyScreen = EV.screens.get("creator/money");
  if (moneyScreen) {
    const base = moneyScreen.render;
    moneyScreen.render = (ctx) => {
      const html = base(ctx), i = html.indexOf("</header>") + 9;
      return html.slice(0, i) + earlyCard(ctx.state) + html.slice(i);
    };
  }

  // ---------- creator: the deal record ----------
  const OUT = { approved: ["Approved", "ok"], cancelled: ["Cancelled by the brand", ""], settled: ["Settled by EVRA", "bad"], missed: ["Not posted in time", "bad"] };
  function recordRow(r, i, chain) {
    const [label, tone] = OUT[r.outcome] || [r.outcome, ""];
    const marks = r.outcome === "approved" ? [r.onTime ? badge("On time", "ok") : badge("Late"), r.firstTry ? badge("First try", "ok") : badge("Had changes")] : r.outcome === "settled" ? [badge(`${r.creatorPct}% to creator`)] : [];
    return `<li style="display:block" data-record="${esc(r.id)}"><div class="a-spread"><strong>${esc(r.brand)} · ${esc(r.title)}</strong><strong style="font-variant-numeric:tabular-nums">${esc(inr(r.cents))}</strong></div>
      <div class="a-row">${badge(label, tone)}${marks.join("")}<span class="a-tiny a-muted">${esc(r.when || EV.when(r.day, r.time))}</span></div>
      ${p(`Record ${i + 1} · <code dir="ltr">${short(txId(chain, `rec|${r.id}`))}</code>`, "a-tiny a-muted")}</li>`;
  }
  EV.screens.register("creator/record", {
    group: "creator", section: "You", title: "Deal record", icon: "✓", docs: "screen.creator/record",
    render(ctx) {
      const s = ctx.state, r = s.creator.record, chain = chainOf();
      const done = r.filter((x) => x.outcome === "approved");
      const clean = EV.engine.cleanDeals(s);
      return `${top("Your deal record", "Every deal you finish through EVRA adds one entry here. Nobody can edit it, not even EVRA, and you can show it to any brand.", ["OC2"])}
        ${tiles([[r.length, "deals"], [`${pct(done.filter((x) => x.onTime).length, done.length)}%`, "on time"], [`${pct(done.filter((x) => x.firstTry).length, done.length)}%`, "approved first try"], [esc(inr(done.reduce((a, x) => a + x.cents, 0))), "earned"]])}
        ${card("What it unlocks", ["OC1", "OC2"], kv([["Paid early limit", `${esc(inr(P.baseLimitCents + clean * P.perDealCents))} (${clean} clean deals × ${esc(inr(P.perDealCents))}, plus ${esc(inr(P.baseLimitCents))})`], ["On your media kit", "Brands see your on-time and first-try numbers, checked"], ["Yours", "It stays yours if you ever leave EVRA"]]))}
        ${card("Every deal", ["OC2"], `<ul class="a-list">${r.slice().reverse().map((x, i) => recordRow(x, r.length - 1 - i, chain)).join("")}</ul>`)}`;
    },
  });
  EV.docs.register("screen.creator/record", {
    title: "Deal record",
    body: "<p>Sara's record: three earlier deals (fixtures) plus one entry for every deal that ends in this story (approved, cancelled, settled or not posted). Each entry shows the brand, the amount, on time and first try. Clean deals (approved, on time, first try) raise her paid-early limit by ₹10,000 each.</p><p>No chain words: it's \"your deal record\", and \"nobody can edit it\" is the promise the chain keeps.</p>",
    plan: ["OC2", "OC1"],
    rules: ["Built only from EVRA's own deal records, never from X data (X's no-profiling rule)", "A cancellation by the brand never counts against the creator", "No crypto words"],
    under: `<p><strong>Stellar:</strong> ${CHAINS.stellar.record}, written by <code>record.append(creator, entry_hash, outcome)</code> when the deal closes. The entry holds a sha256 of the deal's terms and outcome; the full record stays in EVRA's database.</p><p>Both are readable by anyone with the creator's address, so another app could trust the record without asking EVRA.</p>`,
  });

  // ---------- the lender page (pool.evra.world) ----------
  EV.LINKS.pool = { who: "lender", job: "Lend" };
  D.tokens.pool = "";
  EV.copy.add({ "l.pool.url": "https://pool.evra.world", "l.pool.title": "Back creators' locked deals", "l.pool.desc": "Paid back when the brand approves · loss reserve first", "l.pool.opens": "Opens signed in with your email code", "l.pool.time": "2 min" });
  EV.screens.register("public/pool", {
    group: "public", nav: false, title: "Back creators' deals (pool.)", docs: "screen.public/pool",
    render(ctx) {
      const pl = ctx.state.pool, free = pl.tvlCents - pl.lentCents;
      return `<div class="a-stack" style="max-width:560px;margin:0 auto;padding:16px">
        <p class="a-tiny a-muted" style="margin:0">pool.evra.world</p>
        ${top("Back creators' locked deals", `Your money pays creators early on deals where the brand's money is already locked. When the brand approves, you're paid back, plus a fee EVRA pays from its own cut.`, ["OC6", "OC1"])}
        ${tiles([[esc(usd(pl.tvlCents)), "in the pool"], [esc(usd(pl.lentCents)), `out with creators (${pct(pl.lentCents, pl.tvlCents)}%)`], [`${P.aprPct}%`, "a year, last 30 days"], [esc(usd(pl.reserveCents)), "loss reserve"]])}
        ${card("Your money", ["OC6"], `${kv([["You put in", esc(usd(pl.mineCents))], ["Can take out now", esc(usd(Math.min(pl.mineCents, free)))]])}
          <div class="a-row">${btn("Add $500", 'data-oc="deposit" data-v="50000"')}${btn("Add $2,000", 'data-oc="deposit" data-v="200000"', "a-btn--ghost")}${btn("Take out $500", `data-oc="withdraw" data-v="50000"${pl.mineCents ? "" : " disabled"}`, "a-btn--ghost")}</div>`)}
        ${card("How it works", ["OC1"], `<ol class="a-small" style="margin:0;padding-inline-start:18px;display:grid;gap:4px"><li>A brand locks the payment for a post.</li><li>The creator asks to be paid early: the pool pays up to ${P.advancePct}% of it today.</li><li>The brand approves the post, and the locked payment repays the pool first, automatically.</li></ol>
          ${p(`Each early payment lasts about ${P.avgDays} days. ${pl.advances} paid so far.`)}`)}
        ${card("The risks, plainly", ["OC6"], `<ul class="a-small" style="margin:0;padding-inline-start:18px;display:grid;gap:4px"><li>If a creator doesn't post, the brand gets its money back and the pool isn't repaid in full. The loss reserve (${P.reserveNote}) covers it first.</li><li>Money out with creators can't be taken out until it's repaid.</li><li>Past returns aren't a promise. This is a test version with test money.</li></ul>`)}
      </div>`;
    },
  });
  EV.docs.register("screen.public/pool", {
    title: "The lender page (pool.)",
    body: "<p>Where lenders fund paid-early. Add or take out money (<code>pool_deposit</code>, <code>pool_withdraw</code>); money that's out with creators can't leave. The numbers are the pool's live state: in the pool, out with creators, the rate over the last 30 days and the loss reserve.</p>",
    plan: ["OC6", "OC1"],
    rules: ["No crypto words, even for lenders", "Risks stated plainly, next to the rate", "Rates are past, never promised"],
    under: `<p><strong>Stellar:</strong> <code>pool.deposit</code> mints ${CHAINS.stellar.lp}; <code>pool.withdraw</code> burns them for USDC, capped at the pool's free balance.</p><p>Lending to creators is regulated in most countries: real money needs a licensed partner and a legal check first.</p>`,
  });

  // ---------- brand: the campaign pool behind a bounty ----------
  function campaignCard() {
    const b = D.bounty, paid = b.spots - b.left;
    return card("Campaign pool", ["OC3"], `${tiles([[esc(aed(b.cents * b.spots)), `held for ${b.spots} videos`], [esc(aed(b.cents * paid)), `paid for ${paid} approved`], [esc(aed(b.cents * b.left)), `left for ${b.left} more`]])}
      ${p(`Each video you approve is paid from this pool in seconds. Whatever is left comes back to you on ${esc(b.by)}.`)}`);
  }
  const ch = EV.screens.get("brand/challenges");
  if (ch) {
    const base = ch.render;
    ch.render = (ctx) => {
      const html = base(ctx), i = html.indexOf("</header>") + 9;
      return i > 8 ? html.slice(0, i) + campaignCard() + html.slice(i) : html + campaignCard();
    };
  }

  // ---------- ops: the on-chain view (staff only, so chain words are fine here) ----------
  // The pool's repayment runs inside the release, so it shares the release's transaction.
  const txIds = (s, chain) => onChain(s).reduce((ids, e, i) => [...ids, e.name === "advance_repaid" && i ? ids[i - 1] : txId(chain, `${i}|${e.name}|${e.day}|${e.time}`)], []);
  function txTable(s, chain) {
    const ids = txIds(s, chain);
    const rows = onChain(s).map((e, i) => {
      const [what, st] = CALLS[callKey(e)];
      const amt = amountOf(s, e);
      const id = ids[i];
      return `<li style="display:block"><div class="a-spread"><strong class="a-small">${esc(what)}</strong>${amt != null ? `<span class="a-small" style="font-variant-numeric:tabular-nums">${esc(usd(amt))}</span>` : ""}</div>
        ${p(`<code dir="ltr">${esc(st)}</code>`, "a-tiny")}
        ${p(`${esc(EV.when(e.day, e.time))} · tx <code dir="ltr">${short(id)}</code>`, "a-tiny a-muted")}</li>`;
    });
    return rows.length ? `<ul class="a-list">${rows.join("")}</ul>` : p("No transactions yet. Play the story past the lock, or add money on the lender page.");
  }
  EV.screens.register("ops/chain", {
    group: "ops", section: "Run EVRA", title: "On-chain", icon: "⛓", docs: "screen.ops/chain",
    render(ctx) {
      const s = ctx.state, chain = chainOf(), C = CHAINS[chain], pl = s.pool, n = new Set(txIds(s, chain)).size;
      return `${top("On-chain", `Everything this deal does on ${esc(C.name)}. Users never see any of this.`, ["OC5"])}
        ${tiles([[n, "transactions in this story"], [esc(usd(pl.tvlCents)), "lender pool"], [`${pct(pl.lentCents, pl.tvlCents)}%`, "of the pool lent out"], [s.creator.record.length, "deal records (Sara)"], [esc(usd(pl.earnedCents)), "lenders earned"], [esc(usd(pl.reserveCents)), "loss reserve"]])}
        ${card("This deal's transactions", ["OC5"], txTable(s, chain))}
        ${card("Paid-early pool", ["OC1", "OC6"], `${kv([["Advance", `up to ${P.advancePct}% of the approval part, capped by the creator's record`], ["Limit", `${esc(inr(P.baseLimitCents))} + ${esc(inr(P.perDealCents))} per clean deal`], ["Lender fee", `${P.lenderFeePct}% of each advance, paid by EVRA from its 5%; a tenth goes to the reserve`], ["Repayment", "Senior: the escrow pays the pool before the creator, via the lien set at advance time"], ["Advances so far", pl.advances], ["Lenders", pl.lenders]])}
          <div>${btn("Open the lender page", 'data-route="public/pool"', "a-btn--ghost")}</div>`)}
        ${card("Campaign pool (bounty)", ["OC3"], `${kv([["Per approved video", esc(usd(D.bounty.cents))], ["Spots", `${D.bounty.spots} (${D.bounty.left} left)`], ["Funded", esc(usd(D.bounty.cents * D.bounty.spots))], ["Calls", `<code class="a-tiny">campaign.fund, campaign.pay_entry, campaign.refund_rest</code>`]])}`)}
        ${card("Wallet pay links", ["OC4"], `${p(`The lock link also works from a wallet, as a ${esc(C.linkName)}. Card and bank stay the default for everyone else.`, "a-small")}
          <p class="a-tiny" style="margin:0;word-break:break-all"><code dir="ltr">${esc(C.link(`lock/${D.tokens.lock}`))}</code></p>
          <p class="a-tiny" style="margin:0;word-break:break-all"><code dir="ltr">${esc(C.link(`bounty/${D.tokens.bounty}`))}</code></p>`)}
        ${card("Network facts", ["OC5"], kv([["Network", `<code>${C.net}</code>`], ["Money", esc(C.money)], ["Confirms in", C.speed], ["Fees", C.fees], ["Accounts", esc(C.keys)], ["Deal record", esc(C.record)], ["Explorer", `<code class="a-tiny">${C.explorer}</code>`]]))}`;
    },
  });
  EV.docs.register("screen.ops/chain", {
    title: "On-chain",
    body: "<p>The staff view of the on-chain layer: every transaction the current story made (mapped from the engine's log), the paid-early pool, the campaign pool, the wallet pay links and the network facts.</p><p>Transaction ids here are made up but stable; the real ones come from the network.</p>",
    plan: ["OC5", "OC1", "OC2", "OC3", "OC4"],
    rules: ["Ops is the only place chain words appear"],
  });

  // ---------- docs for the new story steps ----------
  const step = (id, title, body, plan, rules, under) => EV.docs.register(`step.${id}`, { title, body, plan, rules, under });
  step("early", "Paid early, before the post", `<p>Once the money is locked, Evra offers Sara most of the approval part today: ${inr(40000)} of ${inr(50000)}, free for her. She replies GET PAID NOW (or taps the button on Money) and collects it on her usual get-paid link.</p><p>When Glow Co. approves, the locked payment repays the pool first, and she collects the rest. Glow Co.'s side doesn't change at all.</p>`, ["OC1"], ["Free for creators: EVRA pays the lenders from its own fee", "Only after the brand's money is locked", "The limit grows with the deal record"],
    `<p><strong>One transaction, two calls.</strong> The pool pays the creator and puts a lien on the escrow's approval part: Stellar <code>pool.advance → escrow.assign_part(id, i, pool, amount)</code>.</p><p>On approval, <code>release</code> pays the pool first and the creator the rest, so repayment can't be skipped by EVRA or the creator.</p>`);
  step("earlyRepaid", "The approval settles the early payment", "<p>Glow Co. approves. The locked payment repays what Sara got early, the pool books EVRA's fee, Sara collects the rest, and one entry is added to her deal record.</p>", ["OC1", "OC2"], ["Nothing for Sara to do"],
    "<p>Inside the same release: Stellar <code>escrow.release</code> → <code>pool.repay</code>. Then <code>record.append</code> writes the record.</p>");
  step("earlyShort", "Cancelled after an early payment", "<p>Glow Co. cancels before the post. Sara keeps the 25% kill fee, which repays part of her early payment; the pool's reserve covers the rest for now, and it comes off her next deal. Glow Co. gets back exactly what it would have without the early payment.</p>", ["OC1"], ["The brand never pays for the creator's early payment", "Shortfalls hit the reserve first"]);
  // ---------- presets and a story ----------
  const S = EV.scenarios;
  const c = (text, label, docs) => ({ ev: { t: "dm", who: "creator", text }, who: "creator", label, docs });
  const w = (a, data, label, page, docs) => ({ ev: { t: "web", a, data }, who: page, label, docs });
  const b = (text, label, docs) => ({ ev: { t: "dm", who: "brand", text }, who: "brand", label, docs });
  const upto = (key) => S.MAIN.slice(0, S.MAIN.findIndex((st) => st.key === key) + 1);
  const between = (from, to) => S.MAIN.slice(S.MAIN.findIndex((st) => st.key === from) + 1, S.MAIN.findIndex((st) => st.key === to) + 1);
  const take = c("Get paid now", "Sara replies GET PAID NOW: ₹33,600 today, before she posts", "early");
  const collectEarly = [
    w("paid_open", {}, "Sara opens the get-paid card", "paid", "early"),
    w("paid_x_signin", {}, "Sara signs in with X", "paid", "early"),
    w("paid_link_account", {}, "Sara ticks \"link my X account\"", "paid", "early"),
    w("paid_bank_saved", { label: D.bank }, "Sara adds her bank once", "paid", "early"),
    w("paid_received", {}, "Sara collects ₹33,600 early", "paid", "early"),
  ];
  const EARLY = [
    ...upto("locked"), take, ...collectEarly, ...between("locked", "approved"),
    w("paid_open", {}, "Sara opens the new get-paid card", "paid", "earlyRepaid"),
    w("paid_x_signin", {}, "Sara signs in with X again", "paid", "earlyRepaid"),
    w("paid_received", {}, "Sara collects the other ₹8,400", "paid", "earlyRepaid"),
  ];
  S.STORIES.push({ id: "early", label: "Paid early, before the post", steps: EARLY });
  const G = "On-chain: paid early, deal record";
  S.PRESETS.push(
    { id: "early_offer", group: G, label: "Locked: Sara can get paid early", steps: upto("locked"), focus: "creator", note: "The money is locked, so Evra offers Sara ₹33,600 today. See her Money tab, or reply GET PAID NOW." },
    { id: "early_taken", group: G, label: "Paid early, waiting for the post", steps: [...upto("locked"), take, ...collectEarly], focus: "creator", note: "Sara collected ₹33,600 before posting. The pool's lien sits on the approval part (ops → On-chain)." },
    { id: "early_repaid", group: G, label: "Approved: the early payment settled itself", steps: EARLY, focus: "creator", note: "Glow Co. approved. The locked payment repaid the pool, Sara collected the other ₹8,400, and her deal record has a new entry." },
    { id: "early_short", group: G, label: "Cancelled after paying early", steps: [...upto("locked"), take, ...collectEarly, b("CANCEL DEAL", "Glow Co. cancels before the post", "earlyShort")], focus: "creator", note: "The 25% kill fee repaid part of the early payment; the pool's reserve covers the rest. Glow Co. gets back what it would have anyway." },
  );
})();
