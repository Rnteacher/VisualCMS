import "server-only";

import { createServerClient } from "@/lib/supabase/server";

export type Page = {
  id: string;
  site_id: string;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  page_kind: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  layout: Record<string, unknown>;
  settings: Record<string, unknown>;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function getPublishedPageBySlug(
  siteSlug: string,
  pageSlug: string
): Promise<Page | null> {
  const supabase = createServerClient();

  const { data: site } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", siteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (!site) return null;

  const { data, error } = await supabase
    .from("pages")
    .select(
      "id, site_id, title, slug, status, page_kind, description, seo_title, seo_description, layout, settings, published_at, created_at, updated_at"
    )
    .eq("site_id", site.id)
    .eq("slug", pageSlug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    console.error("[getPublishedPageBySlug]", error.message);
    return null;
  }

  return data ?? null;
}

// ---------------------------------------------------------------------------
// getPublishedPageById
// ---------------------------------------------------------------------------

/**
 * Fetches a published page by its UUID primary key.
 *
 * Returns `null` when not found or when the page is not published.
 * Used by the public single route handler (Phase 6U) to load the template
 * page layout after resolving the active content_template row.
 */
export async function getPublishedPageById(
  siteSlug: string,
  pageId: string
): Promise<Page | null> {
  const trimmedPageId = pageId.trim();
  if (!trimmedPageId) return null;

  const supabase = createServerClient();

  const { data: site } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", siteSlug)
    .eq("status", "active")
    .maybeSingle();

  if (!site) return null;

  const { data, error } = await supabase
    .from("pages")
    .select(
      "id, site_id, title, slug, status, page_kind, description, seo_title, seo_description, layout, settings, published_at, created_at, updated_at"
    )
    .eq("site_id", site.id)
    .eq("id", trimmedPageId)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    console.error("[getPublishedPageById]", error.message);
    return null;
  }

  return data ?? null;
}
