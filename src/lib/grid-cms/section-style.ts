import type { GridSectionSettings } from "@/lib/grid-cms/schema";

type CssVariableStyle = Record<string, string>;

const maxWidthClasses: Record<GridSectionSettings["maxWidth"], string> = {
  narrow: "max-w-3xl",
  normal: "max-w-5xl",
  wide: "max-w-7xl",
  full: "max-w-none",
};

/**
 * Pixel equivalents of the Tailwind max-w-* classes used above, computed at
 * the default 16px root font size. The public renderer uses the Tailwind
 * classes; the visual editor needs a numeric value so it can apply the same
 * cap as an inline maxWidth on the measured editable surface. Keeping both
 * mappings in this file makes this the single source of truth for the
 * editor/renderer parity contract.
 */
const maxWidthPxValues: Record<GridSectionSettings["maxWidth"], number | null> =
  {
    narrow: 768, // max-w-3xl = 48rem
    normal: 1024, // max-w-5xl = 64rem
    wide: 1280, // max-w-7xl = 80rem
    full: null, // max-w-none — unconstrained
  };

const paddingYClasses: Record<GridSectionSettings["paddingY"], string> = {
  none: "py-0",
  sm: "py-6",
  md: "py-10",
  lg: "py-16",
  xl: "py-24",
};

const backgroundClasses: Record<GridSectionSettings["background"], string> = {
  default: "bg-transparent",
  muted: "",
  dark: "bg-neutral-950 text-white",
  brand: "text-white",
};

const backgroundStyles: Record<
  GridSectionSettings["background"],
  CssVariableStyle | undefined
> = {
  default: undefined,
  muted: {
    backgroundColor: "var(--cms-color-surface, #ffffff)",
    color: "var(--cms-color-text, #0f172a)",
  },
  dark: undefined,
  brand: {
    backgroundColor: "var(--cms-color-secondary, #0f766e)",
    color: "var(--cms-color-surface, #ffffff)",
  },
};

export function getSectionMaxWidthClass(
  maxWidth: GridSectionSettings["maxWidth"],
) {
  return maxWidthClasses[maxWidth];
}

export function getSectionMaxWidthPx(
  maxWidth: GridSectionSettings["maxWidth"],
): number | null {
  return maxWidthPxValues[maxWidth];
}

/**
 * Resolve the effective editable-surface max-width in pixels for the visual
 * editor. Returns the smaller of two caps:
 *
 *   1. `breakpointFramePx` — the device viewport cap for the active breakpoint
 *      (null on desktop = unconstrained).
 *   2. `getSectionMaxWidthPx(maxWidth)` — the section's configured max-width
 *      token (null for "full" = unconstrained).
 *
 * If both are null the surface is unconstrained (returns null).
 *
 * This is the single source of truth used by both `GridVisualSectionEditor`
 * (inner RGL editable surface) and `GridVisualEditor` (per-section card
 * centering wrapper) so the two always agree on the effective width.
 */
export function resolveEditableSurfaceMaxWidthPx(
  maxWidth: GridSectionSettings["maxWidth"],
  breakpointFramePx: number | null,
): number | null {
  const sectionMaxWidthPx = getSectionMaxWidthPx(maxWidth);
  if (breakpointFramePx === null && sectionMaxWidthPx === null) return null;
  if (breakpointFramePx === null) return sectionMaxWidthPx;
  if (sectionMaxWidthPx === null) return breakpointFramePx;
  return Math.min(breakpointFramePx, sectionMaxWidthPx);
}

export function getSectionPaddingYClass(
  paddingY: GridSectionSettings["paddingY"],
) {
  return paddingYClasses[paddingY];
}

export function getSectionBackgroundClass(
  background: GridSectionSettings["background"],
) {
  return backgroundClasses[background];
}

export function getSectionBackgroundStyle(
  background: GridSectionSettings["background"],
) {
  return backgroundStyles[background];
}
