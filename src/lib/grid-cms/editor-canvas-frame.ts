/**
 * editor-canvas-frame — Phase X7C
 *
 * Pure resolver that turns a `DesignUnitCanvasProfile` (from
 * `design-unit-profiles.ts`) into the concrete editor-canvas framing values the
 * visual editor uses: an effective max-width cap, a minimum editable height,
 * and whether to draw device-mock chrome for the active breakpoint.
 *
 * This is the single source of truth that makes the editor canvas *driven by the
 * profile* rather than by page/component-specific hardcoding. It is pure (no
 * React, no DB, no editor imports) and fully testable.
 *
 * All numeric inputs come from source-code profile config — never from user/DB
 * input — so emitting them as numeric inline styles in the editor is safe.
 */

import type { BreakpointName } from "./schema";
import type { DesignUnitCanvasProfile } from "./design-unit-profiles";

/**
 * Editor device viewport caps (px) per breakpoint. `desktop = null` means no
 * device viewport cap (the page-full default fills the workspace). These mirror
 * the historical `BREAKPOINT_MAX_WIDTH_PX` used by the canvas before X7C.
 */
const DEVICE_VIEWPORT_CAP_PX: Record<BreakpointName, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 390,
};

/** Safe fallback profile (page-full) for missing/malformed input. */
const PAGE_FULL_FALLBACK: DesignUnitCanvasProfile = {
  id: "page-full",
  labelKey: "page",
  description: "Full page canvas (fallback).",
  frame: "device-frames",
  defaultBreakpoint: "desktop",
  allowedBreakpoints: ["desktop", "tablet", "mobile"],
  suggestedMaxWidthPx: null,
  suggestedMinHeightPx: null,
};

export type EditorCanvasFrame = {
  /** Effective max-width cap (px) for the active breakpoint; null = unconstrained. */
  maxWidthPx: number | null;
  /** Minimum editable height (px) for this profile; 0 = none. */
  minHeightPx: number;
  /**
   * Whether to draw the device-mock chrome (rounded frame + ring + dots bar).
   * True only when the active breakpoint is a device viewport (tablet/mobile),
   * independent of the profile width cap — so a capped desktop component canvas
   * stays a clean framed surface, not a fake device.
   */
  showDeviceChrome: boolean;
  /** "device-frames" today; "flow" reserved for future flow-style units. */
  frame: "device-frames" | "flow";
  /** Canvas label key → resolved to Hebrew in the UI layer. */
  labelKey: string;
  defaultBreakpoint: BreakpointName;
  allowedBreakpoints: BreakpointName[];
};

function isValidCanvas(
  value: DesignUnitCanvasProfile | null | undefined,
): value is DesignUnitCanvasProfile {
  return (
    !!value &&
    typeof value === "object" &&
    typeof value.labelKey === "string" &&
    Array.isArray(value.allowedBreakpoints) &&
    value.allowedBreakpoints.length > 0
  );
}

/** Smaller of two caps; null means "no cap" on that side. */
function combineCaps(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

function positiveOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

/**
 * Resolves the editor canvas frame for a profile canvas at the active
 * breakpoint. Pure: returns a fresh object; never mutates input. Falls back to
 * page-full for missing/malformed canvas profiles.
 */
export function resolveEditorCanvasFrame(
  canvas: DesignUnitCanvasProfile | null | undefined,
  activeBreakpoint: BreakpointName,
): EditorCanvasFrame {
  const safe = isValidCanvas(canvas) ? canvas : PAGE_FULL_FALLBACK;
  const deviceCap = DEVICE_VIEWPORT_CAP_PX[activeBreakpoint] ?? null;
  const profileCap = positiveOrNull(safe.suggestedMaxWidthPx);

  return {
    maxWidthPx: combineCaps(deviceCap, profileCap),
    minHeightPx: positiveOrNull(safe.suggestedMinHeightPx) ?? 0,
    showDeviceChrome: deviceCap !== null,
    frame: safe.frame === "flow" ? "flow" : "device-frames",
    labelKey: safe.labelKey,
    defaultBreakpoint: safe.defaultBreakpoint,
    allowedBreakpoints: [...safe.allowedBreakpoints],
  };
}
