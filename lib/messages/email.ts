import type { Locale } from "@/lib/db/schema";
import { app, type Msg } from "./templates";

// The designed version of every email. Mail apps ignore stylesheets, so each style sits on its element and the
// layout is tables. The colours are the app's own, from components/ui/app.css.

const FOOTER: Record<Locale, { about: string; test: string; privacy: string }> = {
  en: { about: "EVRA helps creators and brands agree the terms, deliver the work and keep a shared record.", test: "This is a test version. All money in it is test money.", privacy: "Privacy" },
  ar: { about: "تساعد EVRA صنّاع المحتوى والعلامات التجارية على الاتفاق على الشروط وتسليم العمل والاحتفاظ بسجل مشترك.", test: "هذه نسخة تجريبية. كل الأموال فيها أموال تجريبية.", privacy: "الخصوصية" },
  hi: { about: "EVRA क्रिएटर और ब्रांड को शर्तें तय करने, काम पूरा करने और साझा रिकॉर्ड रखने में मदद करता है।", test: "यह टेस्ट वर्शन है। इसमें सारा पैसा टेस्ट मनी है।", privacy: "प्राइवेसी" },
};

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** What people wrote, as text. Only the app's own addresses become links. */
function prose(text: string) {
  const own = `${escape(app())}/`;
  const words = escape(text).split(/(\s+)/);
  return words.map((w) => (w.startsWith(own) ? `<a class="violet" href="${w}" style="color:#6a1fd0">${w}</a>` : w)).join("").replace(/\r?\n/g, "<br>");
}

export function emailHtml(m: Msg, locale: Locale) {
  const t = FOOTER[locale] ?? FOOTER.en;
  const [dir, start, end] = locale === "ar" ? ["rtl", "right", "left"] : ["ltr", "left", "right"];
  const p = (text: string, style = "font-size:16px;line-height:26px;color:#3d3d3d", cls = "soft") =>
    text.split(/\r?\n\r?\n/).map((x) => `<p class="${cls}" style="margin:0 0 16px;font-family:${SANS};${style}">${prose(x)}</p>`).join("");
  const code = m.code && `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="mist" align="center" bgcolor="#f7f0ff" dir="ltr" style="background:#f7f0ff;border:1px solid #e4d2f7;border-radius:14px;padding:22px 8px;font-family:Consolas,Menlo,'Courier New',monospace;font-size:38px;line-height:44px;font-weight:700;letter-spacing:8px;color:#6a1fd0">${escape(m.code)}</td></tr></table>`;
  const button = m.button && `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td class="btn" bgcolor="#6a1fd0" style="background:#6a1fd0;border-radius:999px"><a href="${escape(m.button.url)}" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none">${escape(m.button.label)}</a></td></tr></table>`;
  const image = (name: string, w: number, h: number, alt: string) => `<img src="${escape(app())}/assets/company/${name}.png" width="${w}" height="${h}" alt="${alt}" style="display:block;border:0;font-family:${SANS};font-size:22px;font-weight:700;letter-spacing:4px;color:#ffffff">`;
  return `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(m.subject)}</title>
<style>
@media (max-width:480px){.pad{padding-left:24px!important;padding-right:24px!important}}
@media (prefers-color-scheme:dark){.canvas{background:#17111f!important}.card{background:#221a2d!important}.ink{color:#ffffff!important}.soft{color:#d9d0e4!important}.quiet{color:#a99db8!important}.violet{color:#cfa6ff!important}.mist{background:#2f2340!important;border-color:#4b3863!important;color:#e3ccff!important}}
</style>
</head>
<body class="canvas" style="margin:0;padding:0;background:#ead1fd">
<div style="display:none;max-height:0;overflow:hidden">${escape(m.body.slice(0, 120))}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" class="canvas" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ead1fd" style="background:#ead1fd"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td class="pad" bgcolor="#000000" style="background:#000000;border-radius:22px 22px 0 0;padding:20px 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="${start}">${image("email-logo", 118, 30, "EVRA")}</td><td align="${end}">${image("email-ghost", 48, 48, "")}</td></tr></table></td></tr>
<tr><td class="card pad" align="${start}" bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 22px 22px;padding:36px 40px 20px;text-align:${start}">
<h1 class="ink" style="margin:0 0 18px;font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-weight:400;font-size:30px;line-height:36px;color:#000000;overflow-wrap:anywhere">${escape(m.title ?? m.subject)}</h1>
${code ?? ""}${p(m.body)}${button ?? ""}${m.note ? p(m.note, "font-size:14px;line-height:22px;color:#625c6a", "quiet") : ""}
</td></tr>
<tr><td class="pad" align="${start}" style="padding:24px 40px 0;text-align:${start}">
<p class="quiet" style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:#4a4453">${t.about}<br>${t.test}<br><a class="quiet" href="${escape(app())}/privacy" style="color:#4a4453">${t.privacy}</a></p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
