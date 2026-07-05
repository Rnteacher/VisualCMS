/**
 * editor-widget-ops.ts — pure, section-local widget operations for the E5
 * floating contextual toolbar (duplicate / delete) + the toolbar action model.
 *
 * These wrap the CANONICAL page-level transforms (`duplicateWidgetInLayout` /
 * `removeWidgetFromLayout` in editor-utils) by treating one section as a single-
 * section layout — so the section editor can act on its own `section` via
 * `onSectionChange` WITHOUT new parent prop-threading, and the behaviour (deep id
 * regeneration, per-breakpoint placement handling) stays identical to the
 * inspector's duplicate/delete. No mutation of inputs.
 */

import type { GridPageLayout, GridSection } from "./schema";
import { duplicateWidgetInLayout, removeWidgetFromLayout } from "./editor-utils";
import { isInlineTextEditable } from "./editor-inline-text";

/** Wrap a single section as a one-section page layout. */
function asLayout(section: GridSection): GridPageLayout {
  return { version: 1, sections: [section] };
}

/**
 * Remove a widget (and all its per-breakpoint placements) from a section.
 * Returns the SAME reference when the id isn't present (no-op).
 */
export function removeWidgetFromSection(section: GridSection, widgetId: string): GridSection {
  if (!section.widgets.some((w) => w.id === widgetId)) return section;
  const out = removeWidgetFromLayout(asLayout(section), widgetId);
  return out.sections[0] ?? section;
}

/**
 * Duplicate a widget within a section (fresh ids, placements stacked below).
 * Returns the new section + the new widget's id, or `null` when the id isn't
 * present in this section.
 */
export function duplicateWidgetInSection(
  section: GridSection,
  widgetId: string,
): { section: GridSection; newWidgetId: string } | null {
  if (!section.widgets.some((w) => w.id === widgetId)) return null;
  const res = duplicateWidgetInLayout(asLayout(section), widgetId);
  if (!res) return null;
  const nextSection = res.layout.sections[0];
  if (!nextSection) return null;
  return { section: nextSection, newWidgetId: res.widgetId };
}

// ---------------------------------------------------------------------------
// Toolbar action model
// ---------------------------------------------------------------------------

export type WidgetToolbarAction = "editText" | "advanced" | "duplicate" | "delete";

/**
 * The contextual actions the floating toolbar offers for a widget type. Every
 * widget can be duplicated/deleted and opens Advanced (precise controls in the
 * inspector); inline-text-editable widgets additionally get an "edit text"
 * shortcut (which enters the inline editor). Order is the display order.
 *
 * The "advanced" action realizes the intended split: quick actions live on the
 * canvas toolbar, and the right inspector opens mainly for Advanced.
 */
export function getWidgetToolbarActions(widgetType: string): WidgetToolbarAction[] {
  const actions: WidgetToolbarAction[] = [];
  if (isInlineTextEditable(widgetType)) actions.push("editText");
  actions.push("advanced", "duplicate", "delete");
  return actions;
}
