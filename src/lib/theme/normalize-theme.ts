import { DEFAULT_THEME } from "./default-theme";
import type { SiteTheme } from "./schema";
import {
  normalizeThemeButtonRadius,
  normalizeThemeButtonStyle,
  type ThemeButtonRadius,
} from "./button-options";
import {
  normalizeThemeFontFamily,
  type ThemeFontFamily,
} from "./font-options";
import { normalizeHeaderBehavior } from "./header-behavior";

const CSS_LENGTH_PATTERN = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em))$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getGroup(
  source: Record<string, unknown>,
  key: string
): Record<string, unknown> {
  const value = source[key];
  return isRecord(value) ? value : {};
}

function stringToken(
  source: Record<string, unknown>,
  key: string,
  fallback: string
): string {
  const value = source[key];
  return typeof value === "string" ? value : fallback;
}

function positiveNumberToken(
  source: Record<string, unknown>,
  key: string,
  fallback: number
): number {
  const value = source[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function safeColorToken(
  source: Record<string, unknown>,
  key: string,
  fallback: string
): string {
  const value = source[key];
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function safeCssLengthToken(
  source: Record<string, unknown>,
  key: string,
  fallback: string
): string {
  const value = source[key];
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim().toLowerCase();
  return CSS_LENGTH_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function normalizeSiteTheme(raw: unknown): SiteTheme {
  const source = isRecord(raw) ? raw : {};
  const colors = getGroup(source, "colors");
  const typography = getGroup(source, "typography");
  const radii = getGroup(source, "radii");
  const spacing = getGroup(source, "spacing");
  const shadows = getGroup(source, "shadows");
  const buttons = getGroup(source, "buttons");

  return {
    version: source.version === 1 ? 1 : DEFAULT_THEME.version,
    colors: {
      primary: safeColorToken(colors, "primary", DEFAULT_THEME.colors.primary),
      secondary: safeColorToken(
        colors,
        "secondary",
        DEFAULT_THEME.colors.secondary
      ),
      accent: safeColorToken(colors, "accent", DEFAULT_THEME.colors.accent),
      background: safeColorToken(
        colors,
        "background",
        DEFAULT_THEME.colors.background
      ),
      surface: safeColorToken(colors, "surface", DEFAULT_THEME.colors.surface),
      text: safeColorToken(colors, "text", DEFAULT_THEME.colors.text),
      mutedText: safeColorToken(
        colors,
        "mutedText",
        DEFAULT_THEME.colors.mutedText
      ),
      border: safeColorToken(colors, "border", DEFAULT_THEME.colors.border),
      danger: safeColorToken(colors, "danger", DEFAULT_THEME.colors.danger),
      success: safeColorToken(colors, "success", DEFAULT_THEME.colors.success),
    },
    typography: {
      headingFontFamily: normalizeThemeFontFamily(
        typography.headingFontFamily,
        DEFAULT_THEME.typography.headingFontFamily as ThemeFontFamily
      ),
      bodyFontFamily: normalizeThemeFontFamily(
        typography.bodyFontFamily,
        DEFAULT_THEME.typography.bodyFontFamily as ThemeFontFamily
      ),
      baseFontSizeRem: positiveNumberToken(
        typography,
        "baseFontSizeRem",
        DEFAULT_THEME.typography.baseFontSizeRem
      ),
      headingScale: positiveNumberToken(
        typography,
        "headingScale",
        DEFAULT_THEME.typography.headingScale
      ),
    },
    radii: {
      none: stringToken(radii, "none", DEFAULT_THEME.radii.none),
      sm: stringToken(radii, "sm", DEFAULT_THEME.radii.sm),
      md: stringToken(radii, "md", DEFAULT_THEME.radii.md),
      lg: stringToken(radii, "lg", DEFAULT_THEME.radii.lg),
      xl: stringToken(radii, "xl", DEFAULT_THEME.radii.xl),
      full: stringToken(radii, "full", DEFAULT_THEME.radii.full),
    },
    spacing: {
      sectionPaddingDefault: stringToken(
        spacing,
        "sectionPaddingDefault",
        DEFAULT_THEME.spacing.sectionPaddingDefault
      ),
      cardPaddingDefault: stringToken(
        spacing,
        "cardPaddingDefault",
        DEFAULT_THEME.spacing.cardPaddingDefault
      ),
      gridGap: safeCssLengthToken(
        spacing,
        "gridGap",
        DEFAULT_THEME.spacing.gridGap
      ),
    },
    shadows: {
      card: stringToken(shadows, "card", DEFAULT_THEME.shadows.card),
      floating: stringToken(
        shadows,
        "floating",
        DEFAULT_THEME.shadows.floating
      ),
    },
    buttons: {
      radius: normalizeThemeButtonRadius(
        buttons.radius,
        DEFAULT_THEME.buttons.radius as ThemeButtonRadius
      ),
      style: normalizeThemeButtonStyle(
        buttons.style,
        DEFAULT_THEME.buttons.style
      ),
    },
    chrome: {
      headerBehavior: normalizeHeaderBehavior(getGroup(source, "chrome").headerBehavior),
    },
  };
}
