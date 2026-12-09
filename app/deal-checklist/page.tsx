import type { Metadata } from "next";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Checklist from "./Checklist";
import { STRINGS } from "../i18n";
import { ORG, SITE, jsonLd } from "../site";

const C = STRINGS.en.checklist;

export const metadata: Metadata = {
  title: "The Brand Deal Checklist for creators (free)",
  description: `${C.intro} Rate, usage rights, deadlines, payment terms and more. Free, with a printable PDF.`,
  alternates: { canonical: "/deal-checklist" },
  openGraph: { title: C.title, description: C.intro, url: `${SITE}/deal-checklist`, images: ["/og.png?v=2"] },
};

const SCHEMA = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: C.title,
  description: C.intro,
  publisher: ORG,
  step: C.items.map((it, i) => ({ "@type": "HowToStep", position: i + 1, name: it.t, text: it.d })),
};

export default function DealChecklistPage() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(SCHEMA)} />
      <Header />
      <Checklist />
      <Footer />
    </main>
  );
}
