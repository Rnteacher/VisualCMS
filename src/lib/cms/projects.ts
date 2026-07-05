/**
 * projects.ts — server-only owner-scoped project (site) DAL for M7 multi-tenancy.
 *
 * Each signed-in user owns one or more projects (`sites.owner_id = user.id`).
 * These helpers create/list a user's own projects and auto-provision a first one
 * on demand. Isolation is automatic: every CMS table cascades from `site_id`, so
 * scoping to an owned site scopes all its content. The admin "active project"
 * resolver (next slice) selects among these.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import type { Site } from "./site";
import { slugifyProjectName, uniqueProjectSlug } from "./project-slug";

const SITE_COLS = "id, name, slug, primary_domain, status, locale, direction, created_at, updated_at";

/** All projects owned by `ownerId`, oldest first. */
export async function listProjectsForOwner(ownerId: string): Promise<Site[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("sites")
    .select(SITE_COLS)
    .eq("owner_id", ownerId)
    .neq("status", "archived")
    .order("created_at", { ascending: true });
  if (error || !data) {
    if (error) console.error("[listProjectsForOwner]", error.message);
    return [];
  }
  return data as Site[];
}

/** A single owned project by slug, or null when not owned / not found. */
export async function getOwnedProjectBySlug(ownerId: string, slug: string): Promise<Site | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("sites")
    .select(SITE_COLS)
    .eq("owner_id", ownerId)
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error("[getOwnedProjectBySlug]", error.message);
    return null;
  }
  return (data as Site | null) ?? null;
}

async function allSiteSlugs(): Promise<string[]> {
  const supabase = createServerClient();
  const { data } = await supabase.from("sites").select("slug");
  return (data ?? []).map((r) => r.slug as string);
}

/** Create a new active project owned by `ownerId`, with a unique ASCII slug. */
export async function createProjectForOwner(ownerId: string, name: string): Promise<Site | null> {
  const supabase = createServerClient();
  const displayName = (typeof name === "string" && name.trim()) ? name.trim() : "Project";
  const slug = uniqueProjectSlug(slugifyProjectName(displayName), await allSiteSlugs());

  const { data, error } = await supabase
    .from("sites")
    .insert({ name: displayName, slug, status: "active", owner_id: ownerId })
    .select(SITE_COLS)
    .maybeSingle();
  if (error || !data) {
    console.error("[createProjectForOwner]", error?.message);
    return null;
  }
  return data as Site;
}

/**
 * Ensure `ownerId` has at least one project; returns the first existing one or
 * a freshly created one. Used to auto-provision a workspace on first login.
 */
export async function ensureFirstProject(ownerId: string, fallbackName: string): Promise<Site | null> {
  const existing = await listProjectsForOwner(ownerId);
  if (existing.length > 0) return existing[0];
  return createProjectForOwner(ownerId, fallbackName);
}
