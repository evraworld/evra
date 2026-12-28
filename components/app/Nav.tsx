"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PiHouse, PiMagnifyingGlass, PiHandshake, PiUserCircle, PiStorefront, PiUsersThree, PiShieldCheck } from "react-icons/pi";

const ICONS = { home: PiHouse, work: PiMagnifyingGlass, deals: PiHandshake, me: PiUserCircle, brand: PiStorefront, creators: PiUsersThree, ops: PiShieldCheck };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

function Items({ items, path }: { items: NavItem[]; path: string }) {
  return items.map(({ href, label, icon }) => {
    const Icon = ICONS[icon];
    const active = path === href || path.startsWith(href + "/");
    return (
      <Link key={href} href={href} className="ev-tab" aria-current={active ? "page" : undefined}>
        <Icon aria-hidden />
        <span>{label}</span>
      </Link>
    );
  });
}

export function Nav({ items, label, extra, menu }: { items: NavItem[]; label: string; extra?: NavItem[]; menu: ReactNode }) {
  const path = usePathname();
  return (
    <>
      <nav className="ev-rail-nav" aria-label={label}>
        <Link href="/home" className="ev-wordmark" style={{ padding: "0 12px 14px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/company/logo-black.png" alt="EVRA" />
        </Link>
        <Items items={[...items, ...(extra ?? [])]} path={path} />
        <div className="ev-side-menu">{menu}</div>
      </nav>
      <nav className="ev-tabbar" aria-label={label}>
        <Items items={items} path={path} />
      </nav>
    </>
  );
}
