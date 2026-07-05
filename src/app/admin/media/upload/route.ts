/**
 * POST /admin/media/upload
 *
 * Protected route that accepts a single file in `multipart/form-data`,
 * uploads it to the canonical Google Drive folder, and registers it as a
 * `media_assets` row.
 *
 * This route is under /admin/* and is protected by the middleware proxy.
 *
 * Form fields:
 *   file  (required)  — the binary file to upload
 *   name  (optional)  — Drive display name; defaults to the file's name
 *
 * Response (success):
 *   { ok: true, asset: MediaAsset }
 *
 * Response (failure):
 *   { ok: false, error: string, missing?: string[], status?: number,
 *     driveFileId?: string }
 *
 * Stable error codes:
 *   - invalid_upload_file           — missing file, empty body, missing name/mime
 *   - upload_too_large              — exceeds MAX_UPLOAD_BYTES
 *   - unsupported_upload_mime_type  — MIME not in the allowed list
 *   - missing_google_drive_env      — Drive env vars not configured
 *   - google_drive_client_failed    — could not construct OAuth client
 *   - google_drive_upload_failed    — Drive API rejected the upload (status may indicate scope/auth)
 *   - google_drive_invalid_response — Drive returned malformed metadata
 *   - drive_uploaded_db_failed      — Drive upload succeeded but `createMediaAsset` failed.
 *                                     The Drive file is NOT deleted; `driveFileId` is included
 *                                     so an admin can re-register it manually.
 *
 * Security:
 *   - siteSlug is hardcoded to "local-site" — never read from the request.
 *   - No Drive credentials are returned.
 *   - File contents are never logged.
 *   - The Drive file is NEVER deleted on partial failure (no implicit Drive
 *     deletion is performed by this route).
 */

import { type NextRequest, NextResponse } from "next/server";
import {
  MAX_UPLOAD_BYTES,
  isAllowedUploadMimeType,
  uploadBufferToCanonicalDriveFolder,
} from "@/lib/drive/upload";
import { mapDriveFileToAssetInput } from "@/lib/drive/media-sync";
import { createMediaAsset } from "@/lib/cms/media-assets";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export async function POST(request: NextRequest) {
  // 1. Parse multipart body.
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_upload_file" },
      { status: 400 },
    );
  }

  // 2. Extract file.
  const fileField = form.get("file");
  if (!(fileField instanceof File) || fileField.size === 0) {
    return NextResponse.json(
      { ok: false, error: "invalid_upload_file" },
      { status: 400 },
    );
  }

  // 3. Enforce size limit.
  if (fileField.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: "upload_too_large" },
      { status: 413 },
    );
  }

  // 4. Resolve name (optional override) and MIME.
  const nameOverride = form.get("name");
  const name =
    typeof nameOverride === "string" && nameOverride.trim()
      ? nameOverride.trim()
      : fileField.name;

  const mimeType =
    typeof fileField.type === "string" && fileField.type.trim()
      ? fileField.type.trim()
      : "";

  if (!name || !mimeType) {
    return NextResponse.json(
      { ok: false, error: "invalid_upload_file" },
      { status: 400 },
    );
  }

  if (!isAllowedUploadMimeType(mimeType)) {
    return NextResponse.json(
      { ok: false, error: "unsupported_upload_mime_type" },
      { status: 415 },
    );
  }

  // 5. Read bytes once into a Buffer.
  const arrayBuffer = await fileField.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // 6. Upload to Drive.
  const uploadResult = await uploadBufferToCanonicalDriveFolder({
    buffer,
    name,
    mimeType,
  });

  if (!uploadResult.ok) {
    const status =
      uploadResult.error === "missing_google_drive_env" ? 200 : 502;
    return NextResponse.json(
      {
        ok: false,
        error: uploadResult.error,
        ...(uploadResult.missing ? { missing: uploadResult.missing } : {}),
        ...(uploadResult.status !== undefined
          ? { httpStatus: uploadResult.status }
          : {}),
      },
      { status },
    );
  }

  // 7. Map Drive metadata to asset input shape (folders are filtered out
  //    by the helper but uploaded files are never folders, so this is null-safe).
  const mapped = mapDriveFileToAssetInput(uploadResult.file);
  if (mapped === null) {
    // Should never happen for an uploaded file — guard anyway.
    return NextResponse.json(
      {
        ok: false,
        error: "drive_uploaded_db_failed",
        driveFileId: uploadResult.file.id,
      },
      { status: 502 },
    );
  }

  // 8. Register in media_assets.
  //    thumbnailUrl intentionally omitted so createMediaAsset auto-derives.
  const dbResult = await createMediaAsset({
    siteSlug: await getActiveAdminSiteSlug(),
    driveFileId: mapped.driveFileId,
    name: mapped.name,
    mimeType: mapped.mimeType,
    previewUrl: mapped.previewUrl,
    embedUrl: mapped.embedUrl,
    downloadUrl: mapped.downloadUrl,
  });

  if (!dbResult.ok) {
    // Drive succeeded, DB failed — surface a distinct error and return the
    // Drive file ID so an admin can manually register / re-sync later.
    // We do NOT delete the Drive file from this route.
    return NextResponse.json(
      {
        ok: false,
        error: "drive_uploaded_db_failed",
        dbError: dbResult.error,
        driveFileId: uploadResult.file.id,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, asset: dbResult.asset });
}
