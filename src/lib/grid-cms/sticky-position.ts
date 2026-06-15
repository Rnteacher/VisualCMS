/**
 * sticky-position — pure sticky-positioning helper (Phase C3).
 *
 * Maps a widget's `advanced.sticky` to the CSS the public renderer applies to the
 * widget's grid-cell wrapper. The MVP mode `"section"` is plain
 * `position: sticky; top: <offset>` — native CSS sticky on a grid item is
 * naturally bounded by its grid container (≈ the section), so the widget pins to
 * the scroll top and releases when its section scrolls past. Zero client JS; with
 * JS or sticky unsupported it degrades to ordinary flow.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew. Shared so the editor
 * canvas can simulate the exact same sticky CSS as the public output.
 */

import type { CSSProperties } from "react";
import type { DesignAdvanced, DesignStickyOffset } from "./design-style";

/** Top offset (rem) applied while a sticky widget is pinned, per token. */
export const STICKY_OFFSET_REM: Record<DesignStickyOffset, number> = {
  none: 0,
  sm: 0.5,
  md: 1,
  lg: 2,
};

/**
 * Default stacking order for a pinned sticky widget that has no authored
 * `advanced.stacking.zIndex`. Sits above flow content it scrolls over, but below
 * overlay items (`OVERLAY_BASE_Z_INDEX = 10`) so an overlay attached to a sticky
 * widget still renders on top.
 */
export const STICKY_BASE_Z_INDEX = 5;

/**
 * Resolved sticky CSS for a widget, or `undefined` when it is not sticky.
 * Returns only `position` + `top`; stacking is folded into the renderer's single
 * z-index decision (see `SectionRenderer`) so an authored z-index always wins.
 */
export function resolveStickyStyle(
  advanced: DesignAdvanced | undefined,
): Pick<CSSProperties, "position" | "top"> | undefined {
  const sticky = advanced?.sticky;
  if (!sticky || sticky.mode !== "section") return undefined;

  const rem = STICKY_OFFSET_REM[sticky.offset ?? "none"];
  return { position: "sticky", top: `${rem}rem` };
}

/** True when the widget has an active sticky mode (Phase C3). */
export function isStickyWidget(advanced: DesignAdvanced | undefined): boolean {
  return advanced?.sticky?.mode === "section";
}
