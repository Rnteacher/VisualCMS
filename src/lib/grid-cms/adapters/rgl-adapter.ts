import type { BreakpointName, GridSection, WidgetPlacement } from "../schema";
import type {
  RglAdapterContract,
  RglLayout,
  RglLayoutItem,
} from "./rgl-types";

function toFiniteNumber(value: number, fallback: number) {
  return Number.isFinite(value) ? value : fallback;
}

function toPositiveInteger(value: number, fallback: number) {
  return Math.max(1, Math.round(toFiniteNumber(value, fallback)));
}

function toZeroOrPositiveInteger(value: number, fallback: number) {
  return Math.max(0, Math.round(toFiniteNumber(value, fallback)));
}

/**
 * Convert one internal placement to RGL's item shape.
 *
 * TODO: enrich minW/maxW/minH/maxH once the visual editor passes widget type
 * context into the adapter. The current contract only includes placement data.
 */
export function toRglItem(placement: WidgetPlacement): RglLayoutItem {
  const col = toPositiveInteger(placement.col, 1);
  const row = toPositiveInteger(placement.row, 1);
  const colSpan = toPositiveInteger(placement.colSpan, 1);
  const rowSpan = toPositiveInteger(placement.rowSpan, 1);

  return {
    i: placement.widgetId,
    x: col - 1,
    y: row - 1,
    w: colSpan,
    h: rowSpan,
  };
}

/**
 * Convert one RGL item back to the internal placement shape.
 */
export function fromRglItem(item: RglLayoutItem): WidgetPlacement {
  const x = toZeroOrPositiveInteger(item.x, 0);
  const y = toZeroOrPositiveInteger(item.y, 0);
  const w = toPositiveInteger(item.w, 1);
  const h = toPositiveInteger(item.h, 1);

  return {
    widgetId: item.i,
    col: x + 1,
    row: y + 1,
    colSpan: w,
    rowSpan: h,
  };
}

/**
 * Convert a full internal placement array to an RGL layout array.
 */
export function toRglLayout(placements: WidgetPlacement[]): RglLayout {
  return placements.map(toRglItem);
}

/**
 * Convert a full RGL layout array back to internal placements.
 */
export function fromRglLayout(layout: RglLayout): WidgetPlacement[] {
  return layout.map(fromRglItem);
}

/**
 * Apply one RGL layout update to one section's placement array for the given
 * breakpoint.
 *
 * This keeps RGL's x/y/w/h shape transient: callers get back a normal
 * GridSection with canonical WidgetPlacement entries under
 * layouts[breakpoint].
 */
export function applyRglLayoutToSection({
  section,
  breakpoint,
  rglLayout,
}: {
  section: GridSection;
  breakpoint: BreakpointName;
  rglLayout: RglLayout;
}): GridSection {
  return {
    ...section,
    layouts: {
      ...section.layouts,
      [breakpoint]: fromRglLayout(rglLayout),
    },
  };
}

export const rglAdapter = {
  toRglItem,
  fromRglItem,
  toRglLayout,
  fromRglLayout,
} satisfies RglAdapterContract;
