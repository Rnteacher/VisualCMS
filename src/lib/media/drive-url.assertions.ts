/**
 * drive-url.assertions.ts
 *
 * Package-free regression checks for Google Drive URL parsing.
 *
 * This file is NOT imported by runtime code. It exists to:
 *   - verify the helper compiles under `npx tsc --noEmit`
 *   - provide runnable assertions for manual checks
 *     (e.g. `npx tsx src/lib/media/drive-url.assertions.ts`)
 *
 * No packages, no React, no Google SDK, no fetch.
 */

import { buildDriveThumbnailUrl, parseDriveFileId } from "./drive-url";

function assertEqual<T>(label: string, actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(
      `FAIL [${label}]: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Thumbnail URL builder
// ---------------------------------------------------------------------------

{
  const id = "1AbCDefGHIjkLmnoPQR_stuVWxyz";

  assertEqual(
    "thumbnail builder default size",
    buildDriveThumbnailUrl(id),
    `https://drive.google.com/thumbnail?id=${id}&sz=w800`,
  );
  assertEqual(
    "thumbnail builder explicit size",
    buildDriveThumbnailUrl(id, 1200),
    `https://drive.google.com/thumbnail?id=${id}&sz=w1200`,
  );
  assertEqual(
    "thumbnail builder encodes file ID",
    buildDriveThumbnailUrl("id/with?reserved&chars", 400),
    "https://drive.google.com/thumbnail?id=id%2Fwith%3Freserved%26chars&sz=w400",
  );
}

// ---------------------------------------------------------------------------
// Valid inputs
// ---------------------------------------------------------------------------

{
  const id = "1AbCDefGHIjkLmnoPQR_stuVWxyz";

  assertEqual("bare ID", parseDriveFileId(id), id);
  assertEqual(
    "Drive /file/d view",
    parseDriveFileId(`https://drive.google.com/file/d/${id}/view?usp=sharing`),
    id,
  );
  assertEqual(
    "Drive /file/d preview",
    parseDriveFileId(`https://drive.google.com/file/d/${id}/preview`),
    id,
  );
  assertEqual(
    "Drive open id",
    parseDriveFileId(`https://drive.google.com/open?id=${id}`),
    id,
  );
  assertEqual(
    "Drive uc id",
    parseDriveFileId(`https://drive.google.com/uc?id=${id}&export=download`),
    id,
  );
  assertEqual(
    "Drive thumbnail id",
    parseDriveFileId(`https://drive.google.com/thumbnail?id=${id}&sz=w800`),
    id,
  );
  assertEqual(
    "Docs document URL",
    parseDriveFileId(`https://docs.google.com/document/d/${id}/edit`),
    id,
  );
  assertEqual(
    "Slides presentation URL",
    parseDriveFileId(`https://docs.google.com/presentation/d/${id}/edit`),
    id,
  );
  assertEqual(
    "Sheets spreadsheet URL",
    parseDriveFileId(`https://docs.google.com/spreadsheets/d/${id}/edit`),
    id,
  );
  assertEqual(
    "extra query params",
    parseDriveFileId(
      `https://drive.google.com/file/d/${id}/view?usp=sharing&resourcekey=abc`,
    ),
    id,
  );
  assertEqual(
    "trailing slash",
    parseDriveFileId(`https://drive.google.com/file/d/${id}/`),
    id,
  );
  assertEqual(
    "URL encoded query id",
    parseDriveFileId(
      `https://drive.google.com/open?id=${encodeURIComponent(id)}`,
    ),
    id,
  );
}

// ---------------------------------------------------------------------------
// Invalid inputs
// ---------------------------------------------------------------------------

{
  const id = "1AbCDefGHIjkLmnoPQR_stuVWxyz";

  assertEqual("empty string", parseDriveFileId(""), null);
  assertEqual("whitespace", parseDriveFileId("   "), null);
  assertEqual("random text with spaces", parseDriveFileId("not a drive id"), null);
  assertEqual(
    "non-Google URL",
    parseDriveFileId(`https://example.com/file/d/${id}/view`),
    null,
  );
  assertEqual(
    "Drive empty path ID",
    parseDriveFileId("https://drive.google.com/file/d//view"),
    null,
  );
  assertEqual(
    "Drive open without id",
    parseDriveFileId("https://drive.google.com/open"),
    null,
  );
  assertEqual(
    "Drive open empty id",
    parseDriveFileId("https://drive.google.com/open?id="),
    null,
  );
  assertEqual("too-short bare string", parseDriveFileId("abc123"), null);
  assertEqual(
    "malformed Google URL with no recognizable ID",
    parseDriveFileId("https://drive.google.com/file/not-d/view"),
    null,
  );
  assertEqual(
    "unsupported Drive query shape",
    parseDriveFileId(`https://drive.google.com/unsupported?id=${id}`),
    null,
  );
}
