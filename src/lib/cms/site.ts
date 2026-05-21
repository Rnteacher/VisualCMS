import { createServerClient } from "@/lib/supabase/server";

export type Site = {
  id: string;
  name: string;
  slug: string;
  primary_domain: string | null;
  status: "draft" | "active" | "archived";
  locale: string;
  direction: "rtl" | "ltr";
  created_at: string;
  updated_at: string;
};

export async function getActiveSiteBySlug(slug: string): Promise<Site | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("sites")
    .select("id, name, slug, primary_domain, status, locale, direction, created_at, updated_at")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    console.error("[getActiveSiteBySlug]", error.message);
    return null;
  }

  return data ?? null;
}
