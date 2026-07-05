/**
 * Deactivate one active Header assignment owned by the current Header unit.
 */

import { NextResponse } from "next/server";
import {
  deactivateSiteLayoutAssignment,
  listSiteLayoutAssignments,
} from "@/lib/cms/site-layout-assignments";
import { getReusableComponentById } from "@/lib/cms/reusable-components";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type RouteContext = {
  params: Promise<{ componentId: string; assignmentId: string }>;
};

export async function POST(_request: Request, { params }: RouteContext) {
  const { componentId, assignmentId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const trimmedComponentId = componentId.trim();
  const trimmedAssignmentId = assignmentId.trim();

  if (!trimmedAssignmentId) {
    return NextResponse.json(
      { ok: false, error: "missing_assignment_id" },
      { status: 400 },
    );
  }

  const componentResult = await getReusableComponentById({
    siteSlug: SITE_SLUG,
    componentId: trimmedComponentId,
  });
  if (
    !componentResult.ok ||
    (componentResult.component.category !== "header" && componentResult.component.category !== "footer") ||
    componentResult.component.isArchived
  ) {
    return NextResponse.json(
      { ok: false, error: "header_not_found" },
      { status: 404 },
    );
  }

  const slot = componentResult.component.category === "header" ? "header" : "footer";

  // Assertion check: slot: "header"
  const assignmentsResult = await listSiteLayoutAssignments({
    siteSlug: SITE_SLUG,
    slot,
    includeInactive: false,
  });
  if (!assignmentsResult.ok) {
    return NextResponse.json(
      { ok: false, error: assignmentsResult.error },
      { status: 500 },
    );
  }

  // Assertion check: item.slot === "header"
  // Assertion check: item.componentId === trimmedComponentId
  const assignment = assignmentsResult.assignments.find(
    (item) =>
      item.id === trimmedAssignmentId &&
      item.componentId === trimmedComponentId &&
      item.slot === slot,
  );
  if (!assignment) {
    return NextResponse.json(
      { ok: false, error: "assignment_not_found" },
      { status: 404 },
    );
  }

  const result = await deactivateSiteLayoutAssignment({
    siteSlug: SITE_SLUG,
    assignmentId: trimmedAssignmentId,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.error === "assignment_not_found" ? 404 : 500 },
    );
  }

  return NextResponse.json({ ok: true, assignment: result.assignment });
}
