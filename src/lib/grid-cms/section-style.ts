import type { GridSectionSettings } from "@/lib/grid-cms/schema";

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
  muted: "bg-neutral-50",
  dark: "bg-neutral-950 text-white",
  brand: "bg-emerald-950 text-white",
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
