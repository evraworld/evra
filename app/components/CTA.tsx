"use client";

import { useEffect, useRef } from "react";
import { useIsMobile } from "./useIsMobile";
import { useLang } from "./LanguageContext";

const LATIN_CHARS = "abcdefghijklmnopqrstuvwxyz";
const ARABIC_CHARS = "ابجدهوزحطيكلمنسعفصقرشتثخذضظغ";
const TICKS = 21;

export default function CTA() {
  const mob = useIsMobile();
  const { t, ar } = useLang();
  const BODY_LINES = t.cta.lines;
  const rootRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const sigRef = useRef<HTMLDivElement>(null);
  const scrambled = useRef(false);

  useEffect(() => {
    const root = rootRef.current!;
    const wordEls = [
      ...root.querySelectorAll<HTMLElement>("[data-sw]"),
    ];
    const SCRAMBLE_CHARS = ar ? ARABIC_CHARS : LATIN_CHARS;

    const runScramble = () => {
      wordEls.forEach((el, wi) => {
        const target = el.dataset.sw || "";
        const start = wi * 55;
        const dur = 480;
        const t0 = performance.now() + start;
        const tick = () => {
          const p = (performance.now() - t0) / dur;
          if (p <= 0) {
            requestAnimationFrame(tick);
            return;
          }
          if (p >= 1) {
            el.textContent = target;
            return;
          }
          const solved = Math.floor(p * target.length);
          let out = target.slice(0, solved);
          for (let i = solved; i < target.length; i++) {
            out +=
              target[i] === " "
                ? " "
                : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
          }
          el.textContent = out;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    };

    let raf = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = root.getBoundingClientRect();
      const vh = window.innerHeight;
      // signature wipe reveal + scramble trigger when ~35% visible
      if (!scrambled.current && r.top < vh * 0.55) {
        scrambled.current = true;
        runScramble();
      }
      if (sigRef.current) {
        const p = Math.min(Math.max((vh * 0.9 - r.top) / (vh * 0.6), 0), 1);
        sigRef.current.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        raf = requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ar]);

  return (
    <section
      ref={rootRef}
      data-cta
      style={{
        position: "relative",
        height: mob ? "auto" : 552,
        marginTop: mob ? 60 : 82,
        padding: mob ? "56px 30px 50px" : 0,
        background: "#0a0a0a",
        overflow: "hidden",
      }}
    >
      <p
        style={{
          position: mob ? "static" : "absolute",
          left: mob ? undefined : 47,
          top: mob ? undefined : 60,
          margin: mob ? "0 0 22px" : 0,
          fontSize: 15,
          color: "#ead1fd",
        }}
      >
        {t.cta.where}
      </p>

      {/* tick wave divider */}
      <div
        style={{
          position: mob ? "static" : "absolute",
          left: mob ? undefined : 838,
          top: mob ? undefined : 66,
          display: "flex",
          alignItems: "center",
          gap: mob ? 11 : 25.5,
        }}
      >
        <div style={{ width: 6, height: 6, background: "#ead1fd" }} />
        {Array.from({ length: TICKS }).map((_, i) => (
          <div
            key={i}
            className="cta-tick"
            style={{
              width: 2,
              height: 16,
              background: "#ead1fd",
              animation: `tickwave 1.9s ease-in-out ${i * 0.09}s infinite`,
            }}
          />
        ))}
      </div>

      <h4
        style={{
          position: mob ? "static" : "absolute",
          left: mob ? undefined : 47,
          top: mob ? undefined : 285,
          margin: mob ? "52px 0 26px" : 0,
          fontFamily: "var(--font-serif), serif",
          fontStyle: "italic",
          fontSize: mob ? 28 : 36,
          fontWeight: 400,
          letterSpacing: "-0.02em",
          color: "#ead1fd",
        }}
      >
        {t.cta.come}
      </h4>

      <div
        ref={textRef}
        style={{
          position: mob ? "static" : "absolute",
          left: mob ? undefined : 47,
          top: mob ? undefined : 370,
          fontFamily: "var(--font-serif), serif",
          fontSize: mob ? 34 : ar ? 38 : 46,
          lineHeight: mob ? "37px" : ar ? "46px" : "48.5px",
          letterSpacing: ar ? 0 : "-0.03em",
          color: "#ead1fd",
          maxWidth: mob ? 330 : 720,
        }}
      >
        {BODY_LINES.map((line, li) => (
          <div key={li} style={{ whiteSpace: mob || ar ? "normal" : "nowrap" }}>
            {line.split(" ").map((w, wi) => (
              <span key={wi}>
                <span data-sw={w}>{w}</span>{" "}
              </span>
            ))}
          </div>
        ))}
      </div>

      <a
        href="#waitlist"
        style={{
          position: mob ? "static" : "absolute",
          display: mob ? "inline-block" : undefined,
          marginTop: mob ? 36 : 0,
          right: mob ? undefined : 113,
          top: mob ? undefined : 455,
          background: "#ead1fd",
          color: "#0a0a0a",
          fontSize: 15,
          padding: "14px 24px",
          borderRadius: 6,
        }}
      >
        {t.cta.join}
      </a>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/company/ghost.svg"
        alt=""
        className="ghost-float"
        style={{
          position: "absolute",
          right: mob ? 18 : 110,
          // phones: beside the join button, clear of the tick row at the top
          top: mob ? undefined : 120,
          bottom: mob ? 138 : undefined,
          width: mob ? 96 : 220,
          height: "auto",
        }}
      />

      {/* tagline card */}
      <div
        ref={sigRef}
        style={{
          position: mob ? "static" : "absolute",
          marginTop: mob ? 44 : 0,
          right: mob ? undefined : 47,
          bottom: mob ? undefined : 40,
          width: mob ? "100%" : 460,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/company/tagline-trim.png"
          alt="milk your content"
          style={{ width: "100%", height: "auto", display: "block" }}
        />
      </div>
    </section>
  );
}
