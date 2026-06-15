/**
 * button-utils — pure normalizer + appearance helper for Button v2 (Phase W1).
 *
 * Button v2 is additive: the existing `{label, href, variant}` still works, plus
 * a self-contained `buttonStyle` (filled/outline/ghost/soft), `size`, `fullWidth`,
 * and an optional curated `icon`. Appearance is emitted as bounded inline CSS over
 * the existing `.cms-themed-button` class — no new arbitrary CSS, no JS.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

import type { CSSProperties } from "react";
import { isIconName } from "./foundation-widgets";
import type {
  ButtonSize,
  ButtonStyleKind,
  ButtonWidgetProps,
} from "./schema";

export const BUTTON_STYLES: readonly ButtonStyleKind[] = [
  "filled",
  "outline",
  "ghost",
  "soft",
];
export const BUTTON_SIZES: readonly ButtonSize[] = ["sm", "md", "lg"];
export const BUTTON_VARIANTS = ["primary", "secondary", "accent"] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

const MAX_LABEL_LENGTH = 120;
const DEFAULT_STYLE: ButtonStyleKind = "filled";
const DEFAULT_SIZE: ButtonSize = "md";

const VARIANT_VAR: Record<ButtonVariant, string> = {
  primary: "var(--cms-color-primary, #2563eb)",
  secondary: "var(--cms-color-secondary, #0f766e)",
  accent: "var(--cms-color-accent, #f97316)",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

const ICON_PX: Record<ButtonSize, number> = { sm: 15, md: 17, lg: 20 };

export type NormalizedButtonProps = {
  label: string;
  href: string;
  variant: ButtonVariant;
  buttonStyle: ButtonStyleKind;
  size: ButtonSize;
  fullWidth: boolean;
  icon?: string;
  iconPosition: "start" | "end";
};

function coerce(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export function normalizeButtonProps(props: unknown): NormalizedButtonProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<ButtonWidgetProps>)
      : {};
  const variant: ButtonVariant = (BUTTON_VARIANTS as readonly string[]).includes(
    raw.variant as string,
  )
    ? (raw.variant as ButtonVariant)
    : "primary";
  const out: NormalizedButtonProps = {
    label: coerce(raw.label, MAX_LABEL_LENGTH),
    href: typeof raw.href === "string" ? raw.href : "",
    variant,
    buttonStyle: BUTTON_STYLES.includes(raw.buttonStyle as ButtonStyleKind)
      ? (raw.buttonStyle as ButtonStyleKind)
      : DEFAULT_STYLE,
    size: BUTTON_SIZES.includes(raw.size as ButtonSize)
      ? (raw.size as ButtonSize)
      : DEFAULT_SIZE,
    fullWidth: raw.fullWidth === true,
    iconPosition: raw.iconPosition === "end" ? "end" : "start",
  };
  if (isIconName(raw.icon)) out.icon = raw.icon;
  return out;
}

/** Tailwind layout classes for a normalized button (size, full-width, icon gap). */
export function getButtonLayoutClassName(n: NormalizedButtonProps): string {
  const classes = ["inline-flex", "items-center", "font-semibold", SIZE_CLASS[n.size]];
  if (n.fullWidth) classes.push("w-full", "justify-center");
  else classes.push("w-fit");
  if (n.icon) classes.push("gap-2");
  return classes.join(" ");
}

/**
 * Bounded inline appearance for a normalized button. `filled` relies on the
 * `.cms-themed-button` class default (variant colour via `--cms-color-primary`);
 * `outline`/`ghost`/`soft` override background/border/text to the variant colour.
 * Only CSS variables + `color-mix` over those variables are emitted — no raw input.
 */
export function getButtonAppearanceStyle(n: NormalizedButtonProps): CSSProperties {
  const color = VARIANT_VAR[n.variant];
  const base = { "--cms-color-primary": color } as CSSProperties;
  switch (n.buttonStyle) {
    case "outline":
      return { ...base, backgroundColor: "transparent", borderColor: color, color };
    case "ghost":
      return { ...base, backgroundColor: "transparent", borderColor: "transparent", color };
    case "soft":
      return {
        ...base,
        backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
        borderColor: "transparent",
        color,
      };
    case "filled":
    default:
      return base;
  }
}

export function getButtonIconSize(n: NormalizedButtonProps): number {
  return ICON_PX[n.size];
}

export function setButtonOptions(
  props: ButtonWidgetProps,
  patch: Partial<
    Pick<ButtonWidgetProps, "buttonStyle" | "size" | "fullWidth" | "icon" | "iconPosition">
  >,
): ButtonWidgetProps {
  const n = normalizeButtonProps(props);
  const next: ButtonWidgetProps = {
    label: n.label,
    href: n.href,
    variant: n.variant,
    buttonStyle: n.buttonStyle,
    size: n.size,
    fullWidth: n.fullWidth,
    iconPosition: n.iconPosition,
  };
  if (n.icon) next.icon = n.icon;

  if (patch.buttonStyle !== undefined && BUTTON_STYLES.includes(patch.buttonStyle)) {
    next.buttonStyle = patch.buttonStyle;
  }
  if (patch.size !== undefined && BUTTON_SIZES.includes(patch.size)) {
    next.size = patch.size;
  }
  if (patch.fullWidth !== undefined) next.fullWidth = patch.fullWidth === true;
  if (patch.iconPosition !== undefined) {
    next.iconPosition = patch.iconPosition === "end" ? "end" : "start";
  }
  if ("icon" in patch) {
    if (isIconName(patch.icon)) next.icon = patch.icon;
    else delete next.icon;
  }
  return next;
}
