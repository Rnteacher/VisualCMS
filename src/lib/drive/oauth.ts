/**
 * src/lib/drive/oauth.ts
 *
 * Server-only helper that exchanges the stored Google OAuth refresh token for
 * a short-lived access token using a plain `fetch` POST — no `googleapis`
 * package required.
 *
 * This implements the server-side refresh-token flow described in
 * docs/drive-auth-model.md (Option 1: school-owned shared Google account).
 *
 * Security:
 *   - The access token is returned to the *calling server-side code only*.
 *   - It must NEVER be forwarded to client components or route responses.
 *   - The client_secret and refresh_token are read from env vars; they never
 *     appear in logs or error messages (only error codes are surfaced).
 *
 * Usage:
 *   const result = await exchangeGoogleDriveRefreshToken();
 *   if (!result.ok) { ... handle error ... }
 *   const { accessToken } = result;   // use server-side only
 */

import "server-only";
import { getGoogleDriveConfig } from "./config";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type GoogleDriveTokenResult =
  | {
      ok: true;
      /** Short-lived access token. Use server-side only — never return to client. */
      accessToken: string;
      /** Seconds until the access token expires (typically 3600). */
      expiresIn?: number;
      /** Token type, typically "Bearer". */
      tokenType?: string;
      /** Space-separated list of OAuth scopes granted. */
      scope?: string;
    }
  | {
      ok: false;
      error:
        | "missing_google_drive_env"
        | "google_oauth_request_failed"
        | "google_oauth_invalid_response";
      /** HTTP status from Google's token endpoint, if available. */
      status?: number;
      /** Which env vars are missing (only when error = "missing_google_drive_env"). */
      missing?: string[];
    };

// ---------------------------------------------------------------------------
// Token exchange
// ---------------------------------------------------------------------------

/**
 * Exchanges the stored refresh token for a fresh access token.
 *
 * Returns `{ ok: false }` on any failure — missing env vars, network error,
 * non-2xx response from Google, or unexpected response shape.
 *
 * Never throws — always returns a result.
 */
export async function exchangeGoogleDriveRefreshToken(): Promise<GoogleDriveTokenResult> {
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

  // 2. POST to Google's token endpoint
  let response: Response;
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
  } catch {
    // Network-level failure (DNS, timeout, etc.)
    return { ok: false, error: "google_oauth_request_failed" };
  }

  // 3. Check HTTP status
  if (!response.ok) {
    return {
      ok: false,
      error: "google_oauth_request_failed",
      status: response.status,
    };
  }

  // 4. Parse JSON body
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { ok: false, error: "google_oauth_invalid_response" };
  }

  // 5. Validate shape — access_token is the only required field
  if (
    typeof data !== "object" ||
    data === null ||
    typeof (data as Record<string, unknown>).access_token !== "string"
  ) {
    return { ok: false, error: "google_oauth_invalid_response" };
  }

  const d = data as Record<string, unknown>;

  return {
    ok: true,
    accessToken: d.access_token as string,
    expiresIn: typeof d.expires_in === "number" ? d.expires_in : undefined,
    tokenType: typeof d.token_type === "string" ? d.token_type : undefined,
    scope: typeof d.scope === "string" ? d.scope : undefined,
  };
}
