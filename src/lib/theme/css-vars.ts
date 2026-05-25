import type { SiteTheme } from "./schema";
import { DEFAULT_THEME } from "./default-theme";
import {
  normalizeThemeFontFamily,
  type ThemeFontFamily,
} from "./font-options";
import { THEME_FONT_CSS_VARIABLES } from "./google-fonts";

const DEFAULT_HEADING_FONT_FAMILY =
  DEFAULT_THEME.typography.headingFontFamily as ThemeFontFamily;
const DEFAULT_BODY_FONT_FAMILY =
  DEFAULT_THEME.typography.bodyFontFamily as ThemeFontFamily;

function resolveLoadedThemeFontFamily(
  value: unknown,
  fallback: ThemeFontFamily,
): string {
  const normalized = normalizeThemeFontFamily(value, fallback);

  return (
    THEME_FONT_CSS_VARIABLES[normalized] ?? THEME_FONT_CSS_VARIABLES[fallback]
  );
}

export function buildCssVars(theme: SiteTheme): Record<string, string> {
  return {
    "--cms-color-primary": theme.colors.primary,
    "--cms-color-secondary": theme.colors.secondary,
    "--cms-color-accent": theme.colors.accent,
    // Keep the shorter aliases for existing preview/widget styles while newer
    // code uses the explicit background and muted-text names.
    "--cms-color-bg": theme.colors.background,
    "--cms-color-background": theme.colors.background,
    "--cms-color-surface": theme.colors.surface,
    "--cms-color-text": theme.colors.text,
    "--cms-color-muted": theme.colors.mutedText,
    "--cms-color-muted-text": theme.colors.mutedText,
    "--cms-color-border": theme.colors.border,
    "--cms-color-danger": theme.colors.danger,
    "--cms-color-success": theme.colors.success,
    "--cms-font-heading": resolveLoadedThemeFontFamily(
      theme.typography.headingFontFamily,
      DEFAULT_HEADING_FONT_FAMILY,
    ),
    "--cms-font-body": resolveLoadedThemeFontFamily(
      theme.typography.bodyFontFamily,
      DEFAULT_BODY_FONT_FAMILY,
    ),
    "--cms-font-size-base": `${theme.typography.baseFontSizeRem}rem`,
    "--cms-heading-scale": String(theme.typography.headingScale),
    "--cms-radius-none": theme.radii.none,
    "--cms-radius-sm": theme.radii.sm,
    "--cms-radius-md": theme.radii.md,
    "--cms-radius-lg": theme.radii.lg,
    "--cms-radius-xl": theme.radii.xl,
    "--cms-radius-full": theme.radii.full,
    "--cms-spacing-section": theme.spacing.sectionPaddingDefault,
    "--cms-spacing-card": theme.spacing.cardPaddingDefault,
    "--cms-grid-gap": theme.spacing.gridGap,
    "--cms-shadow-card": theme.shadows.card,
    "--cms-shadow-floating": theme.shadows.floating,
    "--cms-btn-radius": theme.buttons.radius,
    "--cms-btn-style": theme.buttons.style,
  };
}
