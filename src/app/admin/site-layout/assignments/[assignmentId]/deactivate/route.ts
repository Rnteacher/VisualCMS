/**
 * POST /admin/site-layout/assignments/[assignmentId]/deactivate
 *
 * Deactivates an active site layout assignment.
 * Protected by `/admin/**` proxy middleware.
 */

import { NextResponse } from "next/server";
import { deactivateSiteLayoutAssignment } from "@/lib/cms/site-layout-assignments";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

const SITE_SLUG = getActiveProjectSlug();

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ assignmentId: string }> },
) {
  const { assignmentId } = await params;
  if (!assignmentId?.trim()) {
    return NextResponse.json(
      { ok: false, error: "missing_assignment_id" },
      { status: 400 },
    );
  }

  const result = await deactivateSiteLayoutAssignment({
    siteSlug: SITE_SLUG,
    assignmentId: assignmentId.trim(),
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.error === "assignment_not_found" ? 404 : 500 },
    );
  }

  return NextResponse.json({ ok: true, assignment: result.assignment });
}
