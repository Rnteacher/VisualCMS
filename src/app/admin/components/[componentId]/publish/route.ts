/**
 * POST /admin/components/[componentId]/publish
 *
 * Header-only publish action for the design-unit workflow. Protected by the
 * existing /admin/** proxy middleware.
 */

import { NextResponse } from "next/server";
import {
  getReusableComponentById,
  publishReusableComponent,
} from "@/lib/cms/reusable-components";
import { canPublishHeader } from "@/lib/grid-cms/header-lifecycle-rules";

const SITE_SLUG = "local-site";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ componentId: string }> },
) {
  const { componentId } = await params;
  const trimmedId = componentId.trim();
  if (!trimmedId) {
    return NextResponse.json(
      { ok: false, error: "missing_component_id" },
      { status: 400 },
    );
  }

  const current = await getReusableComponentById({
    siteSlug: SITE_SLUG,
    componentId: trimmedId,
  });
  if (!current.ok) {
    return NextResponse.json(
      { ok: false, error: "header_not_found" },
      { status: 404 },
    );
  }

  if (
    !canPublishHeader({
      category: current.component.category,
      status: current.component.status,
      isArchived: current.component.isArchived,
    })
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: current.component.isArchived ? "header_archived" : "not_a_header",
      },
      { status: 400 },
    );
  }

  const result = await publishReusableComponent({
    siteSlug: SITE_SLUG,
    componentId: current.component.id,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.error === "component_not_found" ? 404 : 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    component: {
      id: result.component.id,
      status: result.component.status,
      category: result.component.category,
      version: result.component.version,
      isArchived: result.component.isArchived,
    },
  });
}
