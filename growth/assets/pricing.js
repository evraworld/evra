/* G8 · Pricing: how EVRA's 5% reads to brands and creators. Made-up numbers from the demo deal (P.DEAL). */
const root = P.mount({
  page: "pricing",
  title: "Pricing",
  lead: "How EVRA's fee reads to brands and creators: one plain headline, a per-deal example, opt-in rebooking, and a creator's rate card.",
  tasks: ["G8"],
});

const D = P.DEAL;
const AMT = D.amountCents; // Sara's rate for 1 Reel + 3 Stories: ₹42,000, about AED 1,836
const FEE = D.feeCents; // EVRA's 5%, paid by the brand, only on approved work
const FEE_REBOOK = Math.round(AMT * 0.03); // the opt-in monthly rebooking fee
const aed = (cents) => P.money(cents, "AED");

// Self-check: the parts a brand sees must add up to the total it sees, after rounding.
const whole = (s) => Number(s.replace(/\D/g, ""));
console.assert(FEE === Math.round(AMT * 0.05), "G8: the fee is no longer 5%");
console.assert(whole(aed(AMT)) + whole(aed(FEE)) === whole(aed(AMT + FEE)), "G8.2: the worked example doesn't add up");
console.assert(whole(aed(AMT)) + whole(aed(FEE_REBOOK)) === whole(aed(AMT + FEE_REBOOK)), "G8.3: the rebooking example doesn't add up");

const PACKAGES = [
  { name: "1 Reel", cents: D.minCents, what: [D.deliverables[0]] }, // her minimum for one Reel: ₹30,000
  { name: D.work, cents: AMT, what: D.deliverables, pick: true },
  { name: "Reel + Stories + 3 months' usage rights", cents: 71429, what: [...D.deliverables, "The brand can run the Reel in its own ads for 3 months"] }, // ₹60,000, a plausible price
];

const pkg = (p, i) => `
  <article class="pr-pkg${p.pick ? " pr-pkg--pick" : ""}">
    ${p.pick ? `<span class="p-badge p-badge--violet">Recommended by ${D.first}</span>` : ""}
    <h3>${p.name}</h3>
    <p class="pr-price">${P.money(p.cents, "INR")}</p>
    <p class="p-tiny p-muted">About ${aed(p.cents)} for brands abroad</p>
    <ul class="pr-list p-small">${p.what.map((w) => `<li>${w}</li>`).join("")}</ul>
    <button type="button" class="p-btn p-btn--block${p.pick ? "" : " p-btn--ghost"}" data-act="pkg" data-i="${i}" aria-pressed="false">Choose<span class="p-sr"> ${p.name}</span></button>
  </article>`;

root.innerHTML = `
<div class="p-stack" style="--gap:16px">
  <section class="p-card p-stack">
    <div class="p-spread"><h2 class="pr-headline">Free for creators. Brands pay 5%, only on work they approve.</h2>${P.ideaTag("G8.1")}</div>
    <div class="p-grid" style="--min:240px">
      <div class="pr-side"><h3>Creators</h3><p class="pr-big">₹0</p><p>No plan, no subscription, nothing to pick. You keep 100% of your rate.</p></div>
      <div class="pr-side"><h3>Brands</h3><p class="pr-big">5%</p><p>Of each deal you approve. Nothing per month, and nothing on work you don't approve.</p></div>
    </div>
    <p class="p-note">No plan table on the creator side: with nothing to compare, nothing reads like a sales pitch (case study 3, Strava).</p>
  </section>

  <div class="p-grid" style="--min:320px">
    <section class="p-card p-stack" aria-labelledby="pr-deal-h">
      <div class="p-spread"><h2 id="pr-deal-h">Priced per deal</h2>${P.ideaTag("G8.2")}</div>
      <p>A brand in ${D.brandCity} books ${D.first} for ${D.work}:</p>
      <p class="pr-sum">Deal ${aed(AMT)} + 5% = <strong>${aed(AMT + FEE)}</strong></p>
      <div><button type="button" class="p-btn p-btn--ghost" data-act="cost" aria-expanded="false" aria-controls="pr-cost">See the full cost</button></div>
      <div id="pr-cost" class="p-stack" hidden>
        <dl class="p-kv">
          <dt>${D.first}'s rate</dt><dd>${aed(AMT)}</dd>
          <dt>EVRA's fee, 5%</dt><dd>${aed(FEE)}</dd>
          <dt>You pay</dt><dd>${aed(AMT + FEE)}</dd>
          <dt>${D.first} receives</dt><dd>${P.money(AMT, "INR")}, in rupees</dd>
        </dl>
        <ul class="pr-list">
          <li>You lock it before she posts. It's held until you approve.</li>
          <li>No post by ${D.postBy}? All ${aed(AMT + FEE)} comes back to you.</li>
          <li>No subscription, no setup fee, nothing per month.</li>
        </ul>
      </div>
    </section>

    <section class="p-card p-stack" aria-labelledby="pr-rebook-h">
      <div class="p-spread"><h2 id="pr-rebook-h">Rebooking, only if you ask</h2>${P.ideaTag("G8.3")}</div>
      <label class="p-check pr-opt"><input type="checkbox" data-act="rebook"> <span><strong>Rebook ${D.first} every month</strong><br>3% instead of 5%, only if you book 3 months in a row</span></label>
      <p data-rebook hidden>Each month: ${aed(AMT)} + 3% = <strong>${aed(AMT + FEE_REBOOK)}</strong>. Each month is still charged only when you approve that month's post. Book fewer than 3 months in a row and it's the usual 5%.</p>
      <p class="p-note">Never pre-selected: the box starts unticked, and the condition sits right beside the discount, not in small print (guardrail 3; case study 32, Amazon).</p>
    </section>
  </div>

  <section class="p-card p-stack" aria-labelledby="pr-card-h">
    <div class="p-spread"><h2 id="pr-card-h">${D.first}'s rate card</h2>${P.ideaTag("G8.4")}</div>
    <p class="p-small p-muted">A preview of the rate card on her media kit. Three packages she really sells, with the one she recommends in the middle.</p>
    <div class="pr-cards">${PACKAGES.map(pkg).join("")}</div>
    <p class="p-small">Brands pay these prices plus EVRA's 5%, only on work they approve. ${D.first} gets the full price.</p>
    <p class="p-note">The middle pick is honest only because all three are real packages at her own prices. Decoy and centre-stage effects are used with real packages only, never a made-up one.</p>
  </section>
</div>`;

root.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (btn?.dataset.act === "cost") {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Hide the full cost" : "See the full cost";
    root.querySelector("#pr-cost").hidden = !open;
    if (open) P.log("pricing_full_cost", { total: aed(AMT + FEE) });
  } else if (btn?.dataset.act === "pkg") {
    root.querySelectorAll('[data-act="pkg"]').forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    P.log("ratecard_pick", { package: PACKAGES[btn.dataset.i].name });
  }
});

root.addEventListener("change", (e) => {
  if (e.target.dataset.act !== "rebook") return;
  root.querySelector("[data-rebook]").hidden = !e.target.checked;
  P.log("retainer_opt_in", { on: e.target.checked });
});
