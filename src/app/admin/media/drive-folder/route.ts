/**
 * GET /admin/media/drive-folder
 *
 * Protected read-only route that lists files in the canonical CMS Drive
 * folder (`GOOGLE_DRIVE_FOLDER_ID`).  Intended for manual testing and
 * future use by the admin media browser.
 *
 * This route is under /admin/* and is protected by the middleware proxy.
 *
 * Query parameters:
 *   q         — optional Drive name-contains search term
 *   pageSize  — optional integer, clamped to [1, 1000], defaults to 100
 *   pageToken — optional opaque pagination token from a previous response
 *
 * Security:
 *   - NEVER returns: access_token, refresh_token, client_secret,
 *     client_id, or folder_id.
 *   - Returns only: safe file metadata (id, name, mimeType, kind, URLs,
 *     timestamps) and pagination info.
 *
 * Possible responses:
 *
 *   Env vars missing:
 *     { ok: false, error: "missing_google_drive_env", missing: [...] }
 *
 *   Drive client failed:
 *     { ok: false, error: "google_drive_client_failed" }
 *
 *   Drive list failed:
 *     { ok: false, error: "google_drive_list_failed", status?: number }
 *
 *   Success:
 *     { ok: true, files: DriveFolderFile[], nextPageToken?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { listCanonicalDriveFolderFiles } from "@/lib/drive/folder";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const q = searchParams.get("q") ?? undefined;
  const pageToken = searchParams.get("pageToken") ?? undefined;

  // Parse and lightly validate pageSize
  const rawPageSize = searchParams.get("pageSize");
  const pageSize =
    rawPageSize !== null ? Math.max(1, parseInt(rawPageSize, 10) || 100) : undefined;

  const result = await listCanonicalDriveFolderFiles({ q, pageSize, pageToken });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        ...(result.missing !== undefined ? { missing: result.missing } : {}),
        ...(result.status !== undefined ? { status: result.status } : {}),
      },
      { status: result.error === "missing_google_drive_env" ? 200 : 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    files: result.files,
    ...(result.nextPageToken !== undefined
      ? { nextPageToken: result.nextPageToken }
      : {}),
  });
}
