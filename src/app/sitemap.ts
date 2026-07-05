/**
 * sitemap.xml (Phase P1) — generated from published, indexable content.
 *
 * Includes the site root plus every published content entry at its stable
 * canonical `/<route_base>/<entry_slug>` path. Regenerated per request (reads
 * the DB) so newly-published entries appear without a rebuild.
 */

import type { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/site/site-url";
import { buildSitemapEntries } from "@/lib/site/sitemap-builder";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import { listPublicContentPaths, listPublicPagePaths } from "@/lib/cms/sitemap-data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteBaseUrl();
  const siteSlug = await getActivePublicSiteSlug();
  const [pagePaths, contentPaths] = await Promise.all([
    listPublicPagePaths(siteSlug),
    listPublicContentPaths(siteSlug),
  ]);

  return buildSitemapEntries(base, [
    // The root always appears; `buildSitemapEntries` de-dupes the `home` page → `/`.
    { path: "/", priority: 1, changeFrequency: "weekly" },
    ...pagePaths.map((p) => ({
      path: p.path,
      lastModified: p.lastModified,
      changeFrequency: "weekly" as const,
      priority: p.path === "/" ? 1 : 0.8,
    })),
    ...contentPaths.map((p) => ({
      path: p.path,
      lastModified: p.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]);
}
