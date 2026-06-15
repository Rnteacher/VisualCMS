/**
 * GET /media/[assetId]
 *
 * Public image delivery route for media assets used by published pages.
 *
 * This intentionally makes image assets retrievable by their CMS media asset
 * ID. It is for public site images only, not private/admin-only media. The
 * route streams bytes from Drive server-side so public pages do not depend on
 * direct Drive hotlink URLs or browser-side Google auth/cookies.
 *
 * Security:
 *   - No Drive credentials or raw Google error bodies are returned.
 *   - Only image/* assets are served.
 *   - Drive file IDs are not exposed in responses.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getMediaAssetById } from "@/lib/cms/media-assets";
import { fetchDriveImageBytes } from "@/lib/drive/thumbnail";
import {
  computeMediaETag,
  isNotModified,
  lastModifiedHeader,
  mediaCacheHeaders,
} from "@/lib/site/media-cache";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await params;

  if (!assetId || typeof assetId !== "string") {
    return NextResponse.json(
      { ok: false, error: "not_found" },
      { status: 404 },
    );
  }

  const assetResult = await getMediaAssetById(assetId);
  if (!assetResult.ok) {
    return NextResponse.json(
      { ok: false, error: "not_found" },
      { status: 404 },
    );
  }

  const asset = assetResult.asset;

  if (!asset.mime_type.startsWith("image/")) {
    return NextResponse.json(
      { ok: false, error: "not_an_image" },
      { status: 415 },
    );
  }

  if (!asset.drive_file_id) {
    return NextResponse.json(
      { ok: false, error: "not_found" },
      { status: 404 },
    );
  }

  // Conditional GET: answer 304 from the asset's validators WITHOUT re-streaming
  // Drive bytes when the client's cached copy is still current.
  const etag = computeMediaETag(asset);
  const lastModified = lastModifiedHeader(asset);
  if (
    isNotModified(
      {
        ifNoneMatch: _req.headers.get("if-none-match"),
        ifModifiedSince: _req.headers.get("if-modified-since"),
      },
      etag,
      lastModified,
    )
  ) {
    return new Response(null, { status: 304, headers: mediaCacheHeaders(asset) });
  }

  const bytesResult = await fetchDriveImageBytes({
    driveFileId: asset.drive_file_id,
    mimeType: asset.mime_type,
  });

  if (!bytesResult.ok) {
    return NextResponse.json(
      { ok: false, error: bytesResult.error },
      { status: 502 },
    );
  }

  return new Response(new Uint8Array(bytesResult.buffer), {
    status: 200,
    headers: {
      "Content-Type": bytesResult.contentType,
      "Content-Length": String(bytesResult.buffer.length),
      ...mediaCacheHeaders(asset),
    },
  });
}
