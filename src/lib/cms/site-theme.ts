import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { normalizeSiteTheme } from "@/lib/theme";
import type { SiteTheme } from "@/lib/theme";

type SupabaseErrorLike = {
  code?: string;
  message: string;
};

function isNoRowsError(error: SupabaseErrorLike): boolean {
  return error.code === "PGRST116";
}

export async function getSiteTheme(siteSlug: string): Promise<SiteTheme> {
  const supabase = createServerClient();

  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", siteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (siteError) {
    console.error("[getSiteTheme:site]", {
      code: siteError.code,
      message: siteError.message,
      siteSlug,
    });
    return normalizeSiteTheme(null);
  }

  if (!site) return normalizeSiteTheme(null);

  const { data: settings, error: settingsError } = await supabase
    .from("site_settings")
    .select("theme")
    .eq("site_id", site.id)
    .maybeSingle();

  if (settingsError) {
    if (isNoRowsError(settingsError)) {
      return normalizeSiteTheme(null);
    }

    console.error("[getSiteTheme:settings]", {
      code: settingsError.code,
      message: settingsError.message,
      siteId: site.id,
      siteSlug,
    });
    return normalizeSiteTheme(null);
  }

  return normalizeSiteTheme(settings?.theme);
}
