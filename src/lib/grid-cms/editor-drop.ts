/**
 * editor-drop — pure pointer→grid-cell math for exact-drop placement (Phase C1a).
 *
 * Mirrors the RGL grid library's own `calcGridColWidth` / `calcXY` so a widget
 * dropped from the palette lands in the SAME cell the grid would compute —
 * correct by construction, no reliance on the library's external-drop API.
 * (Pure module — the grid library is NEVER imported here, only its formula is
 * reproduced; this file stays outside the editor-only library boundary.)
 *
 * RGL formula (from the library core):
 *   colWidth = (containerWidth − marginX·(cols−1) − paddingX·2) / cols
 *   x = round((left − paddingX) / (colWidth + marginX))
 *   y = round((top − paddingY) / (rowHeight + marginY))
 * x/y are 0-based grid units; the canonical schema is 1-based, so we add 1.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew. The editor builds
 * `GridPositionParams` from its live `cols` / canvas width / per-breakpoint
 * metrics and calls `pointToGridCell` with the drop offset.
 */

export type GridPositionParams = {
  /** The grid container's rendered width in px (RGL `width`). */
  containerWidth: number;
  /** Column count at the active breakpoint. */
  cols: number;
  /** Row height in px. */
  rowHeight: number;
  /** Horizontal margin between cells in px (RGL `margin[0]`). */
  marginX: number;
  /** Vertical margin between cells in px (RGL `margin[1]`). */
  marginY: number;
  /** Horizontal container padding in px (RGL `containerPadding[0]`). */
  paddingX: number;
  /** Vertical container padding in px (RGL `containerPadding[1]`). */
  paddingY: number;
};

/** Pixel width of a single column. Mirrors RGL's `calcGridColWidth`. */
export function calcGridColWidth(params: GridPositionParams): number {
  const usable =
    params.containerWidth -
    params.marginX * (params.cols - 1) -
    params.paddingX * 2;
  return params.cols > 0 ? usable / params.cols : 0;
}

/**
 * Converts a pointer offset (px, relative to the grid container's top-left) into
 * a 1-based `{ col, row }` cell, clamped so a `colSpan`-wide widget fits.
 *
 * `offsetLeftPx` is the LTR distance from the grid's left edge (the grid renders
 * LTR in both editor and public output, matching SectionRenderer's `dir="ltr"`).
 */
export function pointToGridCell(
  params: GridPositionParams,
  offsetLeftPx: number,
  offsetTopPx: number,
  colSpan: number,
  rowSpan: number,
): { col: number; row: number } {
  void rowSpan; // rows are unbounded downward; rowSpan does not constrain the row.
  const colWidth = calcGridColWidth(params);
  const denomX = colWidth + params.marginX;
  const denomY = params.rowHeight + params.marginY;

  let x =
    denomX > 0 ? Math.round((offsetLeftPx - params.paddingX) / denomX) : 0;
  let y =
    denomY > 0 ? Math.round((offsetTopPx - params.paddingY) / denomY) : 0;

  // Clamp x so the widget stays within the grid; y is unbounded below.
  const maxX = Math.max(0, params.cols - Math.max(1, colSpan));
  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, y);

  return { col: x + 1, row: y + 1 };
}
