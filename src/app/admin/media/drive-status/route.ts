/**
 * GET /admin/media/drive-status
 *
 * Protected smoke-test route that verifies the Google Drive configuration and
 * tests the OAuth refresh-token exchange without making any Drive API calls.
 *
 * This route is under /admin/* and is protected by the middleware proxy — no
 * unauthenticated access.
 *
 * Security:
 *   - NEVER returns: access_token, refresh_token, client_secret, folder_id,
 *     client_id, or any other credential.
 *   - Returns only: success/failure flags, error codes, and token metadata
 *     (expires_in, token_type, scope) that contain no secrets.
 *
 * Possible responses:
 *
 *   Drive env vars not set:
 *     { ok: false, configured: false, error: "missing_google_drive_env",
 *       missing: ["GOOGLE_DRIVE_CLIENT_ID", ...] }
 *
 *   Env vars present but token exchange failed:
 *     { ok: false, configured: true, tokenExchange: "failed",
 *       error: "google_oauth_request_failed", status?: number }
 *
 *   Env vars present and token exchange succeeded:
 *     { ok: true, configured: true, tokenExchange: "ok",
 *       expiresIn?: number, tokenType?: string, scope?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getGoogleDriveConfig } from "@/lib/drive/config";
import { exchangeGoogleDriveRefreshToken } from "@/lib/drive/oauth";

export async function GET(_request: NextRequest) {
  // 1. Check whether env vars are present
  const configResult = getGoogleDriveConfig();

  if (!configResult.ok) {
    return NextResponse.json({
      ok: false,
      configured: false,
      error: configResult.error,
      missing: configResult.missing,
    });
  }

  // 2. Attempt refresh-token exchange
  const tokenResult = await exchangeGoogleDriveRefreshToken();

  if (!tokenResult.ok) {
    return NextResponse.json({
      ok: false,
      configured: true,
      tokenExchange: "failed",
      error: tokenResult.error,
      // Include HTTP status from Google's endpoint when available
      ...(tokenResult.status !== undefined
        ? { httpStatus: tokenResult.status }
        : {}),
    });
  }

  // 3. Success — return only non-secret metadata
  return NextResponse.json({
    ok: true,
    configured: true,
    tokenExchange: "ok",
    // Safe to return: expiry metadata and scope, not the token itself
    expiresIn: tokenResult.expiresIn,
    tokenType: tokenResult.tokenType,
    scope: tokenResult.scope,
  });
}
