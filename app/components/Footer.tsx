"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaXTwitter } from "react-icons/fa6";
import { useIsMobile } from "./useIsMobile";
import { useLang } from "./LanguageContext";
import { SOCIAL_X } from "../i18n";

export default function Footer() {
  const pathname = usePathname();
  const mob = useIsMobile();
  const { t } = useLang();

  const PAGES = [
    { label: t.footer.home, href: "/" },
    { label: t.footer.career, href: "/career" },
    { label: t.footer.waitlist, href: "https://waitlist.evra.world" },
    { label: t.footer.privacy, href: "/privacy" },
    { label: t.footer.cookies, href: "/cookies" },
  ];

  return (
    <footer style={{ background: "#dec0fc", overflow: "hidden" }}>
      {/* marquee */}
      <div style={{ padding: mob ? "50px 0 12px" : "80px 0 20px", overflow: "hidden" }}>
        <div
          className="marquee-track"
          style={{
            display: "flex",
            whiteSpace: "nowrap",
            fontFamily: "var(--font-serif), serif",
            fontSize: mob ? 48 : 75,
            lineHeight: mob ? "52px" : "80px",
            letterSpacing: "-0.03em",
            color: "#a259f7",
          }}
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} style={{ paddingRight: 14 }}>
              / EVRA
            </span>
          ))}
        </div>
      </div>

      <a
        href="https://stellar.org"
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: mob ? "18px 30px 0" : "22px 50px 0",
          fontSize: mob ? 12 : 13,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: "#000",
        }}
      >
        {t.landing.powered}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/stellar-wordmark.png" alt="Stellar" width={81} height={20} />
      </a>

      {/* columns */}
      <div
        style={{
          padding: mob ? "28px 30px 40px" : "40px 50px 54px",
          fontSize: mob ? 15 : 18,
          color: "#3d3d3d",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <p>{t.footer.pages}</p>
          <p>{t.footer.socials}</p>
        </div>
        <div
          style={{
            borderTop: "2px dotted #3d3d3d",
            margin: "22px 0 28px",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div>
            {PAGES.map((p) => {
              const active = p.href === pathname;
              return (
                <div
                  key={p.label}
                  style={{ display: "flex", gap: 16, marginBottom: 14, alignItems: "center" }}
                >
                  <span>1X</span>
                  <Link
                    href={p.href}
                    style={{
                      color: active ? "#ead1fd" : "#000",
                      background: active ? "#000" : "transparent",
                      padding: active ? "3px 8px" : "3px 0",
                    }}
                  >
                    {p.label}
                  </Link>
                </div>
              );
            })}
          </div>
          <div style={{ textAlign: "right" }}>
            <a
              href={SOCIAL_X}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                color: "#000",
                padding: "3px 0",
              }}
            >
              <FaXTwitter size={mob ? 16 : 19} />
              {t.footer.x}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
