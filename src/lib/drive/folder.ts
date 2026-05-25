/**
 * src/lib/drive/folder.ts
 *
 * Server-only read-only helpers for interacting with the canonical CMS
 * Drive folder (`GOOGLE_DRIVE_FOLDER_ID`).
 *
 * All operations are read-only:
 *   - No upload.
 *   - No delete.
 *   - No permission changes.
 *   - No binary download.
 *
 * No sync into `media_assets` here — that is Phase 4D.
 */

import "server-only";
import type { drive_v3 } from "googleapis";
import { createGoogleDriveClient } from "./client";
import { getGoogleDriveConfig } from "./config";
import { deriveDriveFileKind, type DriveFolderFile } from "./types";
import { parseDriveFileId } from "@/lib/media/drive-url";

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

export type ListCanonicalDriveFolderFilesResult =
  | {
      ok: true;
      files: DriveFolderFile[];
      /** Opaque token for the next page, or `undefined` when no more pages. */
      nextPageToken?: string;
    }
  | {
      ok: false;
      error:
        | "missing_google_drive_env"
        | "google_drive_client_failed"
        | "google_drive_list_failed"
        | "google_drive_invalid_response";
      status?: number;
      missing?: string[];
    };

export type GetDriveFileMetadataResult =
  | { ok: true; file: DriveFolderFile }
  | {
      ok: false;
      error:
        | "missing_google_drive_env"
        | "google_drive_client_failed"
        | "google_drive_invalid_file_id"
        | "google_drive_list_failed"
        | "google_drive_invalid_response";
      status?: number;
      missing?: string[];
    };

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Drive search queries use single-quoted string literals.
 * Escape a user-supplied search term so it is safe to embed in a `q` param.
 *
 * Drive API escapes single quotes with `\'`.
 * See: https://developers.google.com/drive/api/guides/search-files
 */
function escapeDriveQuery(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/**
 * Fields requested from the Drive API for list/get operations.
 * Keep this minimal — only fields the CMS actually uses.
 */
const FILE_FIELDS =
  "id,name,mimeType,thumbnailLink,webViewLink,webContentLink,iconLink,createdTime,modifiedTime";

/**
 * Maps a raw Drive API `Schema$File` object to a safe `DriveFolderFile`.
 * Returns `null` if essential fields (`id`, `name`, `mimeType`) are absent.
 */
function mapDriveFile(raw: drive_v3.Schema$File): DriveFolderFile | null {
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

/** Extracts an HTTP status code from a caught googleapis / GaxiosError. */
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
// List helper
// ---------------------------------------------------------------------------

/**
 * Lists files directly inside the canonical CMS folder (`GOOGLE_DRIVE_FOLDER_ID`).
 *
 * - Does NOT recurse into sub-folders.
 * - Excludes trashed files.
 * - Orders by last-modified descending (newest first).
 * - Supports optional Drive name-contains search via `options.q`.
 * - Supports pagination via `options.pageToken` / `options.pageSize`.
 *
 * Returns safe file metadata only — no binary content, no credentials.
 */
export async function listCanonicalDriveFolderFiles(options?: {
  /** Drive name-contains search term.  Embedded safely into the query. */
  q?: string;
  /** Maximum files per page.  Clamped to [1, 1000].  Defaults to 100. */
  pageSize?: number;
  /** Opaque page token from a previous result's `nextPageToken`. */
  pageToken?: string;
}): Promise<ListCanonicalDriveFolderFilesResult> {
  // 1. Read the folder ID from config (validates env vars)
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

  // 3. Build Drive query
  let driveQuery = `'${folderId}' in parents and trashed = false`;
  if (options?.q?.trim()) {
    driveQuery += ` and name contains '${escapeDriveQuery(options.q.trim())}'`;
  }

  // 4. Clamp pageSize
  const rawPageSize = options?.pageSize ?? 100;
  const pageSize = Math.min(Math.max(1, rawPageSize), 1000);

  // 5. Call Drive API — extract .data inside try so TypeScript infers the
  //    promise-returning overload (not the void callback overload).
  let listData: drive_v3.Schema$FileList;
  try {
    const res = await drive.files.list({
      q: driveQuery,
      fields: `nextPageToken,files(${FILE_FIELDS})`,
      orderBy: "modifiedTime desc",
      pageSize,
      ...(options?.pageToken ? { pageToken: options.pageToken } : {}),
    });
    listData = res.data;
  } catch (err: unknown) {
    return {
      ok: false,
      error: "google_drive_list_failed",
      status: extractStatus(err),
    };
  }

  // 6. Map to safe type — drop files with missing essential fields
  const rawFiles: drive_v3.Schema$File[] = Array.isArray(listData.files)
    ? listData.files
    : [];

  const files: DriveFolderFile[] = [];
  for (const raw of rawFiles) {
    const mapped = mapDriveFile(raw);
    if (mapped) files.push(mapped);
  }

  const nextPageToken =
    typeof listData.nextPageToken === "string"
      ? listData.nextPageToken
      : undefined;

  return { ok: true, files, nextPageToken };
}

// ---------------------------------------------------------------------------
// Stat helper
// ---------------------------------------------------------------------------

/**
 * Fetches metadata for a single Drive file by its file ID.
 *
 * - Validates the file ID using `parseDriveFileId`.
 * - Returns safe metadata only — no binary content, no credentials.
 * - Read-only: no upload, no delete, no permission changes.
 */
export async function getDriveFileMetadata(
  fileId: string,
): Promise<GetDriveFileMetadataResult> {
  // 1. Validate the file ID
  const parsedId = parseDriveFileId(fileId);
  if (!parsedId) {
    return { ok: false, error: "google_drive_invalid_file_id" };
  }

  // 2. Build Drive client
  const clientResult = await createGoogleDriveClient();
  if (!clientResult.ok) {
    return {
      ok: false,
      error: clientResult.error,
      missing: clientResult.missing,
    };
  }
  const { drive } = clientResult;

  // 3. Fetch file metadata
  let fileData: drive_v3.Schema$File;
  try {
    const res = await drive.files.get({
      fileId: parsedId,
      fields: FILE_FIELDS,
    });
    fileData = res.data;
  } catch (err: unknown) {
    return {
      ok: false,
      error: "google_drive_list_failed",
      status: extractStatus(err),
    };
  }

  // 4. Map to safe type
  const mapped = mapDriveFile(fileData);
  if (!mapped) {
    return { ok: false, error: "google_drive_invalid_response" };
  }

  return { ok: true, file: mapped };
}
