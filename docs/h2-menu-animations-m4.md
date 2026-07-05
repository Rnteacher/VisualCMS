# Milestone 4 / #14 (part) — H2 menu animations

**Date:** 2026-06-15
**Status:** ◐ First #14 sub-slice — nav menu open animations. **No package, no migration, no JS, no new he
strings.** (Remaining #14: modal unit kind + off-canvas runtime + unit-panel references.)

---

## What shipped

The nav widget's dropdowns and mobile drawer now **animate open** with a one-shot fade + slide, instead of
appearing instantly. The nav stays **zero-JS** (native `<details>` disclosure) — this is pure CSS.

## Design — CSS-only, degrades cleanly

A native `<details>` reveals its panel the instant it opens; a CSS `animation` on the panel runs once on that
open. The renderer already emits the hooks the CSS targets, so nothing in the markup changed:
- desktop dropdown panel → `.vc-nav-dropdown[open] > div`
- mobile drawer → `[data-nav-mobile][open] > ul`
- mobile nested group → `.vc-nav-dropdown[open] > ul`

New `@keyframes vc-nav-reveal` (opacity 0→1, translateY −0.375rem→0, 160ms ease-out) in globals.css, applied to
those three selectors.

**Fits the public-output constraints exactly:**
- **Zero JS** — no script; JS-off or unsupported simply shows the panel instantly.
- **Reduced-motion-safe** — `@media (prefers-reduced-motion: reduce)` sets `animation: none`.
- **Graceful close** — CSS can't animate a `<details>` closing, so close is instant (acceptable; no layout shift).

## Verification

- `nav-dropdown.assertions.ts` extended with a CSS-contract block: the `vc-nav-reveal` keyframe exists, is applied
  to all three panels, uses the keyframe, is disabled under reduced-motion, and the rendered markup carries the
  `vc-nav-dropdown` + `data-nav-mobile` hooks the CSS targets — all while emitting no `<script>`.
- Full sweep **124 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Owner hand-check (visual)

The actual reveal motion (and the reduced-motion fallback) is the owner hand-check — needs a browser.

## Milestone 4 status

- #12 E4 live thumbnails — **gated on the `unit_snapshots` migration** (approval pending).
- #13 W3 preset rollout — ✅
- #14 — ◐ H2 menu animations ✅ (this slice); **modal unit kind + off-canvas runtime (`runtime/modal.js`) +
  unit-panel references still pending.**
- #15 `page` sticky mode — ✅
