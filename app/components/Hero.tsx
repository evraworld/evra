"use client";

import { useEffect, useRef, useState } from "react";
import { HERO_SCROLLS, HERO_IMGS, WAVE_FRAMES, WAVE_LEN } from "../heroData";
import { HERO_SCROLLS_M, HERO_IMGS_M, WAVE_FRAMES_M } from "../heroDataMobile";
import { WAVE_PATH } from "../wavePath";
import { useLang } from "./LanguageContext";
import s from "./landing.module.css";

// The fly-through plays at twice the scroll speed of the original site, so the page content is reached sooner.
const SPEED = 2;
// Real waitlist cards (polaroid crops) take every third near-square frame in the tunnel.
const WAITLIST = [5, 6, 7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];
const FACES = [13, 12, 20, 15, 24, 10];
const srcFor = (im: { s: string; f: number[][] }, i: number) => {
  const r = im.f[0][3] / im.f[0][4];
  return i % 3 === 0 && r > 0.8 && r < 1.2
    ? `/waitlist/p${WAITLIST[(i / 3) % WAITLIST.length]}.webp`
    : `/assets/${im.s}`;
};

const lerpFrame = (frames: number[][], k: number, t: number) => {
  const a = frames[k];
  const b = frames[k + 1];
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    a[3] + (b[3] - a[3]) * t,
    a[4] + (b[4] - a[4]) * t,
  ];
};

export default function Hero() {
  const [mob, setMob] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const waveRef = useRef<HTMLDivElement>(null);
  const wavePathRef = useRef<SVGPathElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const { t } = useLang();
  const L = t.landing;

  const SCROLLS = mob ? HERO_SCROLLS_M : HERO_SCROLLS;
  const IMGS = mob ? HERO_IMGS_M : HERO_IMGS;
  const WAVES = (mob ? WAVE_FRAMES_M : WAVE_FRAMES) as number[][];
  const LAST_SCROLL = SCROLLS[SCROLLS.length - 1];

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 810px)");
    const apply = () => setMob(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    let raf = 0;

    const applyFrame = (y: number) => {
      // headline fades and lifts away as the fly-through starts
      if (copyRef.current) {
        const o = Math.min(Math.max(1 - y / 520, 0), 1);
        copyRef.current.style.opacity = String(o);
        copyRef.current.style.transform = `translate3d(0, ${-y * 0.12}px, 0)`;
        copyRef.current.style.visibility = o === 0 ? "hidden" : "visible";
      }
      let k = 0;
      while (k < SCROLLS.length - 2 && SCROLLS[k + 1] < y) k++;
      const s0 = SCROLLS[k];
      const s1 = SCROLLS[k + 1];
      const t = Math.min(Math.max((y - s0) / (s1 - s0), 0), 1);

      for (let i = 0; i < IMGS.length; i++) {
        const [tx, ty, tz, w, h] = lerpFrame(IMGS[i].f, k, t);
        const el = wrapRefs.current[i];
        if (el) {
          el.style.width = w + "px";
          el.style.height = h + "px";
          el.style.transform = `translate3d(${tx}px, ${ty}px, ${tz}px)`;
        }
      }

      const [wx, wy, ww, wh, wd] = lerpFrame(WAVES, k, t);
      if (waveRef.current) {
        waveRef.current.style.width = ww + "px";
        waveRef.current.style.height = wh + "px";
        waveRef.current.style.transform = `translate3d(${wx}px, ${wy}px, 0)`;
      }
      if (wavePathRef.current) {
        wavePathRef.current.style.strokeDashoffset = String(wd);
        const p = 1 - wd / WAVE_LEN;
        wavePathRef.current.style.fillOpacity = String(
          Math.min(Math.max((p - 0.8) / 0.2, 0), 1)
        );
      }
    };

    // damped follow of scroll position (matches the site's spring-smoothed scroll)
    let smooth = Math.min(Math.max(window.scrollY * SPEED, 0), LAST_SCROLL);
    let last = performance.now();
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const target = Math.min(Math.max(window.scrollY * SPEED, 0), LAST_SCROLL);
      const diff = target - smooth;
      if (Math.abs(diff) > 0.02) {
        smooth += diff * (1 - Math.exp(-dt / 0.14));
        applyFrame(smooth);
        raf = requestAnimationFrame(tick);
      } else if (smooth !== target) {
        smooth = target;
        applyFrame(target);
      }
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    applyFrame(smooth);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mob]);

  return (
    <section
      style={{
        height: `calc(100vh + ${(mob ? 6300 : 6670) / SPEED}px)`,
        position: "relative",
        background: "#ead1fd",
      }}
    >
      <div
        style={{
          position: "sticky",
          top: 0,
          height: "100vh",
          overflow: "hidden",
          perspective: "670px",
          perspectiveOrigin: "50% 50%",
        }}
      >
        <div
          ref={stageRef}
          style={{
            position: "absolute",
            inset: 0,
            transformStyle: "preserve-3d",
          }}
        >
          {IMGS.map((im, i) => (
            <div
              key={`${mob ? "m" : "d"}${i}`}
              ref={(el) => {
                wrapRefs.current[i] = el;
              }}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: im.f[0][3],
                height: im.f[0][4],
                transform: `translate3d(${im.f[0][0]}px, ${im.f[0][1]}px, ${im.f[0][2]}px)`,
                transformStyle: "preserve-3d",
                overflow: "hidden",
                willChange: "transform",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={srcFor(im, i)}
                alt=""
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </div>
          ))}
          {/* EVRA logo draw — 2D overlay in scene space */}
          <div
            ref={waveRef}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: WAVES[0][2],
              height: WAVES[0][3],
              transform: `translate3d(${WAVES[0][0]}px, ${WAVES[0][1]}px, 0)`,
              pointerEvents: "none",
            }}
          >
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 879 224"
              preserveAspectRatio="xMidYMid meet"
              fill="none"
            >
              <path
                ref={wavePathRef}
                d={WAVE_PATH}
                stroke="rgb(255,255,255)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="rgb(255,255,255)"
                fillOpacity={0}
                strokeDasharray={WAVE_LEN}
                strokeDashoffset={WAVE_LEN}
              />
            </svg>
          </div>
        </div>

        <div ref={copyRef} className={s.heroCopy}>
          <p className={`${s.kicker} ${s.rise}`}>{L.kicker}</p>
          <h1 className={`${s.h1} ${s.rise} ${s.d1}`}>
            {L.h1a}{" "}
            <em>
              {L.h1b.split(" ").slice(0, -1).join(" ")}{" "}
              {/* the ghost sticks to the last word so it never wraps onto its own line */}
              <span style={{ whiteSpace: "nowrap" }}>
                {L.h1b.split(" ").pop()}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/company/ghost.svg"
                  alt=""
                  className="ghost-float"
                  style={{ display: "inline-block", height: "1.05em", width: "auto", verticalAlign: "-0.2em", marginInlineStart: "0.05em" }}
                />
              </span>
            </em>
          </h1>
          <p className={`${s.lead} ${s.heroLead} ${s.rise} ${s.d2}`}>{L.sub}</p>
          <div className={`${s.ctaRow} ${s.rise} ${s.d3}`}>
            <a href="#waitlist" className={s.btn}>{L.join} →</a>
            <a href="#deal" className={s.btnGhost}>{L.seeDeal}</a>
          </div>
          <div className={`${s.heroFoot} ${s.rise} ${s.d4}`}>
            <div className={s.proof}>
              <div className={s.faces} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {FACES.map((n) => <img key={n} src={`/waitlist/f${n}.webp`} alt="" width={34} height={34} />)}
              </div>
              <p><b>{L.proof}</b>{L.proofSub}</p>
            </div>
            <a href="#stellar" className={s.stellarChip}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/stellar-symbol.png" alt="" width={22} height={22} />
              {L.powered}
            </a>
          </div>
          <div className={s.scrollHint} aria-hidden>{L.scroll} ↓</div>
        </div>
      </div>
    </section>
  );
}
