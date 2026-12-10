import type { Locale } from "@/lib/db/schema";

// "4 days 23 hours", "3 hours 10 minutes", "1 minute": the two largest units, in the reader's language.
// Rounds up to the minute, and is null once the time is over.
export function timeLeft(endsAt: Date, now: Date, locale: Locale = "en") {
  const mins = Math.ceil((endsAt.getTime() - now.getTime()) / 60_000);
  if (mins <= 0) return null;
  const [d, h, m] = [Math.floor(mins / 1440), Math.floor((mins % 1440) / 60), mins % 60];
  const parts: [number, string][] = d ? [[d, "day"], [h, "hour"]] : [[h, "hour"], [m, "minute"]];
  const tag = locale === "ar" ? "ar-AE" : locale === "hi" ? "hi-IN" : "en-US";
  return parts
    .filter(([n]) => n > 0)
    .map(([n, unit]) => new Intl.NumberFormat(tag, { style: "unit", unit, unitDisplay: "long" }).format(n))
    .join(" ");
}
