/**
 * POST /admin/projects/switch — set the current user's active project.
 * Native form post → 303 back (works with JS off). Sets the `active_project`
 * cookie ONLY to a project the user owns (forged slugs are ignored), so the
 * per-user resolver (`getActiveAdminSiteSlug`) then scopes the whole admin to it.
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/cms/ownership";
import { getOwnedProjectBySlug } from "@/lib/cms/projects";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/cms/active-project-select";

export async function POST(request: Request): Promise<Response> {
  const back = NextResponse.redirect(new URL("/admin", request.url), 303);

  const form = await request.formData().catch(() => null);
  const slug = form ? String(form.get("projectSlug") ?? "").trim() : "";
  if (!slug) return back;

  const user = await getCurrentUser();
  if (!user) return back;

  // Only switch to a project the user actually owns.
  const owned = await getOwnedProjectBySlug(user.id, slug);
  if (!owned) return back;

  back.cookies.set(ACTIVE_PROJECT_COOKIE, owned.slug, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return back;
}
