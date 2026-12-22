import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/db/schema";
import { currentUser } from "@/lib/auth/session";
import { getChain, type EscrowOnChain } from "@/lib/chain";
import { addressKind, explorerUrl, shortAddress } from "@/lib/chain/address";
import type { DealRecord } from "@/lib/chain/record";
import { TESTNET } from "@/lib/chain/testnet";
import { getPrefs } from "@/lib/i18n";
import { recordStrings } from "@/lib/i18n/record";
import { formatMoney } from "@/lib/money";
import { timeLeft } from "@/lib/timeLeft";
import { Badge, Empty, Notice, PageHeader, Sheet } from "@/components/ui";
import { CopyButton } from "@/components/ui/client";

type Props = { params: Promise<{ address: string }> };
type T = ReturnType<typeof recordStrings>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Every address has a page, so search engines are asked to leave them alone.
  return { title: `Deal record ${shortAddress((await params).address)} | EVRA`, robots: { index: false } };
}

// Anyone can open this, signed in or not. It shows what the contract says about an address and nothing EVRA
// knows about the person, such as whose address it is.
export default async function RecordPage({ params }: Props) {
  const { address } = await params;
  if (!addressKind(address)) notFound();
  const [chain, viewer] = await Promise.all([getChain(), currentUser()]);
  const { locale } = await getPrefs(viewer?.locale);
  const t = recordStrings(locale);

  return (
    <main className="ev-page" style={{ maxWidth: 820 }}>
      <PageHeader display title={t.title} lead={t.lead} />
      <div className="ev-stack" style={{ ["--gap" as string]: "20px" }}>
        <div className="ev-stack" style={{ ["--gap" as string]: "10px" }}>
          <code dir="ltr" style={{ overflowWrap: "anywhere", fontSize: 15 }}>
            {address}
          </code>
          <div className="ev-row">
            <Badge tone="warn">Testnet</Badge>
            <CopyButton text={address} label={t.copy} />
            <a className="ev-btn ev-btn--soft ev-btn--small" href={explorerUrl.address(address)} target="_blank" rel="noreferrer">
              {t.explorer}
            </a>
          </div>
        </div>

        {/* The public testnet node can take a few seconds, so the page doesn't wait for it. */}
        <Suspense
          fallback={
            <p className="ev-sheet ev-muted" role="status">
              {t.reading}
            </p>
          }
        >
          <Record address={address} t={t} locale={locale} />
        </Suspense>

        <footer className="ev-stack ev-small" style={{ ["--gap" as string]: "8px" }}>
          <p className="ev-muted">{t.limits}</p>
          <p className="ev-muted">{t.testnet}</p>
          <p className="ev-row">
            {chain.deviceSigns && (
              <a className="ev-link" href={explorerUrl.address(TESTNET.dealTerms)} target="_blank" rel="noreferrer">
                {t.source}
              </a>
            )}
            <a className="ev-link" href={`/api/record/${address}`}>
              {t.json}
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}

async function Record({ address, t, locale }: { address: string; t: T; locale: Locale }) {
  const record = await (await getChain()).record(address).catch(() => null);
  if (!record) return <Notice tone="warn">{t.unread}</Notice>;
  const { creator, brand } = record;
  const fmt = (cents: number) => formatMoney(cents, "USD", locale);
  if (!creator.deals && !brand.deals)
    return (
      <Sheet>
        <Empty title={t.empty}>{t.emptyHint}</Empty>
      </Sheet>
    );
  return (
    <>
      {creator.deals > 0 && <Side id="creator" title={t.creator} stats={creatorStats(creator, t, fmt)} total={creator.deals} deals={creator.latest} other="funder" t={t} fmt={fmt} />}
      {brand.deals > 0 && <Side id="brand" title={t.brand} stats={brandStats(brand, t, locale)} total={brand.deals} deals={brand.latest} other="receiver" t={t} fmt={fmt} />}
    </>
  );
}

const part = (n: number, total: number, t: T) => (total ? t.of(n, total) : t.none);

const creatorStats = (r: DealRecord["creator"], t: T, fmt: (cents: number) => string): [string, string][] => [
  [t.paidTotal, fmt(r.paidCents)],
  [t.paidInFull, part(r.completed, r.deals, t)],
  [t.onTime, part(r.onTime, r.delivered, t)],
  [t.firstTry, part(r.firstTry, r.completed, t)],
  [t.disputes, part(r.disputed, r.deals, t)],
];

const brandStats = (r: DealRecord["brand"], t: T, locale: Locale): [string, string][] => [
  [t.paidInFull, part(r.completed, r.deals, t)],
  // The contract keeps whole seconds. `timeLeft` puts a length of time into words, to the minute.
  [t.reviewTime, (r.reviewed && timeLeft(new Date((r.reviewSecs / r.reviewed) * 1000), new Date(0), locale)) || t.none],
  [t.silent, part(r.silent, r.completed, t)],
  [t.disputesOpened, part(r.disputesOpened, r.deals, t)],
];

function outcome(d: EscrowOnChain, t: T, fmt: (cents: number) => string) {
  if (d.state === "refunded") return t.ended.refunded(fmt(d.amountCents));
  if (d.state === "settled") return t.ended.split(fmt(d.paidCents), fmt(d.amountCents));
  return d.approvedBy === "brand" ? t.ended.paid(fmt(d.amountCents)) : t.ended.silent(fmt(d.amountCents));
}

function Side({ id, title, stats, total, deals, other, t, fmt }: { id: string; title: string; stats: [string, string][]; total: number; deals: EscrowOnChain[]; other: "funder" | "receiver"; t: T; fmt: (cents: number) => string }) {
  const facts = (d: EscrowOnChain): string[] => [
    d.deliveredAt ? (d.onTime ? t.delivered.onTime : t.delivered.late) : t.delivered.never,
    ...(d.changesAsked ? [t.changes(d.changesAsked)] : []),
    ...(d.disputedBy ? [t.disputedBy[d.disputedBy]] : []),
  ];
  const link = (label: string, href: string, address: string): ReactNode => (
    <span>
      {label}{" "}
      {href.startsWith("/") ? (
        <Link className="ev-link" dir="ltr" href={href}>
          {shortAddress(address)}
        </Link>
      ) : (
        <a className="ev-link" dir="ltr" href={href} target="_blank" rel="noreferrer">
          {shortAddress(address)}
        </a>
      )}
    </span>
  );
  return (
    <section className="ev-stack" aria-labelledby={id}>
      <Sheet tone="ink">
        <div className="ev-stack" style={{ ["--gap" as string]: "16px" }}>
          <h2 className="ev-h2" id={id}>
            {title}
          </h2>
          <dl className="ev-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", margin: 0 }}>
            {stats.map(([label, value]) => (
              <div key={label} className="ev-stack" style={{ ["--gap" as string]: "4px" }}>
                <dt className="ev-muted">{label}</dt>
                <dd className="ev-amount ev-amount--md" style={{ margin: 0, wordSpacing: "0.16em" }}>
                  {/* Isolated, or "1 of 4" would read "of 4 1" in a right-to-left layout. */}
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Sheet>
      <Sheet>
        <div className="ev-stack">
          <div className="ev-spread">
            <h3 className="ev-label">{t.deals}</h3>
            <span className="ev-muted ev-small">{t.latest(deals.length, total)}</span>
          </div>
          <ul className="ev-list">
            {deals.map((d) => (
              <li key={d.contractId} className="ev-stack" style={{ ["--gap" as string]: "4px", paddingInline: 0 }}>
                <strong>
                  <bdi>{outcome(d, t, fmt)}</bdi>
                </strong>
                <span className="ev-muted ev-small">
                  <bdi>{facts(d).join(" · ")}</bdi>
                </span>
                <span className="ev-row ev-small">
                  {link(other === "funder" ? t.withBrand : t.withCreator, `/record/${d[other]}`, d[other])}
                  {link(t.escrow, explorerUrl.address(d.contractId), d.contractId)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Sheet>
    </section>
  );
}
