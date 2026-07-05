/**
 * widget-design-props — Phase D2.
 *
 * A curated, declarative registry of widget CONTENT props that are really
 * *visual* choices, surfaced in the inspector Design tab as "widget-specific"
 * design controls. Unlike the generic `widget.style` design surface, these edit
 * `widget.props` — but ONLY through this allowlist of bounded enum/number/boolean
 * fields, so nothing arbitrary or unsafe can be written. Every option value is a
 * real member of the widget's own prop enum (validated by the assertions), and
 * numeric fields are bounded, so the widget's existing normalizer always accepts
 * the result.
 *
 * The design surface stays declarative: it renders these descriptors and writes
 * the chosen value back via the same undoable props-update channel the Content
 * tab uses. No per-widget UI code lives in the Design tab.
 */

import type { WidgetType } from "./schema";

/** A bounded single-choice control over one prop (enum values only). */
export type DesignPropSelect = {
  kind: "select";
  /** Stable id — also the i18n key for the label + its option labels. */
  id: string;
  /** The key on `widget.props` this control edits. */
  prop: string;
  /** Allowed values — each MUST be a member of the prop's own enum. */
  options: readonly string[];
  /** When true the stored prop is numeric; option strings are coerced on write. */
  numeric?: boolean;
};

/** A boolean control over one prop, with the widget's own default. */
export type DesignPropToggle = {
  kind: "toggle";
  id: string;
  prop: string;
  /** The widget's default when the prop is unset (so the checkbox reads right). */
  default: boolean;
};

/** A bounded numeric control over one prop (Phase D3). */
export type DesignPropNumber = {
  kind: "number";
  id: string;
  prop: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** The widget's default when the prop is unset (so the slider reads right). */
  default: number;
};

export type DesignPropControl =
  | DesignPropSelect
  | DesignPropToggle
  | DesignPropNumber;

/**
 * Per-widget-type visual props. Kept intentionally small (1–3 per widget) and
 * limited to fields that are unambiguously *appearance*, not content/behavior.
 */
export const WIDGET_DESIGN_PROPS: Partial<
  Record<WidgetType, readonly DesignPropControl[]>
> = {
  image: [
    { kind: "select", id: "image_objectFit", prop: "objectFit", options: ["cover", "contain"] },
    { kind: "select", id: "image_aspectRatio", prop: "aspectRatio", options: ["auto", "1/1", "4/3", "16/9", "3/2"] },
    { kind: "select", id: "image_rounded", prop: "rounded", options: ["none", "sm", "md", "lg", "xl", "full"] },
  ],
  button: [
    { kind: "select", id: "button_buttonStyle", prop: "buttonStyle", options: ["filled", "outline", "ghost", "soft"] },
    { kind: "select", id: "button_size", prop: "size", options: ["sm", "md", "lg"] },
    { kind: "toggle", id: "button_fullWidth", prop: "fullWidth", default: false },
  ],
  badge: [
    { kind: "select", id: "badge_variant", prop: "variant", options: ["solid", "soft", "outline"] },
    { kind: "select", id: "badge_tone", prop: "tone", options: ["default", "brand", "success", "warning", "danger", "muted"] },
    { kind: "select", id: "badge_size", prop: "size", options: ["sm", "md", "lg"] },
  ],
  alert: [
    { kind: "select", id: "alert_variant", prop: "variant", options: ["info", "success", "warning", "error"] },
    { kind: "toggle", id: "alert_showIcon", prop: "showIcon", default: true },
  ],
  divider: [
    { kind: "select", id: "divider_thickness", prop: "thickness", options: ["thin", "medium", "thick"] },
    { kind: "select", id: "divider_style", prop: "style", options: ["solid", "dashed", "dotted"] },
    { kind: "select", id: "divider_tone", prop: "tone", options: ["muted", "primary", "accent", "text"] },
  ],
  gallery: [
    { kind: "select", id: "gallery_columns", prop: "columns", options: ["2", "3", "4"], numeric: true },
    { kind: "select", id: "gallery_gap", prop: "gap", options: ["none", "sm", "md", "lg"] },
  ],
  video: [
    { kind: "select", id: "video_aspectRatio", prop: "aspectRatio", options: ["16:9", "4:3", "1:1", "9:16", "auto"] },
  ],
  embed: [
    { kind: "select", id: "embed_aspectRatio", prop: "aspectRatio", options: ["16:9", "4:3", "1:1", "9:16"] },
  ],
  // Phase D3 — token colours (semantic tones, not raw hex) + numeric visual props.
  icon: [
    { kind: "select", id: "icon_size", prop: "size", options: ["sm", "md", "lg", "xl"] },
    { kind: "select", id: "icon_tone", prop: "tone", options: ["muted", "text", "primary", "accent"] },
  ],
  shape: [
    { kind: "select", id: "shape_kind", prop: "kind", options: ["blob", "circle", "square", "triangle", "wave", "diagonal", "ring", "star"] },
    { kind: "select", id: "shape_tone", prop: "tone", options: ["primary", "accent", "muted", "text"] },
    { kind: "number", id: "shape_opacity", prop: "opacity", min: 0, max: 100, step: 5, unit: "%", default: 100 },
  ],
  chart: [
    { kind: "select", id: "chart_type", prop: "type", options: ["bar", "line", "area", "pie", "donut"] },
    { kind: "select", id: "chart_tone", prop: "tone", options: ["primary", "accent", "muted"] },
    { kind: "toggle", id: "chart_showValues", prop: "showValues", default: true },
  ],
  rating: [
    { kind: "number", id: "rating_max", prop: "max", min: 1, max: 10, step: 1, default: 5 },
    { kind: "toggle", id: "rating_showValue", prop: "showValue", default: true },
  ],
  progress: [
    { kind: "toggle", id: "progress_showValue", prop: "showValue", default: true },
  ],
  pricing: [
    { kind: "select", id: "pricing_columns", prop: "columns", options: ["2", "3", "4"], numeric: true },
  ],
};

/** The widget-specific design controls for a type (empty when none). */
export function getWidgetDesignProps(type: WidgetType): readonly DesignPropControl[] {
  return WIDGET_DESIGN_PROPS[type] ?? [];
}

/** True when this widget type has any curated widget-specific design control. */
export function hasWidgetDesignProps(type: WidgetType): boolean {
  return getWidgetDesignProps(type).length > 0;
}

/**
 * Build the single-key props patch for a select control. An empty string clears
 * the prop (reverts to the widget's default). Numeric selects coerce to Number.
 * Returns `undefined` for an out-of-allowlist value (defensive — the UI only
 * ever passes listed options).
 */
export function buildSelectPropPatch(
  control: DesignPropSelect,
  rawValue: string,
): Record<string, unknown> | undefined {
  if (rawValue === "") return { [control.prop]: undefined };
  if (!control.options.includes(rawValue)) return undefined;
  const value = control.numeric ? Number(rawValue) : rawValue;
  if (control.numeric && !Number.isFinite(value as number)) return undefined;
  return { [control.prop]: value };
}

/** Build the single-key props patch for a toggle control. */
export function buildTogglePropPatch(
  control: DesignPropToggle,
  checked: boolean,
): Record<string, unknown> {
  return { [control.prop]: checked };
}

/**
 * Build the single-key props patch for a numeric control, clamped to [min,max]
 * and snapped to the control's step. `undefined` clears the prop (⇒ default).
 */
export function buildNumberPropPatch(
  control: DesignPropNumber,
  value: number | undefined,
): Record<string, unknown> {
  if (value === undefined || !Number.isFinite(value)) {
    return { [control.prop]: undefined };
  }
  const step = control.step ?? 1;
  const snapped = Math.round(value / step) * step;
  const clamped = Math.max(control.min, Math.min(control.max, snapped));
  // Avoid FP dust from the divide/multiply (e.g. 0.30000000000000004).
  const rounded = Math.round(clamped * 1000) / 1000;
  return { [control.prop]: rounded };
}

/** Read the current select value as a string ("" when unset ⇒ default). */
export function readSelectPropValue(
  control: DesignPropSelect,
  props: Record<string, unknown> | undefined,
): string {
  const current = props?.[control.prop];
  if (current === undefined || current === null) return "";
  return String(current);
}

/** Read the current toggle value, falling back to the widget's default. */
export function readTogglePropValue(
  control: DesignPropToggle,
  props: Record<string, unknown> | undefined,
): boolean {
  const current = props?.[control.prop];
  return typeof current === "boolean" ? current : control.default;
}

/** Read the current numeric value, falling back to the widget's default. */
export function readNumberPropValue(
  control: DesignPropNumber,
  props: Record<string, unknown> | undefined,
): number {
  const current = props?.[control.prop];
  return typeof current === "number" && Number.isFinite(current)
    ? current
    : control.default;
}
