"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "./LanguageContext";
import s from "./landing.module.css";

const ROW_MS = 1100;
const HOLD_MS = 3200;

// Plays one example deal, row by row, for each of the three ways a deal can end.
export default function DealSim() {
  const { t } = useLang();
  const S = t.landing.sim;
  const box = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);
  const [step, setStep] = useState(0);
  const [live, setLive] = useState(false);
  const rows = S.rows[tab];

  // only run while on screen
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.35 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!live) return;
    // reduced motion: show the finished deal at once and never switch tabs on its own
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const done = step >= rows.length;
    if (still && done) return;
    const id = setTimeout(() => {
      if (still) setStep(rows.length);
      else if (done) {
        setTab((x) => (x + 1) % S.tabs.length);
        setStep(0);
      } else setStep(step + 1);
    }, still ? 0 : done ? HOLD_MS : ROW_MS);
    return () => clearTimeout(id);
  }, [live, step, rows.length, S.tabs.length]);

  return (
    <div ref={box} className={s.sim}>
      <div className={s.simHead}>
        <span>{S.label}</span>
        <span className={s.simDot} aria-hidden />
      </div>
      <div className={s.simDeal}>
        <p>{S.deal}</p>
        <b>{S.amount}</b>
      </div>
      <div className={s.simTabs} role="tablist">
        {S.tabs.map((label, i) => (
          <button
            key={label}
            role="tab"
            aria-selected={i === tab}
            className={i === tab ? s.simTabOn : ""}
            onClick={() => {
              setTab(i);
              setStep(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <ol className={s.simRows}>
        {rows.map((row, i) => (
          <li key={`${tab}-${i}`} className={i < step ? s.simDone : i === step ? s.simNow : ""}>
            <span className={s.simMark} aria-hidden>{i < step ? "✓" : ""}</span>
            {row}
          </li>
        ))}
      </ol>
      <p className={s.simNote}>{S.note}</p>
    </div>
  );
}
