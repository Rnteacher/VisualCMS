/**
 * Controlled allowlists for button token editing.
 *
 * Rules:
 * - Pure TypeScript — no React, no Supabase, no external package imports.
 * - Values must be members of these lists to be accepted by the server action.
 * - `ThemeButtonStyle` is the same union as `ButtonStyle` in schema.ts;
 *   imported here to keep this file self-contained and avoid circular deps.
 */

import type { ButtonStyle } from "./schema";

// ---------------------------------------------------------------------------
// Button style
// ---------------------------------------------------------------------------

export const ALLOWED_BUTTON_STYLES = [
  "filled",
  "outline",
  "ghost",
] as const satisfies readonly ButtonStyle[];

/** Identical to `ButtonStyle` from schema.ts; provided here for convenience. */
export type ThemeButtonStyle = (typeof ALLOWED_BUTTON_STYLES)[number];

export function isAllowedThemeButtonStyle(
  value: unknown,
): value is ThemeButtonStyle {
  return (
    typeof value === "string" &&
    (ALLOWED_BUTTON_STYLES as readonly string[]).includes(value)
  );
}

export function normalizeThemeButtonStyle(
  value: unknown,
  fallback: ThemeButtonStyle,
): ThemeButtonStyle {
  return isAllowedThemeButtonStyle(value) ? value : fallback;
}

/** Human-readable display name for each button style (for UI selects). */
export const BUTTON_STYLE_DISPLAY_NAMES: Record<ThemeButtonStyle, string> = {
  filled: "Filled",
  outline: "Outline",
  ghost: "Ghost",
};

// ---------------------------------------------------------------------------
// Button radius
// ---------------------------------------------------------------------------

/**
 * Controlled allowlist of safe CSS border-radius values for buttons.
 * Includes the DEFAULT_THEME value ("0.375rem") so the default is always valid.
 */
export const ALLOWED_BUTTON_RADII = [
  "0rem",
  "0.25rem",
  "0.375rem",
  "0.5rem",
  "0.75rem",
  "9999px",
] as const;

export type ThemeButtonRadius = (typeof ALLOWED_BUTTON_RADII)[number];

export function isAllowedThemeButtonRadius(
  value: unknown,
): value is ThemeButtonRadius {
  return (
    typeof value === "string" &&
    (ALLOWED_BUTTON_RADII as readonly string[]).includes(value)
  );
}

export function normalizeThemeButtonRadius(
  value: unknown,
  fallback: ThemeButtonRadius,
): ThemeButtonRadius {
  return isAllowedThemeButtonRadius(value) ? value : fallback;
}

/** Human-readable display name for each button radius value (for UI selects). */
export const BUTTON_RADIUS_DISPLAY_NAMES: Record<ThemeButtonRadius, string> = {
  "0rem": "None",
  "0.25rem": "Small",
  "0.375rem": "Medium",
  "0.5rem": "Large",
  "0.75rem": "X-Large",
  "9999px": "Pill",
};
