# Content Listing Widget — Phase H3

**Phase:** H3 (Master Implementation Plan Track H · unblocks P3-G2) · **Date:** 2026-06-13
**Status:** **Complete (listing MVP).** New `listing` leaf widget — a server-resolved card grid of
content entries, **SSR / zero client JS**. With the pre-existing single-entry route, the chamama
projects index + detail are now buildable.

A new **listing** leaf widget renders a responsive grid of **cards, one per published content entry**
of a chosen content type. Entry data is **injected server-side** into `props.entries` before render —
mirroring how `dynamicField.value` is resolved — so the renderer stays pure and **page 1 is SSR
(works JS-off)**. This unblocks **P3-G2** (projects listing).

## Architecture — resolver-before-render, migration-free

- **Pure renderer.** `ListingWidget` renders only the injected `entries` (title from the entry, plus
  mapped description/image and an optional card link). With no entries (editor canvas, unconfigured,
  or empty type) it shows a neutral placeholder. RGL-free, no DB, no script.
- **Server resolver** (`listing-data-resolver.ts`, `server-only`) — for each `listing` widget:
  `listContentEntries` (existing read) → filter **published** → sort (newest/oldest/title) → limit →
  map each entry to a card (description/image from mapped field keys via
  `listContentFieldValuesForEntry`; href = `linkBase`/`slug`) → inject via the pure
  `applyListingEntriesToLayout` patcher. **Never throws** — any per-widget failure degrades to "no
  entries" (placeholder). Wired into **both** public render paths (`/preview/[slug]`,
  `/[routeBase]/[entrySlug]`) right after the binding resolver.
- **Migration-free / package-free.** Reads existing `content_entries` + field values only. The card
  link uses an author `linkBase` (e.g. `/projects`) + the entry `slug`, pointing at the **already
  existing** single-entry route — no new routes, no template coupling.
- **Safety.** `contentTypeKey` + field keys are sanitised to safe tokens; `linkBase` is relative-only;
  injected image/href values pass a URL allowlist (`normalizeListingEntries`); the card link also
  goes through `wrapper-link.sanitizeHref` at render.

## Shipped

- **Model (`src/lib/grid-cms/listing-utils.ts`, pure)** — `LISTING_SORTS`, `LISTING_COLUMNS`,
  `MAX_LISTING_LIMIT=24`, `normalizeListingProps` (config; excludes injected entries),
  `setListingOption`, `sanitizeLinkBase`, `normalizeListingEntries` (defensive URL allowlist),
  `getListingColumnsClass`, `collectListingWidgetIds`, `applyListingEntriesToLayout` (pure patcher).
- **Server resolver** — `src/lib/cms/listing-data-resolver.ts` (`resolveListingDataForLayout`).
- **Schema** — `ListingSort` / `ListingColumns` / `ListingEntry` / `ListingWidgetProps`; `"listing"`
  in the `WidgetType` union + `WidgetPropsMap`.
- **Registry / render** — `widgets.ts` entry; `ListingWidget` + `WidgetRenderer` case;
  `WidgetPartialProps` union extended. (No factory/deep-clone branch: `entries` is render-only, not
  persisted/cloned.)
- **Authoring** — `ListingContentEditor` (content-type key, limit, sort, columns, description/image
  field keys, link base) wired into `WidgetPropsEditor`; palette **structure** group +
  `WIDGET_ENTRIES` icon; `SectionEditorPanel` label.
- **Public pages** — `resolveListingDataForLayout` called in `/preview/[slug]` and
  `/[routeBase]/[entrySlug]` after binding resolution.
- **i18n (`he.ts`)** — `widgetLabels.listing`, hint, keywords, and the `widgetEditor.listing` block
  (incl. the renderer `emptyState`).

### Validation
`listing.assertions.ts` (26): config normalize (defaults, limit clamp, sort/columns coerce, key
sanitise, immutable setter), `sanitizeLinkBase`, entry normalize (drop id-/title-less, URL allowlist),
columns class, registry, **layout patcher** (collect ids, immutable inject, empty no-op, ignore
non-listing), render (card per entry, description/image/link, columns class, RTL, **no `<script>`**,
no raw RGL, placeholder when unresolved). The server resolver is `server-only` (DB) and is
build-verified (the `server-only` import boundary held through `next build`). Widget count guard
**40 → 41**. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No migration, no package.**

## Relationship to single templates (P3-G3)
The **single-entry template route** (`/[routeBase]/[entrySlug]`) already exists and renders one entry
per request with the binding pipeline. So with this listing widget, the chamama **projects index**
(a `listing` linking via `linkBase=/projects`) + **project detail pages** (existing single route) are
both covered — **P3-G3 needs no new engineering.**

## Deferred (H3 follow-ups)
- **Pagination / search / filter UI** + a public `/api/listing` JSON endpoint + `runtime/listing.js`
  (page 1 is SSR today; pages 2+ and live filtering are the enhancement).
- **Media-asset image fields** — image currently uses a direct URL field value; resolving a `media`
  field ref → asset URL pairs with the media resolver.
- Nested listings (inside container panels); relation/▾ filters; "create-CPT-from-canvas".

## Next
P3-G4 — **author the chamama page set** (header/footer/home/manifesto/staff + contact form + projects
listing/detail are now all authoring-ready), then P3-G5 (live visual-fidelity gate).
