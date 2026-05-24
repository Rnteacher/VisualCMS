const DRIVE_FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,}$/;

const DRIVE_HOSTS = new Set(["drive.google.com", "www.drive.google.com"]);
const DRIVE_PATH_PREFIXES = new Set(["file"]);
const DOCS_HOSTS = new Set(["docs.google.com", "www.docs.google.com"]);
const DOCS_PATH_PREFIXES = new Set([
  "document",
  "presentation",
  "spreadsheets",
]);
const DRIVE_QUERY_PATHS = new Set(["/open", "/uc", "/thumbnail"]);

function isValidDriveFileId(value: string): boolean {
  return DRIVE_FILE_ID_PATTERN.test(value);
}

function getPathId(pathname: string, allowedPrefixes: Set<string>): string | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 3) return null;
  if (!allowedPrefixes.has(segments[0] ?? "")) return null;
  if (segments[1] !== "d") return null;

  const id = segments[2] ?? "";
  return isValidDriveFileId(id) ? id : null;
}

function getQueryId(url: URL): string | null {
  const id = url.searchParams.get("id")?.trim() ?? "";
  return isValidDriveFileId(id) ? id : null;
}

export function parseDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const hostname = url.hostname.toLowerCase();

    if (DRIVE_HOSTS.has(hostname)) {
      return (
        getPathId(url.pathname, DRIVE_PATH_PREFIXES) ??
        (DRIVE_QUERY_PATHS.has(url.pathname) ? getQueryId(url) : null)
      );
    }

    if (DOCS_HOSTS.has(hostname)) {
      return getPathId(url.pathname, DOCS_PATH_PREFIXES);
    }

    return null;
  } catch {
    return isValidDriveFileId(trimmed) ? trimmed : null;
  }
}

export function buildDriveThumbnailUrl(fileId: string, size = 800): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(
    fileId,
  )}&sz=w${size}`;
}
