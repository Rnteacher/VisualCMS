/**
 * src/lib/drive/client.ts
 *
 * Server-only factory that builds an authenticated Google Drive v3 client
 * using the school-owned shared Google account + server-side OAuth
 * refresh-token model (Option 1 from docs/drive-auth-model.md).
 *
 * The `googleapis` OAuth2Client is configured with the refresh token so
 * it manages access-token renewal automatically — no manual token exchange
 * is needed when making Drive API calls.
 *
 * Security:
 *   - `import "server-only"` prevents this from leaking into the browser
 *     bundle.
 *   - Credentials (clientId, clientSecret, refreshToken) are read from
 *     env vars only — never logged, never returned to callers.
 *   - The `drive` handle returned to callers is an API stub; it does not
 *     expose credentials directly.
 *
 * Usage:
 *   const result = await createGoogleDriveClient();
 *   if (!result.ok) { ... handle config error ... }
 *   const { drive } = result;
 *   const files = await drive.files.list({ ... });
 */

import "server-only";
import { google } from "googleapis";
import type { drive_v3 } from "googleapis";
import { getGoogleDriveConfig } from "./config";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CreateGoogleDriveClientResult =
  | {
      ok: true;
      /** Authenticated Drive v3 API handle. Server-only — never pass to client. */
      drive: drive_v3.Drive;
    }
  | {
      ok: false;
      error: "missing_google_drive_env" | "google_drive_client_failed";
      missing?: string[];
    };

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Creates and returns an authenticated Google Drive v3 client.
 *
 * - Reads config from `getGoogleDriveConfig()`.
 * - Builds a `google.auth.OAuth2` instance and sets the refresh token as
 *   credentials so googleapis handles token refresh automatically.
 * - Returns `{ ok: false }` if env vars are missing or client construction
 *   fails; never throws.
 */
export async function createGoogleDriveClient(): Promise<CreateGoogleDriveClientResult> {
  // 1. Load and validate config
  const configResult = getGoogleDriveConfig();
  if (!configResult.ok) {
    return {
      ok: false,
      error: "missing_google_drive_env",
      missing: configResult.missing,
    };
  }

  const { clientId, clientSecret, refreshToken } = configResult.config;

  try {
    // 2. Build OAuth2 client and inject the refresh token
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    // 3. Build Drive v3 API handle
    const drive = google.drive({ version: "v3", auth: oauth2Client });

    return { ok: true, drive };
  } catch {
    return { ok: false, error: "google_drive_client_failed" };
  }
}
