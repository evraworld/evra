# EVRA master prototype: the core contract

Standalone static prototype (plain HTML, CSS and classic scripts, no build, no network, made-up data). It never touches the EVRA app. Two labs share one core:

- `mobile.html`: phone emulators. X app as the creator, X app as the brand, and the EVRA app.
- `web.html`: browser windows. X on the web, and the EVRA web app.
- `index.html`: the docs hub, which explains everything, shows plan coverage and exports feedback.

Run it with the `master-proto` preview (http-server on port 4174, caching off), or open `index.html` directly. The labs take deep links: `mobile.html#state=awaiting_lock`, `web.html#step=14` (the main story up to step 14), `mobile.html#route=brand/approvals`, and `#run=e2e` to play the whole story. Several can be combined with `&`.

Every page loads, in order: `core/ev.css`, then the scripts `core/data.js`, `core/copy.js`, `core/plans.js`, `core/core.js`, `core/engine.js`, `core/scenarios.js`, then the renderers (`x/xapp.js`, `app/shell.js`, `app/creator.js`, `app/request.js`, `app/brand.js`, `app/ops.js`, `app/public.js`), then `core/lab.js`. Everything hangs off `window.EV`.

## Rules for every renderer
- A renderer is a function `(ctx) => html string`. Escape anything dynamic with `EV.esc`. Never `fetch` and never use external assets.
- User-facing copy uses `EV.t(id, vars)`, so every string has a copy ID the founders can point at. Add your own strings with `EV.copy.add({ "id": "text with {vars}" })` in your own file. Prefix with your area: `x.`, `app.c.`, `app.b.`, `app.o.`, `pub.`.
- No crypto words in user copy: crypto, blockchain, wallet, token, stablecoin, USDC, or chain names. Only ops screens and the "Under the hood" docs may name them.
- Every screen shows plan tags with `EV.tag("G4.1")` (ids from `core/plans.js`). A click opens that plan item in the docs panel.
- Layout adapts by frame width with container queries (`.ev-frame` is the container: `phone` is about 390px, `web` about 1100px). One renderer serves both labs.

## API (`window.EV`)
| Call | What it does |
| --- | --- |
| `EV.DATA` | The cast, the deal, links, fixtures (`core/data.js`) |
| `EV.esc(s)`, `EV.money(cents, "INR"\|"AED"\|"USD", exact?)`, `EV.initials(name)`, `EV.when(day, minutes)` | Helpers |
| `EV.t(id, vars)`, `EV.copy.add(dict)`, `EV.copy.raw(id)`, `EV.copy.ids()` | Copy registry |
| `EV.state()` | Current state, read-only (shape below) |
| `EV.dispatch(event)` | Runs the engine, saves, and notifies `state` listeners |
| `EV.on(name, fn)` | Events: `state`, `settings`, `inspect`, `feedback`, `route`, `step` |
| `EV.settings()`, `EV.setSetting(k, v)` | `D1` (website headline: `chase`, `approval` or `autopilot`), `D8` (split consent), `D9` (example offer), `D10` (unlock modules), `D11` (Founding cap is real), `speed`, `tags` |
| `EV.link(id)` | `lock` or `paid`: `{ id, url, token, site, title, desc, opensWith, oneTime, expires, payload, route }` |
| `EV.screens.register(id, def)` | Register a screen. `def = { title, group: "creator"\|"brand"\|"ops"\|"public", icon, nav, render(ctx), mount?(root, ctx), docs }` |
| `EV.docs.register(id, doc)`, `EV.docs.get(id)` | `doc = { title, body (html), plan: [ids], rules: [strings], under?: html }` |
| `EV.plans.get(id)`, `EV.tag(id)` | Plan items from all three plans, and the clickable chip |
| `EV.inspect({ kind, id })` | Open the inspector. Kinds: `message`, `link`, `screen`, `copy` |
| `EV.openLink(id, { from })` | Open a link page in the right frame. `from` is `x-creator`, `x-brand` or `app` |
| `EV.go(route)` | Navigate the EVRA app emulator, e.g. `"creator/home"`, `"brand/approvals"`, `"public/lock"` |

`ctx` passed to `render` and `mount`: `{ state, settings, frame: "phone"|"web", role: "creator"|"brand"|"ops", route, go, dispatch, t, money, esc, tag, inspect, openLink }`.

## Engine events (`EV.dispatch`)
- `{ t: "dm", who: "creator"|"brand", text }`: the person sends a DM. Chips send their text the same way.
- `{ t: "web", a, data }`. Lock page: `lock_open`, `lock_code_sent {email}`, `lock_code_ok`, `lock_method {method}`, `lock_locked`. Get-paid page: `paid_open`, `paid_x_signin`, `paid_link_account`, `paid_bank_saved {label}`, `paid_received`, `paid_brand_answer {answer}`, `referral_copied {edited}`.
- Dashboard actions (the channel bridge works both ways): `brand_approve`, `brand_changes {note}` and `post_submitted {url}`, all sent as `{ t: "web", a, data }`.
- `{ t: "time", days }`: time passes. This drives ignored offers, pauses and the post deadline.

## Screen groups and roles
- `creator`, `brand`, `ops`: the EVRA app for each role. Routes look like `creator/home`.
- `site`: the evra.world website (home, for creators, for brands, pricing, compare, waitlist, referral, trust, Pay Index, academy, Founding Creators, the four free tools, share images, 404). Routes look like `site/home`; it shows in the EVRA emulator under the "site" role.
- `public`: pages opened from a DM link or a shared link (`public/lock`, `public/paid`, `public/kit`, `public/invite`, `public/receipt`). The lab opens these in an in-app browser sheet (phone) or a browser tab (web). They must work standalone, with no app nav.
- Screen def extras: `section` groups the side nav; `tab` (1 to 4) puts the screen on the phone tab bar; `short` is the tab label; `locked(ctx)` returns a reason string to lock the screen (decision 10); `nav: false` hides it from the nav.
- `{ t: "track", name, data }`: log an analytics event only, e.g. `waitlist_join`.

## State shape
```
{ day, time, settings,
  creator: { stage, consent, followups, stopped, paused, ignored, declines, offersThisWeek,
             setup: { niches, minCents, avoid, done }, bank, linked, payouts, firstPayout },
  brand:   { stage, consent, signedIn, email, brief, stopped },
  deal:    { stage, offerCents, amountCents, feeCents, postUrl, changesNote, receipt, refunded },
  links:   { lock: { sent, opened, used }, paid: { sent, opened, used } },
  threads: { creator: [msg], brand: [msg] },
  log: [{ name, data, day, time }] }
msg = { id, from: "bot"|"creator"|"brand"|"system", text, tpl, link, chips, day, time }
```
`creator.stage`: `new`, `consent_asked`, `q1`, `q2`, `q3`, `follow_ask`, `active`.
`brand.stage`: `new`, `consent_asked`, `brief_ask`, `brief_review`, `active`.
`deal.stage`: `none`, `offered`, `countered`, `brand_agreed`, `agreed`, `locked`, `posted`, `changes`, `approved`, `paid`, `declined`, `refunded`.

## Payment plans, the likes goal and the MVP's money rules (engine v4)
- **How the brand pays** comes from the brief text (`EV.engine.parseTerms`): `approval` (all when the brand approves, the default), `upfront` ("30% upfront": released to the creator at lock) or `kpi` ("half if the Reel hits 3,000 likes in 14 days": released when the likes goal is met). `D.briefs.approval|upfront|kpi` are the three sample briefs; `D.pay` holds the defaults.
- **Parts.** At agreement the amount is split into `deal.milestones` (the MVP's term-sheet milestones): `{ key: "upfront"|"approval"|"kpi"|"kill"|"settled", trigger: "lock"|"approve"|"kpi"|"cancel"|"arbiter", cents, status: "pending"|"released"|"collected"|"refunded", via, day, time }`. Released parts are the creator's; she collects them on the get-paid page. `EV.engine.collectable(s)` = cents released and not yet collected. Every release logs `payout_released {part, cents, via}` and re-arms `links.paid` (`sent: true, opened: false, used: false`), so each payout has its own link visit and its own receipt in `deal.receipts [{ no, cents, day, time }]` (`EVR-2026-0001`, then `EVR-2026-0001-2`).
- **The post.** `deal.postedDay`, and `deal.liveCheck { live, label }`: EVRA's worker checked the post is live with the paid-partnership label (the MVP's final payment needs that). Log: `live_check`.
- **The likes goal** (`deal.kpi`): `{ metric: "likes", target, days, startDay, endDay, value, prev, half, checks: [{ day, time, value }], status: "watching"|"review"|"hit"|"missed"|"frozen" (dispute open)|"closed" (deal ended early), attestation }`. The worker's readings arrive as `{ t: "metric", likes }`. One DM at halfway. A jump over 60% of the goal between two checks goes to `review` (a person decides: `ops_kpi_clear` or `ops_kpi_reject`). At the goal, the oracle signs `attestation { deal, part, metric, value, target, post, observed, signer, sig }` and the `kpi` part is released. At `endDay` without the goal, the part and its fee go back to the brand. Log: `kpi_checked`, `kpi_flagged`, `kpi_cleared`, `kpi_rejected`, `kpi_hit`, `kpi_missed`.
- **The MVP's rules.** Review window: a delivered post with no brand reply for `D.deal.reviewDays` (5) days is approved automatically (`deal.approvedVia = "auto"`; also `"dm"` or `"web"`). Kill fee: before the post the brand can reply `CANCEL DEAL` (plain `CANCEL` is still STOP) or use `brand_cancel`; the creator keeps `D.deal.killFeePct` (25%) of what was still locked (`deal.killCents`; the brand gets `deal.backCents` back, fee included). Disputes: after the post either side replies `DISPUTE` (or `brand_dispute` / `creator_dispute`); the money freezes (`deal.dispute { by, status, creatorPct }`) until ops sends `ops_resolve { creatorPct }` (`deal.settleCents`).
- New deal stages: `cancelled`, `disputed`, `settled`. New web actions: `brand_cancel`, `brand_dispute`, `creator_dispute`, `ops_resolve {creatorPct}`, `ops_kpi_clear`, `ops_kpi_reject`. New event: `{ t: "metric", likes }`.
- **Stories.** `EV.scenarios.STORIES` holds the three full stories (`approval` = MAIN, `upfront`, `kpi`); `S.story(id)`, `S.storyOf(steps)`. Presets carry a `group` for the state menu.

## Engine v5 and the shared kit (31 Oct 2026): the founder's one-medium direction
The product rules behind v5:
- **Stay where the person is:** setup, deals and updates happen in the medium the person uses (X or the app). Nothing sends X users to the app, or app users to X.
- **One Evra** (never "your agent") with two contexts per person: **Chats** (every message, every channel) and **Always remember** (the must-follow facts, each with a source; Evra asks before saving).
- **Short one-job links** on EVRA's own subdomains.
- **Tap instead of type** (Appllama's patterns).
- **Boardy-style voice:**
  - the match and why it fits;
  - ask, then report;
  - "a quick yes or no is perfect";
  - day-of briefings;
  - honest limits.
- **The website is parked:** no site role in the labs; the `site/*` screens are unlisted.
- **Ops** is for EVRA's owners and developers only, and never chats with Evra.

### Engine v5 changes
- **Channels.** Every message has `ch: "x"|"app"`. `{ t: "dm", who, text, ch: "app" }` is a message typed in the app's Evra tab. `creator.lastCh`/`brand.lastCh` decide where Evra answers and where bounties go. The X app shows only X messages; the app's Evra tab shows everything, tagged.
- **Link pages.** `EV.LINKS` maps each id to the person it's for and its job:
  - `setup`, `brief` and `notify` live on `pick.`;
  - `instagram` and `match` live on `connections.`;
  - `offer`, `review`, `goal` and `bounty` live on `deals.`;
  - `lock`, `paid` and `receipt` live on `payments.`.

  `EV.link(id)` adds `who`, `job` and `time`. Any bot message with a link marks `s.links[id].sent`.
- **Tap pages.** The setup question carries the `setup` card. `setup_saved {niches, makes, minCents, avoid, ch}` sets her up, and the chat repeats the picks (`c.setupPicked`). The brand's brief question carries the `brief` card; `brief_saved {text, offerCents, work, terms, ch}` saves it. Typing still works.
- **App setup.** `app_join {who}` (consent given in the app), then `setup_saved` / `notify_saved {notify, freq, ch}`.
- **Instagram.** A chat message about her Instagram with a number (intent `igclaim`) gets the `instagram` card. `ig_connected {followers, show}` stores `creator.ig`; the checked count replaces the claim, kindly (`c.igDiff`). `ig_show {show}` toggles it. `ig_changed {followers}` is the worker noticing a change: Evra asks (`c.notice`), then offers to save the answer (`c.memConfirm` → `c.memSaved`).
- **The match.** After the brief echo comes `b.match` (Instagram checked) or `b.matchNoIg`, with the `match` card. GO (or `match_go` on the card) sends the offer.
- **The offer.** It now carries a "why you" line and the `offer` card. The card's buttons are `offer_yes`, `offer_counter` and `offer_no`.
- **Plans.** `terms {plan, upfrontPct, kpiPct, kpi{metric: likes|views|impressions, target, days}}` comes from `EV.engine.terms()` and can mix parts: upfront + approval + goal (`c.plan.mix`). Any upfront part is released at lock. Worker readings are `{ t: "metric", value }` (`likes` still works). The defaults (`D.pay`) are half upfront and a 20,000-views goal.
- **Bounties.** `bounty_post` sends `D.bounty` (with the `bounty` card) only to creators with `notify.bounties`, on `lastCh`; otherwise it adds `s.notSentBounty`. Replies: I'M IN (`bounty_join`), MORE LIKE THIS, FEWER, STOP BOUNTIES (which isn't STOP).
- **Memory.** `creator.memory`/`brand.memory` hold `[{id, text, src, day, time}]`. Setup seeds them. Edit them with `mem_add {who, text}` and `mem_del {who, id}`.
- **Nudges.** A day without the lock sends `b.lockNudge` (with the lock card) and `c.waitLock`. The evening before the deadline, or the day itself, sends `c.postEve`/`c.postDay` (the time zone is in `D.deal.postBy`). The day before auto-approval sends `b.reviewDay` (with the review card). A creator over the weekly cap gets `c.capNote`; setup also sends one anonymized lesson (`c.insight`).
- **Stories and presets.** Presets point at named checkpoints (`upto(MAIN, "locked")`) instead of step counts.
  - MAIN: tap setup → Instagram proof → match → offer → lock (X sign-in) → the night before → post → approve → collect.
  - UPFRONT: half upfront via the brief page.
  - KPI: half at 20,000 views via the brief page.
  - New groups: Setting up (app_signup, brand_app), Evra's voice (bounties, notice, memory_saved), plus lock_nudge, post_eve and review_day.

### The kit (`core/kit.js`, loaded after `core/under.js`)
- **Pieces:** `EV.evi(size)` (Evra's face), `EV.kit.progress/q/options/chips/ruler/next/done/facts/notes/info/pill`, `linkTop(who)`, `edge(kind, who)`, `previewBar(id)`/`preview(id)` (the lab-only edge-state switch), `planBar(parts)`, `partsFromTerms(terms, cents)`, `ring`, `spark`, and `card(L)` (one link-card design for X and the app).
- **Wizard:** `wizard(def)` handles one question per screen and keeps its place. `ctx.kitStep` previews a step in the hub.
- **Chat:** `chat.html/mount(ctx, who)` is Evra in the app.
- **Memory:** `memory.html/mount(ctx, who)` shows Always remember and Chats.
- **Styles:** `.k-*` in `core/ev.css`.
