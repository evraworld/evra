// The brand side of the EVRA app: Glow Co.'s workspace, drawn live from the story state.
// Home starts from the jobs to do (G6.7); Approvals is the web twin of replying APPROVE, CHANGES or DISPUTE in the
// X DM (DB2). Engine v4 releases the locked money in parts (deal.milestones): at the lock, on approval, at a likes goal
// (deal.kpi), or split when a deal ends early (kill fee, dispute). Briefs pick how Glow pays; Home, Approvals, Campaigns
// and Money show it part by part. Terms, Challenges and the brand profile (on Team) mirror the MVP in madeline/.
// Things the story doesn't model (other creators, the vetting report, stores, the team, challenges, term edits and the
// profile) are fixtures or local state below.
window.EV = window.EV || {};
(function () {
  "use strict";
  const D = EV.DATA;
  const esc = EV.esc;
  const T = (id, vars) => esc(EV.t(id, vars)); // copy is plain text, so escaping the result escapes every var too
  const aed = (c) => EV.money(c, "AED");
  const fromAed = (a) => Math.round((a * 100) / EV.RATES.AED); // Glow thinks in dirhams; money is US cents
  const toAed = (c) => Math.round((c / 100) * EV.RATES.AED); // whole dirhams, for form fields
  const dh = (n) => aed(fromAed(n)); // whole dirhams, formatted like every other amount
  const fee = (c) => Math.floor((c * D.deal.feePct) / 100); // the engine's rule: 5%, rounded down
  const withFee = (c) => c + fee(c);
  const pad = (n) => String(n).padStart(4, "0");
  const nf = (n) => Number(n || 0).toLocaleString("en-US");
  const cap1 = (str) => str.charAt(0).toUpperCase() + str.slice(1);
  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const SARA = D.creator;

  // ---------------- copy: every brand-facing string, by ID ----------------
  EV.copy.add({
    "app.b.nav.home": "Home",
    "app.b.nav.approvals": "Approvals",
    "app.b.nav.briefs": "Briefs",
    "app.b.nav.creators": "Creators",
    "app.b.nav.campaigns": "Campaigns",
    "app.b.nav.challenges": "Challenges",
    "app.b.nav.terms": "Terms",
    "app.b.nav.money": "Money",
    "app.b.nav.attribution": "Attribution",
    "app.b.nav.team": "Team",
    "app.b.nav.emails": "Emails",
    "app.b.sec.today": "Today",
    "app.b.sec.find": "Find creators",
    "app.b.sec.run": "Run",
    "app.b.sec.workspace": "Workspace",

    // The money words (U2: plus On hold with its reason) and the one quote (B2)
    "app.b.word.offer": "Offer",
    "app.b.word.agreed": "Agreed",
    "app.b.word.locked": "Locked",
    "app.b.word.delivered": "Delivered",
    "app.b.word.hold": "On hold",
    "app.b.word.paid": "Paid",
    "app.b.word.refunded": "Refunded",
    "app.b.word.cancelled": "Cancelled",
    "app.b.steps": "Deal progress",
    "app.b.q.label": "One quote",
    "app.b.q.price": "{first}'s price",
    "app.b.q.offer": "Your offer per creator",
    "app.b.q.fee": "EVRA fee (5%)",
    "app.b.q.total": "You pay",
    "app.b.q.only": "EVRA's 5% is charged on each part only when it's released to the creator. Nothing else is added.",
    "app.b.q.about": "AED is about: the deal is fixed in US dollars ({usd}).",

    // How Glow pays: the brief picks the plan, and the locked money is released in parts
    "app.b.plan.approval": "all when you approve the post",
    "app.b.plan.upfront": "{upPct}% upfront when you lock, the rest when you approve",
    "app.b.plan.mix": "{upPct}% upfront when you lock, {approvalPct}% when you approve, {goalPct}% if the Reel reaches {target} {metric} within {days} days",
    "app.b.plan.kpi": "{approvalPct}% when you approve, {goalPct}% if the Reel reaches {target} {metric} within {days} days",
    "app.b.sched.t": "How it's paid out",
    "app.b.part.upfront": "Upfront, released when you lock",
    "app.b.part.approval": "Released when you approve the post",
    "app.b.part.kpi": "Released if the Reel reaches {target} {metric} within {days} days",
    "app.b.part.kill": "Kill fee, kept by {first} after you cancelled",
    "app.b.part.settled": "{first}'s share after the dispute",
    "app.b.part.pct": "{pct}% of the price",
    "app.b.sched.missed": "If the goal is missed, {goalTotal} (that part and its fee) comes back to you. EVRA checks the {metric} every 6 hours, from the platform, never from the creator.",
    "app.b.kpi.after": "{days} days after the post",
    "app.b.goal.meter": "{likes} of {target} {metric}",
    "app.b.goal.aria": "Progress toward the goal",
    "app.b.goal.last": "Last check {when}. EVRA checks every 6 hours.",
    "app.b.goal.none": "No check yet: the count started when {first} posted.",
    "app.b.goal.end": "Deadline: {kpiEnd}.",
    "app.b.goal.s.watching": "Counting",
    "app.b.goal.s.review": "Held for a person",
    "app.b.goal.s.hit": "Goal met",
    "app.b.goal.s.missed": "Goal missed",

    // Home
    "app.b.home.h1": "Hello, {contact}",
    "app.b.home.lead": "One next step at a time. Every amount includes EVRA's 5%.",
    "app.b.home.jobs1": "1 job for you",
    "app.b.home.jobsN": "{n} jobs for you",
    "app.b.home.money": "This deal's money",
    "app.b.home.noDeal": "No deal yet. Here's what each creator costs at your offer.",
    "app.b.job.approve.t": "Approve {first}'s post (1)",
    "app.b.job.approve.why": "{first} posted {work}, and EVRA checked it's live with the paid-partnership label. Approving releases {due} to her; asking for changes keeps the money locked.",
    "app.b.job.approve.btn": "Review the post",
    "app.b.job.dispute.t": "Dispute open: the money is on hold",
    "app.b.job.dispute.why": "{total} stays locked while a person at EVRA looks at the brief, the post and both chats. You'll hear back within 2 working days.",
    "app.b.job.dispute.btn": "See the dispute",
    "app.b.job.lock.t": "Lock the payment",
    "app.b.job.lock.why": "{first} agreed to {amount} for {work}. Lock {total} so she can start. How you pay: {plan}. Anything still locked comes back to you if she doesn't post by {postBy}.",
    "app.b.job.lock.btn": "Lock {total}",
    "app.b.job.counter.t": "Answer {first}'s counter",
    "app.b.job.counter.why": "{first} asked for {amount}, her rate card for {work}. A quick yes or no to Evra is perfect.",
    "app.b.job.counter.btn": "Answer Evra",
    "app.b.job.go.t": "Send your offer",
    "app.b.job.go.why": "Evra matched your brief with {first}. Say send and Evra makes her the offer, or edit the brief first.",
    "app.b.job.go.btn": "Send {first} your offer",
    "app.b.job.goal.t": "Goal: {likes} of {target} {metric}",
    "app.b.job.goal.why": "{goal} is held for {first} until the Reel reaches {target} {metric}. {left} more by {kpiEnd} releases it; otherwise it comes back to you.",
    "app.b.job.goal.btn": "See the campaign",
    "app.b.job.review.t": "Goal held for a person",
    "app.b.job.review.why": "The {metric} jumped from {prev} to {likes} in one check, which can mean they were bought. A person at EVRA checks them before anything is released. Nothing for you to do.",
    "app.b.job.review.btn": "See the campaign",
    "app.b.job.making.t": "{first} is making the post",
    "app.b.job.making.why": "Due {postBy}. If you need to stop, you can cancel before she posts; she keeps the {killPct}% kill fee on what's still locked.",
    "app.b.job.making.btn": "Cancel the deal",
    "app.b.job.auto.t": "Approved automatically",
    "app.b.job.auto.why": "No reply within {reviewDays} days, so {first}'s post was approved automatically, as you agreed when you locked. {due} was released to her.",
    "app.b.job.auto.btn": "Open Approvals",
    "app.b.job.hit.t": "Goal met",
    "app.b.job.hit.why": "{first}'s Reel reached {target} {metric} ({likes} at the last check), so EVRA released the other {goal} to her, as agreed.",
    "app.b.job.hit.btn": "Open Money",
    "app.b.job.missed.t": "Goal missed: money back",
    "app.b.job.missed.why": "The Reel got {likes} {metric} by {kpiEnd}, short of {target}. {goalTotal}, that part and its fee, is back with you. What {first} was paid on approval stays hers.",
    "app.b.job.missed.btn": "Open Money",
    "app.b.job.cancelled.t": "Deal cancelled: kill fee paid",
    "app.b.job.cancelled.why": "You cancelled before the post. As agreed, {first} keeps the {killPct}% kill fee ({kill}), and {back} is back with you.",
    "app.b.job.cancelled.btn": "Open Money",
    "app.b.job.settled.t": "Dispute settled {pct}/{rest}",
    "app.b.job.settled.why": "A person at EVRA split what was locked: {first} receives {pct}% ({settle}), and {back} is back with you, fee included.",
    "app.b.job.settled.btn": "Open Money",
    "app.b.job.receipt.t": "Get the receipt and invoice",
    "app.b.job.receipt.why": "{first} was paid {paidNow}. Receipt {receipt} and the invoice for EVRA's fee are ready.",
    "app.b.job.receipt.btn": "Open Money",
    "app.b.job.refund.t": "See the refund",
    "app.b.job.refund.why": "{first} didn't post by {postBy}, so {back} is back with you. Receipt {receipt}.",
    "app.b.job.refund.btn": "Open Money",
    "app.b.job.passed.t": "Try other creators",
    "app.b.job.passed.why": "{first} passed, so nothing was agreed and nothing was charged. Your other matches are ready.",
    "app.b.job.passed.btn": "See your matches",
    "app.b.job.launch.t": "Launch with 5 creators",
    "app.b.job.launch.why": "Post one brief and invite your top 5 matches. Nothing is charged until a creator says yes and you lock their payment.",
    "app.b.job.launch.btn": "Start a brief",
    // Cancel before the post: the MVP's kill fee, worked out before the confirm
    "app.b.cx.t": "Cancel the deal?",
    "app.b.cx.why": "{first} hasn't posted, so you can still cancel. As agreed when you locked, she keeps the {killPct}% kill fee on what's still locked: {killNow}, plus EVRA's 5% on it ({killFeeNow}). {backNow} comes back to you. This can't be undone.",
    "app.b.cx.yes": "Yes, cancel the deal",
    "app.b.cx.no": "Keep the deal",

    // One line on what's happening, when nothing waits on Glow
    "app.b.st.new": "Glow Co. hasn't talked to Evra yet. Brief creators here, or message Evra on X.",
    "app.b.st.consent_asked": "Evra asked for your yes. Glow Co.'s EVRA account is made when you say it.",
    "app.b.st.brief_ask": "Evra is waiting for your brief: the product, the work, the budget and the kind of creator.",
    "app.b.st.brief_review": "Evra matched your brief. Send the offer when you're happy with it.",
    "app.b.st.queued": "Your brief is kept: no matching creator is taking offers right now. It goes out as soon as one is.",
    "app.b.st.none": "No deal right now. Start a brief to find creators.",
    "app.b.st.offered": "Your offer of {amount} is with {first}. She answers COUNTER, YES or NO.",
    "app.b.st.countered": "{first} countered at {amount}. Your answer is next.",
    "app.b.st.brand_agreed": "You said yes to {amount}. Waiting for {first} to confirm.",
    "app.b.st.agreed": "Agreed at {amount}. Lock the payment so {first} can start.",
    "app.b.st.locked": "Locked. {first} is making the post, due {postBy}.",
    "app.b.st.upfront": "{upfront} went to {first} when you locked; the rest waits for your approval.",
    "app.b.st.posted": "Delivered. {first}'s post is waiting for your approval.",
    "app.b.st.changes": "{first} is editing her post after your note: “{note}”. The money stays locked.",
    "app.b.st.approved": "Approved. {first} is collecting {collect}; your receipt comes when she does.",
    "app.b.st.paid": "Paid. {first} collected {paidNow}. Receipt {receipt}.",
    "app.b.st.declined": "{first} passed, so nothing was agreed and nothing was charged.",
    "app.b.st.refunded": "No post by {postBy}, so {back} is back with you. Receipt {receipt}.",
    "app.b.st.cancelled": "Cancelled before the post. {first} keeps the {killPct}% kill fee ({kill}); {back} is back with you.",
    "app.b.st.disputed": "On hold: a dispute is open, and the money stays locked until a person at EVRA decides.",
    "app.b.st.settled": "Settled {pct}/{rest}. {first} receives {settle}; {back} is back with you.",
    "app.b.st.goal.watching": "{goal} is still held for the goal: {likes} of {target} {metric} so far, until {kpiEnd}.",
    "app.b.st.goal.review": "The goal is held for a person at EVRA: the {metric} jumped too fast to trust yet.",
    "app.b.st.goal.hit": "The goal was met, so EVRA released the other {goal}.",
    "app.b.st.goal.missed": "The goal was missed, so {goalTotal} came back to you.",
    "app.b.st.creatorStop": "{first} told Evra to stop messaging her. The deal still runs: she posts and collects on her own pages.",
    "app.b.st.brandStop": "You told Evra to stop messaging Glow Co. Locked money stays protected. Say START to Evra to come back.",

    // Approvals (DB2)
    "app.b.ap.h1": "Approvals",
    "app.b.ap.lead": "Posts waiting for your yes, and everything you've already approved.",
    "app.b.ap.bridgeT": "Same as telling Evra",
    "app.b.ap.bridge": "Approve here, or tell Evra APPROVE on X or in the app. The same goes for CHANGES with your note, and DISPUTE. Whichever you do first counts, and the money moves once.",
    "app.b.ap.queue": "Waiting for you ({n})",
    "app.b.ap.what": "{work} · {title}",
    "app.b.ap.link": "Post link",
    "app.b.ap.when": "Delivered {when}",
    "app.b.ap.window": "Approve within {reviewDays} days, or it's approved automatically.",
    "app.b.ap.left1": "1 day left, until {date}.",
    "app.b.ap.leftN": "{n} days left, until {date}.",
    "app.b.ap.checkT": "EVRA's live-post check",
    "app.b.ap.live": "Live",
    "app.b.ap.notLive": "Not live",
    "app.b.ap.label": "Paid-partnership label on",
    "app.b.ap.noLabel": "No paid-partnership label",
    "app.b.ap.checked": "Checked {when}",
    "app.b.ap.releaseT": "What approving releases",
    "app.b.ap.now": "Now: {due} to {first}. EVRA's 5% on it is charged only now.",
    "app.b.ap.upDone": "Already released when you locked: {upfront} upfront.",
    "app.b.ap.held": "Still held for the goal: {goal}. It's released if the Reel reaches {target} {metric} by {kpiEnd}; otherwise it comes back to you.",
    "app.b.ap.rounds": "Changes: {used} of 1 round used",
    "app.b.ap.approve": "Approve and release {due}",
    "app.b.ap.ask": "Ask for changes",
    "app.b.ap.dispute": "Dispute",
    "app.b.ap.limit": "You've used the one round of changes on this deal. Approve it, or dispute it and a person at EVRA decides.",
    "app.b.ap.noteLabel": "What should {first} change?",
    "app.b.ap.noteHint": "{first} gets your note word for word. For example: show the texture closer.",
    "app.b.ap.noteEmpty": "Write what to change, so {first} knows what to fix.",
    "app.b.ap.send": "Send the note",
    "app.b.ap.cancel": "Cancel",
    "app.b.ap.dispT": "Open a dispute",
    "app.b.ap.dispWhy": "The money stays locked while a person at EVRA looks at the brief, the post and both chats. You'll hear back within 2 working days, and {first} is told a dispute is open.",
    "app.b.ap.dispLabel": "What went wrong?",
    "app.b.ap.dispHint": "A sentence or two for the person at EVRA who decides.",
    "app.b.ap.dispErr": "Explain what went wrong in a sentence or two.",
    "app.b.ap.dispSend": "Open the dispute",
    "app.b.ap.openT": "Dispute open",
    "app.b.ap.openWhy": "Opened by {by}, {when}. {total} stays locked while a person at EVRA looks at the brief, the post and both chats. You'll hear back within 2 working days.",
    "app.b.ap.by.brand": "you",
    "app.b.ap.by.creator": "{first}",
    "app.b.ap.waitT": "Waiting for {first}'s new link",
    "app.b.ap.waitWhy": "You asked: “{note}”. The money stays locked until you approve.",
    "app.b.ap.empty": "Nothing waiting. A post shows here as soon as {first} sends her link.",
    "app.b.ap.emptyLock": "{first} posts once the payment is locked.",
    "app.b.ap.emptyPost": "{first}'s post is due {postBy}.",
    "app.b.ap.done": "Approved, paid and closed",
    "app.b.ap.doneEmpty": "Nothing approved yet. Each approved post stays here with its receipt.",
    "app.b.ap.rowT": "{creator} · {work}",
    "app.b.ap.rowApproved": "Approved {when}. {first} is collecting {collect}; the receipt comes when she does.",
    "app.b.ap.rowAuto": "Approved automatically {when}: no reply within {reviewDays} days, as you agreed when you locked.",
    "app.b.ap.rowPaid": "Paid {when} · Receipt {receipt}",
    "app.b.ap.rowRefund": "Refunded {when} · Receipt {receipt}",
    "app.b.ap.rowCancelled": "Cancelled {when}, before the post. {first} kept the {killPct}% kill fee ({kill}); {back} came back to you.",
    "app.b.ap.rowSettled": "Settled {when}: {first} receives {pct}% ({settle}); {back} came back to you.",
    "app.b.ap.rowGoal": "{goal} is still held for the goal.",
    "app.b.ap.earlier": "Earlier deal with {first}",

    // Toasts (the shell announces them)
    "app.b.toast.approved": "Approved. {first} gets her get-paid link now.",
    "app.b.toast.changes": "Sent your note to {first}. The money stays locked.",
    "app.b.toast.disputed": "Dispute opened. The money stays locked until a person at EVRA decides.",
    "app.b.toast.cancelled": "Cancelled. {first} keeps the kill fee, and the rest is back with you.",
    "app.b.toast.x": "Your chat with Evra is open.",
    "app.b.toast.brief": "Your brief is in Glow Co.'s chat with @evra, ready to send.",
    "app.b.toast.invited": "Invited your top 5.",
    "app.b.toast.chPaid": "Paid {name} {price} in seconds.",

    // Briefs (F9a), with how Glow pays
    "app.b.br.h1": "Brief creators",
    "app.b.br.lead": "Seven quick screens, mostly taps. Evra finds the creators who fit and sends them your offer. Nothing is charged now.",
    "app.b.br.viaX": "A brief can also go to @evra as one DM. Send via X puts this brief in your chat with @evra, ready to send. The bot reads how you'll pay from its words, like “30% upfront” or “half if the Reel hits 3,000 likes in 14 days”.",
    "app.b.br.viaXBtn": "Send via X",
    "app.b.br.dmT": "In X, your brief reads",
    "app.b.br.fromDm": "Starts from the brief you sent @evra: “{text}”",
    "app.b.br.example": "Filled in with Glow Co.'s SPF brief. Change anything.",
    "app.b.br.eg": "SPF 50 daily sunscreen launch",
    "app.b.br.steps": "Brief steps",
    "app.b.br.stepOf": "Step {n} of {total}",
    "app.b.br.step.0": "Product",
    "app.b.br.step.1": "Work",
    "app.b.br.step.2": "Budget",
    "app.b.br.step.3": "Pay",
    "app.b.br.step.4": "Timing",
    "app.b.br.step.5": "Creators",
    "app.b.br.step.6": "Review",
    "app.b.br.q.0": "What are you launching?",
    "app.b.br.q.1": "What should each creator make?",
    "app.b.br.q.2": "What's your budget per creator?",
    "app.b.br.q.3": "How will you pay?",
    "app.b.br.q.4": "When should posts be live?",
    "app.b.br.q.5": "What kind of creator?",
    "app.b.br.q.6": "Review and invite",
    "app.b.br.f.product": "Product or campaign",
    "app.b.br.f.budget": "Budget per creator, in AED",
    "app.b.br.f.postBy": "Post by",
    "app.b.br.f.upPct": "Upfront share",
    "app.b.br.f.upPctOut": "{pct}% upfront",
    "app.b.br.f.target": "Likes goal",
    "app.b.br.f.days": "Days after posting",
    "app.b.br.f.kpiPct": "Share paid at the goal (%)",
    "app.b.br.pay.approval": "All when you approve the post",
    "app.b.br.pay.approvalHint": "Nothing moves until you approve. The usual way.",
    "app.b.br.pay.upfront": "Part upfront, the rest on approval",
    "app.b.br.pay.upfrontHint": "The upfront part goes to the creator the moment you lock, for props or travel. The rest waits for your approval.",
    "app.b.br.pay.kpi": "Part when the Reel reaches a likes goal",
    "app.b.br.pay.kpiHint": "EVRA checks the likes every 6 hours from the platform. If the goal is missed, that part and its fee come back to you.",
    "app.b.br.hint.product": "Creators see this first.",
    "app.b.br.hint.work": "Pick one package. You can ask for more in a later brief.",
    "app.b.br.hint.budget": "Creators like these got {low}–{high} for a Reel in {sample} deals.",
    "app.b.br.hint.postBy": "Today is {today}. Locked money comes back to you if a creator doesn't post by this date.",
    "app.b.br.hint.niches": "Pick one or more niches.",
    "app.b.br.work.reel": "1 Reel",
    "app.b.br.work.pack": "1 Reel + 3 Stories",
    "app.b.br.work.stories": "3 Stories",
    "app.b.br.err.0": "Name the product or campaign.",
    "app.b.br.err.1": "Pick what each creator makes.",
    "app.b.br.err.2": "Enter a whole number of dirhams, for example 1530.",
    "app.b.br.err.4": "Pick a date after today.",
    "app.b.br.err.5": "Pick at least one niche.",
    "app.b.br.err.pay.upPct": "Pick an upfront share from 10% to 50%.",
    "app.b.br.err.pay.target": "Set a likes goal from 100 to 1,000,000, in whole likes.",
    "app.b.br.err.pay.days": "Give the goal 1 to 30 days.",
    "app.b.br.err.pay.kpiPct": "Pay 10% to 90% at the goal.",
    "app.b.br.fixPay": "Fix the payment numbers to see the schedule.",
    "app.b.br.back": "Back",
    "app.b.br.next": "Next",
    "app.b.br.sum.product": "Product",
    "app.b.br.sum.work": "Work",
    "app.b.br.sum.budget": "Budget per creator",
    "app.b.br.sum.pay": "How you'll pay",
    "app.b.br.sum.postBy": "Post by",
    "app.b.br.sum.niches": "Creators",
    "app.b.br.top5": "Your top 5 matches",
    "app.b.br.invite": "Invite the top 5",
    "app.b.br.inviteRules": "Offers reach only creators who allowed offer DMs, at most 3 a week each. No brand can buy priority.",
    "app.b.br.invited": "Invited your top 5. Each sees your offer in X if they allowed offer DMs. Nothing is charged until one says yes and you lock their payment.",
    "app.b.br.again": "Start a new brief",
    "app.b.br.quoteT": "Your quote per creator",
    "app.b.br.sees": "Creators see: {product} · {work} · {amount} · post by {postBy}. They never see EVRA's fee.",
    "app.b.br.nothing": "Nothing is charged now.",
    // The brief as one DM, in the words the bot's parser reads (like D.briefs)
    "app.b.br.dm": "{product}, {work}, {budget}, {plan}, post by {postBy}, {niches} creators",
    "app.b.br.dm.approval": "all on approval",
    "app.b.br.dm.upfront": "{pct}% upfront",
    "app.b.br.dm.kpiHalf": "half on approval and half if the Reel hits {target} likes in {days} days",
    "app.b.br.dm.kpi": "{rest}% on approval and {pct}% if the Reel hits {target} likes in {days} days",

    // Creators (F9b, K4, C7)
    "app.b.cr.h1": "Creators",
    "app.b.cr.lead": "Matches for the SPF launch, each with its reasons. Compare up to 3, and read the vetting report before you offer.",
    "app.b.cr.matches": "Matches for the SPF launch",
    "app.b.cr.basis": "Scored from connected accounts and EVRA's own deal records. You only ever see checked numbers.",
    "app.b.cr.score": "{score} match",
    "app.b.cr.stats": "{eng}% engagement · Reel {reel}",
    "app.b.cr.new": "New on EVRA",
    "app.b.cr.new1": "New on EVRA: 1 deal so far",
    "app.b.cr.newN": "New on EVRA: {deals} deals so far",
    "app.b.cr.record": "Rated {rating} from {deals} deals · {onTime} of {deals} on time",
    "app.b.cr.src.pitched": "Pitched you",
    "app.b.cr.src.match": "Found by EVRA",
    "app.b.cr.live": "In a deal with you: {word}",
    "app.b.cr.compare": "Compare",
    "app.b.cr.cmpT": "Compare side by side",
    "app.b.cr.cmpMax": "Compare up to 3 at a time.",
    "app.b.cr.cmpHint": "Tick 2 or 3 creators to compare them.",
    "app.b.cr.cmpCap": "Creators compared side by side",
    "app.b.cr.row.score": "Match",
    "app.b.cr.row.reel": "Reel",
    "app.b.cr.row.followers": "Instagram (checked)",
    "app.b.cr.row.eng": "Engagement",
    "app.b.cr.row.audience": "Audience",
    "app.b.cr.row.record": "Track record",
    "app.b.cr.aud.IN": "Mostly India",
    "app.b.cr.aud.AE": "Mostly UAE",
    "app.b.why.sara.1": "Beauty and skincare are her niches",
    "app.b.why.sara.2": "Her rate card covers 1 Reel + 3 Stories",
    "app.b.why.sara.3": "Replies within a day",
    "app.b.why.aisha.1": "Lives in Dubai; most of her audience is in the UAE",
    "app.b.why.aisha.2": "Lifestyle sits next to skincare",
    "app.b.why.zoya.1": "Fashion sits next to beauty",
    "app.b.why.zoya.2": "Largest reach here: 87K",
    "app.b.why.rohan.1": "Outdoor training suits an SPF",
    "app.b.why.rohan.2": "Highest engagement: 6.2%",
    "app.b.why.meera.1": "Desk-worker routines reach indoor SPF buyers",
    "app.b.why.arjun.1": "Travel posts in the sun",
    "app.b.why.arjun.2": "Food is far from skincare",
    "app.b.cr.vetT": "Vetting report: {creator}",
    "app.b.cr.vetOk": "No risks found",
    "app.b.cr.vetSrc": "Built from her connected Instagram, synced 29 Oct at 06:00. Only checked numbers.",
    "app.b.cr.audT": "Audience quality",
    "app.b.cr.a.growth": "Growth",
    "app.b.cr.a.growthV": "Steady: no sudden follower jumps in 90 days",
    "app.b.cr.a.eng": "Engagement",
    "app.b.cr.a.engV": "4.8%, above the 3% usual at her size",
    "app.b.cr.a.where": "Where",
    "app.b.cr.a.whereV": "India 61%, UAE 14%, elsewhere 25%",
    "app.b.cr.a.who": "Who",
    "app.b.cr.a.whoV": "72% women, mostly 18–34",
    "app.b.cr.a.sample": "Sample",
    "app.b.cr.a.sampleV": "1,912 accounts that engaged in 90 days",
    "app.b.cr.safeT": "Brand safety",
    "app.b.cr.safeLead": "Her last 30 captions, checked. Three cited:",
    "app.b.cr.cap.1": "Day 12 of wearing SPF at my desk. Yes, indoors too.",
    "app.b.cr.capNote.1": "24 Oct · Clear",
    "app.b.cr.cap.2": "Skin-whitening creams? Skip them. Here's why.",
    "app.b.cr.capNote.2": "17 Oct · Clear; speaks against whitening claims",
    "app.b.cr.cap.3": "Airline lost my bag. Again. Not okay.",
    "app.b.cr.capNote.3": "9 Oct · Mild complaint; safe for most brands",
    "app.b.cr.rivalsT": "Rival deals",
    "app.b.cr.rivalsLead": "Found from paid-partnership labels on her posts.",
    "app.b.cr.rival.1": "SunPeak, 18 Sep: a paid-partnership sunscreen Reel. No exclusivity mentioned.",
    "app.b.cr.fairT": "Fair price",
    "app.b.cr.fairRange": "{low}–{high}",
    "app.b.cr.fairBasis": "For 1 Reel + 3 Stories, from 14 similar deals in Mumbai and Dubai.",
    "app.b.cr.fairIn": "Her rate card asks {amount}, inside the range.",
    "app.b.cr.fairOut": "Her rate card asks {amount}, outside the range.",
    "app.b.cr.mirrorT": "The creator mirror",
    "app.b.cr.mirror": "{first} sees only “a skincare brand in Dubai viewed your kit”. Glow Co.'s name stays hidden until you send an offer.",

    // Campaigns (C6)
    "app.b.ca.h1": "Campaigns",
    "app.b.ca.lead": "Run many creators at once: one board, one budget, each deal's payment plan and goal, and drop windows that pay only for posts on time.",
    "app.b.ca.board": "SPF launch: {n} creators",
    "app.b.ca.board1": "SPF launch: 1 creator",
    "app.b.ca.budget": "Budget {budget}, with EVRA's 5% counted in.",
    "app.b.ca.plan": "How you pay: {plan}.",
    "app.b.ca.empty": "No creators asked yet. Send the brief and the board fills in.",
    "app.b.ca.colEmpty": "None",
    "app.b.ca.asked": "Asked by Evra. No answer yet.",
    "app.b.ca.invited": "Invited from Briefs. No answer yet.",
    "app.b.ca.s.queued": "She sees it next time she talks to Evra.",
    "app.b.ca.s.offered": "Waiting for her answer.",
    "app.b.ca.s.countered": "Countered. Your answer is next.",
    "app.b.ca.s.brand_agreed": "You said yes. Waiting for her.",
    "app.b.ca.s.agreed": "Lock the payment so she can start.",
    "app.b.ca.s.locked": "Post due {postBy}.",
    "app.b.ca.s.changes": "Editing after your note.",
    "app.b.ca.s.posted": "Waiting for your approval.",
    "app.b.ca.s.disputed": "Dispute open: the money stays locked.",
    "app.b.ca.s.approved": "Approved. She's collecting.",
    "app.b.ca.s.paid": "Paid. Receipt {receipt}.",
    "app.b.ca.s.settled": "Settled {pct}/{rest}: she receives {settle}.",
    "app.b.ca.closed.declined": "{first} passed. Nothing was agreed.",
    "app.b.ca.closed.refunded": "{first} didn't post in time. {back} is back with you.",
    "app.b.ca.closed.cancelled": "{first}'s deal was cancelled before the post. She kept the {killPct}% kill fee ({kill}); {back} is back with you.",
    "app.b.ca.burnT": "Budget burn-down",
    "app.b.ca.burnLead": "What's left at each week's end. Money counts from the week it's locked, fee included, minus anything that came back. Later weeks are projections that assume every creator still at Offer or Agreed says yes.",
    "app.b.ca.week": "Week of {week}",
    "app.b.ca.thisWeek": "This week",
    "app.b.ca.projected": "Projected",
    "app.b.ca.left": "{left} left of {budget}",
    "app.b.ca.windowsT": "Drop windows",
    "app.b.ca.ruleT": "Paid only on time, and only with the label",
    "app.b.ca.rule": "A window pays for a post only if it goes live inside the window with the paid-partnership label on. Money for any other post comes back to you.",
    "app.b.ca.open": "Open",
    "app.b.ca.planned": "Planned",
    "app.b.ca.w.diwali": "Diwali",
    "app.b.ca.w.diwaliDates": "6–11 Nov 2026",
    "app.b.ca.w.diwaliNote": "Open now. Posts must go live inside these dates.",
    "app.b.ca.w.dsf": "Dubai Shopping Festival",
    "app.b.ca.w.dsfDates": "Dec 2026 – Jan 2027, dates to confirm",
    "app.b.ca.w.dsfNote": "Opens once the festival announces its dates.",
    "app.b.ca.w.ramadan": "Ramadan",
    "app.b.ca.w.ramadanDates": "About 8 Feb – 9 Mar 2027",
    "app.b.ca.w.ramadanNote": "Set up in January.",
    "app.b.ca.cap": "{taken} of {cap} posts booked. Glow Co. capped this window at {cap} posts to fit the budget.",

    // Challenges (C6; the MVP's /challenges)
    "app.b.ch.h1": "Challenges",
    "app.b.ch.lead": "Set a price per approved video and how many you'll pay for. Creators send videos, you approve the ones you like, and each approval pays that creator in seconds.",
    "app.b.ch.yours": "Your challenges",
    "app.b.ch.left1": "1 paid spot left",
    "app.b.ch.leftN": "{n} paid spots left",
    "app.b.ch.closed": "Closed",
    "app.b.ch.price": "{price} per approved video",
    "app.b.ch.terms": "{slots} videos in all · up to {cap} per creator",
    "app.b.ch.budget": "Budget {budget} plus EVRA's 5% ({fee}): {total} in all. It had to be in Glow Co.'s EVRA balance to open the challenge, and money moves only when you approve a video.",
    "app.b.ch.meter": "Paid spots used",
    "app.b.ch.spent": "Paid so far: {spent} for {paid} of {slots} videos.",
    "app.b.ch.what": "What to make",
    "app.b.ch.queue": "Waiting for review ({n})",
    "app.b.ch.queueEmpty": "No videos waiting. New ones show here as creators send them.",
    "app.b.ch.noEntries": "No videos yet. Creators see the challenge in Find work.",
    "app.b.ch.reviewed": "Reviewed",
    "app.b.ch.s.submitted": "Waiting for review",
    "app.b.ch.s.paid": "Paid",
    "app.b.ch.s.rejected": "Not chosen",
    "app.b.ch.sent": "Sent {when}",
    "app.b.ch.paidAt": "Sent {sent} · Paid {when}",
    "app.b.ch.approve": "Approve and pay {price}",
    "app.b.ch.reject": "Not this one",
    "app.b.ch.rejectQ": "Mark this video as not chosen? {name} will see that.",
    "app.b.ch.rejectYes": "Yes, not this one",
    "app.b.ch.keep": "Keep it",
    "app.b.ch.rejected": "Marked as not chosen. {name} sees that.",
    "app.b.ch.full": "All paid spots are used, so no more videos can be approved.",
    "app.b.ch.formT": "Open a challenge",
    "app.b.ch.f.title": "Name",
    "app.b.ch.f.brief": "What to make",
    "app.b.ch.f.briefHint": "What the video shows, where it's posted, and anything it must include.",
    "app.b.ch.f.price": "Pay per approved video (AED)",
    "app.b.ch.f.slots": "How many videos you'll pay for",
    "app.b.ch.f.cap": "Videos per creator",
    "app.b.ch.f.total": "Budget: {budget} plus EVRA's 5% ({fee}). It must be in Glow Co.'s EVRA balance to open the challenge. Money moves only when you approve a video.",
    "app.b.ch.f.submit": "Open the challenge",
    "app.b.ch.opened": "Challenge open. Creators see it in Find work.",
    "app.b.ch.e.title": "Name it in 3 to 80 characters.",
    "app.b.ch.e.brief": "Say what to make in at least 20 characters.",
    "app.b.ch.e.price": "Pay AED 37 to AED 18,363 per video, in whole dirhams.",
    "app.b.ch.e.slots": "Pay for 1 to 200 videos.",
    "app.b.ch.e.cap": "Allow 1 to 10 videos per creator.",
    "app.b.ch.c1.title": "Show your morning SPF routine",
    "app.b.ch.c1.brief": "A 20 to 40 second video of your morning routine with Glow Co. SPF 50, filmed in daylight. Post it on Instagram or TikTok with the paid-partnership label and #GlowCoSPF.",

    // Terms: the term sheet (the MVP's Deal Room)
    "app.b.ts.h1": "Deal terms",
    "app.b.ts.lead": "The term sheet for {first}'s deal. Both sides approve the same fingerprint, so any edit needs a fresh yes from both.",
    "app.b.ts.v1": "Version 1, from your brief and {first}'s rate",
    "app.b.ts.vN": "Version {n}, proposed by you",
    "app.b.ts.fp": "Terms fingerprint",
    "app.b.ts.yes": "Approved",
    "app.b.ts.notYet": "Not yet",
    "app.b.ts.okBoth": "Both sides approved this fingerprint, so these are the agreed terms.",
    "app.b.ts.waitOther": "You approved these terms. Waiting for {first}'s yes.",
    "app.b.ts.notAgreed": "Not agreed yet: the terms count once both sides approve the same fingerprint.",
    "app.b.ts.approve": "Approve these terms",
    "app.b.ts.locked": "The money is locked, so these terms can't change any more: a change needs a new deal. You can still try the editor here; nothing is sent.",
    "app.b.ts.sentT": "Sent to {first}: what changed",
    "app.b.ts.formT": "Change the terms",
    "app.b.ts.same": "No changes yet: the fingerprint is still {fp}.",
    "app.b.ts.changedT": "What changed",
    "app.b.ts.changed": "You changed the terms, so the fingerprint changed from {from} to {to}. Both sides approve the new one before it counts.",
    "app.b.ts.details": "Details updated",
    "app.b.ts.sayChanged": "The terms changed, so the fingerprint changed.",
    "app.b.ts.saySent": "Sent. {first} sees the new terms and what changed. Approve them too, so both yeses match the new fingerprint.",
    "app.b.ts.sayApproved": "You approved these terms. Waiting for {first}'s yes.",
    "app.b.ts.sayDiscarded": "Changes discarded. The editor shows the current terms again.",
    "app.b.ts.nothing": "Nothing changed, so there's nothing to send.",
    "app.b.ts.d.total": "Total: {from} to {to}",
    "app.b.ts.d.rights": "Usage rights: {to}",
    "app.b.ts.d.revisions": "Revisions: {from} to {to}",
    "app.b.ts.d.kill": "Kill fee: {from}% to {to}%",
    "app.b.ts.d.excl": "Exclusivity: {from} to {to} days",
    "app.b.ts.d.postBy": "Post by: {from} to {to}",
    "app.b.ts.d.review": "Review time: {from} to {to} days",
    "app.b.ts.d.deliv": "Deliverables: {to}",
    "app.b.ts.d.parts1": "Payments: 1 payment",
    "app.b.ts.d.partsN": "Payments: {n} payments",
    "app.b.ts.rightText": "{label}, {months}{price}",
    "app.b.ts.plus": " (+{price})",
    "app.b.ts.month1": "1 month",
    "app.b.ts.monthN": "{n} months",
    "app.b.ts.deliv": "{count} {type} on {platform}",
    "app.b.ts.partsT": "Payments",
    "app.b.ts.partsHint": "Each payment is one part of the locked money with its own trigger, like your brief's payment plan. Up to 5.",
    "app.b.ts.partTitle": "Step {n}",
    "app.b.ts.partAed": "Amount (AED)",
    "app.b.ts.addPart": "Add a payment step",
    "app.b.ts.delPart": "Remove step {n}",
    "app.b.ts.delivT": "Deliverables",
    "app.b.ts.count": "How many",
    "app.b.ts.type": "Type",
    "app.b.ts.platform": "Platform",
    "app.b.ts.addDeliv": "Add a deliverable",
    "app.b.ts.delDeliv": "Remove deliverable {n}",
    "app.b.ts.rightsT": "Usage rights",
    "app.b.ts.rightsHint": "Choose each right Glow Co. gets. Nothing is granted unless it's listed here.",
    "app.b.ts.right": "Right {n}",
    "app.b.ts.platforms": "Platforms",
    "app.b.ts.where": "Where",
    "app.b.ts.months": "For how many months",
    "app.b.ts.price": "Price for this right (AED)",
    "app.b.ts.cap": "Ad spend cap (AED)",
    "app.b.ts.addRight": "Add a right",
    "app.b.ts.delRight": "Remove right {n}",
    "app.b.ts.moreT": "Window, revisions and fees",
    "app.b.ts.start": "Post from",
    "app.b.ts.end": "Post by",
    "app.b.ts.revisions": "Revisions",
    "app.b.ts.killPct": "Kill fee (%)",
    "app.b.ts.reviewDays": "Review time (days)",
    "app.b.ts.exDays": "Exclusivity (days)",
    "app.b.ts.exCat": "Exclusive category",
    "app.b.ts.exCatHint": "For example: sunscreen. Leave it empty for none.",
    "app.b.ts.disclosure": "Disclosure",
    "app.b.ts.disclosure0": "#ad in the first line of the caption and the platform's paid-partnership label",
    "app.b.ts.send": "Send new terms to {first}",
    "app.b.ts.discard": "Discard changes",
    "app.b.ts.errT": "Fix these first",
    "app.b.ts.m.upfront": "Upfront, when the money is locked",
    "app.b.ts.m.approval": "Post approved",
    "app.b.ts.m.kpi": "Goal: {target} {metric} in {days} days",
    "app.b.ts.m.new": "Next step",
    "app.b.ts.k.organic_repost": "Repost on the brand's own channels",
    "app.b.ts.k.paid_brand_handle": "Paid ads from the brand's handle",
    "app.b.ts.k.paid_creator_handle": "Ads through the creator's handle (Spark or Partnership Ads)",
    "app.b.ts.k.dark_post": "Dark posts (ads shown only to targeted people)",
    "app.b.ts.k.boosted_post": "Boosting the creator's post",
    "app.b.ts.k.likeness": "Creator's face, voice or name in new ads",
    "app.b.ts.t.uae": "UAE",
    "app.b.ts.t.india": "India",
    "app.b.ts.t.gcc": "Gulf (GCC)",
    "app.b.ts.t.worldwide": "Worldwide",
    "app.b.ts.p.instagram": "Instagram",
    "app.b.ts.p.tiktok": "TikTok",
    "app.b.ts.p.youtube": "YouTube",
    "app.b.ts.p.x": "X",
    "app.b.ts.ty.reel": "Reel",
    "app.b.ts.ty.story": "Story",
    "app.b.ts.ty.post": "Post",
    "app.b.ts.ty.short": "Short",
    "app.b.ts.ty.video": "Video",
    "app.b.ts.ty.tiktok": "TikTok video",
    "app.b.ts.ty.ugc": "UGC video",
    "app.b.ts.ty.live": "Live stream",
    "app.b.ts.ty.event": "Event appearance",
    "app.b.ts.e.platforms": "Pick at least one platform for every right.",
    "app.b.ts.e.cap": "Paid ad rights need a spend cap.",
    "app.b.ts.e.months": "Every right needs an end date: 1 to 60 months.",
    "app.b.ts.e.rights": "Choose the usage rights. A blank answer would grant everything, so it isn't allowed.",
    "app.b.ts.e.price": "Prices for rights are whole dirhams, 0 or more.",
    "app.b.ts.e.pricey": "Usage rights are priced unusually high; check the numbers.",
    "app.b.ts.e.part": "Each payment needs a name of 2 to 80 characters and at least AED 4.",
    "app.b.ts.e.count": "Each deliverable needs a count from 1 to 20.",
    "app.b.ts.e.date": "Use real dates for the posting window.",
    "app.b.ts.e.window": "The posting window ends before it starts.",
    "app.b.ts.e.revisions": "Revisions: 0 to 5.",
    "app.b.ts.e.kill": "Kill fee: 0% to 100%.",
    "app.b.ts.e.excl": "Exclusivity: 0 to 365 days.",
    "app.b.ts.e.review": "Review time: 1 to 14 days.",
    "app.b.ts.e.disclosure": "Say how the post is disclosed, in 3 to 300 characters.",

    // Money
    "app.b.mo.h1": "Money",
    "app.b.mo.lead": "Where Glow Co.'s money is, part by part, in the same words everywhere, with a receipt for every payout and an invoice for every fee.",
    "app.b.mo.nowT": "Right now",
    "app.b.mo.nothing": "Nothing is locked yet. You pay only when you lock a deal.",
    "app.b.mo.locked": "Still locked",
    "app.b.mo.released": "Released",
    "app.b.mo.back": "Back with you",
    "app.b.mo.paidIn": "You locked",
    "app.b.mo.fee.held": "EVRA's 5%, charged only when released",
    "app.b.mo.fee.out": "EVRA's 5% on what was released",
    "app.b.mo.fee.back": "Its 5%, returned with it",
    "app.b.mo.why.deadline": "No post by {postBy}",
    "app.b.mo.why.missed": "The goal was missed",
    "app.b.mo.why.cancel": "What's left after the kill fee",
    "app.b.mo.why.settled": "What the dispute split returned",
    "app.b.mo.withFee": "The three add up to what you locked. EVRA's 5% follows its part: it's charged when a part is released, and comes back with any money that comes back to you.",
    "app.b.mo.dealT": "This deal",
    "app.b.mo.docsT": "Receipts and invoices",
    "app.b.mo.docsEmpty": "No receipts yet. Each payout gets a receipt, and each released part an invoice for EVRA's 5%.",
    "app.b.mo.receipt": "Receipt {id}",
    "app.b.mo.receiptWhat": "{first} was paid {amount} · {when}",
    "app.b.mo.refundWhat": "Refund of {back} · {when}. No fee: EVRA charges only on work that's released.",
    "app.b.mo.invoice": "Invoice {id}",
    "app.b.mo.invoiceWhat": "EVRA fee (5%) on the {part}: {fee}, charged when it was released · {when}",
    "app.b.mo.p.upfront": "upfront part",
    "app.b.mo.p.approval": "approval part",
    "app.b.mo.p.kpi": "goal part",
    "app.b.mo.p.kill": "kill fee",
    "app.b.mo.p.settled": "settled share",
    "app.b.mo.pendingT": "Receipt on its way",
    "app.b.mo.pending": "It's issued when {first} collects her {collect}.",
    "app.b.mo.earlierPaid": "Earlier deal, paid {when}",
    "app.b.mo.earlierRefund": "Earlier deal, refunded {when}",
    "app.b.mo.invoiceEarlier": "EVRA fee (5%) for the earlier deal",
    "app.b.mo.mvpT": "Deal and fee invoices",
    "app.b.mo.mvpWait": "When every part of a deal is closed, you get two invoices: the deal invoice from the creator, and EVRA's fee invoice.",
    "app.b.mo.mvpNone": "A refund has its receipt and nothing to invoice.",
    "app.b.mo.inv.deal": "Deal invoice {id}",
    "app.b.mo.inv.fee": "Fee invoice {id}",
    "app.b.mo.inv.from": "From",
    "app.b.mo.inv.to": "To",
    "app.b.mo.inv.buyer": "Glow Co., Dubai, UAE",
    "app.b.mo.inv.tax": "Tax",
    "app.b.mo.inv.vat": "VAT: the buyer is in the UAE",
    "app.b.mo.inv.total": "Total",
    "app.b.mo.inv.feeLine": "EVRA fee: 5% of released value",
    "app.b.mo.inv.note": "The tax line names the rules that apply: VAT for a buyer in the UAE, GST in India. No tax amount is added here.",
    "app.b.line.upfront": "Upfront payment",
    "app.b.line.approval": "Post approved",
    "app.b.line.kpi": "Goal met",
    "app.b.line.kill": "Kill fee",
    "app.b.line.settled": "Settled share",

    // Attribution (C9)
    "app.b.at.h1": "Attribution",
    "app.b.at.lead": "What each deal sold: one tracked link and one code per deal, matched to orders in your store.",
    "app.b.at.linksT": "Links and codes",
    "app.b.at.deal": "{title} · {work}",
    "app.b.at.link": "Link",
    "app.b.at.code": "Code",
    "app.b.at.before": "Your link and code are made when you lock the payment.",
    "app.b.at.ready": "Starts counting when {first} posts.",
    "app.b.at.closed": "Closed: no post, so there's nothing to count.",
    "app.b.at.counts": "{clicks} clicks · {orders} orders · {sales} in sales",
    "app.b.at.cost": "Cost {spent} with EVRA's 5% · {ratio}× back in sales",
    "app.b.at.demo": "Demo numbers: no real store is connected in this prototype.",
    "app.b.at.ordersT": "Orders",
    "app.b.at.ordersEmpty": "No orders yet. They show here as they come in through {first}'s link or code.",
    "app.b.at.order": "Order {no} · {via} · {amount}",
    "app.b.at.via.code": "code {code}",
    "app.b.at.via.link": "her link",
    "app.b.at.storesT": "Store connections",
    "app.b.at.rule": "An order counts for a deal when it uses the creator's code or comes through their link.",
    "app.b.at.on.connected": "Connected",
    "app.b.at.on.notConnected": "Not connected",
    "app.b.at.on.planned": "Planned",
    "app.b.at.s.shopify": "glowco.myshopify.com. Orders are matched every 10 minutes.",
    "app.b.at.s.woo": "Next, after Shopify.",
    "app.b.at.s.salla": "Planned, for stores in Saudi Arabia.",
    "app.b.at.s.zid": "Planned, for stores in Saudi Arabia.",

    // Team (workspace roles and limits) and the brand profile
    "app.b.tm.h1": "Team",
    "app.b.tm.lead": "Glow Co.'s profile, who can do what in the workspace, and the limits that keep the money safe.",
    "app.b.tm.peopleT": "People and roles",
    "app.b.tm.role.owner": "Owner",
    "app.b.tm.role.approver": "Approver",
    "app.b.tm.role.finance": "Finance",
    "app.b.tm.title.layla": "Brand manager",
    "app.b.tm.title.rania": "Content lead",
    "app.b.tm.title.imran": "Finance",
    "app.b.tm.can.owner": "Sets budgets and limits, adds people and approves anything. Glow Co.'s X account is hers, so APPROVE in X counts as hers.",
    "app.b.tm.can.approver": "Approves posts within her limit.",
    "app.b.tm.can.finance": "Locks payments and gets every receipt and invoice.",
    "app.b.tm.limitsT": "Limits",
    "app.b.tm.lim.approver": "Rania approves up to {cents} per deal on her own. Anything above needs Layla.",
    "app.b.tm.lim.finance": "Imran locks up to {cents} per deal before Layla co-signs.",
    "app.b.tm.lim.agent": "Evra works up to {cents} per offer. It drafts, invites and counters inside that, and never locks money or approves a post.",
    "app.b.tm.ok": "Within the limit",
    "app.b.tm.over": "Over the limit",
    "app.b.tm.ok.approver": "This deal ({amount}): Rania can approve it on her own.",
    "app.b.tm.over.approver": "This deal ({amount}): over Rania's limit, so Layla approves.",
    "app.b.tm.ok.finance": "This deal ({amount}): Imran can lock it on his own.",
    "app.b.tm.over.finance": "This deal ({amount}): Layla co-signs the lock.",
    "app.b.tm.ok.agent": "This deal ({amount}): inside Evra's limit.",
    "app.b.tm.over.agent": "This deal ({amount}): over Evra's limit, so it asks Layla first.",
    "app.b.tm.agentT": "Evra never says yes for you",
    "app.b.tm.agent": "Evra proposes; a person decides. Every agreement, lock and approval needs a yes from someone on this team.",
    "app.b.pf.t": "Brand profile",
    "app.b.pf.lead": "EVRA's AI read {site} when Glow Co. signed up and drafted this profile, using only what the page says. Creators see it on your briefs. Check it and change anything.",
    "app.b.pf.draft": "Drafted from your website",
    "app.b.pf.edited": "Edited by you",
    "app.b.pf.name": "Brand name",
    "app.b.pf.website": "Website",
    "app.b.pf.category": "Category",
    "app.b.pf.country": "Country",
    "app.b.pf.description": "What you do",
    "app.b.pf.descHint": "Two sentences. Creators read this first.",
    "app.b.pf.audience": "Who it's for",
    "app.b.pf.tone": "Tone of voice",
    "app.b.pf.c.AE": "United Arab Emirates",
    "app.b.pf.c.IN": "India",
    "app.b.pf.c.SA": "Saudi Arabia",
    "app.b.pf.c.OTHER": "Somewhere else",
    "app.b.pf.save": "Save profile",
    "app.b.pf.saved": "Saved. Creators see the new profile on your briefs.",
    "app.b.pf.errT": "Fix these first",
    "app.b.pf.e.name": "Give the brand a name, up to 80 characters.",
    "app.b.pf.e.website": "Enter the website, like glowco.example.",
    "app.b.pf.e.description": "Keep “What you do” under 500 characters.",
    "app.b.pf.e.short": "Keep the category, audience and tone under 120 characters each.",
    "app.b.pf.d.site": "glowco.example",
    "app.b.pf.d.category": "Skincare",
    "app.b.pf.d.description": "Glow Co. makes clean skincare for Gulf weather: light SPF, gel moisturisers and cleansers that hold up in heat and humidity. Everything is fragrance-free and made in small batches in Dubai.",
    "app.b.pf.d.audience": "Women 20 to 35 in the UAE and India who want simple skincare that lasts through the heat.",
    "app.b.pf.d.tone": "Warm and plain, backed by the science, with no miracle claims.",

    // Emails (F18)
    "app.b.em.h1": "Emails",
    "app.b.em.lead": "The emails Glow Co. gets about a deal. One plain layout, one button, and the money in the subject.",
    "app.b.em.listT": "Templates",
    "app.b.em.previewT": "Preview",
    "app.b.em.sent": "Sent {when}",
    "app.b.em.notYet": "Not sent yet",
    "app.b.em.noEmail": "Not sent: no email address yet",
    "app.b.em.from": "From EVRA · to {contact}, {brand} ({email})",
    "app.b.em.hi": "Hi {contact},",
    "app.b.em.foot": "EVRA · Pay only for posts you approve.",
    "app.b.em.why": "You get this because it's about one of your deals.",
    "app.b.em.kind": "Transactional: always sent, so there's no unsubscribe line.",
    "app.b.em.agreed.name": "Deal agreed",
    "app.b.em.agreed.subject": "Deal agreed with {first}: lock {total}",
    "app.b.em.agreed.body": "{creator} agreed to {amount} for {work}, post by {postBy}. Lock {total} (her price plus EVRA's 5%) so she can start. How you pay: {plan}. Anything still locked comes back to you if she doesn't post in time.",
    "app.b.em.agreed.cta": "Lock {total}",
    "app.b.em.locked.name": "Payment locked",
    "app.b.em.locked.subject": "Locked: {total} for {first}'s post",
    "app.b.em.locked.body": "{total} is held for {creator}'s {work}. She posts by {postBy}; then you approve, ask for one round of changes, or dispute.",
    "app.b.em.locked.cta": "Open Glow Co.'s home",
    "app.b.em.posted.name": "Post ready",
    "app.b.em.posted.subject": "{first}'s post is ready for your approval",
    "app.b.em.posted.body": "Approving releases {due} to {first}. Asking for changes keeps the money locked. No reply in {reviewDays} days approves it automatically, as you agreed. You can also reply APPROVE, CHANGES or DISPUTE to @evra in X.",
    "app.b.em.posted.cta": "Review the post",
    "app.b.em.paid.name": "Paid receipt",
    "app.b.em.paid.subject": "Receipt {receipt}: {first} is paid {paidNow}",
    "app.b.em.paid.body": "{creator} collected {paidNow}. EVRA's 5% on it is on its own invoice, in Money.",
    "app.b.em.paid.cta": "See the receipt",
  });

  // ---------------- fixtures the story doesn't model (made-up; the screens label demo numbers) ----------------
  // v5: the brief in the app, the next step, Evra, proof and bounties
  EV.copy.add({
    "app.b.nav.evra": "Evra",
    "app.b.nav.memory": "What Evra knows",
    "app.b.sec.you": "You",
    "app.b.home.hi": "Hello,",
    "app.b.home.liveT": "{first}'s deal",
    "app.b.home.briefT": "Your brief's plan",
    "app.b.home.youPay": "You pay {total}.",
    "app.b.home.feeIn": "EVRA's 5% ({fee}) included, charged only on parts released to the creator.",
    "app.b.home.infoT": "The quote, part by part",
    "app.b.home.ringSub": "of {target} {metric}",
    "app.b.home.bestT": "Your best match",
    "app.b.home.allCreators": "See all creators",
    "app.b.next.kicker": "Next step",
    "app.b.next.approve.t": "Approve {first}'s post",
    "app.b.next.approve.label": "released to her when you approve",
    "app.b.next.approve.line": "No reply by {date} approves it automatically, as you agreed.",
    "app.b.next.approve.btn": "Approve {first}'s post",
    "app.b.next.lock.t": "Lock {total}",
    "app.b.next.lock.label": "EVRA's 5% included",
    "app.b.next.lock.line": "{first} agreed to {amount} for {work}. She starts once it's locked; anything still locked comes back if she doesn't post by {postBy}.",
    "app.b.next.lock.btn": "Lock {total}",
    "app.b.next.counter.t": "Answer {first}'s counter",
    "app.b.next.counter.label": "her rate card for {work}",
    "app.b.next.counter.line": "A quick yes or no to Evra is perfect.",
    "app.b.next.counter.btn": "Answer Evra",
    "app.b.next.go.t": "Send {first} your offer",
    "app.b.next.go.label": "per creator, plus EVRA's 5%",
    "app.b.next.go.line": "Evra matched your brief with {first}. Say send and Evra makes her the offer.",
    "app.b.next.go.btn": "Send {first} your offer",
    "app.b.next.brief.t": "Brief creators",
    "app.b.next.brief.label": "creators on EVRA fit Glow Co. today",
    "app.b.next.brief.line": "Seven quick screens, mostly taps. Nothing is charged now.",
    "app.b.next.brief.btn": "Brief creators",
    "app.b.next.done.t": "All caught up",
    "app.b.next.done.label": "{word}",
    "app.b.next.done.line": "{line}",
    "app.b.next.done.btn": "{btn}",
    "app.b.next.done.evra": "Message Evra",
    "app.b.next.done.none": "Your offer",
    "app.b.toast.go": "Sent to Evra. It reports back here and in the chat.",
    "app.b.toast.bounty": "Bounty posted. Evra sends it only to creators who said yes.",
    "app.b.pr.ig": "Instagram ✓ {n}",
    "app.b.pr.igNo": "Instagram: not connected",
    "app.b.pr.x": "X {n} followers",
    "app.b.pr.notConnected": "Not connected",
    "app.b.cr.whyT": "Why Evra suggests {first}",
    "app.b.bw.eg": "Glow Co. SPF 50 daily sunscreen: light, no white cast, made for humid cities. Show it going on before makeup.",
    "app.b.bw.q.what": "What are you promoting?",
    "app.b.bw.s.what": "The only typing. Creators see this first.",
    "app.b.bw.q.work": "What should each creator post?",
    "app.b.bw.s.work": "Tap + for each one.",
    "app.b.bw.make.Reel": "Reels",
    "app.b.bw.make.Story": "Stories",
    "app.b.bw.make.Post": "Posts",
    "app.b.bw.make.Video": "Videos",
    "app.b.bw.less": "One fewer: {what}",
    "app.b.bw.more": "One more: {what}",
    "app.b.bw.each": "Each creator posts {work}.",
    "app.b.bw.pickOne": "Pick at least one.",
    "app.b.bw.q.who": "Who should post it?",
    "app.b.bw.s.who": "Evra only suggests creators whose numbers it checked.",
    "app.b.bw.niche": "Niche",
    "app.b.bw.size": "Size",
    "app.b.bw.city": "City",
    "app.b.bw.anyCity": "Pick none for anywhere.",
    "app.b.bw.minF": "{n}+ followers",
    "app.b.bw.anySize": "Any size",
    "app.b.bw.fit1": "creator fits",
    "app.b.bw.fitN": "creators fit",
    "app.b.bw.q.budget": "Budget per creator",
    "app.b.bw.s.budget": "Slide to set it. The band is what creators like these got.",
    "app.b.bw.band": "Paid in {sample} similar deals",
    "app.b.bw.inr": "₹ equivalent",
    "app.b.bw.perCreator": "You pay per creator",
    "app.b.bw.q.pay": "How do you want to pay?",
    "app.b.bw.s.pay": "Every plan costs the same. It only changes when the money moves.",
    "app.b.bw.p.approval": "All on approval",
    "app.b.bw.p.approval.hint": "Nothing moves until you approve the post.",
    "app.b.bw.p.approval.trust": "Locked when a creator says yes. All of it comes back to you if she doesn't post by the date.",
    "app.b.bw.p.upfront": "Part upfront",
    "app.b.bw.p.upfront.hint": "{up}% when you lock, the rest after the approved post.",
    "app.b.bw.p.upfront.half": "Half now, half after the approved post.",
    "app.b.bw.p.upfront.trust": "The upfront part is the creator's once you lock, for props or travel. The rest comes back to you if she doesn't post by the date.",
    "app.b.bw.p.kpi": "Part at a goal",
    "app.b.bw.p.kpi.hint": "{rest}% when you approve, {pct}% if the Reel reaches {target} {metric} in {days} days.",
    "app.b.bw.p.kpi.trust": "EVRA reads the {metric} from the platform every 6 hours. If the goal isn't reached in {days} days, that part and its 5% come back to you.",
    "app.b.bw.upNow": "{pct}% now",
    "app.b.bw.upLabel": "Share paid upfront",
    "app.b.bw.metric": "Goal",
    "app.b.bw.m.views": "Views",
    "app.b.bw.m.likes": "Likes",
    "app.b.bw.m.impressions": "Impressions",
    "app.b.bw.metricNote": "Instagram reports views. Impressions fit X posts.",
    "app.b.bw.target": "Target",
    "app.b.bw.days": "Within",
    "app.b.bw.daysN": "{n} days",
    "app.b.bw.kpiPct": "Share paid at the goal",
    "app.b.bw.atGoal": "{pct}% at goal",
    "app.b.bw.total": "{total} per creator, EVRA's 5% included",
    "app.b.bw.payTrust": "EVRA charges only on parts released to a creator. Anything still locked comes back to you if a creator doesn't post.",
    "app.b.bw.q.find": "Evra is finding your creators",
    "app.b.bw.f.niche": "Matched by niche: {n}",
    "app.b.bw.f.niche.how": "Niche, size and city from your answers",
    "app.b.bw.f.rates": "Checked rates: {n} within your budget",
    "app.b.bw.f.rates.how": "Against their rate cards on EVRA",
    "app.b.bw.f.ig": "Checked Instagram: {n} connected",
    "app.b.bw.f.ig.how": "Only numbers EVRA read itself",
    "app.b.bw.q.review": "Ready to send?",
    "app.b.bw.s.review": "Evra sends your offer only to matching creators who said yes to offers.",
    "app.b.bw.whoSum": "{niches} · {size} · {cities} · {n} fit",
    "app.b.bw.anywhere": "anywhere",
    "app.b.bw.send": "Send to matching creators",
    "app.b.bw.doneT": "Sent to Evra",
    "app.b.bw.doneLine": "Evra answers here with your best match.",
    "app.b.bw.inApp": "in the app",
    "app.b.bw.onX": "on X",
    "app.b.bs.h1": "Your brief",
    "app.b.bs.lead": "Evra has it. Here's the plan, the total and where your match card is.",
    "app.b.bs.yours": "What creators will see",
    "app.b.bs.total": "{offer} per creator + EVRA's 5% ({fee})",
    "app.b.bs.edit": "Edit brief",
    "app.b.bs.locked": "The offer is out, so this brief can't change now. Tell Evra if something's wrong.",
    "app.b.bs.st.waiting": "Evra sent {first}'s match card {ch}, {when}. Send the offer when you're ready.",
    "app.b.bs.st.opened": "You opened {first}'s match card. Send the offer when you're ready.",
    "app.b.bs.st.sent": "Sent. Evra offered {first} {amount} and reports back here and in the chat.",
    "app.b.bs.st.queued": "Kept: no matching creator is taking offers right now. Evra sends it as soon as one is.",
    "app.b.mem.h1": "What Evra knows",
    "app.b.mem.lead": "What Evra always follows for Glow Co., and every chat on X and in the app.",
    "app.b.bo.h": "Bounties",
    "app.b.bo.t": "Bounty for {brand}",
    "app.b.bo.left": "{left} of {spots} spots left",
    "app.b.bo.per": "per approved {work}, plus EVRA's 5% ({fee})",
    "app.b.bo.work": "Make",
    "app.b.bo.by": "Post by",
    "app.b.bo.spots": "Spots",
    "app.b.bo.how": "Evra sends it only to creators who said yes to bounties, on the channel they last used. Money moves only when you approve a video.",
    "app.b.bo.post": "Post a bounty",
    "app.b.bo.st.sent": "Sent to {first} {ch}, where she last talked to Evra.",
    "app.b.bo.st.skipped": "Not sent to {first}: she hasn't said yes to bounties, so Evra won't message her about them.",
    "app.b.bo.st.joined": "{first} joined. Her video comes to you for approval.",
  });
  const AISHA = { key: "aisha", name: "Aisha Rahman", handle: "aisha_daily", city: "Dubai", niche: "Skincare", followers: 41000, reelCents: 55000 };
  const CAST = Object.fromEntries([...D.creators, AISHA].map((c) => [c.key, c]));
  // Glow's SPF brief scored against each creator (K4), best first. Ratings show only from 5 deals (R5).
  const MATCHES = [
    { key: "sara", score: 92, src: "match", eng: SARA.engagementPct, aud: "IN" },
    { key: "aisha", score: 84, src: "pitched", eng: 4.1, aud: "AE", deals: 6, rating: 4.6, onTime: 6 },
    { key: "zoya", score: 71, src: "match", eng: 3.1, aud: "IN", deals: 7, rating: 4.2, onTime: 6 },
    { key: "rohan", score: 66, src: "pitched", eng: 6.2, aud: "IN", deals: 2 },
    { key: "meera", score: 58, src: "match", eng: 5.6, aud: "IN", deals: 5, rating: 4.6, onTime: 5 },
    { key: "arjun", score: 38, src: "match", eng: 3.9, aud: "IN", deals: 3 },
  ];
  const TOP5 = MATCHES.slice(0, 5).map((m) => m.key);
  const FAIR = { low: fromAed(1650), high: fromAed(2100) };
  const BUDGET = fromAed(9000); // the SPF launch budget
  const LIMITS = { approver: fromAed(5000), finance: fromAed(10000), agent: fromAed(3000) };
  const TEAM = [
    { key: "layla", name: D.brand.contact, role: "owner" },
    { key: "rania", name: "Rania", role: "approver" },
    { key: "imran", name: "Imran", role: "finance" },
  ];
  const STORES = [
    { key: "shopify", name: "Shopify", on: "connected" },
    { key: "woo", name: "WooCommerce", on: "notConnected" },
    { key: "salla", name: "Salla", on: "planned" },
    { key: "zid", name: "Zid", on: "planned" },
  ];
  const TRACK = { link: "evra.world/r/glow-sara", code: "SARA15", clicks: 1240, orders: 31, sales: fromAed(2790) };
  const ORDERS = [
    { no: "#1043", via: "code", cents: fromAed(89), min: 18 },
    { no: "#1047", via: "link", cents: fromAed(129), min: 44 },
    { no: "#1052", via: "code", cents: fromAed(89), min: 71 },
  ];
  const WINDOWS = [{ key: "diwali", open: true, cap: 10, taken: 6 }, { key: "dsf" }, { key: "ramadan" }];
  const WEEKS = ["26 Oct", "2 Nov", "9 Nov"]; // the story's weeks turn on Mondays; day 0 is Thu 29 Oct
  const WORK = ["reel", "pack", "stories"];
  const MAILS = ["agreed", "locked", "posted", "paid"];
  // Glow's open challenge, priced like the MVP's proof run ($25 ≈ AED 92 per approved video). Days before the story are -1.
  const CHALLENGE = {
    id: "c1", title: EV.t("app.b.ch.c1.title"), brief: EV.t("app.b.ch.c1.brief"), price: 92, slots: 10, cap: 1,
    entries: [
      { id: "e1", key: "zoya", url: "https://www.instagram.com/reel/DEMOzoyaspf/", day: -1, time: 18 * 60 + 40, status: "submitted" },
      { id: "e2", key: "rohan", url: "https://www.tiktok.com/@rohan_lifts/video/7301", day: 0, time: 8 * 60 + 15, status: "submitted" },
      { id: "e3", key: "meera", url: "https://www.instagram.com/reel/DEMOmeeraspf/", day: 0, time: 9 * 60 + 2, status: "submitted" },
      { id: "e4", key: "aisha", url: "https://www.instagram.com/reel/DEMOaishaspf/", day: -1, time: 11 * 60 + 30, status: "paid", paid: { day: -1, time: 16 * 60 + 12 } },
      { id: "e5", key: "arjun", url: "https://www.tiktok.com/@arjun_eats/video/7299", day: -1, time: 12 * 60 + 5, status: "rejected" },
    ],
  };
  const CH_FORM = { title: "", brief: "", price: "367", slots: "5", cap: "1" }; // the MVP's form starts at $100, 5 videos, 1 each
  const PROFILE = { name: D.brand.name, website: EV.t("app.b.pf.d.site"), category: EV.t("app.b.pf.d.category"), country: D.brand.country, description: EV.t("app.b.pf.d.description"), audience: EV.t("app.b.pf.d.audience"), tone: EV.t("app.b.pf.d.tone") };

  // ---------------- screen-local UI state (the shell re-renders on every story step, so it lives here) ----------------
  const UI = {
    briefEdit: false, // editing a brief Evra already has (the wizard lives in BW)
    note: "", reason: "", mode: null, noteErr: false, reasonErr: false, cancelOpen: false,
    compare: ["sara", "aisha"], email: "agreed",
    ts: null, // the term sheet, keyed to the story's deal (tsState)
    ch: { list: [CHALLENGE], confirm: null, form: { ...CH_FORM }, errs: [] },
    pf: { draft: { ...PROFILE }, edited: false, errs: [] },
  };
  EV.on("state", (s) => {
    if (!s) return;
    if (!["posted", "changes"].includes(s.deal.stage)) Object.assign(UI, { mode: null, noteErr: false, reasonErr: false });
    if (s.deal.stage !== "locked") UI.cancelOpen = false;
  });

  // ---------------- the live deal, in the brand's words ----------------
  const WORDS = ["offer", "agreed", "locked", "delivered", "paid"]; // U2: the progress words (plus On hold, off the rail)
  const WORD_OF = { offered: "offer", countered: "offer", brand_agreed: "offer", agreed: "agreed", locked: "locked", changes: "locked", posted: "delivered", disputed: "hold", approved: "paid", paid: "paid", settled: "paid", refunded: "refunded", cancelled: "cancelled" };
  const CLOSED = ["refunded", "cancelled"];
  const TONE = { agreed: "warn", locked: "ink", delivered: "violet", hold: "warn", paid: "ok" }; // red is kept for real problems
  const word = (stage) => WORD_OF[stage];
  const badge = (w) => (w ? `<span class="a-badge${TONE[w] ? ` a-badge--${TONE[w]}` : ""}">${T(`app.b.word.${w}`)}</span>` : "");
  function tracker(stage) {
    const w = word(stage);
    if (!w || CLOSED.includes(w)) return "";
    const cur = stage === "paid" || stage === "settled" ? WORDS.length : WORDS.indexOf(w === "hold" ? "delivered" : w);
    return `<ol class="a-steps" aria-label="${T("app.b.steps")}">${WORDS.map((x, i) => `<li data-s="${i < cur ? "done" : i === cur ? "now" : "todo"}"${i === cur ? ' aria-current="step"' : ""}>${T(`app.b.word.${x}`)}</li>`).join("")}</ol>`;
  }
  const LOCKED = new Set(["locked", "posted", "changes", "approved", "paid", "disputed", "settled", "cancelled", "refunded"]); // the money was locked
  const PLAN_KEYS = ["upfront", "approval", "kpi"]; // a plan's own parts; "kill" and "settled" come when a deal ends early
  const isOut = (m) => m.status === "released" || m.status === "collected";
  const partOf = (s, key) => s.deal.milestones.find((m) => m.key === key);
  const goalOn = (s) => !!s.deal.kpi && ["posted", "changes", "approved", "paid"].includes(s.deal.stage);
  const dayLabel = (day) => EV.when(day, 600).split(",")[0]; // "Thu 12 Nov"
  // What's on the table: the agreed amount, else the creator's counter, else Glow's offer.
  function deal(s) {
    const d = s.deal;
    const amount = d.amountCents ?? d.counterCents ?? d.offerCents;
    return { amount, fee: fee(amount), total: amount + fee(amount) };
  }
  // A payment split the engine's way, for a brief or a deal not agreed yet (mixes of upfront and a goal included).
  const split = (t, cents) => EV.engine.buildMilestones(t, cents);
  const terms0 = (s) => s.deal.terms || { plan: "approval" };
  const parts = (s) => (s.deal.milestones.length ? s.deal.milestones : split(terms0(s), deal(s).amount));
  const metricOf = (t) => t?.kpi?.metric || "likes";
  function planText(t) {
    const up = t.upfrontPct || 0;
    const k = t.kpi ? t.kpiPct : 0;
    return EV.t(`app.b.plan.${t.plan === "kpi" && up ? "mix" : t.plan}`, { upPct: up, goalPct: k, approvalPct: 100 - up - k, target: nf(t.kpi?.target), days: t.kpi?.days, metric: metricOf(t) });
  }
  // Where the locked money is now. held/out/back include the 5% (the fee follows its part), so the three add up to what
  // was locked; heldFee/outFee/backFee are the fee inside each.
  function pot(s) {
    const d = s.deal;
    if (!LOCKED.has(d.stage)) return { held: 0, out: 0, back: 0, heldFee: 0, outFee: 0, backFee: 0 };
    const sum = (ok) => d.milestones.reduce((a, m) => a + (ok(m) ? m.cents : 0), 0);
    const fees = (ok) => d.milestones.reduce((a, m) => a + (ok(m) ? fee(m.cents) : 0), 0);
    const pending = (m) => m.status === "pending";
    // Back = every returned part minus the creator's share of an early end (kill fee or dispute split), with the fee on
    // the difference: the engine's backCents for a kill fee, a dispute or a missed post deadline, and a missed likes
    // goal too (the engine sets no backCents for that one).
    const ret = sum((m) => m.status === "refunded");
    const share = sum((m) => m.key === "kill" || m.key === "settled");
    const backFee = fee(ret) - fee(share);
    return { held: sum(pending) + fees(pending), heldFee: fees(pending), out: sum(isOut) + fees(isOut), outFee: fees(isOut), back: ret - share + backFee, backFee };
  }
  // What cancelling now would do, worked out like the engine's split: the kill fee on what's still locked, the rest back.
  function killPreview(s) {
    const held = s.deal.milestones.filter((m) => m.status === "pending").reduce((a, m) => a + m.cents, 0);
    const kill = Math.floor((held * D.deal.killFeePct) / 100);
    return { killNow: aed(kill), killFeeNow: aed(fee(kill)), backNow: aed(held - kill + fee(held) - fee(kill)) };
  }
  function V(s) {
    const d = s.deal;
    const m = deal(s);
    const t = terms0(s);
    const ps = parts(s);
    const cents = (key) => ps.find((x) => x.key === key)?.cents ?? 0;
    const k = d.kpi;
    const target = k?.target ?? t.kpi?.target ?? D.pay.kpiTarget;
    const days = k?.days ?? t.kpi?.days ?? D.pay.kpiDays;
    const last = d.receipts[d.receipts.length - 1];
    const pct = d.dispute?.creatorPct ?? 70;
    return { metric: k?.metric || metricOf(t),
      first: SARA.first, creator: SARA.name, contact: D.brand.contact, brand: D.brand.name, title: D.deal.title, work: D.deal.work, postBy: D.deal.postBy,
      amount: aed(m.amount), fee: aed(m.fee), total: aed(m.total), note: d.changesNote || "", receipt: d.receipt || "",
      plan: planText(t), due: aed(cents("approval")), upfront: aed(cents("upfront")), goal: aed(cents("kpi")), goalTotal: aed(withFee(cents("kpi"))),
      target: nf(target), days, likes: nf(k?.value), prev: nf(k?.prev), left: nf(Math.max(0, target - (k?.value || 0))), kpiEnd: k ? dayLabel(k.endDay) : EV.t("app.b.kpi.after", { days }),
      collect: aed(EV.engine.collectable(s)), paidNow: aed(last?.cents ?? m.amount),
      reviewDays: D.deal.reviewDays, killPct: D.deal.killFeePct, kill: aed(d.killCents ?? 0), back: aed(pot(s).back), settle: aed(d.settleCents ?? 0), pct, rest: 100 - pct,
    };
  }
  function lastLog(s, name) {
    for (let i = s.log.length - 1; i >= 0; i--) if (s.log[i].name === name) return s.log[i];
    return null;
  }
  const when = (e) => (e ? EV.when(e.day, e.time) : "");
  // Earlier deals' receipts, from Glow's own chat with @evra (the story keeps only the current deal). A deal can have
  // several payouts now (upfront, approval, a likes goal), so the current deal's receipts are left out by number.
  function earlier(s) {
    const mine = (no) => no.startsWith(`EVR-2026-${pad(s.dealNo)}`) || no === s.deal.receipt;
    return s.threads.brand
      .filter((m) => m.tpl === "b.paid" || m.tpl === "b.refund")
      .map((m) => ({ refund: m.tpl === "b.refund", when: EV.when(m.day, m.time), receipt: (m.text.match(/EVR-\d{4}-\d{4}(?:-\d+)?/) || [""])[0] }))
      .filter((r) => r.receipt && !mine(r.receipt));
  }
  const isoDay = (day) => new Date(Date.UTC(2026, 9, 29 + day)).toISOString().slice(0, 10); // story day 0 = 29 Oct 2026
  const isIso = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const showDay = (iso) => (isIso(iso) ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "—");

  // ---------------- building blocks ----------------
  const btn = (label, attrs, kind) => `<button type="button" class="a-btn${kind ? ` a-btn--${kind}` : ""}" ${attrs}>${label}</button>`;
  const section = (id, title, body) => `<section class="a-stack" aria-labelledby="${id}"><h2 class="a-h2" id="${id}">${title}</h2>${body}</section>`;
  const head = (key, tags, vars) => `<header class="a-stack"><h1 class="a-h1">${T(`app.b.${key}.h1`, vars)}</h1><p class="a-lead">${T(`app.b.${key}.lead`, vars)}</p><div class="a-row">${tags.map(EV.tag).join("")}</div></header>`;
  // `sub` is HTML the caller already escaped.
  const who = (c, sub) => `<div class="a-row b-who"><span class="a-avatar" aria-hidden="true">${esc(EV.initials(c.name))}</span><span class="b-col"><strong>${esc(c.name)}</strong><span class="a-small a-muted">${sub ?? `@${esc(c.handle)} · ${esc(c.city)}`}</span></span></div>`;
  // A status line that's filled in just after a redraw, so screen readers hear it (see wire's redraw).
  const sayEl = `<p class="a-small" role="status" data-say></p>`;
  // B2: the brand's view of one quote. Creator's price · EVRA fee (5%) · You pay, at normal size.
  function quote(amount, first) {
    const f = fee(amount);
    return `<dl class="b-quote" aria-label="${T("app.b.q.label")}">
      <div><dt>${first ? T("app.b.q.price", { first }) : T("app.b.q.offer")}</dt><dd>${aed(amount)}</dd></div>
      <div><dt>${T("app.b.q.fee")}</dt><dd>${aed(f)}</dd></div>
      <div class="b-total"><dt>${T("app.b.q.total")}</dt><dd>${aed(amount + f)}</dd></div>
    </dl><p class="a-small a-muted">${T("app.b.q.only")} ${T("app.b.q.about", { usd: EV.money(amount + f, "USD", true) })}</p>`;
  }
  // How the money is paid out, part by part. `wordOf(part)` gives each part's money word once the money is locked.
  function schedule(list, t, amount, wordOf) {
    const vars = { target: nf(t.kpi?.target ?? D.pay.kpiTarget), days: t.kpi?.days ?? D.pay.kpiDays, first: SARA.first, metric: metricOf(t) };
    const rows = list.map((m) => {
      const share = PLAN_KEYS.includes(m.key) && amount ? `<span class="a-small a-muted">${T("app.b.part.pct", { pct: Math.round((m.cents / amount) * 100) })}</span>` : "";
      return `<li><span class="b-col"><span>${T(`app.b.part.${m.key}`, vars)}</span>${share}</span><span class="a-row b-end"><strong class="b-num">${aed(m.cents)}</strong>${wordOf ? badge(wordOf(m)) : ""}</span></li>`;
    }).join("");
    const k = list.find((m) => m.key === "kpi" && m.status === "pending");
    return `<div class="a-stack"><h3 class="a-h2">${T("app.b.sched.t")}</h3><ul class="a-list">${rows}</ul>${k ? `<p class="a-small a-muted">${T("app.b.sched.missed", { goalTotal: aed(withFee(k.cents)), metric: vars.metric })}</p>` : ""}</div>`;
  }
  const PART_WORD = { released: "paid", collected: "paid", refunded: "refunded" };
  function partWord(s, m) {
    const d = s.deal;
    if (!LOCKED.has(d.stage)) return null;
    if (m.status !== "pending") return PART_WORD[m.status];
    if (d.stage === "refunded") return "refunded";
    return d.stage === "disputed" || (m.key === "kpi" && d.kpi?.status === "review") ? "hold" : "locked";
  }
  const dealSchedule = (s) => schedule(parts(s), terms0(s), deal(s).amount, (m) => partWord(s, m));
  // The likes goal: a meter, the last check and the deadline (C10), from what EVRA's worker reported.
  function goalBlock(s) {
    const k = s.deal.kpi;
    const v = V(s);
    const last = k.checks[k.checks.length - 1];
    const tone = { watching: "violet", review: "warn", hit: "ok" }[k.status];
    return `<div class="a-stack">
      <div class="a-spread"><strong class="b-num">${T("app.b.goal.meter", v)}</strong><span class="a-badge${tone ? ` a-badge--${tone}` : ""}">${T(`app.b.goal.s.${k.status}`)}</span></div>
      <div class="a-meter" role="progressbar" aria-label="${T("app.b.goal.aria")}" aria-valuemin="0" aria-valuemax="${k.target}" aria-valuenow="${Math.min(k.value, k.target)}" aria-valuetext="${T("app.b.goal.meter", v)}"><i style="width:${Math.min(100, Math.round((k.value / k.target) * 100))}%"></i></div>
      <p class="a-small a-muted">${last ? T("app.b.goal.last", { when: EV.when(last.day, last.time) }) : T("app.b.goal.none", v)} ${T("app.b.goal.end", v)}</p>
    </div>`;
  }
  function statusKey(s) {
    const d = s.deal;
    if (d.stage !== "none") return d.stage;
    if (d.queued) return "queued";
    return s.brand.stage === "active" ? "none" : s.brand.stage; // new, consent_asked, brief_ask, brief_review
  }
  function status(s) {
    const d = s.deal;
    const keys = [statusKey(s)];
    if (d.stage === "locked" && partOf(s, "upfront") && isOut(partOf(s, "upfront"))) keys.push("upfront");
    if (goalOn(s)) keys.push(`goal.${d.kpi.status}`);
    if (s.creator.stopped && ["locked", "changes", "posted", "approved"].includes(d.stage)) keys.push("creatorStop");
    if (s.brand.stopped) keys.push("brandStop");
    const v = V(s);
    return keys.map((k) => `<p class="a-small">${T(`app.b.st.${k}`, v)}</p>`).join("");
  }
  // The live deal: who, its money word, the one quote, how it's paid out, the five steps and what's happening.
  function dealCard(s) {
    const w = word(s.deal.stage);
    return `<div class="a-card">${w ? `<div class="a-spread">${who(SARA)}${badge(w)}</div>` : `<p class="a-small a-muted">${T("app.b.home.noDeal")}</p>`}${quote(w ? deal(s).amount : s.deal.offerCents, w ? SARA.first : null)}${dealSchedule(s)}${tracker(s.deal.stage)}<div class="a-stack">${status(s)}</div></div>`;
  }
  function reviewWindow(s) {
    const d = s.deal;
    const n = Math.max(0, D.deal.reviewDays - (s.day - d.postedDay));
    return `<p class="a-small"><strong>${T("app.b.ap.window", { reviewDays: D.deal.reviewDays })}</strong> ${T(n === 1 ? "app.b.ap.left1" : "app.b.ap.leftN", { n, date: dayLabel(d.postedDay + D.deal.reviewDays) })}</p>`;
  }

  // ---------------- proof on every creator: brands only ever see checked numbers ----------------
  // Sara's Instagram counts only once she connected it and chose to show it. The fixtures are made up: who connected
  // Instagram and who didn't. X followers come from signing in with X, so they're checked too.
  const PROOF = { aisha: { ig: 41000, x: 2300 }, zoya: { ig: 87000, x: 12400 }, rohan: { ig: null, x: 3100 }, meera: { ig: 44000, x: 9800 }, arjun: { ig: null, x: 5200 } };
  function proof(s, key) {
    if (key !== "sara") return PROOF[key] || { ig: null, x: null };
    const ig = s.creator.ig;
    return { ig: ig?.show ? ig.followers : null, x: SARA.followers.x };
  }
  function proofPills(s, m) {
    const p = proof(s, m.key);
    return `<div class="b-proof">${p.ig ? EV.kit.pill(EV.t("app.b.pr.ig", { n: nf(p.ig) }), "ok") : EV.kit.pill(EV.t("app.b.pr.igNo"))}${p.x ? EV.kit.pill(EV.t("app.b.pr.x", { n: compact.format(p.x) })) : ""}${EV.kit.pill(record(m, s))}</div>`;
  }
  const whyLine = (key) => `<p class="a-small"><strong>${T("app.b.cr.whyT", { first: CAST[key].name.split(" ")[0] })}</strong> ${T(`app.b.why.${key}.1`)}.</p>`;

  // ---------------- brand/home: one next step, the live plan, the goal, the best match (G6.7) ----------------
  function cancelConfirm(s) {
    return `<div class="a-stack b-panel" role="group" aria-labelledby="b-cx-h"><h4 class="a-h2" id="b-cx-h" tabindex="-1">${T("app.b.cx.t")}</h4><p class="a-small">${T("app.b.cx.why", { ...V(s), ...killPreview(s) })}</p><div class="a-row">${btn(T("app.b.cx.yes"), 'data-act="cancel-yes"', "bad")}${btn(T("app.b.cx.no"), 'data-act="cancel-no"', "ghost")}</div></div>`;
  }
  // The jobs a deal can leave Glow with: their copy key and their button. Home shows only the first as its next step.
  function jobs(s) {
    const d = s.deal;
    const st = d.stage;
    const k = goalOn(s) && !["posted", "changes"].includes(st) ? d.kpi.status : null;
    const list = [];
    const add = (key, attrs) => list.push({ key, attrs });
    if (st === "disputed") add("dispute", 'data-route="brand/approvals"');
    if (k === "watching" || k === "review") add(k === "watching" ? "goal" : "review", 'data-route="brand/campaigns"');
    if (st === "approved" && d.approvedVia === "auto") add("auto", 'data-route="brand/approvals"');
    if (k === "hit" || k === "missed") add(k, 'data-route="brand/money"');
    if (st === "cancelled") add("cancelled", 'data-route="brand/money"');
    if (st === "settled") add("settled", 'data-route="brand/money"');
    if (st === "paid") add("receipt", 'data-route="brand/money"');
    if (st === "refunded") add("refund", 'data-route="brand/money"');
    if (st === "declined") add("passed", 'data-route="brand/creators"');
    return list;
  }
  const DEFAULT_WHO = { niches: ["Beauty", "Skincare"], minF: 10000, cities: [] };
  // The one next step: a title, one big number, one line, one button.
  function nextStep(s) {
    const d = s.deal;
    const v = V(s);
    const st = d.stage;
    if (st === "posted") return { key: "approve", big: v.due, attrs: 'data-act="review"', vars: { date: dayLabel(d.postedDay + D.deal.reviewDays) } };
    if (st === "agreed") return { key: "lock", big: v.total, attrs: 'data-act="lock"' };
    if (st === "countered") return { key: "counter", big: v.amount, attrs: 'data-route="brand/evra"' };
    if (s.brand.stage === "brief_review") return { key: "go", big: aed(d.offerCents), attrs: 'data-act="match-go"' };
    if (!s.brand.brief && st === "none" && !d.queued) {
      const n = fits(DEFAULT_WHO).length;
      return { key: "brief", big: String(n), attrs: 'data-route="brand/briefs"', vars: { n } };
    }
    const j = jobs(s)[0];
    return { key: "done", big: LOCKED.has(st) || st === "agreed" ? v.total : aed(d.offerCents), attrs: j ? j.attrs : 'data-route="brand/evra"', vars: { line: EV.t(j ? `app.b.job.${j.key}.t` : `app.b.st.${statusKey(s)}`, v), btn: EV.t(j ? `app.b.job.${j.key}.btn` : "app.b.next.done.evra", v), word: EV.t(word(st) ? `app.b.word.${word(st)}` : "app.b.next.done.none") } };
  }
  function nextCard(s) {
    const n = nextStep(s);
    const v = { ...V(s), ...n.vars };
    return `<section class="k-next-card" aria-labelledby="b-next-t"><span class="a-tiny">${T("app.b.next.kicker")}</span><h2 class="a-h2" id="b-next-t">${T(`app.b.next.${n.key}.t`, v)}</h2>
      <div><div class="k-big">${esc(n.big)}</div><span class="a-small">${T(`app.b.next.${n.key}.label`, v)}</span></div><p class="a-small">${T(`app.b.next.${n.key}.line`, v)}</p>
      ${btn(T(`app.b.next.${n.key}.btn`, v), n.attrs, "block")}</section>`;
  }
  const barParts = (s) => parts(s).map((m) => ({ key: m.key, cents: m.cents, status: LOCKED.has(s.deal.stage) ? m.status : undefined }));
  // The goal as a ring and the worker's checks, in the plan's own metric (views, likes or impressions).
  function goalViz(s) {
    const k = s.deal.kpi;
    if (!k) return "";
    const v = V(s);
    const last = k.checks[k.checks.length - 1];
    return `<div class="b-goal">${EV.kit.ring(k.value, k.target, { label: compact.format(k.value || 0), sub: EV.t("app.b.home.ringSub", { target: compact.format(k.target), metric: v.metric }), size: 112 })}<div>
      <div class="a-row">${EV.kit.pill(EV.t(`app.b.goal.s.${k.status === "frozen" || k.status === "closed" ? "review" : k.status}`), k.status === "hit" ? "ok" : "")}</div>${EV.kit.spark(k.checks, k.target)}
      <p class="a-tiny a-muted">${last ? T("app.b.goal.last", { when: EV.when(last.day, last.time) }) : T("app.b.goal.none", v)} ${T("app.b.goal.end", v)}</p></div></div>`;
  }
  function liveDeal(s) {
    const d = s.deal;
    const w = word(d.stage);
    if (!w && !s.brand.brief) return "";
    const v = V(s);
    const amount = w ? deal(s).amount : d.offerCents;
    return `<section class="a-card a-stack" aria-labelledby="b-live-h"><div class="a-spread"><h2 class="a-h2" id="b-live-h">${w ? T("app.b.home.liveT", v) : T("app.b.home.briefT")}</h2>${w ? badge(w) : ""}</div>
      ${EV.kit.planBar(barParts(s), { cur: "AED" })}
      <p class="a-small"><strong>${T("app.b.home.youPay", { total: aed(withFee(amount)) })}</strong> ${T("app.b.home.feeIn", { fee: aed(fee(amount)) })}</p>
      ${goalViz(s)}
      ${d.stage === "locked" ? (UI.cancelOpen ? cancelConfirm(s) : `<div>${btn(T("app.b.job.making.btn", v), 'data-act="cancel-open" aria-expanded="false"', "ghost")}</div>`) : ""}
      ${EV.kit.info(EV.t("app.b.home.infoT"), quote(amount, w ? SARA.first : null) + dealSchedule(s) + tracker(d.stage) + status(s))}</section>`;
  }
  function bestMatch(s) {
    const m = MATCHES[0];
    return `<section class="a-card a-stack" aria-labelledby="b-best-h"><div class="a-spread"><h2 class="a-h2" id="b-best-h">${T("app.b.home.bestT")}</h2>${EV.kit.pill(EV.t("app.b.cr.score", { score: m.score }), "ok")}</div>
      ${who(SARA)}${proofPills(s, m)}${whyLine(m.key)}<div><button type="button" class="k-link" data-route="brand/creators">${T("app.b.home.allCreators")}</button></div></section>`;
  }
  function home(ctx) {
    const s = ctx.state;
    return `<header class="a-stack"><h1 class="a-h1">${T("app.b.home.hi")} <em>${esc(D.brand.contact)}</em></h1><p class="a-lead">${T("app.b.home.lead")}</p><div class="a-row">${["G6.7", "DB2", "B2", "U2", "C10"].map(EV.tag).join("")}</div></header>`
      + nextCard(s) + liveDeal(s) + bestMatch(s);
  }

  // ---------------- brand/approvals: the queue, and the bridge to APPROVE / CHANGES / DISPUTE in X (DB2) ----------------
  function noteForm(v) {
    const err = UI.noteErr;
    return `<div class="a-stack b-panel">
      <label class="a-label" for="b-note">${T("app.b.ap.noteLabel", v)}</label>
      <textarea id="b-note" class="a-textarea" rows="3" data-k="note" aria-describedby="b-note-hint${err ? " b-note-err" : ""}"${err ? ' aria-invalid="true"' : ""}>${esc(UI.note)}</textarea>
      <p id="b-note-hint" class="a-small a-muted">${T("app.b.ap.noteHint", v)}</p>
      ${err ? `<p id="b-note-err" class="a-err" role="alert">${T("app.b.ap.noteEmpty", v)}</p>` : ""}
      <div class="a-row">${btn(T("app.b.ap.send"), 'data-act="changes-send"')}${btn(T("app.b.ap.cancel"), 'data-act="panel-close"', "ghost")}</div>
    </div>`;
  }
  function disputeForm(v) {
    const err = UI.reasonErr;
    return `<div class="a-stack b-panel" role="group" aria-labelledby="b-disp-h">
      <h4 class="a-h2" id="b-disp-h">${T("app.b.ap.dispT")}</h4>
      <p class="a-small">${T("app.b.ap.dispWhy", v)}</p>
      <label class="a-label" for="b-disp">${T("app.b.ap.dispLabel")}</label>
      <textarea id="b-disp" class="a-textarea" rows="3" data-k="reason" aria-describedby="b-disp-hint${err ? " b-disp-err" : ""}"${err ? ' aria-invalid="true"' : ""}>${esc(UI.reason)}</textarea>
      <p id="b-disp-hint" class="a-small a-muted">${T("app.b.ap.dispHint")}</p>
      ${err ? `<p id="b-disp-err" class="a-err" role="alert">${T("app.b.ap.dispErr")}</p>` : ""}
      <div class="a-row">${btn(T("app.b.ap.dispSend"), 'data-act="dispute-send"', "bad")}${btn(T("app.b.ap.cancel"), 'data-act="panel-close"', "ghost")}</div>
    </div>`;
  }
  const toggle = (mode, label) => btn(label, `data-act="panel" data-mode="${mode}" aria-expanded="${UI.mode === mode}"`, "ghost");
  const panel = (v) => (UI.mode === "note" ? noteForm(v) : UI.mode === "dispute" ? disputeForm(v) : "");
  // EVRA's live-post check (C10): live, with the paid-partnership label, and when it was checked.
  function liveCheck(d) {
    const c = d.liveCheck;
    if (!c) return "";
    const b = (ok, yes, no) => `<span class="a-badge a-badge--${ok ? "ok" : "warn"}">${T(ok ? yes : no)}</span>`;
    return `<div class="a-row" role="group" aria-label="${T("app.b.ap.checkT")}">${b(c.live, "app.b.ap.live", "app.b.ap.notLive")}${b(c.label, "app.b.ap.label", "app.b.ap.noLabel")}<span class="a-small a-muted">${T("app.b.ap.checked", { when: EV.when(c.day, c.time) })}</span></div>`;
  }
  function releases(s, v) {
    const up = partOf(s, "upfront");
    const k = partOf(s, "kpi");
    return `<div class="a-stack"><h3 class="a-h2">${T("app.b.ap.releaseT")}</h3><p class="a-small">${T("app.b.ap.now", v)}</p>${up && isOut(up) ? `<p class="a-small">${T("app.b.ap.upDone", v)}</p>` : ""}${k?.status === "pending" ? `<p class="a-small">${T("app.b.ap.held", v)}</p>` : ""}</div>`;
  }
  function queue(s, v) {
    const d = s.deal;
    const used = d.changes;
    if (d.stage === "posted") {
      const limit = used >= 1;
      return `<article class="a-card b-sel" aria-labelledby="b-post">
        <div class="a-spread">${who(SARA)}${badge("delivered")}</div>
        <p id="b-post"><strong>${T("app.b.ap.what", v)}</strong></p>
        <p class="a-small">${T("app.b.ap.link")}: <span class="b-code">${esc(d.postUrl || D.deal.postUrl)}</span></p>
        <p class="a-small a-muted">${T("app.b.ap.when", { when: when(lastLog(s, "post_link_received")) })}</p>
        ${liveCheck(d)}
        ${reviewWindow(s)}
        ${quote(deal(s).amount, SARA.first)}
        ${releases(s, v)}
        <p class="a-small">${T("app.b.ap.rounds", { used })}</p>
        <div class="a-row">${btn(T("app.b.ap.approve", v), 'data-act="approve"', "violet")}${limit ? btn(T("app.b.ap.ask"), 'disabled aria-describedby="b-limit"', "ghost") : toggle("note", T("app.b.ap.ask"))}${toggle("dispute", T("app.b.ap.dispute"))}</div>
        ${limit ? `<p class="a-small" id="b-limit">${T("app.b.ap.limit")}</p>` : ""}${panel(v)}
      </article>`;
    }
    if (d.stage === "changes") {
      return `<article class="a-card"><div class="a-spread">${who(SARA)}${badge("locked")}</div><h3 class="a-h2">${T("app.b.ap.waitT", v)}</h3><p class="a-small">${T("app.b.ap.waitWhy", v)}</p><p class="a-small">${T("app.b.ap.rounds", { used })}</p><div class="a-row">${toggle("dispute", T("app.b.ap.dispute"))}</div>${UI.mode === "dispute" ? disputeForm(v) : ""}</article>`;
    }
    if (d.stage === "disputed") {
      const by = d.dispute?.by === "creator" ? EV.t("app.b.ap.by.creator", v) : EV.t("app.b.ap.by.brand");
      return `<article class="a-card"><div class="a-spread">${who(SARA)}${badge("hold")}</div><h3 class="a-h2">${T("app.b.ap.openT")}</h3><p class="a-small">${T("app.b.ap.openWhy", { ...v, by, when: d.dispute ? EV.when(d.dispute.day, d.dispute.time) : "" })}</p>${liveCheck(d)}</article>`;
    }
    const next = d.stage === "agreed" ? `<p class="a-small">${T("app.b.ap.emptyLock", v)}</p>${btn(T("app.b.job.lock.btn", v), 'data-act="lock"', "violet")}` : d.stage === "locked" ? `<p class="a-small">${T("app.b.ap.emptyPost", v)}</p>` : "";
    return `<div class="a-card a-empty"><p>${T("app.b.ap.empty", v)}</p>${next}</div>`;
  }
  function doneList(s, v) {
    const d = s.deal;
    const row = (sub, w, title = T("app.b.ap.rowT", v)) => `<li><span class="b-col"><strong>${title}</strong><span class="a-small a-muted">${sub}</span></span>${badge(w)}</li>`;
    const at = (name) => when(lastLog(s, name));
    const goal = partOf(s, "kpi")?.status === "pending" && goalOn(s) ? ` ${T("app.b.ap.rowGoal", v)}` : "";
    const rows = [];
    if (d.stage === "approved") rows.push(row(T(d.approvedVia === "auto" ? "app.b.ap.rowAuto" : "app.b.ap.rowApproved", { ...v, when: at("approved") }) + goal, "paid"));
    if (d.stage === "paid") rows.push(row(T("app.b.ap.rowPaid", { when: at("received"), receipt: d.receipt }) + goal, "paid"));
    if (d.stage === "refunded") rows.push(row(T("app.b.ap.rowRefund", { when: at("refunded"), receipt: d.receipt }), "refunded"));
    if (d.stage === "cancelled") rows.push(row(T("app.b.ap.rowCancelled", { ...v, when: at("deal_cancelled") }), "cancelled"));
    if (d.stage === "settled") rows.push(row(T("app.b.ap.rowSettled", { ...v, when: at("dispute_settled") }), "paid"));
    for (const r of earlier(s).reverse()) rows.push(row(T(r.refund ? "app.b.ap.rowRefund" : "app.b.ap.rowPaid", r), r.refund ? "refunded" : "paid", T("app.b.ap.earlier", v)));
    return rows.length ? `<ul class="a-list">${rows.join("")}</ul>` : `<p class="a-small a-muted">${T("app.b.ap.doneEmpty")}</p>`;
  }
  function approvals(ctx) {
    const s = ctx.state;
    const v = V(s);
    return head("ap", ["DB2", "B1", "X7", "C10", "U2", "PB1"], v)
      + `<div class="a-note a-stack"><strong>${T("app.b.ap.bridgeT")}</strong><p>${T("app.b.ap.bridge")}</p></div>`
      + section("b-queue", T("app.b.ap.queue", { n: s.deal.stage === "posted" ? 1 : 0 }), queue(s, v))
      + section("b-done", T("app.b.ap.done"), `<div class="a-card a-card--flat">${doneList(s, v)}</div>`);
  }

  const invitedIn = (s) => s.log.some((e) => e.name === "invites_sent");
  // ---------------- brand/briefs: the brief in the app, seven screens on the shared wizard (tap instead of type) ----------------
  const MAKES = [["Reel", "Reels", "🎬"], ["Story", "Stories", "◔"], ["Post", "Posts", "▦"], ["Video", "Videos", "▶"]];
  const CITIES = [...new Set(Object.values(CAST).map((c) => c.city))];
  const workText = (w) => MAKES.filter(([k]) => w[k]).map(([k, many]) => `${w[k]} ${w[k] === 1 ? k : many}`).join(" + ");
  const nichesOf = (c) => (c.key === "sara" ? SARA.niches.map(cap1) : [c.niche]);
  // Who fits: niche, size and city (no city picked = anywhere).
  const fits = (a) => Object.values(CAST).filter((c) => nichesOf(c).some((n) => a.niches.includes(n)) && c.followers >= a.minF && (!a.cities.length || a.cities.includes(c.city)));
  const planOf = (a, plan = a.plan) => (plan === "upfront" ? { upfrontPct: a.upPct, kpiPct: 0 } : plan === "kpi" ? { upfrontPct: 0, kpiPct: a.kpiPct, kpi: { metric: a.metric, target: a.target, days: +a.days } } : { upfrontPct: 0, kpiPct: 0 });
  const termsOf = (a, plan) => EV.engine.terms(planOf(a, plan));
  const offerOf = (a) => (a.budget === toAed(a.cents0) ? a.cents0 : fromAed(a.budget)); // an untouched budget keeps the brief's exact cents
  const fmtF = (v) => (v ? EV.t("app.b.bw.minF", { n: compact.format(v) }) : EV.t("app.b.bw.anySize"));
  const fmtTarget = (v, a) => `${compact.format(v)} ${a.metric}`;
  const planVars = (a) => ({ up: a.upPct, rest: 100 - a.kpiPct, pct: a.kpiPct, target: nf(a.target), metric: a.metric, days: a.days, first: SARA.first });
  function briefInit(ctx) {
    const br = ctx.state.brand.brief;
    const t = br?.terms || {};
    const work = { Reel: 0, Story: 0, Post: 0, Video: 0 };
    for (const [, n, kind] of String(br?.work || D.deal.work).matchAll(/(\d+)\s*(reel|stor|post|video)/gi)) work[MAKES.find(([k]) => k.toLowerCase().startsWith(kind.toLowerCase()))[0]] = +n;
    const cents0 = br?.offerCents ?? D.deal.offerCents;
    return {
      text: br?.text || EV.t("app.b.bw.eg"), work, ...DEFAULT_WHO, niches: [...DEFAULT_WHO.niches], cities: [], cents0, budget: toAed(cents0),
      plan: br ? t.plan : null, upPct: t.upfrontPct || D.pay.upfrontPct, kpiPct: t.kpiPct || D.pay.kpiPct, metric: t.kpi?.metric || D.pay.kpiMetric, target: t.kpi?.target || D.pay.kpiTarget, days: String(t.kpi?.days || D.pay.kpiDays),
    };
  }
  const label = (id) => `<p class="a-label">${T(id)}</p>`;
  function planCard(a, key) {
    const on = a.plan === key;
    const c = offerOf(a);
    const pv = planVars(a);
    const hint = key === "upfront" && a.upPct === 50 ? "app.b.bw.p.upfront.half" : `app.b.bw.p.${key}.hint`;
    const controls = !on ? ""
      : key === "upfront" ? EV.kit.ruler("upPct", { min: 10, max: 90, step: 5, value: a.upPct, fmt: (v) => EV.t("app.b.bw.upNow", { pct: v }), label: EV.t("app.b.bw.upLabel") })
      : key === "kpi" ? `${label("app.b.bw.metric")}${EV.kit.chips("metric", ["views", "likes", "impressions"].map((m) => ({ v: m, label: EV.t(`app.b.bw.m.${m}`) })), [a.metric], { multi: false })}<p class="a-tiny a-muted">${T("app.b.bw.metricNote")}</p>
        ${label("app.b.bw.target")}${EV.kit.ruler("target", { min: 1000, max: 100000, step: 1000, value: a.target, fmt: (v) => fmtTarget(v, a), label: EV.t("app.b.bw.target") })}
        ${label("app.b.bw.days")}${EV.kit.chips("days", ["7", "14", "30"].map((d) => ({ v: d, label: EV.t("app.b.bw.daysN", { n: d }) })), [a.days], { multi: false })}
        ${label("app.b.bw.kpiPct")}${EV.kit.ruler("kpiPct", { min: 10, max: 90, step: 5, value: a.kpiPct, fmt: (v) => EV.t("app.b.bw.atGoal", { pct: v }), label: EV.t("app.b.bw.kpiPct") })}` : "";
    return `<div class="b-pc" data-on="${on ? 1 : 0}"><button type="button" class="k-opt" data-k-pick="plan" data-v="${key}" data-multi="0" role="radio" aria-checked="${on}"><span class="k-ol"><strong>${T(`app.b.bw.p.${key}`)}</strong><span>${T(hint, pv)}</span></span><span class="k-tick" aria-hidden="true">${on ? "✓" : ""}</span></button>
      ${EV.kit.planBar(EV.kit.partsFromTerms(termsOf(a, key), c), { cur: "AED" })}
      <p class="a-small"><strong>${T("app.b.bw.total", { total: aed(withFee(c)) })}</strong></p><p class="a-tiny a-muted">${T(`app.b.bw.p.${key}.trust`, pv)}</p>${controls}</div>`;
  }
  const BW = EV.kit.wizard({
    key: "brand-brief",
    init: briefInit,
    sample: (ctx) => ({ ...briefInit(ctx), plan: "upfront" }),
    lastLabel: EV.t("app.b.bw.send"),
    steps: [
      { id: "what", ok: (a) => a.text.trim().length > 2,
        html: (a) => `${EV.kit.q(EV.t("app.b.bw.q.what"), EV.t("app.b.bw.s.what"))}<label class="sr" for="b-bw-text">${T("app.b.bw.q.what")}</label><textarea id="b-bw-text" class="a-textarea" rows="5" maxlength="240" data-k-field="text">${esc(a.text)}</textarea>` },
      { id: "work", ok: (a) => MAKES.some(([k]) => a.work[k] > 0),
        html: (a) => `${EV.kit.q(EV.t("app.b.bw.q.work"), EV.t("app.b.bw.s.work"))}<div class="k-opts">${MAKES.map(([k, , ic]) => {
          const n = a.work[k];
          const what = EV.t(`app.b.bw.make.${k}`);
          return `<div class="b-cnt" data-on="${n ? 1 : 0}"><span class="k-ic" aria-hidden="true">${ic}</span><strong class="b-col">${esc(what)}</strong><button type="button" class="b-pm" data-k-act="dec" data-v="${k}" aria-label="${T("app.b.bw.less", { what })}"${n ? "" : " disabled"}>−</button><output class="b-num" aria-live="polite">${n}</output><button type="button" class="b-pm" data-k-act="inc" data-v="${k}" aria-label="${T("app.b.bw.more", { what })}"${n >= 10 ? " disabled" : ""}>+</button></div>`;
        }).join("")}</div><p class="a-small">${workText(a.work) ? T("app.b.bw.each", { work: workText(a.work) }) : T("app.b.bw.pickOne")}</p>` },
      { id: "who", ok: (a) => fits(a).length > 0, fmt: { minF: fmtF },
        html: (a) => {
          const n = fits(a).length;
          return `${EV.kit.q(EV.t("app.b.bw.q.who"), EV.t("app.b.bw.s.who"))}${label("app.b.bw.niche")}${EV.kit.chips("niches", D.niches.map((x) => ({ v: x, label: x })), a.niches)}
            ${label("app.b.bw.size")}${EV.kit.ruler("minF", { min: 0, max: 100000, step: 5000, value: a.minF, fmt: fmtF, label: EV.t("app.b.bw.size") })}
            ${label("app.b.bw.city")}${EV.kit.chips("cities", CITIES.map((x) => ({ v: x, label: x })), a.cities)}<p class="a-tiny a-muted">${T("app.b.bw.anyCity")}</p>
            <p class="b-fit" aria-live="polite"><strong class="b-big">${n}</strong> ${T(n === 1 ? "app.b.bw.fit1" : "app.b.bw.fitN")}</p>`;
        } },
      { id: "budget", ok: (a) => a.budget > 0, fmt: { budget: (v) => dh(v) },
        html: (a) => {
          const c = offerOf(a);
          return `${EV.kit.q(EV.t("app.b.bw.q.budget"), EV.t("app.b.bw.s.budget"))}${EV.kit.ruler("budget", { min: 300, max: 4000, step: 10, value: a.budget, fmt: (v) => dh(v), band: [toAed(D.range.lowCents), toAed(D.range.highCents)], bandLabel: EV.t("app.b.bw.band", { sample: D.range.sample }), label: EV.t("app.b.bw.q.budget") })}
            <dl class="b-quote"><div><dt>${T("app.b.bw.inr")}</dt><dd>${esc(EV.money(c, "INR"))}</dd></div><div><dt>${T("app.b.q.fee")}</dt><dd>${aed(fee(c))}</dd></div><div class="b-total"><dt>${T("app.b.bw.perCreator")}</dt><dd>${aed(withFee(c))}</dd></div></dl>`;
        } },
      { id: "pay", ok: (a) => PLAN_KEYS.includes(a.plan), fmt: { upPct: (v) => EV.t("app.b.bw.upNow", { pct: v }), kpiPct: (v) => EV.t("app.b.bw.atGoal", { pct: v }), target: fmtTarget },
        html: (a) => `${EV.kit.q(EV.t("app.b.bw.q.pay"), EV.t("app.b.bw.s.pay"))}<div class="a-stack" role="radiogroup" aria-label="${T("app.b.bw.q.pay")}">${["approval", "upfront", "kpi"].map((k) => planCard(a, k)).join("")}</div><p class="a-small">${T("app.b.bw.payTrust")}</p>` },
      { id: "find",
        html: (a, ctx) => {
          const list = fits(a);
          const c = offerOf(a);
          const counts = { niche: list.length, rates: list.filter((x) => x.reelCents <= c).length, ig: list.filter((x) => proof(ctx.state, x.key).ig).length };
          const sara = list.some((x) => x.key === "sara");
          return `<div class="a-row">${EV.evi(44)}${EV.kit.q(EV.t("app.b.bw.q.find"))}</div><ol class="b-find">${Object.entries(counts).map(([k, n]) => `<li><span class="b-tickc" aria-hidden="true">✓</span><span class="b-col"><strong>${T(`app.b.bw.f.${k}`, { n })}</strong><span class="a-tiny a-muted">${T(`app.b.bw.f.${k}.how`)}</span></span></li>`).join("")}</ol>
            ${sara ? `<div class="a-card a-stack">${who(SARA)}${proofPills(ctx.state, MATCHES[0])}${whyLine("sara")}</div>` : ""}`;
        } },
      { id: "review",
        html: (a) => {
          const c = offerOf(a);
          const t = termsOf(a);
          return `${EV.kit.q(EV.t("app.b.bw.q.review"), EV.t("app.b.bw.s.review"))}<div class="a-card a-stack">${EV.kit.facts([
            [EV.t("app.b.br.sum.product"), esc(a.text.trim())],
            [EV.t("app.b.br.sum.work"), esc(workText(a.work))],
            [EV.t("app.b.br.sum.niches"), T("app.b.bw.whoSum", { niches: a.niches.join(", "), size: fmtF(a.minF), cities: a.cities.join(", ") || EV.t("app.b.bw.anywhere"), n: fits(a).length })],
            [EV.t("app.b.br.sum.budget"), `${aed(c)} · ${T("app.b.bw.total", { total: aed(withFee(c)) })}`],
            [EV.t("app.b.br.sum.pay"), esc(cap1(planText(t)))],
          ])}${EV.kit.planBar(EV.kit.partsFromTerms(t, c), { cur: "AED" })}</div><p class="a-small a-muted">${T("app.b.br.inviteRules")}</p>`;
        } },
    ],
    act(name, ds, a) {
      const n = a.work[ds.v] || 0;
      a.work[ds.v] = Math.max(0, Math.min(10, n + (name === "inc" ? 1 : -1)));
    },
    finish(a, ctx) {
      UI.briefEdit = false;
      if (!EV.state().brand.consent) ctx.dispatch({ t: "web", a: "app_join", data: { who: "brand" } });
      ctx.dispatch({ t: "web", a: "brief_saved", data: { text: a.text.trim(), offerCents: offerOf(a), work: workText(a.work), terms: planOf(a), ch: "app" } });
    },
    doneHtml: () => EV.kit.done({ title: EV.t("app.b.bw.doneT"), line: EV.t("app.b.bw.doneLine"), back: false }),
  });
  // A brief Evra already has: its plan, the total and where the match card is.
  function briefSummary(s) {
    const b = s.brand.brief;
    const d = s.deal;
    const v = V(s);
    const c = d.offerCents;
    const msg = [...s.threads.brand].reverse().find((m) => m.link === "match");
    const st = s.brand.stage === "active" ? (d.queued ? "queued" : "sent") : s.links.match?.opened ? "opened" : "waiting";
    const where = { when: msg ? EV.when(msg.day, msg.time) : "", ch: EV.t(msg?.ch === "app" ? "app.b.bw.inApp" : "app.b.bw.onX") };
    const review = s.brand.stage === "brief_review";
    return head("bs", ["F9a", "B2", "B1"])
      + `<section class="a-card a-stack" aria-labelledby="b-bs-h"><h2 class="a-h2" id="b-bs-h">${T("app.b.bs.yours")}</h2><p><strong>${esc(b.text)}</strong></p><p class="a-small">${esc(b.work)} · ${esc(cap1(planText(terms0(s))))}</p>
        ${EV.kit.planBar(EV.kit.partsFromTerms(terms0(s), c), { cur: "AED" })}<p class="b-big">${aed(withFee(c))}</p><p class="a-small a-muted">${T("app.b.bs.total", { offer: aed(c), fee: aed(fee(c)) })}</p></section>`
      + `<section class="a-card a-stack" aria-live="polite"><div class="a-row b-who">${EV.evi(30)}<p><strong>${T(`app.b.bs.st.${st}`, { ...v, ...where })}</strong></p></div>
        ${review ? `${btn(T("app.b.job.go.btn", v), 'data-act="match-go"', "violet a-btn--block")}${btn(T("app.b.bs.edit"), 'data-act="brief-edit"', "ghost a-btn--block")}` : `<p class="a-small a-muted">${T("app.b.bs.locked")}</p>`}</section>`;
  }
  function briefs(ctx) {
    const s = ctx.state;
    const b = s.brand;
    const has = b.brief && ["brief_review", "active"].includes(b.stage);
    if (ctx.kitStep == null && has && !UI.briefEdit) return briefSummary(s);
    if (ctx.kitStep == null && !has && BW.state()?.finished) BW.reset(); // a new story: start the brief again
    return BW.render(ctx);
  }

  // ---------------- brand/creators: matches, compare and the vetting report (F9b, K4, C7) ----------------
  function record(m, s) {
    const deals = m.key === "sara" ? s.creator.payouts : m.deals;
    if (deals >= 5) return EV.t("app.b.cr.record", { rating: m.rating, deals, onTime: m.onTime });
    return EV.t(deals === 1 ? "app.b.cr.new1" : deals ? "app.b.cr.newN" : "app.b.cr.new", { deals });
  }
  const reasons = (key) => {
    const out = [];
    for (let i = 1; EV.copy.has(`app.b.why.${key}.${i}`); i++) out.push(`<li>${T(`app.b.why.${key}.${i}`)}</li>`);
    return out.join("");
  };
  function creators(ctx) {
    const s = ctx.state;
    const v = V(s);
    const full = UI.compare.length >= 3;
    const now = word(s.deal.stage);
    const rows = MATCHES.map((m) => {
      const c = CAST[m.key];
      const live = m.key === "sara" && now && !CLOSED.includes(now) && now;
      const on = UI.compare.includes(m.key);
      return `<li class="b-li">
        <div class="a-spread">${who(c)}<span class="a-badge${m.score >= 80 ? " a-badge--ok" : ""}">${T("app.b.cr.score", { score: m.score })}</span></div>
        ${proofPills(s, m)}
        <p class="a-small">${T("app.b.cr.stats", { eng: m.eng, reel: aed(c.reelCents) })}</p>
        <p class="a-small"><strong>${T("app.b.cr.whyT", { first: c.name.split(" ")[0] })}</strong></p><ul class="a-small b-why">${reasons(m.key)}</ul>
        <div class="a-spread"><span class="a-badge">${live ? T("app.b.cr.live", { word: EV.t(`app.b.word.${live}`) }) : T(`app.b.cr.src.${m.src}`)}</span>
          <label class="b-opt"><input type="checkbox" data-cmp="${m.key}"${on ? " checked" : ""}${full && !on ? ' disabled aria-describedby="b-cmp-max"' : ""}>${T("app.b.cr.compare")}</label></div>
      </li>`;
    }).join("");
    const picked = MATCHES.filter((m) => UI.compare.includes(m.key));
    const ROWS = [
      ["score", (m) => m.score],
      ["reel", (m) => aed(CAST[m.key].reelCents)],
      ["followers", (m) => (proof(s, m.key).ig ? compact.format(proof(s, m.key).ig) : EV.t("app.b.pr.notConnected"))],
      ["eng", (m) => `${m.eng}%`],
      ["audience", (m) => EV.t(`app.b.cr.aud.${m.aud}`)],
      ["record", (m) => record(m, s)],
    ];
    const table = picked.length >= 2
      ? `<div class="a-scroll-x"><table class="a-table"><caption class="sr">${T("app.b.cr.cmpCap")}</caption><thead><tr><td></td>${picked.map((m) => `<th scope="col">${esc(CAST[m.key].name)}</th>`).join("")}</tr></thead><tbody>${ROWS.map(([k, f]) => `<tr><th scope="row">${T(`app.b.cr.row.${k}`)}</th>${picked.map((m) => `<td>${esc(f(m))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<p class="a-small a-muted">${T("app.b.cr.cmpHint")}</p>`;
    const aud = ["growth", "eng", "where", "who", "sample"].map((k) => `<dt>${T(`app.b.cr.a.${k}`)}</dt><dd>${T(`app.b.cr.a.${k}V`)}</dd>`).join("");
    const caps = [1, 2, 3].map((i) => `<li class="b-li"><q>${T(`app.b.cr.cap.${i}`)}</q><span class="a-small a-muted">${T(`app.b.cr.capNote.${i}`)}</span></li>`).join("");
    const rate = D.deal.amountCents; // her rate card for this package
    const vet = `<p class="a-small a-muted">${T("app.b.cr.vetSrc")}</p><div class="a-grid">
      <div class="a-card a-card--flat"><h3 class="a-h2">${T("app.b.cr.audT")}</h3><dl class="a-kv">${aud}</dl></div>
      <div class="a-card a-card--flat"><h3 class="a-h2">${T("app.b.cr.safeT")}</h3><p class="a-small">${T("app.b.cr.safeLead")}</p><ul class="a-list">${caps}</ul></div>
      <div class="a-card a-card--flat"><h3 class="a-h2">${T("app.b.cr.rivalsT")}</h3><p class="a-small">${T("app.b.cr.rivalsLead")}</p><p class="a-small">${T("app.b.cr.rival.1")}</p></div>
      <div class="a-card a-card--flat"><h3 class="a-h2">${T("app.b.cr.fairT")}</h3><p class="b-num">${T("app.b.cr.fairRange", { low: aed(FAIR.low), high: aed(FAIR.high) })}</p><p class="a-small a-muted">${T("app.b.cr.fairBasis")}</p><p class="a-small">${T(rate >= FAIR.low && rate <= FAIR.high ? "app.b.cr.fairIn" : "app.b.cr.fairOut", { amount: aed(rate) })}</p></div>
    </div>`;
    return head("cr", ["F9b", "K4", "C7", "R5", "G4.6"])
      + section("b-matches", T("app.b.cr.matches"), `<p class="a-small a-muted">${T("app.b.cr.basis")}</p><div class="a-card a-card--flat"><ul class="a-list">${rows}</ul></div><p class="a-small a-muted" id="b-cmp-max" aria-live="polite">${full ? T("app.b.cr.cmpMax") : ""}</p>`)
      + section("b-compare", T("app.b.cr.cmpT"), table)
      + section("b-vet", `${T("app.b.cr.vetT", v)} <span class="a-badge a-badge--ok">${T("app.b.cr.vetOk")}</span>`, vet)
      + `<div class="a-note a-stack"><strong>${T("app.b.cr.mirrorT")}</strong><p>${T("app.b.cr.mirror", v)}</p></div>`;
  }

  // ---------------- brand/campaigns: the SPF launch board, plans and likes goals, burn-down and drop windows (C6) ----------------
  function boardCards(s) {
    const d = s.deal;
    const v = V(s);
    const cards = [];
    const w = word(d.stage);
    const invited = invitedIn(s);
    const plan = `<p class="a-small a-muted">${T("app.b.ca.plan", { plan: planText(terms0(s)) })}</p>`;
    // Sara's card carries her plan and, with a likes goal, the goal's meter (C10). A settled deal shows the settled amount (PB1).
    if (w && !CLOSED.includes(w)) cards.push({ c: SARA, w, cents: d.stage === "settled" ? d.settleCents : deal(s).amount, line: T(`app.b.ca.s.${d.stage}`, v), extra: plan + (goalOn(s) ? goalBlock(s) : "") });
    else if (d.queued || invited) cards.push({ c: SARA, w: "offer", cents: d.offerCents, line: T(d.queued ? "app.b.ca.s.queued" : "app.b.ca.invited"), extra: plan });
    // On GO, @evra asks 3 matching creators: Sara and these two. A queued brief means nobody was free, so none were asked.
    const asked = s.brand.stage === "active" && !d.queued ? ["aisha", "zoya"] : [];
    for (const k of TOP5.slice(1)) {
      if (asked.includes(k) || invited) cards.push({ c: CAST[k], w: "offer", cents: d.offerCents, line: T(asked.includes(k) ? "app.b.ca.asked" : "app.b.ca.invited"), extra: plan });
    }
    return cards;
  }
  function burn(s, cards) {
    const wk = (day) => Math.min(WEEKS.length - 1, Math.max(0, Math.floor((day + 3) / 7)));
    const now = wk(s.day);
    const lockDay = lastLog(s, "locked")?.day ?? s.day;
    const spent = deal(s).total - pot(s).back; // locked money minus anything that came back
    // Locked money counts from its week; anything still at Offer or Agreed is projected for next week.
    const items = cards.map((c) => (["locked", "delivered", "hold", "paid"].includes(c.w) ? { week: wk(lockDay), cents: spent } : { week: now + 1, cents: c.cents + fee(c.cents) }));
    if (s.deal.stage === "cancelled") items.push({ week: wk(lockDay), cents: spent }); // the kill fee was spent
    return `<ul class="a-list">${WEEKS.map((label, i) => {
      const left = BUDGET - items.filter((x) => x.week <= i).reduce((sum, x) => sum + x.cents, 0);
      const pct = Math.max(0, Math.min(100, Math.round((left / BUDGET) * 100)));
      return `<li class="b-li"><div class="a-spread"><span class="a-row">${T("app.b.ca.week", { week: label })}${i === now ? ` <span class="a-badge a-badge--ink">${T("app.b.ca.thisWeek")}</span>` : ""}${i > now ? ` <span class="a-badge">${T("app.b.ca.projected")}</span>` : ""}</span><strong class="b-num">${aed(left)}</strong></div><div class="a-meter" role="img" aria-label="${T("app.b.ca.left", { left: aed(left), budget: aed(BUDGET) })}"><i style="width:${pct}%"></i></div></li>`;
    }).join("")}</ul>`;
  }
  function campaigns(ctx) {
    const s = ctx.state;
    const v = V(s);
    const cards = boardCards(s);
    const cols = WORDS.map((w) => {
      const mine = cards.filter((c) => (c.w === "hold" ? "delivered" : c.w) === w); // a disputed deal stays under Delivered, on hold
      return `<section class="a-stack" aria-label="${T(`app.b.word.${w}`)}"><h3 class="a-row a-h2">${badge(w)}<span class="a-small a-muted">${mine.length}</span></h3>${mine.map((c) => `<div class="a-card a-card--flat">${who(c.c, aed(c.cents))}${c.w === "hold" ? `<div>${badge("hold")}</div>` : ""}<p class="a-small">${c.line}</p>${c.extra}</div>`).join("") || `<p class="a-small a-muted">${T("app.b.ca.colEmpty")}</p>`}</section>`;
    }).join("");
    const closed = ["declined", ...CLOSED].includes(s.deal.stage) ? `<p class="a-small a-muted">${T(`app.b.ca.closed.${s.deal.stage}`, v)}</p>` : "";
    const st = ctx.settings;
    const windows = WINDOWS.map((w) => `<div class="a-card a-card--flat"><div class="a-spread"><h3 class="a-h2">${T(`app.b.ca.w.${w.key}`)}</h3><span class="a-badge${w.open ? " a-badge--ok" : ""}">${T(w.open ? "app.b.ca.open" : "app.b.ca.planned")}</span></div><p>${T(`app.b.ca.w.${w.key}Dates`)}</p><p class="a-small a-muted">${T(`app.b.ca.w.${w.key}Note`)}</p>${w.cap && st.D11 ? `<p class="a-small">${T("app.b.ca.cap", { taken: w.taken, cap: w.cap })}</p>` : ""}</div>`).join("");
    return head("ca", ["C6", "C10", "PB1", "G9.5", "G10.5", "U2"])
      + section("b-board", T(cards.length === 1 ? "app.b.ca.board1" : "app.b.ca.board", { n: cards.length }), `<p class="a-small a-muted">${T("app.b.ca.budget", { budget: aed(BUDGET) })}</p>${cards.length ? `<div class="b-board">${cols}</div>` : `<div class="a-card a-empty"><p>${T("app.b.ca.empty")}</p></div>`}${closed}`)
      + section("b-burn", T("app.b.ca.burnT"), `<p class="a-small a-muted">${T("app.b.ca.burnLead")}</p><div class="a-card a-card--flat">${burn(s, cards)}</div>`)
      + section("b-windows", T("app.b.ca.windowsT"), `<div class="a-note a-stack"><strong>${T("app.b.ca.ruleT")}</strong><p>${T("app.b.ca.rule")}</p></div><div class="a-grid">${windows}</div>`);
  }

  // ---------------- brand/challenges: a set price per approved video (the MVP's /challenges) ----------------
  const CH_RANGE = { price: [37, 18363], slots: [1, 200], cap: [1, 10] }; // the MVP's $10–$5,000 per video, in dirhams
  const whole = (v) => (/^\d{1,7}$/.test(String(v).trim()) ? +String(v).trim() : null);
  function chErrors(f) {
    const bad = [];
    const title = f.title.trim();
    if (title.length < 3 || title.length > 80) bad.push("title");
    const brief = f.brief.trim();
    if (brief.length < 20 || brief.length > 2000) bad.push("brief");
    for (const k of ["price", "slots", "cap"]) {
      const n = whole(f[k]);
      if (n == null || n < CH_RANGE[k][0] || n > CH_RANGE[k][1]) bad.push(k);
    }
    return bad;
  }
  const chTotal = (f) => {
    const budget = (whole(f.price) || 0) * (whole(f.slots) || 0);
    return T("app.b.ch.f.total", { budget: dh(budget), fee: aed(fee(fromAed(budget))) });
  };
  function chCard(ch) {
    const price = fromAed(ch.price);
    const paid = ch.entries.filter((e) => e.status === "paid").length;
    const left = Math.max(0, ch.slots - paid);
    const budget = price * ch.slots;
    const v = { price: aed(price), slots: ch.slots, cap: ch.cap, budget: aed(budget), fee: aed(fee(budget)), total: aed(withFee(budget)), spent: aed(price * paid), paid, n: left };
    const waiting = ch.entries.filter((e) => e.status === "submitted");
    const done = ch.entries.filter((e) => e.status !== "submitted");
    const entry = (e) => {
      const c = CAST[e.key];
      const name = c.name.split(" ")[0];
      const sent = EV.when(e.day, e.time);
      const sub = e.status === "paid" ? T("app.b.ch.paidAt", { sent, when: EV.when(e.paid.day, e.paid.time) }) : T("app.b.ch.sent", { when: sent });
      const acts = e.status !== "submitted" ? ""
        : UI.ch.confirm === e.id
          ? `<div class="a-stack b-panel" role="group" aria-labelledby="b-chq-${e.id}"><p class="a-small" id="b-chq-${e.id}" tabindex="-1">${T("app.b.ch.rejectQ", { name })}</p><div class="a-row">${btn(T("app.b.ch.rejectYes"), `data-act="ch-reject-yes" data-c="${ch.id}" data-id="${e.id}"`, "bad")}${btn(T("app.b.ch.keep"), `data-act="ch-reject-no" data-id="${e.id}"`, "ghost")}</div></div>`
          : `<div class="a-row">${btn(T("app.b.ch.approve", v), left ? `data-act="ch-approve" data-c="${ch.id}" data-id="${e.id}"` : `disabled aria-describedby="b-chfull-${ch.id}"`)}${btn(T("app.b.ch.reject"), `data-act="ch-reject" data-id="${e.id}"`, "ghost")}</div>`;
      return `<li class="b-li"><div class="a-spread">${who(c)}<span class="a-badge${e.status === "paid" ? " a-badge--ok" : ""}">${T(`app.b.ch.s.${e.status}`)}</span></div><p class="a-small"><span class="b-code">${esc(e.url)}</span></p><p class="a-small a-muted">${sub}</p>${acts}</li>`;
    };
    return `<article class="a-card" aria-labelledby="b-ch-${ch.id}">
      <div class="a-spread"><h3 class="a-h2" id="b-ch-${ch.id}" tabindex="-1">${esc(ch.title)}</h3><span class="a-badge${left ? " a-badge--ok" : ""}">${left ? T(left === 1 ? "app.b.ch.left1" : "app.b.ch.leftN", v) : T("app.b.ch.closed")}</span></div>
      <p class="b-num">${T("app.b.ch.price", v)}</p>
      <p class="a-small a-muted">${T("app.b.ch.terms", v)}</p>
      <p class="a-small">${T("app.b.ch.budget", v)}</p>
      <div class="a-meter" role="progressbar" aria-label="${T("app.b.ch.meter")}" aria-valuemin="0" aria-valuemax="${ch.slots}" aria-valuenow="${paid}"><i style="width:${Math.round((paid / ch.slots) * 100)}%"></i></div>
      <p class="a-small">${T("app.b.ch.spent", v)}</p>
      <details class="b-details"><summary>${T("app.b.ch.what")}</summary><p class="a-small">${esc(ch.brief)}</p></details>
      <h4 class="a-h2">${T("app.b.ch.queue", { n: waiting.length })}</h4>
      ${waiting.length ? `<ul class="a-list">${waiting.map(entry).join("")}</ul>` : `<p class="a-small a-muted">${T(ch.entries.length ? "app.b.ch.queueEmpty" : "app.b.ch.noEntries")}</p>`}
      ${left ? "" : `<p class="a-small" id="b-chfull-${ch.id}">${T("app.b.ch.full")}</p>`}
      ${done.length ? `<h4 class="a-h2">${T("app.b.ch.reviewed")}</h4><ul class="a-list">${done.map(entry).join("")}</ul>` : ""}
    </article>`;
  }
  function chForm() {
    const f = UI.ch.form;
    const errs = UI.ch.errs;
    const desc = (k, hint) => {
      const ids = [hint ? `b-cf-${k}-hint` : "", errs.includes(k) ? "b-cf-err" : ""].filter(Boolean).join(" ");
      return `${ids ? ` aria-describedby="${ids}"` : ""}${errs.includes(k) ? ' aria-invalid="true"' : ""}`;
    };
    const field = (k, input) => `<div class="a-stack b-field"><label class="a-label" for="b-cf-${k}">${T(`app.b.ch.f.${k}`)}</label>${input}</div>`;
    const num = (k) => field(k, `<input id="b-cf-${k}" class="a-input" data-cf="${k}" inputmode="numeric" autocomplete="off" value="${esc(f[k])}"${desc(k)}>`);
    return `<div class="a-card a-stack">
      ${field("title", `<input id="b-cf-title" class="a-input" data-cf="title" maxlength="80" autocomplete="off" value="${esc(f.title)}"${desc("title")}>`)}
      ${field("brief", `<textarea id="b-cf-brief" class="a-textarea" rows="3" data-cf="brief" maxlength="2000"${desc("brief", true)}>${esc(f.brief)}</textarea><p class="a-small a-muted" id="b-cf-brief-hint">${T("app.b.ch.f.briefHint")}</p>`)}
      <div class="b-fields">${num("price")}${num("slots")}${num("cap")}</div>
      <p class="a-small a-muted" data-ch-total>${chTotal(f)}</p>
      ${errs.length ? `<div class="a-note a-note--bad" role="alert" id="b-cf-err"><ul class="a-small b-why">${errs.map((k) => `<li>${T(`app.b.ch.e.${k}`)}</li>`).join("")}</ul></div>` : ""}
      <div>${btn(T("app.b.ch.f.submit"), 'data-act="ch-open"')}</div>
      ${sayEl}
    </div>`;
  }
  // A bounty: a set price per approved video, which Evra sends only to creators who said yes, where they last talked.
  function bountyCard(s) {
    const B = D.bounty;
    const st = s.creator.bounty;
    const ch = EV.t(s.creator.lastCh === "app" ? "app.b.bw.inApp" : "app.b.bw.onX");
    const can = st === "none" || st === "skipped";
    return `<article class="a-card a-stack" aria-labelledby="b-bo-h"><div class="a-spread"><h3 class="a-h2" id="b-bo-h">${T("app.b.bo.t", { brand: B.brand })}</h3>${EV.kit.pill(EV.t("app.b.bo.left", { left: B.left, spots: B.spots }), B.left ? "ok" : "")}</div>
      <div><p class="b-big">${aed(B.cents)}</p><p class="a-small a-muted">${T("app.b.bo.per", { work: B.work, fee: aed(fee(B.cents)) })}</p></div>
      ${EV.kit.facts([[EV.t("app.b.bo.work"), esc(B.work)], [EV.t("app.b.bo.by"), esc(B.by)], [EV.t("app.b.bo.spots"), T("app.b.bo.left", { left: B.left, spots: B.spots })]])}
      <ul class="a-small b-why">${B.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <p class="a-small">${T("app.b.bo.how")}</p>
      ${btn(T("app.b.bo.post"), `data-act="bounty-post"${can ? "" : " disabled"}`, "violet a-btn--block")}
      ${st === "none" ? "" : `<p class="a-note" role="status">${T(`app.b.bo.st.${st}`, { first: SARA.first, ch })}</p>`}</article>`;
  }
  function challenges(ctx) {
    return head("ch", ["C6", "B2", "U2"])
      + section("b-bo", T("app.b.bo.h"), bountyCard(ctx.state))
      + section("b-chs", T("app.b.ch.yours"), UI.ch.list.map(chCard).join(""))
      + section("b-chf", T("app.b.ch.formT"), chForm());
  }

  // ---------------- brand/terms: the term sheet, mirroring the MVP's Deal Room (lib/deals/terms.ts) ----------------
  const KINDS = ["organic_repost", "paid_brand_handle", "paid_creator_handle", "dark_post", "boosted_post", "likeness"];
  const needsCap = (k) => k !== "organic_repost" && k !== "likeness"; // the MVP: paid ad rights need a spend cap; likeness doesn't
  const PLATS = ["instagram", "tiktok", "youtube", "x"];
  const LANDS = ["uae", "india", "gcc", "worldwide"];
  const TYPES = ["reel", "story", "post", "short", "video", "tiktok", "ugc", "live", "event"];
  const SCALARS = ["start", "end", "exDays", "exCat", "revisions", "killPct", "reviewDays", "disclosure"];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // Sara's deal as a term sheet (the MVP's defaultTerms, with the parts from the brief's plan). Fields hold what's typed.
  function termsFrom(s) {
    const t = terms0(s);
    return {
      parts: parts(s).filter((m) => PLAN_KEYS.includes(m.key)).map((m) => ({ title: EV.t(`app.b.ts.m.${m.key}`, { target: nf(t.kpi?.target), days: t.kpi?.days, metric: metricOf(t) }), aed: String(toAed(m.cents)) })),
      deliv: [{ count: "1", type: "reel", platform: "instagram" }, { count: "3", type: "story", platform: "instagram" }],
      start: isoDay(0), end: isoDay(D.deal.postByDay),
      rights: [{ kind: "organic_repost", platforms: ["instagram"], land: "worldwide", months: "3", price: "0", cap: "" }],
      exDays: "0", exCat: "", revisions: "1", killPct: String(D.deal.killFeePct), reviewDays: String(D.deal.reviewDays),
      disclosure: EV.t("app.b.ts.disclosure0"),
    };
  }
  // The terms as values (blank or bad numbers become null). Keys are written in sorted order at every level, like the
  // MVP's stable(), so the fingerprint doesn't depend on edit order.
  function norm(t) {
    return {
      deliverables: t.deliv.map((x) => ({ count: whole(x.count), platform: x.platform, type: x.type })),
      disclosure: t.disclosure.trim(),
      exclusivityCategory: t.exCat.trim(),
      exclusivityDays: whole(t.exDays),
      killFeePct: whole(t.killPct),
      milestones: t.parts.map((m) => ({ amountAed: whole(m.aed), title: m.title.trim() })),
      postingWindow: { end: t.end, start: t.start },
      reviewDays: whole(t.reviewDays),
      revisions: whole(t.revisions),
      usageRights: t.rights.map((r) => ({ kind: r.kind, months: whole(r.months), platforms: PLATS.filter((p) => r.platforms.includes(p)), priceAed: whole(r.price), spendCapAed: needsCap(r.kind) ? whole(r.cap) : null, territory: r.land })),
    };
  }
  // shortcut: a 64-bit FNV-1a demo fingerprint, synchronous for render; the MVP's termsHash is SHA-256. Fine for a prototype.
  function fingerprint(t) {
    const str = JSON.stringify(norm(t));
    let a = 0x811c9dc5;
    let b = 0x9dc5811c;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619);
      b = Math.imul(b ^ c ^ (a >>> 16), 16777619);
    }
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }
  const delivText = (x) => EV.t("app.b.ts.deliv", { count: x.count ?? "—", type: EV.t(`app.b.ts.ty.${x.type}`), platform: EV.t(`app.b.ts.p.${x.platform}`) });
  const rightText = (r) => EV.t("app.b.ts.rightText", { label: EV.t(`app.b.ts.k.${r.kind}`), months: EV.t(r.months === 1 ? "app.b.ts.month1" : "app.b.ts.monthN", { n: r.months ?? "—" }), price: r.priceAed ? EV.t("app.b.ts.plus", { price: dh(r.priceAed) }) : "" });
  // Plain-word changes, worded like the MVP's diffTerms (money in dirhams here).
  function diffTerms(x, y) {
    const a = norm(x);
    const b = norm(y);
    const n = (v) => v ?? "—";
    const out = [];
    const total = (t) => t.milestones.reduce((sum, m) => sum + (m.amountAed || 0), 0);
    if (total(a) !== total(b)) out.push(EV.t("app.b.ts.d.total", { from: dh(total(a)), to: dh(total(b)) }));
    const rights = (t) => t.usageRights.map(rightText).join("; ");
    if (rights(a) !== rights(b)) out.push(EV.t("app.b.ts.d.rights", { to: rights(b) }));
    if (a.revisions !== b.revisions) out.push(EV.t("app.b.ts.d.revisions", { from: n(a.revisions), to: n(b.revisions) }));
    if (a.killFeePct !== b.killFeePct) out.push(EV.t("app.b.ts.d.kill", { from: n(a.killFeePct), to: n(b.killFeePct) }));
    if (a.exclusivityDays !== b.exclusivityDays) out.push(EV.t("app.b.ts.d.excl", { from: n(a.exclusivityDays), to: n(b.exclusivityDays) }));
    if (a.postingWindow.end !== b.postingWindow.end) out.push(EV.t("app.b.ts.d.postBy", { from: showDay(a.postingWindow.end), to: showDay(b.postingWindow.end) }));
    if (a.reviewDays !== b.reviewDays) out.push(EV.t("app.b.ts.d.review", { from: n(a.reviewDays), to: n(b.reviewDays) }));
    const deliv = (t) => t.deliverables.map(delivText).join(", ");
    if (deliv(a) !== deliv(b)) out.push(EV.t("app.b.ts.d.deliv", { to: deliv(b) }));
    if (a.milestones.length !== b.milestones.length) out.push(EV.t(b.milestones.length === 1 ? "app.b.ts.d.parts1" : "app.b.ts.d.partsN", { n: b.milestones.length }));
    return out;
  }
  // The MVP's TermsSchema checks, as copy keys.
  function termErrors(x) {
    const t = norm(x);
    const e = new Set();
    const ok = (v, lo, hi) => v != null && v >= lo && v <= hi;
    if (t.deliverables.some((d) => !ok(d.count, 1, 20))) e.add("count");
    if (!isIso(t.postingWindow.start) || !isIso(t.postingWindow.end)) e.add("date");
    else if (t.postingWindow.end < t.postingWindow.start) e.add("window");
    if (!t.usageRights.length) e.add("rights");
    for (const r of t.usageRights) {
      if (!r.platforms.length) e.add("platforms");
      if (!ok(r.months, 1, 60)) e.add("months");
      if (r.priceAed == null) e.add("price");
      if (needsCap(r.kind) && r.spendCapAed == null) e.add("cap");
    }
    if (!ok(t.exclusivityDays, 0, 365)) e.add("excl");
    if (!ok(t.revisions, 0, 5)) e.add("revisions");
    if (!ok(t.killFeePct, 0, 100)) e.add("kill");
    if (!ok(t.reviewDays, 1, 14)) e.add("review");
    if (t.milestones.some((m) => m.title.length < 2 || m.title.length > 80 || !(m.amountAed >= 4))) e.add("part");
    if (t.disclosure.length < 3 || t.disclosure.length > 300) e.add("disclosure");
    const sum = (list, k) => list.reduce((a, item) => a + (item[k] || 0), 0);
    if (!e.has("price") && !e.has("part") && sum(t.usageRights, "priceAed") > sum(t.milestones, "amountAed") * 10) e.add("pricey");
    return [...e];
  }
  // Local state, keyed to the story's deal: a new deal, amount, plan or a lock starts again from version 1.
  function tsState(s) {
    const key = [s.dealNo, deal(s).amount, JSON.stringify(terms0(s)), LOCKED.has(s.deal.stage)].join("|");
    if (UI.ts?.key !== key) {
      const base = termsFrom(s);
      UI.ts = { key, cur: base, draft: clone(base), ver: 1, ok: null, errs: [], sent: null };
    }
    return UI.ts;
  }
  const tsAgreed = (s, ts) => ts.ver === 1 && (LOCKED.has(s.deal.stage) || s.deal.stage === "agreed");
  function setTerm(t, path, el) {
    const [list, i, key, sub] = path.split(".");
    const val = el.type === "checkbox" ? !!el.checked : String(el.value ?? "");
    const row = { m: t.parts, d: t.deliv, r: t.rights }[list]?.[+i];
    if (row && key === "p") row.platforms = PLATS.filter((p) => (p === sub ? val : row.platforms.includes(p)));
    else if (row && key in row) row[key] = val;
    else if (!row && SCALARS.includes(list)) t[list] = val;
  }
  function tsLive(ts) {
    const a = fingerprint(ts.cur);
    const b = fingerprint(ts.draft);
    if (a === b) return `<p class="a-small a-muted">${T("app.b.ts.same", { fp: a })}</p>`;
    const lines = diffTerms(ts.cur, ts.draft);
    return `<div class="a-note a-note--warn a-stack"><strong>${T("app.b.ts.changedT")}</strong><p class="a-small">${T("app.b.ts.changed", { from: a, to: b })}</p><ul class="a-small b-why">${(lines.length ? lines : [EV.t("app.b.ts.details")]).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`;
  }
  function terms(ctx) {
    const s = ctx.state;
    const v = V(s);
    const ts = tsState(s);
    const frozen = LOCKED.has(s.deal.stage);
    const agreed = tsAgreed(s, ts);
    const ok = ts.ok || { brand: agreed, creator: agreed };
    const d = ts.draft;
    const side = (name, yes) => `<li><span>${esc(name)}</span><span class="a-badge${yes ? " a-badge--ok" : ""}">${T(yes ? "app.b.ts.yes" : "app.b.ts.notYet")}</span></li>`;
    const status = `<div class="a-card" role="group" aria-labelledby="b-ts-v">
      <div class="a-spread"><h2 class="a-h2" id="b-ts-v" tabindex="-1">${T(ts.ver === 1 ? "app.b.ts.v1" : "app.b.ts.vN", { n: ts.ver, first: SARA.first })}</h2>${badge(frozen ? "locked" : ok.brand && ok.creator ? "agreed" : "offer")}</div>
      <p class="a-small">${T("app.b.ts.fp")} <span class="b-code">${fingerprint(ts.cur)}</span></p>
      <ul class="a-list">${side(D.brand.name, ok.brand)}${side(SARA.name, ok.creator)}</ul>
      <p class="a-small">${T(ok.brand && ok.creator ? "app.b.ts.okBoth" : ok.brand ? "app.b.ts.waitOther" : "app.b.ts.notAgreed", v)}</p>
      ${ts.sent ? `<div class="a-stack"><strong class="a-small">${T("app.b.ts.sentT", v)}</strong><ul class="a-small b-why">${(ts.sent.length ? ts.sent : [EV.t("app.b.ts.details")]).map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
      ${!frozen && !ok.brand ? `<div>${btn(T("app.b.ts.approve"), 'data-act="ts-approve"', "violet")}</div>` : ""}
      ${frozen ? `<p class="a-note a-note--warn" id="b-ts-frozen">${T("app.b.ts.locked")}</p>` : ""}
    </div>`;
    const field = (id, label, input, hint) => `<div class="a-stack b-field"><label class="a-label" for="${id}">${label}</label>${input}${hint ? `<p class="a-small a-muted" id="${id}-hint">${hint}</p>` : ""}</div>`;
    const inp = (id, tk, val, more = "") => `<input id="${id}" class="a-input" data-tk="${tk}" value="${esc(val)}" autocomplete="off"${more}>`;
    const sel = (id, tk, val, opts) => `<select id="${id}" class="a-select" data-tk="${tk}">${opts.map(([o, l]) => `<option value="${o}"${o === val ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    const num = ' inputmode="numeric"';
    const del = (list, i, label) => `<div>${btn(label, `data-act="ts-del" data-list="${list}" data-i="${i}"`, "ghost")}</div>`;
    const add = (list, label) => `<div>${btn(label, `data-act="ts-add" data-list="${list}"`, "ghost")}</div>`;
    const opts = (keys, prefix) => keys.map((k) => [k, EV.t(prefix + k)]);
    const payHtml = d.parts.map((m, i) => `<div class="b-rowf">${field(`b-ts-m${i}t`, T("app.b.ts.partTitle", { n: i + 1 }), inp(`b-ts-m${i}t`, `m.${i}.title`, m.title, ' maxlength="80"'))}${field(`b-ts-m${i}a`, T("app.b.ts.partAed"), inp(`b-ts-m${i}a`, `m.${i}.aed`, m.aed, num))}${d.parts.length > 1 ? del("m", i, T("app.b.ts.delPart", { n: i + 1 })) : ""}</div>`).join("");
    const delivHtml = d.deliv.map((x, i) => `<div class="b-rowf b-rowf--d">${field(`b-ts-d${i}c`, T("app.b.ts.count"), inp(`b-ts-d${i}c`, `d.${i}.count`, x.count, num))}${field(`b-ts-d${i}t`, T("app.b.ts.type"), sel(`b-ts-d${i}t`, `d.${i}.type`, x.type, opts(TYPES, "app.b.ts.ty.")))}${field(`b-ts-d${i}p`, T("app.b.ts.platform"), sel(`b-ts-d${i}p`, `d.${i}.platform`, x.platform, opts(PLATS, "app.b.ts.p.")))}${d.deliv.length > 1 ? del("d", i, T("app.b.ts.delDeliv", { n: i + 1 })) : ""}</div>`).join("");
    const rightsHtml = d.rights.map((r, i) => `<div class="b-right">
        ${field(`b-ts-r${i}k`, T("app.b.ts.right", { n: i + 1 }), sel(`b-ts-r${i}k`, `r.${i}.kind`, r.kind, opts(KINDS, "app.b.ts.k.")))}
        <fieldset class="b-fs"><legend class="a-label">${T("app.b.ts.platforms")}</legend><div class="b-chips">${PLATS.map((p) => `<label class="b-opt"><input type="checkbox" data-tk="r.${i}.p.${p}"${r.platforms.includes(p) ? " checked" : ""}>${T(`app.b.ts.p.${p}`)}</label>`).join("")}</div></fieldset>
        <div class="b-fields">${field(`b-ts-r${i}l`, T("app.b.ts.where"), sel(`b-ts-r${i}l`, `r.${i}.land`, r.land, opts(LANDS, "app.b.ts.t.")))}${field(`b-ts-r${i}m`, T("app.b.ts.months"), inp(`b-ts-r${i}m`, `r.${i}.months`, r.months, num))}${field(`b-ts-r${i}p`, T("app.b.ts.price"), inp(`b-ts-r${i}p`, `r.${i}.price`, r.price, num))}${needsCap(r.kind) ? field(`b-ts-r${i}c`, T("app.b.ts.cap"), inp(`b-ts-r${i}c`, `r.${i}.cap`, r.cap, num)) : ""}</div>
        ${d.rights.length > 1 ? del("r", i, T("app.b.ts.delRight", { n: i + 1 })) : ""}
      </div>`).join("");
    const scalar = (k, more = num, hint) => field(`b-ts-${k}`, T(`app.b.ts.${k}`), inp(`b-ts-${k}`, k, d[k], more + (hint ? ` aria-describedby="b-ts-${k}-hint"` : "")), hint);
    const fs = (title, body) => `<fieldset class="b-fs"><legend class="a-h2">${title}</legend>${body}</fieldset>`;
    const form = `<section class="a-card a-stack" aria-labelledby="b-ts-f">
      <h2 class="a-h2" id="b-ts-f">${T("app.b.ts.formT")}</h2>
      <div data-ts-live>${tsLive(ts)}</div><p class="sr" aria-live="polite" data-ts-say></p>
      ${fs(T("app.b.ts.partsT"), `<p class="a-small a-muted">${T("app.b.ts.partsHint")}</p>${payHtml}${d.parts.length < 5 ? add("m", T("app.b.ts.addPart")) : ""}`)}
      ${fs(T("app.b.ts.delivT"), `${delivHtml}${d.deliv.length < 10 ? add("d", T("app.b.ts.addDeliv")) : ""}`)}
      ${fs(T("app.b.ts.rightsT"), `<p class="a-small a-muted">${T("app.b.ts.rightsHint")}</p>${rightsHtml}${d.rights.length < 6 ? add("r", T("app.b.ts.addRight")) : ""}`)}
      ${fs(T("app.b.ts.moreT"), `<div class="b-fields">${scalar("start", ' type="date"')}${scalar("end", ' type="date"')}${scalar("revisions")}${scalar("killPct")}${scalar("reviewDays")}${scalar("exDays")}${scalar("exCat", ' maxlength="80"', T("app.b.ts.exCatHint"))}</div>${scalar("disclosure", ' maxlength="300"')}`)}
      ${ts.errs.length ? `<div class="a-note a-note--bad a-stack" role="alert" id="b-ts-err" tabindex="-1"><strong>${T("app.b.ts.errT")}</strong><ul class="a-small b-why">${ts.errs.map((k) => `<li>${T(`app.b.ts.e.${k}`)}</li>`).join("")}</ul></div>` : ""}
      <div class="a-row">${btn(T("app.b.ts.send", v), frozen ? 'disabled aria-describedby="b-ts-frozen"' : 'data-act="ts-send"')}${btn(T("app.b.ts.discard"), 'data-act="ts-discard"', "ghost")}</div>
      ${sayEl}
    </section>`;
    return head("ts", ["F4", "X5", "PB4", "B2"], v) + status + form;
  }

  // ---------------- brand/money: locked, paid out and back, part by part; receipts and invoices ----------------
  function papers(s, v) {
    const d = s.deal;
    const li = (title, sub, w) => `<li><span class="b-col"><strong>${title}</strong><span class="a-small a-muted">${sub}</span></span>${badge(w)}</li>`;
    const out = [];
    for (const r of [...d.receipts].reverse()) out.push(li(T("app.b.mo.receipt", { id: r.no }), T("app.b.mo.receiptWhat", { first: SARA.first, amount: aed(r.cents), when: EV.when(r.day, r.time) }), "paid"));
    if (EV.engine.collectable(s)) out.push(li(T("app.b.mo.pendingT"), T("app.b.mo.pending", v), ""));
    // One fee invoice per released part: the fee is charged when its part is released.
    d.milestones.filter(isOut).forEach((m, i) => out.push(li(T("app.b.mo.invoice", { id: `INV-2026-${pad(s.dealNo)}${i ? `-${i + 1}` : ""}` }), T("app.b.mo.invoiceWhat", { part: EV.t(`app.b.mo.p.${m.key}`), fee: aed(fee(m.cents)), when: EV.when(m.day, m.time) }), "")));
    if (d.stage === "refunded") out.push(li(T("app.b.mo.receipt", { id: d.receipt }), T("app.b.mo.refundWhat", { ...v, when: when(lastLog(s, "refunded")) }), "refunded"));
    for (const r of earlier(s).reverse()) {
      out.push(li(T("app.b.mo.receipt", { id: r.receipt }), T(r.refund ? "app.b.mo.earlierRefund" : "app.b.mo.earlierPaid", r), r.refund ? "refunded" : "paid"));
      if (!r.refund) out.push(li(T("app.b.mo.invoice", { id: r.receipt.replace("EVR", "INV") }), T("app.b.mo.invoiceEarlier"), ""));
    }
    return out.length ? `<ul class="a-list">${out.join("")}</ul>` : `<p class="a-small a-muted">${T("app.b.mo.docsEmpty")}</p>`;
  }
  // The MVP's two invoices (issueInvoices): written when every part is closed, with the buyer's tax label.
  function invoices(s) {
    const d = s.deal;
    if (d.stage === "refunded") return `<p class="a-small a-muted">${T("app.b.mo.mvpNone")}</p>`;
    const paid = d.milestones.filter(isOut);
    if (!LOCKED.has(d.stage) || !paid.length || d.milestones.some((m) => m.status === "pending")) return `<p class="a-small a-muted">${T("app.b.mo.mvpWait")}</p>`;
    const sum = paid.reduce((a, m) => a + m.cents, 0);
    const card = (k, from, lines, total) => `<article class="a-card a-card--flat" aria-labelledby="b-inv-${k}">
      <h3 class="a-h2" id="b-inv-${k}">${T(`app.b.mo.inv.${k}`, { id: `EV-2026-${k === "deal" ? "D" : "F"}-GS${pad(s.dealNo)}` })}</h3>
      <dl class="a-kv"><dt>${T("app.b.mo.inv.from")}</dt><dd>${esc(from)}</dd><dt>${T("app.b.mo.inv.to")}</dt><dd>${T("app.b.mo.inv.buyer")}</dd><dt>${T("app.b.mo.inv.tax")}</dt><dd>${T("app.b.mo.inv.vat")}</dd></dl>
      <dl class="b-quote">${lines.map(([label, c]) => `<div><dt>${label}</dt><dd>${aed(c)}</dd></div>`).join("")}<div class="b-total"><dt>${T("app.b.mo.inv.total")}</dt><dd>${aed(total)}</dd></div></dl>
    </article>`;
    return `<div class="a-grid">${card("deal", SARA.name, paid.map((m) => [T(`app.b.line.${m.key}`), m.cents]), sum)}${card("fee", "EVRA", [[T("app.b.mo.inv.feeLine"), fee(sum)]], fee(sum))}</div><p class="a-small a-muted">${T("app.b.mo.inv.note")}</p>`;
  }
  function money(ctx) {
    const s = ctx.state;
    const d = s.deal;
    const v = V(s);
    const p = pot(s);
    const t = terms0(s);
    const vars = { target: nf(t.kpi?.target), days: t.kpi?.days, first: SARA.first, metric: metricOf(t) };
    const row = (label, cents, sub) => `<div${sub ? ' class="b-sub"' : ""}><dt>${label}</dt><dd>${aed(cents)}</dd></div>`;
    // Each bucket lists its parts at the schedule's amounts, then the 5% inside it.
    const partRows = (ok) => d.milestones.filter(ok).map((m) => row(T(`app.b.part.${m.key}`, vars), m.cents, true)).join("");
    const feeRow = (k, cents) => (cents ? row(T(`app.b.mo.fee.${k}`), cents, true) : "");
    const why = d.stage === "refunded" ? "deadline" : d.stage === "cancelled" ? "cancel" : d.stage === "settled" ? "settled" : partOf(s, "kpi")?.via === "deadline" ? "missed" : null;
    const now = LOCKED.has(d.stage)
      ? `<div class="a-card"><dl class="b-quote">
          ${row(T("app.b.mo.locked"), p.held)}${d.stage === "refunded" ? "" : partRows((m) => m.status === "pending")}${feeRow("held", p.heldFee)}
          ${row(T("app.b.mo.released"), p.out)}${partRows(isOut)}${feeRow("out", p.outFee)}
          ${row(T("app.b.mo.back"), p.back)}${why ? row(T(`app.b.mo.why.${why}`, v), p.back - p.backFee, true) : ""}${feeRow("back", p.backFee)}
          <div class="b-total"><dt>${T("app.b.mo.paidIn")}</dt><dd>${aed(deal(s).total)}</dd></div>
        </dl><p class="a-small a-muted">${T("app.b.mo.withFee")}</p></div>`
      : `<div class="a-card a-empty"><p>${T("app.b.mo.nothing")}</p></div>`;
    return head("mo", ["U2", "G6.3", "B2", "G4.2", "PB1", "PB3", "C10"])
      + section("b-now", T("app.b.mo.nowT"), now)
      + section("b-deal", T("app.b.mo.dealT"), dealCard(s))
      + section("b-docs", T("app.b.mo.docsT"), `<div class="a-card a-card--flat">${papers(s, v)}</div>`)
      + section("b-inv", T("app.b.mo.mvpT"), invoices(s));
  }

  // ---------------- brand/evra: the same conversation as X, each message tagged with where it was sent ----------------
  const evra = (ctx) => `${EV.kit.chat.html(ctx, "brand")}<div class="a-row">${["B1", "X7"].map(EV.tag).join("")}</div>`;
  // ---------------- brand/memory: What Evra knows (Always remember + Chats) ----------------
  const memory = (ctx) => head("mem", ["B1"]) + EV.kit.memory.html(ctx, "brand");

  // ---------------- brand/attribution: links and codes per deal, orders, stores (C9) ----------------
  function attribution(ctx) {
    const s = ctx.state;
    const d = s.deal;
    const v = V(s);
    const phase = ["posted", "changes", "approved", "paid", "disputed", "settled"].includes(d.stage) ? "live" : d.stage === "locked" ? "ready" : CLOSED.includes(d.stage) ? "closed" : "before";
    const post = lastLog(s, "post_link_received");
    const spent = deal(s).total - pot(s).back;
    const codes = phase === "before" ? "" : `<p class="a-row a-small">${T("app.b.at.link")} <span class="b-code">${esc(TRACK.link)}</span> ${T("app.b.at.code")} <span class="b-code">${esc(TRACK.code)}</span></p>`;
    const counts = phase === "live"
      ? `<p>${T("app.b.at.counts", { clicks: nf(TRACK.clicks), orders: TRACK.orders, sales: aed(TRACK.sales) })}</p><p class="a-small">${T("app.b.at.cost", { spent: aed(spent), ratio: (TRACK.sales / spent).toFixed(1) })}</p><p class="a-small a-muted">${T("app.b.at.demo")}</p>`
      : `<p class="a-small">${T(`app.b.at.${phase}`, v)}</p>`;
    const orders = phase === "live" && post
      ? `<ul class="a-list">${ORDERS.map((o) => `<li><span>${T("app.b.at.order", { no: o.no, via: EV.t(`app.b.at.via.${o.via}`, { code: TRACK.code }), amount: aed(o.cents) })}</span><span class="a-small a-muted">${esc(EV.when(post.day, post.time + o.min))}</span></li>`).join("")}</ul>`
      : `<p class="a-small a-muted">${T("app.b.at.ordersEmpty", v)}</p>`;
    const stores = STORES.map((x) => `<div class="a-card a-card--flat"><div class="a-spread"><h3 class="a-h2">${esc(x.name)}</h3><span class="a-badge${x.on === "connected" ? " a-badge--ok" : ""}">${T(`app.b.at.on.${x.on}`)}</span></div><p class="a-small a-muted">${T(`app.b.at.s.${x.key}`)}</p></div>`).join("");
    return head("at", ["C9", "B2"])
      + section("b-links", T("app.b.at.linksT"), `<div class="a-card"><div class="a-spread">${who(SARA)}${badge(word(d.stage))}</div><p><strong>${T("app.b.at.deal", v)}</strong></p>${codes}${counts}</div>`)
      + section("b-orders", T("app.b.at.ordersT"), `<div class="a-card a-card--flat">${orders}</div>`)
      + section("b-stores", T("app.b.at.storesT"), `<div class="a-grid">${stores}</div><p class="a-small a-muted">${T("app.b.at.rule")}</p>`);
  }

  // ---------------- brand/team: the brand profile, roles, the approval limit and the agent's spend limit ----------------
  const COUNTRIES = ["AE", "IN", "SA", "OTHER"];
  const PF_KEYS = ["name", "website", "category", "country", "description", "audience", "tone"];
  const PF_SHORT = ["category", "audience", "tone"];
  function pfErrors(p) {
    const e = [];
    if (!p.name.trim() || p.name.trim().length > 80) e.push("name");
    if (p.website.length > 200 || !/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(p.website.trim())) e.push("website");
    if (p.description.length > 500) e.push("description");
    if (PF_SHORT.some((k) => p[k].length > 120)) e.push("short");
    return e;
  }
  function profile() {
    const p = UI.pf.draft;
    const errs = UI.pf.errs;
    const bad = (k) => errs.includes(k) || (errs.includes("short") && PF_SHORT.includes(k));
    const desc = (k, hint) => {
      const ids = [hint ? `b-pf-${k}-hint` : "", bad(k) ? "b-pf-err" : ""].filter(Boolean).join(" ");
      return `${ids ? ` aria-describedby="${ids}"` : ""}${bad(k) ? ' aria-invalid="true"' : ""}`;
    };
    const field = (k, input) => `<div class="a-stack b-field"><label class="a-label" for="b-pf-${k}">${T(`app.b.pf.${k}`)}</label>${input}</div>`;
    const text = (k, more = "") => field(k, `<input id="b-pf-${k}" class="a-input" data-pf="${k}" value="${esc(p[k])}"${more}${desc(k)}>`);
    return `<div class="a-card a-stack">
      <div class="a-spread"><span class="a-badge${UI.pf.edited ? " a-badge--ink" : " a-badge--violet"}">${T(UI.pf.edited ? "app.b.pf.edited" : "app.b.pf.draft")}</span></div>
      <p class="a-small">${T("app.b.pf.lead", { site: EV.t("app.b.pf.d.site") })}</p>
      <div class="b-fields">${text("name", ' autocomplete="organization" maxlength="80"')}${text("website", ' inputmode="url" autocomplete="url" maxlength="200"')}${text("category", ' maxlength="120"')}</div>
      ${field("country", `<select id="b-pf-country" class="a-select" data-pf="country">${COUNTRIES.map((c) => `<option value="${c}"${p.country === c ? " selected" : ""}>${T(`app.b.pf.c.${c}`)}</option>`).join("")}</select>`)}
      ${field("description", `<textarea id="b-pf-description" class="a-textarea" rows="3" data-pf="description" maxlength="500"${desc("description", true)}>${esc(p.description)}</textarea><p class="a-small a-muted" id="b-pf-description-hint">${T("app.b.pf.descHint")}</p>`)}
      ${text("audience", ' maxlength="120"')}
      ${text("tone", ' maxlength="120"')}
      ${errs.length ? `<div class="a-note a-note--bad a-stack" role="alert" id="b-pf-err" tabindex="-1"><strong>${T("app.b.pf.errT")}</strong><ul class="a-small b-why">${errs.map((k) => `<li>${T(`app.b.pf.e.${k}`)}</li>`).join("")}</ul></div>` : ""}
      <div>${btn(T("app.b.pf.save"), 'data-act="pf-save"')}</div>
      ${sayEl}
    </div>`;
  }
  function team(ctx) {
    const s = ctx.state;
    const m = deal(s);
    const w = word(s.deal.stage);
    const live = w && !CLOSED.includes(w);
    const people = TEAM.map((p) => `<li class="b-li"><div class="a-spread">${who(p, T(`app.b.tm.title.${p.key}`))}<span class="a-badge${p.role === "owner" ? " a-badge--ink" : ""}">${T(`app.b.tm.role.${p.role}`)}</span></div><p class="a-small">${T(`app.b.tm.can.${p.role}`)}</p></li>`).join("");
    const limits = ["approver", "finance", "agent"].map((k) => {
      const amount = k === "agent" ? m.amount : m.total; // the agent works on offers; people approve and lock the full cost
      const ok = amount <= LIMITS[k];
      return `<li class="b-li"><p>${T(`app.b.tm.lim.${k}`, { cents: aed(LIMITS[k]) })}</p>${live ? `<p class="a-small"><span class="a-badge${ok ? " a-badge--ok" : " a-badge--warn"}">${T(ok ? "app.b.tm.ok" : "app.b.tm.over")}</span> ${T(`app.b.tm.${ok ? "ok" : "over"}.${k}`, { amount: aed(amount) })}</p>` : ""}</li>`;
    }).join("");
    return head("tm", ["F1", "F9b", "F17", "L1"])
      + section("b-pf", T("app.b.pf.t"), profile())
      + section("b-people", T("app.b.tm.peopleT"), `<div class="a-card a-card--flat"><ul class="a-list">${people}</ul></div>`)
      + section("b-limits", T("app.b.tm.limitsT"), `<div class="a-card a-card--flat"><ul class="a-list">${limits}</ul></div>`)
      + `<div class="a-note a-stack"><strong>${T("app.b.tm.agentT")}</strong><p>${T("app.b.tm.agent")}</p></div>`;
  }

  // ---------------- brand/emails: the lifecycle emails a brand gets (F18) ----------------
  // When each email went out in this story. EVRA has Glow's address only after the lock page's email code.
  function mailLog(s) {
    const out = {};
    let hasEmail = false;
    for (const e of s.log) {
      if (e.name === "code_sent") hasEmail = true;
      const k = { lock_link_sent: "agreed", locked: "locked", post_link_received: "posted", received: "paid" }[e.name];
      if (k) out[k] = { when: EV.when(e.day, e.time), sent: hasEmail };
    }
    return out;
  }
  function emails(ctx) {
    const s = ctx.state;
    const v = { ...V(s), receipt: s.deal.receipt || D.receipts.paid, email: s.brand.email || D.brand.email };
    const log = mailLog(s);
    const sel = UI.email;
    const sent = (x) => (!x ? `<span class="a-badge">${T("app.b.em.notYet")}</span>` : x.sent ? `<span class="a-badge a-badge--ok">${T("app.b.em.sent", x)}</span>` : `<span class="a-badge a-badge--warn">${T("app.b.em.noEmail")}</span>`);
    const list = MAILS.map((k) => `<button type="button" class="b-pick" data-act="email" data-id="${k}" aria-pressed="${k === sel}"><span class="a-spread"><strong>${T(`app.b.em.${k}.name`)}</strong>${sent(log[k])}</span><span class="a-small a-muted">${T(`app.b.em.${k}.subject`, v)}</span></button>`).join("");
    const cta = { agreed: 'data-act="lock"', locked: 'data-route="brand/home"', posted: 'data-route="brand/approvals"', paid: 'data-route="brand/money"' }[sel];
    const mail = `<article class="b-mail" aria-labelledby="b-subj">
      <span class="a-logo">EVRA</span>
      <p class="a-small a-muted">${T("app.b.em.from", v)}</p>
      <h3 class="a-h2" id="b-subj">${T(`app.b.em.${sel}.subject`, v)}</h3>
      <p>${T("app.b.em.hi", v)}</p>
      <p>${T(`app.b.em.${sel}.body`, v)}</p>
      <div>${btn(T(`app.b.em.${sel}.cta`, v), cta, "violet")}</div>
      <hr class="b-hr">
      <p class="a-small a-muted">${T("app.b.em.foot")}</p>
      <p class="a-small a-muted">${T("app.b.em.why")}</p>
    </article>`;
    return head("em", ["F18", "B1", "B2"])
      + `<div class="b-two b-two--mail">${section("b-mails", T("app.b.em.listT"), `<div class="a-card a-card--flat b-flush">${list}</div>`)}${section("b-preview", T("app.b.em.previewT"), `${mail}<p class="a-small a-muted">${T("app.b.em.kind")}</p>`)}</div>`;
  }

  // ---------------- events: one delegated listener set per page element ----------------
  const wired = new WeakSet();
  function wire(root, ctx, id) {
    if (wired.has(root)) return;
    wired.add(root);
    // Re-draw just this screen (local UI changes); story changes re-render the whole app through the shell. `say` goes
    // into the screen's [data-say] status line a moment later, so screen readers hear it in the new page.
    const redraw = (focus, say) => {
      root.innerHTML = EV.screens.get(id).render({ ...ctx, state: EV.state(), settings: EV.settings() });
      if (focus) root.querySelector(focus)?.focus();
      if (say) setTimeout(() => {
        const el = root.querySelector("[data-say]");
        if (el) el.textContent = say;
      }, 60);
    };
    // Term edits refresh only the fingerprint and the list of changes, so typing keeps its place.
    const termInput = (t) => {
      if (!UI.ts) return;
      setTerm(UI.ts.draft, t.dataset.tk, t);
      const live = root.querySelector("[data-ts-live]");
      if (live) live.innerHTML = tsLive(UI.ts);
      const say = root.querySelector("[data-ts-say]");
      const msg = fingerprint(UI.ts.draft) === fingerprint(UI.ts.cur) ? "" : EV.t("app.b.ts.sayChanged");
      if (say && say.textContent !== msg) say.textContent = msg;
    };
    root.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (el && !el.disabled) act(el.dataset.act, el, ctx, redraw);
    });
    root.addEventListener("input", (e) => {
      const t = e.target;
      const ds = t.dataset || {};
      if (ds.tk) return termInput(t);
      if (ds.cf) {
        UI.ch.form[ds.cf] = t.value;
        const total = root.querySelector("[data-ch-total]");
        if (total) total.innerHTML = chTotal(UI.ch.form);
        return;
      }
      if (ds.pf) {
        if (PF_KEYS.includes(ds.pf)) UI.pf.draft[ds.pf] = t.value;
        return;
      }
      const k = ds.k;
      if (!k) return;
      if (k === "note") UI.note = t.value;
      else if (k === "reason") UI.reason = t.value;
    });
    root.addEventListener("change", (e) => {
      const t = e.target;
      const ds = t.dataset || {};
      if (ds.tk) {
        termInput(t);
        if (/^r\.\d+\.kind$/.test(ds.tk)) redraw(`[data-tk="${ds.tk}"]`); // a paid right shows its spend cap field
        return;
      }
      if (ds.pf) {
        if (PF_KEYS.includes(ds.pf)) UI.pf.draft[ds.pf] = t.value;
        return;
      }
      if (ds.cmp) {
        const key = ds.cmp;
        const next = MATCHES.map((m) => m.key).filter((k) => (k === key ? t.checked : UI.compare.includes(k)));
        if (next.length <= 3) UI.compare = next;
        redraw(`[data-cmp="${key}"]`);
      }
    });
  }
  function act(a, el, ctx, redraw) {
    const s = EV.state();
    const v = V(s);
    const ds = el.dataset;
    switch (a) {
      case "lock":
        return ctx.openLink("lock", { from: "app" });
      case "approve": // the same engine step as replying APPROVE in X
        ctx.dispatch({ t: "web", a: "brand_approve" });
        return ctx.toast(EV.t("app.b.toast.approved", v));
      case "panel": {
        UI.mode = UI.mode === ds.mode ? null : ds.mode;
        return redraw(UI.mode === "note" ? "#b-note" : UI.mode === "dispute" ? "#b-disp" : `[data-mode="${ds.mode}"]`);
      }
      case "panel-close": {
        const was = UI.mode;
        Object.assign(UI, { mode: null, noteErr: false, reasonErr: false });
        return redraw(`[data-mode="${was}"]`);
      }
      case "changes-send": {
        const note = UI.note.trim();
        if (!note) {
          UI.noteErr = true;
          return redraw("#b-note");
        }
        Object.assign(UI, { note: "", mode: null, noteErr: false });
        ctx.dispatch({ t: "web", a: "brand_changes", data: { note } }); // the same as CHANGES with a note in X
        return ctx.toast(EV.t("app.b.toast.changes", v));
      }
      case "dispute-send": { // the same as DISPUTE in X; the reason travels with it, as in the MVP
        const reason = UI.reason.trim();
        if (reason.length < 10) {
          UI.reasonErr = true;
          return redraw("#b-disp");
        }
        Object.assign(UI, { reason: "", mode: null, reasonErr: false });
        ctx.dispatch({ t: "web", a: "brand_dispute", data: { reason } });
        return ctx.toast(EV.t("app.b.toast.disputed"));
      }
      case "cancel-open":
        UI.cancelOpen = true;
        return redraw("#b-cx-h");
      case "cancel-no":
        UI.cancelOpen = false;
        return redraw('[data-act="cancel-open"]');
      case "cancel-yes": // the same as CANCEL DEAL in X
        UI.cancelOpen = false;
        ctx.dispatch({ t: "web", a: "brand_cancel" });
        return ctx.toast(EV.t("app.b.toast.cancelled", v));
      case "review":
        return ctx.openLink("review", { from: "app" });
      case "match-go": // the same as saying GO to Evra on the match card
        ctx.dispatch({ t: "web", a: "match_go" });
        return ctx.toast(EV.t("app.b.toast.go", v));
      case "brief-edit":
        BW.reset();
        UI.briefEdit = true;
        return EV.emit("state", EV.state()); // a full re-render, so the wizard binds to its fresh answers
      case "bounty-post":
        ctx.dispatch({ t: "web", a: "bounty_post" });
        return ctx.toast(EV.t("app.b.toast.bounty"));
      case "email":
        UI.email = ds.id;
        return redraw(`[data-id="${UI.email}"]`);
      // ---- challenges ----
      case "ch-approve": {
        const ch = UI.ch.list.find((x) => x.id === ds.c);
        const entry = ch?.entries.find((x) => x.id === ds.id);
        if (!entry || entry.status !== "submitted" || ch.entries.filter((x) => x.status === "paid").length >= ch.slots) return;
        Object.assign(entry, { status: "paid", paid: { day: s.day, time: s.time } });
        ctx.dispatch({ t: "track", name: "challenge_approved", data: { challenge: ch.id, creator: entry.key, cents: fromAed(ch.price) } });
        return ctx.toast(EV.t("app.b.toast.chPaid", { name: CAST[entry.key].name.split(" ")[0], price: aed(fromAed(ch.price)) }));
      }
      case "ch-reject":
        UI.ch.confirm = ds.id;
        return redraw(`#b-chq-${ds.id}`);
      case "ch-reject-no":
        UI.ch.confirm = null;
        return redraw(`[data-act="ch-reject"][data-id="${ds.id}"]`);
      case "ch-reject-yes": {
        const entry = UI.ch.list.find((x) => x.id === ds.c)?.entries.find((x) => x.id === ds.id);
        UI.ch.confirm = null;
        if (!entry || entry.status !== "submitted") return redraw();
        entry.status = "rejected";
        return redraw(`#b-ch-${ds.c}`, EV.t("app.b.ch.rejected", { name: CAST[entry.key].name.split(" ")[0] }));
      }
      case "ch-open": {
        const f = UI.ch.form;
        UI.ch.errs = chErrors(f);
        if (UI.ch.errs.length) return redraw(`[data-cf="${UI.ch.errs[0]}"]`);
        const cid = `c${UI.ch.list.length + 1}`;
        UI.ch.list.unshift({ id: cid, title: f.title.trim(), brief: f.brief.trim(), price: whole(f.price), slots: whole(f.slots), cap: whole(f.cap), entries: [] });
        UI.ch.form = { ...CH_FORM };
        return redraw(`#b-ch-${cid}`, EV.t("app.b.ch.opened"));
      }
      // ---- terms ----
      case "ts-add": {
        const t = UI.ts.draft;
        const l = ds.list;
        if (l === "m" && t.parts.length < 5) t.parts.push({ title: EV.t("app.b.ts.m.new"), aed: String(toAed(10000)) }); // the MVP adds $100
        if (l === "d" && t.deliv.length < 10) t.deliv.push({ count: "1", type: "story", platform: "instagram" });
        if (l === "r" && t.rights.length < 6) t.rights.push({ kind: "paid_creator_handle", platforms: ["instagram"], land: "uae", months: "1", price: String(toAed(15000)), cap: String(toAed(50000)) }); // the MVP's new right
        const list = { m: t.parts, d: t.deliv, r: t.rights }[l];
        return redraw(`[data-tk="${l}.${list.length - 1}.${{ m: "title", d: "count", r: "kind" }[l]}"]`);
      }
      case "ts-del": {
        const list = { m: UI.ts.draft.parts, d: UI.ts.draft.deliv, r: UI.ts.draft.rights }[ds.list];
        if (list.length > 1) list.splice(+ds.i, 1);
        return redraw(`[data-act="ts-add"][data-list="${ds.list}"]`);
      }
      case "ts-discard":
        UI.ts.draft = clone(UI.ts.cur);
        UI.ts.errs = [];
        return redraw('[data-act="ts-discard"]', EV.t("app.b.ts.sayDiscarded"));
      case "ts-approve": {
        const agreed = tsAgreed(s, UI.ts);
        UI.ts.ok = { ...(UI.ts.ok || { brand: agreed, creator: agreed }), brand: true };
        return redraw("#b-ts-v", EV.t("app.b.ts.sayApproved", v));
      }
      case "ts-send": { // the MVP's counter: a new version, and both approvals start again
        const ts = UI.ts;
        if (LOCKED.has(s.deal.stage)) return;
        if (fingerprint(ts.draft) === fingerprint(ts.cur)) return redraw('[data-act="ts-send"]', EV.t("app.b.ts.nothing"));
        ts.errs = termErrors(ts.draft);
        if (ts.errs.length) return redraw("#b-ts-err");
        ts.sent = diffTerms(ts.cur, ts.draft);
        Object.assign(ts, { cur: clone(ts.draft), ver: ts.ver + 1, ok: { brand: false, creator: false } });
        return redraw("#b-ts-v", EV.t("app.b.ts.saySent", v));
      }
      // ---- the brand profile ----
      case "pf-save":
        UI.pf.errs = pfErrors(UI.pf.draft);
        if (UI.pf.errs.length) return redraw("#b-pf-err");
        UI.pf.edited = true;
        return redraw('[data-act="pf-save"]', EV.t("app.b.pf.saved"));
    }
  }

  // ---------------- styles (container queries on .ev-frame: one renderer for the 368px phone and the web window) ----------------
  const CSS = `
[data-screen^="brand/"] p{margin:0}
[data-screen^="brand/"] :is(.a-h1,.a-h2){text-wrap:balance}
[data-screen^="brand/"] :is(.a-input,.a-select,.a-textarea){font-size:16px}
[data-screen^="brand/"] :is(.a-textarea,.a-select)[aria-invalid="true"]{border-color:var(--bad)}
[data-screen^="brand/"] .a-btn--bad{background:var(--bad);border-color:var(--bad)}
[data-screen^="brand/"] input[type="range"]{width:100%;min-height:44px;accent-color:var(--violet)}
.b-quote{margin:0;display:grid;gap:6px;font-variant-numeric:tabular-nums}
.b-quote>div{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.b-quote dd{margin:0;font-weight:650;white-space:nowrap}
.b-quote .b-sub{padding-left:14px;font-size:13px;color:var(--ink-2)}
.b-quote .b-sub dd{font-weight:500}
.b-quote .b-total{border-top:1px solid var(--line);padding-top:6px;font-weight:800}
.b-num{font-variant-numeric:tabular-nums;font-weight:750}
.b-who{flex-wrap:nowrap;min-width:0}
.b-col{display:grid;min-width:0}
.b-end{flex-wrap:nowrap;justify-content:flex-end;flex:none}
.b-job .a-h2{font-size:19px}
.b-job--top{border-color:var(--violet)}
.b-sel{border:2px solid var(--violet);background:var(--mist)}
.b-panel{border-top:1px solid var(--line);padding-top:12px}
.b-opt{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}
.b-opt input{width:20px;height:20px;margin:0;accent-color:var(--violet);flex:none}
.b-opt--top{align-items:flex-start;padding:8px 0}
.b-opt--top input{margin-top:2px}
.b-chips{display:flex;flex-wrap:wrap;column-gap:20px}
.a-list>li.b-li{display:grid;gap:8px;justify-content:stretch}
.b-why{margin:0;padding-left:18px;display:grid;gap:2px}
.b-code{font-family:var(--mono);font-size:13px;background:var(--mist);padding:2px 6px;border-radius:6px;overflow-wrap:anywhere}
.b-board,.b-two{display:grid;gap:14px;align-items:start}
.b-fields,.b-rowf{display:grid;gap:10px;align-items:end}
.b-field{min-width:0}
.b-fs{border:0;margin:0;padding:0;display:grid;gap:10px;min-width:0}
.b-fs>legend{padding:0;margin-bottom:8px}
.b-right{background:var(--mist);border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:10px;min-width:0}
.b-details summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:650}
.b-flush{padding:0;gap:0;overflow:hidden}
.b-pick{appearance:none;display:grid;gap:4px;width:100%;text-align:left;background:transparent;border:0;border-bottom:1px solid var(--line);padding:12px 14px;min-height:44px;cursor:pointer;color:inherit;font:inherit}
.b-pick:last-child{border-bottom:0}
.b-pick:hover{background:var(--mist)}
.b-pick[aria-pressed="true"]{background:var(--lav)}
.b-pick .a-badge{white-space:normal}
.b-mail{background:var(--paper);border:1px solid var(--line);border-radius:var(--r);padding:20px;display:grid;gap:12px;max-width:600px}
.b-hr{border:0;border-top:1px solid var(--line);margin:8px 0 0;width:100%}
[data-screen^="brand/"] h1 em{font-style:normal;color:var(--violet)}
[data-screen^="brand/"] .k-next-card p,[data-screen^="brand/"] .k-next-card .a-small{color:#e6e0ee}
.b-big{font-size:34px;font-weight:850;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.1}
.b-cnt{display:flex;align-items:center;gap:10px;padding:8px 10px;min-height:60px;border:2px solid var(--line);border-radius:16px;background:var(--paper)}
.b-cnt[data-on="1"]{border-color:var(--violet);background:var(--mist)}
.b-cnt>.b-col{flex:1}
.b-cnt output{min-width:24px;text-align:center;font-size:20px}
.b-pm{appearance:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--line-strong);background:var(--paper);color:var(--ink);font-size:22px;line-height:1;cursor:pointer;flex:none}
.b-pm:disabled{opacity:.35;cursor:default}
.b-pc{display:grid;gap:10px;padding:10px 12px 12px;border:2px solid var(--line);border-radius:18px;background:var(--paper)}
.b-pc[data-on="1"]{border-color:var(--violet);background:var(--mist)}
.b-pc>.k-opt,.b-pc>.k-opt[aria-checked="true"]{border:0;box-shadow:none;background:transparent;padding:4px 0;min-height:44px}
.b-fit{display:flex;align-items:baseline;gap:8px}
.b-pc .k-rv{font-size:30px}
.b-find{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.b-find li{display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:var(--paper);border:1px solid var(--line)}
.b-tickc{width:28px;height:28px;border-radius:50%;background:var(--violet);color:#fff;display:grid;place-items:center;font-weight:900;flex:none}
.b-proof{display:flex;flex-wrap:wrap;gap:6px}
.b-goal{display:flex;gap:14px;align-items:center}
.b-goal>div{flex:1;min-width:0;display:grid;gap:6px}
@container frame (min-width: 720px){
.b-two{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}
.b-two--mail{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)}
.b-board{grid-template-columns:repeat(5,minmax(0,1fr))}
.b-side{position:sticky;top:68px}
.b-fields{grid-template-columns:repeat(3,minmax(0,1fr))}
.b-rowf{grid-template-columns:minmax(0,2fr) minmax(0,1fr) auto}
.b-rowf--d{grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,2fr) auto}
}`;
  if (typeof document !== "undefined" && document.head && !document.getElementById("b-css")) document.head.insertAdjacentHTML("beforeend", `<style id="b-css">${CSS}</style>`);

  // ---------------- icons (one stroke set, so the nav doesn't rely on emoji) ----------------
  const svg = (p) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  const ICON = {
    home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>'),
    approvals: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8 5.7-5.8"/>'),
    briefs: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'),
    creators: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14.8c1.8.8 3 2.6 3.3 5.2"/>'),
    campaigns: svg('<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'),
    challenges: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'),
    terms: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="m9.5 14.5 2 2 4-4"/>'),
    money: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
    attribution: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    team: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2.1 3-2.1s2.4.7 3 2.1M14.5 10h4M14.5 14h4"/>'),
    emails: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>'),
    evra: svg('<path d="M12 3c.8 4.5 3.2 6.9 8 8-4.8 1.1-7.2 3.5-8 8-.8-4.5-3.2-6.9-8-8 4.8-1.1 7.2-3.5 8-8z"/>'),
    memory: svg('<path d="M12 4a6 6 0 0 0-3.5 10.9V18h7v-3.1A6 6 0 0 0 12 4z"/><path d="M9.5 21h5"/>'),
  };

  // ---------------- docs: what each screen is for, what's on it and why ----------------
  // Bodies and rules are what people read in the docs panel, so they avoid the crypto words too; `under` (the docs
  // panel's "Under the hood" block) names the contract calls.
  const tx = (h) => `<a href="https://stellar.expert/explorer/testnet/tx/${h}" target="_blank" rel="noopener"><code>${h.slice(0, 8)}…${h.slice(-6)}</code></a>`;
  const DOCS = {
    home: ["Brand Home: one next step", `<p>Layla opens EVRA and sees one <strong>Next step</strong> card: one big number and one button. In order: approve Sara's post (opens the review page), lock the payment (opens the lock page), answer a counter (in the Evra tab), send Sara the offer (the same as GO on the match card: <code>match_go</code>), or brief creators. Otherwise it says <em>All caught up</em> with what's happening and the one place worth a look.</p>
      <p>Under it: the live deal's plan as one bar (upfront, on approval, at the goal; hatched while locked, solid once released), the total with EVRA's 5%, and, with a goal, a ring and the worker's checks in the plan's own metric (views, likes or impressions). While Sara makes the post a quiet <em>Cancel the deal</em> shows the kill fee and what comes back before anything happens. The quote, the schedule and the progress words sit behind an "i".</p>
      <p>Last, the best match with checked proof per platform: Instagram ✓ with the count only when Sara connected it and shows it, X followers from her X sign-in, and her track record, plus why Evra suggests her.</p>`,
      ["G6.7", "DB2", "B2", "U2", "C10", "PB1", "PB5"],
      ["One next step, one big number, one button", "Fee and total next to the amount, before any action", "Cancelling shows the kill fee and what comes back before the confirm", "A goal always shows its last check and its deadline", "Brands only see checked numbers", "Long explanations live behind an i"],
      `<p>Reads engine v5's <code>deal.milestones</code>, <code>deal.terms</code>, <code>deal.kpi</code> (with <code>metric</code>), <code>links.match</code> and <code>creator.ig</code>. GO dispatches <code>{ t: "web", a: "match_go" }</code>.</p>`],
    approvals: ["Approvals: the channel bridge", `<p>The approvals queue from DB2. When Sara sends her post link, the post lands here with <strong>Approve</strong>, <strong>Ask for changes</strong> and <strong>Dispute</strong>. Approved, paid, cancelled and settled deals stay underneath with their receipts.</p>
      <p><strong>It's the same step as the DM.</strong> Approve dispatches <code>{ t: "web", a: "brand_approve" }</code>, which the engine treats exactly like Glow replying APPROVE to @evra: Glow's chat gets a grey "approved from its EVRA dashboard" line and the usual confirmation, and Sara gets her get-paid link. Ask for changes sends <code>brand_changes {note}</code> (CHANGES with a note), and Dispute sends <code>brand_dispute</code> (DISPUTE). Whichever channel answers first wins, and the money moves once.</p>
      <p><strong>The review window</strong> mirrors the MVP (<code>lib/deals/actions.ts</code>: <code>submitWork</code> tells the brand "Approve within 5 days or it's approved automatically", and the <code>autoReleaseDue</code> job approves it). The card shows the days left, worked out from <code>deal.postedDay</code> and the story clock. Silence for 5 days approves, as Glow agreed when it locked.</p>
      <p><strong>The live-post check</strong> (C10): EVRA's worker checked the post is live with the paid-partnership label, and the card says when. In the MVP the brand ticks "I've seen the post live with the disclosure" before the final payment (<code>approveMilestone</code>); here the worker checks it instead.</p>
      <p><strong>What approving releases</strong>: the approval part now, the upfront part already released at the lock, and what stays held for the likes goal, with its deadline.</p>
      <p><strong>Dispute</strong> asks for a reason first, as the MVP's <code>ReviewWork</code> does (a sentence or two, at least 10 characters). The money freezes until a person at EVRA splits it in ops → Disputes. Disputing stays open while Sara edits after a change request.</p>
      <p><strong>One round of changes.</strong> The card shows the rounds used. A second request is refused here (the button is disabled, with the reason) and in the DM.</p>`,
      ["DB2", "B1", "X7", "C10", "U2", "PB1", "G1.5"],
      ["One payment path: the buttons here and the words in X are the same actions", "Money moves exactly once", "The review window shows its days left; silence approves after 5 days, as agreed", "A dispute needs a reason and freezes the money until a person decides", "One round of changes, and the money stays locked meanwhile", "The bot never approves for the brand; only the agreed review window does"],
      `<p><strong>Approve = <code>release(id, i)</code></strong> for the approval part. The live-post check is EVRA's off-chain attestation: contracts can't fetch posts. <strong>Silence</strong>: off-chain, <code>autoReleaseDue</code> releases a part whose 5-day window has passed; on-chain, <code>review_seconds</code> is the review days plus 9 backstop days, after which anyone may call <code>release(id, i)</code> on a Submitted part.</p><p><strong>Dispute = <code>dispute(id, i)</code></strong>, signed by either side; the part becomes Disputed until the arbiter calls <code>resolve(id, i, creator_bps)</code>.</p>`],
    briefs: ["Brief creators: seven screens in the app", `<p>Brands brief in the app without going to X. Seven screens on the shared wizard (<code>EV.kit.wizard</code>, key <code>brand-brief</code>, so it keeps its place): what you're promoting (the only typing, prefilled), what to post (Reels, Stories, Posts, Videos with + and −), who (niche chips, a follower ruler, city chips and a live "N creators fit"), budget per creator (a ruler in AED with the ₹ equivalent and the total with EVRA's 5%), <strong>how to pay</strong>, finding creators (the real steps with counts) and the review.</p>
      <p><strong>How to pay</strong> is a paywall layout without pressure: three plan cards, each with its plan bar, the full total with EVRA's 5% and a trust line saying what comes back to you and when. All on approval; part upfront (a % ruler, default half now, half after the approved post); part at a goal (views, likes or impressions, a target ruler, 7/14/30 days and a % ruler). Instagram reports views; impressions fit X posts. No strikethrough, no "most popular", nothing pre-picked on a first brief.</p>
      <p><strong>Send to matching creators</strong> dispatches <code>app_join {who: "brand"}</code> if Glow hasn't joined yet, then <code>brief_saved</code> with the text, the offer in US cents, the work, the terms and <code>ch: "app"</code>. Evra answers in the app with the match card. Once a brief is in review the screen shows its plan, the total and where the match card is, with <em>Send Sara your offer</em> and <em>Edit brief</em>.</p>`,
      ["F9a", "B2", "G8.2", "G7.4", "X5", "B1", "C10"],
      ["One question per screen; tap instead of type", "The fee, the total and the plan bar show before any commitment", "A missed goal's money comes back, and the plan card says so", "Nothing pre-picked on a first brief", "Offers go only to creators who opted in, and the weekly cap stays"],
      `<p>The plan becomes the escrow's parts via <code>EV.engine.terms</code> and <code>buildMilestones</code>, the same rules the DM path uses.</p>`],
    evra: ["Evra: the same chat as X", `<p>Glow's one conversation with Evra, inside the app. Every message is tagged with where it was sent (on X or in the app), and Evra answers in the channel Glow last used. When Glow briefs in the app, the match card and the lock card appear here, so Glow never has to go to X.</p>`,
      ["B1", "X7"], ["One Evra, one conversation, on every channel", "Each message says where it was sent", "Cards open their one-job page"],
      `<p><code>EV.kit.chat</code>; typing sends <code>{ t: "dm", who: "brand", text, ch: "app" }</code>.</p>`],
    memory: ["What Evra knows", `<p>Two contexts for Glow. <strong>Always remember</strong>: what Evra follows in every chat, each item with its source (the brief, the chat, you in the app); Evra asks before saving anything new, and Glow can remove any item. <strong>Chats</strong>: every message, every channel, with a filter for X and the app.</p>`,
      ["B1"], ["Evra asks before saving", "Every remembered item shows its source", "Anything can be removed"],
      `<p><code>EV.kit.memory</code>: <code>mem_add {who: "brand"}</code> and <code>mem_del</code>.</p>`],
    creators: ["Creators: matches, compare and vetting", `<p>Everything Glow needs before it offers. <strong>Matches</strong> (the K4 match engine and F9b's applicants): each creator has a score with its reasons, whether they pitched Glow or EVRA found them, and their track record. Sara's row shows her live deal word.</p>
      <p><strong>Compare</strong> (F9b): tick 2 or 3 creators to see them side by side. A fourth tick is blocked, and the screen says why.</p>
      <p><strong>Vetting report</strong> (C7) for Sara: audience quality, brand safety with the captions it cites, rival deals found from paid-partnership labels, and a fair price range with its basis, checked against her rate card.</p>
      <p><strong>The creator mirror</strong>: Sara sees only that "a skincare brand in Dubai viewed your kit". Glow's name stays hidden until it sends an offer.</p>
      <p>Scores and reports come from connected accounts and EVRA's own deal records, never from X data. Ratings appear only from 5 deals, with the count; below that a creator is "New on EVRA".</p>`,
      ["F9b", "K4", "C7", "R5", "G4.6"],
      ["Every score shows its reasons", "X data never feeds a score or a report", "Ratings only from 5 deals, with how many", "The brand's name stays hidden until it offers"]],
    campaigns: ["Campaigns: the SPF launch board", `<p>Card C6: run many creators at once. The board has one column per money word. Every card says how Glow pays, and Sara's card moves live with the story. With a likes goal it shows the goal's meter, last check and deadline (C10). A disputed deal stays under Delivered, marked On hold, and a settled one shows the settled amount (PB1). The two other creators @evra asked when Glow sent GO (and anyone invited from Briefs) wait at Offer.</p>
      <p><strong>Budget burn-down</strong>: what's left of the AED 9,000 SPF budget at each week's end. Money counts from the week it's locked, fee included, minus anything that came back. Weeks after this one are projections that assume every creator still at Offer or Agreed says yes, and they're labelled.</p>
      <p><strong>Drop windows</strong> (Diwali, Dubai Shopping Festival, Ramadan) pay only for posts that go live inside the window with the paid-partnership label on.</p>
      <p><strong>Scarcity only when it's real.</strong> With decision 11 on, the Diwali window shows its cap and why it exists. With it off, no counts and no urgency show at all. Challenges, the other half of C6, have their own screen.</p>`,
      ["C6", "C10", "PB1", "G9.5", "G10.5", "U2"],
      ["Scarcity only when the cap is real (decision 11)", "A window pays only for posts live inside it, with the label on", "Every deal shows how it's paid, and a likes goal its progress", "Projections are labelled as projections", "Only the money words"],
      `<p>The likes reading comes from EVRA's worker (a scheduled job reading Instagram insights every 6 hours, with a hash of each raw response). Readings held for a person never reach the chain; a met goal is released by the oracle's signed attestation.</p>`],
    challenges: ["Challenges and bounties: a set price per approved video", `<p><strong>Post a bounty</strong> sends <code>bounty_post</code>: Evra sends it only to creators who said yes to bounties, on the channel they last used, and the card says who got it (sent, not sent and why, joined).</p><p><strong>Mirrors the MVP's Challenges</strong> (<code>/challenges</code>: <code>app/(app)/challenges/page.tsx</code>, <code>[id]/page.tsx</code>, <code>ChallengeForms.tsx</code> and <code>lib/challenges.ts</code>). Glow sets a price per approved video and how many it will pay for. Creators send video links, Glow approves the ones it likes, and each approval pays that creator in seconds.</p>
      <p>Each challenge shows the price, the paid spots left, the budget with EVRA's 5%, what's been paid so far, and the review queue. <strong>Approve and pay</strong> marks the video paid and dispatches <code>{ t: "track", name: "challenge_approved" }</code>. <strong>Not this one</strong> asks first, like the MVP's confirm, because the creator sees it. When every paid spot is used, approving stops and the challenge shows Closed.</p>
      <p><strong>Open a challenge</strong> uses the MVP's form and limits: a name of 3 to 80 characters, what to make in at least 20, a price of $10 to $5,000 per video (shown in dirhams), 1 to 200 videos and 1 to 10 per creator. As in the MVP, the whole budget must be in Glow's EVRA balance to open it, and money moves only on approval.</p>
      <p>Prototype: the challenges and videos are made up and live in this screen's own state; only an approval reaches the story's log.</p>`,
      ["C6", "B2", "U2"],
      ["A set price per approved video, shown with EVRA's 5%", "Money moves only when a video is approved", "Rejecting asks first, because the creator sees it", "No approvals past the paid spots"],
      `<p><strong>Each approval is its own one-step deal</strong> (<code>approveEntry</code>): <code>create_and_fund</code> with one amount and <code>kill_fee_bps</code> 0 (the work already exists), then <code>release(id, 0)</code> at once. On Stellar testnet the MVP paid a $25 entry about 13.5 s after approval: fund ${tx("c878ba6849efceb562b913fcd73469128b8fbe12513bc5713cf857bff2e7dca5")}, release ${tx("ab8bdd527dd028522a3c69e41051a9e0ad44ed21dcfba01915d9e9b1094490d2")}.</p>`],
    terms: ["Terms: the term sheet both sides approve", `<p><strong>Mirrors the MVP's term sheet</strong> in the Deal Room (<code>/deals/[id]</code>): the editor is <code>TermsEditor</code> in <code>app/(app)/deals/[id]/DealClient.tsx</code>, the rules are <code>TermsSchema</code>, <code>termsHash</code> and <code>diffTerms</code> in <code>lib/deals/terms.ts</code>, and the defaults come from <code>defaultTerms</code> in <code>lib/deals/create.ts</code>.</p>
      <p>It starts from Sara's deal: the payment parts from the brief's plan, 1 Reel and 3 Stories on Instagram, the post-by date, 3 months of reposts on Glow's own channels, no exclusivity, one revision, the 25% kill fee, the 5-day review window and the disclosure line. Every field of the MVP is here: payment steps (up to 5), deliverables, usage rights (repost, paid ads from the brand's handle, Spark or Partnership Ads, dark posts, boosting and likeness, each with platforms, territory, months, price, and a spend cap for paid ads), exclusivity days and category, revisions, kill fee, review time and disclosure.</p>
      <p><strong>The fingerprint.</strong> Both sides approve the same fingerprint of the terms. Any edit changes it, and the screen says so at once, with a plain-word list of what changed, worded like the MVP's <code>diffTerms</code> ("Kill fee: 25% to 30%"). Sending new terms makes a new version and clears both approvals, as the MVP's <code>counter</code> does; each side then approves again.</p>
      <p><strong>Checks</strong> are the MVP's: "Pick at least one platform for every right", "Paid ad rights need a spend cap", every right needs 1 to 60 months, each payment at least $1 (AED 4 here), the posting window can't end before it starts, and usage rights can't cost more than ten times the deal. Errors show together before anything is sent.</p>
      <p><strong>Locked terms.</strong> As in the MVP, terms can't change once the money is locked: Send is disabled with the reason, and the editor stays open to try.</p>
      <p>Prototype: edits live in this screen's own state. Sara's side and the story's deal don't change.</p>`,
      ["F4", "X5", "PB4", "B2"],
      ["Both sides approve the same fingerprint; any edit needs a fresh yes from both", "Every change is listed in plain words", "A blank usage-rights answer is refused: it would grant everything", "Paid ad rights need a spend cap", "Terms can't change once the money is locked"],
      `<p>The MVP's fingerprint is SHA-256 over the terms with sorted keys (<code>termsHash</code>); a deal is agreed when both approvals carry the same hash, which is stored as <code>agreedHash</code>. The prototype shows a short demo hash of the same sorted terms.</p><p>On lock, the agreed terms become one escrow call: <code>create_and_fund(id, brand, creator, token, amounts, review_seconds, kill_fee_bps)</code>, with one amount per payment step, <code>review_seconds</code> = (review days + 9) × 86,400 and <code>kill_fee_bps</code> = kill fee × 100.</p>`],
    money: ["Money: where Glow's money is, part by part", `<p>Glow's money, live from the story. <strong>Right now</strong> splits what Glow locked into three places: still locked (each part with what releases it), released (each part paid to Sara), and back with Glow, with why: no post by the deadline, a missed likes goal, the kill-fee remainder or the dispute remainder. Each place lists its parts at the schedule's amounts, then EVRA's 5% inside it, because the fee follows its part: it's charged when a part is released and comes back with any part that's returned. So the three always add up to what Glow locked.</p>
      <p>The deal card repeats the one quote, the schedule with each part's money word, and the progress steps.</p>
      <p><strong>Receipts and invoices</strong>: a receipt for each payout Sara collects (each payout has its own get-paid link), a fee invoice for each released part, and a receipt for a refund (no fee: EVRA charges only on released work). Earlier deals come from the receipts in Glow's chat with @evra, because the story keeps only the current deal.</p>
      <p><strong>Deal and fee invoices</strong> mirror the MVP's <code>issueInvoices</code> (<code>lib/deals/actions.ts</code>): when every part is closed, Glow gets a deal invoice from Sara with one line per paid part, and EVRA's fee invoice ("EVRA fee: 5% of released value"). Both carry the tax label: VAT, because Glow is in the UAE (the MVP writes GST for India and none elsewhere). The MVP stores the label only and adds no tax amount, and so does this screen. A settled dispute's invoice uses the settled share (PB1).</p>
      <p>Red is kept for real problems, so nothing here is red.</p>`,
      ["U2", "G6.3", "B2", "G4.2", "PB1", "PB3", "C10"],
      ["Only the money words", "Every amount includes EVRA's 5% where Glow pays it", "Locked, paid out and back always add up to what was locked", "A receipt for every payout and refund; an invoice for every fee", "Red only for real problems"],
      `<p>Per part, the escrow charges the 5% on release (<code>release</code>, <code>release_attested</code>) and returns it with the part (<code>cancel</code>, <code>resolve</code> on the brand's share, and the proposed <code>refund_part</code>). A missed goal's refund is a proposed contract change: a per-part deadline after which anyone may call <code>refund_part(id, i)</code>.</p>`],
    attribution: ["Attribution: what each deal sold", `<p>Card C9: one tracked link and one code per deal, matched to orders in Glow's store. The link and code are made when Glow locks the payment and start counting when Sara posts. A refunded or cancelled deal closes them.</p>
      <p>Clicks, orders and sales are demo numbers, and the screen says so: no real store is connected in this prototype. The cost line uses what Glow really spent (the locked total with EVRA's 5%, minus anything that came back), so "back in sales" is honest arithmetic on demo sales.</p>
      <p>Store connections list Shopify (connected), then WooCommerce, Salla and Zid. An order counts for a deal when it uses the creator's code or comes through their link.</p>`,
      ["C9", "B2"],
      ["Demo numbers are labelled", "Counting starts only when the post is live", "Cost always includes EVRA's 5%, minus money that came back"]],
    team: ["Team: the brand profile, roles and limits", `<p><strong>Brand profile.</strong> Mirrors the MVP's brand onboarding, where Claude reads the brand's website and drafts the profile (<code>brandProfile</code> in <code>lib/ai/agents.ts</code>, called from <code>app/api/onboarding/route.ts</code>), and the Brand page's profile form (<code>ProfileForm</code> in <code>app/(app)/brand/BrandForms.tsx</code>). Here EVRA read glowco.example when Glow signed up and drafted the name, category, two sentences on what Glow does, who it's for and the tone. Layla can change anything and save; the checks are the MVP's (a name, a website, "What you do" under 500 characters).</p>
      <p>Glow's workspace: the Creator OS plan's workspace card plus F9b's team list. Three roles, Owner (Layla), Approver (Rania) and Finance (Imran), each with what they can do.</p>
      <p>Limits keep the money safe. Rania approves up to AED 5,000 per deal on her own; Imran locks up to AED 10,000 before Layla co-signs; Evra works up to AED 3,000 per offer and never locks money or approves a post. Each limit is checked live against the current deal.</p>
      <p>Glow's X account belongs to the Owner, so replying APPROVE in the X DM counts as Layla's approval.</p>
      <p>core/plans.js already uses B1 for the design plan's channel bridge, so this screen carries F1, F9b, F17 and L1 tags instead of B1.</p>`,
      ["F1", "F9b", "F17", "L1"],
      ["The profile is drafted only from what the brand's own page says, and the brand can change it", "Evra proposes; a person says yes", "Evra drafts, invites and counters inside its limit, and never locks money or approves a post", "Approvers approve only within their limit", "APPROVE in X counts as the Owner's"],
      `<p>In the MVP, <code>fetchPublicText</code> fetches the homepage and Claude returns a structured profile (name, category, two-sentence description, audience, tone) at low effort, using only what the page says.</p>`],
    emails: ["Emails: what Glow gets in its inbox", `<p>The F18 lifecycle emails a brand receives: deal agreed (with how Glow pays), payment locked, post ready (with what approving releases and the 5-day review window), and the paid receipt. Each is one plain layout with one violet button and the amount in the subject. All four are transactional, so none has an unsubscribe line.</p>
      <p>Each template shows whether the live story has sent it, and when. EVRA learns Glow's email address only on the lock page, so on a first deal the "Deal agreed" email isn't sent: the DM's link does that job. From then on, every email goes out.</p>
      <p>The buttons act like the real ones: Lock opens the lock page, and the others open the matching screen.</p>`,
      ["F18", "B1", "B2"],
      ["One button per email", "The amount in the subject", "Transactional mail has no unsubscribe line", "No email before EVRA has the address"]],
  };

  // ---------------- registration: tabs 1–4 are Home, Campaigns, Money, Evra (the shell adds You) ----------------
  const SCREENS = [
    ["home", "today", 1, home],
    ["campaigns", "run", 2, campaigns],
    ["money", "run", 3, money],
    ["evra", "today", 4, evra, (root, ctx) => EV.kit.chat.mount(root, ctx, "brand")],
    ["approvals", "today", 0, approvals],
    ["briefs", "find", 0, briefs, (root, ctx) => BW.mount(root, ctx)],
    ["creators", "find", 0, creators],
    ["challenges", "run", 0, challenges],
    ["terms", "run", 0, terms],
    ["memory", "you", 0, memory, (root, ctx) => EV.kit.memory.mount(root, ctx, "brand")],
    ["attribution", "run", 0, attribution],
    ["team", "workspace", 0, team],
    ["emails", "workspace", 0, emails],
  ];
  for (const [key, sec, tab, render, extra] of SCREENS) {
    const id = `brand/${key}`;
    const [title, body, plan, rules, under] = DOCS[key];
    EV.docs.register(`screen.${id}`, { title, body, plan, rules, under });
    EV.screens.register(id, { title: EV.t(`app.b.nav.${key}`), short: EV.t(`app.b.nav.${key}`), group: "brand", section: EV.t(`app.b.sec.${sec}`), icon: ICON[key], tab: tab || undefined, render, mount: (root, ctx) => {
      wire(root, ctx, id);
      extra?.(root, ctx);
    }, docs: `screen.${id}` });
  }
})();
