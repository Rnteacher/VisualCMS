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
import type { GridSection } from "./schema";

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

/** True when the widget has an active sticky mode (section CSS-sticky, until, or page). */
export function isStickyWidget(advanced: DesignAdvanced | undefined): boolean {
  const mode = advanced?.sticky?.mode;
  return mode === "section" || mode === "until" || mode === "page";
}

/** True when the widget uses the `until` mode (runtime-driven, Milestone 1). */
export function hasUntilSticky(advanced: DesignAdvanced | undefined): boolean {
  return advanced?.sticky?.mode === "until" && Boolean(advanced.sticky.untilId);
}

/** True when the widget uses the `page` mode (runtime-driven, Milestone 4). */
export function hasPageSticky(advanced: DesignAdvanced | undefined): boolean {
  return advanced?.sticky?.mode === "page";
}

/** True when the widget needs `runtime/sticky.js` (until or page mode). */
export function hasRuntimeSticky(advanced: DesignAdvanced | undefined): boolean {
  return hasUntilSticky(advanced) || hasPageSticky(advanced);
}

/**
 * `data-sticky-until` + `data-sticky-offset` for an `until` widget, else
 * `undefined`. The renderer emits NO inline sticky CSS for `until` (JS-off ⇒ plain
 * flow); `runtime/sticky.js` reads these and pins the cell with a placeholder.
 */
export function getStickyUntilDataAttributes(
  advanced: DesignAdvanced | undefined,
): Record<string, string> | undefined {
  const sticky = advanced?.sticky;
  if (!sticky || sticky.mode !== "until" || !sticky.untilId) return undefined;
  return {
    "data-sticky-until": sticky.untilId,
    "data-sticky-offset": String(STICKY_OFFSET_REM[sticky.offset ?? "none"]),
  };
}

/**
 * `data-sticky-page` + `data-sticky-offset` for a `page` widget, else `undefined`.
 * Like `until`, the renderer emits NO inline sticky CSS (JS-off ⇒ plain flow);
 * `runtime/sticky.js` pins the cell with a placeholder and never releases it
 * (no sentinel), so it stays for the whole page.
 */
export function getStickyPageDataAttributes(
  advanced: DesignAdvanced | undefined,
): Record<string, string> | undefined {
  const sticky = advanced?.sticky;
  if (!sticky || sticky.mode !== "page") return undefined;
  return {
    "data-sticky-page": "1",
    "data-sticky-offset": String(STICKY_OFFSET_REM[sticky.offset ?? "none"]),
  };
}

/**
 * Deep scan: does any widget (incl. nested container panels / cardsGrid cards) use
 * `until` sticky? The public renderer loads `runtime/sticky.js` only when true.
 * Pure; never throws.
 */
export function sectionsNeedStickyRuntime(
  sections: readonly GridSection[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    const widgets = section?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      if (hasRuntimeSticky(widget.advanced)) return true;
      const props = widget.props as { panels?: unknown; cards?: unknown } | undefined;
      for (const group of [props?.panels, props?.cards]) {
        if (Array.isArray(group)) {
          for (const item of group) {
            const ss = (item as { sections?: unknown })?.sections;
            if (Array.isArray(ss) && sectionsNeedStickyRuntime(ss as GridSection[])) return true;
          }
        }
      }
    }
  }
  return false;
}
