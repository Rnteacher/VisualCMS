/**
 * POST /admin/media/[assetId]/delete
 *
 * Deletes the media asset metadata row.  The Drive file is NOT touched.
 *
 * Returns JSON { ok: true } on success or { ok: false; error: string } on
 * failure.  Responds with HTTP 400 when the operation fails.
 *
 * No request body is expected — the asset ID comes from the URL param.
 */

import { deleteMediaAsset, currentUserOwnsMediaAsset } from "@/lib/cms/media-assets";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await params;

  if (!assetId) {
    return Response.json({ ok: false, error: "missing_id" }, { status: 400 });
  }

  // Owner-gating (M7): only delete assets in the current user's workspace.
  if (!(await currentUserOwnsMediaAsset(assetId))) {
    return Response.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const result = await deleteMediaAsset(assetId);

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
