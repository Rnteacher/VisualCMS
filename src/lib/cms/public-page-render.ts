/**
 * public-page-render.ts — resolve a published PAGE into everything needed to
 * render it (Phase P1/P2). Shared by the SSR `PublicPageView` and the P2 static
 * export, so both produce byte-identical markup from one resolve path.
 *
 * Server-only (DB reads). The result feeds the SYNC `PublicPageComposition`,
 * which is what `renderToStaticMarkup` turns into framework-free HTML.
 */

import "server-only";
import type { Page } from "./pages";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { GridSection, GridPageLayout } from "@/lib/grid-cms/schema";
import { getActivePublicSiteSlug } from "./active-public-project";
import { getSiteTheme } from "./site-theme";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "./media-resolve";
import { resolveListingDataForLayout } from "./listing-data-resolver";
import {
  documentToSections,
  normalizeGridDocument,
  redistributeSectionsToDocument,
} from "@/lib/grid-cms/document-model";
import { resolveReusableComponents } from "./reusable-components";
import { resolveSiteLayoutSlotsForPage } from "./site-layout-assignments";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import type { HeaderBehavior } from "@/lib/theme/header-behavior";
import type { SiteTheme } from "@/lib/theme";

export type ResolvedPublicPage = {
  renderLayout: unknown;
  theme: SiteTheme;
  mediaAssets: MediaAssetMap;
  reusableComponents: ReusableComponentMap;
  headerSections?: GridSection[];
  footerSections?: GridSection[];
  headerBehavior: HeaderBehavior;
  pageId: string;
};

export async function resolvePublicPageRender(
  page: Page,
  /** H3: the request query, threaded so server-paginated listings can read their page. */
  searchParams?: Record<string, string | string[] | undefined>,
): Promise<ResolvedPublicPage> {
  const siteSlug = await getActivePublicSiteSlug();

  const rawLayout = page.layout as unknown;
  const doc = normalizeGridDocument(rawLayout);
  const isV2Document =
    typeof rawLayout === "object" && rawLayout !== null && (rawLayout as { version?: unknown }).version === 2;
  let flat: GridPageLayout = { version: 1, sections: documentToSections(doc) };

  flat = await resolveListingDataForLayout(flat, { searchParams });

  const renderLayout: unknown = isV2Document
    ? redistributeSectionsToDocument(doc, flat.sections)
    : flat;

  const componentIds = collectReusableComponentIds(flat);
  const [theme, reusableComponents, slots] = await Promise.all([
    getSiteTheme(siteSlug),
    resolveReusableComponents(componentIds),
    resolveSiteLayoutSlotsForPage({ siteSlug, pageId: page.id }),
  ]);

  const mediaAssets = await resolveMediaAssetsByIds([
    ...(slots.header ? collectMediaAssetIdsFromSections(slots.header.layoutJson) : []),
    ...collectMediaAssetIds(flat),
    ...(slots.footer ? collectMediaAssetIdsFromSections(slots.footer.layoutJson) : []),
    ...Object.values(reusableComponents).flatMap((component) =>
      collectMediaAssetIdsFromSections(component.layoutJson),
    ),
  ]);

  return {
    renderLayout,
    theme,
    mediaAssets,
    reusableComponents,
    headerSections: slots.header?.layoutJson,
    footerSections: slots.footer?.layoutJson,
    headerBehavior: theme.chrome.headerBehavior,
    pageId: page.id,
  };
}
