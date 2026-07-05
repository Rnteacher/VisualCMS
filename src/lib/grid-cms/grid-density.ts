/**
 * grid-density.ts — C1b grid density (M5 #18). The grid has a base resolution of
 * 12/8/4 columns (desktop/tablet/mobile); a document may opt into DOUBLE density
 * (24/16/8) for finer placement. Pure, per-document, OPT-IN: a document with no
 * `gridDensity` marker stays at the base resolution, so existing layouts render
 * byte-identically.
 *
 * `rescaleDocumentDensity` maps placements between resolutions, preserving cell
 * boundaries, and is IDEMPOTENT via the marker (re-running to the same density is
 * a no-op). No React, no DOM — assertable.
 */

import type { BreakpointName, WidgetPlacement, GridSection } from "./schema";
import type { GridDocument } from "./document-model";

/** Base columns per breakpoint at density ×1. */
export const BASE_BREAKPOINT_COLS: Record<BreakpointName, number> = {
  desktop: 12,
  tablet: 8,
  mobile: 4,
};

/** The marker value stored on a document at double density (desktop columns). */
export const DENSE_DESKTOP_COLS = 24;

/** A document's effective density marker (desktop columns): 12 (default) or 24. */
export function getGridDensity(doc: { gridDensity?: unknown } | null | undefined): 12 | 24 {
  return doc?.gridDensity === DENSE_DESKTOP_COLS ? 24 : 12;
}

/** Columns for a breakpoint at the given density (×2 when dense). */
export function colsForBreakpoint(breakpoint: BreakpointName, density: 12 | 24): number {
  return BASE_BREAKPOINT_COLS[breakpoint] * (density === 24 ? 2 : 1);
}

/** Map one placement's col/colSpan by an integer doubling factor (2 = denser, halving handled separately). */
function scalePlacementUp(p: WidgetPlacement): WidgetPlacement {
  // Cell-boundary-preserving: col c in N cols → 2c-1 in 2N cols; span s → 2s.
  return { ...p, col: 2 * p.col - 1, colSpan: 2 * p.colSpan };
}

function scalePlacementDown(p: WidgetPlacement): WidgetPlacement {
  const col = Math.floor((p.col - 1) / 2) + 1;
  const colSpan = Math.max(1, Math.round(p.colSpan / 2));
  return { ...p, col, colSpan };
}

function mapSectionPlacements(
  section: GridSection,
  fn: (p: WidgetPlacement) => WidgetPlacement,
): GridSection {
  const layouts: GridSection["layouts"] = {};
  for (const [bp, placements] of Object.entries(section.layouts)) {
    layouts[bp as keyof GridSection["layouts"]] = (placements ?? []).map(fn);
  }
  return { ...section, layouts };
}

/**
 * Rescale a document to a target density (12 or 24), remapping every placement in
 * every canvas/section and updating the marker. Idempotent: rescaling to the
 * current density returns the SAME document reference. Pure.
 */
export function rescaleDocumentDensity(doc: GridDocument, target: 12 | 24): GridDocument {
  const current = getGridDensity(doc);
  if (current === target) return doc;

  const fn = target === 24 ? scalePlacementUp : scalePlacementDown;
  const canvases = doc.canvases.map((canvas) => ({
    ...canvas,
    sections: canvas.sections.map((s) => mapSectionPlacements(s, fn)),
  }));

  const next: GridDocument = { ...doc, canvases };
  if (target === 24) next.gridDensity = DENSE_DESKTOP_COLS;
  else delete next.gridDensity;
  return next;
}
