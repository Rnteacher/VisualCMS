/**
 * src/lib/grid-cms/adapters/rgl-types.ts
 *
 * Types-only adapter boundary for React Grid Layout (RGL).
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │  IMPORTANT: React Grid Layout is NOT installed in this project.     │
 * │  This file contains type definitions only — no runtime code and     │
 * │  no imports of any RGL package.                                     │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * Purpose
 * ───────
 * Define the shapes that a future RGL ↔ internal-schema adapter will use,
 * so that when the visual drag/drop editor arrives it slots in without
 * touching the canonical GridPageLayout schema or the public renderer.
 *
 * Key naming difference
 * ─────────────────────
 *   Internal schema   →  col / row / colSpan / rowSpan  (1-based)
 *   React Grid Layout →  x   / y   / w       / h        (0-based)
 *
 * Conversion formulas (for the implementation file, not yet created):
 *   x  = col  - 1          col  = x  + 1
 *   y  = row  - 1          row  = y  + 1
 *   w  = colSpan  (1:1)    colSpan  = w
 *   h  = rowSpan  (1:1)    rowSpan  = h
 */

import type { WidgetPlacement } from "../schema";

// ---------------------------------------------------------------------------
// RGL item shape
// ---------------------------------------------------------------------------

/**
 * One entry in a React Grid Layout `layout` array.
 * Mirrors the `Layout` type that RGL expects as a prop item.
 */
export type RglLayoutItem = {
  /** Unique key — maps 1:1 to WidgetPlacement.widgetId. */
  i: string;
  /** 0-based column start. Derived from WidgetPlacement.col − 1. */
  x: number;
  /** 0-based row start. Derived from WidgetPlacement.row − 1. */
  y: number;
  /** Column span. Equal to WidgetPlacement.colSpan. */
  w: number;
  /** Row span. Equal to WidgetPlacement.rowSpan. */
  h: number;
  // Standard optional RGL constraint fields
  minW?: number;
  maxW?: number;
  minH?: number;
  maxH?: number;
  /** When true, RGL will not allow the item to be dragged or resized. */
  static?: boolean;
  isDraggable?: boolean;
  isResizable?: boolean;
};

/**
 * A full React Grid Layout breakpoint layout — one item per widget.
 * Corresponds to one breakpoint entry in RGL's `layouts` prop.
 */
export type RglLayout = RglLayoutItem[];

/**
 * RGL's responsive `layouts` prop shape.
 * Keys are RGL breakpoint names (lg / md / sm / xs / xxs by default).
 * We only use the breakpoints that map to our BreakpointName enum.
 */
export type RglResponsiveLayouts = Partial<{
  /** Maps to our "desktop" breakpoint. */
  lg: RglLayout;
  /** Maps to our "tablet" breakpoint. */
  md: RglLayout;
  /** Maps to our "mobile" breakpoint. */
  sm: RglLayout;
}>;

// ---------------------------------------------------------------------------
// Adapter contract
// ---------------------------------------------------------------------------

/**
 * Contract for the module that converts between the internal WidgetPlacement
 * schema and React Grid Layout's item/layout format.
 *
 * The concrete implementation is NOT provided here — this is a boundary type
 * only. When the visual editor is added, create
 * `src/lib/grid-cms/adapters/rgl-adapter.ts` that satisfies this contract.
 * The public renderer and core schema must never import from that file.
 */
export type RglAdapterContract = {
  /**
   * Convert one internal WidgetPlacement to an RGL layout item.
   * col is 1-based → x is 0-based; row is 1-based → y is 0-based.
   */
  toRglItem: (placement: WidgetPlacement) => RglLayoutItem;

  /**
   * Convert one RGL layout item back to internal WidgetPlacement.
   * x is 0-based → col is 1-based; y is 0-based → row is 1-based.
   */
  fromRglItem: (item: RglLayoutItem) => WidgetPlacement;

  /**
   * Convert an array of internal WidgetPlacements to a full RGL layout.
   */
  toRglLayout: (placements: WidgetPlacement[]) => RglLayout;

  /**
   * Convert a full RGL layout back to internal WidgetPlacements.
   * The `widgetId` of each placement is taken from `item.i`.
   */
  fromRglLayout: (layout: RglLayout) => WidgetPlacement[];
};
