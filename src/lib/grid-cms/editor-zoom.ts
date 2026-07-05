/**
 * editor-zoom.ts — pure zoom/viewport math for the E3 editor zoom engine.
 *
 * Continuous zoom (percent) with clamping, stepping, and a fit-to-width
 * computation. No React, no DOM — the editor reads measured pixel widths and
 * applies `zoomScale()` as a CSS `scale()`; this module owns the numbers so the
 * behaviour (bounds, fit) is assertable.
 */

export const ZOOM_MIN = 25;
export const ZOOM_MAX = 200;
export const ZOOM_STEP = 10;
export const ZOOM_DEFAULT = 100;

/** Clamp to [ZOOM_MIN, ZOOM_MAX] and round to an integer percent. */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return ZOOM_DEFAULT;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom)));
}

/** Step the zoom up/down by `step`, clamped. Input is normalised first. */
export function zoomIn(zoom: number, step: number = ZOOM_STEP): number {
  return clampZoom(clampZoom(zoom) + Math.abs(step));
}
export function zoomOut(zoom: number, step: number = ZOOM_STEP): number {
  return clampZoom(clampZoom(zoom) - Math.abs(step));
}

export function canZoomIn(zoom: number): boolean {
  return clampZoom(zoom) < ZOOM_MAX;
}
export function canZoomOut(zoom: number): boolean {
  return clampZoom(zoom) > ZOOM_MIN;
}

/**
 * Zoom percent that fits `contentWidthPx` into `viewportWidthPx` (minus optional
 * padding). Never returns above 100 — fit only shrinks oversized content; it
 * doesn't blow small content up. Degenerate inputs → ZOOM_DEFAULT.
 */
export function computeFitZoom(
  contentWidthPx: number,
  viewportWidthPx: number,
  paddingPx: number = 0,
): number {
  if (
    !Number.isFinite(contentWidthPx) ||
    !Number.isFinite(viewportWidthPx) ||
    contentWidthPx <= 0 ||
    viewportWidthPx <= 0
  ) {
    return ZOOM_DEFAULT;
  }
  const usable = Math.max(1, viewportWidthPx - Math.max(0, paddingPx));
  const pct = (usable / contentWidthPx) * 100;
  return clampZoom(Math.min(ZOOM_DEFAULT, pct));
}

/** CSS scale factor (e.g. 75 → 0.75) for the clamped zoom. */
export function zoomScale(zoom: number): number {
  return clampZoom(zoom) / 100;
}

/** Display label, e.g. "75%". */
export function formatZoom(zoom: number): string {
  return `${clampZoom(zoom)}%`;
}
