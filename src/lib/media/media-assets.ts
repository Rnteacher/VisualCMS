/**
 * media-assets.ts — pure types and helpers for Drive-backed media assets.
 *
 * No Supabase, no React, no Drive API, no fetch.
 * Safe to import in any context (server, client, assertions).
 *
 * Server-only CRUD lives in src/lib/cms/media-assets.ts.
 */

import { buildDriveThumbnailUrl, parseDriveFileId } from "./drive-url";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Kind discriminator derived from the asset's MIME type. */
export type MediaAssetKind =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "other";

/**
 * Row shape returned from the `media_assets` Supabase table.
 * All string timestamps are ISO-8601.
 */
export type MediaAsset = {
  id: string;
  site_id: string;
  drive_file_id: string;
  name: string;
  mime_type: string;
  kind: MediaAssetKind;
  thumbnail_url: string | null;
  preview_url: string | null;
  embed_url: string | null;
  download_url: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  created_at: string;
  updated_at: string;
};

/**
 * A keyed collection of resolved media assets, indexed by `id`.
 *
 * Used by the public renderer to look up a widget's referenced asset without
 * hitting the database inside individual widget components.  Passed as an
 * optional prop — an empty object means no assets were resolved (renderer
 * falls back to raw URL fields).
 *
 * Intentionally in this pure file (no `server-only`) so renderer components
 * can import only the type without pulling in Supabase.
 */
export type MediaAssetMap = Record<string, MediaAsset>;

// ---------------------------------------------------------------------------
// MIME-type sets
// ---------------------------------------------------------------------------

/** MIME type prefixes that map to the `image` kind. */
const IMAGE_PREFIXES = ["image/"] as const;

/** MIME type prefixes that map to the `video` kind. */
const VIDEO_PREFIXES = ["video/"] as const;

/** MIME type prefixes that map to the `audio` kind. */
const AUDIO_PREFIXES = ["audio/"] as const;

/**
 * Exact MIME types that map to the `document` kind.
 * Covers common office formats and Google Workspace MIME types.
 */
const DOCUMENT_MIME_TYPES = new Set<string>([
  "application/pdf",
  // Microsoft Word
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  // Microsoft Excel
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  // Microsoft PowerPoint
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  // Google Workspace
  "application/vnd.google-apps.document",
  "application/vnd.google-apps.spreadsheet",
  "application/vnd.google-apps.presentation",
  "application/vnd.google-apps.form",
]);

// ---------------------------------------------------------------------------
// Kind derivation
// ---------------------------------------------------------------------------

/**
 * Derives the `MediaAssetKind` from a MIME type string.
 *
 * Rules (in order):
 *   - `image/*`  → `"image"`
 *   - `video/*`  → `"video"`
 *   - `audio/*`  → `"audio"`
 *   - known document MIME types → `"document"`
 *   - anything else → `"other"`
 */
export function deriveMediaAssetKind(mimeType: string): MediaAssetKind {
  const normalized = mimeType.trim().toLowerCase();
  if (IMAGE_PREFIXES.some((p) => normalized.startsWith(p))) return "image";
  if (VIDEO_PREFIXES.some((p) => normalized.startsWith(p))) return "video";
  if (AUDIO_PREFIXES.some((p) => normalized.startsWith(p))) return "audio";
  if (DOCUMENT_MIME_TYPES.has(normalized)) return "document";
  return "other";
}

// ---------------------------------------------------------------------------
// Default thumbnail URL
// ---------------------------------------------------------------------------

/**
 * Returns a default Drive thumbnail URL for images and videos, or `null`
 * for kinds that don't have a useful Drive thumbnail.
 *
 * Delegates to `buildDriveThumbnailUrl` from drive-url.ts so the URL
 * format stays in one place.
 *
 * @param fileId - A validated Drive file ID (not a raw URL).
 * @param kind   - The asset kind, used to skip irrelevant kinds.
 * @param size   - Thumbnail width hint in pixels (default 800).
 */
export function buildDefaultDriveThumbnailUrl(
  fileId: string,
  kind: MediaAssetKind,
  size = 800,
): string | null {
  if (kind !== "image" && kind !== "video") return null;
  return buildDriveThumbnailUrl(fileId, size);
}

// ---------------------------------------------------------------------------
// Normalization helpers
// ---------------------------------------------------------------------------

/**
 * Trims a raw asset name string.
 * Returns `null` when the result is empty or when the input exceeds
 * 255 characters after trimming (prevents accidental DB truncation).
 *
 * Callers should truncate deliberately before calling this if they want
 * to accept long names with a cut-off.
 */
export function normalizeMediaAssetName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 255) return null;
  return trimmed;
}

/**
 * Trims and lower-cases a MIME type string.
 * Returns `null` for empty input.
 */
export function normalizeMediaAssetMimeType(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes a raw Drive reference (URL or bare file ID) to a canonical
 * Drive file ID.
 *
 * Delegates to `parseDriveFileId` from drive-url.ts.
 * Returns `null` when the input cannot be parsed as a Drive file ID.
 */
export function normalizeMediaAssetDriveFileId(input: string): string | null {
  return parseDriveFileId(input);
}
