/**
 * src/lib/drive/upload.ts
 *
 * Server-only helper that uploads a Buffer to the canonical Google Drive
 * folder (`GOOGLE_DRIVE_FOLDER_ID`) and returns the resulting Drive file
 * metadata in the same shape as `DriveFolderFile`.
 *
 * No DB write happens here — the calling route is responsible for
 * upserting into `media_assets` after a successful upload.
 *
 * OAuth scope:
 *   The configured refresh token must have a write-capable Drive scope
 *   (e.g. `drive.file`).  If only `drive.readonly` is present, `files.create`
 *   will fail with HTTP 403 from Google and this helper returns
 *   `{ ok: false, error: "google_drive_upload_failed", status: 403 }`.
 *
 * Security:
 *   - `import "server-only"` keeps this out of any client bundle.
 *   - No file contents are logged.
 *   - No Drive credentials appear in the result.
 */

import "server-only";
import { Readable } from "node:stream";
import type { drive_v3 } from "googleapis";
import { createGoogleDriveClient } from "./client";
import { getGoogleDriveConfig } from "./config";
import { deriveDriveFileKind, type DriveFolderFile } from "./types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum upload size in bytes (25 MB). */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** MIME-type prefixes accepted by the upload route. */
const ALLOWED_UPLOAD_MIME_PREFIXES = ["image/", "video/", "audio/"] as const;

/** Exact MIME types accepted in addition to the prefixes above. */
const ALLOWED_UPLOAD_MIME_EXACT = new Set<string>([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

/**
 * Drive `files.create` fields to request back — the same set the rest of the
 * CMS uses, so the result can flow into `mapDriveFileToAssetInput` unchanged.
 */
const FILE_FIELDS =
  "id,name,mimeType,thumbnailLink,webViewLink,webContentLink,iconLink,createdTime,modifiedTime";

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------

/**
 * Returns true if `mime` is an image/video/audio MIME or one of the explicit
 * document MIME types.  Case-insensitive.
 */
export function isAllowedUploadMimeType(mime: string): boolean {
  const m = mime.trim().toLowerCase();
  if (!m) return false;
  if (ALLOWED_UPLOAD_MIME_PREFIXES.some((p) => m.startsWith(p))) return true;
  if (ALLOWED_UPLOAD_MIME_EXACT.has(m)) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type UploadInput = {
  /** Raw file bytes. */
  buffer: Buffer;
  /** Drive display name (will be the file's name in Drive). */
  name: string;
  /** IANA media type — must pass `isAllowedUploadMimeType`. */
  mimeType: string;
};

export type UploadFileResult =
  | { ok: true; file: DriveFolderFile }
  | {
      ok: false;
      error:
        | "missing_google_drive_env"
        | "google_drive_client_failed"
        | "google_drive_upload_failed"
        | "google_drive_invalid_response";
      status?: number;
      missing?: string[];
    };

// ---------------------------------------------------------------------------
// Internal mapping
// ---------------------------------------------------------------------------

/** Maps a Drive `Schema$File` to the safe `DriveFolderFile` shape. */
function mapDriveResponse(raw: drive_v3.Schema$File): DriveFolderFile | null {
  const id = typeof raw.id === "string" ? raw.id : null;
  const name = typeof raw.name === "string" ? raw.name : null;
  const mimeType = typeof raw.mimeType === "string" ? raw.mimeType : null;
  if (!id || !name || !mimeType) return null;

  return {
    id,
    name,
    mimeType,
    kind: deriveDriveFileKind(mimeType),
    thumbnailLink:
      typeof raw.thumbnailLink === "string" ? raw.thumbnailLink : null,
    webViewLink:
      typeof raw.webViewLink === "string" ? raw.webViewLink : null,
    webContentLink:
      typeof raw.webContentLink === "string" ? raw.webContentLink : null,
    iconLink: typeof raw.iconLink === "string" ? raw.iconLink : null,
    createdTime:
      typeof raw.createdTime === "string" ? raw.createdTime : null,
    modifiedTime:
      typeof raw.modifiedTime === "string" ? raw.modifiedTime : null,
  };
}

/** Extracts an HTTP status code from a caught Gaxios/Googleapis error. */
function extractStatus(err: unknown): number | undefined {
  if (
    err !== null &&
    typeof err === "object" &&
    "status" in err &&
    typeof (err as { status: unknown }).status === "number"
  ) {
    return (err as { status: number }).status;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

/**
 * Uploads a Buffer to the canonical Drive folder.
 *
 * Returns the newly-created Drive file's safe metadata, suitable for handing
 * to `mapDriveFileToAssetInput` and `createMediaAsset`.
 *
 * Never throws — always returns a typed result.
 */
export async function uploadBufferToCanonicalDriveFolder(
  input: UploadInput,
): Promise<UploadFileResult> {
  // 1. Load config (validates env vars)
  const configResult = getGoogleDriveConfig();
  if (!configResult.ok) {
    return {
      ok: false,
      error: "missing_google_drive_env",
      missing: configResult.missing,
    };
  }
  const { folderId } = configResult.config;

  // 2. Build authenticated Drive client
  const clientResult = await createGoogleDriveClient();
  if (!clientResult.ok) {
    return {
      ok: false,
      error: clientResult.error,
      missing: clientResult.missing,
    };
  }
  const { drive } = clientResult;

  // 3. Convert Buffer to a Node Readable stream for the media body
  const body = Readable.from(input.buffer);

  // 4. Call drive.files.create
  let createdData: drive_v3.Schema$File;
  try {
    const res = await drive.files.create({
      requestBody: {
        name: input.name,
        parents: [folderId],
        mimeType: input.mimeType,
      },
      media: {
        mimeType: input.mimeType,
        body,
      },
      fields: FILE_FIELDS,
    });
    createdData = res.data;
  } catch (err: unknown) {
    return {
      ok: false,
      error: "google_drive_upload_failed",
      status: extractStatus(err),
    };
  }

  // 5. Map and validate response
  const file = mapDriveResponse(createdData);
  if (!file) {
    return { ok: false, error: "google_drive_invalid_response" };
  }

  return { ok: true, file };
}
