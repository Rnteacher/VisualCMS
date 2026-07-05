import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createServerClient } from "@/lib/supabase/server";

export type AdminPageListItem = {
  id: string;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  page_kind:
    | "standard"
    | "template_single"
    | "template_listing"
    | "template_archive"
    | "system";
  updated_at: string;
  published_at: string | null;
};

export type AdminPageDetail = AdminPageListItem & {
  site_id: string;
  theme_id: string | null;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  og_image: string | null;
  layout: Record<string, unknown>;
  settings: Record<string, unknown>;
  created_at: string;
};

export async function getAdminPagesForSite(
  siteSlug: string
): Promise<AdminPageListItem[]> {
  const site = await getActiveSiteBySlug(siteSlug);

  if (!site) return [];

  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("pages")
    .select("id, title, slug, status, page_kind, updated_at, published_at")
    .eq("site_id", site.id)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("[getAdminPagesForSite]", error.message);
    return [];
  }

  return (data ?? []) as AdminPageListItem[];
}

export async function getAdminPageById(
  pageId: string
): Promise<AdminPageDetail | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("pages")
    .select(
      "id, site_id, theme_id, title, slug, status, page_kind, description, seo_title, seo_description, og_image, layout, settings, published_at, created_at, updated_at"
    )
    .eq("id", pageId)
    .maybeSingle();

  if (error) {
    console.error("[getAdminPageById]", error.message);
    return null;
  }

  return (data as AdminPageDetail | null) ?? null;
}
