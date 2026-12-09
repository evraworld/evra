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
  const chainOf = () => "stellar"; // the public demo is Stellar only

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
      keys: "Passkey smart accounts (C… addresses): keys stay on people's own devices, and EVRA holds none",
      record: "written by the Deal Terms contract as each deal ends, for both the creator and the brand", lp: "",
      link: (id) => `web+stellar:tx?xdr=AAAA…&callback=url:https://payments.evra.world/sep7/${id}&origin_domain=evra.world`,
      linkName: "SEP-7 link (web+stellar)",
      explorer: "stellar.expert/explorer/testnet/tx/",
    },
  };
  // What each logged event does on-chain: [what, Stellar call].
  const CALLS = {
    locked: ["Lock the brand's payment (the brand's passkey signs)", "Trustless Work escrow · fund"],
    "payout_released:lock": ["Release the upfront part", "escrow · release (upfront part)"],
    "payout_released:approve": ["Release on approval", "Deal Terms · approve → escrow · release"],
    "payout_released:kpi": ["Release at the goal (brand confirms, or creator after the window)", "Deal Terms · confirm_goal / release_after_window → escrow · release"],
    dispute_opened: ["Freeze the part (dispute)", "Deal Terms · dispute → escrow · dispute"],
    dispute_settled: ["Settle: both signed a split, or the rule after 7 days", "Deal Terms · settle → escrow · resolve"],
    deal_cancelled: ["Cancel with the kill fee", "Deal Terms · cancel → escrow · resolve (kill fee)"],
    refunded: ["Refund after the deadline", "escrow · refund"],
    record_added: ["Write the deal record for both sides", "Deal Terms · record"],
    received: ["Creator collects", "escrow · release to the creator (bank cash-out through SEP-24 later)"],
    bounty_post: ["Brand funds a challenge", "Trustless Work multi-release escrow · fund"],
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
        ${card("What it unlocks", ["OC2"], kv([["On your media kit", "Brands see your on-time and first-try numbers, checked"], ["Yours", "It stays yours if you ever leave EVRA"]]))}
        ${card("Every deal", ["OC2"], `<ul class="a-list">${r.slice().reverse().map((x, i) => recordRow(x, r.length - 1 - i, chain)).join("")}</ul>`)}`;
    },
  });
  EV.docs.register("screen.creator/record", {
    title: "Deal record",
    body: "<p>Sara's record: three earlier deals (fixtures) plus one entry for every deal that ends in this story (approved, cancelled, settled or not posted). Each entry shows the brand, the amount, on time and first try. Clean deals (approved, on time, first try) raise her paid-early limit by $120 each.</p><p>No chain words: it's \"your deal record\", and \"nobody can edit it\" is the promise the chain keeps.</p>",
    plan: ["OC2", "OC1"],
    rules: ["Built only from EVRA's own deal records, never from X data (X's no-profiling rule)", "A cancellation by the brand never counts against the creator", "No crypto words"],
    under: `<p><strong>Stellar:</strong> ${CHAINS.stellar.record}, written by <code>record.append(creator, entry_hash, outcome)</code> when the deal closes. The entry holds a sha256 of the deal's terms and outcome; the full record stays in EVRA's database.</p><p>Both are readable by anyone with the creator's address, so another app could trust the record without asking EVRA.</p>`,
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

      return `${top("On-chain", `Everything this deal does on ${esc(C.name)}: Trustless Work's audited escrow holds the money, the Deal Terms contract holds the rules, and people sign with passkeys. EVRA has no key that can move it. Users never see any of this.`, ["OC5"])}
        ${tiles([[n, "transactions in this story"], [s.creator.record.length, "deal records (Sara)"]])}
        ${card("This deal's transactions", ["OC5"], txTable(s, chain))}
        ${card("Campaign pool (bounty)", ["OC3"], `${kv([["Per approved video", esc(usd(D.bounty.cents))], ["Spots", `${D.bounty.spots} (${D.bounty.left} left)`], ["Funded", esc(usd(D.bounty.cents * D.bounty.spots))], ["Calls", `<code class="a-tiny">campaign.fund, campaign.pay_entry, campaign.refund_rest</code>`]])}`)}
        ${card("Wallet pay links", ["OC4"], `${p(`The lock link also works from a wallet, as a ${esc(C.linkName)}. Card and bank stay the default for everyone else.`, "a-small")}
          <p class="a-tiny" style="margin:0;word-break:break-all"><code dir="ltr">${esc(C.link(`lock/${D.tokens.lock}`))}</code></p>
          <p class="a-tiny" style="margin:0;word-break:break-all"><code dir="ltr">${esc(C.link(`bounty/${D.tokens.bounty}`))}</code></p>`)}
        ${card("Network facts", ["OC5"], kv([["Network", `<code>${C.net}</code>`], ["Money", esc(C.money)], ["Confirms in", C.speed], ["Fees", C.fees], ["Accounts", esc(C.keys)], ["Deal record", esc(C.record)], ["Explorer", `<code class="a-tiny">${C.explorer}</code>`]]))}`;
    },
  });
  EV.docs.register("screen.ops/chain", {
    title: "On-chain",
    body: "<p>The staff view of the on-chain layer: every transaction the current story made (mapped from the engine's log), the campaign pool, the wallet pay links and the network facts.</p><p>Transaction ids here are made up but stable; the real ones come from the network.</p>",
    plan: ["OC5", "OC1", "OC2", "OC3", "OC4"],
    rules: ["Ops is the only place chain words appear", "EVRA holds no key that can move escrowed money"],
  });

  // ---------- docs for the new story steps ----------
  const step = (id, title, body, plan, rules, under) => EV.docs.register(`step.${id}`, { title, body, plan, rules, under });
  // ---------- presets and a story ----------
  const S = EV.scenarios;
  const c = (text, label, docs) => ({ ev: { t: "dm", who: "creator", text }, who: "creator", label, docs });
  const w = (a, data, label, page, docs) => ({ ev: { t: "web", a, data }, who: page, label, docs });
  const b = (text, label, docs) => ({ ev: { t: "dm", who: "brand", text }, who: "brand", label, docs });
  const upto = (key) => S.MAIN.slice(0, S.MAIN.findIndex((st) => st.key === key) + 1);
  const between = (from, to) => S.MAIN.slice(S.MAIN.findIndex((st) => st.key === from) + 1, S.MAIN.findIndex((st) => st.key === to) + 1);
})();
