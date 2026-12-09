"use client";

import Link from "next/link";
import Waitlist from "../components/Waitlist";
import { useLang } from "../components/LanguageContext";
import s from "../components/landing.module.css";

export const KIT_PDF = "/evra-brand-deal-checklist.pdf";

export default function Checklist() {
  const { t } = useLang();
  const C = t.checklist;
  return (
    <div className={s.page}>
      <article className={s.section} style={{ paddingTop: 150 }}>
        <div className={s.wrap} style={{ maxWidth: 860 }}>
          <p className={s.kicker}>{C.kicker}</p>
          <h1 className={s.h1} style={{ fontSize: "clamp(48px, 7vw, 96px)" }}>{C.title}</h1>
          <p className={s.lead} style={{ maxWidth: 640 }}>{C.intro}</p>
          <p className={s.lead} style={{ fontSize: 12, marginTop: 10 }}>{C.updated}</p>

          <ol className={s.faq} style={{ listStyle: "none", marginTop: 56 }}>
            {C.items.map((it, i) => (
              <li key={it.t} style={{ display: "grid", gridTemplateColumns: "56px 1fr", gap: 8, borderTop: "1px solid var(--line)", padding: "24px 0" }}>
                <span className={s.stepN}>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h2 style={{ fontFamily: "var(--font-serif), serif", fontWeight: 400, fontSize: 28, letterSpacing: "-0.01em" }}>{it.t}</h2>
                  <p style={{ fontSize: 15, lineHeight: 1.65, color: "var(--muted)", marginTop: 6 }}>{it.d}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className={`${s.side} ${s.sideDark}`} style={{ minHeight: 0, marginTop: 40, gap: 22 }}>
            <p style={{ fontFamily: "var(--font-serif), serif", fontSize: 30, lineHeight: 1.15, maxWidth: 620 }}>{C.evra}</p>
            <Link href="/" style={{ fontSize: 14, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--lav)" }}>← {C.back}</Link>
          </div>

          <div style={{ marginTop: 90 }}>
            <p className={s.kicker}>PDF</p>
            <h2 className={s.h2}>{C.kitTitle}</h2>
            <p className={s.lead} style={{ marginTop: 18 }}>{C.kitDesc}</p>
          </div>
        </div>
      </article>
      <Waitlist compact kit={{ href: KIT_PDF, label: C.kitDownload }} />
    </div>
  );
}
