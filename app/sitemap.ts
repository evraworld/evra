import type { MetadataRoute } from "next";
import { SITE } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/deal-checklist`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/waitlist`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/career`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/cookies`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
