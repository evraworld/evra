import Header from "./components/Header";
import Hero from "./components/Hero";
import Philosophy from "./components/Philosophy";
import Landing from "./components/Landing";
import Waitlist from "./components/Waitlist";
import CTA from "./components/CTA";
import Footer from "./components/Footer";
import { STRINGS } from "./i18n";
import { DESCRIPTION, NAME, ORG, SITE, jsonLd } from "./site";

const L = STRINGS.en.landing;

const SCHEMA = [
  ORG,
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: NAME,
    url: SITE,
    description: DESCRIPTION,
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: DESCRIPTION,
    url: SITE,
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: L.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default function Home() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(SCHEMA)} />
      <Header />
      <Hero />
      <Philosophy />
      <Landing />
      <Waitlist />
      <CTA />
      <Footer />
    </main>
  );
}
