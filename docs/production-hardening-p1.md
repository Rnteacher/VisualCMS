# Phase P1 — Production readiness (codeable hardening slices)

**Date:** 2026-06-14
**Status:** ◐ Codeable slices shipped. Infra (cloud/Vercel/domains) + public media route + strict CSP + homepage/URL-scheme deferred.
**No migration. No package.**

---

## Scope

P1 mixes **infra/owner-provisioned** work (cloud Supabase, Vercel deploy, prod Drive OAuth, custom
domains — I can't and shouldn't do these) with **codeable, verifiable** hardening. This batch ships the
codeable slices that don't need infra or an unsettled routing decision.

## What shipped

### Security headers (every route)

`next.config.ts` now returns `SECURITY_HEADERS` (from `src/lib/site/security-headers.ts`) for `/:path*`:
`Strict-Transport-Security` (2y, preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options:
SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic/
geolocation/browsing-topics off), `X-DNS-Prefetch-Control`.

**CSP is deliberately deferred to P2.** The admin relies on Next's inline bootstrap/hydration scripts, so
a `script-src 'self'` CSP would break the editor, and nonce-based CSP is best introduced when the public
output is the plain HTML+runtime **static export** (P2). The headers above harden every response without
that risk.

### robots.txt — `app/robots.ts`

Allows `/`, disallows `/admin`, `/api`, `/auth`, `/preview`, `/media`, `/debug`, and links the sitemap +
`host`, all built from `getSiteBaseUrl()`.

### sitemap.xml — `app/sitemap.ts`

Root URL + every **published** content entry at its **stable canonical** path
`/<route_base>/<entry_slug>` (via `listPublicContentPaths`, which joins active single-templates →
published entries). `force-dynamic` so new entries appear without a rebuild. Pages are intentionally
**not** listed yet — they serve under the unsettled `/preview/<slug>` scheme (see Deferred).

### Branded 404 — `app/not-found.tsx`

Replaces the framework default with an RTL, zero-JS page (`robots: noindex`), strings in `he.site`.

### Root metadata fix — `app/layout.tsx`

Was the literal **create-next-app boilerplate** (`title: "Create Next App"`). Now: real defaults from
`he.site`, a title template (`%s · <site>`), and `metadataBase` (from `getSiteBaseUrl()`) so relative
OG/canonical URLs resolve. Public pages still override per-route via their own `generateMetadata`.

### Pure cores

- `site-url.ts` — `normalizeBaseUrl`, `absoluteUrl`, `getSiteBaseUrl` (env `NEXT_PUBLIC_SITE_URL`,
  localhost fallback).
- `sitemap-builder.ts` — `buildSitemapEntries` (absolute, de-duplicated, URL-sorted; drops invalid dates).
- `security-headers.ts` — the header list as data + `REQUIRED_SECURITY_HEADER_KEYS`.

## Verification

- `site-seo.assertions.ts` (21): base-URL normalization, absolute-URL joining, sitemap de-dup/sort/date
  parsing, all required security headers present + CSP absent.
- Full sweep (**106 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ — `/robots.txt`,
  `/sitemap.xml`, `/_not-found` all emitted. Hebrew / RGL / package scans clean · no migration.

## Deferred

- **Infra / owner-provisioned:** cloud Supabase project + CI migrations, Vercel deploy, env separation,
  prod Drive OAuth credentials, custom-domain wiring.
- **Public, cached, signed media route** — replacing the admin Drive-proxy for public media (a real code
  task; left for a focused media slice).
- **Strict CSP** — moves to P2 with the static-export output.
- **The boilerplate `/` homepage** — `app/page.tsx` still renders create-next-app. Wiring `/` to the
  published home page is intertwined with the **unsettled public page-URL scheme** (`/preview/<slug>`
  today vs. the planned `/p/[projectSlug]` per-project routing), so it's a routing decision, not just a
  render swap. Flagged as the recommended next P1 step.
- Per-page **social-image** (OG image) field in page settings; a custom **`error.tsx`** boundary.

## Hand-check

Headers/robots/sitemap are observable on a running server (`curl -I /`, `/robots.txt`, `/sitemap.xml`).
The deferred homepage means `/` still shows the starter page until the URL-scheme decision is made.
