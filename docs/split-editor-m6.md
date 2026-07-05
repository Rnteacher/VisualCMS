# Milestone 6 / #20 — Split-mode editor (draggable divider)

**Date:** 2026-06-15
**Status:** ● Shipped. **No package, no migration, no public-output change** (editor-only).

---

## What shipped

The `splitParallel` flow's left-column ratio is now set with a **draggable divider** instead of a 5-option
discrete `<select>`. Drag the handle (or use ← / → keys) to set any ratio in 30–70%; it gently snaps to the tidy
values (30/40/50/60/70) when close. The `splitParallel` canvas already renders side-by-side publicly via
`getSplitColumnsValue(doc)`, so the divider just drives that existing ratio continuously.

## Design — pure core + thin shell

- **Pure core** [`editor-split.ts`]: `clampSplitRatio` (round + clamp to 30–70), `splitRatioFromPointerX`
  (pointer over a track → left-column %), `snapSplitRatio` (pull toward `SPLIT_RATIOS` within a threshold),
  `stepSplitRatio` (keyboard arrows). Direction-agnostic (LTR track fraction). Asserted 17×.
- **Thin shell** [`SplitRatioControl.tsx`]: an `LTR` track + `role="slider"` handle; pointer drag (with capture)
  and ←/→ keys call into the pure core and emit the new ratio through the existing `onSplitRatio` callback (which
  persists via `setDocumentSplitRatio` → `normalizeSplitRatio`, so continuous integers flow through unchanged).
  Replaces the discrete picker in `PagesStrip`.

No data-model change — `flow.splitRatio` already accepts any clamped integer; this only upgrades how it's authored.

## Verification

- `editor-split.assertions.ts` (17): clamp (bounds, rounding, NaN→50), pointer→ratio (start/mid/end, offset, a
  60% position, degenerate width), snap (within/outside threshold, custom threshold, stays clamped), step (clamp
  at both bounds).
- Full sweep **126 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration/he-strings.

## Owner hand-check (visual)

The drag feel, snapping, and that the handle maps intuitively to the columns are the owner hand-check (needs the
editor in a browser; the control renders LTR so the handle fraction = left-column %).

## Milestone 6 status

- #20 split-mode editor — ✅ this slice.
- #21 L1 inline create-CPT dialog + nested-instance hosting — pending.
- #22 M3 keyframe timeline (bounded enter/exit/move compiler → CSS keyframes) — pending.
