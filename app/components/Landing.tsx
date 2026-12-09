"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useLang } from "./LanguageContext";
import DealSim from "./DealSim";
import s from "./landing.module.css";

const REPO = "https://github.com/evraworld/evra";
// Real waitlist cards, by card number, split over two rows that drift in opposite directions.
const WALL = [
  [13, 5, 20, 12, 4, 24, 16, 10, 22, 15, 18],
  [6, 14, 23, 8, 17, 21, 11, 25, 7, 19],
];

function Title({ id, a, b }: { id?: string; a: string; b: string }) {
  return (
    <h2 id={id} className={s.h2}>
      {a} <em>{b}</em>
    </h2>
  );
}

export default function Landing() {
  const { t } = useLang();
  const L = t.landing;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    el.classList.add(s.armed);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add(s.shown);
          io.unobserve(e.target);
          // count the number up once, from zero to the figure in the copy
          const num = e.target.querySelector<HTMLElement>("[data-count]");
          if (!num || matchMedia("(prefers-reduced-motion: reduce)").matches) continue;
          const m = num.dataset.count!.match(/^(\D*)([\d.]+)(.*)$/);
          if (!m) continue;
          const [, pre, n, post] = m;
          const dec = (n.split(".")[1] || "").length;
          const t0 = performance.now();
          const step = (now: number) => {
            const p = Math.min((now - t0) / 1400, 1);
            num.textContent = pre + (Number(n) * (1 - Math.pow(1 - p, 3))).toFixed(dec) + post;
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { rootMargin: "0px 0px -10% 0px" }
    );
    el.querySelectorAll(`.${s.reveal}`).forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={s.page}>
      {/* ---------- the problem ---------- */}
      <section className={s.section} style={{ paddingTop: 60 }} aria-labelledby="prob-title">
        <div className={s.wrap}>
          <p className={s.kicker}>{L.probKicker}</p>
          <Title id="prob-title" a={L.probA} b={L.probB} />
          <dl className={s.stats}>
            {L.stats.map(([n, label], i) => (
              <div key={label} className={`${s.stat} ${s.reveal}`} style={{ transitionDelay: `${i * 0.1}s` }}>
                <dt className={s.srOnly}>{label}</dt>
                <dd><b data-count={n}>{n}</b><span>{label}</span></dd>
              </div>
            ))}
          </dl>
          <div className={s.gaps}>
            {L.gaps.map((g, i) => (
              <article key={g.t} className={`${s.gap} ${s.reveal}`} style={{ transitionDelay: `${i * 0.1}s` }}>
                <span className={s.stepN}>0{i + 1}</span>
                <h3>{g.t}</h3>
                <p>{g.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- how a deal runs ---------- */}
      <section id="deal" data-dark className={`${s.section} ${s.dark}`} aria-labelledby="deal-title">
        <div className={s.wrap}>
          <p className={s.kicker}>{L.dealKicker}</p>
          <Title id="deal-title" a={L.dealA} b={L.dealB} />
          <div className={s.dealGrid}>
            <ol className={s.dealSteps}>
              {L.steps.map((st, i) => (
                <li key={st.n} className={s.reveal} style={{ transitionDelay: `${i * 0.08}s` }}>
                  <span className={s.stepN}>{st.n}</span>
                  <div>
                    <h3>{st.t}</h3>
                    <p>{st.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className={s.reveal}>
              <DealSim />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- what we're building ---------- */}
      <section className={s.section} aria-labelledby="build-title">
        <div className={s.wrap}>
          <p className={s.kicker}>{L.buildKicker}</p>
          <Title id="build-title" a={L.buildA} b={L.buildB} />
          <div className={s.blocks}>
            {L.blocks.map((b, i) => (
              <article key={b.tag} className={`${s.block} ${s.reveal}`} style={{ transitionDelay: `${i * 0.1}s` }}>
                <span className={`${s.pill} ${s.pillLive}`}>{b.tag}</span>
                <h3>{b.t}</h3>
                <p>{b.d}</p>
                <small>{b.foot}</small>
              </article>
            ))}
          </div>

          <div className={`${s.record} ${s.reveal}`}>
            <p className={s.recLabel}>{L.recLabel}</p>
            {([[L.recCreator, L.recC], [L.recBrand, L.recB]] as const).map(([who, rows]) => (
              <div key={who} className={s.recCol}>
                <h3>{who}</h3>
                <dl>
                  {rows.map(([n, label]) => (
                    <div key={label}><dd>{n}</dd><dt>{label}</dt></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- trust model ---------- */}
      <section data-dark className={`${s.section} ${s.dark}`} aria-labelledby="trust-title">
        <div className={`${s.wrap} ${s.faqGrid}`}>
          <div>
            <p className={s.kicker}>{L.trustKicker}</p>
            <Title id="trust-title" a={L.trustA} b={L.trustB} />
          </div>
          <ul className={s.trust}>
            {L.trust.map((line, i) => (
              <li key={line} className={s.reveal} style={{ transitionDelay: `${i * 0.07}s` }}>
                <span className={s.tick} aria-hidden>✓</span>
                {line}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- powered by Stellar ---------- */}
      <section id="stellar" className={s.section} aria-labelledby="stellar-title">
        <div className={s.wrap}>
          <div className={`${s.stellar} ${s.reveal}`}>
            <div>
              <p className={s.kicker}>{L.stellarKicker}</p>
              <Title id="stellar-title" a={L.stellarA} b={L.stellarB} />
              <p className={s.lead} style={{ marginTop: 18 }}>{L.stellarSub}</p>
              <ul className={s.stack}>
                {L.stack.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <div className={s.ctaRow}>
                <a href={REPO} target="_blank" rel="noopener noreferrer" className={s.btn}>{L.repo} →</a>
              </div>
            </div>
            <div className={s.stellarSide}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/stellar-wordmark.png" alt="Stellar" width={640} height={158} className={s.stellarLogo} />
              <div className={s.proto}>
                <b>~{L.protoN}</b>
                <p>{L.protoD}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- waitlist wall ---------- */}
      <section data-dark className={`${s.section} ${s.dark} ${s.wall}`} aria-labelledby="wall-title">
        <div className={s.wrap}>
          <p className={s.kicker}>{L.wallKicker}</p>
          <Title id="wall-title" a={L.wallA} b={L.wallB} />
          <p className={s.lead} style={{ marginTop: 18 }}>{L.wallSub}</p>
        </div>
        {WALL.map((row, r) => (
          <div key={r} className={s.wallRow} aria-hidden>
            <div className={`${s.wallTrack} ${r ? s.wallBack : ""}`}>
              {[...row, ...row].map((n, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={`/waitlist/c${n}.webp`} alt="" width={460} height={632} loading="lazy" decoding="async" />
              ))}
            </div>
          </div>
        ))}
        <div className={s.wrap}>
          <div className={s.ctaRow}>
            <a href="#waitlist" className={`${s.btn} ${s.btnLav}`}>{L.join} →</a>
          </div>
        </div>
      </section>

      {/* ---------- two sides ---------- */}
      <section className={s.section} aria-labelledby="sides-title">
        <div className={s.wrap}>
          <p id="sides-title" className={s.kicker}>{L.sidesKicker}</p>
          <div className={s.sides}>
            <article className={`${s.side} ${s.sideLight} ${s.reveal}`}>
              <h3>{L.creatorsT}</h3>
              <p>{L.creatorsD}</p>
            </article>
            <article className={`${s.side} ${s.sideDark} ${s.reveal}`} style={{ transitionDelay: "0.1s" }}>
              <h3>{L.brandsT}</h3>
              <p>{L.brandsD}</p>
            </article>
          </div>
        </div>
      </section>

      {/* ---------- the next 30 days ---------- */}
      <section className={s.section} style={{ paddingTop: 0 }} aria-labelledby="plan-title">
        <div className={s.wrap}>
          <p className={s.kicker}>{L.planKicker}</p>
          <Title id="plan-title" a={L.planA} b={L.planB} />
          <ol className={s.weeks}>
            {L.weeks.map((w, i) => (
              <li key={w.n} className={s.reveal} style={{ transitionDelay: `${i * 0.1}s` }}>
                <span className={s.stepN}>{w.n}</span>
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- lead magnet ---------- */}
      <section className={s.section} style={{ paddingTop: 0 }} aria-labelledby="magnet-title">
        <div className={s.wrap}>
          <div className={`${s.magnet} ${s.reveal}`}>
            <div>
              <p className={s.kicker}>{L.magnetKicker}</p>
              <h2 id="magnet-title" className={s.h2}>{L.magnetTitle}</h2>
              <p className={s.lead} style={{ marginTop: 18 }}>{L.magnetDesc}</p>
              <div className={s.ctaRow}>
                <Link href="/deal-checklist" className={s.btn}>{L.magnetBtn} →</Link>
              </div>
            </div>
            <div className={s.paper} aria-hidden>
              <b>{t.checklist.title}</b>
              {t.checklist.items.slice(0, 6).map((it) => (
                <div key={it.t} className={s.paperRow}><span className={s.tick}>✓</span>{it.t}</div>
              ))}
              <div className={s.paperRow}><span className={s.tick}>✓</span>+4</div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className={s.section} style={{ paddingTop: 0 }} aria-labelledby="faq-title">
        <div className={`${s.wrap} ${s.faqGrid}`}>
          <div>
            <p className={s.kicker}>{L.faqKicker}</p>
            <h2 id="faq-title" className={s.h2}>{L.faqTitle}</h2>
          </div>
          <div className={s.faq}>
            {L.faq.map((f, i) => (
              <details key={f.q} open={i === 0}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
