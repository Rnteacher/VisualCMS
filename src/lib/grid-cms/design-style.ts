/**
 * Shared Design/Advanced model foundation.
 *
 * These types are library-agnostic and token-first. They do not resolve to
 * CSS, editor UI, renderer props, or database tables in this phase.
 */

import { normalizeSectionAnchorId } from "./section-style";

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
    colorToken?: DesignColorToken;
  };
  typography?: {
    fontToken?: DesignFontToken;
    size?: DesignTypographySizeToken;
    weight?: DesignFontWeightToken;
    lineHeight?: DesignLineHeightToken;
    textAlign?: DesignTextAlignToken;
  };
  color?: {
    textToken?: DesignColorToken;
    linkToken?: DesignColorToken;
  };
  border?: {
    width?: DesignBorderWidthToken;
    colorToken?: DesignColorToken;
    style?: DesignBorderStyleToken;
    radius?: DesignRadiusToken;
  };
  shadow?: DesignShadowToken;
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

export type DesignAdvanced = {
  /**
   * Safe HTML id/anchor value. Normalized with normalizeSectionAnchorId.
   */
  htmlId?: string;
  /**
   * Sanitized class token list. This is not raw CSS.
   */
  className?: string;
  visibility?: DesignVisibility;
  stacking?: {
    /**
     * Bounded integer placeholder for future layering controls.
     */
    zIndex?: number;
  };
  accessibility?: {
    ariaLabel?: string;
  };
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
  const background = normalizeGroup(value.background, {
    colorToken: DESIGN_COLOR_TOKENS,
  });
  const typography = normalizeGroup(value.typography, {
    fontToken: DESIGN_FONT_TOKENS,
    size: DESIGN_TYPOGRAPHY_SIZE_TOKENS,
    weight: DESIGN_FONT_WEIGHT_TOKENS,
    lineHeight: DESIGN_LINE_HEIGHT_TOKENS,
    textAlign: DESIGN_TEXT_ALIGN_TOKENS,
  });
  const color = normalizeGroup(value.color, {
    textToken: DESIGN_COLOR_TOKENS,
    linkToken: DESIGN_COLOR_TOKENS,
  });
  const border = normalizeGroup(value.border, {
    width: DESIGN_BORDER_WIDTH_TOKENS,
    colorToken: DESIGN_COLOR_TOKENS,
    style: DESIGN_BORDER_STYLE_TOKENS,
    radius: DESIGN_RADIUS_TOKENS,
  });
  const shadow = normalizeToken(value.shadow, DESIGN_SHADOW_TOKENS);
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
  const visibility = normalizeVisibility(value.visibility);
  const stacking = normalizeStacking(value.stacking);
  const accessibility = normalizeAccessibility(value.accessibility);

  return emptyToUndefined({
    htmlId,
    className,
    visibility,
    stacking,
    accessibility,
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
    "alignment",
  ], errors);

  validateTokenGroup(value.spacing, "style.spacing", {
    margin: DESIGN_SPACING_TOKENS,
    padding: DESIGN_SPACING_TOKENS,
    gap: DESIGN_SPACING_TOKENS,
  }, errors);
  validateSpacingBox(value.spacingBox, errors);
  validateTokenGroup(value.background, "style.background", {
    colorToken: DESIGN_COLOR_TOKENS,
  }, errors);
  validateTokenGroup(value.typography, "style.typography", {
    fontToken: DESIGN_FONT_TOKENS,
    size: DESIGN_TYPOGRAPHY_SIZE_TOKENS,
    weight: DESIGN_FONT_WEIGHT_TOKENS,
    lineHeight: DESIGN_LINE_HEIGHT_TOKENS,
    textAlign: DESIGN_TEXT_ALIGN_TOKENS,
  }, errors);
  validateTokenGroup(value.color, "style.color", {
    textToken: DESIGN_COLOR_TOKENS,
    linkToken: DESIGN_COLOR_TOKENS,
  }, errors);
  validateTokenGroup(value.border, "style.border", {
    width: DESIGN_BORDER_WIDTH_TOKENS,
    colorToken: DESIGN_COLOR_TOKENS,
    style: DESIGN_BORDER_STYLE_TOKENS,
    radius: DESIGN_RADIUS_TOKENS,
  }, errors);
  validateOptionalToken(value.shadow, "style.shadow", DESIGN_SHADOW_TOKENS, errors);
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
    "visibility",
    "stacking",
    "accessibility",
  ], errors);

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
