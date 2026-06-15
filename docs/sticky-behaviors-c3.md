# Sticky Behaviors — Phase C3

**Phase:** C3 (Master Implementation Plan Track C) · **Date:** 2026-06-12
**Status:** **C3 complete** (`sticky:"section"` — schema + normalizer/validator + pure renderer helper + public renderer + inspector control). **`page` / `until` modes deferred** — rationale below.

Adds `advanced.sticky` so a widget can pin to the top of the scroll while its
section is in view. Pure CSS, zero client JS, degrades to ordinary flow when
sticky is unsupported or JS is off (the latter is irrelevant — no JS is used).

## What ships: `mode: "section"`

`position: sticky; top: <offset>` on the widget's grid-cell wrapper. Native CSS
sticky on a **grid item** is naturally bounded by its grid container (≈ the
section), so the widget pins to the scroll top and releases when its section
scrolls past — no JS, no measurement, no sentinel.

- **Schema (`design-style.ts`)** — additive `DesignAdvanced.sticky?: { mode: "section"; offset?: "none"|"sm"|"md"|"lg" }`. New exported `DesignStickyMode` / `DesignStickyOffset` + `DESIGN_STICKY_MODES` / `DESIGN_STICKY_OFFSETS`. `normalizeSticky` (drops the object unless `mode` is valid; drops an unknown `offset` but keeps a valid mode) wired into `normalizeDesignAdvanced`; `validateSticky` (+ `"sticky"` known-key) wired into `validateDesignAdvanced`.
- **Pure helper (`sticky-position.ts`)** — `resolveStickyStyle(advanced)` → `{ position:"sticky", top:"<rem>" }` or `undefined`; `STICKY_OFFSET_REM` (none 0 / sm .5 / md 1 / lg 2 rem); `STICKY_BASE_Z_INDEX = 5` (above flow, below overlay's 10 so an overlay attached to a sticky widget still wins); `isStickyWidget`.
- **Public renderer (`SectionRenderer.getPlacementStyle`)** — applies `position`/`top` from `resolveStickyStyle`, and folds stacking into a single z-index decision: `resolveWidgetZIndex(...) ?? (sticky ? STICKY_BASE_Z_INDEX : undefined)` so an authored `advanced.stacking.zIndex` always wins, a pinned sticky widget paints above the content it scrolls over, and a plain flow widget still emits no z-index (byte-identical legacy output).
- **Inspector (`WidgetAdvancedControls`)** — a "Sticky" group: enable checkbox + a 4-button offset selector (shown when enabled), written via the existing `onAdvancedChange` → `updateWidgetAdvanced` merge path. All strings from `he.ts` (`...widgetAdvancedSettings.sticky*`).

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `sticky-position` 17 + `overlay-placement` 18), Hebrew/RGL/package/migration scans clean. **No schema migration, no new package.**

**Live browser QA (authenticated, 2026-06-12).** Editor opens cleanly with the new
inspector group (no runtime error; canvas intact). On a real published preview
(`/preview/x8d-widget-style-qa`, public `SectionRenderer`): a placement div's parent
is `display:contents` (it is a direct grid item), the exact CSS the renderer emits
computes to `position:sticky; top:16px; z-index:10`, and **no ancestor has a
sticky-breaking overflow** (`overflowOffenders: []`) — confirming the mechanism pins
relative to the viewport, bounded by the section, in the real public DOM.

## Deferred

- **`mode: "page"`** (pin across the whole page, not just the section). CSS sticky is
  always bounded by the containing block; spanning the page would require lifting the
  widget out of its section's grid containing block (a renderer-architecture change).
  Most "page-sticky" needs are met by the **site header** (its own composition), not a
  content-section widget — so this is low-value vs. cost.
- **`mode: "until"`** (release at a sentinel widget). Needs a client
  IntersectionObserver (`runtime/sticky.js`) — the first public-renderer JS. Deserves a
  dedicated pass with explicit JS-off degradation, not a rushed add-on.
- **Editor-canvas sticky simulation.** The editing canvas uses the grid library's
  **absolute** positioning, where `position:sticky` is meaningless, so sticky is not
  simulated live in the RGL canvas. It is authored in the inspector and verified in
  preview/publish. A faithful in-canvas simulation would need a non-RGL preview mode.

## Next
Per the recommended order, **Track L (L1 — unified insert flow)** is next after Track C.
The deferred C3 modes remain available as a focused follow-up if a real page-spanning or
until-sentinel sticky need arises (ideally benchmarked against the Chamama P3 pages first).
