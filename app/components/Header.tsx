"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaXTwitter, FaYoutube } from "react-icons/fa6";
import { useIsMobile } from "./useIsMobile";
import { useLang } from "./LanguageContext";
import { SOCIAL_X, SOCIAL_YT } from "../i18n";

function UaeFlag({ width = 20 }: { width?: number }) {
  return (
    <svg
      viewBox="0 0 20 10"
      width={width}
      height={width / 2}
      aria-hidden
      style={{ display: "block", flexShrink: 0 }}
    >
      <rect x="0" y="0" width="20" height="10" fill="#fff" />
      <rect x="5" y="0" width="15" height="3.34" fill="#00732f" />
      <rect x="5" y="6.66" width="15" height="3.34" fill="#000" />
      <rect x="0" y="0" width="5" height="10" fill="#ff0000" />
    </svg>
  );
}

export default function Header() {
  const pathname = usePathname();
  const mob = useIsMobile();
  const { ar, t, toggle } = useLang();
  const [onBlue, setOnBlue] = useState(false);
  const [open, setOpen] = useState(false);

  const LINKS = [
    { label: `[${t.nav.home}]`, href: "/" },
    { label: `[${t.nav.career}]`, href: "/career" },
    { label: `[${t.nav.waitlist}]`, href: "https://waitlist.evra.world" },
  ];

  const SOCIALS = [
    { label: "X", href: SOCIAL_X, Icon: FaXTwitter },
    { label: "YouTube", href: SOCIAL_YT, Icon: FaYoutube },
  ];

  useEffect(() => {
    let ctaTop = Infinity;
    let ctaBottom = Infinity;
    const measure = () => {
      const el = document.querySelector<HTMLElement>("[data-cta]");
      if (!el) return;
      ctaTop = el.getBoundingClientRect().top + window.scrollY;
      ctaBottom = ctaTop + el.offsetHeight + 900;
    };
    const onScroll = () => {
      // dark landing sections sit under the header too
      const onDark = [...document.querySelectorAll("[data-dark]")].some((el) => {
        const r = el.getBoundingClientRect();
        return r.top < 60 && r.bottom > 60;
      });
      setOnBlue(onDark || (window.scrollY + 60 > ctaTop && window.scrollY + 60 < ctaBottom));
    };
    measure();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const ink = onBlue && !open ? "#ead1fd" : "#000";

  const langBtn = (size: number) => (
    <button
      onClick={toggle}
      aria-label={ar ? "Switch to English" : "التبديل إلى العربية"}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "none",
        border: "none",
        padding: "7px 0",
        cursor: "pointer",
        color: ink,
        fontFamily: ar ? "var(--font-mono), monospace" : "var(--font-arabic), sans-serif",
        fontSize: size,
        lineHeight: "23px",
        letterSpacing: "-0.02em",
      }}
    >
      <UaeFlag />
      {ar ? "English" : "اللغة العربية"}
    </button>
  );

  return (
    <header
      style={{
        position: "fixed",
        inset: "0 0 auto 0",
        zIndex: 100,
        height: mob ? 66 : 68,
        // frosted bar so page text never runs under the links; clear over the dark CTA
        background: onBlue ? "transparent" : "rgba(234, 209, 253, 0.72)",
        // a blur here would trap the full-screen menu inside the bar, so drop it while the menu is open
        backdropFilter: onBlue || open ? "none" : "blur(12px)",
        WebkitBackdropFilter: onBlue || open ? "none" : "blur(12px)",
        transition: "background 0.3s ease",
      }}
    >
      <Link href="/" style={{ position: "absolute", left: 12, top: 19 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/company/logo-black.png"
          alt="EVRA"
          style={{
            height: 30,
            width: "auto",
            display: "block",
            opacity: onBlue ? 0 : 1,
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/company/logo-purple.png"
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            height: 30,
            width: "auto",
            opacity: onBlue ? 1 : 0,
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/company/ghost.svg"
          alt=""
          className="ghost-float"
          style={{ position: "absolute", left: "100%", top: -7, height: 42, width: "auto", marginLeft: 2 }}
        />
      </Link>
      {mob ? (
        <div
          style={{
            position: "absolute",
            right: 18,
            top: 12,
            zIndex: 100, // stays above the open menu so it can be closed
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          {langBtn(16)}
          <button
            aria-label="Menu"
            onClick={() => setOpen(!open)}
            style={{
              width: 42,
              height: 42,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            <span style={{ width: 24, height: 2, background: ink }} />
            <span style={{ width: 24, height: 2, background: ink }} />
          </button>
        </div>
      ) : (
        <nav
          style={{
            position: "absolute",
            right: 18,
            top: 20,
            display: "flex",
            alignItems: "flex-start",
            gap: 30,
            fontSize: 18,
            lineHeight: "23px",
            letterSpacing: "-0.02em",
          }}
        >
          {LINKS.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              style={
                l.href === pathname
                  ? {
                      color: "#ead1fd",
                      background: "#000",
                      padding: "7px 12px",
                    }
                  : {
                      color: ink,
                      padding: "7px 0",
                    }
              }
            >
              {l.label}
            </Link>
          ))}
          {SOCIALS.map(({ label, href, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              style={{ color: ink, display: "flex", padding: "9px 0" }}
            >
              <Icon size={21} />
            </a>
          ))}
          {langBtn(18)}
        </nav>
      )}

      {/* mobile menu overlay */}
      {mob && open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "#ead1fd",
            zIndex: 99,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            paddingLeft: 30,
            gap: 8,
          }}
        >
          {LINKS.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              onClick={() => setOpen(false)}
              style={{
                fontFamily: "var(--font-serif), serif",
                fontSize: 60,
                lineHeight: "72px",
                letterSpacing: "-0.03em",
                color: "#000",
              }}
            >
              {l.label.replace(/[[\]]/g, "")}
            </Link>
          ))}
          {/* the socials live here on phones: beside the logo they ran over it */}
          <div style={{ display: "flex", gap: 22, marginTop: 28 }}>
            {SOCIALS.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                style={{ color: "#000", display: "flex", padding: 6 }}
              >
                <Icon size={28} />
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
