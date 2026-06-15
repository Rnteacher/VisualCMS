/**
 * widget-presets — pure per-widget visual preset registry (Phase W3).
 *
 * A preset is a curated "design template" for a widget type. It is expressed in
 * the EXISTING sanitized token style system (`DesignStyle`) and/or a curated
 * platform CSS class (`skinClass` in globals.css) — so **no arbitrary CSS ever
 * reaches the DB** and presets render through the same pipeline as hand-set
 * styles. The renderer overlays the preset's token style UNDER the widget's own
 * `style` (user style always wins at top-level-key granularity) and appends the
 * curated skin class to the wrapper.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew (labels live in he.ts,
 * referenced by `labelKey`).
 */

import type { DesignStyle } from "./design-style";
import type { WidgetType } from "./schema";

export type WidgetPreset = {
  /** Stable id persisted as `WidgetInstance.presetId`. */
  id: string;
  /** Key into `he…widgetPresetLabels` for the human label. */
  labelKey: string;
  /** Token-level style overlay (applied UNDER the widget's own style). */
  style?: DesignStyle;
  /** Curated platform CSS class appended to the widget wrapper. */
  skinClass?: string;
};

/**
 * Curated presets per widget type. Only widgets whose visual reads through the
 * wrapper box (heading/text/image) carry presets in this foundation pass; more
 * widgets (and propPatch-style decorative presets) are a later W3 pass.
 */
export const WIDGET_PRESETS: Partial<Record<WidgetType, readonly WidgetPreset[]>> = {
  heading: [
    { id: "accent", labelKey: "accent", style: { color: { textToken: "accent" } } },
    {
      id: "boxed",
      labelKey: "boxed",
      style: {
        background: { colorToken: "surface" },
        spacing: { padding: "md" },
        border: { radius: "lg" },
      },
    },
    { id: "underline", labelKey: "underline", skinClass: "vc-preset-underline" },
  ],
  text: [
    {
      id: "card",
      labelKey: "card",
      style: {
        background: { colorToken: "surface" },
        spacing: { padding: "md" },
        border: { radius: "lg" },
      },
    },
    { id: "muted", labelKey: "muted", style: { color: { textToken: "mutedText" } } },
    { id: "quote", labelKey: "quote", skinClass: "vc-preset-quote" },
  ],
  image: [
    { id: "rounded", labelKey: "rounded", style: { border: { radius: "lg" } } },
    { id: "circle", labelKey: "circle", style: { border: { radius: "full" } } },
    {
      id: "shadow",
      labelKey: "shadow",
      style: { shadow: "lg", border: { radius: "md" } },
    },
    {
      id: "framed",
      labelKey: "framed",
      style: {
        border: { width: "md", style: "solid", colorToken: "border", radius: "md" },
        spacing: { padding: "sm" },
        background: { colorToken: "surface" },
      },
    },
    { id: "polaroid", labelKey: "polaroid", skinClass: "vc-preset-polaroid" },
  ],
  // W3 expansion — wrapper-box presets reusing the foundation labelKeys.
  richText: [
    {
      id: "card",
      labelKey: "card",
      style: { background: { colorToken: "surface" }, spacing: { padding: "md" }, border: { radius: "lg" } },
    },
    { id: "muted", labelKey: "muted", style: { color: { textToken: "mutedText" } } },
    { id: "quote", labelKey: "quote", skinClass: "vc-preset-quote" },
  ],
  icon: [
    {
      id: "circle",
      labelKey: "circle",
      style: { background: { colorToken: "surface" }, spacing: { padding: "sm" }, border: { radius: "full" } },
    },
    {
      id: "boxed",
      labelKey: "boxed",
      style: { background: { colorToken: "surface" }, spacing: { padding: "sm" }, border: { radius: "md" } },
    },
  ],
  stats: [
    {
      id: "card",
      labelKey: "card",
      style: { background: { colorToken: "surface" }, spacing: { padding: "md" }, border: { radius: "lg" }, shadow: "sm" },
    },
    {
      id: "boxed",
      labelKey: "boxed",
      style: { background: { colorToken: "surface" }, spacing: { padding: "md" }, border: { radius: "md" } },
    },
  ],
};

/** All presets declared for a widget type (possibly empty). */
export function getWidgetPresets(type: WidgetType): readonly WidgetPreset[] {
  return WIDGET_PRESETS[type] ?? [];
}

/** True when a widget type has at least one preset. */
export function widgetTypeHasPresets(type: WidgetType): boolean {
  return getWidgetPresets(type).length > 0;
}

/** Resolves a preset for `type`/`presetId`, or `undefined` (unknown/absent). */
export function resolveWidgetPreset(
  type: WidgetType,
  presetId: string | undefined,
): WidgetPreset | undefined {
  if (!presetId) return undefined;
  return getWidgetPresets(type).find((p) => p.id === presetId);
}

/**
 * Normalizes a `presetId` for a widget type: keeps it only if it names a real
 * preset, else drops it (fail-safe ⇒ no preset). Pure.
 */
export function normalizeWidgetPresetId(
  type: WidgetType,
  presetId: unknown,
): string | undefined {
  if (typeof presetId !== "string") return undefined;
  return getWidgetPresets(type).some((p) => p.id === presetId) ? presetId : undefined;
}

/**
 * Merges a preset's token style UNDER the widget's own style (user wins at
 * top-level-key granularity). Returns `undefined` when neither contributes.
 * Pure; never mutates inputs.
 */
export function mergePresetStyle(
  presetStyle: DesignStyle | undefined,
  userStyle: DesignStyle | undefined,
): DesignStyle | undefined {
  if (!presetStyle) return userStyle;
  if (!userStyle) return presetStyle;
  return { ...presetStyle, ...userStyle };
}

/** Curated skin class for a widget's resolved preset, or `undefined`. */
export function getPresetSkinClass(
  type: WidgetType,
  presetId: string | undefined,
): string | undefined {
  return resolveWidgetPreset(type, presetId)?.skinClass;
}
