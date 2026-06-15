/**
 * sitemap-data.ts — server-only enumeration of public, indexable URLs for the
 * sitemap (Phase P1).
 *
 * Lists PUBLISHED content entries that have an ACTIVE single-template route, at
 * their stable canonical path `/<route_base>/<entry_slug>`. (Pages currently
 * serve under the `/preview/<slug>` scheme, which is unsettled pending the
 * P1 custom-domain / project-routing decision, so they are intentionally not
 * enumerated yet — see the P1 doc.)
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import { getActiveSiteBySlug } from "./site";

export type SitemapPath = { path: string; lastModified?: string };

/**
 * Published PAGE public paths for a site (root-served scheme): the `home` page
 * maps to `/`, every other published page to `/<slug>`. Service role read.
 */
export async function listPublicPagePaths(siteSlug: string): Promise<SitemapPath[]> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return [];
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("pages")
    .select("slug, updated_at")
    .eq("site_id", site.id)
    .eq("status", "published");
  if (error || !data) {
    if (error) console.error("[listPublicPagePaths]", error.message);
    return [];
  }
  return data.map((p) => ({
    path: (p.slug as string) === "home" ? "/" : `/${p.slug}`,
    lastModified: p.updated_at as string,
  }));
}

/** Published content-entry public paths for a site. Service role read. */
export async function listPublicContentPaths(siteSlug: string): Promise<SitemapPath[]> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return [];
  const supabase = createServerClient();

  // Active single-template routes: content_type_id → route_base.
  const { data: templates, error: tErr } = await supabase
    .from("content_templates")
    .select("content_type_id, route_base")
    .eq("site_id", site.id)
    .eq("is_active", true);
  if (tErr || !templates?.length) {
    if (tErr) console.error("[listPublicContentPaths:templates]", tErr.message);
    return [];
  }
  const routeByType = new Map<string, string>();
  for (const t of templates) routeByType.set(t.content_type_id as string, t.route_base as string);

  // Published entries for those content types.
  const { data: entries, error: eErr } = await supabase
    .from("content_entries")
    .select("slug, content_type_id, updated_at")
    .eq("site_id", site.id)
    .eq("status", "published")
    .in("content_type_id", Array.from(routeByType.keys()));
  if (eErr || !entries?.length) {
    if (eErr) console.error("[listPublicContentPaths:entries]", eErr.message);
    return [];
  }

  const paths: SitemapPath[] = [];
  for (const e of entries) {
    const routeBase = routeByType.get(e.content_type_id as string);
    const slug = e.slug as string | null;
    if (!routeBase || !slug) continue;
    paths.push({ path: `/${routeBase}/${slug}`, lastModified: e.updated_at as string });
  }
  return paths;
}
