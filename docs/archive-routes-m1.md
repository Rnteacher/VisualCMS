# Milestone 1.3 — Content-type archive routes (`/<route_base>`)

**Date:** 2026-06-15
**Status:** ✅ Shipped. Third item of the ratified execution order; closes the P1-deferred archive-routes item.
**No migration. No package. Zero new public JS beyond the (already-shipped) server-paginated listing pager.**

---

## What shipped

A single-segment URL `/<route_base>` now serves a **content-type archive** — a grid of the published entries
of the content type whose active single-template owns that route base. It is **pure reuse** of the existing
`listing` widget + resolver + public render path.

### How it resolves (minimum change)

`app/[slug]/page.tsx` already catches single segments (it serves a published page by slug). The only change is
a **fallback**: when no published page matches the slug, `resolveArchivePage` looks up
`getActiveSingleTemplateByRouteBase(slug)` → resolves its `contentTypeId` → `key` (new
`getContentTypeById` helper, mirrors `getContentTypeByKey`) → synthesizes an archive page and renders it
through the **same** `PublicPageView` (theme + slots + listing resolve + composition). 404 only when neither a
page nor a template route base matches.

**Coupling to a single-template is deliberate:** the archive lists entries that link to
`/<route_base>/<slug>`, and a single-template is exactly what makes those detail routes exist — so the archive
can never link to a 404.

### The synthetic archive (pure, in `archive-route.ts`)

- `buildArchiveListingLayout(routeBase, contentTypeKey)` → a v1 layout: one full-width section holding a single
  `listing` widget configured `{ contentTypeKey, sort: "newest", columns: 3, linkBase: "/<routeBase>",
  pageSize: 12, serverPaginated: true }`. Cards link to `/<routeBase>/<slug>` (the listing resolver builds the
  hrefs); the **server-paginated zero-JS pager** (shipped in H3) handles >12 entries.
- `buildArchivePage(routeBase, contentTypeKey)` → a synthetic `Page` (published, `slug = routeBase`, the layout
  above, SEO title = route base, empty `id` so no page-scoped slots — the site-global header/footer still
  apply) so it flows through `resolvePublicPageRender` unchanged.
- `generateMetadata` uses the same fallback (page → archive) for canonical/OG.

## Verification

- `archive-route.assertions.ts` (14): the layout builder (one listing bound to the type key, `linkBase`,
  server pagination, defaults, stable widget id, placement), the synthetic page (published, slug, SEO, empty
  id), and a **render** (inject entries → archive renders entry cards linking to `/<routeBase>/<slug>` + the
  zero-JS `rel=next` pager, no `<script>`).
- Full sweep (**114 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Notes / deferred

- The archive reuses the **site-global** header/footer (page-scoped slots need a real page id). Route_base-
  scoped header/footer for archives is a later refinement.
- A richer archive (description/image fields, a heading) would come with the dedicated **listing-template kind**
  (Milestone 5) — this M1 slice is the clean titles-and-links baseline.
- Adding archive index URLs to `sitemap.ts` is a small follow-up (one entry per active single-template route
  base).
