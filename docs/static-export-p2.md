# Phase P2 — Static export pipeline (infrastructure + framework-free guarantee)

**Date:** 2026-06-14
**Status:** ◐ Export infrastructure + strict CSP shipped & verified. Full-page export **blocked** by 2 identified client-component leaks (the real D1 cleanup) + infra (storage/serving/CSS).
**No migration. No package.**

---

## Goal (Decision D1)

The public output should be **plain HTML + CSS + the vanilla `/runtime/*.js` interaction scripts**, with
**zero Next.js/React framework bytes** — no hydration payload, no `_next` bundle. P2 builds the pipeline
that renders a published page to that static document and (eventually) persists + serves it.

## What shipped

### Shared resolve + sync composition (refactor)

`PublicPageView` was split so SSR and static export render **identically** from one path:
- `src/lib/cms/public-page-render.ts` — `resolvePublicPageRender(page)` → `ResolvedPublicPage` (renderLayout
  + theme + media + slots + componentInstances + listing data). Server-only.
- `src/components/public/PublicPageComposition.tsx` — the **sync** tree (`ThemeVariables` →
  `SiteLayoutComposition`) built from resolved data; this is what becomes static HTML.
- `PublicPageView` is now a thin `resolve → <PublicPageComposition>` wrapper.

### Static export core

- `src/lib/site/static-export.ts` (**pure**): `buildStaticHtmlDocument(...)` (complete `<!DOCTYPE html>`
  document; escapes title/desc; optional canonical + CSS link), `htmlEscape`, and **`STATIC_PUBLIC_CSP`** —
  the strict CSP deferred from P1: `default-src 'self'`, `script-src 'self'` (no inline scripts),
  `style-src 'self' 'unsafe-inline'` (theme CSS vars + widget `style` attrs), `frame-ancestors 'none'`,
  `object-src 'none'`, etc.
- `src/lib/cms/render-static-page.ts` (server-only): `renderStaticPageHtml(page)` resolves + renders to a
  string. `react-dom/server` is **dynamically imported** inside the function — **Next 16 forbids a static
  `react-dom/server` import in the App Router RSC graph** (build error: "You're importing a component that
  imports react-dom/server"); the dynamic import keeps it out of that static graph.
- `src/app/debug/export/[slug]/route.ts` — verification route (noindex, serves with `STATIC_PUBLIC_CSP`).

### Verification

- `static-export.assertions.ts` (23): document builder (DOCTYPE, lang/dir, escaping, canonical/CSS links,
  body embedding) + **framework-free guarantee** — rendering real (clean) widgets via the existing
  `GridDocumentRenderer` + `renderToStaticMarkup` and asserting the wrapped doc has **no `__next_f`, no
  `/_next/`, no `data-reactroot`**, carries content, and gates the vanilla runtime (plain page → none;
  countdown → exactly one `/runtime/countdown.js`, still framework-free) + strict-CSP shape.
- Full sweep (**108 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ (`/debug/export/[slug]`
  emitted) · Hebrew / RGL / package scans clean · no migration.

## The blocker found (the real D1 cleanup)

A **live** full-page export (`/debug/export/home`) revealed the public render tree still contains **client
components** that `renderToStaticMarkup` cannot render:

1. **icon-registry → `lucide-react`** — used by BOTH the `icon` widget **and** the `button` widget (via
   `getIconEntry`), and `socialLinks`/`nav`. Because buttons are everywhere, this blocks export of almost
   every real page. Error: *"Attempted to call the default export of lucide-react/…/Icon.mjs from the
   server, but it's on the client."*
2. **`TabsClient`** — the one `'use client'` widget renderer (the long-known D1 leak).

The debug route now reports this as a **readiness diagnostic** (200 JSON with `exportable:false`,
`reason`, `detail`, `knownLeaks`) instead of an opaque 500 — so it doubles as a "can this page be
statically exported yet?" check.

## Deferred (precisely scoped next steps)

1. **Server-renderable icons** — replace the lucide *components* in `icon-registry` with inline-SVG node
   data so `icon`/`button`/`socialLinks`/`nav` render plain `<svg>` server-side (no client component, no
   lucide in public output). The single biggest unblocker. Update `icon-registry`'s assertions.
2. **`TabsClient` → zero-JS/runtime** tabs (CSS `:target` or a `runtime/tabs.js`), removing the last
   `'use client'` from public content.
3. **Pipeline/infra:** publish-time export → storage (migration/bucket), per-project serving-mode swap
   (SSR vs static), and **CSS bundling** (link the compiled Tailwind/globals stylesheet into the export —
   today the export carries no stylesheet, so it's structural HTML only).
