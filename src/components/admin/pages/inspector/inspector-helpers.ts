import {
  buildDriveThumbnailUrl,
  parseDriveFileId,
} from "@/lib/media/drive-url";

const ALLOWED_HREF_PREFIXES = [
  "http://",
  "https://",
  "/",
  "#",
  "mailto:",
] as const;

export function buildAdminMediaThumbnailUrl(assetId: string) {
  return `/admin/media/${encodeURIComponent(assetId)}/thumbnail`;
}

export function getInspectorPreviewSrc(
  rawUrl: string,
  thumbnailSize: number,
  mediaAssetId?: string | null,
) {
  if (mediaAssetId) {
    return {
      driveFileId: null,
      previewSrc: buildAdminMediaThumbnailUrl(mediaAssetId),
    };
  }

  const driveFileId = parseDriveFileId(rawUrl);
  return {
    driveFileId,
    previewSrc: driveFileId
      ? buildDriveThumbnailUrl(driveFileId, thumbnailSize)
      : rawUrl,
  };
}

export function shouldShowHrefWarning(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !ALLOWED_HREF_PREFIXES.some((prefix) => trimmed.startsWith(prefix))
  );
}

function hasAllowedHrefPrefix(value: string): boolean {
  return ALLOWED_HREF_PREFIXES.some((prefix) => value.trim().startsWith(prefix));
}

export function applyHrefPrefix(value: string, prefix: string): string {
  const trimmed = value.trim();
  if (trimmed === "") return prefix;
  if (hasAllowedHrefPrefix(trimmed)) return trimmed;
  return prefix + trimmed;
}
