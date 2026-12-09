// Shared facts for metadata and structured data (search engines and AI answer engines read these).
import { SOCIAL_X, SOCIAL_YT } from "./i18n";

export const SITE = "https://evra.world";
export const NAME = "EVRA";
export const TAGLINE = "Brand deals that can’t ghost you";
export const DESCRIPTION =
  "EVRA is a brand deal that can’t be ghosted. The brand locks the money before the creator posts, it is released on approval or after the review window, and every deal leaves a record. Powered by the Stellar blockchain.";

export const ORG = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: NAME,
  url: SITE,
  logo: `${SITE}/assets/company/logo-black.png`,
  slogan: "Locked before you post. Paid on approval.",
  sameAs: [SOCIAL_X, SOCIAL_YT],
};

export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\u003c") });
