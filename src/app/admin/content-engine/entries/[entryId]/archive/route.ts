/**
 * POST /admin/content-engine/entries/[entryId]/archive
 *
 * Protected server-only route — sets a content entry status to "archived".
 *
 * Phase 6AA: entry publish/status workflow.
 *
 * Archived entries are hidden from public single routes.
 * They remain visible in admin and can still be edited.
 * There is no unarchive action in Phase 6AA.
 *
 * Returns:
 *   200  { ok: true, entry: ContentEntry }   — on success
 *   404  { ok: false, error: "entry_not_found" }  — entry missing
 *   500  { ok: false, error: string }        — unexpected error
 */

import { NextResponse } from "next/server";
import { archiveContentEntry } from "@/lib/cms/content-entries";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ entryId: string }> },
): Promise<NextResponse> {
  const { entryId } = await params;

  if (!entryId?.trim()) {
    return NextResponse.json(
      { ok: false, error: "entry_not_found" },
      { status: 404 },
    );
  }

  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await archiveContentEntry({ siteSlug: SITE_SLUG, entryId });

  if (!result.ok) {
    const status = result.error === "entry_not_found" ? 404 : 500;
    return NextResponse.json({ ok: false, error: result.error }, { status });
  }

  return NextResponse.json({ ok: true, entry: result.entry });
}
