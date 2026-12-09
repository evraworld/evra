"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useIsMobile } from "../components/useIsMobile";
import { useLang } from "../components/LanguageContext";

export default function Career() {
  const rootRef = useRef<HTMLElement>(null);
  const mob = useIsMobile();
  const { t, ar } = useLang();

  useEffect(() => {
    const rows = [
      ...rootRef.current!.querySelectorAll<HTMLElement>("[data-row]"),
    ];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).style.opacity = "1";
            (e.target as HTMLElement).style.transform = "translateY(0)";
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    rows.forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, []);

  return (
    <main>
      <Header />
      <section
        ref={rootRef}
        style={{
          padding: mob ? "130px 30px 90px" : "240px 47px 160px",
          background: "#ead1fd",
        }}
      >
        <h5
          style={{
            fontFamily: "var(--font-serif), serif",
            fontSize: mob ? 22 : 28,
            fontWeight: 400,
            lineHeight: mob ? "27px" : "34px",
            letterSpacing: "-0.02em",
          }}
        >
          {t.career.kicker}
        </h5>
        <h1
          style={{
            fontFamily: "var(--font-serif), serif",
            fontSize: mob ? 48 : 75,
            fontWeight: 400,
            lineHeight: mob ? "52px" : "79px",
            letterSpacing: "-0.03em",
          }}
        >
          {t.career.title}
          <span
            style={{
              display: "inline-block",
              width: 7,
              height: 7,
              background: "#a259f7",
              marginInlineStart: 8,
              verticalAlign: "baseline",
            }}
          />
        </h1>
        <p
          style={{
            marginTop: mob ? 26 : 44,
            fontFamily: "var(--font-serif), serif",
            fontStyle: "italic",
            fontSize: mob ? 26 : 36,
            letterSpacing: "-0.02em",
            color: "#000",
            maxWidth: 640,
          }}
        >
          {t.career.tagline}
        </p>

        <div style={{ maxWidth: 1100, marginTop: mob ? 56 : 110 }}>
          {t.career.roles.map((r) => (
            <div
              key={r.title}
              data-row
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                borderTop: "2px dotted #3d3d3d",
                padding: mob ? "22px 0" : "34px 0",
                opacity: 0,
                transform: "translateY(40px)",
                transition: "opacity 0.7s ease, transform 0.7s ease",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-serif), serif",
                  fontSize: mob ? 26 : 44,
                  lineHeight: mob ? "30px" : undefined,
                  letterSpacing: "-0.03em",
                  color: "#000",
                }}
              >
                {r.title}
              </span>
              <span
                style={{
                  fontSize: mob ? 12 : 15,
                  color: "#3d3d3d",
                  flexShrink: 0,
                  marginInlineStart: 16,
                }}
              >
                {r.meta}
              </span>
            </div>
          ))}
          <Link
            href="/#waitlist"
            data-row
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              borderTop: "2px dotted #3d3d3d",
              borderBottom: "2px dotted #3d3d3d",
              padding: mob ? "22px 0" : "34px 0",
              opacity: 0,
              transform: "translateY(40px)",
              transition: "opacity 0.7s ease, transform 0.7s ease",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-serif), serif",
                fontStyle: "italic",
                fontSize: mob ? 26 : 44,
                lineHeight: mob ? "30px" : undefined,
                letterSpacing: "-0.03em",
                color: "#a259f7",
              }}
            >
              {t.career.nothingFits}
            </span>
            <span
              style={{
                fontSize: mob ? 12 : 15,
                color: "#3d3d3d",
                flexShrink: 0,
                marginInlineStart: 16,
              }}
            >
              {ar ? "←" : "→"}
            </span>
          </Link>
        </div>
      </section>
      <Footer />
    </main>
  );
}
