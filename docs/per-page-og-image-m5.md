# Milestone 5 / #19 — Per-page OG image (+ listing-template kind)

**Date:** 2026-06-16
**Status:** ● Shipped. **Owner-approved migration `20260616120000_page_og_image.sql` (applied locally). No package.**

---

## What shipped

Each page can set its own **Open Graph image** (used by `<meta property="og:image">` when the page is shared).
Stored in a new `pages.og_image` column (parallel to `seo_title` / `seo_description`).

**Listing-template kind:** the other half of #19 was already present — `page_kind` already includes
`template_listing` (alongside `template_single` / `template_archive`), so no kind addition was needed.

## Design

- **Pure core** [`site/page-metadata.ts`]: `normalizeOgImage(raw)` sanitises via the shared href allowlist
  (`sanitizeHref`) then restricts to a **relative path or http(s)** (rejecting anchors / `mailto:` / `tel:` that
  `sanitizeHref` allows but make no sense for an image). `buildPublicMetadata` gains an `ogImage` input and emits
  `openGraph.images: [{ url }]` — resolving a relative path to **absolute** against the base URL (OG images must
  be absolute). Asserted 12×.
- **Column + DAL**: migration adds `pages.og_image`; threaded through `Page` / `AdminPageDetail` types + every
  `select`, `updatePageMetadata` (writes `normalizeOgImage(ogImage)` ⇒ DB only ever holds a safe value), and the
  page-duplicate action.
- **Public**: `generateMetadata` for both the page (`/[slug]`) and entry (`/[slug]/[entrySlug]`) routes passes
  `ogImage: page.og_image`.
- **Admin**: `PageMetadataEditor` gains an OG-image input; the metadata route accepts + validates `ogImage`. he
  label `metadataEditor.fields.ogImage`.

## Safe by construction

The value is sanitised on write (`updatePageMetadata`) AND on emit (`buildPublicMetadata`), so neither the DB nor
the rendered `<meta>` can carry a `javascript:` / `data:` / protocol-relative URL.

## Verification

- `page-metadata.assertions.ts` (12, new): base metadata shape; `normalizeOgImage` (relative/http accepted;
  anchor/mailto/tel/javascript/protocol-relative/non-string rejected); OG image in metadata (relative→absolute,
  absolute as-is, unsafe/absent → no images).
- **DB smoke**: `pages.og_image` column present. Full sweep **131 assertion files green** · `tsc --noEmit` ✓ ·
  `npm run build` ✓ · Hebrew scan = `he.ts` only · RGL clean · migration applied.

## Owner hand-check

Setting an OG image in the page metadata editor and confirming `<meta property="og:image">` appears on the public
page (and resolves absolute) is the owner hand-check.

## Milestone 5 status
- #16 legacy widget removal — ✅
- #17 D6 scoped custom CSS — ✅
- #18 grid density 12→24 — **deferred as its own focused slice** (system-wide layout-engine change: every `12`
  reference + a non-stock `grid-cols-24` + RGL column count + all clamp math; high regression risk, granularity
  nicety — best done dedicated, not rushed).
- #19 per-page OG image (+ listing-template kind already present) — ✅ this slice.
