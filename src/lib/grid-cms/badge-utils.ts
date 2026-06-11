/**
 * badge-utils.ts - pure helpers for the `badge` leaf widget (X7O-E).
 *
 * A Badge is a small semantic label/pill. Plain text only: no icons, links,
 * arbitrary colors, raw HTML, SVG, or scripts.
 */

import type {
  BadgeSize,
  BadgeTone,
  BadgeVariant,
  BadgeWidgetProps,
} from "./schema";

export const BADGE_VARIANTS = ["solid", "soft", "outline"] as const;
export const BADGE_TONES = ["default", "brand", "success", "warning", "danger", "muted"] as const;
export const BADGE_SIZES = ["sm", "md", "lg"] as const;

const MAX_BADGE_TEXT_LENGTH = 80;
const DEFAULT_VARIANT: BadgeVariant = "soft";
const DEFAULT_TONE: BadgeTone = "default";
const DEFAULT_SIZE: BadgeSize = "md";

export type NormalizedBadgeProps = {
  text: string;
  variant: BadgeVariant;
  tone: BadgeTone;
  size: BadgeSize;
};

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeVariant(value: unknown): BadgeVariant {
  return BADGE_VARIANTS.includes(value as BadgeVariant)
    ? (value as BadgeVariant)
    : DEFAULT_VARIANT;
}

function normalizeTone(value: unknown): BadgeTone {
  return BADGE_TONES.includes(value as BadgeTone)
    ? (value as BadgeTone)
    : DEFAULT_TONE;
}

function normalizeSize(value: unknown): BadgeSize {
  return BADGE_SIZES.includes(value as BadgeSize)
    ? (value as BadgeSize)
    : DEFAULT_SIZE;
}

export function normalizeBadgeProps(props: unknown): NormalizedBadgeProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<BadgeWidgetProps>)
      : {};
  return {
    text: coerceString(raw.text, MAX_BADGE_TEXT_LENGTH),
    variant: normalizeVariant(raw.variant),
    tone: normalizeTone(raw.tone),
    size: normalizeSize(raw.size),
  };
}

export function setBadgeOptions(
  props: BadgeWidgetProps,
  patch: Partial<BadgeWidgetProps>,
): BadgeWidgetProps {
  const normalized = normalizeBadgeProps(props);
  return {
    text:
      patch.text !== undefined
        ? coerceString(patch.text, MAX_BADGE_TEXT_LENGTH)
        : normalized.text,
    variant:
      patch.variant !== undefined
        ? normalizeVariant(patch.variant)
        : normalized.variant,
    tone: patch.tone !== undefined ? normalizeTone(patch.tone) : normalized.tone,
    size: patch.size !== undefined ? normalizeSize(patch.size) : normalized.size,
  };
}
