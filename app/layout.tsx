import type { Metadata, Viewport } from "next";
import { DESCRIPTION, NAME, SITE, TAGLINE } from "./site";
import { Instrument_Serif, IBM_Plex_Mono, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "./components/LanguageContext";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-serif",
});

const plexMono = IBM_Plex_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
});

const notoArabic = Noto_Sans_Arabic({
  weight: ["400", "700"],
  subsets: ["arabic"],
  variable: "--font-arabic",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${NAME} | ${TAGLINE}. Powered by Stellar.`,
    template: `%s | ${NAME}`,
  },
  description: DESCRIPTION,
  applicationName: NAME,
  keywords: [
    "creator marketplace",
    "brand deals for creators",
    "influencer marketing",
    "UGC creators",
    "creator payments",
    "escrow for creators",
    "brand deal escrow",
    "Stellar",
    "Soroban",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: NAME,
    title: `${NAME} | ${TAGLINE}`,
    description: DESCRIPTION,
    images: [{ url: "/og.png?v=2", width: 1200, height: 630, alt: `${NAME}: ${TAGLINE}` }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@evraworld",
    title: `${NAME} | ${TAGLINE}`,
    description: DESCRIPTION,
    images: ["/og.png?v=2"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#ead1fd" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${plexMono.variable} ${notoArabic.variable}`}
    >
      <body>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
