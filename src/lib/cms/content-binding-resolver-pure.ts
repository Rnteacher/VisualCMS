/**
 * content-binding-resolver-pure.ts — pure layout-patching helpers.
 *
 * No server-only, no Supabase, no React.
 * Imported by both the server-side resolver and assertion scripts.
 *
 * Phase 6F scope: hero.heading only, "literal" fallback only.
 */

import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { ContentFieldBinding, ContentFieldValueMap } from "@/lib/content-engine/types";

/**
 * Applies hero.heading bindings to a layout snapshot.
 *
 * Pure function: takes layout + bindings + field values, returns a new layout
 * object with heading strings patched.  Does NOT mutate the input.
 *
 * Binding eligibility:
 *   - `propPath === "heading"`
 *   - `fallbackPolicy === "literal"` or absent (defaults to literal)
 *   - `fieldKey` must be present in `fieldValues`
 *   - Resolved value must be a non-empty string
 *
 * When a resolved value is unavailable (field absent, wrong type, empty),
 * the existing literal heading prop is preserved (literal fallback).
 */
export function applyHeroHeadingBindingsToLayout(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
): GridPageLayout {
  // Only heading bindings with a known fieldKey matter here.
  const headingBindings = bindings.filter(
    (b) =>
      b.propPath === "heading" &&
      b.fieldKey &&
      (b.fallbackPolicy === "literal" ||
        b.fallbackPolicy === undefined ||
        b.fallbackPolicy === null),
  );

  if (headingBindings.length === 0) return layout;

  // Build a widgetId → fieldKey map for O(1) lookup.
  const widgetHeadingMap: Record<string, string> = {};
  for (const b of headingBindings) {
    if (b.widgetId && b.fieldKey) {
      widgetHeadingMap[b.widgetId] = b.fieldKey;
    }
  }

  // Deep-clone sections to avoid mutating the cached layout object.
  const patchedSections = layout.sections.map((section) => {
    const patchedWidgets = section.widgets.map((widget) => {
      const fieldKey = widgetHeadingMap[widget.id];
      if (!fieldKey) return widget;

      // Only patch hero widgets — Phase 6F scope.
      if (widget.type !== "hero") return widget;

      const resolved = fieldValues[fieldKey];
      if (typeof resolved !== "string" || !resolved.trim()) return widget;

      return {
        ...widget,
        props: {
          ...widget.props,
          heading: resolved,
        },
      };
    });

    return { ...section, widgets: patchedWidgets };
  });

  return { ...layout, sections: patchedSections };
}
