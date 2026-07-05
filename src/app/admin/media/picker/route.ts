/**
 * GET /admin/media/picker
 *
 * Lightweight endpoint used by the media picker modal in the visual editor
 * inspector.  Returns a JSON list of media assets registered for the local
 * site, with optional `kind` and `q` (name search) filters.
 *
 * Query parameters:
 *   kind — optional MediaAssetKind filter (image | video | audio | document | other)
 *   q    — optional case-insensitive name substring search
 *
 * Response:
 *   { ok: true;  assets: MediaAsset[] }
 *   { ok: false; error: string }       (HTTP 500)
 *
 * Security:
 *   - No service role key in the response.
 *   - `siteSlug` is hardcoded to "local-site" server-side; it is never read
 *     from the request.
 *   - This route is under /admin/* and is protected by the middleware proxy.
 */

import { type NextRequest, NextResponse } from "next/server";
import { listMediaAssets } from "@/lib/cms/media-assets";
import type { MediaAssetKind } from "@/lib/media/media-assets";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

const VALID_KINDS = new Set<string>([
  "image",
  "video",
  "audio",
  "document",
  "other",
]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawKind = searchParams.get("kind") ?? undefined;
  const q = searchParams.get("q") ?? undefined;

  // Validate kind — ignore unknown values rather than erroring.
  const kind =
    rawKind && VALID_KINDS.has(rawKind)
      ? (rawKind as MediaAssetKind)
      : undefined;

  const result = await listMediaAssets(await getActiveAdminSiteSlug(), {
    kind,
    search: q,
    limit: 100,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({ ok: true, assets: result.assets });
}
