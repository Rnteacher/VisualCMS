/**
 * /admin/pages/[pageId]/template — Protected route for content template assignment.
 *
 * GET  — Returns the active single template for this page (if any) and the
 *         list of content types available for assignment.
 * POST — Assigns or updates the single template for this page.
 * DELETE — Deactivates the active single template for this page.
 *
 * Phase 6S scope: single template assignment only.
 * No public route, no section patterns, no binding migration.
 */

import {
  listContentTypes,
} from "@/lib/cms/content-engine";
import {
  createOrUpdatePageSingleTemplate,
  deactivateContentTemplate,
  getActiveSingleTemplateForPage,
} from "@/lib/cms/content-templates";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

// ---------------------------------------------------------------------------
// GET /admin/pages/[pageId]/template
// ---------------------------------------------------------------------------

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const [templateResult, contentTypesResult] = await Promise.all([
    getActiveSingleTemplateForPage({ siteSlug: SITE_SLUG, pageId }),
    listContentTypes(SITE_SLUG),
  ]);

  if (!templateResult.ok) {
    return Response.json(
      { ok: false, error: templateResult.error },
      { status: 500 },
    );
  }

  if (!contentTypesResult.ok) {
    return Response.json(
      { ok: false, error: contentTypesResult.error },
      { status: 500 },
    );
  }

  const contentTypes = contentTypesResult.contentTypes.map((ct) => ({
    id: ct.id,
    key: ct.key,
    label: ct.label,
  }));

  return Response.json({
    ok: true,
    template: templateResult.template ?? null,
    contentTypes,
  });
}

// ---------------------------------------------------------------------------
// POST /admin/pages/[pageId]/template
// ---------------------------------------------------------------------------

type CreateTemplateBody = {
  contentTypeKey?: unknown;
  routeBase?: unknown;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  let body: CreateTemplateBody;
  try {
    body = (await request.json()) as CreateTemplateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.contentTypeKey !== "string" || !body.contentTypeKey.trim()) {
    return Response.json(
      { ok: false, error: "missing_content_type_key" },
      { status: 400 },
    );
  }

  if (typeof body.routeBase !== "string" || !body.routeBase.trim()) {
    return Response.json(
      { ok: false, error: "missing_route_base" },
      { status: 400 },
    );
  }

  const result = await createOrUpdatePageSingleTemplate({
    siteSlug: SITE_SLUG,
    pageId,
    contentTypeKey: body.contentTypeKey,
    routeBase: body.routeBase,
  });

  if (!result.ok) {
    const statusCode =
      result.error === "invalid_route_base" ||
      result.error === "reserved_route_base" ||
      result.error === "route_base_conflict" ||
      result.error === "active_template_conflict" ||
      result.error === "content_type_not_found" ||
      result.error === "page_not_found"
        ? 400
        : 500;
    return Response.json({ ok: false, error: result.error }, { status: statusCode });
  }

  return Response.json({ ok: true, template: result.template });
}

// ---------------------------------------------------------------------------
// DELETE /admin/pages/[pageId]/template
// ---------------------------------------------------------------------------

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  // Find the active single template for this page.
  const existing = await getActiveSingleTemplateForPage({
    siteSlug: SITE_SLUG,
    pageId,
  });

  if (!existing.ok) {
    return Response.json(
      { ok: false, error: existing.error },
      { status: 500 },
    );
  }

  // If no active template exists, treat as success (idempotent).
  if (!existing.template) {
    return Response.json({ ok: true });
  }

  const result = await deactivateContentTemplate({
    siteSlug: SITE_SLUG,
    templateId: existing.template.id,
  });

  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 500 });
  }

  return Response.json({ ok: true });
}
