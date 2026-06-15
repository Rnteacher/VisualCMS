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
import { getActiveProjectSlug } from "@/lib/cms/active-project";
import { getSiteBaseUrl } from "@/lib/site/site-url";
import { buildPublicMetadata } from "@/lib/site/page-metadata";
import { isReservedRouteBase } from "@/lib/content-engine/template-db-types";
import { PublicPageView } from "@/components/public/PublicPageView";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (isReservedRouteBase(slug)) return {};
  const page = await getPublishedPageBySlug(getActiveProjectSlug(), slug);
  if (!page) return {};
  return buildPublicMetadata({
    title: page.seo_title ?? page.title,
    description: page.seo_description,
    path: `/${slug}`,
    baseUrl: getSiteBaseUrl(),
  });
}

export default async function PublicPage({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;

  if (isReservedRouteBase(slug)) notFound();

  const page = await getPublishedPageBySlug(getActiveProjectSlug(), slug);
  if (!page) notFound();

  const sp = searchParams ? await searchParams : undefined;
  return <PublicPageView page={page} searchParams={sp} />;
}
