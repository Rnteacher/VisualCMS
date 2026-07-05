# Milestone 5 / #18 — Grid density 12→24: COMPLETE

**Date:** 2026-06-16
**Status:** ● Complete end-to-end — data + public renderer + placement clamp + **editor canvas + toggle**. A page
can be switched to "fine (24)" density in the pages strip: placements rescale, the canvas edits on a 24-col grid,
and the public page renders the 24/16/8 grid. **Base-12 documents are byte-identical throughout.** **No package,
no migration.**

---

## Why staged

Flipping the grid to 24 columns is a change to the most central system in the app: the public renderer's
`grid-cols-*`, the RGL editor's column count, all clamp math, and a non-stock `grid-cols-24`. Doing that sloppily
risks subtle layout regressions everywhere. So this slice ships the **safe, asserted data-layer foundation** —
**per-document, opt-in, default-12 so every existing layout is byte-identical** — and leaves the rendering/editor
flip as its own focused follow-on (they belong together: you can't safely *render* 24 without *editing* 24).

## What shipped

- **Pure core** [`grid-density.ts`]:
  - `BASE_BREAKPOINT_COLS` (12/8/4) + `colsForBreakpoint(bp, density)` (×2 at density 24 ⇒ 24/16/8).
  - `getGridDensity(doc)` — `24` only when the marker is present, else `12` (default).
  - `rescaleDocumentDensity(doc, target)` — remaps every placement between resolutions, **cell-boundary
    preserving** (12→24: `col c → 2c-1`, `span s → 2s`; 24→12: the inverse, clamped), updates the marker, and is
    **IDEMPOTENT** (rescaling to the current density returns the SAME reference). Never mutates input.
- **Model**: `GridDocument.gridDensity?: 24` (absent ⇒ base). `normalizeGridDocument` **preserves a valid `24`
  marker and drops anything else**, so the marker round-trips through storage; legacy documents stay markerless.

## Public renderer (shipped)

The public render now honours the marker on the **top-level page grid only** (nested container grids keep base
density — they call `SectionRenderer` without the prop):
- `SectionRenderer` gains `density?: 12 | 24`; its grid container uses a `.vc-grid-dense` class (24/16/8 via
  globals.css media queries) at density 24, else the stock `grid-cols-4 md:grid-cols-8 lg:grid-cols-12`.
- `GridDocumentRenderer` computes `getGridDensity(doc)` and threads it → `GridPageRenderer` → `SectionRenderer`
  (+ `OverlaySection`). Placements are **line-based** (`grid-column: col / span n`), so only the container's
  column count changes with density — nothing else in the placement pipeline moves.
- Asserted: a dense document renders `.vc-grid-dense` (and not the 12-col classes); a base document is
  byte-identical (still `lg:grid-cols-12`, no dense class).

## Safety

Base-12 documents render **byte-identically** (unchanged classes). No document is at density 24 yet (no toggle
UI, `rescaleDocumentDensity` uncalled), so the dense path is exercised only by assertions today — correct and
ready, with zero effect on existing pages.

## Placement clamp (shipped)

`updateWidgetPlacement` (the editor's per-edit clamp) gained an optional `density` (default 12). The desktop
column cap (`Math.min(12, …)` / `col+colSpan-1 ≤ 12`) becomes `maxCols = density === 24 ? 24 : 12` — so at base
density it's **byte-identical** (the historical 12 cap), and at dense density a placement may reach column 24.
(Density lifts the column cap only; `colSpan` stays bounded by the widget's registry `maxColSpan`.) Asserted: base
caps the column within 12, dense allows column 13, and omitting `density` equals base 12.

## Editor canvas + toggle (shipped)

- **Toggle** — `PagesStrip` gains a density `<select>` (Regular 12 / Fine 24) → `usePageEditorState.setGridDensity`
  → `envSetGridDensity(env, layout, target)` (syncs the active layout, then `rescaleDocumentDensity`) → reloaded
  via the **existing, tested `loadCanvas`** machinery (the same path canvas-add/switch use), so the active
  canvas's rescaled placements re-seed the editor + history. Asserted in `editor-document.assertions.ts`
  (marker set, placements rescaled 4→8, toggle-back restores, current edits synced before rescale).
- **Canvas** — `density` threads `DesignUnitVisualEditor` (pages only) → `GridVisualEditor` → `GridVisualSectionEditor`;
  the RGL column count is now `colsForBreakpoint(activeBreakpoint, density)`, and the drop math already uses that
  `cols`. The placement clamp gets `density` too.

The 24-col canvas **drag/resize feel** is the owner hand-check (not assertable); everything else — rescale, marker
round-trip, public render, clamp, env transform — is asserted, and **base-12 stays byte-identical**.

## Verification

- `grid-density.assertions.ts` (26) + `editor-document.assertions.ts` (envSetGridDensity) — rescale, marker
  round-trip, public-render wiring, clamp, and the editor envelope transform.
- Full sweep **133 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · RGL clean · Hebrew = `he.ts`
  only · no package/migration.

## Milestone 5 status
- #16 ✅ · #17 ✅ · #19 ✅ · **#18 — data foundation + public renderer ◐** (editor-canvas + toggle deferred).
