/**
 * archive-route — synthesizes the layout for a content-type ARCHIVE route
 * (Milestone 1.3, P1 deferral). `/<routeBase>` lists the published entries of the
 * content type whose single-template owns that route base.
 *
 * It is **pure reuse**: the archive is just a one-section layout holding a single
 * `listing` widget (server-paginated, linking each card to `/<routeBase>/<slug>`),
 * fed through the EXISTING public render path (`resolvePublicPageRender` →
 * `resolveListingDataForLayout` → `SiteLayoutComposition`). No new renderer, no
 * migration, no package.
 *
 * Pure: no React, no Supabase, no `server-only`. The route handler supplies the
 * resolved `contentTypeKey` (from the active single-template) and the routeBase.
 */

import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { Page } from "./pages";

/** The single `listing` widget id in a synthesized archive layout. */
export const ARCHIVE_LISTING_WIDGET_ID = "archive-listing";
/** Cards per archive page (server-paginated, zero-JS pager). */
export const ARCHIVE_PAGE_SIZE = 12;

/**
 * A v1 layout: one full-width section with a server-paginated `listing` widget
 * bound to `contentTypeKey`, each card linking to `/<routeBase>/<slug>`.
 */
export function buildArchiveListingLayout(
  routeBase: string,
  contentTypeKey: string,
): GridPageLayout {
  return {
    version: 1,
    sections: [
      {
        id: "archive-section",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [
          {
            id: ARCHIVE_LISTING_WIDGET_ID,
            type: "listing",
            props: {
              contentTypeKey,
              sort: "newest",
              columns: 3,
              linkBase: `/${routeBase}`,
              pageSize: ARCHIVE_PAGE_SIZE,
              serverPaginated: true,
            },
          },
        ],
        layouts: {
          desktop: [
            { widgetId: ARCHIVE_LISTING_WIDGET_ID, col: 1, row: 1, colSpan: 12, rowSpan: 6 },
          ],
        },
      },
    ],
  } as GridPageLayout;
}

/**
 * A synthetic `Page` for the archive, so it flows through the same
 * `resolvePublicPageRender` + composition as a real page. Not persisted; `id` is
 * empty (no page-scoped slots — the site-global header/footer still apply). SEO
 * title falls back to the route base.
 */
export function buildArchivePage(routeBase: string, contentTypeKey: string): Page {
  const now = new Date(0).toISOString();
  return {
    id: "",
    site_id: "",
    title: routeBase,
    slug: routeBase,
    status: "published",
    page_kind: "archive",
    description: null,
    seo_title: routeBase,
    seo_description: null,
    og_image: null,
    layout: buildArchiveListingLayout(routeBase, contentTypeKey) as unknown as Record<string, unknown>,
    settings: {},
    published_at: now,
    created_at: now,
    updated_at: now,
  };
}
