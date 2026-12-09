"use client";

import Header from "./Header";
import Footer from "./Footer";
import { useIsMobile } from "./useIsMobile";

export default function LegalDoc({
  kicker,
  title,
  updated,
  sections,
}: {
  kicker: string;
  title: string;
  updated: string;
  sections: { h: string; body: string }[];
}) {
  const mob = useIsMobile();
  return (
    <main>
      <Header />
      <section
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
          {kicker}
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
          {title}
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
            marginTop: mob ? 20 : 28,
            fontSize: mob ? 12 : 14,
            letterSpacing: "0.08em",
            color: "#3d3d3d",
          }}
        >
          {updated}
        </p>

        <div style={{ maxWidth: 720, marginTop: mob ? 44 : 70 }}>
          {sections.map((s) => (
            <div
              key={s.h}
              style={{
                borderTop: "2px dotted #3d3d3d",
                padding: mob ? "26px 0" : "34px 0",
              }}
            >
              <h2
                style={{
                  fontFamily: "var(--font-serif), serif",
                  fontSize: mob ? 26 : 34,
                  fontWeight: 400,
                  letterSpacing: "-0.02em",
                  color: "#000",
                  marginBottom: 12,
                }}
              >
                {s.h}
              </h2>
              <p
                style={{
                  fontSize: mob ? 14 : 16,
                  lineHeight: 1.65,
                  color: "#3d3d3d",
                }}
              >
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>
      <Footer />
    </main>
  );
}
