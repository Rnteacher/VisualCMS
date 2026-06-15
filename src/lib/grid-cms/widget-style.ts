import type { CSSProperties } from "react";
import type {
  DesignColorValue,
  DesignGradient,
  DesignStyle,
} from "./design-style";

/**
 * Maps widget visual design tokens to Tailwind utility classes.
 * Uses logical logical layout positioning for RTL-safe start/end block alignment.
 */
export function getWidgetStyleClassName(style?: DesignStyle): string {
  if (!style) return "";

  const classes: string[] = [];

  // 1. Spacing - Padding
  if (style.spacing?.padding) {
    const p = style.spacing.padding;
    if (p === "none") classes.push("p-0");
    else if (p === "xs") classes.push("p-1");
    else if (p === "sm") classes.push("p-2");
    else if (p === "md") classes.push("p-4");
    else if (p === "lg") classes.push("p-6");
    else if (p === "xl") classes.push("p-8");
  }

  // 2. Spacing - Margin
  if (style.spacing?.margin) {
    const m = style.spacing.margin;
    if (m === "none") classes.push("m-0");
    else if (m === "xs") classes.push("m-1");
    else if (m === "sm") classes.push("m-2");
    else if (m === "md") classes.push("m-4");
    else if (m === "lg") classes.push("m-6");
    else if (m === "xl") classes.push("m-8");
  }

  // 3. Border Radius
  if (typeof style.border?.radius === "string") {
    const r = style.border.radius;
    if (r === "none") classes.push("rounded-none");
    else if (r === "sm") classes.push("rounded-sm");
    else if (r === "md") classes.push("rounded-md");
    else if (r === "lg") classes.push("rounded-lg");
    else if (r === "xl") classes.push("rounded-xl");
    else if (r === "full") classes.push("rounded-full");
  }

  // 4. Shadow
  if (typeof style.shadow === "string") {
    const s = style.shadow;
    if (s === "none") classes.push("shadow-none");
    else if (s === "sm") classes.push("shadow-sm");
    else if (s === "md") classes.push("shadow-md");
    else if (s === "lg") classes.push("shadow-lg");
  }

  // 5. Horizontal Alignment
  if (style.alignment?.horizontal) {
    const h = style.alignment.horizontal;
    if (h === "start") classes.push("me-auto w-fit");
    else if (h === "center") classes.push("mx-auto w-fit");
    else if (h === "end") classes.push("ms-auto w-fit");
    else if (h === "stretch") classes.push("w-full");
  }

  // 6. Text Alignment
  if (style.typography?.textAlign) {
    const t = style.typography.textAlign;
    if (t === "start") classes.push("text-start");
    else if (t === "center") classes.push("text-center");
    else if (t === "end") classes.push("text-end");
    else if (t === "justify") classes.push("text-justify");
  }

  // 7. Font Size
  const fontSize = style.typography?.fontSize ?? style.typography?.size;
  if (typeof fontSize === "string") {
    const s = fontSize;
    if (s === "xs") classes.push("text-xs");
    else if (s === "sm") classes.push("text-sm");
    else if (s === "base") classes.push("text-base");
    else if (s === "lg") classes.push("text-lg");
    else if (s === "xl") classes.push("text-xl");
    else if (s === "2xl") classes.push("text-2xl");
    else if (s === "3xl") classes.push("text-3xl");
  }

  // 8. Font Weight
  if (typeof style.typography?.weight === "string") {
    const w = style.typography.weight;
    if (w === "normal") classes.push("font-normal");
    else if (w === "medium") classes.push("font-medium");
    else if (w === "semibold") classes.push("font-semibold");
    else if (w === "bold") classes.push("font-bold");
  }

  // 9. Line Height
  if (typeof style.typography?.lineHeight === "string") {
    const lh = style.typography.lineHeight;
    if (lh === "tight") classes.push("leading-tight");
    else if (lh === "normal") classes.push("leading-normal");
    else if (lh === "relaxed") classes.push("leading-relaxed");
  }

  // 10. B1 — animated gradient (CSS background-position pan; reduced-motion-safe).
  if (style.background?.gradient?.animated) {
    classes.push("vc-gradient-animated");
  }

  return classes.join(" ");
}

/**
 * Maps background and text color tokens cleanly to theme CSS variable custom properties.
 */
export function getWidgetInlineStyle(style?: DesignStyle): CSSProperties | undefined {
  if (!style) return undefined;

  const inline: CSSProperties & {
    "--cms-widget-text-color"?: string;
    "--cms-widget-background-color"?: string;
  } = {};

  const backgroundColor = resolveDesignColor(
    style.background?.color,
    style.background?.colorToken,
  );
  if (backgroundColor) {
    inline.backgroundColor = backgroundColor;
    inline["--cms-widget-background-color"] = backgroundColor;
  }

  // B1: a gradient renders as a background-image layer over the solid color.
  const gradientCss = buildGradientCss(style.background?.gradient);
  if (gradientCss) {
    inline.backgroundImage = gradientCss;
  }

  const textColor = resolveDesignColor(style.color?.text, style.color?.textToken);
  if (textColor) {
    const value = textColor;
    inline.color = value;
    inline["--cms-widget-text-color"] = value;
  }

  // fontToken: only allowlisted CSS variables; never raw font strings.
  const fontFamily = style.typography?.fontFamily ?? style.typography?.fontToken;
  if (fontFamily) {
    const ft = fontFamily;
    if (ft === "heading") {
      inline.fontFamily = "var(--cms-font-heading, inherit)";
    } else if (ft === "body") {
      inline.fontFamily = "var(--cms-font-body, inherit)";
    } else if (typeof ft === "object" && ft.kind === "custom") {
      inline.fontFamily = `${ft.value}, var(--cms-font-body, sans-serif)`;
    }
  }

  const fontSize = style.typography?.fontSize ?? style.typography?.size;
  if (typeof fontSize === "object" && fontSize.kind === "custom") {
    inline.fontSize = `${fontSize.px}px`;
  }
  if (typeof style.typography?.weight === "number") {
    inline.fontWeight = style.typography.weight;
  }
  const lineHeight = style.typography?.lineHeight;
  if (typeof lineHeight === "object" && lineHeight.kind === "custom") {
    inline.lineHeight = String(lineHeight.value);
  }
  if (typeof style.typography?.letterSpacing === "number") {
    inline.letterSpacing = `${style.typography.letterSpacing}px`;
  }

  const borderInline = getBorderInlineStyle(style);
  Object.assign(inline, borderInline);

  if (typeof style.shadow === "object") {
    const boxShadow = getBoxShadowCss(style.shadow);
    if (boxShadow) inline.boxShadow = boxShadow;
  }

  const textShadow = getTextShadowCss(style.textShadow);
  if (textShadow) inline.textShadow = textShadow;

  return Object.keys(inline).length > 0 ? inline : undefined;
}

function resolveDesignColor(
  value?: DesignColorValue,
  legacyToken?: string,
): string | undefined {
  if (value?.kind === "custom") return value.hex;
  const token = value?.kind === "token" ? value.token : legacyToken;
  return token ? `var(--cms-color-${token})` : undefined;
}

/**
 * Builds a sanitized `linear-gradient(...)` CSS string from a normalized
 * `DesignGradient`, or `undefined` when it cannot render (fewer than two
 * resolvable stops). Each stop colour goes through `resolveDesignColor`, so only
 * custom hex or theme-token CSS variables ever reach the output — no raw input.
 * Pure; exported for the renderer + assertions.
 */
export function buildGradientCss(
  gradient?: DesignGradient,
): string | undefined {
  if (!gradient || (gradient.type !== "linear" && gradient.type !== "radial")) {
    return undefined;
  }
  if (!Array.isArray(gradient.stops) || gradient.stops.length < 2) {
    return undefined;
  }

  const parts: string[] = [];
  for (const stop of gradient.stops) {
    const color = resolveDesignColor(stop.color);
    if (!color) continue;
    parts.push(
      typeof stop.position === "number"
        ? `${color} ${stop.position}%`
        : color,
    );
  }
  if (parts.length < 2) return undefined;

  // Radial ignores the angle (centred circle); linear uses the bounded angle.
  if (gradient.type === "radial") {
    return `radial-gradient(circle, ${parts.join(", ")})`;
  }
  const angle = Number.isFinite(gradient.angle) ? gradient.angle : 180;
  return `linear-gradient(${angle}deg, ${parts.join(", ")})`;
}

function getBorderInlineStyle(style: DesignStyle): CSSProperties | undefined {
  const border = style.border;
  if (!border) return undefined;

  const inline: CSSProperties = {};
  if (typeof border.radius === "number") {
    inline.borderRadius = `${border.radius}px`;
  }

  const borderWidth =
    typeof border.width === "number"
      ? border.width
      : border.width === "none"
        ? 0
        : border.width === "sm"
          ? 1
          : border.width === "md"
            ? 2
            : border.width === "lg"
              ? 4
              : undefined;

  if (borderWidth !== undefined) inline.borderWidth = `${borderWidth}px`;
  if (border.style) inline.borderStyle = border.style;

  const borderColor = resolveDesignColor(border.color, border.colorToken);
  if (borderColor) inline.borderColor = borderColor;

  return Object.keys(inline).length > 0 ? inline : undefined;
}

function getBoxShadowCss(shadow: NonNullable<DesignStyle["shadow"]>): string | undefined {
  if (typeof shadow !== "object") return undefined;
  if (shadow.enabled === false) return "none";
  if (shadow.enabled !== true) return undefined;

  const color = withOpacity(resolveDesignColor(shadow.color, undefined) ?? "#000000", shadow.opacity ?? 25);
  return `${shadow.offsetX ?? 0}px ${shadow.offsetY ?? 8}px ${shadow.blur ?? 24}px ${shadow.spread ?? 0}px ${color}`;
}

function getTextShadowCss(shadow?: DesignStyle["textShadow"]): string | undefined {
  if (!shadow) return undefined;
  if (shadow.enabled === false) return "none";
  if (shadow.enabled !== true) return undefined;

  const color = withOpacity(resolveDesignColor(shadow.color, undefined) ?? "#000000", shadow.opacity ?? 35);
  return `${shadow.offsetX ?? 0}px ${shadow.offsetY ?? 2}px ${shadow.blur ?? 6}px ${color}`;
}

function withOpacity(color: string, opacity: number): string {
  if (!color.startsWith("#") || color.length !== 7) return color;
  const alpha = Math.max(0, Math.min(100, opacity)) / 100;
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/**
 * Maps numeric (px) box padding to safe inline CSS using RTL-aware logical
 * properties. Only generated from normalized numbers — never raw strings.
 *
 * Side → logical property mapping (per Phase X8H spec):
 *   top    → paddingBlockStart
 *   right  → paddingInlineEnd
 *   bottom → paddingBlockEnd
 *   left   → paddingInlineStart
 *
 * Margin is intentionally not emitted: it cannot be applied safely inside the
 * fixed-size, overflow-hidden RGL grid items without clipping content.
 */
export function getWidgetSpacingStyle(
  style?: DesignStyle,
): CSSProperties | undefined {
  const padding = style?.spacingBox?.padding;
  if (!padding) return undefined;

  const inline: CSSProperties = {};
  if (typeof padding.top === "number") {
    inline.paddingBlockStart = `${padding.top}px`;
  }
  if (typeof padding.right === "number") {
    inline.paddingInlineEnd = `${padding.right}px`;
  }
  if (typeof padding.bottom === "number") {
    inline.paddingBlockEnd = `${padding.bottom}px`;
  }
  if (typeof padding.left === "number") {
    inline.paddingInlineStart = `${padding.left}px`;
  }

  return Object.keys(inline).length > 0 ? inline : undefined;
}
