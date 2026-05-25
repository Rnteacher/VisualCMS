/**
 * src/lib/cms/drive-media-sync.ts
 *
 * Server-only orchestrator that lists files from the canonical Google Drive
 * folder and upserts each one into `media_assets` via `createMediaAsset`.
 *
 * This is a one-directional, additive sync:
 *   - Drive → media_assets (upsert on drive_file_id).
 *   - Folders are skipped.
 *   - Stale local rows (for Drive files no longer in the folder) are NOT
 *     deleted — removal is always a deliberate manual action.
 *   - No files are uploaded to or deleted from Drive.
 *
 * Security:
 *   - `import "server-only"` prevents this from reaching the browser bundle.
 *   - `siteSlug` is always passed as `"local-site"` by the caller.
 *   - No Drive credentials appear in the result.
 */

import "server-only";
import { listCanonicalDriveFolderFiles } from "@/lib/drive/folder";
import { mapDriveFileToAssetInput } from "@/lib/drive/media-sync";
import { createMediaAsset } from "@/lib/cms/media-assets";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single per-file error entry in the sync result. */
export type SyncFileError = {
  fileId: string;
  fileName: string;
  error: string;
};

export type SyncDriveFolderResult =
  | {
      ok: true;
      /** Total Drive files examined (excluding pagination boundary). */
      scanned: number;
      /** Files successfully upserted into media_assets. */
      upserted: number;
      /** Files skipped (folders or unmappable entries). */
      skipped: number;
      /** Files that failed to upsert (DB or validation error). */
      failed: number;
      /** Opaque Drive pagination token; present when more pages remain. */
      nextPageToken?: string;
      /** Per-file errors, capped at MAX_ERRORS entries. */
      errors: SyncFileError[];
    }
  | {
      ok: false;
      error: string;
      missing?: string[];
    };

/** Options forwarded from the calling route. */
export type SyncDriveFolderOptions = {
  /** Maximum Drive files to list in this call.  Clamped inside folder.ts. */
  pageSize?: number;
  /** Opaque Drive page token for pagination. */
  pageToken?: string;
  /** Optional Drive name-contains search filter. */
  q?: string;
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum per-file error entries included in the result. */
const MAX_ERRORS = 20;

// ---------------------------------------------------------------------------
// Sync function
// ---------------------------------------------------------------------------

/**
 * Lists one page of files from the canonical Drive folder and upserts each
 * into `media_assets` for the given site.
 *
 * - Skips Drive folders.
 * - Continues past individual file failures (they are recorded in `errors`).
 * - Does NOT delete stale `media_assets` rows.
 * - Never throws — always returns a result.
 */
export async function syncDriveFolderToMediaAssets(
  siteSlug: string,
  options: SyncDriveFolderOptions = {},
): Promise<SyncDriveFolderResult> {
  // 1. List one page of files from the canonical Drive folder.
  const listResult = await listCanonicalDriveFolderFiles({
    pageSize: options.pageSize,
    pageToken: options.pageToken,
    q: options.q,
  });

  if (!listResult.ok) {
    return {
      ok: false,
      error: listResult.error,
      ...(listResult.missing ? { missing: listResult.missing } : {}),
    };
  }

  const { files, nextPageToken } = listResult;

  // 2. Process each file.
  let scanned = 0;
  let upserted = 0;
  let skipped = 0;
  let failed = 0;
  const errors: SyncFileError[] = [];

  for (const file of files) {
    scanned++;

    // Map Drive metadata to asset input; null means skip (folder).
    const mapped = mapDriveFileToAssetInput(file);
    if (mapped === null) {
      skipped++;
      continue;
    }

    // Upsert via existing server-only helper.
    // thumbnailUrl is intentionally omitted (undefined) so createMediaAsset
    // auto-derives a stable Drive thumbnail URL for image/video kinds.
    const result = await createMediaAsset({
      siteSlug,
      driveFileId: mapped.driveFileId,
      name: mapped.name,
      mimeType: mapped.mimeType,
      // thumbnailUrl: undefined — triggers auto-derivation
      previewUrl: mapped.previewUrl,
      embedUrl: mapped.embedUrl,
      downloadUrl: mapped.downloadUrl,
    });

    if (result.ok) {
      upserted++;
    } else {
      failed++;
      if (errors.length < MAX_ERRORS) {
        errors.push({
          fileId: file.id,
          fileName: file.name,
          error: result.error,
        });
      }
    }
  }

  return {
    ok: true,
    scanned,
    upserted,
    skipped,
    failed,
    nextPageToken,
    errors,
  };
}
