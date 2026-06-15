/**
 * sitemap-builder.ts — PURE sitemap assembly (Phase P1).
 *
 * No DB/Next imports, so this is unit-testable. The `sitemap.ts` route fetches
 * the published content and hands it here to produce absolute, de-duplicated,
 * stable-ordered URL entries.
 */

import { absoluteUrl } from "./site-url";

export type SitemapItem = {
  /** Path relative to the site root, e.g. "/projects/my-entry" or "/". */
  path: string;
  lastModified?: string | Date;
  priority?: number;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
};

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: SitemapItem["changeFrequency"];
  priority?: number;
};

function toDate(value: string | Date | undefined): Date | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Build absolute sitemap entries from relative items. De-duplicates by resolved
 * URL (first wins) and sorts by URL for stable, diff-friendly output.
 */
export function buildSitemapEntries(baseUrl: string, items: SitemapItem[]): SitemapEntry[] {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  for (const item of items) {
    const url = absoluteUrl(baseUrl, item.path);
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({
      url,
      lastModified: toDate(item.lastModified),
      changeFrequency: item.changeFrequency,
      priority: item.priority,
    });
  }
  return entries.sort((a, b) => a.url.localeCompare(b.url));
}
