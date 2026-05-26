export type SiteBranding = {
  siteName: string | null;
  tagline: string | null;
  logoMediaAssetId: string | null;
  faviconMediaAssetId: string | null;
  socialImageMediaAssetId: string | null;
};

export type SiteBrandingJson = SiteBranding & Record<string, unknown>;

const DEFAULT_SITE_BRANDING: SiteBranding = {
  siteName: null,
  tagline: null,
  logoMediaAssetId: null,
  faviconMediaAssetId: null,
  socialImageMediaAssetId: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeSiteBranding(raw: unknown): SiteBrandingJson {
  const source = isRecord(raw) ? raw : {};

  return {
    ...source,
    siteName: nullableString(source.siteName) ?? DEFAULT_SITE_BRANDING.siteName,
    tagline: nullableString(source.tagline) ?? DEFAULT_SITE_BRANDING.tagline,
    logoMediaAssetId:
      nullableString(source.logoMediaAssetId) ??
      DEFAULT_SITE_BRANDING.logoMediaAssetId,
    faviconMediaAssetId:
      nullableString(source.faviconMediaAssetId) ??
      DEFAULT_SITE_BRANDING.faviconMediaAssetId,
    socialImageMediaAssetId:
      nullableString(source.socialImageMediaAssetId) ??
      DEFAULT_SITE_BRANDING.socialImageMediaAssetId,
  };
}

export function withSiteLogoMediaAssetId(
  branding: unknown,
  logoMediaAssetId: string | null,
): SiteBrandingJson {
  return {
    ...normalizeSiteBranding(branding),
    logoMediaAssetId,
  };
}
