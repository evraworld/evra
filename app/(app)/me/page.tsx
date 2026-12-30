import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { requireOnboarded } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { getKit } from "@/lib/creators";
import { verifyCode } from "@/lib/verify";
import { Avatar, Badge, LinkButton, Money, Notice, PageHeader, Sheet } from "@/components/ui";
import { ActionButton, CopyButton } from "@/components/ui/client";
import { AccountForm, AgentForm, ManagerForm, PasskeyButton, PictureForm, ProfileForm, RateForm, ShowcaseForm } from "./MeClient";
import { SettingsMenu } from "./SettingsMenu";
import { DELIVERABLE, PLATFORM, SECTIONS, type Section } from "./sections";
import { siteHost } from "@/lib/site";
import { getPrefs } from "@/lib/i18n";
import { PiCaretLeft } from "react-icons/pi";

export const metadata: Metadata = { title: "Settings | EVRA" };

const origin = () => process.env.APP_ORIGIN ?? "http://localhost:3000";
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);
const SOURCE = { oauth: "Verified", demo: "Demo numbers", public: "Public profile", self: "Self-reported", review: "Being checked" } as const;
// Staff decisions a member can see on their own account (support views are listed separately).
const STAFF_ACTION: Record<string, string> = { review_approved: "EVRA reviewed your account and approved it", review_declined: "EVRA reviewed your account and declined it", resolve_dispute: "EVRA decided a dispute on one of your deals" };

export default async function MePage({ searchParams }: { searchParams: Promise<{ welcome?: string; s?: string }> }) {
  const user = await requireOnboarded();
  const { welcome, s: asked } = await searchParams;
  const open = SECTIONS.find((x) => x.key === asked)?.key;
  const db = await getDb();
  const { locale, currency } = await getPrefs(user.locale);
  const [passkeys, supportViews, staffActs] = await Promise.all([
    db.select({ id: s.passkeys.id, deviceName: s.passkeys.deviceName, createdAt: s.passkeys.createdAt }).from(s.passkeys).where(eq(s.passkeys.userId, user.id)),
    db.select().from(s.supportViews).where(eq(s.supportViews.memberId, user.id)).orderBy(desc(s.supportViews.startedAt)).limit(10),
    db
      .select({ id: s.staffActions.id, action: s.staffActions.action, createdAt: s.staffActions.createdAt })
      .from(s.staffActions)
      .where(and(eq(s.staffActions.targetUserId, user.id), inArray(s.staffActions.action, Object.keys(STAFF_ACTION))))
      .orderBy(desc(s.staffActions.createdAt))
      .limit(10),
  ]);

  const security = (
    <Sheet>
      <div className="ev-stack">
        <p className="ev-muted">{passkeys.length ? `Face ID is on for ${passkeys.length} ${passkeys.length === 1 ? "device" : "devices"}.` : "Sign in with one tap instead of email codes."}</p>
        <div className="ev-row" style={{ alignItems: "flex-start" }}>
        <PasskeyButton />
        <ActionButton url="/api/me/account" body={{ action: "sign_out_others" }} variant="secondary" confirm="Sign out every other device? Face ID sign-in is turned off too, except on devices that sign for your account. You can turn it on again on each device you still use.">
          Sign out everywhere else
        </ActionButton>
        </div>
        <div className="ev-stack" style={{ ["--gap" as string]: "6px" }}>
          <strong>EVRA support access</strong>
          {supportViews.length === 0 ? (
            <p className="ev-muted">EVRA support has never opened your account.</p>
          ) : (
            <ul style={{ paddingInlineStart: 20 }}>
              {supportViews.map((v) => (
                <li key={v.id}>
                  {v.startedAt.toLocaleString()}: {v.reason}
                </li>
              ))}
            </ul>
          )}
          {staffActs.length > 0 && (
            <ul style={{ paddingInlineStart: 20 }}>
              {staffActs.map((a) => (
                <li key={a.id}>
                  {a.createdAt.toLocaleString()}: {STAFF_ACTION[a.action]}
                </li>
              ))}
            </ul>
          )}
          <p className="ev-hint">Support can see your profile and deal statuses for 30 minutes at a time. They can never see your money details, messages or sign-in codes.</p>
        </div>
        <div>
          <a className="ev-btn ev-btn--secondary" href="/api/me" download>
            Download all my data
          </a>
        </div>
      </div>
    </Sheet>
  );

  if (user.role !== "creator")
    return (
      <main className="ev-page ev-page--narrow">
        <PageHeader title="Settings" />
        {security}
      </main>
    );

  const kit = (await getKit(db, { userId: user.id }))!;
  const [managers, views] = await Promise.all([
    db.select().from(s.managerLinks).where(eq(s.managerLinks.creatorId, user.id)),
    db.select({ n: sql<number>`count(*)::int`, brands: sql<number>`count(distinct ${s.viewEvents.viewerBrandId})::int` }).from(s.viewEvents).where(and(eq(s.viewEvents.subjectKind, "kit"), eq(s.viewEvents.subjectId, user.id), gte(s.viewEvents.createdAt, daysAgo(30)))),
  ]);
  const kitUrl = `${origin()}/@${user.handle}`;
  const p = kit.profile;
  // getKit hides what brands can't see; here the owner sees their own numbers.
  const [accounts, rates] = await Promise.all([
    db.select().from(s.socialAccounts).where(eq(s.socialAccounts.userId, user.id)).orderBy(desc(s.socialAccounts.followers)),
    db.select().from(s.rateCardItems).where(eq(s.rateCardItems.userId, user.id)).orderBy(asc(s.rateCardItems.position)),
  ]);
  const canAdd = ["instagram", "tiktok", "youtube"].filter((k) => !accounts.some((a) => a.platform === k));
  const activeManagers = managers.filter((m) => m.status !== "revoked");
  const count = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

  const panels: Record<Section, () => ReactNode> = {
    profile: () => (
      <>
        <PictureForm name={p.displayName} avatar={p.avatarUrl} />
        <ProfileForm p={{ displayName: p.displayName, headline: p.headline ?? "", bio: p.bio ?? "", city: user.city ?? "", niches: p.niches, howIHelp: p.howIHelp, kitPublic: p.kitPublic, hiddenStats: p.hiddenStats }} />
      </>
    ),
    accounts: () => (
      <>
        {accounts.map((a) => (
          <Sheet key={a.id}>
            <div className="ev-stack">
              <div className="ev-spread">
                <span className="ev-stack" style={{ ["--gap" as string]: "2px", minWidth: 0 }}>
                  <strong>{PLATFORM[a.platform]}</strong>
                  <span className="ev-muted">
                    <span dir="ltr">@{a.handle}</span> · {count(a.followers)} followers
                  </span>
                </span>
                {a.verified ? <Badge tone="ok">Verified</Badge> : <Badge tone={a.source === "review" ? "warn" : undefined}>{SOURCE[a.source]}</Badge>}
              </div>
              {a.source === "review" && <p className="ev-small">The numbers you entered and your public profile don&apos;t match. A person from EVRA checks this within 2 working days. Until then your kit hides these numbers.</p>}
              {!a.verified && a.source !== "review" && a.platform === "instagram" && (
                <details className="ev-fold">
                  <summary className="ev-label">Get the Verified badge</summary>
                  <div className="ev-stack">
                    <p className="ev-muted">Verified creators come first in brand search.</p>
                    <ol className="ev-stack" style={{ ["--gap" as string]: "8px", margin: 0, paddingInlineStart: 20 }}>
                      <li>
                        Add <strong dir="ltr">{verifyCode(user.id, "instagram")}</strong> anywhere in your Instagram bio and save it. Your account must be public.
                      </li>
                      <li>Tap Check my bio. It takes up to a minute.</li>
                      <li>Once you&apos;re verified, you can take the code out.</li>
                    </ol>
                    <div>
                      <ActionButton url="/api/me" body={{ action: "verify", platform: "instagram" }}>
                        Check my bio
                      </ActionButton>
                    </div>
                  </div>
                </details>
              )}
              {a.source !== "review" && (
                <details className="ev-fold">
                  <summary className="ev-label">
                    Edit <span className="ev-sr">{PLATFORM[a.platform]}</span>
                  </summary>
                  <AccountForm account={{ platform: a.platform, handle: a.handle, followers: a.followers, verified: a.verified, removable: accounts.length > 1 }} />
                </details>
              )}
            </div>
          </Sheet>
        ))}
        {canAdd.length > 0 && <AccountForm key={canAdd.join()} platforms={canAdd} />}
        <p className="ev-hint">Until Instagram, TikTok and YouTube approve EVRA&apos;s official connections, each number is labelled so brands know where it came from.</p>
      </>
    ),
    rates: () => (
      <Sheet flush>
        <ul className="ev-list">
          {rates.map((r) => (
            <li key={r.id}>
              <details className="ev-fold">
                <summary>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ fontWeight: 500 }}>{r.label}</strong> <span className="ev-muted ev-small">{DELIVERABLE[r.deliverable]}</span>
                  </span>
                  <span className="ev-price">
                    <Money cents={r.priceCents} currency={currency} locale={locale} />
                  </span>
                </summary>
                <RateForm id={r.id} label={r.label} deliverable={r.deliverable} priceCents={r.priceCents} />
              </details>
            </li>
          ))}
          <li>
            <details className="ev-fold" open={rates.length === 0}>
              <summary className="ev-label">Add a price</summary>
              <RateForm label="" deliverable="reel" priceCents={0} />
            </details>
          </li>
        </ul>
      </Sheet>
    ),
    rules: () => <AgentForm p={{ agentLevel: p.agentLevel, minRateCents: p.minRateCents, counterRangePct: p.counterRangePct, maxMonthlyDeals: p.maxMonthlyDeals, blockedBrands: p.blockedBrands, openTo: p.openTo }} />,
    work: () => (
      <>
        {kit.showcase.length > 0 && (
          <Sheet flush>
            <ul className="ev-list">
              {kit.showcase.map((item) => (
                <li key={item.id} className="ev-spread">
                  <span>
                    {item.title} {item.brandName && <span className="ev-muted">({item.brandName})</span>}
                  </span>
                  <ActionButton url="/api/me" body={{ action: "showcase_remove", id: item.id }} variant="secondary" small>
                    Remove
                  </ActionButton>
                </li>
              ))}
            </ul>
          </Sheet>
        )}
        <ShowcaseForm />
      </>
    ),
    manager: () => (
      <>
        {activeManagers.length > 0 && (
          <Sheet flush>
            <ul className="ev-list">
              {activeManagers.map((m) => (
                <li key={m.id} className="ev-spread">
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    {m.managerEmail} <Badge>{m.status === "active" ? "Active" : "Invited"}</Badge>
                  </span>
                  <ActionButton url="/api/me" body={{ action: "manager_revoke", id: m.id }} variant="secondary" small confirm="Remove this manager?">
                    Remove
                  </ActionButton>
                </li>
              ))}
            </ul>
          </Sheet>
        )}
        <ManagerForm />
      </>
    ),
    security: () => security,
  };
  const shown = open ?? "profile";
  const section = SECTIONS.find((x) => x.key === shown)!;
  // On a phone only one of these two shows, and whichever does is the page's main heading.
  const [Name, Title] = open ? (["p", "h1"] as const) : (["h1", "h2"] as const);

  return (
    <main className="ev-page ev-settings-page" data-open={!!open}>
      <div className="ev-stack" style={{ ["--gap" as string]: "20px" }}>
        {welcome && (
          <Notice tone="ok" title="Your kit is live">
            Put this link in your bio. Brands can send you an offer from it.
          </Notice>
        )}
        <header className="ev-profile">
          <Avatar name={p.displayName} src={kit.user.avatar} size="lg" />
          <div className="ev-stack" style={{ ["--gap" as string]: "2px" }}>
            <Name className="ev-title">{p.displayName}</Name>
            <Link href={`/@${user.handle}`} dir="ltr">
              {siteHost()}/@{user.handle}
            </Link>
            <span className="ev-muted ev-small">
              {views[0]?.n ?? 0} kit views in 30 days, from {views[0]?.brands ?? 0} {views[0]?.brands === 1 ? "brand" : "brands"}
              {user.foundingNumber ? ` · Founding Creator #${user.foundingNumber}` : ""}
            </span>
          </div>
          <div className="ev-row" style={{ ["--gap" as string]: "8px" }}>
            <CopyButton text={kitUrl} label="Copy link" />
            <LinkButton href={`/@${user.handle}`} variant="soft" small>
              View my kit
            </LinkButton>
          </div>
        </header>
        <div className="ev-settings" data-open={!!open}>
          <SettingsMenu current={shown} />
          <div className="ev-settings-body ev-stack">
            <Link href="/me" className="ev-back">
              <PiCaretLeft aria-hidden /> Settings
            </Link>
            <div className="ev-stack" style={{ ["--gap" as string]: "2px" }}>
              <Title className="ev-title" style={{ fontSize: "1.7em" }}>
                {section.title}
              </Title>
              <p className="ev-muted">{section.lead}</p>
            </div>
            {panels[shown]()}
          </div>
        </div>
      </div>
    </main>
  );
}
