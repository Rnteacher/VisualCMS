/**
 * / — the public homepage (Phase P1, root-served scheme).
 *
 * Renders the published page whose slug is `home` through the shared public
 * render path. Replaces the create-next-app starter. If no `home` page is
 * published yet, falls back to the branded 404.
 */

import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import { getSiteBaseUrl, HOME_PAGE_SLUG } from "@/lib/site/site-url";
import { buildPublicMetadata } from "@/lib/site/page-metadata";
import { PublicPageView } from "@/components/public/PublicPageView";

export { HOME_PAGE_SLUG };

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPageBySlug(await getActivePublicSiteSlug(), HOME_PAGE_SLUG);
  if (!page) return {};
  return buildPublicMetadata({
    title: page.seo_title ?? page.title,
    description: page.seo_description,
    path: "/",
    baseUrl: getSiteBaseUrl(),
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const page = await getPublishedPageBySlug(await getActivePublicSiteSlug(), HOME_PAGE_SLUG);
  if (!page) notFound();
  const sp = searchParams ? await searchParams : undefined;
  return <PublicPageView page={page} searchParams={sp} />;
}
