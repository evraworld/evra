"use client";

import { useEffect, useRef } from "react";
import { useIsMobile } from "./useIsMobile";
import { useLang } from "./LanguageContext";

const BLACK = "#000";

export default function Philosophy() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mob = useIsMobile();
  const { t, ar } = useLang();
  const LINES = t.philosophy.lines;

  useEffect(() => {
    const root = rootRef.current!;
    const lineEls = [...root.querySelectorAll<HTMLElement>("[data-line]")];
    const barEls = lineEls.map((el) =>
      el.querySelector<HTMLElement>("[data-bar]")
    );

    // blue bars cover each line; when the line enters view the bar collapses
    // toward the center, revealing the text (one-shot, like the original)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          const bar = e.target as HTMLElement;
          const t0 = performance.now();
          const dur = 550;
          const step = (now: number) => {
            const p = Math.min((now - t0) / dur, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            bar.style.transform = `scaleX(${1 - eased})`;
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { threshold: 1.0 }
    );
    barEls.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={rootRef}
      style={{
        padding: mob ? "100px 30px 20px" : "200px 0 68px",
        background: "#ead1fd",
      }}
    >
      <div style={{ maxWidth: mob ? 330 : 1100, margin: "0 auto" }}>
        {LINES.map((line, i) => (
          <div
            key={i}
            data-line
            style={{
              position: "relative",
              height: mob || ar ? "auto" : 79,
              marginBottom: i < LINES.length - 1 ? (mob ? 20 : 20) : 0,
              textAlign: mob ? "start" : "center",
            }}
          >
            <div
              style={{
                position: "relative",
                zIndex: 1,
                fontFamily: "var(--font-serif), serif",
                fontSize: mob ? 36 : ar ? 60 : 75,
                lineHeight: mob ? "38px" : ar ? "70px" : "79px",
                letterSpacing: ar ? 0 : "-0.03em",
                color: BLACK,
                whiteSpace: mob || ar ? "normal" : "nowrap",
              }}
            >
              {line.split(" ").map((w, j) => (
                <span key={j} data-w>
                  {w}
                  {j < line.split(" ").length - 1 ? " " : ""}
                </span>
              ))}
            </div>
            <div
              data-bar
              style={{
                position: "absolute",
                top: -18,
                left: -8,
                right: -8,
                height: mob ? undefined : 95,
                bottom: mob ? -18 : undefined,
                background: "#a259f7",
                transform: "scaleX(1)",
                transformOrigin: "center",
                zIndex: 2,
              }}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
