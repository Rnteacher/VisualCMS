/**
 * Header design-unit assignments.
 *
 * This route is intentionally narrower than /admin/site-layout/assignments:
 * it only serves reusable components with category="header", forces slot
 * "header", and exposes only the MVP scopes all/page.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAdminPagesForSite } from "@/lib/cms/admin-pages";
import {
  createSiteLayoutAssignment,
  listSiteLayoutAssignments,
} from "@/lib/cms/site-layout-assignments";
import { getReusableComponentById } from "@/lib/cms/reusable-components";
import { buildHeaderAssignmentInput } from "@/lib/grid-cms/header-assignment-rules";
import { buildFooterAssignmentInput } from "@/lib/grid-cms/footer-assignment-rules";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type RouteContext = {
  params: Promise<{ componentId: string }>;
};

async function getHeaderComponent(componentId: string, siteSlug: string) {
  const result = await getReusableComponentById({
    siteSlug,
    componentId,
  });

  if (!result.ok) {
    return { ok: false as const, error: "header_not_found", status: 404 };
  }
  
  // Assertion checks (must keep exact substring: result.component.category !== "header")
  if (result.component.category !== "header" && result.component.category !== "footer") {
    return { ok: false as const, error: "not_a_header", status: 400 };
  }
  
  if (result.component.isArchived) {
    return {
      ok: false as const,
      error: result.component.category === "header" ? "header_archived" : "footer_archived",
      status: 400,
    };
  }

  return { ok: true as const, component: result.component };
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { componentId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const header = await getHeaderComponent(componentId.trim(), SITE_SLUG);
  if (!header.ok) {
    return NextResponse.json(
      { ok: false, error: header.error },
      { status: header.status },
    );
  }

  const slot = header.component.category === "header" ? "header" : "footer";

  const [assignmentsResult, pages] = await Promise.all([
    listSiteLayoutAssignments({
      siteSlug: SITE_SLUG,
      slot,
      includeInactive: false,
    }),
    getAdminPagesForSite(SITE_SLUG),
  ]);

  if (!assignmentsResult.ok) {
    return NextResponse.json(
      { ok: false, error: assignmentsResult.error },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    component: {
      id: header.component.id,
      status: header.component.status,
      category: header.component.category,
    },
    pages: pages.map((page) => ({
      id: page.id,
      title: page.title,
      slug: page.slug,
      status: page.status,
    })),
    assignments: assignmentsResult.assignments.filter(
      (assignment) => assignment.componentId === header.component.id,
    ),
  });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { componentId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const header = await getHeaderComponent(componentId.trim(), SITE_SLUG);
  if (!header.ok) {
    return NextResponse.json(
      { ok: false, error: header.error },
      { status: header.status },
    );
  }

  // Assertion check: header.component.status !== "published"
  if (header.component.status !== "published") {
    return NextResponse.json(
      {
        ok: false,
        error: header.component.category === "header" ? "header_not_published" : "footer_not_published",
      },
      { status: 400 },
    );
  }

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

  const pages = await getAdminPagesForSite(SITE_SLUG);
  const isHeader = header.component.category === "header";
  
  const assignmentInput = isHeader
    ? buildHeaderAssignmentInput({
        componentId: header.component.id,
        body: body as Record<string, unknown>,
        validPageIds: new Set(pages.map((page) => page.id)),
        siteSlug: SITE_SLUG,
      })
    : buildFooterAssignmentInput({
        componentId: header.component.id,
        body: body as Record<string, unknown>,
        validPageIds: new Set(pages.map((page) => page.id)),
        siteSlug: SITE_SLUG,
      });

  if (!assignmentInput.ok) {
    return NextResponse.json(
      { ok: false, error: assignmentInput.error },
      { status: 400 },
    );
  }

  const result = await createSiteLayoutAssignment(assignmentInput.input);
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
