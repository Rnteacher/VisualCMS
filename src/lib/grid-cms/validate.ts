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
import { normalizeWidgetAnimation } from "./animation";
import { normalizeWidgetPresetId } from "./widget-presets";
import { embedToVideoProps } from "./embed-utils";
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
      // Video unification (W1): legacy `embed` widgets migrate to `video` (which
      // now renders YouTube/Vimeo iframes). Behavior-preserving — the converted
      // video resolves to the same iframe src for any valid embed.
      const converted = convertLegacyEmbedWidget(widget);
      const normalizedWidget = normalizeWidgetDesignField(converted);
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

/**
 * Migrates a legacy `embed` widget to the unified `video` widget (W1), preserving
 * id + style/advanced/animation/preset. Non-embed widgets pass through unchanged.
 */
function convertLegacyEmbedWidget(widget: WidgetInstance): WidgetInstance {
  if (widget.type !== "embed") return widget;
  const next = {
    ...widget,
    type: "video",
    props: embedToVideoProps(widget.props),
  } as unknown as WidgetInstance;
  return next;
}

function normalizeWidgetDesignField(widget: WidgetInstance): WidgetInstance {
  const candidate = widget as WidgetInstance & {
    style?: unknown;
    advanced?: unknown;
    animation?: unknown;
    presetId?: unknown;
  };
  const hasStyle = Object.prototype.hasOwnProperty.call(candidate, "style");
  const hasAdvanced = Object.prototype.hasOwnProperty.call(candidate, "advanced");
  const hasAnimation = Object.prototype.hasOwnProperty.call(
    candidate,
    "animation",
  );
  const hasPreset = Object.prototype.hasOwnProperty.call(candidate, "presetId");

  if (!hasStyle && !hasAdvanced && !hasAnimation && !hasPreset) return widget;

  const normalizedStyle = normalizeDesignStyle(candidate.style);
  const normalizedAdvanced = normalizeDesignAdvanced(candidate.advanced);
  const normalizedAnimation = normalizeWidgetAnimation(candidate.animation);
  const normalizedPresetId = normalizeWidgetPresetId(widget.type, candidate.presetId);

  let changed = false;
  const next = { ...widget } as WidgetInstance & {
    style?: unknown;
    advanced?: unknown;
    animation?: unknown;
    presetId?: unknown;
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

  if (normalizedAnimation === undefined) {
    if (hasAnimation) {
      delete next.animation;
      changed = true;
    }
  } else if (
    !hasAnimation ||
    !jsonEqual(candidate.animation, normalizedAnimation)
  ) {
    next.animation = normalizedAnimation;
    changed = true;
  }

  if (normalizedPresetId === undefined) {
    if (hasPreset) {
      delete next.presetId;
      changed = true;
    }
  } else if (!hasPreset || candidate.presetId !== normalizedPresetId) {
    next.presetId = normalizedPresetId;
    changed = true;
  }

  return changed ? next : widget;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
