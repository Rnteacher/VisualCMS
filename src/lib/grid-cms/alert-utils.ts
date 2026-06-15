/**
 * alert-utils — Phase W2 (alert / callout widget)
 *
 * Pure, dependency-free helpers for the `alert` leaf widget: a semantic
 * info / success / warning / error callout box. The widget is **pure HTML + CSS**
 * — no client JS, no runtime gate. Variant skins live in globals.css
 * (`.vc-alert-<variant>`).
 */

/** The four conventional alert variants. */
export const ALERT_VARIANTS = ["info", "success", "warning", "error"] as const;
export type AlertVariant = (typeof ALERT_VARIANTS)[number];

export const DEFAULT_ALERT_VARIANT: AlertVariant = "info";

export type AlertWidgetProps = {
  /** Semantic colour/meaning. Defaults to `info`. */
  variant?: AlertVariant;
  /** Optional bold lead line. */
  title?: string;
  /** Body text. */
  text?: string;
  /** Show the per-variant leading icon. Defaults to `true`. */
  showIcon?: boolean;
};

/** Coerce an unknown value to a valid AlertVariant (default `info`). */
export function normalizeAlertVariant(value: unknown): AlertVariant {
  return typeof value === "string" && (ALERT_VARIANTS as readonly string[]).includes(value)
    ? (value as AlertVariant)
    : DEFAULT_ALERT_VARIANT;
}

/** Normalise alert props: coerce variant, trim strings, default showIcon=true. */
export function normalizeAlertProps(props: AlertWidgetProps | undefined | null): AlertWidgetProps {
  const p = props ?? {};
  const out: AlertWidgetProps = {
    variant: normalizeAlertVariant(p.variant),
    showIcon: p.showIcon !== false,
  };
  const title = typeof p.title === "string" ? p.title.trim() : "";
  const text = typeof p.text === "string" ? p.text.trim() : "";
  if (title) out.title = title;
  if (text) out.text = text;
  return out;
}

/** Root class list for an alert of the given (already-normalised) variant. */
export function getAlertClassName(variant: AlertVariant): string {
  return `vc-alert vc-alert-${variant}`;
}

/**
 * ARIA role for the variant. warning/error are assertive-ish ("alert");
 * info/success are passive ("status"). Static SSR content, but the role still
 * conveys severity to assistive tech.
 */
export function getAlertRole(variant: AlertVariant): "alert" | "status" {
  return variant === "error" || variant === "warning" ? "alert" : "status";
}

/** Immutable setter used by the inspector. Returns a NEW props object. */
export function setAlertOptions(
  current: AlertWidgetProps,
  patch: Partial<AlertWidgetProps>,
): AlertWidgetProps {
  return { ...current, ...patch };
}
