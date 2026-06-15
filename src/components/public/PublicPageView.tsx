/**
 * PublicPageView — shared public render for a published PAGE (Phase P1,
 * root-served scheme). Used by `/` (home) and `/[slug]` (other pages).
 *
 * Thin wrapper: resolve the page (`resolvePublicPageRender`) then render the
 * SYNC `PublicPageComposition`. The same resolve + composition is reused by the
 * P2 static export, so SSR and exported HTML are byte-identical.
 */

import type { Page } from "@/lib/cms/pages";
import { resolvePublicPageRender } from "@/lib/cms/public-page-render";
import { PublicPageComposition } from "./PublicPageComposition";

export async function PublicPageView({
  page,
  searchParams,
}: {
  page: Page;
  /** H3: request query, threaded to the resolver for server-paginated listings. */
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const resolved = await resolvePublicPageRender(page, searchParams);
  return <PublicPageComposition resolved={resolved} />;
}
