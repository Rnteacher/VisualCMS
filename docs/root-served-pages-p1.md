# Phase P1 — Root-served public pages + real homepage

**Date:** 2026-06-14
**Status:** ✅ Shipped (owner chose the root-served URL scheme).
**No migration. No package.**

---

## The decision

The public homepage was still the create-next-app starter, and the public page-URL scheme was unsettled.
Owner chose **root-served**:

| URL | Renders |
|---|---|
| `/` | the published page with slug `home` |
| `/<slug>` | any other published page |
| `/<route_base>/<entry_slug>` | a published content entry |
| `/preview/<slug>` | **draft-preview only** (admin), no longer the canonical public URL |

## What shipped

- **`app/page.tsx`** — replaced the boilerplate; renders the published `home` page (404 if none).
- **`app/[slug]/page.tsx`** — renders any published page by slug, with a reserved-segment guard (`/admin`,
  `/api`, `/preview`, … are served by their own routes first; this is a defensive fallback) and a 404 on
  miss. `generateMetadata` from `page.seo_title`/`seo_description`.
- **Route rename `[routeBase]` → `[slug]`.** Next.js forbids two different slug names at the same segment
  position, so the single-page route (`/[slug]`) and the content-entry route (`/[slug]/[entrySlug]`) must
  share the first segment name. The entry route reads it back as `routeBase` internally — URLs and
  behaviour are unchanged. (A clean `.next` rebuild is required after the folder move so the generated
  route-type validators drop the stale `[routeBase]` path.)
- **`PublicPageView`** (`src/components/public/PublicPageView.tsx`) — shared server component for the
  production render path: theme + header/footer slots + media + componentInstance + listing-widget data,
  composed via `SiteLayoutComposition`. Unlike `/preview/[slug]` it omits the preview-only entry-binding
  and the debug `<h1>` title header.
- **Sitemap extended** — `listPublicPagePaths` adds published pages (`home` → `/`, others → `/<slug>`);
  `buildSitemapEntries` de-dupes `/` and sorts.

## Verification

- **Live server smoke** (`npm run start` against local Supabase):
  - `/` → HTTP 200, real CMS render (`grid-cms-document`/`-page`/`-canvas` markers, `<title>עמוד בית</title>`),
    **zero** `To get started` boilerplate.
  - `/sitemap.xml` lists `/` (priority 1) + published pages (`/about`, …) + content entries.
  - `/this-page-does-not-exist` → HTTP 404 (branded not-found).
  - Security headers present on `/` (HSTS, nosniff, X-Frame-Options, Referrer-Policy).
- `tsc --noEmit` ✓ (after clean `.next` rebuild) · `npm run build` ✓ — route tree `/[slug]`,
  `/[slug]/[entrySlug]`, `/preview/[slug]`, `/`, `/robots.txt`, `/sitemap.xml`, `/_not-found`.
- Full sweep (**106 assertion files green**) · Hebrew / RGL / package scans clean · no migration.

## Deferred

- Content-type **archive** routes at `/<route_base>` (a single-segment listing of a type's entries) — a
  separate feature; today `/<slug>` resolves to a page (or 404).
- The per-project `/p/[projectSlug]/…` prefix — only when multi-project actually ships (S1+ territory).
- The public cached/signed **media route** and **strict CSP** remain on the P1/P2 list.
