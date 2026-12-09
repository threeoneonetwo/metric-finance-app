import type { MetadataRoute } from "next";
import { listRecentWhyPages } from "@/db/why";
import { whyHref } from "@/lib/why";

// Rebuilt daily so new /why pages appear without a deploy.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const whyPages = await listRecentWhyPages(5000);
  const whySymbols = [...new Set(whyPages.map((page) => page.symbol.toLowerCase().replace(/\./g, "-")))];
  const base = "https://metricfinance.app";
  const lastModified = new Date();

  return [
    {
      url: base,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    { url: `${base}/brief`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/why`, lastModified, changeFrequency: "daily", priority: 0.9 },
    ...whySymbols.map((slug) => ({ url: `${base}/why/${slug}`, lastModified, changeFrequency: "daily" as const, priority: 0.6 })),
    ...whyPages.map((page) => ({ url: `${base}${whyHref(page)}`, lastModified: new Date(`${page.sessionDate}T22:00:00Z`), changeFrequency: "never" as const, priority: 0.6 })),
    { url: `${base}/how-its-built`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    {
      url: `${base}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${base}/terms`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
