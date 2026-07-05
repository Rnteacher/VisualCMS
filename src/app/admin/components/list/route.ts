/**
 * /admin/components/list - App Router route handler (Phase X5.7).
 *
 * GET - list PUBLISHED reusable components for the linked-component insertion
 *       panel in the page editor.
 *
 * Protected: the `/admin/**` path is covered by the Next.js proxy middleware
 * (`src/proxy.ts`), so unauthenticated requests never reach this handler.
 *
 * Returns ONLY safe metadata (id, name, category, status, version). The
 * component layout_json is NOT returned here - the editor inserts a reference
 * (componentInstance widget) and the public renderer resolves the layout
 * server-side at render time.
 *
 * This is a static segment ("list") so it takes routing priority over the
 * dynamic `/admin/components/[componentId]` page.
 *
 * No Supabase internals, no service-role data, no raw stack traces in responses.
 */

import { NextResponse } from "next/server";
import { listReusableComponents } from "@/lib/cms/reusable-components";
import { projectReusableComponentListItem } from "@/lib/content-engine/reusable-component-list-item";
import { isPageLinkedComponentCategory } from "@/lib/grid-cms/linked-component-insertion-policy";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function GET() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await listReusableComponents({
    siteSlug: SITE_SLUG,
    status: "published",
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  // Project to safe metadata only; never expose layout_json to the client here.
  // X7N-D: Card is source-only, not page-insertable. Header/Footer are assigned
  // site-layout slots. Only page-linked categories are returned.
  const components = result.components
    .filter((component) => isPageLinkedComponentCategory(component.category))
    .map(projectReusableComponentListItem);

  return NextResponse.json({ ok: true, components });
}
