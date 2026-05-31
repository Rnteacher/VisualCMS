/**
 * content-binding-resolver-pure.ts — pure layout-patching helpers.
 *
 * No server-only, no Supabase, no React.
 * Imported by both the server-side resolver and assertion scripts.
 *
 * Phase 6F scope: hero.heading only, "literal" fallback only.
 * Phase 6N: adds hero.subheading support via the combined
 *            `applyHeroBindingsToLayout` helper.
 * Phase 6Y: adds dynamicField.value support via
 *            `applyDynamicFieldBindingsToLayout`.
 */

import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { ContentFieldBinding, ContentFieldValueMap } from "@/lib/content-engine/types";

// ---------------------------------------------------------------------------
// Private — generic single-prop helper
// ---------------------------------------------------------------------------

/**
 * Applies bindings for a single string prop on a specific widget type.
 *
 * Only processes bindings where:
 *   - `binding.propPath === propPath`
 *   - `binding.fallbackPolicy` is "literal" or absent (defaults to literal)
 *   - `binding.fieldKey` is present in `fieldValues`
 *   - The resolved value is a non-empty string
 *   - The widget's `type` matches `widgetType`
 *
 * When no resolved value is available, the existing literal prop is preserved.
 * The input layout is never mutated.
 */
function applySingleStringPropBinding(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
  widgetType: string,
  propPath: string,
): GridPageLayout {
  const eligible = bindings.filter(
    (b) =>
      b.propPath === propPath &&
      b.fieldKey &&
      (b.fallbackPolicy === "literal" ||
        b.fallbackPolicy === undefined ||
        b.fallbackPolicy === null),
  );

  if (eligible.length === 0) return layout;

  // Build a widgetId → fieldKey map for O(1) lookup.
  const widgetFieldMap: Record<string, string> = {};
  for (const b of eligible) {
    if (b.widgetId && b.fieldKey) {
      widgetFieldMap[b.widgetId] = b.fieldKey;
    }
  }

  const patchedSections = layout.sections.map((section) => {
    const patchedWidgets = section.widgets.map((widget) => {
      const fieldKey = widgetFieldMap[widget.id];
      if (!fieldKey) return widget;

      // Only patch widgets of the specified type.
      if (widget.type !== widgetType) return widget;

      const resolved = fieldValues[fieldKey];
      if (typeof resolved !== "string" || !resolved.trim()) return widget;

      return {
        ...widget,
        props: {
          ...widget.props,
          [propPath]: resolved,
        },
      };
    });

    return { ...section, widgets: patchedWidgets };
  });

  return { ...layout, sections: patchedSections };
}

/** @deprecated Use applySingleStringPropBinding directly. */
function applyHeroSinglePropBindings(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
  propPath: "heading" | "subheading",
): GridPageLayout {
  return applySingleStringPropBinding(layout, bindings, fieldValues, "hero", propPath);
}

// ---------------------------------------------------------------------------
// Public — heading (Phase 6F, preserved for backward compatibility)
// ---------------------------------------------------------------------------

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
  return applyHeroSinglePropBindings(layout, bindings, fieldValues, "heading");
}

// ---------------------------------------------------------------------------
// Public — subheading (Phase 6N)
// ---------------------------------------------------------------------------

/**
 * Applies hero.subheading bindings to a layout snapshot.
 *
 * Mirrors `applyHeroHeadingBindingsToLayout` but for `propPath === "subheading"`.
 * Literal fallback preserved when field value is absent or non-string.
 */
export function applyHeroSubheadingBindingsToLayout(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
): GridPageLayout {
  return applyHeroSinglePropBindings(layout, bindings, fieldValues, "subheading");
}

// ---------------------------------------------------------------------------
// Public — combined (Phase 6N — preferred entry point for the resolver)
// ---------------------------------------------------------------------------

/**
 * Applies ALL hero text bindings (heading + subheading) in a single pass.
 *
 * Heading bindings are applied first; the resulting layout is then passed
 * to the subheading pass.  Each pass is independent and immutable.
 *
 * This is the preferred function for the server-side resolver.  The individual
 * `applyHeroHeadingBindingsToLayout` / `applyHeroSubheadingBindingsToLayout`
 * exports remain available for targeted use and backward compatibility.
 */
export function applyHeroBindingsToLayout(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
): GridPageLayout {
  const afterHeading = applyHeroSinglePropBindings(layout, bindings, fieldValues, "heading");
  return applyHeroSinglePropBindings(afterHeading, bindings, fieldValues, "subheading");
}

// ---------------------------------------------------------------------------
// Public — dynamicField.value (Phase 6Y)
// ---------------------------------------------------------------------------

/**
 * Applies `dynamicField.value` bindings to a layout snapshot.
 *
 * For every `dynamicField` widget that has a binding with `propPath === "value"`,
 * the `value` prop is set to the resolved field value from `fieldValues`.
 *
 * Literal fallback is preserved when:
 *   - No eligible binding exists for the widget.
 *   - `fieldKey` is absent from `fieldValues`.
 *   - The resolved value is not a non-empty string.
 *
 * The input layout is never mutated.
 */
export function applyDynamicFieldBindingsToLayout(
  layout: GridPageLayout,
  bindings: ContentFieldBinding[],
  fieldValues: ContentFieldValueMap,
): GridPageLayout {
  return applySingleStringPropBinding(layout, bindings, fieldValues, "dynamicField", "value");
}
