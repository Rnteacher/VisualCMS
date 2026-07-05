/**
 * POST /admin/projects/create — create a new project owned by the current user
 * and make it active. Native form post → 303 back (works with JS off). The new
 * project's slug is set as the `active_project` cookie so the user lands in it.
 */

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/cms/ownership";
import { createProjectForOwner } from "@/lib/cms/projects";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/cms/active-project-select";

export async function POST(request: Request): Promise<Response> {
  const back = NextResponse.redirect(new URL("/admin", request.url), 303);

  const user = await getCurrentUser();
  if (!user) return back;

  const form = await request.formData().catch(() => null);
  const name = form ? String(form.get("name") ?? "").trim() : "";

  const created = await createProjectForOwner(user.id, name || "My Project");
  if (created) {
    back.cookies.set(ACTIVE_PROJECT_COOKIE, created.slug, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }
  return back;
}
