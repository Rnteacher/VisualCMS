/**
 * component-instance-ids.ts — pure helper for collecting reusable component
 * ID references from a GridPageLayout.
 *
 * No Supabase, no React, no server-only guard.
 * Safe to import in any context (server, client, assertions).
 *
 * The actual database resolution of these IDs lives in the server-only
 * `src/lib/cms/reusable-components.ts` (`resolveReusableComponents`).
 */

import type {
  ComponentInstanceWidgetProps,
  GridPageLayout,
} from "./schema";

/**
 * Walks a GridPageLayout and returns all distinct reusable component IDs
 * referenced by `componentInstance` widgets.
 *
 * Pure — no I/O, no side effects. Safe to call on any normalized layout.
 * Returns an empty array when no widgets carry component instance references
 * or when all references have empty / missing `componentId` values.
 *
 * Deduplicated: each ID appears at most once even if referenced by multiple
 * `componentInstance` widgets on the same page.
 */
export function collectReusableComponentIds(
  layout: GridPageLayout,
): string[] {
  const ids = new Set<string>();

  for (const section of layout.sections) {
    for (const widget of section.widgets) {
      if (widget.type === "componentInstance") {
        const props = widget.props as ComponentInstanceWidgetProps;
        if (props.componentId && props.componentId.trim() !== "") {
          ids.add(props.componentId.trim());
        }
      }
    }
  }

  return Array.from(ids);
}
