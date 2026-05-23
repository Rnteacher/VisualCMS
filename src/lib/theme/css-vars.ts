import type { SiteTheme } from "./schema";

export function buildCssVars(theme: SiteTheme): Record<string, string> {
  return {
    "--cms-color-primary": theme.colors.primary,
    "--cms-color-secondary": theme.colors.secondary,
    "--cms-color-accent": theme.colors.accent,
    "--cms-color-bg": theme.colors.background,
    "--cms-color-surface": theme.colors.surface,
    "--cms-color-text": theme.colors.text,
    "--cms-color-muted": theme.colors.mutedText,
    "--cms-color-border": theme.colors.border,
    "--cms-color-danger": theme.colors.danger,
    "--cms-color-success": theme.colors.success,
    "--cms-font-heading": theme.typography.headingFontFamily,
    "--cms-font-body": theme.typography.bodyFontFamily,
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
