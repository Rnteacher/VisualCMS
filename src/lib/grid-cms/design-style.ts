/**
 * Shared Design/Advanced model foundation.
 *
 * These types are library-agnostic and token-first. They do not resolve to
 * CSS, editor UI, renderer props, or database tables in this phase.
 */

import { normalizeSectionAnchorId } from "./section-style";
import { normalizeScopedCss } from "./scoped-css";
import {
  normalizeVisibilityConditions,
  validateVisibilityConditions,
  type VisibilityCondition,
} from "./conditions";
import {
  normalizeWrapperLink,
  sanitizeHref,
  type WrapperLink,
} from "./wrapper-link";
import {
  normalizeTooltip,
  TOOLTIP_PLACEMENTS,
  type WidgetTooltip,
} from "./tooltip";

// ---------------------------------------------------------------------------
// Token allowlists
// ---------------------------------------------------------------------------

export const DESIGN_COLOR_TOKENS = [
  "primary",
  "secondary",
  "accent",
  "background",
  "surface",
  "text",
  "mutedText",
  "border",
] as const;

export type DesignColorToken = (typeof DESIGN_COLOR_TOKENS)[number];

export const DESIGN_FONT_TOKENS = ["heading", "body"] as const;

export type DesignFontToken = (typeof DESIGN_FONT_TOKENS)[number];

export const DESIGN_SPACING_TOKENS = [
  "none",
  "xs",
  "sm",
  "md",
  "lg",
  "xl",
] as const;

export type DesignSpacingToken = (typeof DESIGN_SPACING_TOKENS)[number];

export const DESIGN_RADIUS_TOKENS = [
  "none",
  "sm",
  "md",
  "lg",
  "xl",
  "full",
] as const;

export type DesignRadiusToken = (typeof DESIGN_RADIUS_TOKENS)[number];

export const DESIGN_SHADOW_TOKENS = ["none", "sm", "md", "lg"] as const;

export type DesignShadowToken = (typeof DESIGN_SHADOW_TOKENS)[number];

export const DESIGN_HORIZONTAL_ALIGN_TOKENS = [
  "start",
  "center",
  "end",
  "stretch",
] as const;

export type DesignHorizontalAlignToken =
  (typeof DESIGN_HORIZONTAL_ALIGN_TOKENS)[number];

export const DESIGN_TEXT_ALIGN_TOKENS = [
  "start",
  "center",
  "end",
  "justify",
] as const;

export type DesignTextAlignToken = (typeof DESIGN_TEXT_ALIGN_TOKENS)[number];

export const DESIGN_VERTICAL_ALIGN_TOKENS = [
  "start",
  "center",
  "end",
  "stretch",
] as const;

export type DesignVerticalAlignToken =
  (typeof DESIGN_VERTICAL_ALIGN_TOKENS)[number];

export const DESIGN_TYPOGRAPHY_SIZE_TOKENS = [
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
] as const;

export type DesignTypographySizeToken =
  (typeof DESIGN_TYPOGRAPHY_SIZE_TOKENS)[number];

export const DESIGN_FONT_WEIGHT_TOKENS = [
  "normal",
  "medium",
  "semibold",
  "bold",
] as const;

export type DesignFontWeightToken =
  (typeof DESIGN_FONT_WEIGHT_TOKENS)[number];

export const DESIGN_LINE_HEIGHT_TOKENS = [
  "tight",
  "normal",
  "relaxed",
] as const;

export type DesignLineHeightToken = (typeof DESIGN_LINE_HEIGHT_TOKENS)[number];

export const DESIGN_BORDER_WIDTH_TOKENS = [
  "none",
  "sm",
  "md",
  "lg",
] as const;

export type DesignBorderWidthToken =
  (typeof DESIGN_BORDER_WIDTH_TOKENS)[number];

export const DESIGN_BORDER_STYLE_TOKENS = [
  "none",
  "solid",
  "dashed",
  "dotted",
] as const;

export type DesignBorderStyleToken =
  (typeof DESIGN_BORDER_STYLE_TOKENS)[number];

export const DESIGN_WIDTH_BEHAVIOR_TOKENS = [
  "auto",
  "fit",
  "full",
  "stretch",
] as const;

export type DesignWidthBehaviorToken =
  (typeof DESIGN_WIDTH_BEHAVIOR_TOKENS)[number];

export type DesignColorValue =
  | { kind: "token"; token: DesignColorToken }
  | { kind: "custom"; hex: string };

export type DesignFontFamilyValue =
  | DesignFontToken
  | { kind: "custom"; value: string };

export type DesignTypographySizeValue =
  | DesignTypographySizeToken
  | { kind: "custom"; px: number };

export type DesignLineHeightValue =
  | DesignLineHeightToken
  | { kind: "custom"; value: number };

export type DesignBorder = {
  width?: DesignBorderWidthToken | number;
  colorToken?: DesignColorToken;
  color?: DesignColorValue;
  style?: DesignBorderStyleToken;
  radius?: DesignRadiusToken | number;
};

export type DesignBoxShadow = {
  enabled?: boolean;
  offsetX?: number;
  offsetY?: number;
  blur?: number;
  spread?: number;
  color?: DesignColorValue;
  opacity?: number;
  preset?: DesignShadowToken;
};

export type DesignTextShadow = {
  enabled?: boolean;
  offsetX?: number;
  offsetY?: number;
  blur?: number;
  color?: DesignColorValue;
  opacity?: number;
};

export const DESIGN_BORDER_WIDTH_MIN = 0;
export const DESIGN_BORDER_WIDTH_MAX = 12;
export const DESIGN_RADIUS_PX_MIN = 0;
export const DESIGN_RADIUS_PX_MAX = 120;
export const DESIGN_FONT_SIZE_PX_MIN = 8;
export const DESIGN_FONT_SIZE_PX_MAX = 96;
export const DESIGN_FONT_WEIGHT_MIN = 100;
export const DESIGN_FONT_WEIGHT_MAX = 900;
export const DESIGN_LINE_HEIGHT_MIN = 0.8;
export const DESIGN_LINE_HEIGHT_MAX = 3;
export const DESIGN_LETTER_SPACING_MIN = -5;
export const DESIGN_LETTER_SPACING_MAX = 20;
export const DESIGN_BOX_SHADOW_OFFSET_MIN = -100;
export const DESIGN_BOX_SHADOW_OFFSET_MAX = 100;
export const DESIGN_BOX_SHADOW_BLUR_MIN = 0;
export const DESIGN_BOX_SHADOW_BLUR_MAX = 160;
export const DESIGN_BOX_SHADOW_SPREAD_MIN = -80;
export const DESIGN_BOX_SHADOW_SPREAD_MAX = 80;
export const DESIGN_TEXT_SHADOW_OFFSET_MIN = -50;
export const DESIGN_TEXT_SHADOW_OFFSET_MAX = 50;
export const DESIGN_TEXT_SHADOW_BLUR_MIN = 0;
export const DESIGN_TEXT_SHADOW_BLUR_MAX = 80;
export const DESIGN_OPACITY_MIN = 0;
export const DESIGN_OPACITY_MAX = 100;

// ---------------------------------------------------------------------------
// Numeric box spacing (Elementor-like) — Phase X8H
// ---------------------------------------------------------------------------

/** Inclusive numeric range (px) allowed for a box-spacing side. */
export const DESIGN_BOX_SPACING_MIN = 0;
export const DESIGN_BOX_SPACING_MAX = 200;

/**
 * Per-side numeric spacing in pixels.
 *
 * `linked` is a UI hint only — when true, all defined sides hold the same
 * value and the inspector shows a single "all sides" input. The renderer
 * always reads the four sides directly and ignores `linked`.
 *
 * Only `unit: "px"` is supported. No raw strings, %, rem, em, calc, or var.
 */
export type DesignBoxSpacing = {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  linked?: boolean;
  unit?: "px";
};

/**
 * Numeric spacing container stored under `widget.style.spacingBox` (sibling to
 * `props`).
 *
 * `margin` is intentionally absent: true outside margin cannot be applied
 * safely inside the absolutely-positioned, fixed-size, overflow-hidden RGL grid
 * items without clipping content (see docs/design-advanced-controls-plan.md and
 * PROJECT_STATE Phase X8H). Padding is inside spacing and is safe.
 */
export type DesignSpacingBox = {
  padding?: DesignBoxSpacing;
};

// ---------------------------------------------------------------------------
// Shared model
// ---------------------------------------------------------------------------

/**
 * One color stop in a gradient background (Phase B1). Reuses the shared color
 * value model (custom hex or theme token), so theme tokens resolve to CSS vars.
 */
export type DesignGradientStop = {
  color: DesignColorValue;
  /** Optional position percent (0–100). Absent ⇒ the browser distributes evenly. */
  position?: number;
};

/** Gradient geometry: a `linear-gradient` (angle) or a centred `radial-gradient`. */
export type DesignGradientType = "linear" | "radial";
export const DESIGN_GRADIENT_TYPES: readonly DesignGradientType[] = ["linear", "radial"];

/**
 * A gradient background (Phase B1). A 2–3-stop `linear` (bounded angle) or
 * centred `radial` gradient, emitted as `background-image: linear-gradient(...)` /
 * `radial-gradient(...)` by the sanitized style pipeline — pure CSS, no client JS.
 * (`angle` is ignored for `radial`.)
 */
export type DesignGradient = {
  type: DesignGradientType;
  /** Angle in degrees, 0–360 (linear only; ignored for radial). */
  angle: number;
  /** 2–3 color stops. */
  stops: DesignGradientStop[];
  /**
   * B1 — animate the gradient (a slow CSS background-position pan, zero-JS).
   * Reduced-motion disables it (see `.vc-gradient-animated` in globals.css).
   */
  animated?: boolean;
};

export const DESIGN_GRADIENT_MIN_STOPS = 2;
export const DESIGN_GRADIENT_MAX_STOPS = 3;
export const DESIGN_GRADIENT_ANGLE_MIN = 0;
export const DESIGN_GRADIENT_ANGLE_MAX = 360;

export type DesignStyle = {
  /**
   * Legacy token-based spacing (X8D). Retained for backward compatibility with
   * existing saved layouts and rendering; not surfaced in the UI as of X8H.
   */
  spacing?: {
    margin?: DesignSpacingToken;
    padding?: DesignSpacingToken;
    gap?: DesignSpacingToken;
  };
  /** Numeric (px) box spacing — Elementor-like padding controls (X8H). */
  spacingBox?: DesignSpacingBox;
  background?: {
    color?: DesignColorValue;
    /** Legacy X8I-A token field. Normalized/rendered alongside `color`. */
    colorToken?: DesignColorToken;
    /** Gradient fill (Phase B1). When present, emitted as `background-image`
     *  over the solid `color`/`colorToken`. */
    gradient?: DesignGradient;
  };
  typography?: {
    fontFamily?: DesignFontFamilyValue;
    fontSize?: DesignTypographySizeValue;
    fontToken?: DesignFontToken;
    size?: DesignTypographySizeValue;
    weight?: DesignFontWeightToken | number;
    lineHeight?: DesignLineHeightValue;
    letterSpacing?: number;
    textAlign?: DesignTextAlignToken;
  };
  color?: {
    text?: DesignColorValue;
    /** Legacy X8I-A token field. Normalized/rendered alongside `text`. */
    textToken?: DesignColorToken;
    link?: DesignColorValue;
    linkToken?: DesignColorToken;
  };
  border?: DesignBorder;
  shadow?: DesignShadowToken | DesignBoxShadow;
  textShadow?: DesignTextShadow;
  alignment?: {
    horizontal?: DesignHorizontalAlignToken;
    vertical?: DesignVerticalAlignToken;
    width?: DesignWidthBehaviorToken;
  };
};

export type DesignVisibility = {
  hideDesktop?: boolean;
  hideTablet?: boolean;
  hideMobile?: boolean;
};

/**
 * Sticky positioning mode (Phase C3).
 *
 * - `"section"`: `position: sticky` pinned to the top of the scroll viewport,
 *   naturally bounded by the widget's section (its grid containing block) — pure
 *   CSS, zero JS, degrades to plain flow with JS off.
 * - `"until"` (Milestone 1): pins (across sections) until a sentinel element —
 *   referenced by id (`untilId`, e.g. a downstream section anchor) — reaches the
 *   top. Needs `runtime/sticky.js` (placeholder + fixed + scroll). **JS off ⇒
 *   plain flow** (accepted degradation), so the renderer emits NO sticky CSS for
 *   this mode, only the runtime's data attributes.
 *
 * - `"page"` (Milestone 4): pins for the WHOLE page once it would scroll off —
 *   never releases. Same runtime mechanism as `until` (fixed cell + placeholder)
 *   but with no sentinel, so the cell stays pinned to the bottom of the page.
 *   **JS off ⇒ plain flow** (the renderer emits NO sticky CSS), like `until`.
 */
export type DesignStickyMode = "section" | "until" | "page";

/** Top offset token applied while a sticky widget is pinned (Phase C3). */
export type DesignStickyOffset = "none" | "sm" | "md" | "lg";

export const DESIGN_STICKY_MODES: readonly DesignStickyMode[] = ["section", "until", "page"];
export const DESIGN_STICKY_OFFSETS: readonly DesignStickyOffset[] = [
  "none",
  "sm",
  "md",
  "lg",
];

export type DesignAdvanced = {
  /**
   * Safe HTML id/anchor value. Normalized with normalizeSectionAnchorId.
   */
  htmlId?: string;
  /**
   * Sanitized class token list. This is not raw CSS.
   */
  className?: string;
  /**
   * D6 (M5 #17) — scoped custom CSS: a canonical `prop: value; …` string of
   * ALLOWLISTED declarations only (see `scoped-css.ts`). Applied as inline style
   * on the widget wrapper, so it is scoped to that element by construction.
   */
  customCss?: string;
  visibility?: DesignVisibility;
  stacking?: {
    /**
     * Bounded integer stacking order (-10..100). Applied by the public renderer
     * (Phase C2) via `resolveWidgetZIndex`: overlay items default to
     * `OVERLAY_BASE_Z_INDEX` and this overrides it; flow items emit a z-index
     * only when this is set.
     */
    zIndex?: number;
  };
  /**
   * Sticky positioning (Phase C3). Applied by the public renderer via
   * `resolveStickyStyle`. Absent ⇒ normal flow (legacy unchanged). `mode` is
   * required when present.
   */
  sticky?: {
    mode: DesignStickyMode;
    offset?: DesignStickyOffset;
    /** `until` mode only — the sentinel element id to release at (sanitized). */
    untilId?: string;
  };
  /**
   * Visibility conditions (Phase B3) — an AND-list. Server-evaluable conditions
   * (e.g. `dateRange`) are filtered by the public renderer, removing the widget
   * from the HTML entirely. See `conditions.ts`.
   */
  conditions?: VisibilityCondition[];
  accessibility?: {
    ariaLabel?: string;
  };
  /**
   * Wrapper link (Phase W1) — makes the whole widget a sanitized clickable link.
   * Applied by the public renderer as an `<a>` wrapper for eligible widget types.
   * See `wrapper-link.ts`.
   */
  wrapperLink?: WrapperLink;
  /**
   * Tooltip (Milestone 1) — a whole-widget hover/focus tooltip. Applied by the
   * public renderer as a `data-tooltip` attribute + `vc-tooltip` class (pure CSS,
   * zero-JS). See `tooltip.ts`.
   */
  tooltip?: WidgetTooltip;
};

export type DesignValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

export function normalizeDesignStyle(value: unknown): DesignStyle | undefined {
  if (!isRecord(value)) return undefined;

  const spacing = normalizeGroup(value.spacing, {
    margin: DESIGN_SPACING_TOKENS,
    padding: DESIGN_SPACING_TOKENS,
    gap: DESIGN_SPACING_TOKENS,
  });
  const spacingBox = normalizeDesignSpacingBox(value.spacingBox);
  const background = normalizeBackground(value.background);
  const typography = normalizeTypography(value.typography);
  const color = normalizeColorGroup(value.color);
  const border = normalizeDesignBorder(value.border);
  const shadow = normalizeDesignShadow(value.shadow);
  const textShadow = normalizeDesignTextShadow(value.textShadow);
  const alignment = normalizeGroup(value.alignment, {
    horizontal: DESIGN_HORIZONTAL_ALIGN_TOKENS,
    vertical: DESIGN_VERTICAL_ALIGN_TOKENS,
    width: DESIGN_WIDTH_BEHAVIOR_TOKENS,
  });

  return emptyToUndefined({
    spacing,
    spacingBox,
    background,
    typography,
    color,
    border,
    shadow,
    textShadow,
    alignment,
  });
}

/**
 * Normalizes a single numeric box-spacing side: must be a finite number,
 * rounded to an integer, and clamped into [MIN, MAX]. Anything else (strings
 * like "10px", NaN, %, rem, calc, var, booleans) is dropped (returns
 * undefined).
 */
function normalizeBoxSpacingSide(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  if (rounded < DESIGN_BOX_SPACING_MIN) return DESIGN_BOX_SPACING_MIN;
  if (rounded > DESIGN_BOX_SPACING_MAX) return DESIGN_BOX_SPACING_MAX;
  return rounded;
}

export function normalizeDesignBoxSpacing(
  value: unknown,
): DesignBoxSpacing | undefined {
  if (!isRecord(value)) return undefined;

  const result: DesignBoxSpacing = {};
  for (const side of ["top", "right", "bottom", "left"] as const) {
    const normalized = normalizeBoxSpacingSide(value[side]);
    if (normalized !== undefined) result[side] = normalized;
  }

  const hasSide =
    result.top !== undefined ||
    result.right !== undefined ||
    result.bottom !== undefined ||
    result.left !== undefined;
  if (!hasSide) return undefined;

  if (value.linked === true) result.linked = true;
  result.unit = "px";
  return result;
}

export function normalizeDesignSpacingBox(
  value: unknown,
): DesignSpacingBox | undefined {
  if (!isRecord(value)) return undefined;
  const padding = normalizeDesignBoxSpacing(value.padding);
  return emptyToUndefined({ padding });
}

export function normalizeDesignHexColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    return `#${short[1]!
      .split("")
      .map((char) => `${char}${char}`)
      .join("")
      .toLowerCase()}`;
  }
  const long = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  return long ? `#${long[1]!.toLowerCase()}` : undefined;
}

export function normalizeDesignColorValue(
  value: unknown,
): DesignColorValue | undefined {
  if (!isRecord(value)) return undefined;

  if (value.kind === "token") {
    const token = normalizeToken(value.token, DESIGN_COLOR_TOKENS);
    return token ? { kind: "token", token } : undefined;
  }

  if (value.kind === "custom") {
    const hex = normalizeDesignHexColor(value.hex);
    return hex ? { kind: "custom", hex } : undefined;
  }

  return undefined;
}

function normalizeBackground(value: unknown): DesignStyle["background"] | undefined {
  if (!isRecord(value)) return undefined;
  const color = normalizeDesignColorValue(value.color);
  const colorToken = normalizeToken(value.colorToken, DESIGN_COLOR_TOKENS);
  const gradient = normalizeGradient(value.gradient);
  return emptyToUndefined({ color, colorToken, gradient });
}

function normalizeGradient(value: unknown): DesignGradient | undefined {
  if (!isRecord(value)) return undefined;
  // linear | radial. An unknown type drops the whole gradient (fail-safe).
  if (value.type !== "linear" && value.type !== "radial") return undefined;
  const type: DesignGradientType = value.type;

  const angle =
    normalizeBoundedInteger(
      value.angle,
      DESIGN_GRADIENT_ANGLE_MIN,
      DESIGN_GRADIENT_ANGLE_MAX,
    ) ?? 180;

  const rawStops = Array.isArray(value.stops) ? value.stops : [];
  const stops: DesignGradientStop[] = [];
  for (const raw of rawStops) {
    if (!isRecord(raw)) continue;
    const color = normalizeDesignColorValue(raw.color);
    if (!color) continue; // a stop with no resolvable color is dropped
    const position = normalizeBoundedInteger(raw.position, 0, 100);
    stops.push(position === undefined ? { color } : { color, position });
    if (stops.length >= DESIGN_GRADIENT_MAX_STOPS) break;
  }

  // A gradient needs at least two stops to render; otherwise drop it.
  if (stops.length < DESIGN_GRADIENT_MIN_STOPS) return undefined;
  const gradient: DesignGradient = { type, angle, stops };
  if (value.animated === true) gradient.animated = true;
  return gradient;
}

function normalizeColorGroup(value: unknown): DesignStyle["color"] | undefined {
  if (!isRecord(value)) return undefined;
  const text = normalizeDesignColorValue(value.text);
  const textToken = normalizeToken(value.textToken, DESIGN_COLOR_TOKENS);
  const link = normalizeDesignColorValue(value.link);
  const linkToken = normalizeToken(value.linkToken, DESIGN_COLOR_TOKENS);
  return emptyToUndefined({ text, textToken, link, linkToken });
}

function normalizeTypography(value: unknown): DesignStyle["typography"] | undefined {
  if (!isRecord(value)) return undefined;

  const fontFamily = normalizeDesignFontFamilyValue(value.fontFamily);
  const fontToken = normalizeToken(value.fontToken, DESIGN_FONT_TOKENS);
  const fontSize = normalizeDesignTypographySizeValue(value.fontSize);
  const size = normalizeDesignTypographySizeValue(value.size);
  const weight = normalizeDesignFontWeightValue(value.weight);
  const lineHeight = normalizeDesignLineHeightValue(value.lineHeight);
  const letterSpacing = normalizeBoundedNumber(
    value.letterSpacing,
    DESIGN_LETTER_SPACING_MIN,
    DESIGN_LETTER_SPACING_MAX,
    1,
  );
  const textAlign = normalizeToken(value.textAlign, DESIGN_TEXT_ALIGN_TOKENS);

  return emptyToUndefined({
    fontFamily,
    fontSize,
    fontToken,
    size,
    weight,
    lineHeight,
    letterSpacing,
    textAlign,
  });
}

function normalizeDesignFontFamilyValue(
  value: unknown,
): DesignFontFamilyValue | undefined {
  const token = normalizeToken(value, DESIGN_FONT_TOKENS);
  if (token) return token;

  if (!isRecord(value) || value.kind !== "custom") return undefined;
  if (typeof value.value !== "string") return undefined;
  const names = value.value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^[A-Za-z0-9 _-]{1,60}$/.test(part))
    .slice(0, 4);
  return names.length > 0
    ? { kind: "custom", value: names.join(", ") }
    : undefined;
}

function normalizeDesignTypographySizeValue(
  value: unknown,
): DesignTypographySizeValue | undefined {
  const token = normalizeToken(value, DESIGN_TYPOGRAPHY_SIZE_TOKENS);
  if (token) return token;
  if (!isRecord(value) || value.kind !== "custom") return undefined;
  const px = normalizeBoundedInteger(
    value.px,
    DESIGN_FONT_SIZE_PX_MIN,
    DESIGN_FONT_SIZE_PX_MAX,
  );
  return px !== undefined ? { kind: "custom", px } : undefined;
}

function normalizeDesignFontWeightValue(
  value: unknown,
): DesignFontWeightToken | number | undefined {
  const token = normalizeToken(value, DESIGN_FONT_WEIGHT_TOKENS);
  if (token) return token;
  const numeric = normalizeBoundedInteger(
    value,
    DESIGN_FONT_WEIGHT_MIN,
    DESIGN_FONT_WEIGHT_MAX,
  );
  if (numeric === undefined) return undefined;
  return Math.round(numeric / 100) * 100;
}

function normalizeDesignLineHeightValue(
  value: unknown,
): DesignLineHeightValue | undefined {
  const token = normalizeToken(value, DESIGN_LINE_HEIGHT_TOKENS);
  if (token) return token;
  if (!isRecord(value) || value.kind !== "custom") return undefined;
  const normalized = normalizeBoundedNumber(
    value.value,
    DESIGN_LINE_HEIGHT_MIN,
    DESIGN_LINE_HEIGHT_MAX,
    2,
  );
  return normalized !== undefined
    ? { kind: "custom", value: normalized }
    : undefined;
}

export function normalizeDesignBorder(value: unknown): DesignBorder | undefined {
  if (!isRecord(value)) return undefined;

  const width =
    normalizeToken(value.width, DESIGN_BORDER_WIDTH_TOKENS) ??
    normalizeBoundedInteger(
      value.width,
      DESIGN_BORDER_WIDTH_MIN,
      DESIGN_BORDER_WIDTH_MAX,
    );
  const colorToken = normalizeToken(value.colorToken, DESIGN_COLOR_TOKENS);
  const color = normalizeDesignColorValue(value.color);
  const style = normalizeToken(value.style, DESIGN_BORDER_STYLE_TOKENS);
  const radius =
    normalizeToken(value.radius, DESIGN_RADIUS_TOKENS) ??
    normalizeBoundedInteger(value.radius, DESIGN_RADIUS_PX_MIN, DESIGN_RADIUS_PX_MAX);

  return emptyToUndefined({ width, colorToken, color, style, radius });
}

function normalizeDesignShadow(
  value: unknown,
): DesignStyle["shadow"] | undefined {
  const token = normalizeToken(value, DESIGN_SHADOW_TOKENS);
  if (token) return token;
  if (!isRecord(value)) return undefined;

  const enabled = typeof value.enabled === "boolean" ? value.enabled : undefined;
  const offsetX = normalizeBoundedInteger(
    value.offsetX,
    DESIGN_BOX_SHADOW_OFFSET_MIN,
    DESIGN_BOX_SHADOW_OFFSET_MAX,
  );
  const offsetY = normalizeBoundedInteger(
    value.offsetY,
    DESIGN_BOX_SHADOW_OFFSET_MIN,
    DESIGN_BOX_SHADOW_OFFSET_MAX,
  );
  const blur = normalizeBoundedInteger(
    value.blur,
    DESIGN_BOX_SHADOW_BLUR_MIN,
    DESIGN_BOX_SHADOW_BLUR_MAX,
  );
  const spread = normalizeBoundedInteger(
    value.spread,
    DESIGN_BOX_SHADOW_SPREAD_MIN,
    DESIGN_BOX_SHADOW_SPREAD_MAX,
  );
  const color = normalizeDesignColorValue(value.color);
  const opacity = normalizeBoundedInteger(
    value.opacity,
    DESIGN_OPACITY_MIN,
    DESIGN_OPACITY_MAX,
  );
  const preset = normalizeToken(value.preset, DESIGN_SHADOW_TOKENS);

  return emptyToUndefined({
    enabled,
    offsetX,
    offsetY,
    blur,
    spread,
    color,
    opacity,
    preset,
  });
}

function normalizeDesignTextShadow(value: unknown): DesignTextShadow | undefined {
  if (!isRecord(value)) return undefined;
  const enabled = typeof value.enabled === "boolean" ? value.enabled : undefined;
  const offsetX = normalizeBoundedInteger(
    value.offsetX,
    DESIGN_TEXT_SHADOW_OFFSET_MIN,
    DESIGN_TEXT_SHADOW_OFFSET_MAX,
  );
  const offsetY = normalizeBoundedInteger(
    value.offsetY,
    DESIGN_TEXT_SHADOW_OFFSET_MIN,
    DESIGN_TEXT_SHADOW_OFFSET_MAX,
  );
  const blur = normalizeBoundedInteger(
    value.blur,
    DESIGN_TEXT_SHADOW_BLUR_MIN,
    DESIGN_TEXT_SHADOW_BLUR_MAX,
  );
  const color = normalizeDesignColorValue(value.color);
  const opacity = normalizeBoundedInteger(
    value.opacity,
    DESIGN_OPACITY_MIN,
    DESIGN_OPACITY_MAX,
  );

  return emptyToUndefined({ enabled, offsetX, offsetY, blur, color, opacity });
}

export function normalizeDesignAdvanced(
  value: unknown,
): DesignAdvanced | undefined {
  if (!isRecord(value)) return undefined;

  const htmlId =
    typeof value.htmlId === "string"
      ? normalizeSectionAnchorId(value.htmlId)
      : undefined;
  const className =
    typeof value.className === "string"
      ? normalizeDesignClassName(value.className)
      : undefined;
  const customCss = normalizeScopedCss(value.customCss);
  const visibility = normalizeVisibility(value.visibility);
  const stacking = normalizeStacking(value.stacking);
  const sticky = normalizeSticky(value.sticky);
  const conditions = normalizeVisibilityConditions(value.conditions);
  const accessibility = normalizeAccessibility(value.accessibility);
  const wrapperLink = normalizeWrapperLink(value.wrapperLink);
  const tooltip = normalizeTooltip(value.tooltip);

  return emptyToUndefined({
    htmlId,
    className,
    customCss,
    visibility,
    stacking,
    sticky,
    conditions,
    accessibility,
    wrapperLink,
    tooltip,
  });
}

export function normalizeDesignClassName(input: string): string | undefined {
  const tokens = input
    .trim()
    .split(/\s+/)
    .filter((token) => /^[A-Za-z0-9_-]{1,64}$/.test(token))
    .slice(0, 12);

  return tokens.length > 0 ? tokens.join(" ") : undefined;
}

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------

export function validateDesignStyle(value: unknown): DesignValidationResult {
  if (value === undefined || value === null) return { ok: true };
  if (!isRecord(value)) return validationErrors(["style must be an object"]);

  const errors: string[] = [];
  assertKnownKeys(value, "style", [
    "spacing",
    "spacingBox",
    "background",
    "typography",
    "color",
    "border",
    "shadow",
    "textShadow",
    "alignment",
  ], errors);

  validateTokenGroup(value.spacing, "style.spacing", {
    margin: DESIGN_SPACING_TOKENS,
    padding: DESIGN_SPACING_TOKENS,
    gap: DESIGN_SPACING_TOKENS,
  }, errors);
  validateSpacingBox(value.spacingBox, errors);
  validateBackground(value.background, errors);
  validateTypography(value.typography, errors);
  validateColorGroup(value.color, errors);
  validateBorder(value.border, errors);
  validateShadow(value.shadow, errors);
  validateTextShadow(value.textShadow, errors);
  validateTokenGroup(value.alignment, "style.alignment", {
    horizontal: DESIGN_HORIZONTAL_ALIGN_TOKENS,
    vertical: DESIGN_VERTICAL_ALIGN_TOKENS,
    width: DESIGN_WIDTH_BEHAVIOR_TOKENS,
  }, errors);

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

export function validateDesignAdvanced(value: unknown): DesignValidationResult {
  if (value === undefined || value === null) return { ok: true };
  if (!isRecord(value)) return validationErrors(["advanced must be an object"]);

  const errors: string[] = [];
  assertKnownKeys(value, "advanced", [
    "htmlId",
    "className",
    "customCss",
    "visibility",
    "stacking",
    "sticky",
    "conditions",
    "accessibility",
    "wrapperLink",
    "tooltip",
  ], errors);

  if (value.customCss !== undefined) {
    // Must be a string already canonicalised to allowlisted declarations only.
    if (typeof value.customCss !== "string" || normalizeScopedCss(value.customCss) !== value.customCss) {
      errors.push("advanced.customCss must be a canonical allowlisted scoped-CSS string");
    }
  }

  if (value.tooltip !== undefined) {
    const tip = value.tooltip;
    if (typeof tip !== "object" || tip === null) {
      errors.push("advanced.tooltip must be an object");
    } else {
      const tt = tip as { text?: unknown; placement?: unknown };
      for (const k of Object.keys(tt)) {
        if (k !== "text" && k !== "placement") {
          errors.push(`advanced.tooltip has unknown key "${k}"`);
        }
      }
      if (typeof tt.text !== "string" || tt.text.trim() === "") {
        errors.push("advanced.tooltip.text must be a non-empty string");
      }
      if (tt.placement !== undefined && !(TOOLTIP_PLACEMENTS as readonly string[]).includes(tt.placement as string)) {
        errors.push("advanced.tooltip.placement must be top|bottom|left|right");
      }
    }
  }

  if (value.wrapperLink !== undefined) {
    const wl = value.wrapperLink;
    if (typeof wl !== "object" || wl === null) {
      errors.push("advanced.wrapperLink must be an object");
    } else {
      const link = wl as { href?: unknown; newTab?: unknown };
      for (const k of Object.keys(link)) {
        if (k !== "href" && k !== "newTab") {
          errors.push(`advanced.wrapperLink has unknown key "${k}"`);
        }
      }
      if (sanitizeHref(link.href) === null) {
        errors.push("advanced.wrapperLink.href must be a safe URL");
      }
      if (link.newTab !== undefined && typeof link.newTab !== "boolean") {
        errors.push("advanced.wrapperLink.newTab must be a boolean");
      }
    }
  }

  if (value.htmlId !== undefined) {
    if (
      typeof value.htmlId !== "string" ||
      normalizeSectionAnchorId(value.htmlId) !== value.htmlId
    ) {
      errors.push("advanced.htmlId must be a normalized HTML id token");
    }
  }

  if (value.className !== undefined) {
    if (
      typeof value.className !== "string" ||
      normalizeDesignClassName(value.className) !== value.className
    ) {
      errors.push("advanced.className must be a sanitized class token list");
    }
  }

  validateVisibility(value.visibility, errors);
  validateStacking(value.stacking, errors);
  validateSticky(value.sticky, errors);
  const conditionsResult = validateVisibilityConditions(value.conditions);
  if (!conditionsResult.ok) errors.push(...conditionsResult.errors);
  validateAccessibility(value.accessibility, errors);

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isToken<TToken extends string>(
  value: unknown,
  tokens: readonly TToken[],
): value is TToken {
  return typeof value === "string" && tokens.includes(value as TToken);
}

function normalizeToken<TToken extends string>(
  value: unknown,
  tokens: readonly TToken[],
): TToken | undefined {
  return isToken(value, tokens) ? value : undefined;
}

function normalizeBoundedInteger(
  value: unknown,
  min: number,
  max: number,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function normalizeBoundedNumber(
  value: unknown,
  min: number,
  max: number,
  decimals: number,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function normalizeGroup<
  TSpec extends Record<string, readonly string[]>,
  TResult extends {
    [K in keyof TSpec]?: TSpec[K][number];
  },
>(value: unknown, spec: TSpec): TResult | undefined {
  if (!isRecord(value)) return undefined;

  const result: Record<string, string> = {};
  for (const key of Object.keys(spec)) {
    const normalized = normalizeToken(value[key], spec[key]!);
    if (normalized !== undefined) {
      result[key] = normalized;
    }
  }

  return emptyToUndefined(result) as TResult | undefined;
}

function normalizeVisibility(value: unknown): DesignVisibility | undefined {
  if (!isRecord(value)) return undefined;

  return emptyToUndefined({
    hideDesktop:
      typeof value.hideDesktop === "boolean" ? value.hideDesktop : undefined,
    hideTablet:
      typeof value.hideTablet === "boolean" ? value.hideTablet : undefined,
    hideMobile:
      typeof value.hideMobile === "boolean" ? value.hideMobile : undefined,
  });
}

function normalizeStacking(
  value: unknown,
): DesignAdvanced["stacking"] | undefined {
  if (!isRecord(value)) return undefined;

  const zIndex = value.zIndex;
  if (
    typeof zIndex !== "number" ||
    !Number.isInteger(zIndex) ||
    zIndex < -10 ||
    zIndex > 100
  ) {
    return undefined;
  }

  return { zIndex };
}

function normalizeSticky(
  value: unknown,
): DesignAdvanced["sticky"] | undefined {
  if (!isRecord(value)) return undefined;

  // `mode` is required for sticky to be active; without a valid mode there is
  // nothing to apply, so drop the whole object (keeps `advanced` clean).
  const mode = normalizeToken(value.mode, DESIGN_STICKY_MODES);
  if (mode === undefined) return undefined;

  const offset = normalizeToken(value.offset, DESIGN_STICKY_OFFSETS);

  // `until` mode is meaningless without a sentinel id — drop to nothing (the
  // runtime would have no target). The id reuses the anchor-id sanitizer.
  if (mode === "until") {
    const untilId =
      typeof value.untilId === "string" ? normalizeSectionAnchorId(value.untilId) : undefined;
    if (!untilId) return undefined;
    return emptyToUndefined({ mode, offset, untilId });
  }
  return emptyToUndefined({ mode, offset });
}

function normalizeAccessibility(
  value: unknown,
): DesignAdvanced["accessibility"] | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.ariaLabel !== "string") return undefined;

  const ariaLabel = value.ariaLabel.trim().slice(0, 200);
  return ariaLabel ? { ariaLabel } : undefined;
}

function emptyToUndefined<T extends Record<string, unknown>>(
  value: T,
): T | undefined {
  for (const item of Object.values(value)) {
    if (item !== undefined) return value;
  }
  return undefined;
}

function validationErrors(errors: string[]): DesignValidationResult {
  return { ok: false, errors };
}

function assertKnownKeys(
  value: Record<string, unknown>,
  path: string,
  keys: readonly string[],
  errors: string[],
): void {
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      errors.push(`${path}.${key} is not supported`);
    }
  }
}

function validateTokenGroup(
  value: unknown,
  path: string,
  spec: Record<string, readonly string[]>,
  errors: string[],
): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`);
    return;
  }

  assertKnownKeys(value, path, Object.keys(spec), errors);

  for (const key of Object.keys(spec)) {
    validateOptionalToken(value[key], `${path}.${key}`, spec[key]!, errors);
  }
}

function validateOptionalToken(
  value: unknown,
  path: string,
  tokens: readonly string[],
  errors: string[],
): void {
  if (value === undefined) return;
  if (!isToken(value, tokens)) {
    errors.push(`${path} must be one of: ${tokens.join(", ")}`);
  }
}

function validateSpacingBox(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.spacingBox must be an object");
    return;
  }

  assertKnownKeys(value, "style.spacingBox", ["padding"], errors);
  validateBoxSpacing(value.padding, "style.spacingBox.padding", errors);
}

function validateBoxSpacing(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`);
    return;
  }

  assertKnownKeys(
    value,
    path,
    ["top", "right", "bottom", "left", "linked", "unit"],
    errors,
  );

  for (const side of ["top", "right", "bottom", "left"] as const) {
    const sideValue = value[side];
    if (sideValue === undefined) continue;
    if (
      typeof sideValue !== "number" ||
      !Number.isInteger(sideValue) ||
      sideValue < DESIGN_BOX_SPACING_MIN ||
      sideValue > DESIGN_BOX_SPACING_MAX
    ) {
      errors.push(
        `${path}.${side} must be an integer from ${DESIGN_BOX_SPACING_MIN} to ${DESIGN_BOX_SPACING_MAX}`,
      );
    }
  }

  if (value.linked !== undefined && value.linked !== true) {
    errors.push(`${path}.linked must be true when present`);
  }
  if (value.unit !== undefined && value.unit !== "px") {
    errors.push(`${path}.unit must be "px"`);
  }
}

function validateBackground(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.background must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.background",
    ["color", "colorToken", "gradient"],
    errors,
  );
  validateColorValue(value.color, "style.background.color", errors);
  validateOptionalToken(
    value.colorToken,
    "style.background.colorToken",
    DESIGN_COLOR_TOKENS,
    errors,
  );
  validateGradient(value.gradient, errors);
}

function validateGradient(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.background.gradient must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.background.gradient",
    ["type", "angle", "stops"],
    errors,
  );
  if (value.type !== "linear" && value.type !== "radial") {
    errors.push('style.background.gradient.type must be "linear" or "radial"');
  }
  if (
    value.angle !== undefined &&
    (typeof value.angle !== "number" ||
      !Number.isInteger(value.angle) ||
      value.angle < DESIGN_GRADIENT_ANGLE_MIN ||
      value.angle > DESIGN_GRADIENT_ANGLE_MAX)
  ) {
    errors.push(
      `style.background.gradient.angle must be an integer ${DESIGN_GRADIENT_ANGLE_MIN}-${DESIGN_GRADIENT_ANGLE_MAX}`,
    );
  }
  if (!Array.isArray(value.stops)) {
    errors.push("style.background.gradient.stops must be an array");
    return;
  }
  if (
    value.stops.length < DESIGN_GRADIENT_MIN_STOPS ||
    value.stops.length > DESIGN_GRADIENT_MAX_STOPS
  ) {
    errors.push(
      `style.background.gradient.stops must have ${DESIGN_GRADIENT_MIN_STOPS}-${DESIGN_GRADIENT_MAX_STOPS} entries`,
    );
  }
  value.stops.forEach((stop, i) => {
    if (!isRecord(stop)) {
      errors.push(`style.background.gradient.stops[${i}] must be an object`);
      return;
    }
    assertKnownKeys(
      stop,
      `style.background.gradient.stops[${i}]`,
      ["color", "position"],
      errors,
    );
    if (stop.color === undefined) {
      errors.push(`style.background.gradient.stops[${i}].color is required`);
    } else {
      validateColorValue(
        stop.color,
        `style.background.gradient.stops[${i}].color`,
        errors,
      );
    }
    if (
      stop.position !== undefined &&
      (typeof stop.position !== "number" ||
        !Number.isInteger(stop.position) ||
        stop.position < 0 ||
        stop.position > 100)
    ) {
      errors.push(
        `style.background.gradient.stops[${i}].position must be an integer 0-100`,
      );
    }
  });
}

function validateColorGroup(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.color must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.color",
    ["text", "textToken", "link", "linkToken"],
    errors,
  );
  validateColorValue(value.text, "style.color.text", errors);
  validateOptionalToken(
    value.textToken,
    "style.color.textToken",
    DESIGN_COLOR_TOKENS,
    errors,
  );
  validateColorValue(value.link, "style.color.link", errors);
  validateOptionalToken(
    value.linkToken,
    "style.color.linkToken",
    DESIGN_COLOR_TOKENS,
    errors,
  );
}

function validateColorValue(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`);
    return;
  }
  assertKnownKeys(value, path, ["kind", "token", "hex"], errors);
  if (value.kind === "token") {
    validateOptionalToken(value.token, `${path}.token`, DESIGN_COLOR_TOKENS, errors);
    if (!isToken(value.token, DESIGN_COLOR_TOKENS)) {
      errors.push(`${path}.token is required for token colors`);
    }
    return;
  }
  if (value.kind === "custom") {
    if (normalizeDesignHexColor(value.hex) !== value.hex) {
      errors.push(`${path}.hex must be normalized #rrggbb`);
    }
    return;
  }
  errors.push(`${path}.kind must be token or custom`);
}

function validateTypography(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.typography must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.typography",
    [
      "fontFamily",
      "fontSize",
      "fontToken",
      "size",
      "weight",
      "lineHeight",
      "letterSpacing",
      "textAlign",
    ],
    errors,
  );
  validateFontFamilyValue(value.fontFamily, "style.typography.fontFamily", errors);
  validateTypographySizeValue(value.fontSize, "style.typography.fontSize", errors);
  validateOptionalToken(
    value.fontToken,
    "style.typography.fontToken",
    DESIGN_FONT_TOKENS,
    errors,
  );
  validateTypographySizeValue(value.size, "style.typography.size", errors);
  validateFontWeightValue(value.weight, "style.typography.weight", errors);
  validateLineHeightValue(value.lineHeight, "style.typography.lineHeight", errors);
  validateBoundedNumberValue(
    value.letterSpacing,
    "style.typography.letterSpacing",
    DESIGN_LETTER_SPACING_MIN,
    DESIGN_LETTER_SPACING_MAX,
    errors,
  );
  validateOptionalToken(
    value.textAlign,
    "style.typography.textAlign",
    DESIGN_TEXT_ALIGN_TOKENS,
    errors,
  );
}

function validateFontFamilyValue(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (isToken(value, DESIGN_FONT_TOKENS)) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be a font token or custom object`);
    return;
  }
  assertKnownKeys(value, path, ["kind", "value"], errors);
  const normalized = normalizeDesignFontFamilyValue(value);
  if (
    value.kind !== "custom" ||
    typeof value.value !== "string" ||
    typeof normalized !== "object" ||
    normalized.kind !== "custom"
  ) {
    errors.push(`${path} must be a safe custom font family`);
  }
}

function validateTypographySizeValue(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (isToken(value, DESIGN_TYPOGRAPHY_SIZE_TOKENS)) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be a size token or custom object`);
    return;
  }
  assertKnownKeys(value, path, ["kind", "px"], errors);
  if (
    value.kind !== "custom" ||
    typeof value.px !== "number" ||
    !Number.isInteger(value.px) ||
    value.px < DESIGN_FONT_SIZE_PX_MIN ||
    value.px > DESIGN_FONT_SIZE_PX_MAX
  ) {
    errors.push(
      `${path}.px must be an integer from ${DESIGN_FONT_SIZE_PX_MIN} to ${DESIGN_FONT_SIZE_PX_MAX}`,
    );
  }
}

function validateFontWeightValue(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (isToken(value, DESIGN_FONT_WEIGHT_TOKENS)) return;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < DESIGN_FONT_WEIGHT_MIN ||
    value > DESIGN_FONT_WEIGHT_MAX ||
    value % 100 !== 0
  ) {
    errors.push(`${path} must be a token or 100-900 step 100`);
  }
}

function validateLineHeightValue(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (isToken(value, DESIGN_LINE_HEIGHT_TOKENS)) return;
  if (!isRecord(value)) {
    errors.push(`${path} must be a line-height token or custom object`);
    return;
  }
  assertKnownKeys(value, path, ["kind", "value"], errors);
  if (
    value.kind !== "custom" ||
    typeof value.value !== "number" ||
    value.value < DESIGN_LINE_HEIGHT_MIN ||
    value.value > DESIGN_LINE_HEIGHT_MAX
  ) {
    errors.push(
      `${path}.value must be a number from ${DESIGN_LINE_HEIGHT_MIN} to ${DESIGN_LINE_HEIGHT_MAX}`,
    );
  }
}

function validateBorder(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.border must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.border",
    ["width", "colorToken", "color", "style", "radius"],
    errors,
  );
  validateTokenOrInteger(
    value.width,
    "style.border.width",
    DESIGN_BORDER_WIDTH_TOKENS,
    DESIGN_BORDER_WIDTH_MIN,
    DESIGN_BORDER_WIDTH_MAX,
    errors,
  );
  validateOptionalToken(
    value.colorToken,
    "style.border.colorToken",
    DESIGN_COLOR_TOKENS,
    errors,
  );
  validateColorValue(value.color, "style.border.color", errors);
  validateOptionalToken(
    value.style,
    "style.border.style",
    DESIGN_BORDER_STYLE_TOKENS,
    errors,
  );
  validateTokenOrInteger(
    value.radius,
    "style.border.radius",
    DESIGN_RADIUS_TOKENS,
    DESIGN_RADIUS_PX_MIN,
    DESIGN_RADIUS_PX_MAX,
    errors,
  );
}

function validateShadow(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (isToken(value, DESIGN_SHADOW_TOKENS)) return;
  if (!isRecord(value)) {
    errors.push("style.shadow must be a token or object");
    return;
  }
  assertKnownKeys(
    value,
    "style.shadow",
    ["enabled", "offsetX", "offsetY", "blur", "spread", "color", "opacity", "preset"],
    errors,
  );
  validateOptionalBoolean(value.enabled, "style.shadow.enabled", errors);
  validateBoundedIntegerValue(
    value.offsetX,
    "style.shadow.offsetX",
    DESIGN_BOX_SHADOW_OFFSET_MIN,
    DESIGN_BOX_SHADOW_OFFSET_MAX,
    errors,
  );
  validateBoundedIntegerValue(
    value.offsetY,
    "style.shadow.offsetY",
    DESIGN_BOX_SHADOW_OFFSET_MIN,
    DESIGN_BOX_SHADOW_OFFSET_MAX,
    errors,
  );
  validateBoundedIntegerValue(
    value.blur,
    "style.shadow.blur",
    DESIGN_BOX_SHADOW_BLUR_MIN,
    DESIGN_BOX_SHADOW_BLUR_MAX,
    errors,
  );
  validateBoundedIntegerValue(
    value.spread,
    "style.shadow.spread",
    DESIGN_BOX_SHADOW_SPREAD_MIN,
    DESIGN_BOX_SHADOW_SPREAD_MAX,
    errors,
  );
  validateColorValue(value.color, "style.shadow.color", errors);
  validateBoundedIntegerValue(
    value.opacity,
    "style.shadow.opacity",
    DESIGN_OPACITY_MIN,
    DESIGN_OPACITY_MAX,
    errors,
  );
  validateOptionalToken(
    value.preset,
    "style.shadow.preset",
    DESIGN_SHADOW_TOKENS,
    errors,
  );
}

function validateTextShadow(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("style.textShadow must be an object");
    return;
  }
  assertKnownKeys(
    value,
    "style.textShadow",
    ["enabled", "offsetX", "offsetY", "blur", "color", "opacity"],
    errors,
  );
  validateOptionalBoolean(value.enabled, "style.textShadow.enabled", errors);
  validateBoundedIntegerValue(
    value.offsetX,
    "style.textShadow.offsetX",
    DESIGN_TEXT_SHADOW_OFFSET_MIN,
    DESIGN_TEXT_SHADOW_OFFSET_MAX,
    errors,
  );
  validateBoundedIntegerValue(
    value.offsetY,
    "style.textShadow.offsetY",
    DESIGN_TEXT_SHADOW_OFFSET_MIN,
    DESIGN_TEXT_SHADOW_OFFSET_MAX,
    errors,
  );
  validateBoundedIntegerValue(
    value.blur,
    "style.textShadow.blur",
    DESIGN_TEXT_SHADOW_BLUR_MIN,
    DESIGN_TEXT_SHADOW_BLUR_MAX,
    errors,
  );
  validateColorValue(value.color, "style.textShadow.color", errors);
  validateBoundedIntegerValue(
    value.opacity,
    "style.textShadow.opacity",
    DESIGN_OPACITY_MIN,
    DESIGN_OPACITY_MAX,
    errors,
  );
}

function validateTokenOrInteger(
  value: unknown,
  path: string,
  tokens: readonly string[],
  min: number,
  max: number,
  errors: string[],
): void {
  if (value === undefined) return;
  if (isToken(value, tokens)) return;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    errors.push(`${path} must be a token or integer from ${min} to ${max}`);
  }
}

function validateOptionalBoolean(
  value: unknown,
  path: string,
  errors: string[],
): void {
  if (value !== undefined && typeof value !== "boolean") {
    errors.push(`${path} must be a boolean`);
  }
}

function validateBoundedIntegerValue(
  value: unknown,
  path: string,
  min: number,
  max: number,
  errors: string[],
): void {
  if (value === undefined) return;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    errors.push(`${path} must be an integer from ${min} to ${max}`);
  }
}

function validateBoundedNumberValue(
  value: unknown,
  path: string,
  min: number,
  max: number,
  errors: string[],
): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    errors.push(`${path} must be a number from ${min} to ${max}`);
  }
}

function validateVisibility(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("advanced.visibility must be an object");
    return;
  }

  assertKnownKeys(value, "advanced.visibility", [
    "hideDesktop",
    "hideTablet",
    "hideMobile",
  ], errors);

  for (const key of ["hideDesktop", "hideTablet", "hideMobile"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "boolean") {
      errors.push(`advanced.visibility.${key} must be a boolean`);
    }
  }
}

function validateStacking(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("advanced.stacking must be an object");
    return;
  }

  assertKnownKeys(value, "advanced.stacking", ["zIndex"], errors);

  if (
    value.zIndex !== undefined &&
    (typeof value.zIndex !== "number" ||
      !Number.isInteger(value.zIndex) ||
      value.zIndex < -10 ||
      value.zIndex > 100)
  ) {
    errors.push("advanced.stacking.zIndex must be an integer from -10 to 100");
  }
}

function validateSticky(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("advanced.sticky must be an object");
    return;
  }

  assertKnownKeys(value, "advanced.sticky", ["mode", "offset", "untilId"], errors);

  if (!isToken(value.mode, DESIGN_STICKY_MODES)) {
    errors.push(
      `advanced.sticky.mode must be one of: ${DESIGN_STICKY_MODES.join(", ")}`,
    );
  }
  if (
    value.offset !== undefined &&
    !isToken(value.offset, DESIGN_STICKY_OFFSETS)
  ) {
    errors.push(
      `advanced.sticky.offset must be one of: ${DESIGN_STICKY_OFFSETS.join(", ")}`,
    );
  }
  // `until` requires a sentinel id; other modes must not carry one.
  if (value.mode === "until") {
    if (typeof value.untilId !== "string" || value.untilId.trim() === "") {
      errors.push("advanced.sticky.untilId is required for mode 'until'");
    }
  } else if (value.untilId !== undefined) {
    errors.push("advanced.sticky.untilId is only valid for mode 'until'");
  }
}

function validateAccessibility(value: unknown, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push("advanced.accessibility must be an object");
    return;
  }

  assertKnownKeys(value, "advanced.accessibility", ["ariaLabel"], errors);

  if (value.ariaLabel !== undefined) {
    if (
      typeof value.ariaLabel !== "string" ||
      value.ariaLabel.trim().length === 0 ||
      value.ariaLabel.length > 200
    ) {
      errors.push("advanced.accessibility.ariaLabel must be 1-200 characters");
    }
  }
}
