# Phase H3 — Listing server pagination (zero-JS, URL-driven)

**Date:** 2026-06-15
**Status:** ✅ Shipped (additive, opt-in). Resolves the deferred "`/api/listing` server pagination" item — implemented the idiomatic App-Router way (a URL query param + `searchParams`), so **no public API route** was needed.
**No migration. No package.**

---

## What shipped

The `listing` widget can now paginate **on the server**, driven by a URL query param, instead of (or in
addition to) the existing client-side pagination. Each page SSRs **only that page's cards** with a **zero-JS
anchor pager** — so it's crawlable (each page is a real URL), needs no client JS, and is **not capped by
`limit`** (the per-widget embedded-set size). It's **opt-in and fully backward compatible**: absent/false ⇒
the legacy client pagination is unchanged.

### Why query-param, not `/api/listing`

The deferred note named a `/api/listing` endpoint, but in the App Router the clean idiom is request
`searchParams` threaded into the existing server resolver. That avoids a new public endpoint **and** the
JSON-vs-server-HTML card-template divergence that a fetch-based load-more would introduce — the cards are
rendered by the **same** `ListingWidget` either way. Result: better SEO, zero JS, single source of truth.

### Pure helpers — `listing-utils.ts`

- Config gains `serverPaginated: boolean` (normalised true only when `pageSize > 0`; `setListingOption`
  re-checks so it can't survive a page-size reset).
- `listingPageParamName(widgetId)` → a safe `lp_<token>` query key (per-widget, so multiple listings paginate
  independently).
- `parseListingPage(value)` → a 1-based page ≥ 1 (handles string/array/garbage).
- `paginateListingEntries(entries, page, pageSize)` → `{ items, page, totalPages, total }`, clamping `page`
  into `[1, totalPages]`; `pageSize <= 0` ⇒ one page of everything.
- `buildListingPageHref(currentParams, paramName, targetPage)` → a relative href preserving every OTHER query
  param, dropping the page param at page 1 (clean canonical URL).
- `applyListingDataToLayout(layout, dataByWidgetId)` → injects `props.entries` **and** `props.pagination`
  (the entries-only `applyListingEntriesToLayout` is retained).
- `listingNeedsRuntime` now excludes a purely server-paginated (non-searchable) listing — it's zero-JS.
- `MAX_LISTING_TOTAL = 500` bounds the scanned published set for server pagination.

### Resolver — `listing-data-resolver.ts`

`resolveListingDataForLayout(layout, { searchParams })`. For a server-paginated widget it sorts all published
(capped at `MAX_LISTING_TOTAL`), slices to the requested page, **resolves field values/media only for that
page's entries** (cheaper than before), and injects `pagination` with ready-to-use `prevHref`/`nextHref`
(built from the request query). Never throws; any failure degrades to no entries.

### Render — `ListingWidget.tsx`

A `serverPaginated` branch renders the grid + a `<nav>` pager of plain `<a rel="prev|next">` links (a
disabled-looking `<span aria-disabled>` at the first/last page) and a `page / totalPages` indicator — **no
`data-listing` runtime wrapper, no `<script>`**. A single page renders the bare grid.

### Request threading

`searchParams` is threaded through the public render chain (all backward-compatible / optional):
`app/page.tsx` (home) · `app/[slug]/page.tsx` → `PublicPageView` → `resolvePublicPageRender(page,
searchParams)` → resolver; plus the `preview/[slug]` and `[slug]/[entrySlug]` pages call the resolver with
their query directly. The static-export path (`render-static-page.ts`) passes no query ⇒ page 1.

### Authoring

`ListingContentEditor` shows a **server-pagination** checkbox when `pageSize > 0`; `he.ts`
`serverPaginatedLabel` / `serverPaginatedHint` / `pagerLabel`.

## Verification

- `listing.assertions.ts` (+19): config gating (needs page size; survives resets); zero-JS runtime gate;
  `listingPageParamName` / `parseListingPage`; `paginateListingEntries` slice+clamp; `buildListingPageHref`
  (preserve/drop/empty); `applyListingDataToLayout` (entries + pagination); and **render** — anchor pager with
  `rel=prev/next`, page position, no runtime wrapper/script, single-page → bare grid, first-page disabled prev.
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration. The server resolver itself (DB) stays build/reasoning-verified, as before.

## Deferred

- A fetch-based **"load more"** (append without navigation) — the query-param pager is the zero-JS baseline;
  load-more would be a JS enhancement layered on top.

## Hand-check

The pure pagination logic, href building, data injection and widget render are fully asserted. The end-to-end
DB-backed paging (a real content type with >`pageSize` published entries, navigating `?lp_<id>=N`) is the
owner hand-check.
