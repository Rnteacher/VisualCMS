/**
 * GET /admin/media/[assetId]/thumbnail
 *
 * Protected server-side thumbnail proxy.
 *
 * Instead of asking the browser to load `thumbnail_url` (a raw Google Drive
 * link that requires browser-side auth cookies), this route fetches the image
 * bytes server-side via the OAuth Drive client and streams them back.  The
 * browser sees a stable same-origin URL and never receives Drive credentials.
 *
 * This route is under /admin/* and is protected by the middleware proxy.
 *
 * Flow:
 *   1. Validate `assetId` path param.
 *   2. Load the media_assets row — 404 if not found.
 *   3. Verify the asset MIME type is image/* — 415 otherwise.
 *   4. Fetch raw image bytes from Drive via `fetchDriveImageBytes()`.
 *   5. Stream bytes back with Content-Type + Cache-Control.
 *
 * Stable error responses (JSON):
 *   404  { ok: false, error: "not_found" }
 *   415  { ok: false, error: "not_an_image" }
 *   502  { ok: false, error: "<drive error code>" }
 *
 * Security:
 *   - No Drive credentials are returned.
 *   - `assetId` is validated via the DB lookup (UUID mismatch → 404).
 *   - `drive_file_id` is never exposed in responses.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getMediaAssetById, currentUserOwnsMediaAsset } from "@/lib/cms/media-assets";
import { fetchDriveImageBytes } from "@/lib/drive/thumbnail";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ assetId: string }> },
) {
  // 1. Resolve dynamic segment (Next.js 16: params is a Promise).
  const { assetId } = await params;

  if (!assetId || typeof assetId !== "string") {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  // Owner-gating (M7): don't serve thumbnails for other tenants' assets.
  if (!(await currentUserOwnsMediaAsset(assetId))) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  // 2. Load asset record.
  const assetResult = await getMediaAssetById(assetId);
  if (!assetResult.ok) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const asset = assetResult.asset;

  // 3. Only proxy image assets — other kinds have no stable thumbnail.
  if (!asset.mime_type.startsWith("image/")) {
    return NextResponse.json(
      { ok: false, error: "not_an_image" },
      { status: 415 },
    );
  }

  // 4. Fetch raw bytes from Drive.
  const bytesResult = await fetchDriveImageBytes({
    driveFileId: asset.drive_file_id,
    mimeType: asset.mime_type,
  });

  if (!bytesResult.ok) {
    // Drive env not configured — surface a 200-level response so the UI can
    // show a placeholder rather than a noisy network error.
    if (bytesResult.error === "missing_google_drive_env") {
      return NextResponse.json(
        { ok: false, error: bytesResult.error },
        { status: 200 },
      );
    }

    return NextResponse.json(
      { ok: false, error: bytesResult.error },
      { status: 502 },
    );
  }

  // 5. Stream image bytes back to the browser.
  //    Wrap in Uint8Array so the type satisfies BodyInit (ArrayBufferView).
  //    Buffer extends Uint8Array, so no data copy occurs.
  return new Response(new Uint8Array(bytesResult.buffer), {
    status: 200,
    headers: {
      "Content-Type": bytesResult.contentType,
      "Cache-Control": bytesResult.cacheControl,
      "Content-Length": String(bytesResult.buffer.length),
    },
  });
}
