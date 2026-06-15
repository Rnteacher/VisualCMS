/**
 * overlay-placement — pure stacking / overlay helpers (Phase C2).
 *
 * The canonical schema models an *overlay* widget as a normal grid placement
 * (resolved `col`/`row`/`colSpan`/`rowSpan`) tagged with `layer: "overlay"` plus
 * attachment metadata (`anchorWidgetId`, `offsetX`, `offsetY`). Overlapping grid
 * cells stack natively in CSS grid, so the public renderer only needs a stacking
 * `z-index` to lift overlays above the flow content they cover — no absolute
 * positioning, no anchor lookup at render time, no client JS.
 *
 * This module is pure (no React, no Supabase, no `server-only`, no Hebrew) so the
 * public renderer and the visual editor share the EXACT same stacking and
 * anchor→cell math. The editor recomputes an overlay's `col`/`row` from its
 * anchor + offsets via `resolveOverlayCell`; the renderer only reads the result.
 */

import type { DesignAdvanced } from "./design-style";
import type { WidgetPlacement } from "./schema";

/**
 * Default stacking order for overlay items. Flow items have an implicit auto/0
 * stacking context, so a small positive value lifts overlays above them while
 * staying well inside the validated `advanced.stacking.zIndex` bound (-10..100).
 */
export const OVERLAY_BASE_Z_INDEX = 10;

/** True if a placement is an attached overlay item (Phase C2). */
export function isOverlayPlacement(
  placement: Pick<WidgetPlacement, "layer">,
): boolean {
  return placement.layer === "overlay";
}

/**
 * Resolved stacking z-index for a placement, or `undefined` to leave it to the
 * grid's natural order.
 *
 * - Overlay items ALWAYS get a z-index (the author's `advanced.stacking.zIndex`
 *   when set, else `OVERLAY_BASE_Z_INDEX`) so they sit above flow content.
 * - Flow items get a z-index ONLY when the author explicitly set one, so legacy
 *   and default output stays byte-identical (no `z-index` emitted at all).
 */
export function resolveWidgetZIndex(
  placement: Pick<WidgetPlacement, "layer">,
  advanced: DesignAdvanced | undefined,
): number | undefined {
  const authored = advanced?.stacking?.zIndex;
  if (isOverlayPlacement(placement)) {
    return authored ?? OVERLAY_BASE_Z_INDEX;
  }
  return authored;
}

/**
 * Resolve an overlay's grid cell from its anchor's cell + offsets, clamped so the
 * overlay (width `colSpan`) stays within the `cols`-wide grid. Rows are unbounded
 * downward (the grid grows), mirroring `editor-drop.pointToGridCell`.
 *
 * The public renderer never calls this — it reads the already-resolved
 * `col`/`row`. This is the contract the editor uses to (re)compute them whenever
 * the anchor moves, the breakpoint changes, or the overlay is first attached.
 */
export function resolveOverlayCell(
  anchor: Pick<WidgetPlacement, "col" | "row">,
  offsetX: number,
  offsetY: number,
  cols: number,
  colSpan: number,
): { col: number; row: number } {
  const maxCol = Math.max(1, cols - Math.max(1, colSpan) + 1);
  const col = Math.min(Math.max(1, anchor.col + offsetX), maxCol);
  const row = Math.max(1, anchor.row + offsetY);
  return { col, row };
}
