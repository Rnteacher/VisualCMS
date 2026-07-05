/**
 * editor-overlay-ops.ts — pure section transforms for C2 overlay AUTHORING.
 *
 * The C2 foundation (overlay-placement.ts) already defines how an overlay
 * placement renders (stored cell + overlay z-index, pure CSS). This module is the
 * authoring side: toggling a widget between flow and overlay, and nudging an
 * overlay's stacking order — expressed as immutable section transforms the editor
 * applies via `onSectionChange`. No React, no DOM. Returns the SAME reference on
 * a no-op.
 */

import type { DesignAdvanced } from "./design-style";
import type { GridSection, WidgetInstance, WidgetPlacement } from "./schema";
import { OVERLAY_BASE_Z_INDEX } from "./overlay-placement";

const Z_INDEX_MIN = -10;
const Z_INDEX_MAX = 100;

function clampZIndex(z: number): number {
  return Math.min(Z_INDEX_MAX, Math.max(Z_INDEX_MIN, Math.round(z)));
}

/** True when ANY of a widget's breakpoint placements is an overlay. */
export function isWidgetOverlay(section: GridSection, widgetId: string): boolean {
  for (const placements of Object.values(section.layouts)) {
    for (const p of placements ?? []) {
      if (p.widgetId === widgetId && p.layer === "overlay") return true;
    }
  }
  return false;
}

function mapWidgetPlacements(
  section: GridSection,
  widgetId: string,
  fn: (p: WidgetPlacement) => WidgetPlacement,
): GridSection {
  let changed = false;
  const layouts: GridSection["layouts"] = {};
  for (const [bp, placements] of Object.entries(section.layouts)) {
    layouts[bp as keyof GridSection["layouts"]] = (placements ?? []).map((p) => {
      if (p.widgetId !== widgetId) return p;
      const next = fn(p);
      if (next !== p) changed = true;
      return next;
    });
  }
  return changed ? { ...section, layouts } : section;
}

/**
 * Toggle a widget between flow and overlay across ALL breakpoints. Making it an
 * overlay sets `layer:"overlay"` on its placements (the stored cell is kept, so
 * it overlaps the flow content beneath it with an overlay z-index). Making it
 * flow again strips the overlay tag + editor-only anchor metadata. No-op safe.
 */
export function setWidgetOverlay(
  section: GridSection,
  widgetId: string,
  overlay: boolean,
): GridSection {
  return mapWidgetPlacements(section, widgetId, (p) => {
    if (overlay) {
      if (p.layer === "overlay") return p;
      return { ...p, layer: "overlay" };
    }
    if (p.layer !== "overlay") return p;
    // Drop overlay tag + anchor/offset metadata when returning to flow.
    const { layer: _layer, anchorWidgetId: _a, offsetX: _x, offsetY: _y, ...flow } = p;
    void _layer;
    void _a;
    void _x;
    void _y;
    return flow;
  });
}

/**
 * Set a widget's explicit stacking z-index (clamped to [-10, 100]) on its
 * `advanced.stacking`. Used to bring an overlay forward / send it backward.
 * `undefined` clears it (falls back to the overlay base / flow default).
 */
export function setWidgetZIndex(widget: WidgetInstance, zIndex: number | undefined): WidgetInstance {
  const advanced: DesignAdvanced | undefined = widget.advanced;
  if (zIndex === undefined) {
    if (!advanced?.stacking) return widget;
    const { stacking: _s, ...restAdvanced } = advanced;
    void _s;
    const hasRest = Object.keys(restAdvanced).length > 0;
    return { ...widget, advanced: hasRest ? (restAdvanced as DesignAdvanced) : undefined };
  }
  const clamped = clampZIndex(zIndex);
  if (advanced?.stacking?.zIndex === clamped) return widget;
  return {
    ...widget,
    advanced: { ...(advanced ?? {}), stacking: { zIndex: clamped } },
  };
}

/** The current explicit z-index for a widget, or the overlay base when unset. */
export function effectiveOverlayZIndex(widget: WidgetInstance): number {
  return widget.advanced?.stacking?.zIndex ?? OVERLAY_BASE_Z_INDEX;
}

/**
 * Nudge a widget's stacking z-index by `delta` (e.g. +1 forward, -1 backward),
 * starting from its effective overlay z-index, clamped. Returns a new widget, or
 * the same reference when already at the bound.
 */
export function nudgeWidgetZIndex(widget: WidgetInstance, delta: number): WidgetInstance {
  const current = effectiveOverlayZIndex(widget);
  const next = clampZIndex(current + delta);
  if (next === widget.advanced?.stacking?.zIndex) return widget;
  return setWidgetZIndex(widget, next);
}

/** Apply a z-index nudge to one widget within a section (by id). No-op safe. */
export function nudgeWidgetZIndexInSection(
  section: GridSection,
  widgetId: string,
  delta: number,
): GridSection {
  let changed = false;
  const widgets = section.widgets.map((w) => {
    if (w.id !== widgetId) return w;
    const next = nudgeWidgetZIndex(w, delta);
    if (next !== w) changed = true;
    return next;
  });
  return changed ? { ...section, widgets } : section;
}
