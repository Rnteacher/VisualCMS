/**
 * src/lib/drive/types.ts
 *
 * Minimal, safe types for Drive file metadata used by the CMS.
 *
 * No server-only guard — this file contains pure types and a single
 * pure helper, so it is safe to import anywhere (including assertions).
 * Actual Drive API calls live in server-only files (client.ts, folder.ts).
 *
 * These types are intentionally narrow: only fields the CMS consumes.
 * They are aligned with the `media_assets` row shape so Phase 4D sync
 * can map them directly.
 */

// ---------------------------------------------------------------------------
// Kind
// ---------------------------------------------------------------------------

/**
 * Kind discriminator for a Drive file, extended from `MediaAssetKind` to
 * include `"folder"` for completeness (folders appear in listing results
 * but are never registered as media assets).
 */
export type DriveFileKind =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "folder"
  | "other";

// ---------------------------------------------------------------------------
// Drive MIME types for folders
// ---------------------------------------------------------------------------

const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

// ---------------------------------------------------------------------------
// Minimal file shape
// ---------------------------------------------------------------------------

/**
 * A minimal representation of a Drive file as returned by the
 * `files.list` or `files.get` endpoints.
 *
 * All string fields that the Drive API may return as `null` are typed
 * as `string | null` here.  The `id`, `name`, and `mimeType` fields are
 * always present when we request them — nullable only to survive malformed
 * responses gracefully.
 */
export type DriveFolderFile = {
  /** Drive file ID.  Treat as opaque — never parse. */
  id: string;
  /** Display name as shown in Drive. */
  name: string;
  /** IANA media type, e.g. `"image/jpeg"`, `"video/mp4"`. */
  mimeType: string;
  /** Derived kind for this CMS's classification. */
  kind: DriveFileKind;
  /** Drive-generated thumbnail URL (images/videos only), or `null`. */
  thumbnailLink: string | null;
  /** URL to open the file in the Drive web viewer. */
  webViewLink: string | null;
  /**
   * Direct download URL for non–Google-native files.
   * `null` for Google Docs/Sheets/Slides/Forms.
   */
  webContentLink: string | null;
  /** Small icon URL representing the file type. */
  iconLink: string | null;
  /** ISO-8601 creation timestamp, or `null` if Drive omitted it. */
  createdTime: string | null;
  /** ISO-8601 last-modification timestamp, or `null` if Drive omitted it. */
  modifiedTime: string | null;
};

// ---------------------------------------------------------------------------
// Kind derivation
// ---------------------------------------------------------------------------

/**
 * Derives a `DriveFileKind` from a raw MIME type string.
 *
 * Mirrors `deriveMediaAssetKind` from `src/lib/media/media-assets.ts`
 * but adds the `"folder"` case and keeps this file self-contained so
 * it can be used without pulling in the media-assets module.
 */
export function deriveDriveFileKind(mimeType: string): DriveFileKind {
  const m = mimeType.trim().toLowerCase();
  if (m === DRIVE_FOLDER_MIME) return "folder";
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (
    m === "application/pdf" ||
    m === "application/msword" ||
    m === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    m === "application/vnd.ms-excel" ||
    m === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    m === "application/vnd.ms-powerpoint" ||
    m === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    m === "application/vnd.google-apps.document" ||
    m === "application/vnd.google-apps.spreadsheet" ||
    m === "application/vnd.google-apps.presentation" ||
    m === "application/vnd.google-apps.form"
  ) {
    return "document";
  }
  return "other";
}
