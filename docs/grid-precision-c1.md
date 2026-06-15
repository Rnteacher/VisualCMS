# Grid Precision & Exact-Drop — Phase C1

**Phase:** C1 (Master Implementation Plan Track C) · **Date:** 2026-06-12
**Status:** **C1a (exact-drop placement) complete.** **C1b (grid density doubling) deferred** — design + rationale below.

The plan's C1 bundled two changes of very different risk. Investigation of the
real grid model split them:

## Current grid model (as found)
- **Columns:** desktop 12 / tablet 8 / mobile 4. Source of truth for placement
  clamping = `responsive-placement.ts` (`breakpointColumns`); editor mirrors it
  via `getBreakpointColumnCount` (editor-utils) and `BREAKPOINT_COLS`
  (GridVisualSectionEditor).
- **Public positioning:** `SectionRenderer` renders the grid **container** with
  Tailwind `grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12`, but positions each
  widget with **inline `gridColumn`/`gridRow` styles** — so per-widget placement
  already supports *any* column number; only the container's `grid-cols-N` class
  is Tailwind-bound. Same pattern in `ComponentInstanceWidget`.
- **Editor grid library:** `react-grid-layout@2.2.3` — a modern ESM rewrite
  (`GridLayout` + `/core` `noOverlapCompactor`; non-standard `gridConfig` /
  `dragConfig` / `resizeConfig` props). Column width / position formula
  (`calcGridColWidth`, `calcXY`) is exported from `/core`.
- **Drop today:** the palette uses HTML5 drag-and-drop; `handleDrop` → `onAddWidget(type)`
  → `addWidgetToTargetSection` places the new widget at `getNextRowForPlacements`
  = **appended below the last widget** (not at the cursor).

---

## C1a — exact-drop placement ✅ (shipped)

New widgets dropped from the palette now land in the **grid cell under the
cursor** (at the active breakpoint), with the editor's compactor reflowing
neighbours — instead of always appending at the bottom.

- **Pure math (`src/lib/grid-cms/editor-drop.ts`)** — `calcGridColWidth` +
  `pointToGridCell`, reproducing the grid library's own `calcGridColWidth` /
  `calcXY` formula so the dropped cell is **identical to where the library would
  place it** (correct by construction; the library is never imported here, so
  the file stays outside the editor-only boundary). 14 assertions
  (`editor-drop.assertions.ts`): col/row mapping, rounding, clamping, mobile
  metrics, padding.
- **Placement (`editor-utils.addWidgetToTargetSection`)** — optional
  `dropCell?: WidgetDropCell` ({ breakpoint, col, row }). The dropped breakpoint
  lands at the cell (clamped to its column count via the existing
  `getBreakpointColumnCount`); the other breakpoints keep their default stacked
  placement. Absent ⇒ byte-identical legacy "append" behaviour (new assertions
  in `editor-utils.assertions.ts`).
- **Wiring** — `GridVisualSectionEditor.handleDrop` measures the live
  `.react-grid-layout` rect (reusing `rglInnerRef`), builds `GridPositionParams`
  from `cols` + `canvasWidth` + `getEditorGridMetrics`, computes the cell, and
  threads `dropCell` through `onAddWidget` → `GridVisualEditor` → the hook's
  `addWidget(type, sectionId, dropCell)`. Empty sections (no grid yet) fall back
  to append.
- **No schema, no migration, no renderer change, no package.** Failure mode is
  mild and non-destructive (at worst an off-by-one cell for *new* drops; no
  existing data touched).

### C1a validation
typegen ✓, tsc ✓, build ✓, 66 assertion suites ✓ (new `editor-drop`), Hebrew
clean, RGL boundary clean (only `GridVisualSectionEditor.tsx`), package/migration
clean.

---

## C1b — grid density doubling (12→24) ⏸ DEFERRED

**Why deferred:** unlike C1a, this rescales the coordinate system of **all
stored layouts** and must keep editor + public in perfect lockstep, or every
existing page/component renders visibly wrong. It is a migration-class change
that deserves its own dedicated, carefully-staged phase.

### Design (for the dedicated phase)
1. **Columns → 24/16/8**, **row height halved** (double vertical granularity).
   Consolidate the column counts into ONE `grid-density.ts` (today they live in
   `responsive-placement.ts` + `getBreakpointColumnCount` + editor `BREAKPOINT_COLS`).
2. **Renderer container:** `SectionRenderer` + `ComponentInstanceWidget` swap the
   Tailwind `grid-cols-4 md:grid-cols-8 lg:grid-cols-12` for arbitrary-value
   grids `grid-cols-[repeat(8,…)] md:grid-cols-[repeat(16,…)] lg:grid-cols-[repeat(24,…)]`
   (Tailwind v4 supports these). Per-widget inline `gridColumn`/`gridRow` already
   handle any number — no change there.
3. **Idempotent ×2 normalizer** (pure + exhaustive assertions): `col→2·col−1`,
   `colSpan→2·colSpan`, `row→2·row−1`, `rowSpan→2·rowSpan` — lossless, preserves
   the exact visual layout. Editor `getEditorGridMetrics` halves row height;
   `defaults.ts` registry spans double.
4. **Idempotence marker — the crux risk.** Page layouts can carry a doc-level
   `gridDensity` field, but **`reusable_components` store bare `GridSection[]`**
   (no doc wrapper), as do nested container panels (tabs/accordion) and CardsGrid
   cards — so there is no single doc field to mark. Options:
   (a) per-`GridSection.settings.gridDensity` flag; (b) a **one-time DB
   normalization script** that scales every existing row once and is never re-run
   (cleanest — no permanent load-time scaling); (c) load-time scaling keyed by a
   marker. Recommendation: **(b) one-time migration script** + writers emit the
   new density, avoiding fragile repeated normalization across the preview /
   component-resolve / editor-load / nested-render paths.
5. **Parity assertion:** editor column count === renderer column count from the
   single `grid-density` source, at every breakpoint.

**Benchmark before doing C1b:** confirm the finer grid is actually needed for the
Chamama pages (P3) — if 12/8/4 already places everything cleanly, C1b can stay
deferred indefinitely in favour of higher-value phases.

## Next
Per the recommended order, **C2** (overlay layer / attachments / z-index) is next.
C1b remains available as a dedicated phase when finer placement is required.
