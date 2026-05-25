/**
 * src/lib/drive/media-sync.assertions.ts
 *
 * Pure assertions for mapDriveFileToAssetInput.
 * No test framework — run directly with:
 *   npx tsx src/lib/drive/media-sync.assertions.ts
 */

import assert from "node:assert/strict";
import { mapDriveFileToAssetInput } from "./media-sync";
import type { DriveFolderFile } from "./types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const makeFile = (overrides: Partial<DriveFolderFile> = {}): DriveFolderFile => ({
  id: "abc123XYZ789",
  name: "sample.jpg",
  mimeType: "image/jpeg",
  kind: "image",
  thumbnailLink: "https://lh3.googleusercontent.com/fake-token",
  webViewLink: "https://drive.google.com/file/d/abc123XYZ789/view",
  webContentLink:
    "https://drive.google.com/uc?id=abc123XYZ789&export=download",
  iconLink: "https://drive-thirdparty.googleusercontent.com/icon.png",
  createdTime: "2024-01-01T10:00:00.000Z",
  modifiedTime: "2024-06-01T12:00:00.000Z",
  ...overrides,
});

// ---------------------------------------------------------------------------
// 1. Image file
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(makeFile());
  assert.ok(result !== null, "image: result should not be null");
  assert.equal(result.driveFileId, "abc123XYZ789", "image: driveFileId");
  assert.equal(result.name, "sample.jpg", "image: name");
  assert.equal(result.mimeType, "image/jpeg", "image: mimeType");
  assert.equal(
    result.previewUrl,
    "https://drive.google.com/file/d/abc123XYZ789/view",
    "image: previewUrl",
  );
  assert.equal(
    result.downloadUrl,
    "https://drive.google.com/uc?id=abc123XYZ789&export=download",
    "image: downloadUrl",
  );
  assert.equal(result.embedUrl, null, "image: embedUrl is null");
  // thumbnailUrl must NOT be present (auto-derived by createMediaAsset)
  assert.ok(
    !("thumbnailUrl" in result),
    "image: thumbnailUrl must be absent from mapped input",
  );
  console.log("✓ image file mapping");
}

// ---------------------------------------------------------------------------
// 2. Video file
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({
      id: "vid456DEF",
      name: "welcome.mp4",
      mimeType: "video/mp4",
      kind: "video",
      webContentLink: "https://drive.google.com/uc?id=vid456DEF&export=download",
    }),
  );
  assert.ok(result !== null, "video: result should not be null");
  assert.equal(result.mimeType, "video/mp4", "video: mimeType");
  assert.equal(result.downloadUrl, "https://drive.google.com/uc?id=vid456DEF&export=download", "video: downloadUrl");
  console.log("✓ video file mapping");
}

// ---------------------------------------------------------------------------
// 3. Audio file
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({
      id: "aud789GHI",
      name: "podcast.mp3",
      mimeType: "audio/mpeg",
      kind: "audio",
      webContentLink: null,
    }),
  );
  assert.ok(result !== null, "audio: result should not be null");
  assert.equal(result.mimeType, "audio/mpeg", "audio: mimeType");
  assert.equal(result.downloadUrl, null, "audio: downloadUrl null when webContentLink missing");
  console.log("✓ audio file mapping");
}

// ---------------------------------------------------------------------------
// 4. Document file (Google Docs — no webContentLink)
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({
      id: "doc321JKL",
      name: "curriculum.gdoc",
      mimeType: "application/vnd.google-apps.document",
      kind: "document",
      webContentLink: null,
    }),
  );
  assert.ok(result !== null, "document: result should not be null");
  assert.equal(result.mimeType, "application/vnd.google-apps.document", "document: mimeType");
  assert.equal(result.downloadUrl, null, "document: downloadUrl null for Google-native");
  console.log("✓ document file mapping");
}

// ---------------------------------------------------------------------------
// 5. Folder is skipped
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({
      id: "folderMNO",
      name: "Images",
      mimeType: "application/vnd.google-apps.folder",
      kind: "folder",
    }),
  );
  assert.equal(result, null, "folder: must return null (skip)");
  console.log("✓ folder is skipped");
}

// ---------------------------------------------------------------------------
// 6. File with null webViewLink (no previewUrl)
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({ webViewLink: null }),
  );
  assert.ok(result !== null, "null webViewLink: result should not be null");
  assert.equal(result.previewUrl, null, "null webViewLink: previewUrl is null");
  console.log("✓ null webViewLink → previewUrl null");
}

// ---------------------------------------------------------------------------
// 7. Other kind (e.g. zip file)
// ---------------------------------------------------------------------------

{
  const result = mapDriveFileToAssetInput(
    makeFile({
      id: "zipPQR",
      name: "archive.zip",
      mimeType: "application/zip",
      kind: "other",
      webContentLink: "https://drive.google.com/uc?id=zipPQR&export=download",
    }),
  );
  assert.ok(result !== null, "other: result should not be null");
  assert.equal(result.mimeType, "application/zip", "other: mimeType");
  console.log("✓ other kind mapping");
}

// ---------------------------------------------------------------------------
// 8. thumbnailLink is present on fixture but NOT in output (by design)
// ---------------------------------------------------------------------------

{
  const file = makeFile({ thumbnailLink: "https://lh3.googleusercontent.com/tokenized-link" });
  const result = mapDriveFileToAssetInput(file);
  assert.ok(result !== null, "thumbnail check: result not null");
  assert.ok(
    !("thumbnailUrl" in result),
    "thumbnail check: tokenized thumbnailLink must not appear in output",
  );
  console.log("✓ tokenized thumbnailLink is excluded from output");
}

console.log("\nAll media-sync assertions passed ✓");
