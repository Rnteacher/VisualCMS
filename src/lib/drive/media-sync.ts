/**
 * src/lib/drive/media-sync.ts
 *
 * Pure mapping helpers for converting Drive folder file metadata into the
 * input shape expected by `createMediaAsset`.
 *
 * No `import "server-only"` — this file is pure (no I/O, no DB, no Drive API)
 * so it can be imported by assertion files and tested with bare Node.js.
 *
 * Actual DB upsert orchestration lives in `src/lib/cms/drive-media-sync.ts`.
 *
 * Thumbnail strategy:
 *   Drive's `thumbnailLink` field contains a short-lived tokenized URL that is
 *   not safe to persist.  We intentionally omit `thumbnailUrl` from the output
 *   (leaving it `undefined`) so that `createMediaAsset` auto-derives a stable
 *   thumbnail via `buildDefaultDriveThumbnailUrl(fileId, kind)` for image/video
 *   assets, and stores `null` for other kinds.
 *
 * Preview / download URLs:
 *   `webViewLink`    — stable link to the Drive web viewer.  Safe to store.
 *   `webContentLink` — direct download for non-Google-native files.  `null`
 *                      for Docs/Sheets/Slides.  Safe to store for MVP.
 *   `embedUrl`       — not available from listing metadata; stored as `null`.
 */

import type { DriveFolderFile } from "./types";

// ---------------------------------------------------------------------------
// Output type
// ---------------------------------------------------------------------------

/**
 * Subset of `CreateMediaAssetInput` produced by the Drive mapping step.
 *
 * Typed locally to avoid importing from the server-only `cms/media-assets.ts`.
 * The orchestrator in `drive-media-sync.ts` merges this with `siteSlug` and
 * passes the full object to `createMediaAsset`.
 *
 * `thumbnailUrl` is deliberately absent (not `null`, but missing) so that
 * `createMediaAsset` performs its automatic thumbnail derivation.
 */
export type DriveMappedAssetInput = {
  driveFileId: string;
  name: string;
  mimeType: string;
  /** Stable Drive web viewer URL (`webViewLink`).  Null when Drive omits it. */
  previewUrl: string | null;
  /** Direct download URL for non-native files.  Null for Docs/Sheets/Slides. */
  downloadUrl: string | null;
  /** Always null — not derivable from listing metadata. */
  embedUrl: null;
};

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

/**
 * Maps a `DriveFolderFile` to the `DriveMappedAssetInput` shape.
 *
 * Returns `null` for Drive folders (`kind === "folder"`).
 * Folders are never registered as media assets.
 *
 * Pure — never throws.
 */
export function mapDriveFileToAssetInput(
  file: DriveFolderFile,
): DriveMappedAssetInput | null {
  // Skip folders — they have kind "folder" and no usable media type.
  if (file.kind === "folder") return null;

  return {
    driveFileId: file.id,
    name: file.name,
    mimeType: file.mimeType,
    // thumbnailUrl intentionally omitted — let createMediaAsset derive it.
    previewUrl: file.webViewLink,
    downloadUrl: file.webContentLink,
    embedUrl: null,
  };
}
