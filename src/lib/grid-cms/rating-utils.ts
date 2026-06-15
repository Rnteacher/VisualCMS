/**
 * rating-utils.ts — pure helpers for the `rating` leaf widget (W2).
 *
 * A Rating widget shows a star rating (e.g. 4.5 / 5) as inline SVG stars with
 * fractional fill. Pure HTML + CSS, no client JS. NOT a Design Unit / Container.
 */

import type { RatingWidgetProps } from "./schema";

export const MAX_RATING_STARS = 10;
const DEFAULT_MAX = 5;
const MAX_LABEL_LENGTH = 80;

export type NormalizedRatingProps = {
  value: number;
  max: number;
  label: string;
  showValue: boolean;
};

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

/** Max stars, clamped to [1, MAX_RATING_STARS], default 5. */
export function clampRatingMax(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : DEFAULT_MAX;
  if (n < 1) return 1;
  if (n > MAX_RATING_STARS) return MAX_RATING_STARS;
  return n;
}

/** Rating value, clamped to [0, max] and rounded to the nearest 0.5. */
export function clampRatingValue(value: unknown, max: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const rounded = Math.round(n * 2) / 2;
  if (rounded < 0) return 0;
  if (rounded > max) return max;
  return rounded;
}

export function normalizeRatingProps(props: unknown): NormalizedRatingProps {
  const raw = typeof props === "object" && props !== null ? (props as Partial<RatingWidgetProps>) : {};
  const max = clampRatingMax(raw.max);
  return {
    max,
    value: clampRatingValue(raw.value, max),
    label: coerceString(raw.label, MAX_LABEL_LENGTH),
    showValue: raw.showValue !== false,
  };
}

export function setRatingOption(
  props: RatingWidgetProps,
  patch: Partial<Pick<RatingWidgetProps, "value" | "max" | "label" | "showValue">>,
): RatingWidgetProps {
  const n = normalizeRatingProps(props);
  const max = patch.max !== undefined ? clampRatingMax(patch.max) : n.max;
  return {
    ...n,
    max,
    // Re-clamp the value to the (possibly new) max.
    value: clampRatingValue(patch.value !== undefined ? patch.value : n.value, max),
    ...(patch.label !== undefined ? { label: coerceString(patch.label, MAX_LABEL_LENGTH) } : {}),
    ...(patch.showValue !== undefined ? { showValue: patch.showValue === true } : {}),
  };
}

/** Fill percentage (0–100) for the star at 1-based `index` given `value`. */
export function starFillPercent(index: number, value: number): number {
  const fill = value - (index - 1);
  if (fill <= 0) return 0;
  if (fill >= 1) return 100;
  return Math.round(fill * 100);
}
