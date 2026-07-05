/**
 * POST /admin/media/drive-sync
 *
 * Protected route that lists one page of files from the canonical Google Drive
 * folder and upserts each into the local `media_assets` table.
 *
 * This route is under /admin/* and is protected by the middleware proxy.
 *
 * Request body (optional JSON):
 *   {
 *     pageSize?:  number,   // files per Drive listing page (default 100)
 *     pageToken?: string,   // Drive pagination token from a previous response
 *     q?:         string,   // Drive name-contains search filter
 *   }
 *
 * Response (success):
 *   {
 *     ok: true,
 *     scanned:       number,   // total Drive files examined
 *     upserted:      number,   // files written to media_assets
 *     skipped:       number,   // folders / unmappable files
 *     failed:        number,   // DB or validation errors
 *     nextPageToken: string | undefined,
 *     errors:        Array<{ fileId, fileName, error }>,
 *   }
 *
 * Response (failure):
 *   { ok: false, error: string, missing?: string[] }
 *
 * Security:
 *   - siteSlug is hardcoded to "local-site" — never read from the request.
 *   - No Drive credentials (access_token, refresh_token, client_secret,
 *     folder_id, client_id) are present in the response.
 *   - No files are uploaded to or deleted from Drive.
 */

import { type NextRequest, NextResponse } from "next/server";
import { syncDriveFolderToMediaAssets } from "@/lib/cms/drive-media-sync";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type SyncRequestBody = {
  pageSize?: unknown;
  pageToken?: unknown;
  q?: unknown;
};

export async function POST(request: NextRequest) {
  // Parse optional JSON body — empty body is fine.
  let body: SyncRequestBody = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text) as SyncRequestBody;
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400 },
    );
  }

  // Extract and lightly validate optional fields.
  const rawPageSize =
    typeof body.pageSize === "number" ? body.pageSize : undefined;
  const pageSize =
    rawPageSize !== undefined
      ? Math.min(Math.max(1, Math.floor(rawPageSize)), 1000)
      : undefined;

  const pageToken =
    typeof body.pageToken === "string" ? body.pageToken : undefined;

  const q = typeof body.q === "string" && body.q.trim() ? body.q.trim() : undefined;

  // Run the sync — siteSlug is always "local-site", never from the request.
  const result = await syncDriveFolderToMediaAssets(await getActiveAdminSiteSlug(), {
    pageSize,
    pageToken,
    q,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        ...(result.missing ? { missing: result.missing } : {}),
      },
      // Use 200 for missing-env so the client can surface a clear message;
      // use 502 for Drive/DB errors to signal a server-side fault.
      { status: result.error === "missing_google_drive_env" ? 200 : 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    scanned: result.scanned,
    upserted: result.upserted,
    skipped: result.skipped,
    failed: result.failed,
    ...(result.nextPageToken ? { nextPageToken: result.nextPageToken } : {}),
    errors: result.errors,
  });
}
