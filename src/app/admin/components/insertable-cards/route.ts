/**
 * /admin/components/insertable-cards — App Router route handler (Phase X7N-E).
 *
 * GET - list the PUBLISHED, non-archived `category: "card"` reusable components
 *       that may be safely linked into a CardsGrid card slot.
 *
 * Protected: the `/admin/**` path is covered by the Next.js proxy middleware
 * (`src/proxy.ts`), so unauthenticated requests never reach this handler.
 *
 * Static segment ("insertable-cards") so it takes routing priority over the
 * dynamic `/admin/components/[componentId]` page.
 *
 * Returns ONLY safe metadata (id, name, status, category, version, updatedAt,
 * lightweight section/widget counts). The component `layout_json` and widget
 * props are NEVER returned. Cycle/depth filtering happens server-side via the
 * pure reference-graph validator, not the client.
 *
 * Query params:
 *   - hostComponentId (optional): the Card source currently being edited; it is
 *     excluded from the result and used as the cycle-check root.
 */

import { NextResponse } from "next/server";
import { getInsertableCardSources } from "@/lib/cms/reusable-components";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function GET(request: Request) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const { searchParams } = new URL(request.url);
  const hostComponentId = searchParams.get("hostComponentId")?.trim() || undefined;

  const result = await getInsertableCardSources({
    siteSlug: SITE_SLUG,
    hostComponentId,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({ ok: true, cards: result.cards });
}
