// The three reference screens (principles, case studies, guardrails), built from window.PLAN.
// Each page sets <body data-ref="principles|cases|guardrails">.
(function () {
  const kind = document.body.dataset.ref;
  const PLAN = window.PLAN;
  const IDEAS = window.IDEAS;
  const TASK_PAGE = Object.fromEntries(IDEAS.map((i) => [i.task, i.page]));
  const CASE_SLUGS = [null, "labor-perception-bias", "too-good-to-go-onboarding", "strava-premium-preview", "audible-purchase-ux", "mcdonalds-self-serve-ux", "scarcity", "grammarly-onboarding-survey", "mine-trial-conversion", "been-onboarding", "apple-sleep-notification", "design-blunders", "social-proof", "adobe-trial-ux", "letterboxd-jobs-to-be-done", "spotify-wrapped-psychology", "temu-onboarding-psychology", "godaddy-checkout-ux", "framing-effect", "landing-page-ux-psychology", "apple-privacy-policy", "beehiiv-newsletter-subscription-ux", "shortform-offboarding-quiz", "loom-psychology", "mental-models", "zeigarnik-effect", "typeform-offboarding", "sniper-link", "amber-alert-ux", "linkedin-retention-triggers", "balance-psychology", "nps-surveys", "amazon-purchase-ux", "blinkist-user-onboarding", "trial-paywall-challenge", "youtube-user-retention", "adobe-cancel-subscription", "signal-revenue", "brave-browser-onboarding", "clubhouse-user-retention", "instagram-monetization", "tiktok-feed-psychology", "headspace-user-onboarding", "hey-user-onboarding", "product-team-pitfalls", "tinder-monetization", "coronavirus-dashboard-ux", "uber-eats-scarcity", "hopper-permission-requests-ux", "zapier-upgrade", "trello-user-onboarding", "5-product-onboarding-mistakes-to-avoid", "duolingo-user-retention"];

  // Where each guardrail can be seen in the prototype.
  const GUARD_SEEN = {
    1: [["site.html", "G9.5"], ["referral.html", "G10.5"]],
    2: [["paid.html", "G5.4"], ["home.html", "G6.2"]],
    3: [["lock.html", "G4.5"], ["paid.html", "G5.3"], ["pricing.html", "G8.3"]],
    4: [["lock.html", "G4.1"], ["pricing.html", "G8.2"]],
    5: [["dm.html", "G7.1"], ["dm.html", "G7.3"]],
    6: [["dm.html", "G7.1"]],
    7: [["dm.html", "G3.2"], ["dm.html", "G3.3"]],
    8: [["lock.html", "G4.6"], ["site.html", "G9.7"], ["referral.html", "G10.3"]],
    9: [["home.html", "G6.6"]],
    10: [["paid.html", "G5.3"]],
    11: [["dm.html", "G7.4"]],
    12: [["dm.html", "G2.1"], ["dm.html", "G3.1"], ["referral.html", "G10.6"]],
    13: [["index.html", null]],
  };

  const caseLink = (n) => `<a href="cases.html#case-${n}">${n}</a>`;
  const taskLink = (t) => `<a class="p-chip" href="${TASK_PAGE[t]}">${t}</a>`;

  function flashHash(prefix) {
    const m = decodeURIComponent(location.hash).match(new RegExp(`^#${prefix}-(\\d+)$`));
    const el = m && document.getElementById(`${prefix}-${m[1]}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.classList.add("p-flash");
  }

  if (kind === "principles") {
    const root = P.mount({ page: "principles", title: "106 principles", lead: "growth.design's full list, explained in our own words, with how EVRA uses each one. The ideas column lists the prototype ideas built on each principle, so you can pick them from here too." });
    const ideasFor = (name) => IDEAS.filter((i) => i.principles.includes(name));
    const state = { group: "", where: "", phase: "", guard: false, q: "" };
    root.innerHTML = `
      <div class="p-card p-row" style="--gap:12px;margin-bottom:14px">
        <label class="p-stack" style="--gap:4px"><span class="p-label">Group</span><select class="p-select" data-f="group"><option value="">All</option>${["Information", "Meaning", "Time", "Memory"].map((g) => `<option>${g}</option>`).join("")}</select></label>
        <label class="p-stack" style="--gap:4px"><span class="p-label">Where</span><select class="p-select" data-f="where"><option value="">Anywhere</option>${["DM", "Lock", "Paid", "Home", "Brand", "Kit", "Site", "Pitch", "Ops"].map((g) => `<option>${g}</option>`).join("")}</select></label>
        <label class="p-stack" style="--gap:4px"><span class="p-label">Phase</span><select class="p-select" data-f="phase"><option value="">Any</option>${["P0", "P1", "P2", "P3"].map((g) => `<option>${g}</option>`).join("")}</select></label>
        <label class="p-stack" style="--gap:4px;flex:1;min-width:200px"><span class="p-label">Search</span><input class="p-input" data-f="q" placeholder="e.g. anchoring, receipt, STOP"></label>
        <label class="p-switch"><input type="checkbox" data-f="guard"> Only the ones that need a guardrail</label>
      </div>
      <p class="p-small p-muted" data-count aria-live="polite"></p>
      <div class="p-table-wrap"><table class="p-table"><thead><tr><th>#</th><th>Principle</th><th>In plain words</th><th>How EVRA uses it</th><th>Where · when</th><th>Ideas</th></tr></thead><tbody data-rows></tbody></table></div>`;
    const draw = () => {
      const q = state.q.toLowerCase();
      const rows = PLAN.principles.filter((p) => (!state.group || p.group === state.group) && (!state.where || p.where.includes(state.where)) && (!state.phase || p.where.includes(state.phase)) && (!state.guard || p.guard) && (!q || `${p.name} ${p.plain} ${p.use}`.toLowerCase().includes(q)));
      root.querySelector("[data-count]").textContent = `${rows.length} of ${PLAN.principles.length} principles`;
      root.querySelector("[data-rows]").innerHTML = rows.map((p) => `
        <tr id="principle-${p.n}">
          <td class="p-num">${p.n}</td>
          <td><strong>${P.esc(p.name)}</strong>${p.guard ? ' <span class="p-badge p-badge--warn">guard</span>' : ""}<br><span class="p-tiny p-muted">${p.group}</span></td>
          <td>${P.esc(p.plain)}</td>
          <td>${P.esc(p.use)}</td>
          <td class="p-small">${P.esc(p.where)}</td>
          <td>${ideasFor(p.name).slice(0, 6).map((i) => P.ideaTag(i.id)).join(" ") || '<span class="p-tiny p-muted">reference only</span>'}</td>
        </tr>`).join("");
      P.syncIdeaTags();
    };
    root.querySelectorAll("[data-f]").forEach((el) => el.addEventListener(el.type === "checkbox" ? "change" : "input", () => {
      state[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value;
      draw();
    }));
    draw();
    flashHash("principle");
  }

  if (kind === "cases") {
    const root = P.mount({ page: "cases", title: "52 case studies", lead: "Every growth.design case study, the lesson in our own words, and the EVRA change it suggests. Titles open the original on growth.design." });
    const state = { type: "", task: "", q: "" };
    root.innerHTML = `
      <div class="p-card p-row" style="--gap:12px;margin-bottom:14px">
        <label class="p-stack" style="--gap:4px"><span class="p-label">Type</span><select class="p-select" data-f="type"><option value="">All</option>${[...new Set(PLAN.cases.map((c) => c.type))].map((t) => `<option>${P.esc(t)}</option>`).join("")}</select></label>
        <label class="p-stack" style="--gap:4px"><span class="p-label">Task</span><select class="p-select" data-f="task"><option value="">All</option>${Object.keys(PLAN.tasks).map((t) => `<option value="${t}">${t}. ${P.esc(PLAN.tasks[t].title)}</option>`).join("")}</select></label>
        <label class="p-stack" style="--gap:4px;flex:1;min-width:200px"><span class="p-label">Search</span><input class="p-input" data-f="q" placeholder="e.g. Duolingo, scarcity, offboarding"></label>
      </div>
      <p class="p-small p-muted" data-count aria-live="polite"></p>
      <div class="p-table-wrap"><table class="p-table"><thead><tr><th>#</th><th>Case study</th><th>What it teaches</th><th>EVRA change</th><th>Task</th></tr></thead><tbody data-rows></tbody></table></div>`;
    const draw = () => {
      const q = state.q.toLowerCase();
      const rows = PLAN.cases.filter((c) => (!state.type || c.type === state.type) && (!state.task || c.tasks.includes(state.task)) && (!q || `${c.title} ${c.teaches} ${c.change}`.toLowerCase().includes(q)));
      root.querySelector("[data-count]").textContent = `${rows.length} of ${PLAN.cases.length} case studies`;
      root.querySelector("[data-rows]").innerHTML = rows.map((c) => `
        <tr id="case-${c.n}">
          <td class="p-num">${c.n}</td>
          <td><a href="https://growth.design/case-studies/${CASE_SLUGS[c.n]}" target="_blank" rel="noopener">${P.esc(c.title)}</a><br><span class="p-tiny p-muted">${P.esc(c.type)}</span></td>
          <td>${P.esc(c.teaches)}</td>
          <td>${P.esc(c.change)}</td>
          <td><div class="p-row" style="--gap:4px">${c.tasks.map(taskLink).join("")}${c.partFive ? '<a class="p-chip" href="guardrails.html">guardrail</a>' : ""}</div></td>
        </tr>`).join("");
    };
    root.querySelectorAll("[data-f]").forEach((el) => el.addEventListener("input", () => {
      state[el.dataset.f] = el.value;
      draw();
    }));
    draw();
    flashHash("case");
  }

  if (kind === "guardrails") {
    const root = P.mount({ page: "guardrails", title: "Guardrails: what EVRA never does", lead: "From the plan's Part 5. A change that breaks one of these doesn't ship. Each rule links to the case studies behind it and to where the prototype shows it." });
    root.innerHTML = `<div class="p-stack" style="--gap:12px">${PLAN.guardrails.map((g) => `
      <section class="p-card p-stack" style="--gap:6px" id="guard-${g.n}">
        <div class="p-spread"><h3>${g.n}. ${P.esc(g.rule)}</h3>${g.cases.length ? `<span class="p-small p-muted">Case studies ${g.cases.map(caseLink).join(", ")}</span>` : ""}</div>
        ${g.detail ? `<p class="p-small">${P.esc(g.detail)}</p>` : ""}
        <div class="p-row p-small" style="--gap:6px"><span class="p-muted">Seen in:</span>${(GUARD_SEEN[g.n] || []).map(([page, idea]) => idea ? `<a class="p-chip" href="${page}#idea-${idea}">${page.replace(".html", "")} · ${idea}</a>` : `<span class="p-chip">every screen</span>`).join("")}</div>
      </section>`).join("")}</div>`;
    flashHash("guard");
  }
})();
