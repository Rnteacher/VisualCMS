import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import {
  HEADER_BEHAVIORS,
  isAllowedThemeButtonRadius,
  isAllowedThemeButtonStyle,
  isAllowedThemeFontFamily,
  normalizeSiteTheme,
} from "@/lib/theme";
import type { HeaderBehavior, SiteTheme } from "@/lib/theme";

type UpdateSiteGridGapInput = {
  siteSlug: string;
  gridGap: string;
};

type UpdateSitePrimaryColorInput = {
  siteSlug: string;
  primaryColor: string;
};

type UpdateSiteSecondaryColorInput = {
  siteSlug: string;
  secondaryColor: string;
};

type UpdateSiteAccentColorInput = {
  siteSlug: string;
  accentColor: string;
};

type UpdateSiteBackgroundColorInput = {
  siteSlug: string;
  backgroundColor: string;
};

type UpdateSiteSurfaceColorInput = {
  siteSlug: string;
  surfaceColor: string;
};

type UpdateSiteTextColorInput = {
  siteSlug: string;
  textColor: string;
};

type UpdateSiteMutedTextColorInput = {
  siteSlug: string;
  mutedTextColor: string;
};

type UpdateSiteBorderColorInput = {
  siteSlug: string;
  borderColor: string;
};

export type UpdateSiteGridGapResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSitePrimaryColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteSecondaryColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteAccentColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteBackgroundColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteSurfaceColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteTextColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteMutedTextColorResult =
  | { ok: true }
  | { ok: false; error: string };

export type UpdateSiteBorderColorResult =
  | { ok: true }
  | { ok: false; error: string };

type UpdateSiteThemeTokenResult = { ok: true } | { ok: false; error: string };

type UpdateSiteThemeTokenInput = {
  siteSlug: string;
  update: (theme: SiteTheme) => SiteTheme;
};

type SupabaseErrorLike = {
  code?: string;
  message: string;
};

const CSS_LENGTH_PATTERN = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em))$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isNoRowsError(error: SupabaseErrorLike): boolean {
  return error.code === "PGRST116";
}

function normalizeGridGapInput(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  const lowerValue = trimmed.toLowerCase();

  if (
    trimmed.length === 0 ||
    trimmed.includes(";") ||
    lowerValue.includes("url") ||
    lowerValue.includes("var(")
  ) {
    return null;
  }

  return CSS_LENGTH_PATTERN.test(lowerValue) ? lowerValue : null;
}

function normalizePrimaryColorInput(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  const lowerValue = trimmed.toLowerCase();

  if (
    trimmed.length === 0 ||
    trimmed.includes(";") ||
    lowerValue.includes("url") ||
    lowerValue.includes("var(")
  ) {
    return null;
  }

  return HEX_COLOR_PATTERN.test(trimmed) ? lowerValue : null;
}

function normalizeSecondaryColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeAccentColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeBackgroundColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeSurfaceColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeTextColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeMutedTextColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

function normalizeBorderColorInput(value: unknown): string | null {
  return normalizePrimaryColorInput(value);
}

async function updateSiteThemeToken({
  siteSlug,
  update,
}: UpdateSiteThemeTokenInput): Promise<UpdateSiteThemeTokenResult> {
  const normalizedSiteSlug = siteSlug.trim();
  if (normalizedSiteSlug.length === 0) {
    return { ok: false, error: "invalid_site_slug" };
  }

  const supabase = createServerClient();

  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", normalizedSiteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (siteError) {
    console.error("[updateSiteThemeToken:site]", {
      code: siteError.code,
      message: siteError.message,
      siteSlug: normalizedSiteSlug,
    });
    return { ok: false, error: "site_lookup_failed" };
  }

  if (!site) {
    return { ok: false, error: "site_not_found" };
  }

  const { data: settings, error: settingsError } = await supabase
    .from("site_settings")
    .select("theme")
    .eq("site_id", site.id)
    .maybeSingle();

  if (settingsError) {
    if (!isNoRowsError(settingsError)) {
      console.error("[updateSiteThemeToken:settings]", {
        code: settingsError.code,
        message: settingsError.message,
        siteId: site.id,
        siteSlug: normalizedSiteSlug,
      });
      return { ok: false, error: "settings_lookup_failed" };
    }
  }

  const theme = normalizeSiteTheme(settings?.theme);
  const nextTheme = normalizeSiteTheme(update(theme));

  const { error: upsertError } = await supabase.from("site_settings").upsert(
    {
      site_id: site.id,
      theme: nextTheme,
    },
    {
      onConflict: "site_id",
    },
  );

  if (upsertError) {
    console.error("[updateSiteThemeToken:upsert]", {
      code: upsertError.code,
      message: upsertError.message,
      siteId: site.id,
      siteSlug: normalizedSiteSlug,
    });
    return { ok: false, error: "theme_update_failed" };
  }

  return { ok: true };
}

export type UpdateSiteHeaderBehaviorInput = {
  siteSlug: string;
  headerBehavior: string;
};
export type UpdateSiteHeaderBehaviorResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateSiteHeaderBehavior({
  siteSlug,
  headerBehavior,
}: UpdateSiteHeaderBehaviorInput): Promise<UpdateSiteHeaderBehaviorResult> {
  if (!(HEADER_BEHAVIORS as readonly string[]).includes(headerBehavior)) {
    return { ok: false, error: "invalid_header_behavior" };
  }
  const behavior = headerBehavior as HeaderBehavior;
  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      chrome: { ...theme.chrome, headerBehavior: behavior },
    }),
  });
}

export async function updateSiteGridGap({
  siteSlug,
  gridGap,
}: UpdateSiteGridGapInput): Promise<UpdateSiteGridGapResult> {
  const normalizedGridGap = normalizeGridGapInput(gridGap);
  if (!normalizedGridGap) {
    return { ok: false, error: "invalid_grid_gap" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      spacing: {
        ...theme.spacing,
        gridGap: normalizedGridGap,
      },
    }),
  });
}

export async function updateSitePrimaryColor({
  siteSlug,
  primaryColor,
}: UpdateSitePrimaryColorInput): Promise<UpdateSitePrimaryColorResult> {
  const normalizedPrimaryColor = normalizePrimaryColorInput(primaryColor);
  if (!normalizedPrimaryColor) {
    return { ok: false, error: "invalid_primary_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        primary: normalizedPrimaryColor,
      },
    }),
  });
}

export async function updateSiteSecondaryColor({
  siteSlug,
  secondaryColor,
}: UpdateSiteSecondaryColorInput): Promise<UpdateSiteSecondaryColorResult> {
  const normalizedSecondaryColor = normalizeSecondaryColorInput(secondaryColor);
  if (!normalizedSecondaryColor) {
    return { ok: false, error: "invalid_secondary_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        secondary: normalizedSecondaryColor,
      },
    }),
  });
}

export async function updateSiteAccentColor({
  siteSlug,
  accentColor,
}: UpdateSiteAccentColorInput): Promise<UpdateSiteAccentColorResult> {
  const normalizedAccentColor = normalizeAccentColorInput(accentColor);
  if (!normalizedAccentColor) {
    return { ok: false, error: "invalid_accent_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        accent: normalizedAccentColor,
      },
    }),
  });
}

export async function updateSiteBackgroundColor({
  siteSlug,
  backgroundColor,
}: UpdateSiteBackgroundColorInput): Promise<UpdateSiteBackgroundColorResult> {
  const normalizedBackgroundColor =
    normalizeBackgroundColorInput(backgroundColor);
  if (!normalizedBackgroundColor) {
    return { ok: false, error: "invalid_background_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        background: normalizedBackgroundColor,
      },
    }),
  });
}

export async function updateSiteSurfaceColor({
  siteSlug,
  surfaceColor,
}: UpdateSiteSurfaceColorInput): Promise<UpdateSiteSurfaceColorResult> {
  const normalizedSurfaceColor = normalizeSurfaceColorInput(surfaceColor);
  if (!normalizedSurfaceColor) {
    return { ok: false, error: "invalid_surface_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        surface: normalizedSurfaceColor,
      },
    }),
  });
}

export async function updateSiteTextColor({
  siteSlug,
  textColor,
}: UpdateSiteTextColorInput): Promise<UpdateSiteTextColorResult> {
  const normalizedTextColor = normalizeTextColorInput(textColor);
  if (!normalizedTextColor) {
    return { ok: false, error: "invalid_text_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        text: normalizedTextColor,
      },
    }),
  });
}

export async function updateSiteMutedTextColor({
  siteSlug,
  mutedTextColor,
}: UpdateSiteMutedTextColorInput): Promise<UpdateSiteMutedTextColorResult> {
  const normalizedMutedTextColor =
    normalizeMutedTextColorInput(mutedTextColor);
  if (!normalizedMutedTextColor) {
    return { ok: false, error: "invalid_muted_text_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        mutedText: normalizedMutedTextColor,
      },
    }),
  });
}

export async function updateSiteBorderColor({
  siteSlug,
  borderColor,
}: UpdateSiteBorderColorInput): Promise<UpdateSiteBorderColorResult> {
  const normalizedBorderColor = normalizeBorderColorInput(borderColor);
  if (!normalizedBorderColor) {
    return { ok: false, error: "invalid_border_color" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      colors: {
        ...theme.colors,
        border: normalizedBorderColor,
      },
    }),
  });
}

type UpdateSiteTypographyFontsInput = {
  siteSlug: string;
  headingFontFamily: string;
  bodyFontFamily: string;
};

export type UpdateSiteTypographyFontsResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateSiteTypographyFonts({
  siteSlug,
  headingFontFamily,
  bodyFontFamily,
}: UpdateSiteTypographyFontsInput): Promise<UpdateSiteTypographyFontsResult> {
  if (!isAllowedThemeFontFamily(headingFontFamily)) {
    return { ok: false, error: "invalid_font_family" };
  }

  if (!isAllowedThemeFontFamily(bodyFontFamily)) {
    return { ok: false, error: "invalid_font_family" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      typography: {
        ...theme.typography,
        headingFontFamily,
        bodyFontFamily,
      },
    }),
  });
}

type UpdateSiteButtonTokensInput = {
  siteSlug: string;
  buttonStyle: string;
  buttonRadius: string;
};

export type UpdateSiteButtonTokensResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateSiteButtonTokens({
  siteSlug,
  buttonStyle,
  buttonRadius,
}: UpdateSiteButtonTokensInput): Promise<UpdateSiteButtonTokensResult> {
  if (!isAllowedThemeButtonStyle(buttonStyle)) {
    return { ok: false, error: "invalid_button_style" };
  }

  if (!isAllowedThemeButtonRadius(buttonRadius)) {
    return { ok: false, error: "invalid_button_radius" };
  }

  return updateSiteThemeToken({
    siteSlug,
    update: (theme) => ({
      ...theme,
      buttons: {
        ...theme.buttons,
        style: buttonStyle,
        radius: buttonRadius,
      },
    }),
  });
}
