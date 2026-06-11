/**
 * BadgeWidget - public renderer for the `badge` leaf widget (X7O-E).
 *
 * RGL-free, SSR-safe, ZERO client JS. Plain text only; no link/icon/raw HTML.
 */

import type {
  BadgeSize,
  BadgeTone,
  BadgeVariant,
  BadgeWidgetProps,
} from "@/lib/grid-cms/schema";
import { normalizeBadgeProps } from "@/lib/grid-cms/badge-utils";

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-xs",
  md: "px-2.5 py-1 text-sm",
  lg: "px-3 py-1.5 text-base",
};

const toneVariantClasses: Record<BadgeTone, Record<BadgeVariant, string>> = {
  default: {
    solid: "bg-[var(--cms-color-text,#0f172a)] text-[var(--cms-color-background,#ffffff)]",
    soft: "bg-[var(--cms-color-surface,#ffffff)] text-[var(--cms-color-text,#0f172a)] ring-[var(--cms-color-border,#e5e7eb)]",
    outline: "text-[var(--cms-color-text,#0f172a)] ring-[var(--cms-color-border,#e5e7eb)]",
  },
  brand: {
    solid: "bg-[var(--cms-color-primary,#4f46e5)] text-white",
    soft: "bg-[var(--cms-color-primary,#4f46e5)]/10 text-[var(--cms-color-primary,#4f46e5)] ring-[var(--cms-color-primary,#4f46e5)]/20",
    outline: "text-[var(--cms-color-primary,#4f46e5)] ring-[var(--cms-color-primary,#4f46e5)]",
  },
  success: {
    solid: "bg-emerald-600 text-white",
    soft: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    outline: "text-emerald-700 ring-emerald-500",
  },
  warning: {
    solid: "bg-amber-500 text-white",
    soft: "bg-amber-50 text-amber-800 ring-amber-200",
    outline: "text-amber-800 ring-amber-500",
  },
  danger: {
    solid: "bg-red-600 text-white",
    soft: "bg-red-50 text-red-700 ring-red-200",
    outline: "text-red-700 ring-red-500",
  },
  muted: {
    solid: "bg-[var(--cms-color-muted-text,#64748b)] text-white",
    soft: "bg-[var(--cms-color-border,#e5e7eb)]/60 text-[var(--cms-color-muted-text,#64748b)] ring-[var(--cms-color-border,#e5e7eb)]",
    outline: "text-[var(--cms-color-muted-text,#64748b)] ring-[var(--cms-color-border,#e5e7eb)]",
  },
};

export function BadgeWidget({ props }: { props: BadgeWidgetProps }) {
  const normalized = normalizeBadgeProps(props);
  const text = normalized.text.trim();
  if (!text) return null;

  return (
    <span
      data-widget="badge"
      data-widget-type="badge"
      className={`inline-flex max-w-full items-center rounded-full font-medium leading-none ring-1 ring-inset ${sizeClasses[normalized.size]} ${toneVariantClasses[normalized.tone][normalized.variant]}`}
      style={{ color: "var(--cms-widget-text-color)" }}
    >
      {text}
    </span>
  );
}
