import type { MetadataRoute } from "next";
import { SITE } from "./site";

// Search engines and AI answer engines are welcome; admin and API routes are not for indexing.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
