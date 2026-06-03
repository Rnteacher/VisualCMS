/**
 * Lightweight runtime validation for the GridCMS layout schema.
 *
 * No external validation library is used. This intentionally stays small —
 * when full schema validation becomes necessary (e.g. for editor input),
 * add Zod and replace these helpers with a generated validator.
 */

import { createDefaultGridPageLayout } from "./defaults";
import {
  normalizeDesignAdvanced,
  normalizeDesignStyle,
} from "./design-style";
import type { GridPageLayout, WidgetInstance } from "./schema";

// ---------------------------------------------------------------------------
// Type guard
// ---------------------------------------------------------------------------

/**
 * Returns true if `value` looks like a valid GridPageLayout.
 *
 * Currently checks only the minimum structural requirements:
 *   - Is an object (not null).
 *   - Has `version === 1`.
 *   - Has a `sections` array.
 *
 * Individual section and widget shapes are not deeply validated here.
 * If deeper validation is needed, add it incrementally.
 */
export function isGridPageLayout(value: unknown): value is GridPageLayout {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return candidate["version"] === 1 && Array.isArray(candidate["sections"]);
}

// ---------------------------------------------------------------------------
// Normalizer
// ---------------------------------------------------------------------------

/**
 * Returns `value` if it satisfies `isGridPageLayout`, otherwise returns a
 * fresh default layout.
 *
 * Use this whenever reading `pages.layout` from the database to ensure
 * downstream code always receives a valid GridPageLayout, even if the
 * stored JSON is empty, null, or from an old/unknown schema version.
 */
export function normalizeGridPageLayout(value: unknown): GridPageLayout {
  if (isGridPageLayout(value)) {
    return normalizeWidgetDesignFields(value);
  }
  return createDefaultGridPageLayout();
}

function normalizeWidgetDesignFields(layout: GridPageLayout): GridPageLayout {
  let changed = false;

  const sections = layout.sections.map((section) => {
    let sectionChanged = false;

    const widgets = section.widgets.map((widget) => {
      const normalizedWidget = normalizeWidgetDesignField(widget);
      if (normalizedWidget !== widget) {
        sectionChanged = true;
      }
      return normalizedWidget;
    });

    if (!sectionChanged) return section;

    changed = true;
    return { ...section, widgets };
  });

  return changed ? { ...layout, sections } : layout;
}

function normalizeWidgetDesignField(widget: WidgetInstance): WidgetInstance {
  const candidate = widget as WidgetInstance & {
    style?: unknown;
    advanced?: unknown;
  };
  const hasStyle = Object.prototype.hasOwnProperty.call(candidate, "style");
  const hasAdvanced = Object.prototype.hasOwnProperty.call(candidate, "advanced");

  if (!hasStyle && !hasAdvanced) return widget;

  const normalizedStyle = normalizeDesignStyle(candidate.style);
  const normalizedAdvanced = normalizeDesignAdvanced(candidate.advanced);

  let changed = false;
  const next = { ...widget } as WidgetInstance & {
    style?: unknown;
    advanced?: unknown;
  };

  if (normalizedStyle === undefined) {
    if (hasStyle) {
      delete next.style;
      changed = true;
    }
  } else if (!hasStyle || !jsonEqual(candidate.style, normalizedStyle)) {
    next.style = normalizedStyle;
    changed = true;
  }

  if (normalizedAdvanced === undefined) {
    if (hasAdvanced) {
      delete next.advanced;
      changed = true;
    }
  } else if (!hasAdvanced || !jsonEqual(candidate.advanced, normalizedAdvanced)) {
    next.advanced = normalizedAdvanced;
    changed = true;
  }

  return changed ? next : widget;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
