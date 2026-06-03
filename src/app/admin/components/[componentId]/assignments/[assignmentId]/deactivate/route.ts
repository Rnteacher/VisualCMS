/**
 * Deactivate one active Header assignment owned by the current Header unit.
 */

import { NextResponse } from "next/server";
import {
  deactivateSiteLayoutAssignment,
  listSiteLayoutAssignments,
} from "@/lib/cms/site-layout-assignments";
import { getReusableComponentById } from "@/lib/cms/reusable-components";

const SITE_SLUG = "local-site";

type RouteContext = {
  params: Promise<{ componentId: string; assignmentId: string }>;
};

async function isEditableHeader(componentId: string) {
  const result = await getReusableComponentById({
    siteSlug: SITE_SLUG,
    componentId,
  });
  return (
    result.ok &&
    result.component.category === "header" &&
    !result.component.isArchived
  );
}

export async function POST(_request: Request, { params }: RouteContext) {
  const { componentId, assignmentId } = await params;
  const trimmedComponentId = componentId.trim();
  const trimmedAssignmentId = assignmentId.trim();

  if (!trimmedAssignmentId) {
    return NextResponse.json(
      { ok: false, error: "missing_assignment_id" },
      { status: 400 },
    );
  }

  if (!(await isEditableHeader(trimmedComponentId))) {
    return NextResponse.json(
      { ok: false, error: "header_not_found" },
      { status: 404 },
    );
  }

  const assignmentsResult = await listSiteLayoutAssignments({
    siteSlug: SITE_SLUG,
    slot: "header",
    includeInactive: false,
  });
  if (!assignmentsResult.ok) {
    return NextResponse.json(
      { ok: false, error: assignmentsResult.error },
      { status: 500 },
    );
  }

  const assignment = assignmentsResult.assignments.find(
    (item) =>
      item.id === trimmedAssignmentId &&
      item.componentId === trimmedComponentId &&
      item.slot === "header",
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
