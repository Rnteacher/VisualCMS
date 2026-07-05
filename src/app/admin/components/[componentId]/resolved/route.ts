/**
 * /admin/components/[componentId]/resolved
 *
 * Editor-only resolver for a single linked reusable component preview.
 * The public list route intentionally returns metadata only; this route is
 * used after insertion so the page editor can render a live sealed preview.
 */

import { NextResponse } from "next/server";
import { getReusableComponentById } from "@/lib/cms/reusable-components";
import {
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ componentId: string }>;
  },
) {
  const { componentId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await getReusableComponentById({
    siteSlug: SITE_SLUG,
    componentId,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.error === "component_not_found" ? 404 : 500 },
    );
  }

  const component = result.component;
  if (component.status !== "published" || component.isArchived) {
    return NextResponse.json(
      { ok: false, error: "component_not_found" },
      { status: 404 },
    );
  }

  const validation = validateReusableComponentLayoutJson(component.layoutJson);
  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, error: "invalid_layout" },
      { status: 422 },
    );
  }

  const mediaAssets = await resolveMediaAssetsByIds(
    collectMediaAssetIdsFromSections(component.layoutJson),
  );

  return NextResponse.json({
    ok: true,
    component,
    mediaAssets,
  });
}
