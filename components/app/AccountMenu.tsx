"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PiCaretDown, PiGear, PiGlobe, PiSignOut, PiTextAa, PiWallet } from "react-icons/pi";
import { Avatar } from "@/components/ui";
import type { Locale } from "@/lib/db/schema";
import { LOCALE_NAMES } from "@/lib/i18n/strings";
import type { MenuUser } from "@/lib/menuUser";

type Labels = { language: string; text: string; textMd: string; textLg: string; textXl: string; signOut: string; open: string; options: string; settings: string; account: string };

// Everything that used to sit in the header: account, language, text size and sign out, behind one button.
export function AccountMenu({ locale, text, labels, user }: { locale: Locale; text: string; labels: Labels; user?: MenuUser | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  // Language and text size live in cookies so pages render right on the server.
  async function set(p: { locale?: string; text?: string }) {
    await fetch("/api/prefs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(p) });
    if (p.locale) {
      document.documentElement.lang = p.locale;
      document.documentElement.dir = p.locale === "ar" ? "rtl" : "ltr";
      document.documentElement.dataset.lang = p.locale;
    }
    router.refresh();
  }
  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    // A full reload drops every signed-in page the router has cached.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/";
  }

  return (
    <div className="ev-menu" ref={box}>
      <button ref={button} type="button" className={`ev-menu-btn${user ? "" : " ev-menu-btn--text"}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ev-sr">{user ? labels.open : labels.options}: </span>
        {user ? (
          <>
            <Avatar name={user.name} src={user.avatar} size="sm" />
            <span className="ev-clip ev-menu-name">{user.name}</span>
          </>
        ) : (
          <>
            <PiGlobe aria-hidden />
            {LOCALE_NAMES[locale]}
          </>
        )}
        <PiCaretDown aria-hidden style={{ width: 14, height: 14, marginInlineStart: "auto" }} />
      </button>
      {open && (
        <div className="ev-menu-panel">
          {user && (
            <div className="ev-menu-who">
              <Avatar name={user.name} src={user.avatar} />
              <span style={{ minWidth: 0 }}>
                <strong className="ev-clip">{user.name}</strong>
                <span className="ev-clip ev-muted ev-small">{user.email}</span>
              </span>
            </div>
          )}
          {user?.ready && (
            <>
              <Link className="ev-menu-item" href="/me" onClick={() => setOpen(false)}>
                <span>
                  <PiGear aria-hidden /> {labels.settings}
                </span>
              </Link>
              <Link className="ev-menu-item" href="/me/account" onClick={() => setOpen(false)}>
                <span>
                  <PiWallet aria-hidden /> {labels.account}
                </span>
              </Link>
            </>
          )}
          <label className="ev-menu-item">
            <span>
              <PiGlobe aria-hidden /> {labels.language}
            </span>
            <select className="ev-select" value={locale} onChange={(e) => set({ locale: e.target.value })}>
              {Object.entries(LOCALE_NAMES).map(([k, name]) => (
                <option key={k} value={k}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="ev-menu-item" role="group" aria-label={labels.text}>
            <span>
              <PiTextAa aria-hidden /> {labels.text}
            </span>
            <span className="ev-seg">
              {([["md", labels.textMd, "0.85em"], ["lg", labels.textLg, "1em"], ["xl", labels.textXl, "1.2em"]] as const).map(([k, name, size]) => (
                <button key={k} type="button" aria-pressed={text === k} style={{ fontSize: size }} onClick={() => set({ text: k })}>
                  <span aria-hidden>A</span>
                  <span className="ev-sr">{name}</span>
                </button>
              ))}
            </span>
          </div>
          {user && (
            <button type="button" className="ev-menu-item" onClick={signOut}>
              <span>
                <PiSignOut aria-hidden /> {labels.signOut}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
