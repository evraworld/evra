import type { ComponentType } from "react";
import Link from "next/link";
import { PiCaretRight, PiInstagramLogo, PiLockKey, PiRobot, PiSuitcase, PiTag, PiUser, PiUsers, PiWallet } from "react-icons/pi";
import { SECTIONS, type Section } from "./sections";

const ICON: Record<Section, ComponentType> = { profile: PiUser, accounts: PiInstagramLogo, rates: PiTag, rules: PiRobot, work: PiSuitcase, manager: PiUsers, security: PiLockKey };

export function SettingsMenu({ current }: { current: Section }) {
  const row = (href: string, Icon: ComponentType, title: string, lead: string, on = false) => (
    <Link key={href} href={href} aria-current={on ? "page" : undefined}>
      <Icon aria-hidden />
      <span>
        {title}
        <small>{lead}</small>
      </span>
      <PiCaretRight className="ev-go" aria-hidden />
    </Link>
  );
  return (
    <nav className="ev-settings-menu" aria-label="Settings">
      {SECTIONS.map((x) => row(`/me?s=${x.key}`, ICON[x.key], x.title, x.hint, x.key === current))}
      {row("/me/account", PiWallet, "Payments account", "Where deal money moves")}
    </nav>
  );
}
