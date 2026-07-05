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

## M1 follow-up — `until` mode shipped (2026-06-15)

The deferred `until` mode shipped as Milestone 1.2 — pin a widget **across sections** until a sentinel element
(referenced by id, e.g. a downstream section anchor) reaches the top.

- **Model:** `DesignStickyMode` += `"until"`; `sticky.untilId?` (reuses the anchor-id sanitizer). `normalizeSticky`
  requires a sentinel id for `until` (drops it otherwise, fail-safe); `validateSticky` enforces untilId on `until`
  and forbids it on `section`.
- **Render:** `until` emits **NO inline sticky CSS** — JS-off ⇒ plain flow (the accepted degradation). Instead the
  placement cell carries `data-sticky-until="<id>"` + `data-sticky-offset="<rem>"`. `isStickyWidget` now covers
  `until` (so the pinned cell still gets the sticky z-index decision).
- **Runtime (first public sticky JS):** new gated `public/runtime/sticky.js` — bails on `prefers-reduced-motion`;
  on scroll (rAF) it pins the cell via `position: fixed; top: offset` with a same-size **placeholder** holding its
  place (no reflow), `left`/`width` frozen to its in-flow rect, and **releases when the sentinel
  (`getElementById(untilId)`) reaches the pinned band.** Gated by `sectionsNeedStickyRuntime` (deep-scans nested
  container panels/cards) → load-free for pages without `until`.
- **Authoring:** the Sticky group gains a mode select (section/until) + a sentinel-id input; `he.ts` `stickyMode*`.
- **Verification:** `sticky-position.assertions.ts` extended (until model/normalize/validate, data attrs, runtime
  gate top-level+nested, runtime contract). The pin *visual* is the owner hand-check (needs a browser + scroll).
  **No migration, no package.** **`page` mode shipped 2026-06-15 (Milestone 4)** — see `docs/page-sticky-mode-m4.md`.
