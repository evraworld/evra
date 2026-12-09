/* G10 · The Founding Creator referral: what Sara sees once her first payout lands.
   Made-up data. Nothing is sent for her: she copies the text and sends it herself. */
const root = P.mount({
  page: "referral",
  title: "Founding Creator referral",
  lead: "What Sara sees once her first payout lands: one ask she sends herself, a proof card she opts into, and the Founding terms in full, once.",
  tasks: ["G10"],
});

const D = P.DEAL;
const FOUNDING_NO = 47;
const PLACES_LEFT = 412; // made up; shown only when decision 11 says the cap is real (same number as site.js)
const CUT = Math.round(D.feeCents * 0.2); // her 20% of EVRA's 5% on a referred deal the size of hers
console.assert(P.money(D.feeCents, "INR") === "₹2,100" && P.money(CUT, "INR") === "₹420", "G10.4: the worked example no longer matches the deal");
const MSG = `Hi! I take brand deals through EVRA now. The brand locks the payment before I post and pays only for work it approves, plus a 5% fee. If you work with creators, take a look: evra.world/r/${D.handle}`;
const COPIED = "Copied. Paste it into your own DM, WhatsApp or email.";
const SELECTED = "Selected. Press Ctrl+C (⌘C on a Mac) to copy it.";

let msg = MSG; // her edits survive a re-render
let showDeal = false; // consent for the proof card starts unticked
let shownLogged = false; // referral_shown fires once per visit

function render() {
  const paid = P.state().firstPayout;
  const capReal = P.decision("D11");
  if (paid && !shownLogged) {
    shownLogged = true;
    P.log("referral_shown");
  }
  root.innerHTML = `
  <div class="p-stack" style="--gap:16px">
    <section class="p-card rf-banner${paid ? " rf-banner--open" : ""}">
      <div class="p-spread"><strong>${paid ? "Unlocked: Sara's first payout has landed." : "No ask yet: it appears only after the first payout."}</strong>${P.ideaTag("G10.1")}</div>
      <p>${paid
        ? "So the ask comes right after she's been paid, never during setup."
        : `Nobody is asked to refer anyone before EVRA has paid them. <a href="paid.html">Open the get-paid link</a> and receive the ${P.money(D.amountCents, "INR")} to unlock it.`}</p>
    </section>

    <div class="p-grid rf-grid" style="--min:320px">
      <div class="p-stack" style="--gap:16px">
        <section class="p-card p-stack" aria-labelledby="rf-ask-h">
          <div class="p-spread"><h2 id="rf-ask-h">One line on her receipt</h2>${P.ideaTag("G10.2")}</div>
          ${paid ? "" : `<p><span class="p-badge p-badge--warn">Preview: Sara doesn't see this yet</span></p>`}
          <div class="rf-receipt">
            <p class="p-tiny p-muted">Receipt ${D.receipt} · ${D.brand} · ${P.money(D.amountCents, "INR")}</p>
            <p><strong>Know a brand that should pay creators this way?</strong></p>
          </div>
          <label class="p-label" for="rf-msg">Your message. Edit it, then send it yourself.</label>
          <textarea id="rf-msg" class="p-textarea" rows="5" data-msg>${P.esc(msg)}</textarea>
          <div class="p-row">
            <button type="button" class="p-btn" data-act="copy"${paid ? "" : " disabled"}>Copy message</button>
            <span class="p-small p-muted" role="status" data-copy-status>EVRA never sends it for you.</span>
          </div>
        </section>

        <section class="p-card p-stack" aria-labelledby="rf-proof-h">
          <div class="p-spread"><h2 id="rf-proof-h">A proof card from her own deal</h2>${P.ideaTag("G10.3")}</div>
          <label class="p-check"><input type="checkbox" data-act="consent"${showDeal ? " checked" : ""}> <span>Show this deal on my card</span></label>
          <p class="p-tiny p-muted">Off until she ticks it. No deal of hers is shown without her say-so.</p>
          <figure class="p-card p-card--ink rf-proof" data-proof${showDeal ? "" : " hidden"}>
            <div class="p-row"><span class="p-avatar">${P.initials(D.creator)}</span><span><strong>${D.creator}</strong><br><span class="p-muted p-small">@${D.handle}</span></span></div>
            <p class="rf-proof__brand">${D.brand}</p>
            <p class="p-big">${P.money(D.amountCents, "INR")}</p>
            <p>Paid 11 seconds after approval <span class="p-muted">(test network)</span></p>
            <figcaption class="p-tiny p-muted">Shared by ${D.first}, from her own deal on EVRA</figcaption>
          </figure>
          <p class="p-note">${P.ideaTag("G10.6")} <strong>The reward comes from brand deals, never from posting.</strong> ${D.first} earns only when a brand she referred has a deal approved. Posting this card on X earns her nothing, so EVRA never pays for posts, likes or replies (X's “pay to engage” rule).</p>
        </section>
      </div>

      <section class="p-card p-stack" aria-labelledby="rf-terms-h">
        <div class="p-spread"><h2 id="rf-terms-h">Founding Creator terms</h2>${P.ideaTag("G10.4")}</div>
        <figure class="rf-kit">
          <figcaption class="p-tiny p-muted">Her media kit, preview</figcaption>
          <div class="p-row">
            <span class="p-avatar p-avatar--ink">${P.initials(D.creator)}</span>
            <span><strong>${D.creator}</strong> <span class="p-badge p-badge--violet">Founding Creator #${FOUNDING_NO}</span><br><span class="p-small p-muted">@${D.handle} · ${D.city} · ${D.niche}</span></span>
          </div>
          <p class="p-small">★ ${D.ratings.stars} from ${D.ratings.count} brands · Reels from ${P.money(D.minCents, "INR")}</p>
        </figure>
        <dl class="p-kv">
          <dt>Who</dt><dd>${capReal ? `The first 1,000 creators on EVRA. ${D.first} is #${FOUNDING_NO}.` : `${D.first}, as Founding Creator #${FOUNDING_NO}.`}</dd>
          <dt>What you get</dt><dd>The Founding badge with your number, and 20% of EVRA's fee on every deal from brands you refer, for life.</dd>
          <dt>Example</dt><dd>A brand you refer books a ${P.money(D.amountCents, "INR")} deal. EVRA's 5% fee is ${P.money(D.feeCents, "INR")}, paid by the brand. You get 20% of it: ${P.money(CUT, "INR")}, on every deal that brand books.</dd>
          <dt>How it counts</dt><dd>The brand joins through your link, and its deal is approved.</dd>
          <dt>When it's paid</dt><dd>With each approved deal, to the bank account you already use on EVRA.</dd>
          <dt>What it costs you</dt><dd>Nothing. Your own pay is never touched.</dd>
        </dl>
        ${capReal
          ? `<p class="rf-cap"><strong>${PLACES_LEFT} of 1,000 Founding places left.</strong> The cap is real: the 20% founding cut is funded only for the first 1,000 creators. ${P.ideaTag("G10.5")}</p>`
          : `<p class="p-note">${P.ideaTag("G10.5")} Decision 11 is off, so there's no count and no deadline here: no urgency at all. Flip it under Decisions, top right.</p>`}
      </section>
    </div>
  </div>`;
}

root.addEventListener("input", (e) => {
  if (e.target.matches("[data-msg]")) msg = e.target.value;
});

root.addEventListener("change", (e) => {
  if (e.target.dataset.act !== "consent") return;
  showDeal = e.target.checked;
  root.querySelector("[data-proof]").hidden = !showDeal;
  P.log("proof_card_consent", { on: showDeal });
});

root.addEventListener("click", async (e) => {
  if (e.target.closest("[data-act]")?.dataset.act !== "copy") return;
  const note = root.querySelector("[data-copy-status]");
  try {
    await navigator.clipboard.writeText(msg);
    note.textContent = COPIED;
  } catch {
    const box = root.querySelector("[data-msg]");
    box.focus();
    box.select();
    note.textContent = SELECTED;
  }
  P.log("referral_sent", { edited: msg !== MSG });
});

P.on("proto:state", render);
P.on("proto:decisions", render);
render();
