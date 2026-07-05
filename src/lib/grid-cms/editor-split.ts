/**
 * editor-split.ts — pure math for the M6 split-mode editor's draggable divider.
 *
 * `flow.splitParallel` lays two canvases side-by-side; the left-column width is a
 * percentage (`flow.splitRatio`, clamped 30–70). The discrete picker becomes a
 * draggable divider — this module owns the pointer→ratio math + snapping so the
 * behaviour is assertable; the React handle is the thin, owner-verified shell.
 *
 * Direction-agnostic (LTR fraction of the track); the component flips for RTL.
 * No React, no DOM.
 */

import { SPLIT_RATIO_MIN, SPLIT_RATIO_MAX, SPLIT_RATIOS } from "./document-model";

/** Clamp to [SPLIT_RATIO_MIN, SPLIT_RATIO_MAX] and round to an integer percent. */
export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 50;
  return Math.min(SPLIT_RATIO_MAX, Math.max(SPLIT_RATIO_MIN, Math.round(ratio)));
}

/**
 * Left-column ratio (%) for a pointer at `pointerX` over a track spanning
 * `[trackLeft, trackLeft + trackWidth]`. Clamped. Degenerate width → 50.
 */
export function splitRatioFromPointerX(
  pointerX: number,
  trackLeft: number,
  trackWidth: number,
): number {
  if (!Number.isFinite(trackWidth) || trackWidth <= 0) return 50;
  const fraction = (pointerX - trackLeft) / trackWidth;
  return clampSplitRatio(fraction * 100);
}

/**
 * Snap a ratio to the nearest "tidy" discrete ratio (`SPLIT_RATIOS`) when within
 * `threshold` percent; otherwise keep the (clamped) continuous value. Gives the
 * drag a gentle pull toward 30/40/50/60/70 without forcing it.
 */
export function snapSplitRatio(ratio: number, threshold: number = 2): number {
  const r = clampSplitRatio(ratio);
  let best = r;
  let bestDelta = Infinity;
  for (const target of SPLIT_RATIOS) {
    const delta = Math.abs(target - r);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = target;
    }
  }
  return bestDelta <= threshold ? best : r;
}

/** Step the ratio by `delta` (keyboard arrows), clamped. */
export function stepSplitRatio(ratio: number, delta: number): number {
  return clampSplitRatio(clampSplitRatio(ratio) + delta);
}
