/**
 * src/lib/drive/config.ts
 *
 * Server-only helper that reads and validates the four Google Drive environment
 * variables required for the school-owned shared Google account + server-side
 * OAuth refresh-token auth model (Option 1 in docs/drive-auth-model.md).
 *
 * Required env vars (never NEXT_PUBLIC_*):
 *   GOOGLE_DRIVE_CLIENT_ID
 *   GOOGLE_DRIVE_CLIENT_SECRET
 *   GOOGLE_DRIVE_REFRESH_TOKEN
 *   GOOGLE_DRIVE_FOLDER_ID
 *
 * Usage:
 *   const result = getGoogleDriveConfig();
 *   if (!result.ok) { ... handle missing env vars ... }
 *   const { clientId, folderId } = result.config;
 */

import "server-only";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type GoogleDriveConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  folderId: string;
};

export type GoogleDriveConfigResult =
  | { ok: true; config: GoogleDriveConfig }
  | {
      ok: false;
      error: "missing_google_drive_env";
      /** Names of the env vars that are absent or blank. */
      missing: string[];
    };

// ---------------------------------------------------------------------------
// Config loader
// ---------------------------------------------------------------------------

/**
 * Reads the four required Drive env vars and returns a typed result.
 *
 * Returns `{ ok: false }` if any variable is absent or blank so callers can
 * surface a clear error rather than passing `undefined` into OAuth requests.
 *
 * Never throws — always returns a result.
 */
export function getGoogleDriveConfig(): GoogleDriveConfigResult {
  const entries = {
    clientId: process.env.GOOGLE_DRIVE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET,
    refreshToken: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
    folderId: process.env.GOOGLE_DRIVE_FOLDER_ID,
  };

  const missing: string[] = [];
  if (!entries.clientId?.trim()) missing.push("GOOGLE_DRIVE_CLIENT_ID");
  if (!entries.clientSecret?.trim()) missing.push("GOOGLE_DRIVE_CLIENT_SECRET");
  if (!entries.refreshToken?.trim()) missing.push("GOOGLE_DRIVE_REFRESH_TOKEN");
  if (!entries.folderId?.trim()) missing.push("GOOGLE_DRIVE_FOLDER_ID");

  if (missing.length > 0) {
    return { ok: false, error: "missing_google_drive_env", missing };
  }

  return {
    ok: true,
    config: {
      clientId: entries.clientId!.trim(),
      clientSecret: entries.clientSecret!.trim(),
      refreshToken: entries.refreshToken!.trim(),
      folderId: entries.folderId!.trim(),
    },
  };
}
