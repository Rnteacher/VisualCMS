/**
 * editor-quick-style.ts — pure builders for the Phase C contextual design
 * toolbar. Each function takes the widget's current `style` and a chosen value
 * and returns the PARTIAL `DesignStyle` to hand to `updateWidgetStyle` (which
 * top-level-merges). Because that merge replaces a whole sub-object, we rebuild
 * the full sub-object here (merge current + change), mirroring the inspector's
 * `WidgetDesignControls` commit logic — so toolbar and inspector produce
 * byte-identical style writes. Only bounded tokens/values are ever emitted (no
 * raw CSS / className). Pure: no React/DOM; type-only imports keep it assertable.
 */

import type {
  DesignBorderStyleToken,
  DesignColorValue,
  DesignFontToken,
  DesignFontWeightToken,
  DesignRadiusToken,
  DesignShadowToken,
  DesignStyle,
  DesignTextAlignToken,
  DesignTypographySizeToken,
} from "./design-style";

/** Drop undefined keys, then collapse an empty object to undefined. */
function stripEmpty<T extends Record<string, unknown>>(o: T): T | undefined {
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  return Object.keys(o).length > 0 ? o : undefined;
}

/** Set (or clear, with `undefined`) the widget's TEXT color. */
export function setQuickTextColor(
  style: DesignStyle | undefined,
  value: DesignColorValue | undefined,
): Partial<DesignStyle> {
  return {
    color: stripEmpty({ ...(style?.color ?? {}), text: value, textToken: undefined }),
  };
}

/** Set (or clear) the widget's solid BACKGROUND color (any gradient is kept). */
export function setQuickBackgroundColor(
  style: DesignStyle | undefined,
  value: DesignColorValue | undefined,
): Partial<DesignStyle> {
  return {
    background: stripEmpty({
      ...(style?.background ?? {}),
      color: value,
      colorToken: undefined,
    }),
  };
}

/** Set (or clear) the widget's TEXT alignment. */
export function setQuickTextAlign(
  style: DesignStyle | undefined,
  token: DesignTextAlignToken | undefined,
): Partial<DesignStyle> {
  return {
    typography: stripEmpty({ ...(style?.typography ?? {}), textAlign: token }),
  };
}

/** Current text-color token (custom → "__custom", none → ""), for active state. */
export function readTextColorToken(style: DesignStyle | undefined): string {
  const v = style?.color?.text;
  if (v?.kind === "custom") return "__custom";
  if (v?.kind === "token") return v.token;
  return "";
}

/** Current background-color token (custom → "__custom", none → ""). */
export function readBackgroundColorToken(style: DesignStyle | undefined): string {
  const v = style?.background?.color;
  if (v?.kind === "custom") return "__custom";
  if (v?.kind === "token") return v.token;
  return "";
}

/** Current text alignment token, or "" when unset. */
export function readTextAlign(style: DesignStyle | undefined): string {
  return style?.typography?.textAlign ?? "";
}

// ── Typography ───────────────────────────────────────────────────────────────

export function setQuickFontToken(
  style: DesignStyle | undefined,
  token: DesignFontToken | undefined,
): Partial<DesignStyle> {
  return {
    typography: stripEmpty({ ...(style?.typography ?? {}), fontFamily: token, fontToken: undefined }),
  };
}
export function setQuickFontSize(
  style: DesignStyle | undefined,
  token: DesignTypographySizeToken | undefined,
): Partial<DesignStyle> {
  return {
    typography: stripEmpty({ ...(style?.typography ?? {}), fontSize: token, size: undefined }),
  };
}
export function setQuickFontWeight(
  style: DesignStyle | undefined,
  weight: DesignFontWeightToken | undefined,
): Partial<DesignStyle> {
  return { typography: stripEmpty({ ...(style?.typography ?? {}), weight }) };
}

/** Current font-family token ("" when unset or a custom value). */
export function readFontToken(style: DesignStyle | undefined): string {
  const f = style?.typography?.fontFamily;
  if (typeof f === "string") return f;
  return style?.typography?.fontToken ?? "";
}
/** Current font-size token ("" when unset or a custom px value). */
export function readFontSize(style: DesignStyle | undefined): string {
  const s = style?.typography?.fontSize ?? style?.typography?.size;
  return typeof s === "string" ? s : "";
}
/** Current font-weight token ("" when unset or a numeric weight). */
export function readFontWeight(style: DesignStyle | undefined): string {
  const w = style?.typography?.weight;
  return typeof w === "string" ? w : "";
}

// ── Border / radius ──────────────────────────────────────────────────────────

export function setQuickRadius(
  style: DesignStyle | undefined,
  token: DesignRadiusToken | undefined,
): Partial<DesignStyle> {
  return { border: stripEmpty({ ...(style?.border ?? {}), radius: token }) };
}
export function setQuickBorderWidth(
  style: DesignStyle | undefined,
  width: number | undefined,
): Partial<DesignStyle> {
  return { border: stripEmpty({ ...(style?.border ?? {}), width }) };
}
export function setQuickBorderStyle(
  style: DesignStyle | undefined,
  token: DesignBorderStyleToken | undefined,
): Partial<DesignStyle> {
  return { border: stripEmpty({ ...(style?.border ?? {}), style: token }) };
}
export function setQuickBorderColor(
  style: DesignStyle | undefined,
  value: DesignColorValue | undefined,
): Partial<DesignStyle> {
  return {
    border: stripEmpty({ ...(style?.border ?? {}), color: value, colorToken: undefined }),
  };
}

/** Current radius token ("" when unset or a custom px value). */
export function readRadius(style: DesignStyle | undefined): string {
  const r = style?.border?.radius;
  return typeof r === "string" ? r : "";
}
/** Current numeric border width (null when unset or a token). */
export function readBorderWidth(style: DesignStyle | undefined): number | null {
  const w = style?.border?.width;
  return typeof w === "number" ? w : null;
}
/** Current border-style token, or "" when unset. */
export function readBorderStyle(style: DesignStyle | undefined): string {
  return style?.border?.style ?? "";
}
/** Current border-color token (custom → "__custom", none → ""). */
export function readBorderColorToken(style: DesignStyle | undefined): string {
  const v = style?.border?.color;
  if (v?.kind === "custom") return "__custom";
  if (v?.kind === "token") return v.token;
  return "";
}

// ── Shadow ───────────────────────────────────────────────────────────────────

/** Set (or clear) the widget's shadow TOKEN (replaces any custom box shadow). */
export function setQuickShadow(
  style: DesignStyle | undefined,
  token: DesignShadowToken | undefined,
): Partial<DesignStyle> {
  return { shadow: token };
}
/** Current shadow token ("" when unset or a custom box shadow). */
export function readShadow(style: DesignStyle | undefined): string {
  const s = style?.shadow;
  return typeof s === "string" ? s : "";
}
