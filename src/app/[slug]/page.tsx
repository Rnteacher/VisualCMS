/**
 * /[slug] — public render for a single published PAGE at a clean root path
 * (Phase P1, root-served scheme). The home page renders at `/` (app/page.tsx);
 * every other published page renders at `/<slug>`.
 *
 * Content entries live one level deeper at `/<route_base>/<entry_slug>`
 * (`[slug]/[entrySlug]`), so the two share this first dynamic segment.
 * Reserved/static segments (/admin, /api, /preview, …) are served by their own
 * routes first; the guard here is a defensive fallback.
 */

import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import { getSiteBaseUrl } from "@/lib/site/site-url";
import { buildPublicMetadata } from "@/lib/site/page-metadata";
import { isReservedRouteBase } from "@/lib/content-engine/template-db-types";
import { getActiveSingleTemplateByRouteBase } from "@/lib/cms/content-templates";
import { getContentTypeById } from "@/lib/cms/content-engine";
import { buildArchivePage } from "@/lib/cms/archive-route";
import { PublicPageView } from "@/components/public/PublicPageView";

/**
 * Resolve `/<slug>` to a content-type ARCHIVE (M1.3) when it is not a page: a
 * single-segment slug that matches an active single-template's route base lists
 * that type's published entries. Coupling the archive to a single-template means
 * each card's `/<routeBase>/<slug>` detail route is guaranteed to exist.
 */
async function resolveArchivePage(siteSlug: string, slug: string) {
  const tpl = await getActiveSingleTemplateByRouteBase({ siteSlug, routeBase: slug });
  if (!tpl.ok || !tpl.template) return null;
  const ct = await getContentTypeById(siteSlug, tpl.template.contentTypeId);
  if (!ct.ok) return null;
  return buildArchivePage(slug, ct.contentType.key);
}

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (isReservedRouteBase(slug)) return {};
  const siteSlug = await getActivePublicSiteSlug();
  const page = (await getPublishedPageBySlug(siteSlug, slug)) ?? (await resolveArchivePage(siteSlug, slug));
  if (!page) return {};
  return buildPublicMetadata({
    title: page.seo_title ?? page.title,
    description: page.seo_description,
    path: `/${slug}`,
    baseUrl: getSiteBaseUrl(),
    ogImage: page.og_image,
  });
}

export default async function PublicPage({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;

  if (isReservedRouteBase(slug)) notFound();

  const siteSlug = await getActivePublicSiteSlug();
  // A published page wins; otherwise fall back to a content-type archive (M1.3).
  const page = (await getPublishedPageBySlug(siteSlug, slug)) ?? (await resolveArchivePage(siteSlug, slug));
  if (!page) notFound();

  const sp = searchParams ? await searchParams : undefined;
  return <PublicPageView page={page} searchParams={sp} />;
}
