# Milestone 4 / #12 — E4 live unit thumbnails

**Date:** 2026-06-15
**Status:** ● Shipped. **Owner-approved migration `20260615130000_unit_snapshots.sql` (applied locally). No package.**

---

## What shipped

The design-units library tiles now show a **live thumbnail** — the unit rendered by the real public renderer in
an `<iframe>` — instead of the abstract gradient glyph. The glyph stays behind the iframe as the loading /
fallback layer.

## Design — render → cache → lazy iframe

- **Migration** `unit_snapshots` (owner-approved): caches one rendered HTML document per unit, polymorphic by
  `(unit_kind, unit_id)` + `content_hash`. **RLS enabled, no permissive policy ⇒ service-role only** — verified the
  `anon` role sees **0 rows**.
- **Pure core** [`unit-snapshot.ts`]: `computeLayoutHash` (deterministic, key-order-stable FNV-1a — cache-busts
  only when the layout actually changes), `snapshotIsStale`, `buildThumbnailDocument` (self-contained doc: reset +
  tokens + body), `cssVarsToRootCss` (`buildCssVars` map → `:root{…}`). Asserted 17×.
- **Server service** [`unit-snapshots.ts`]: resolves the unit's layout (`page` → pages, else →
  reusable_components), and `getUnitThumbnail` returns the cached HTML when the hash matches, else renders via the
  **same `GridPageRenderer`** (`renderToStaticMarkup`, dynamically imported so it stays out of the App Router RSC
  graph), wraps it with the site tokens, and upserts the cache. Service-role only.
- **Route** `GET /admin/design-units/snapshot/[kind]/[id]` (Node runtime, proxy-protected): returns the
  cached/fresh thumbnail document with `X-Frame-Options: SAMEORIGIN` + `frame-ancestors 'self'`.
- **UI** [`DesignUnitsLibrary`]: each tile band renders `<iframe loading="lazy" sandbox="" aria-hidden>` pointing
  at the route, scaled (logical width 333% × `scale(0.3)`) to fill the band responsively; `pointer-events:none` so
  the tile Link stays clickable. The unit renders only when its thumbnail is first viewed (lazy) and is cached
  thereafter.

## Why this shape

Bulk-rendering every unit at page load would be slow; the lazy per-tile route bounds rendering to thumbnails
actually viewed, and `unit_snapshots` (keyed by content hash) makes repeat views a single cheap DB read. Re-using
the public `GridPageRenderer` means the thumbnail is a true preview, not a separate code path.

## Verification

- `unit-snapshot.assertions.ts` (17): hash determinism + key-order stability + change-sensitivity + hex shape +
  null-safety; staleness; thumbnail document (full HTML, embedded reset+tokens, verbatim body, fixed viewport,
  non-interactive); `cssVarsToRootCss`.
- **DB smoke** (local Postgres): service-role insert → read (1) → **`anon` sees 0 (RLS deny)** → cleanup (0).
- Full sweep **128 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ (route registered) · Hebrew scan
  = `he.ts` only · RGL scan clean · migration applied · no package.

## Owner hand-check (visual)

The actual thumbnails (scale/cropping per unit, token fidelity) are the owner hand-check — needs the library in a
browser. The pipeline is asserted to render + cache + RLS-deny correctly.

## Milestone 4 — COMPLETE
#12 ✅ (this slice) · #13 ✅ · #14 ✅ (modal/off-canvas + H2; unit-panel refs optional) · #15 ✅.
