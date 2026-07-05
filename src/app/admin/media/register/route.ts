/**
 * POST /admin/media/register
 *
 * Registers an existing Google Drive file as a media asset for the local site.
 * Accepts a Drive URL or bare file ID, a display name, and a MIME type.
 * Calls the server-only `createMediaAsset` helper which upserts on
 * (site_id, drive_file_id) — calling with the same Drive reference updates
 * the name/MIME rather than creating a duplicate.
 *
 * siteSlug is hardcoded to "local-site" and is NOT accepted from the client.
 * No upload, no Drive API call, no Supabase Storage.
 */

import { createMediaAsset } from "@/lib/cms/media-assets";
import { parseDriveFileId } from "@/lib/media/drive-url";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type RegisterMediaBody = {
  driveInput?: unknown;
  name?: unknown;
  mimeType?: unknown;
};

export async function POST(request: Request) {
  // 1. Parse JSON body.
  let body: RegisterMediaBody;
  try {
    body = (await request.json()) as RegisterMediaBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  // 2. Type-check all three required fields before touching them.
  if (
    typeof body.driveInput !== "string" ||
    typeof body.name !== "string" ||
    typeof body.mimeType !== "string"
  ) {
    return Response.json(
      { ok: false, error: "invalid_payload" },
      { status: 400 },
    );
  }

  // 3. Server-side Drive ID validation (defense in depth; the client also
  //    validates, but we never trust client-side checks alone).
  const driveFileId = parseDriveFileId(body.driveInput);
  if (!driveFileId) {
    return Response.json(
      { ok: false, error: "invalid_drive_file_id" },
      { status: 400 },
    );
  }

  // 4. Call the server-only CRUD helper.
  //    siteSlug is always "local-site" — never taken from the request body.
  //    createMediaAsset normalises the Drive input, name, and MIME type
  //    internally and derives the asset kind from the MIME type.
  const result = await createMediaAsset({
    siteSlug: await getActiveAdminSiteSlug(),
    driveFileId: body.driveInput,
    name: body.name,
    mimeType: body.mimeType,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
