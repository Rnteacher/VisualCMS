/**
 * active-admin-project.ts — server-only per-user resolver for the admin "active
 * project". Multi-tenant counterpart to `active-project.ts`:
 *   - PUBLIC entry points keep using `getActiveProjectSlug()` (the constant) —
 *     public-by-domain resolution is a later (P1) slice.
 *   - ADMIN entry points use `getActiveAdminSiteSlug()` here, which scopes to the
 *     signed-in user's OWNED project (cookie-selected when owned, else first
 *     owned, provisioning one if they somehow have none).
 *
 * Ownership is validated, so a forged cookie can never select another user's
 * project (see the pure `pickActiveProjectSlug`).
 */

import "server-only";
import { cookies } from "next/headers";
import { getCurrentUser } from "./ownership";
import { listProjectsForOwner, ensureFirstProject } from "./projects";
import { DEFAULT_PROJECT_SLUG } from "./active-project";
import { pickActiveProjectSlug, ACTIVE_PROJECT_COOKIE } from "./active-project-select";

export { ACTIVE_PROJECT_COOKIE };

/**
 * Resolve the active project slug for the current admin request. Falls back to
 * the default constant only when there is no session (shouldn't happen behind
 * the admin proxy) — a safe, non-throwing default.
 */
export async function getActiveAdminSiteSlug(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) return DEFAULT_PROJECT_SLUG;

  const cookieStore = await cookies();
  const selected = cookieStore.get(ACTIVE_PROJECT_COOKIE)?.value ?? null;

  const owned = await listProjectsForOwner(user.id);
  const picked = pickActiveProjectSlug(selected, owned.map((s) => s.slug));
  if (picked) return picked;

  // The user owns no project (e.g. provisioning was skipped) — create one now.
  const created = await ensureFirstProject(user.id, (user.email?.split("@")[0] ?? "") || "My Project");
  return created?.slug ?? DEFAULT_PROJECT_SLUG;
}
