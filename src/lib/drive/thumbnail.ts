/**
 * src/lib/drive/thumbnail.ts
 *
 * Server-only helper that downloads raw image bytes from Google Drive and
 * returns them as a Buffer so the admin thumbnail-proxy route can stream them
 * back to the browser.
 *
 * Only `image/*` MIME types are supported.  Any other kind returns a typed
 * error so the route can respond with 415.
 *
 * Security:
 *   - `import "server-only"` prevents accidental inclusion in the client bundle.
 *   - Drive credentials are never returned to callers; only bytes + headers.
 *   - Drive file IDs are validated (non-empty string) before use.
 *   - Errors are returned as typed values — the function never throws.
 */

import "server-only";
import { createGoogleDriveClient } from "./client";

// ---------------------------------------------------------------------------
// Result type
// ---------------------------------------------------------------------------

export type FetchDriveImageBytesResult =
  | {
      ok: true;
      buffer: Buffer;
      /** The image MIME type to forward as Content-Type. */
      contentType: string;
      /** Value for the Cache-Control response header. */
      cacheControl: string;
    }
  | {
      ok: false;
      error:
        | "missing_drive_file_id"
        | "unsupported_thumbnail_mime_type"
        | "missing_google_drive_env"
        | "google_drive_client_failed"
        | "google_drive_thumbnail_failed"
        | "google_drive_invalid_response";
      /** HTTP status code returned by Drive, if available. */
      status?: number;
      /** Missing env-var names, when error === "missing_google_drive_env". */
      missing?: string[];
    };

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

/**
 * Downloads the raw image bytes for a Drive file and returns them as a Buffer.
 *
 * @param input.driveFileId  The Drive file ID (must be a non-empty string).
 * @param input.mimeType     The registered MIME type.  Must start with "image/".
 */
export async function fetchDriveImageBytes(input: {
  driveFileId: string;
  mimeType: string;
}): Promise<FetchDriveImageBytesResult> {
  const { driveFileId, mimeType } = input;

  // 1. Validate file ID.
  if (!driveFileId || typeof driveFileId !== "string") {
    return { ok: false, error: "missing_drive_file_id" };
  }

  // 2. Only serve image/* MIME types.
  if (!mimeType.startsWith("image/")) {
    return { ok: false, error: "unsupported_thumbnail_mime_type" };
  }

  // 3. Build authenticated Drive client.
  const clientResult = await createGoogleDriveClient();
  if (!clientResult.ok) {
    return {
      ok: false,
      error: clientResult.error,
      ...(clientResult.missing ? { missing: clientResult.missing } : {}),
    };
  }

  const { drive } = clientResult;

  // 4. Fetch raw image bytes from Drive.
  //    `alt: "media"` instructs Drive to return the file content (not metadata).
  //    `responseType: "arraybuffer"` makes the underlying axios instance return a
  //    binary payload.  Node.js delivers this as a Buffer (Uint8Array subclass).
  let buffer: Buffer;

  try {
    const response = await drive.files.get(
      { fileId: driveFileId, alt: "media" },
      { responseType: "arraybuffer" },
    );

    // `response.data` is typed as drive_v3.Schema$File when responseType is
    // not specified, but at runtime with responseType "arraybuffer" axios puts
    // the raw bytes in `response.data`.  Cast through `unknown` to avoid the
    // mismatch; we validate the shape before using it.
    const rawData = response.data as unknown;

    if (rawData instanceof Uint8Array) {
      // Buffer extends Uint8Array — Node's arraybuffer response lands here.
      buffer = Buffer.from(rawData);
    } else if (
      rawData instanceof ArrayBuffer ||
      (rawData !== null &&
        typeof rawData === "object" &&
        // SharedArrayBuffer duck-type
        "byteLength" in (rawData as object))
    ) {
      buffer = Buffer.from(rawData as ArrayBufferLike);
    } else {
      return { ok: false, error: "google_drive_invalid_response" };
    }
  } catch (err) {
    // googleapis throws on non-2xx status codes.
    const status =
      err !== null &&
      typeof err === "object" &&
      typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : undefined;

    return {
      ok: false,
      error: "google_drive_thumbnail_failed",
      ...(status !== undefined ? { status } : {}),
    };
  }

  if (buffer.length === 0) {
    return { ok: false, error: "google_drive_invalid_response" };
  }

  return {
    ok: true,
    buffer,
    contentType: mimeType,
    // Short private cache: safe for an admin-only route, avoids hammering Drive
    // on every page render, and expires before a user could notice staleness.
    cacheControl: "private, max-age=300",
  };
}
