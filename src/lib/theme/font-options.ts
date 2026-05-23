/**
 * Controlled allowlist of Hebrew-compatible font-family CSS values.
 *
 * Rules:
 * - Values are font-family CSS strings only (e.g. "'Heebo', sans-serif").
 * - Each value must be a member of this list to be accepted by the server action.
 * - Do not load fonts here — this file only defines token values.
 * - No React, no Supabase, no package imports.
 */

export const ALLOWED_THEME_FONT_FAMILIES = [
  "'Heebo', sans-serif",
  "'Assistant', sans-serif",
  "'Rubik', sans-serif",
  "'Varela Round', sans-serif",
  "'Secular One', sans-serif",
  "'Alef', sans-serif",
  "'Noto Sans Hebrew', sans-serif",
] as const;

export type ThemeFontFamily = (typeof ALLOWED_THEME_FONT_FAMILIES)[number];

export function isAllowedThemeFontFamily(
  value: unknown,
): value is ThemeFontFamily {
  return (
    typeof value === "string" &&
    (ALLOWED_THEME_FONT_FAMILIES as readonly string[]).includes(value)
  );
}

export function normalizeThemeFontFamily(
  value: unknown,
  fallback: ThemeFontFamily,
): ThemeFontFamily {
  return isAllowedThemeFontFamily(value) ? value : fallback;
}

/** Human-readable display name for each font family (for UI selects). */
export const FONT_FAMILY_DISPLAY_NAMES: Record<ThemeFontFamily, string> = {
  "'Heebo', sans-serif": "Heebo",
  "'Assistant', sans-serif": "Assistant",
  "'Rubik', sans-serif": "Rubik",
  "'Varela Round', sans-serif": "Varela Round",
  "'Secular One', sans-serif": "Secular One",
  "'Alef', sans-serif": "Alef",
  "'Noto Sans Hebrew', sans-serif": "Noto Sans Hebrew",
};
