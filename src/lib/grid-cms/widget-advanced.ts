/**
 * Pure helper functions for widget Advanced controls (X8F).
 *
 * Follows the same discipline as widget-style.ts:
 *   - No React, no DOM dependencies.
 *   - No mutation of input objects.
 *   - Defensive for undefined/malformed values.
 *   - Token-first: produces only static, Tailwind-safe class strings.
 */

import type { BreakpointName, WidgetInstance } from "./schema";
import type { DesignAdvanced, DesignVisibility } from "./design-style";

// ---------------------------------------------------------------------------
// Breakpoint visibility helpers
// ---------------------------------------------------------------------------

/**
 * Returns true when the widget should be hidden at the given breakpoint
 * according to its `advanced.visibility` settings.
 *
 * Defensive: returns false for any unexpected input (no widget, no advanced,
 * no visibility, non-boolean values).
 */
export function isWidgetHiddenOnBreakpoint(
  widget: WidgetInstance,
  breakpoint: BreakpointName,
): boolean {
  const visibility = widget.advanced?.visibility;
  if (!visibility || typeof visibility !== "object") return false;

  switch (breakpoint) {
    case "desktop":
      return visibility.hideDesktop === true;
    case "tablet":
      return visibility.hideTablet === true;
    case "mobile":
      return visibility.hideMobile === true;
    default:
      return false;
  }
}

/**
 * Returns the CSS class to use for each responsive copy of a widget in the
 * public renderer, taking visibility settings into account.
 *
 * The public renderer renders three copies per widget:
 *   - mobile copy: normally "block md:hidden"
 *   - tablet copy: normally "hidden md:block lg:hidden"
 *   - desktop copy: normally "hidden lg:block"
 *
 * When a breakpoint is hidden, the entire copy is replaced with "hidden" to
 * prevent that copy from ever being shown. The result is a static string
 * (no dynamic class interpolation — Tailwind-purge safe).
 */
export function getPublicBreakpointClass(
  breakpoint: BreakpointName,
  visibility?: DesignVisibility,
): string {
  switch (breakpoint) {
    case "mobile":
      return visibility?.hideMobile === true ? "hidden" : "block md:hidden";
    case "tablet":
      return visibility?.hideTablet === true
        ? "hidden"
        : "hidden md:block lg:hidden";
    case "desktop":
      return visibility?.hideDesktop === true ? "hidden" : "hidden lg:block";
    default:
      return "";
  }
}

// ---------------------------------------------------------------------------
// Advanced update helper
// ---------------------------------------------------------------------------

/**
 * Merges a partial `DesignAdvanced` update into an existing advanced object.
 * Returns `undefined` when the result would be an empty object (all fields
 * undefined), keeping the widget's `advanced` property absent when unused.
 *
 * Does not mutate inputs.
 */
export function mergeWidgetAdvanced(
  current: DesignAdvanced | undefined,
  update: Partial<DesignAdvanced>,
): DesignAdvanced | undefined {
  const merged: DesignAdvanced = { ...(current ?? {}), ...update };

  // Remove any explicitly-undefined keys from the merge so emptyToUndefined
  // works correctly.
  for (const key of Object.keys(merged) as (keyof DesignAdvanced)[]) {
    if (merged[key] === undefined) {
      delete merged[key];
    }
  }

  return Object.keys(merged).length > 0 ? merged : undefined;
}
