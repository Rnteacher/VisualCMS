/**
 * /admin/site-layout/assignments — protected route handler.
 *
 * GET  — list assignments (active + inactive) for local-site.
 * POST — create a new site layout assignment.
 *
 * Protected by the `/admin/**` proxy middleware — unauthenticated requests
 * never reach this handler.
 *
 * No Supabase internals, no raw stack traces in responses.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  createSiteLayoutAssignment,
  listSiteLayoutAssignments,
} from "@/lib/cms/site-layout-assignments";
import { getReusableComponentById } from "@/lib/cms/reusable-components";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

// ---------------------------------------------------------------------------
// GET /admin/site-layout/assignments
// ---------------------------------------------------------------------------

export async function GET() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await listSiteLayoutAssignments({
    siteSlug: SITE_SLUG,
    includeInactive: true,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, assignments: result.assignments });
}

// ---------------------------------------------------------------------------
// POST /admin/site-layout/assignments
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_body" },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { ok: false, error: "invalid_body" },
      { status: 400 },
    );
  }

  const {
    slot,
    componentId,
    scope,
    pageId,
    routeBase,
    contentTypeId,
    priority,
  } = body as Record<string, unknown>;

  if (typeof slot !== "string") {
    return NextResponse.json(
      { ok: false, error: "missing_slot" },
      { status: 400 },
    );
  }
  if (typeof componentId !== "string" || !componentId.trim()) {
    return NextResponse.json(
      { ok: false, error: "missing_component" },
      { status: 400 },
    );
  }

  // Verify the component exists and is published before creating assignment.
  const componentResult = await getReusableComponentById({
    siteSlug: SITE_SLUG,
    componentId: componentId.trim(),
  });
  if (!componentResult.ok) {
    return NextResponse.json(
      { ok: false, error: "component_not_found" },
      { status: 400 },
    );
  }
  if (componentResult.component.status !== "published") {
    return NextResponse.json(
      { ok: false, error: "component_not_published" },
      { status: 400 },
    );
  }
  if (componentResult.component.isArchived) {
    return NextResponse.json(
      { ok: false, error: "component_archived" },
      { status: 400 },
    );
  }

  const result = await createSiteLayoutAssignment({
    siteSlug: SITE_SLUG,
    slot: slot as "header" | "footer",
    componentId: componentId.trim(),
    scope: typeof scope === "string" ? (scope as "all" | "page" | "route_base" | "content_type") : "all",
    pageId: typeof pageId === "string" ? pageId.trim() || undefined : undefined,
    routeBase: typeof routeBase === "string" ? routeBase.trim() || undefined : undefined,
    contentTypeId: typeof contentTypeId === "string" ? contentTypeId.trim() || undefined : undefined,
    priority: typeof priority === "number" ? priority : 100,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { ok: true, assignment: result.assignment },
    { status: 201 },
  );
}
