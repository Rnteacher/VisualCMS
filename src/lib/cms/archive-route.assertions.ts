/**
 * archive-route.assertions — Milestone 1.3 (content-type archive routes)
 *
 * The route handler (`app/[slug]/page.tsx`) is server/DB and build-verified; this
 * covers the PURE archive-layout builder + that it renders a real server-paginated
 * listing of entry cards through the existing renderer.
 *
 * Run: npx tsx src/lib/cms/archive-route.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ARCHIVE_LISTING_WIDGET_ID,
  ARCHIVE_PAGE_SIZE,
  buildArchiveListingLayout,
  buildArchivePage,
} from "./archive-route";
import { applyListingDataToLayout } from "@/lib/grid-cms/listing-utils";
import { SectionRenderer } from "@/lib/grid-cms/renderer/SectionRenderer";
import { normalizeListingProps } from "@/lib/grid-cms/listing-utils";
import type { ListingWidgetProps } from "@/lib/grid-cms/schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("archive-route (M1.3) assertions");

// --- buildArchiveListingLayout ---------------------------------------------
{
  const layout = buildArchiveListingLayout("projects", "project");
  const section = layout.sections[0];
  const widget = section.widgets[0];
  check("one section, one listing widget", layout.sections.length === 1 && section.widgets.length === 1 && widget.type === "listing");
  const cfg = normalizeListingProps(widget.props as ListingWidgetProps);
  check("listing bound to the content type key", cfg.contentTypeKey === "project");
  check("linkBase points at the route base", cfg.linkBase === "/projects");
  check("server-paginated with the archive page size", cfg.serverPaginated === true && cfg.pageSize === ARCHIVE_PAGE_SIZE);
  check("sane defaults (newest, 3 cols)", cfg.sort === "newest" && cfg.columns === 3);
  check("widget id is the stable archive id", widget.id === ARCHIVE_LISTING_WIDGET_ID);
  check("layout has a desktop placement for the listing", Array.isArray(section.layouts.desktop) && section.layouts.desktop[0].widgetId === ARCHIVE_LISTING_WIDGET_ID);
}

// --- buildArchivePage ------------------------------------------------------
{
  const page = buildArchivePage("projects", "project");
  check("synthetic page is published + slug = routeBase", page.status === "published" && page.slug === "projects");
  check("seo title falls back to the route base", page.seo_title === "projects");
  check("page carries the archive listing layout", (page.layout as { sections?: unknown[] }).sections?.length === 1);
  check("page id is empty (no page-scoped slots)", page.id === "");
}

// --- render: archive lists entry cards linking to /<routeBase>/<slug> -------
{
  const layout = buildArchiveListingLayout("projects", "project");
  const withEntries = applyListingDataToLayout(layout, {
    [ARCHIVE_LISTING_WIDGET_ID]: {
      entries: [
        { id: "1", title: "Alpha", href: "/projects/alpha" },
        { id: "2", title: "Beta", href: "/projects/beta" },
      ],
      pagination: { page: 1, totalPages: 2, nextHref: "?lp_archivelisting=2" },
    },
  });
  const html = renderToStaticMarkup(createElement(SectionRenderer, { section: withEntries.sections[0] }));
  check("renders a card per entry", html.includes("Alpha") && html.includes("Beta"));
  check("cards link to the entry detail route", html.includes('href="/projects/alpha"') && html.includes('href="/projects/beta"'));
  check("renders the zero-JS server pager (rel=next), no script", html.includes('rel="next"') && !html.includes("<script"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} archive-route assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ archive-route (M1.3) assertions passed.");
