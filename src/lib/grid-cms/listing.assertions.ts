/**
 * listing.assertions — Phase H3 (content listing widget)
 *
 * Covers the PURE pieces (config/entry normalize, link-base sanitisation, the
 * layout patcher) + the renderer. The server data resolver
 * (`listing-data-resolver.ts`) is server-only (DB) and is build-verified.
 *
 * Run: npx tsx src/lib/grid-cms/listing.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ListingWidget } from "./renderer/widgets/ListingWidget";
import { readFileSync } from "node:fs";
import {
  DEFAULT_LISTING_LIMIT,
  LISTING_SORTS,
  MAX_LISTING_LIMIT,
  applyListingDataToLayout,
  applyListingEntriesToLayout,
  buildListingPageHref,
  clampPageSize,
  collectListingWidgetIds,
  getListingColumnsClass,
  listingNeedsRuntime,
  listingPageParamName,
  normalizeListingEntries,
  normalizeListingProps,
  paginateListingEntries,
  parseListingPage,
  sanitizeLinkBase,
  sectionsNeedListingRuntime,
  setListingOption,
} from "./listing-utils";
import { widgetRegistry } from "./widgets";
import type { GridPageLayout, GridSection, ListingEntry, ListingWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("listing widget assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: ListingWidgetProps): string {
  return renderToStaticMarkup(createElement(ListingWidget, { props }));
}

// --- config normalize -----------------------------------------------------
check("default config: limit/sort/columns", (() => {
  const n = normalizeListingProps({});
  return n.limit === DEFAULT_LISTING_LIMIT && n.sort === "newest" && n.columns === 3;
})());
check("limit clamped to [1, MAX]", normalizeListingProps({ limit: 0 }).limit === 1 && normalizeListingProps({ limit: 999 }).limit === MAX_LISTING_LIMIT);
check("invalid sort/columns coerced", normalizeListingProps({ sort: "x" as never, columns: 9 as never }).sort === "newest");
check("contentTypeKey/field keys are sanitised to safe tokens", (() => {
  const n = normalizeListingProps({ contentTypeKey: "Pro!ject", descriptionField: "Body Text" });
  return n.contentTypeKey === "project" && n.descriptionField === "bodytext";
})());
check("LISTING_SORTS has 3", LISTING_SORTS.length === 3);
check("setListingOption is immutable + normalises", (() => {
  const a: ListingWidgetProps = { contentTypeKey: "project", limit: 6 };
  const b = setListingOption(a, { limit: 99 });
  return b !== a && b.limit === MAX_LISTING_LIMIT;
})());

// --- sanitizeLinkBase -----------------------------------------------------
check("linkBase: relative path kept, trailing slash trimmed", sanitizeLinkBase("/projects/") === "/projects");
check("linkBase: non-relative / unsafe → empty", sanitizeLinkBase("https://x.co") === "" && sanitizeLinkBase("//evil") === "" && sanitizeLinkBase("javascript:x") === "");

// --- entry normalize ------------------------------------------------------
check("entries: drop entries with no id/title", (() => {
  const e = normalizeListingEntries([{ id: "", title: "X" }, { id: "1", title: "  " }, { id: "2", title: "Ok" }]);
  return e.length === 1 && e[0].id === "2";
})());
check("entries: keep safe image/href, drop unsafe", (() => {
  const e = normalizeListingEntries([
    { id: "1", title: "A", imageUrl: "/img.png", href: "/projects/a" },
    { id: "2", title: "B", imageUrl: "javascript:x", href: "//evil" },
  ]);
  return e[0].imageUrl === "/img.png" && e[0].href === "/projects/a" && e[1].imageUrl === undefined && e[1].href === undefined;
})());
check("getListingColumnsClass maps 2/3/4", getListingColumnsClass(2).includes("sm:grid-cols-2") && getListingColumnsClass(4).includes("lg:grid-cols-4"));

// --- registry -------------------------------------------------------------
check("listing is registered", Boolean((widgetRegistry as Record<string, unknown>).listing));
check("listing default props sort=newest", (widgetRegistry.listing.defaultProps as ListingWidgetProps).sort === "newest");

// --- layout patcher -------------------------------------------------------
const layout: GridPageLayout = {
  version: 1,
  sections: [
    {
      id: "s1",
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      widgets: [
        { id: "L1", type: "listing", props: { contentTypeKey: "project" } },
        { id: "T1", type: "text", props: { text: "hi" } },
      ],
      layouts: { desktop: [] },
    },
  ],
};
check("collectListingWidgetIds finds listing widgets only", (() => {
  const ids = collectListingWidgetIds(layout);
  return ids.length === 1 && ids[0] === "L1";
})());
check("applyListingEntriesToLayout injects entries (immutably)", (() => {
  const entries: ListingEntry[] = [{ id: "e1", title: "Entry One" }];
  const patched = applyListingEntriesToLayout(layout, { L1: entries });
  const widget = patched.sections[0].widgets.find((w) => w.id === "L1");
  const original = layout.sections[0].widgets.find((w) => w.id === "L1");
  return (
    patched !== layout &&
    (widget?.props as ListingWidgetProps).entries?.[0].title === "Entry One" &&
    (original?.props as ListingWidgetProps).entries === undefined
  );
})());
check("applyListingEntriesToLayout no-op when map empty", applyListingEntriesToLayout(layout, {}) === layout);
check("applyListingEntriesToLayout ignores non-listing ids", (() => {
  const patched = applyListingEntriesToLayout(layout, { T1: [{ id: "e", title: "X" }] });
  return (patched.sections[0].widgets.find((w) => w.id === "T1")?.props as { entries?: unknown }).entries === undefined;
})());

// --- render ---------------------------------------------------------------
{
  const html = render({
    columns: 2,
    entries: [
      { id: "1", title: "Project A", description: "First", imageUrl: "/a.png", href: "/projects/a" },
      { id: "2", title: "Project B" },
    ],
  });
  check("renders a card per entry (titles)", html.includes("Project A") && html.includes("Project B"));
  check("renders the description", html.includes("First"));
  check("renders the image", html.includes("/a.png"));
  check("renders the card link when href present", html.includes('href="/projects/a"'));
  check("uses the columns class", html.includes("sm:grid-cols-2"));
  check("is RTL", html.includes('dir="rtl"'));
  check("renders no <script> (SSR, zero JS)", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}
check("no injected entries → neutral placeholder (not empty render)", (() => {
  const html = render({ contentTypeKey: "project" });
  return html.includes('data-widget-type="listing"') && !html.includes("<a ");
})());

// --- H3 search + pagination ----------------------------------------------
check("clampPageSize: 0 default, clamps to MAX", clampPageSize(undefined) === 0 && clampPageSize(-3) === 0 && clampPageSize(999) === MAX_LISTING_LIMIT);
check("normalize defaults searchable=false, pageSize=0", (() => {
  const n = normalizeListingProps({});
  return n.searchable === false && n.pageSize === 0;
})());
check("setListingOption sets searchable + pageSize", (() => {
  const p = setListingOption({ contentTypeKey: "project" }, { searchable: true, pageSize: 6 });
  return p.searchable === true && p.pageSize === 6;
})());
check("listingNeedsRuntime only with search/pagination", !listingNeedsRuntime({}) && listingNeedsRuntime({ searchable: true }) && listingNeedsRuntime({ pageSize: 6 }));
{
  function section(props: ListingWidgetProps): GridSection {
    return {
      id: "s",
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      widgets: [{ id: "w", type: "listing", props }],
      layouts: { desktop: [] },
    };
  }
  check("sectionsNeedListingRuntime gates correctly", sectionsNeedListingRuntime([section({ searchable: true })]) && !sectionsNeedListingRuntime([section({})]));
}
{
  const withEntries: ListingWidgetProps = {
    searchable: true,
    pageSize: 2,
    entries: [
      { id: "1", title: "Alpha" },
      { id: "2", title: "Beta" },
    ],
  };
  const html = render(withEntries);
  check("search-enabled listing renders a hidden search box", html.includes("data-listing-search") && html.includes("hidden"));
  check("pageSize listing renders a hidden pager + data-listing-page-size", html.includes("data-listing-pager") && html.includes('data-listing-page-size="2"'));
  check("cards carry data-listing-card + lowercased title", html.includes("data-listing-card") && html.includes('data-listing-title="alpha"'));
  check("root carries data-listing (runtime target)", html.includes("data-listing"));
  check("bare listing (no search/pagination) renders just the grid", !render({ entries: [{ id: "1", title: "X" }] }).includes("data-listing-search"));
}
{
  const runtime = readFileSync("public/runtime/listing.js", "utf8");
  check("listing.js import-free + targets [data-listing]", !/\bimport\b|\brequire\(/.test(runtime) && runtime.includes("data-listing"));
}

// --- H3 server pagination (zero-JS, URL-driven) ---------------------------
{
  // config
  check("serverPaginated requires a page size", (() => {
    return (
      normalizeListingProps({ serverPaginated: true }).serverPaginated === false &&
      normalizeListingProps({ serverPaginated: true, pageSize: 6 }).serverPaginated === true
    );
  })());
  check("setListingOption can't enable serverPaginated without a page size", (() => {
    const a = setListingOption({ contentTypeKey: "p" }, { serverPaginated: true });
    const b = setListingOption({ contentTypeKey: "p" }, { serverPaginated: true, pageSize: 4 });
    return a.serverPaginated === false && b.serverPaginated === true;
  })());
  check("clearing pageSize also clears serverPaginated", (() => {
    const on = setListingOption({ contentTypeKey: "p" }, { serverPaginated: true, pageSize: 4 });
    const off = setListingOption(on, { pageSize: 0 });
    return off.serverPaginated === false;
  })());

  // server pagination is zero-JS — needs NO runtime
  check("server-paginated listing needs no runtime", !listingNeedsRuntime({ pageSize: 6, serverPaginated: true }));
  check("but a searchable server-paginated listing still needs the runtime", listingNeedsRuntime({ pageSize: 6, serverPaginated: true, searchable: true }));

  // param name + parse
  check("listingPageParamName is a safe lp_ token", listingPageParamName("Card 7!") === "lp_card7" && listingPageParamName("") === "lp_x");
  check("parseListingPage clamps to a 1-based page", parseListingPage(undefined) === 1 && parseListingPage("0") === 1 && parseListingPage("3") === 3 && parseListingPage(["5"]) === 5 && parseListingPage("x") === 1);

  // paginate slice + clamp
  check("paginateListingEntries slices + clamps", (() => {
    const e = [1, 2, 3, 4, 5];
    const p1 = paginateListingEntries(e, 1, 2);
    const p3 = paginateListingEntries(e, 3, 2);
    const over = paginateListingEntries(e, 99, 2);
    return (
      p1.items.length === 2 && p1.totalPages === 3 && p1.total === 5 &&
      p3.items.length === 1 && p3.page === 3 &&
      over.page === 3 // clamped to last
    );
  })());
  check("paginateListingEntries pageSize<=0 → single page of everything", (() => {
    const r = paginateListingEntries([1, 2, 3], 1, 0);
    return r.items.length === 3 && r.totalPages === 1;
  })());

  // href builder preserves other params, drops the page param at page 1
  check("buildListingPageHref preserves other params + sets page", buildListingPageHref({ q: "x" }, "lp_a", 2) === "?q=x&lp_a=2");
  check("buildListingPageHref drops the page param at page 1", buildListingPageHref({ q: "x", lp_a: "3" }, "lp_a", 1) === "?q=x");
  check("buildListingPageHref handles no other params", buildListingPageHref(undefined, "lp_a", 2) === "?lp_a=2");

  // data patcher injects pagination meta
  check("applyListingDataToLayout injects entries + pagination", (() => {
    const patched = applyListingDataToLayout(layout, {
      L1: { entries: [{ id: "e", title: "E" }], pagination: { page: 1, totalPages: 3, nextHref: "?lp_l1=2" } },
    });
    const w = patched.sections[0].widgets.find((x) => x.id === "L1");
    const props = w?.props as ListingWidgetProps;
    return props.entries?.[0].title === "E" && props.pagination?.totalPages === 3 && props.pagination?.nextHref === "?lp_l1=2";
  })());

  // render: zero-JS anchor pager
  const pager = render({
    pageSize: 2,
    serverPaginated: true,
    entries: [{ id: "1", title: "Alpha" }, { id: "2", title: "Beta" }],
    pagination: { page: 2, totalPages: 3, prevHref: "?lp_w=1", nextHref: "?lp_w=3" },
  });
  check("server pager renders prev/next as anchors (zero JS)", pager.includes('href="?lp_w=1"') && pager.includes('href="?lp_w=3"') && !pager.includes("<script"));
  check("server pager shows the page position", pager.includes("2 / 3"));
  check("server pager carries rel=prev/next", pager.includes('rel="prev"') && pager.includes('rel="next"'));
  check("server pager is NOT a client runtime target (no data-listing wrapper)", !pager.includes("data-listing-pager") && !pager.includes('data-listing"'));
  check("server pagination on a single page → bare grid (no pager)", (() => {
    const one = render({ pageSize: 2, serverPaginated: true, entries: [{ id: "1", title: "A" }], pagination: { page: 1, totalPages: 1 } });
    return !one.includes("rel=\"next\"") && !one.includes("rel=\"prev\"");
  })());
  check("first page omits prev link (disabled span)", (() => {
    const first = render({ pageSize: 2, serverPaginated: true, entries: [{ id: "1", title: "A" }], pagination: { page: 1, totalPages: 2, nextHref: "?lp_w=2" } });
    return first.includes('rel="next"') && !first.includes('rel="prev"') && first.includes('aria-disabled="true"');
  })());
}

if (failures > 0) {
  console.error(`\n✗ ${failures} listing assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ listing widget assertions passed.");
