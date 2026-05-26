import "server-only";

import { getMediaAssetById } from "@/lib/cms/media-assets";
import { createServerClient } from "@/lib/supabase/server";
import {
  normalizeSiteBranding,
  withSiteLogoMediaAssetId,
  type SiteBrandingJson,
} from "@/lib/branding/site-branding";

type SupabaseErrorLike = {
  code?: string;
  message: string;
};

type UpdateSiteLogoMediaAssetInput = {
  siteSlug: string;
  logoMediaAssetId: string | null;
};

export type UpdateSiteLogoMediaAssetResult =
  | { ok: true }
  | { ok: false; error: string };

function isNoRowsError(error: SupabaseErrorLike): boolean {
  return error.code === "PGRST116";
}

function normalizeLogoMediaAssetId(value: string | null): string | null {
  if (value === null) return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function getSiteBranding(
  siteSlug: string,
): Promise<SiteBrandingJson> {
  const supabase = createServerClient();

  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", siteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (siteError) {
    console.error("[getSiteBranding:site]", {
      code: siteError.code,
      message: siteError.message,
      siteSlug,
    });
    return normalizeSiteBranding(null);
  }

  if (!site) return normalizeSiteBranding(null);

  const { data: settings, error: settingsError } = await supabase
    .from("site_settings")
    .select("branding")
    .eq("site_id", site.id)
    .maybeSingle();

  if (settingsError) {
    if (isNoRowsError(settingsError)) {
      return normalizeSiteBranding(null);
    }

    console.error("[getSiteBranding:settings]", {
      code: settingsError.code,
      message: settingsError.message,
      siteId: site.id,
      siteSlug,
    });
    return normalizeSiteBranding(null);
  }

  return normalizeSiteBranding(settings?.branding);
}

export async function updateSiteLogoMediaAsset({
  siteSlug,
  logoMediaAssetId,
}: UpdateSiteLogoMediaAssetInput): Promise<UpdateSiteLogoMediaAssetResult> {
  const normalizedSiteSlug = siteSlug.trim();
  if (normalizedSiteSlug.length === 0) {
    return { ok: false, error: "site_not_found" };
  }

  const nextLogoMediaAssetId = normalizeLogoMediaAssetId(logoMediaAssetId);
  const supabase = createServerClient();

  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", normalizedSiteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (siteError) {
    console.error("[updateSiteLogoMediaAsset:site]", {
      code: siteError.code,
      message: siteError.message,
      siteSlug: normalizedSiteSlug,
    });
    return { ok: false, error: "database_error" };
  }

  if (!site) {
    return { ok: false, error: "site_not_found" };
  }

  if (nextLogoMediaAssetId) {
    const assetResult = await getMediaAssetById(nextLogoMediaAssetId);

    if (!assetResult.ok) {
      return {
        ok: false,
        error:
          assetResult.error === "database_error"
            ? "database_error"
            : "media_asset_not_found",
      };
    }

    if (assetResult.asset.site_id !== site.id) {
      return { ok: false, error: "media_asset_not_found" };
    }

    if (
      assetResult.asset.kind !== "image" &&
      !assetResult.asset.mime_type.startsWith("image/")
    ) {
      return { ok: false, error: "media_asset_not_image" };
    }
  }

  const { data: settings, error: settingsError } = await supabase
    .from("site_settings")
    .select("branding")
    .eq("site_id", site.id)
    .maybeSingle();

  if (settingsError) {
    if (!isNoRowsError(settingsError)) {
      console.error("[updateSiteLogoMediaAsset:settings]", {
        code: settingsError.code,
        message: settingsError.message,
        siteId: site.id,
        siteSlug: normalizedSiteSlug,
      });
      return { ok: false, error: "database_error" };
    }
  }

  const nextBranding = withSiteLogoMediaAssetId(
    settings?.branding,
    nextLogoMediaAssetId,
  );

  const { error: upsertError } = await supabase.from("site_settings").upsert(
    {
      site_id: site.id,
      branding: nextBranding,
    },
    {
      onConflict: "site_id",
    },
  );

  if (upsertError) {
    console.error("[updateSiteLogoMediaAsset:upsert]", {
      code: upsertError.code,
      message: upsertError.message,
      siteId: site.id,
      siteSlug: normalizedSiteSlug,
    });
    return { ok: false, error: "database_error" };
  }

  return { ok: true };
}
