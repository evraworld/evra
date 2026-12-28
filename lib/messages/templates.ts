import type { Locale } from "@/lib/db/schema";

/** The email's heading is `title`, or the subject when there is none. `note` comes after the button. */
export type Msg = { subject: string; title?: string; code?: string; body: string; button?: { label: string; url: string }; note?: string };
type Tpl<D> = Record<Locale, (d: D) => Msg>;

export const app = () => process.env.APP_ORIGIN ?? "http://localhost:3000";

// One source of truth for every message EVRA sends; the Ops message centre previews and test-sends these.
export const templates = {
  signin_code: {
    en: (d: { code: string }) => ({ subject: `Your EVRA code: ${d.code}`, title: "Your sign-in code", code: d.code, body: `It works for 10 minutes. If you didn't ask for it, ignore this email.` }),
    ar: (d: { code: string }) => ({ subject: `رمز EVRA الخاص بك: ${d.code}`, title: "رمز الدخول الخاص بك", code: d.code, body: `صالح لمدة 10 دقائق. إذا لم تطلبه، تجاهل هذه الرسالة.` }),
    hi: (d: { code: string }) => ({ subject: `आपका EVRA कोड: ${d.code}`, title: "आपका साइन-इन कोड", code: d.code, body: `यह 10 मिनट तक चलेगा। अगर आपने यह नहीं माँगा, तो इसे अनदेखा करें।` }),
  } satisfies Tpl<{ code: string }>,

  claim_code: {
    en: (d: { code: string; amount: string }) => ({ subject: `Code to claim ${d.amount}: ${d.code}`, title: `Enter this code to claim ${d.amount}`, code: d.code, body: `It works for 10 minutes.` }),
    ar: (d: { code: string; amount: string }) => ({ subject: `رمز استلام ${d.amount}: ${d.code}`, title: `أدخل هذا الرمز لاستلام ${d.amount}`, code: d.code, body: `صالح لمدة 10 دقائق.` }),
    hi: (d: { code: string; amount: string }) => ({ subject: `${d.amount} पाने का कोड: ${d.code}`, title: `${d.amount} पाने के लिए यह कोड डालें`, code: d.code, body: `यह 10 मिनट तक चलेगा।` }),
  } satisfies Tpl<{ code: string; amount: string }>,

  pay_link: {
    en: (d: { from: string; amount: string; by: string; url: string }) => ({ subject: `${d.from} sent you ${d.amount}`, title: `${d.from} sent you ${d.amount}`, body: `Claim it by ${d.by}, or it returns to them.`, button: { label: "Claim", url: d.url } }),
    ar: (d: { from: string; amount: string; by: string; url: string }) => ({ subject: `${d.from} أرسل لك ${d.amount}`, title: `${d.from} أرسل لك ${d.amount}`, body: `استلمه قبل ${d.by}، وإلا يعود إليه.`, button: { label: "استلم", url: d.url } }),
    hi: (d: { from: string; amount: string; by: string; url: string }) => ({ subject: `${d.from} ने आपको ${d.amount} भेजे`, title: `${d.from} ने आपको ${d.amount} भेजे हैं`, body: `${d.by} तक ले लें, वरना पैसा उन्हें लौट जाएगा।`, button: { label: "यहाँ लें", url: d.url } }),
  } satisfies Tpl<{ from: string; amount: string; by: string; url: string }>,

  request_new: {
    en: (d: { from: string; type: string; url: string }) => ({ subject: `New ${d.type} request from ${d.from}`, body: `${d.from} sent you a ${d.type} request. Reply from here, no sign-in needed.`, button: { label: "Reply", url: d.url }, note: "This link works once and expires in 14 days." }),
    ar: (d: { from: string; type: string; url: string }) => ({ subject: `طلب ${d.type} جديد من ${d.from}`, body: `أرسل لك ${d.from} طلب ${d.type}. يمكنك الرد من هنا بدون تسجيل دخول.`, button: { label: "رد", url: d.url }, note: "الرابط يعمل مرة واحدة وينتهي خلال 14 يومًا." }),
    hi: (d: { from: string; type: string; url: string }) => ({ subject: `${d.from} से नया ${d.type} अनुरोध`, body: `${d.from} ने आपको ${d.type} अनुरोध भेजा है। बिना साइन-इन के यहाँ से जवाब दें।`, button: { label: "जवाब दें", url: d.url }, note: "यह लिंक एक बार चलेगा और 14 दिन में खत्म हो जाएगा।" }),
  } satisfies Tpl<{ from: string; type: string; url: string }>,

  request_reminder: {
    en: (d: { from: string; url: string }) => ({ subject: `${d.from} is waiting for your reply`, body: `A request from ${d.from} closes tomorrow.`, button: { label: "Reply in one tap", url: d.url } }),
    ar: (d: { from: string; url: string }) => ({ subject: `${d.from} بانتظار ردك`, body: `طلب من ${d.from} يُغلق غدًا.`, button: { label: "رد بضغطة واحدة", url: d.url } }),
    hi: (d: { from: string; url: string }) => ({ subject: `${d.from} आपके जवाब का इंतज़ार कर रहे हैं`, body: `${d.from} का अनुरोध कल बंद हो जाएगा।`, button: { label: "एक टैप में जवाब दें", url: d.url } }),
  } satisfies Tpl<{ from: string; url: string }>,

  request_no_response: {
    en: (d: { creator: string }) => ({ subject: `${d.creator} didn't reply in time`, body: `Your request to ${d.creator} closed after 7 days without a reply. No credits were refunded for unfunded requests; funded offers never use credits.` }),
    ar: (d: { creator: string }) => ({ subject: `لم يرد ${d.creator} في الوقت المحدد`, body: `أُغلق طلبك إلى ${d.creator} بعد 7 أيام بدون رد.` }),
    hi: (d: { creator: string }) => ({ subject: `${d.creator} ने समय पर जवाब नहीं दिया`, body: `${d.creator} को भेजा आपका अनुरोध 7 दिन बिना जवाब के बंद हो गया।` }),
  } satisfies Tpl<{ creator: string }>,

  manager_invite: {
    en: (d: { creator: string; url: string }) => ({ subject: `${d.creator} added you as their manager on EVRA`, body: `${d.creator} wants you copied on their brand requests.`, button: { label: "Accept", url: d.url } }),
    ar: (d: { creator: string; url: string }) => ({ subject: `${d.creator} أضافك كمدير أعمال على EVRA`, body: `يريد ${d.creator} إشراكك في طلبات العلامات التجارية.`, button: { label: "اقبل", url: d.url } }),
    hi: (d: { creator: string; url: string }) => ({ subject: `${d.creator} ने आपको EVRA पर मैनेजर बनाया`, body: `${d.creator} चाहते हैं कि ब्रांड अनुरोधों में आप भी शामिल रहें।`, button: { label: "स्वीकार करें", url: d.url } }),
  } satisfies Tpl<{ creator: string; url: string }>,

  kit_claim_invite: {
    en: (d: { name: string; url: string }) => ({ subject: `${d.name}, your EVRA media kit is ready to claim`, body: `We drafted a private media kit for you from your public profile. Nobody else can see it. Claim it, change anything, or delete it.`, button: { label: "Open my media kit", url: d.url }, note: "If you don't claim it, it is deleted automatically after 90 days." }),
    ar: (d: { name: string; url: string }) => ({ subject: `${d.name}، ملفك الإعلامي على EVRA جاهز`, body: `أعددنا لك ملفًا إعلاميًا خاصًا من ملفك العام. لا يراه أحد غيرك. استلمه أو عدّله أو احذفه.`, button: { label: "افتح ملفي الإعلامي", url: d.url }, note: "إذا لم تستلمه، يُحذف تلقائيًا بعد 90 يومًا." }),
    hi: (d: { name: string; url: string }) => ({ subject: `${d.name}, आपकी EVRA मीडिया किट तैयार है`, body: `हमने आपकी पब्लिक प्रोफ़ाइल से आपके लिए एक प्राइवेट मीडिया किट बनाई है। इसे कोई और नहीं देख सकता। इसे लें, बदलें या हटाएँ।`, button: { label: "मेरी मीडिया किट खोलें", url: d.url }, note: "अगर आप इसे नहीं लेते, तो 90 दिन बाद यह अपने-आप हट जाएगी।" }),
  } satisfies Tpl<{ name: string; url: string }>,

  account_change: {
    en: (d: { what: string; url: string }) => ({ subject: d.what, title: d.what, body: `If this wasn't you, someone else may be in your account. Do both of these now:\n1. Press "Sign out everywhere else": ${d.url}\n2. Remove any device, wallet or account you don't recognise: ${d.url}/account\n\nEVRA can't sign for you or undo this.` }),
    ar: (d: { what: string; url: string }) => ({ subject: d.what, title: d.what, body: `إذا لم تكن أنت، فقد يكون شخص آخر داخل حسابك. افعل الأمرين الآن:\n1. اضغط "Sign out everywhere else": ${d.url}\n2. أزل أي جهاز أو محفظة أو حساب لا تعرفه: ${d.url}/account\n\nلا يمكن لـ EVRA التوقيع عنك أو التراجع عن هذا.` }),
    hi: (d: { what: string; url: string }) => ({ subject: d.what, title: d.what, body: `अगर यह आपने नहीं किया, तो हो सकता है कोई और आपके खाते में हो। ये दोनों काम अभी करें:\n1. "Sign out everywhere else" दबाएँ: ${d.url}\n2. जो डिवाइस, वॉलेट या खाता आप न पहचानें, उसे हटाएँ: ${d.url}/account\n\nEVRA आपके लिए साइन नहीं कर सकता और न इसे पलट सकता है।` }),
  } satisfies Tpl<{ what: string; url: string }>,

  deal_update: {
    en: (d: { title: string; what: string; url: string; more?: string }) => ({ subject: `${d.title}: ${d.what}`, title: d.title, body: `${d.what}${d.more ? `\n\n${d.more}` : ""}`, button: { label: "Open the deal", url: d.url } }),
    ar: (d: { title: string; what: string; url: string; more?: string }) => ({ subject: `${d.title}: ${d.what}`, title: d.title, body: `${d.what}${d.more ? `\n\n${d.more}` : ""}`, button: { label: "افتح الصفقة", url: d.url } }),
    hi: (d: { title: string; what: string; url: string; more?: string }) => ({ subject: `${d.title}: ${d.what}`, title: d.title, body: `${d.what}${d.more ? `\n\n${d.more}` : ""}`, button: { label: "डील खोलें", url: d.url } }),
  } satisfies Tpl<{ title: string; what: string; url: string; more?: string }>,

  review_decision: {
    en: (d: { approved: boolean; reason?: string }) => ({ subject: d.approved ? "You're in: welcome to EVRA" : "About your EVRA application", body: d.approved ? "Your account is approved." : `We couldn't approve your account yet. Reason: ${d.reason ?? "not given"}. Reply to this email or reapply any time.`, button: d.approved ? { label: "Open EVRA", url: `${app()}/home` } : { label: "Reapply", url: `${app()}/onboarding` } }),
    ar: (d: { approved: boolean; reason?: string }) => ({ subject: d.approved ? "تمت الموافقة: مرحبًا بك في EVRA" : "بخصوص طلبك في EVRA", body: d.approved ? "تمت الموافقة على حسابك." : `لم نتمكن من الموافقة على حسابك بعد. السبب: ${d.reason ?? "غير محدد"}. يمكنك التقديم مجددًا في أي وقت.`, button: d.approved ? { label: "افتح EVRA", url: `${app()}/home` } : { label: "قدّم مجددًا", url: `${app()}/onboarding` } }),
    hi: (d: { approved: boolean; reason?: string }) => ({ subject: d.approved ? "आप शामिल हो गए: EVRA में स्वागत है" : "आपके EVRA आवेदन के बारे में", body: d.approved ? "आपका अकाउंट मंज़ूर हो गया।" : `हम अभी आपका अकाउंट मंज़ूर नहीं कर पाए। कारण: ${d.reason ?? "नहीं बताया"}। आप कभी भी फिर से आवेदन कर सकते हैं।`, button: d.approved ? { label: "EVRA खोलें", url: `${app()}/home` } : { label: "फिर से आवेदन करें", url: `${app()}/onboarding` } }),
  } satisfies Tpl<{ approved: boolean; reason?: string }>,

  weekly_digest: {
    en: (d: { lines: string[] }) => ({ subject: "Your week on EVRA", body: d.lines.join("\n") }),
    ar: (d: { lines: string[] }) => ({ subject: "أسبوعك على EVRA", body: d.lines.join("\n") }),
    hi: (d: { lines: string[] }) => ({ subject: "EVRA पर आपका हफ़्ता", body: d.lines.join("\n") }),
  } satisfies Tpl<{ lines: string[] }>,

  tool_result: {
    en: (d: { tool: string; summary: string }) => ({ subject: `Your ${d.tool} result`, body: d.summary }),
    ar: (d: { tool: string; summary: string }) => ({ subject: `نتيجة ${d.tool}`, body: d.summary }),
    hi: (d: { tool: string; summary: string }) => ({ subject: `आपका ${d.tool} नतीजा`, body: d.summary }),
  } satisfies Tpl<{ tool: string; summary: string }>,
};

export type TemplateKey = keyof typeof templates;
export type TemplateData<K extends TemplateKey> = Parameters<(typeof templates)[K]["en"]>[0];
