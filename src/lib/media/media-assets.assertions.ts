/**
 * media-assets.assertions.ts
 *
 * Regression guard for the pure helpers in media-assets.ts.
 *
 * This file is NOT imported by any runtime code.  It exists solely to:
 *   - verify that the functions compile correctly (tsc)
 *   - provide runnable assertions that can be executed with a TS runner
 *     (`npx tsx src/lib/media/media-assets.assertions.ts`)
 *
 * Convention mirrors src/lib/grid-cms/editor-utils.assertions.ts and
 * src/lib/media/drive-url.assertions.ts.
 *
 * No packages, no React, no Supabase, no Drive API.
 */

import {
  buildDefaultDriveThumbnailUrl,
  deriveMediaAssetKind,
  normalizeMediaAssetDriveFileId,
  normalizeMediaAssetMimeType,
  normalizeMediaAssetName,
} from "./media-assets";

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------

function assertEqual<T>(label: string, actual: T, expected: T): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(
      `FAIL [${label}]: expected ${expectedJson}, got ${actualJson}`,
    );
  }
}

function assertNull(label: string, actual: unknown): void {
  if (actual !== null) {
    throw new Error(`FAIL [${label}]: expected null, got ${JSON.stringify(actual)}`);
  }
}

function assertNotNull(label: string, actual: unknown): void {
  if (actual === null || actual === undefined) {
    throw new Error(`FAIL [${label}]: expected non-null value, got ${actual}`);
  }
}

function assertTrue(label: string, condition: boolean): void {
  if (!condition) {
    throw new Error(`FAIL [${label}]: condition was false`);
  }
}

// ---------------------------------------------------------------------------
// 1. deriveMediaAssetKind — image variants
// ---------------------------------------------------------------------------

{
  assertEqual("image/jpeg → image", deriveMediaAssetKind("image/jpeg"), "image");
  assertEqual("image/png → image",  deriveMediaAssetKind("image/png"),  "image");
  assertEqual("image/gif → image",  deriveMediaAssetKind("image/gif"),  "image");
  assertEqual("image/webp → image", deriveMediaAssetKind("image/webp"), "image");
  assertEqual("image/svg+xml → image", deriveMediaAssetKind("image/svg+xml"), "image");
}

// ---------------------------------------------------------------------------
// 2. deriveMediaAssetKind — video variants
// ---------------------------------------------------------------------------

{
  assertEqual("video/mp4 → video",  deriveMediaAssetKind("video/mp4"),  "video");
  assertEqual("video/webm → video", deriveMediaAssetKind("video/webm"), "video");
  assertEqual("video/ogg → video",  deriveMediaAssetKind("video/ogg"),  "video");
}

// ---------------------------------------------------------------------------
// 3. deriveMediaAssetKind — audio variants
// ---------------------------------------------------------------------------

{
  assertEqual("audio/mpeg → audio", deriveMediaAssetKind("audio/mpeg"), "audio");
  assertEqual("audio/ogg → audio",  deriveMediaAssetKind("audio/ogg"),  "audio");
  assertEqual("audio/wav → audio",  deriveMediaAssetKind("audio/wav"),  "audio");
}

// ---------------------------------------------------------------------------
// 4. deriveMediaAssetKind — document variants
// ---------------------------------------------------------------------------

{
  assertEqual("application/pdf → document",
    deriveMediaAssetKind("application/pdf"), "document");
  assertEqual("application/msword → document",
    deriveMediaAssetKind("application/msword"), "document");
  assertEqual("application/vnd.openxmlformats-officedocument.wordprocessingml.document → document",
    deriveMediaAssetKind(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    "document",
  );
  assertEqual("application/vnd.google-apps.document → document",
    deriveMediaAssetKind("application/vnd.google-apps.document"), "document");
  assertEqual("application/vnd.google-apps.spreadsheet → document",
    deriveMediaAssetKind("application/vnd.google-apps.spreadsheet"), "document");
  assertEqual("application/vnd.google-apps.presentation → document",
    deriveMediaAssetKind("application/vnd.google-apps.presentation"), "document");
}

// ---------------------------------------------------------------------------
// 5. deriveMediaAssetKind — fallback to other
// ---------------------------------------------------------------------------

{
  assertEqual("application/zip → other",
    deriveMediaAssetKind("application/zip"), "other");
  assertEqual("text/plain → other",
    deriveMediaAssetKind("text/plain"), "other");
  assertEqual("application/octet-stream → other",
    deriveMediaAssetKind("application/octet-stream"), "other");
  assertEqual("empty string → other",
    deriveMediaAssetKind(""), "other");
}

// ---------------------------------------------------------------------------
// 6. deriveMediaAssetKind — case and whitespace insensitivity
// ---------------------------------------------------------------------------

{
  assertEqual("IMAGE/JPEG (uppercase) → image",
    deriveMediaAssetKind("IMAGE/JPEG"), "image");
  assertEqual("  video/mp4  (padded) → video",
    deriveMediaAssetKind("  video/mp4  "), "video");
}

// ---------------------------------------------------------------------------
// 7. buildDefaultDriveThumbnailUrl — images and videos get a URL
// ---------------------------------------------------------------------------

{
  const imageUrl = buildDefaultDriveThumbnailUrl("abc123def456", "image");
  assertNotNull("image thumbnail not null", imageUrl);
  assertTrue("image thumbnail contains file id",
    (imageUrl ?? "").includes("abc123def456"));
  assertTrue("image thumbnail is drive thumbnail URL",
    (imageUrl ?? "").startsWith("https://drive.google.com/thumbnail"));
}

{
  const videoUrl = buildDefaultDriveThumbnailUrl("xyz789ghi012", "video", 400);
  assertNotNull("video thumbnail not null", videoUrl);
  assertTrue("video thumbnail contains file id",
    (videoUrl ?? "").includes("xyz789ghi012"));
  assertTrue("video thumbnail contains size hint",
    (videoUrl ?? "").includes("w400"));
}

// ---------------------------------------------------------------------------
// 8. buildDefaultDriveThumbnailUrl — non-image/video kinds return null
// ---------------------------------------------------------------------------

{
  assertNull("audio thumbnail → null",    buildDefaultDriveThumbnailUrl("abc", "audio"));
  assertNull("document thumbnail → null", buildDefaultDriveThumbnailUrl("abc", "document"));
  assertNull("other thumbnail → null",    buildDefaultDriveThumbnailUrl("abc", "other"));
}

// ---------------------------------------------------------------------------
// 9. buildDefaultDriveThumbnailUrl — default size is 800
// ---------------------------------------------------------------------------

{
  const url = buildDefaultDriveThumbnailUrl("myfileid", "image");
  assertTrue("default size is w800", (url ?? "").includes("w800"));
}

// ---------------------------------------------------------------------------
// 10. normalizeMediaAssetName
// ---------------------------------------------------------------------------

{
  assertEqual("trims whitespace",
    normalizeMediaAssetName("  Hero image  "), "Hero image");
  assertEqual("accepts normal name",
    normalizeMediaAssetName("School banner"), "School banner");
  assertNull("empty string → null", normalizeMediaAssetName(""));
  assertNull("whitespace only → null", normalizeMediaAssetName("   "));

  // 256-character name → null (exceeds 255 limit)
  const long = "a".repeat(256);
  assertNull("256-char name → null", normalizeMediaAssetName(long));

  // 255-character name → accepted
  const exact = "a".repeat(255);
  assertEqual("255-char name accepted",
    normalizeMediaAssetName(exact), exact);
}

// ---------------------------------------------------------------------------
// 11. normalizeMediaAssetMimeType
// ---------------------------------------------------------------------------

{
  assertEqual("trims and lowercases",
    normalizeMediaAssetMimeType("  Image/JPEG  "), "image/jpeg");
  assertEqual("already normalized passthrough",
    normalizeMediaAssetMimeType("image/png"), "image/png");
  assertNull("empty string → null", normalizeMediaAssetMimeType(""));
  assertNull("whitespace only → null", normalizeMediaAssetMimeType("   "));
}

// ---------------------------------------------------------------------------
// 12. normalizeMediaAssetDriveFileId — delegates to parseDriveFileId
// ---------------------------------------------------------------------------

{
  // Bare file ID
  const bareId = "1AbCDefGHIjkLmnoPQRstuVWxyz";
  assertEqual("bare ID passthrough",
    normalizeMediaAssetDriveFileId(bareId), bareId);

  // Drive share URL
  const shareUrl = `https://drive.google.com/file/d/${bareId}/view?usp=sharing`;
  assertEqual("share URL → file ID",
    normalizeMediaAssetDriveFileId(shareUrl), bareId);

  // Invalid input
  assertNull("plain text → null",
    normalizeMediaAssetDriveFileId("not a drive url"));
  assertNull("empty → null",
    normalizeMediaAssetDriveFileId(""));
}

// ---------------------------------------------------------------------------
// All assertions passed
// ---------------------------------------------------------------------------

console.log("media-assets.assertions: all assertions passed");
