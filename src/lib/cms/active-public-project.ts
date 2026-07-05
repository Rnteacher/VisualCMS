/**
 * active-public-project.ts — request-scoped resolver for the active project on
 * PUBLIC / PREVIEW entry points.
 *
 * Recovery (multi-project): the admin edits/publishes inside the signed-in
 * owner's active project (`getActiveAdminSiteSlug`), but the public render and
 * preview routes historically pinned to the single `DEFAULT_PROJECT_SLUG`
 * constant (`getActiveProjectSlug`). That split meant an owner working in their
 * own project could never preview or reach their published pages — every public
 * lookup ran against `local-site`. This resolver closes the gap:
 *
 *   - Signed in  → the owner's active project (cookie-selected when owned, else
 *     their first owned project). Same project the admin is editing, so preview
 *     and the clean root live URL resolve to the pages the owner just published.
 *   - Anonymous  → `DEFAULT_PROJECT_SLUG` (the single public project today).
 *
 * NON-MUTATING: unlike `getActiveAdminSiteSlug`, this never provisions a project
 * (safe to call on public GET/POST). Wrapped in React `cache()` so the whole
 * render pipeline (page + bindings + listings + preview) observes ONE slug per
 * request — bindings can't resolve against a different project than the page.
 *
 * DEFERRED: serving a specific owner's project to an anonymous / cross-device
 * visitor by clean root URL requires public-by-domain routing (not built yet).
 * Until then a logged-out visitor sees the constant project — documented, not a
 * regression.
 */

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getCurrentUser } from "./ownership";
import { listProjectsForOwner } from "./projects";
import { DEFAULT_PROJECT_SLUG } from "./active-project";
import { pickActiveProjectSlug, ACTIVE_PROJECT_COOKIE } from "./active-project-select";

/**
 * Resolve the active project slug for the current public/preview request.
 * Request-cached + non-mutating. See file header for the full rationale.
 */
export const getActivePublicSiteSlug = cache(async (): Promise<string> => {
  const user = await getCurrentUser();
  if (!user) return DEFAULT_PROJECT_SLUG;

  const cookieStore = await cookies();
  const selected = cookieStore.get(ACTIVE_PROJECT_COOKIE)?.value ?? null;

  const owned = await listProjectsForOwner(user.id);
  const picked = pickActiveProjectSlug(
    selected,
    owned.map((s) => s.slug),
  );
  return picked ?? DEFAULT_PROJECT_SLUG;
});
