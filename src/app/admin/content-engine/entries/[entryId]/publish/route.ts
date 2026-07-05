/**
 * POST /admin/content-engine/entries/[entryId]/publish
 *
 * Protected server-only route — sets a content entry status to "published".
 *
 * Phase 6AA: entry publish/status workflow.
 *
 * Returns:
 *   200  { ok: true, entry: ContentEntry }   — on success
 *   404  { ok: false, error: "entry_not_found" }  — entry missing
 *   500  { ok: false, error: string }        — unexpected error
 */

import { NextResponse } from "next/server";
import { publishContentEntry } from "@/lib/cms/content-entries";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ entryId: string }> },
): Promise<NextResponse> {
  const { entryId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  if (!entryId?.trim()) {
    return NextResponse.json(
      { ok: false, error: "entry_not_found" },
      { status: 404 },
    );
  }

  const result = await publishContentEntry({ siteSlug: SITE_SLUG, entryId });

  if (!result.ok) {
    const status = result.error === "entry_not_found" ? 404 : 500;
    return NextResponse.json({ ok: false, error: result.error }, { status });
  }

  return NextResponse.json({ ok: true, entry: result.entry });
}
