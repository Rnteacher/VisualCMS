/**
 * image-utils — pure display helpers for Image v2 (Phase W1).
 *
 * Image v2 adds frame rounding and a focal point (object-position) used when the
 * image is cropped (`objectFit: "cover"`). These are additive and bounded; the
 * existing required fields (src/alt/aspectRatio/objectFit/caption) are unchanged.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

import type { ImageRadiusToken, ImageWidgetProps } from "./schema";

export const IMAGE_RADIUS_TOKENS: readonly ImageRadiusToken[] = [
  "none",
  "sm",
  "md",
  "lg",
  "xl",
  "full",
];

const DEFAULT_RADIUS: ImageRadiusToken = "lg";
const DEFAULT_FOCAL = 50;

const RADIUS_CLASS: Record<ImageRadiusToken, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  full: "rounded-full",
};

/** Clamps a focal-point coordinate to 0–100 (rounded). Default 50. */
export function clampFocal(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_FOCAL;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Validated rounding token (default "lg" to preserve the v1 look). */
export function normalizeImageRadius(value: unknown): ImageRadiusToken {
  return IMAGE_RADIUS_TOKENS.includes(value as ImageRadiusToken)
    ? (value as ImageRadiusToken)
    : DEFAULT_RADIUS;
}

/** Tailwind rounding class for the image frame. */
export function getImageRadiusClass(value: unknown): string {
  return RADIUS_CLASS[normalizeImageRadius(value)];
}

/**
 * `object-position` for the image, or `undefined` when the focal point is the
 * default centre OR the image is not cropped (`contain`). Only emitted when it
 * actually changes the crop. Returns a bounded `"<x>% <y>%"` string.
 */
export function getImageObjectPosition(
  props: Pick<ImageWidgetProps, "objectFit" | "focalX" | "focalY">,
): string | undefined {
  if (props.objectFit === "contain") return undefined;
  const hasFocal = props.focalX !== undefined || props.focalY !== undefined;
  if (!hasFocal) return undefined;
  const x = clampFocal(props.focalX);
  const y = clampFocal(props.focalY);
  if (x === DEFAULT_FOCAL && y === DEFAULT_FOCAL) return undefined;
  return `${x}% ${y}%`;
}

/** Editor helper: sets the v2 display fields, clamping/validating. Pure. */
export function setImageDisplay(
  props: ImageWidgetProps,
  patch: Partial<Pick<ImageWidgetProps, "rounded" | "focalX" | "focalY">>,
): ImageWidgetProps {
  const next: ImageWidgetProps = { ...props };
  if (patch.rounded !== undefined) next.rounded = normalizeImageRadius(patch.rounded);
  if (patch.focalX !== undefined) next.focalX = clampFocal(patch.focalX);
  if (patch.focalY !== undefined) next.focalY = clampFocal(patch.focalY);
  return next;
}
