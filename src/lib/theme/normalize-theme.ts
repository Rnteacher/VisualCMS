import { DEFAULT_THEME } from "./default-theme";
import type { ButtonStyle, SiteTheme } from "./schema";

const BUTTON_STYLES: readonly ButtonStyle[] = ["filled", "outline", "ghost"];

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

function buttonStyleToken(
  source: Record<string, unknown>,
  fallback: ButtonStyle
): ButtonStyle {
  const value = source.style;
  return typeof value === "string" && BUTTON_STYLES.includes(value as ButtonStyle)
    ? (value as ButtonStyle)
    : fallback;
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
      primary: stringToken(colors, "primary", DEFAULT_THEME.colors.primary),
      secondary: stringToken(colors, "secondary", DEFAULT_THEME.colors.secondary),
      accent: stringToken(colors, "accent", DEFAULT_THEME.colors.accent),
      background: stringToken(colors, "background", DEFAULT_THEME.colors.background),
      surface: stringToken(colors, "surface", DEFAULT_THEME.colors.surface),
      text: stringToken(colors, "text", DEFAULT_THEME.colors.text),
      mutedText: stringToken(colors, "mutedText", DEFAULT_THEME.colors.mutedText),
      border: stringToken(colors, "border", DEFAULT_THEME.colors.border),
      danger: stringToken(colors, "danger", DEFAULT_THEME.colors.danger),
      success: stringToken(colors, "success", DEFAULT_THEME.colors.success),
    },
    typography: {
      headingFontFamily: stringToken(
        typography,
        "headingFontFamily",
        DEFAULT_THEME.typography.headingFontFamily
      ),
      bodyFontFamily: stringToken(
        typography,
        "bodyFontFamily",
        DEFAULT_THEME.typography.bodyFontFamily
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
      gridGap: stringToken(spacing, "gridGap", DEFAULT_THEME.spacing.gridGap),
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
      radius: stringToken(buttons, "radius", DEFAULT_THEME.buttons.radius),
      style: buttonStyleToken(buttons, DEFAULT_THEME.buttons.style),
    },
  };
}
