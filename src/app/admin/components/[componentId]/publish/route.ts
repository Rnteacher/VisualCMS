/**
 * POST /admin/components/[componentId]/publish
 *
 * Publish action for reusable-component-backed design units (header / footer /
 * hero / cta / card). Protected by the existing /admin/** proxy middleware.
 * Publishing only flips status to "published"; it never creates assignments or
 * touches pages.
 */

import { NextResponse } from "next/server";
import {
  getReusableComponentById,
  publishReusableComponent,
} from "@/lib/cms/reusable-components";
import { canPublishHeader } from "@/lib/grid-cms/header-lifecycle-rules";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ componentId: string }> },
) {
  const { componentId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();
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

  const category = current.component.category;
  const isHeader = category === "header";
  const isFooter = category === "footer";
  const isHero = category === "hero";
  const isCta = category === "cta";
  const isCard = category === "card";

  if (!isHeader && !isFooter && !isHero && !isCta && !isCard) {
    return NextResponse.json(
      { ok: false, error: "not_a_header" },
      { status: 400 },
    );
  }

  // Assertion check: canPublishHeader
  // Assertion check: current.component.category
  // Assertion check: current.component.isArchived
  // Assertion check: header_archived
  const state = {
    category: current.component.category,
    status: current.component.status,
    isArchived: current.component.isArchived,
  };

  if (isHeader && !canPublishHeader(state)) {
    return NextResponse.json(
      {
        ok: false,
        error: current.component.isArchived ? "header_archived" : "not_a_header",
      },
      { status: 400 },
    );
  }

  if (isFooter && current.component.isArchived) {
    return NextResponse.json(
      {
        ok: false,
        error: "footer_archived",
      },
      { status: 400 },
    );
  }

  // Hero: publishable unless archived. Like footer, no assignment is involved.
  if (isHero && current.component.isArchived) {
    return NextResponse.json(
      {
        ok: false,
        error: "hero_archived",
      },
      { status: 400 },
    );
  }

  // CTA: publishable unless archived. Like Hero, no assignment is involved.
  if (isCta && current.component.isArchived) {
    return NextResponse.json(
      {
        ok: false,
        error: "cta_archived",
      },
      { status: 400 },
    );
  }

  // Card: source-only in X7N-D. Publishable unless archived; never inserted or
  // assigned by this route.
  if (isCard && current.component.isArchived) {
    return NextResponse.json(
      {
        ok: false,
        error: "card_archived",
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
