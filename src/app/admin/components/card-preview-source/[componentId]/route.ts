/**
 * /admin/components/card-preview-source/[componentId] — App Router route (X7N-F).
 *
 * Editor-only resolver for a single linked Card source, used so the page editor
 * can render a CardsGrid `linkedCard` slot's sealed preview IMMEDIATELY after the
 * author picks a source — without a save + reload round-trip.
 *
 * This mirrors `/admin/components/[componentId]/resolved` but is additionally
 * gated to `category: "card"`. It is intentionally narrow: it returns only the
 * resolved component + its media assets (exactly what the editor already uses for
 * sealed reusable-component previews) and nothing service-only.
 *
 * Protected: `/admin/**` is covered by the proxy middleware, so unauthenticated
 * requests never reach this handler. The site is fixed server-side (no
 * client-supplied site id is trusted).
 *
 * Validation (fail-closed): source must exist, be `category: "card"`, be
 * `status: "published"`, and not archived; its layout must validate. Draft /
 * archived / non-card sources return 404 and never expose a layout.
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
  { params }: { params: Promise<{ componentId: string }> },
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

  // Card-only, published, non-archived — anything else is "not found" so the
  // editor never resolves a draft/archived/non-card source into its preview map.
  if (
    component.category.trim().toLowerCase() !== "card" ||
    component.status !== "published" ||
    component.isArchived
  ) {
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

  return NextResponse.json({ ok: true, component, mediaAssets });
}
