import type { CSSProperties } from "react";
import type { DesignStyle } from "./design-style";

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
  if (style.border?.radius) {
    const r = style.border.radius;
    if (r === "none") classes.push("rounded-none");
    else if (r === "sm") classes.push("rounded-sm");
    else if (r === "md") classes.push("rounded-md");
    else if (r === "lg") classes.push("rounded-lg");
    else if (r === "xl") classes.push("rounded-xl");
    else if (r === "full") classes.push("rounded-full");
  }

  // 4. Shadow
  if (style.shadow) {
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
  if (style.typography?.size) {
    const s = style.typography.size;
    if (s === "xs") classes.push("text-xs");
    else if (s === "sm") classes.push("text-sm");
    else if (s === "base") classes.push("text-base");
    else if (s === "lg") classes.push("text-lg");
    else if (s === "xl") classes.push("text-xl");
    else if (s === "2xl") classes.push("text-2xl");
    else if (s === "3xl") classes.push("text-3xl");
  }

  // 8. Font Weight
  if (style.typography?.weight) {
    const w = style.typography.weight;
    if (w === "normal") classes.push("font-normal");
    else if (w === "medium") classes.push("font-medium");
    else if (w === "semibold") classes.push("font-semibold");
    else if (w === "bold") classes.push("font-bold");
  }

  // 9. Line Height
  if (style.typography?.lineHeight) {
    const lh = style.typography.lineHeight;
    if (lh === "tight") classes.push("leading-tight");
    else if (lh === "normal") classes.push("leading-normal");
    else if (lh === "relaxed") classes.push("leading-relaxed");
  }

  return classes.join(" ");
}

/**
 * Maps background and text color tokens cleanly to theme CSS variable custom properties.
 */
export function getWidgetInlineStyle(style?: DesignStyle): CSSProperties | undefined {
  if (!style) return undefined;

  const inline: CSSProperties = {};

  if (style.background?.colorToken) {
    const token = style.background.colorToken;
    inline.backgroundColor = `var(--cms-color-${token})`;
  }

  if (style.color?.textToken) {
    const token = style.color.textToken;
    inline.color = `var(--cms-color-${token})`;
  }

  // fontToken: only allowlisted CSS variables; never raw font strings.
  if (style.typography?.fontToken) {
    const ft = style.typography.fontToken;
    if (ft === "heading") {
      inline.fontFamily = "var(--cms-font-heading, inherit)";
    } else if (ft === "body") {
      inline.fontFamily = "var(--cms-font-body, inherit)";
    }
  }

  return Object.keys(inline).length > 0 ? inline : undefined;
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
