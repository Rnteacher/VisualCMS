/**
 * media-assets.ts — server-only CRUD helpers for Drive-backed media assets.
 *
 * Import boundary:  this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 * The `import "server-only"` guard enforces this at build time.
 *
 * All DB access goes through the service-role Supabase client from
 * src/lib/supabase/server.ts.  The service role key bypasses RLS, so
 * no per-user auth check is performed here — callers are responsible
 * for ensuring the user is an authenticated admin before invoking these
 * helpers from route handlers or Server Actions.
 */

import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { getCurrentUser } from "@/lib/cms/ownership";
import { isOwnedBy } from "@/lib/cms/ownership-rules";
import {
  type MediaAsset,
  type MediaAssetKind,
  buildDefaultDriveThumbnailUrl,
  deriveMediaAssetKind,
  normalizeMediaAssetDriveFileId,
  normalizeMediaAssetMimeType,
  normalizeMediaAssetName,
} from "@/lib/media/media-assets";

/**
 * Owner-gating (M7): true when the current user owns the asset's site (legacy
 * unowned sites stay accessible). Used by id-keyed routes (delete, thumbnail)
 * which otherwise have no site scope — preventing cross-tenant access.
 */
export async function currentUserOwnsMediaAsset(assetId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = createServerClient();
  const { data: asset } = await supabase
    .from("media_assets")
    .select("site_id")
    .eq("id", assetId)
    .maybeSingle();
  if (!asset) return false;
  const { data: site } = await supabase
    .from("sites")
    .select("owner_id")
    .eq("id", asset.site_id as string)
    .maybeSingle();
  return isOwnedBy((site?.owner_id as string | null) ?? null, user.id);
}

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

/** Input for registering a new Drive file as a media asset. */
export type CreateMediaAssetInput = {
  /** Slug of the site that owns this asset. */
  siteSlug: string;
  /**
   * Raw Drive reference — either a bare file ID or any recognised Drive URL
   * shape (share URL, open?id=, uc?id=, thumbnail?id=, /file/d/<id>/ path).
   * Normalised internally by parseDriveFileId.
   */
  driveFileId: string;
  /** Display name shown in the media picker.  Must be 1–255 characters. */
  name: string;
  /**
   * IANA media type of the Drive file (e.g. "image/jpeg", "video/mp4").
   * Used to derive `kind` and, when `thumbnailUrl` is omitted, the
   * default Drive thumbnail URL.
   */
  mimeType: string;
  /**
   * Explicit thumbnail URL.  When omitted, a Drive thumbnail URL is derived
   * automatically for `image` and `video` kinds.  Pass `null` to suppress
   * the automatic derivation.
   */
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
  embedUrl?: string | null;
  downloadUrl?: string | null;
  width?: number | null;
  height?: number | null;
  durationSeconds?: number | null;
};

/** Filters for listing media assets. */
export type ListMediaAssetsOptions = {
  /** Restrict to a single kind. */
  kind?: MediaAssetKind;
  /**
   * Maximum number of rows to return.
   * Defaults to 50; cap at 200 to avoid large unintended fetches.
   */
  limit?: number;
  /** Case-insensitive substring match against the asset name. */
  search?: string;
};

export type CreateMediaAssetResult =
  | { ok: true; asset: MediaAsset }
  | { ok: false; error: string };

export type ListMediaAssetsResult =
  | { ok: true; assets: MediaAsset[] }
  | { ok: false; error: string };

export type GetMediaAssetResult =
  | { ok: true; asset: MediaAsset }
  | { ok: false; error: string };

export type DeleteMediaAssetResult =
  | { ok: true }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Error codes (stable strings for callers and tests)
// ---------------------------------------------------------------------------

// "site_not_found"       — siteSlug did not resolve to an active site
// "invalid_drive_file_id" — driveFileId could not be parsed
// "invalid_name"         — name was empty or > 255 chars
// "invalid_mime_type"    — mimeType was empty after normalisation
// "not_found"            — requested asset id does not exist
// "database_error"       — unexpected Supabase / Postgres error

// ---------------------------------------------------------------------------
// createMediaAsset
// ---------------------------------------------------------------------------

/**
 * Registers a Drive file as a media asset for the given site.
 *
 * Upserts on `(site_id, drive_file_id)` so calling this twice with the
 * same Drive file updates the metadata rather than creating a duplicate.
 *
 * The Drive file is **not** uploaded or modified.  This helper only writes
 * to the local `media_assets` table.
 */
export async function createMediaAsset(
  input: CreateMediaAssetInput,
): Promise<CreateMediaAssetResult> {
  // 1. Resolve site.
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  // 2. Validate & normalise Drive file ID.
  const driveFileId = normalizeMediaAssetDriveFileId(input.driveFileId);
  if (!driveFileId) return { ok: false, error: "invalid_drive_file_id" };

  // 3. Validate & normalise name.
  const name = normalizeMediaAssetName(input.name);
  if (!name) return { ok: false, error: "invalid_name" };

  // 4. Validate & normalise MIME type.
  const mimeType = normalizeMediaAssetMimeType(input.mimeType);
  if (!mimeType) return { ok: false, error: "invalid_mime_type" };

  // 5. Derive kind.
  const kind = deriveMediaAssetKind(mimeType);

  // 6. Resolve thumbnail URL.
  //    - If the caller passes an explicit value (including null), honour it.
  //    - If the caller omits the field (undefined), derive automatically.
  const thumbnailUrl =
    input.thumbnailUrl !== undefined
      ? (input.thumbnailUrl ?? null)
      : buildDefaultDriveThumbnailUrl(driveFileId, kind);

  // 7. Upsert the row.
  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("media_assets")
    .upsert(
      {
        site_id: site.id,
        drive_file_id: driveFileId,
        name,
        mime_type: mimeType,
        kind,
        thumbnail_url: thumbnailUrl,
        preview_url: input.previewUrl ?? null,
        embed_url: input.embedUrl ?? null,
        download_url: input.downloadUrl ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        duration_seconds: input.durationSeconds ?? null,
      },
      { onConflict: "site_id,drive_file_id", ignoreDuplicates: false },
    )
    .select()
    .single();

  if (error) {
    console.error("[createMediaAsset]", error.message);
    return { ok: false, error: "database_error" };
  }

  return { ok: true, asset: data as MediaAsset };
}

// ---------------------------------------------------------------------------
// listMediaAssets
// ---------------------------------------------------------------------------

/**
 * Lists media assets for the given site, newest first.
 * Results are always site-scoped.
 */
export async function listMediaAssets(
  siteSlug: string,
  options: ListMediaAssetsOptions = {},
): Promise<ListMediaAssetsResult> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const limit = Math.min(options.limit ?? 50, 200);

  // Use `any` for the query builder to avoid complex Supabase generic
  // type chain incompatibilities when conditionally chaining filter methods
  // on an untyped (no Database generic) client.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = (supabaseClient())
    .from("media_assets")
    .select("*")
    .eq("site_id", site.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (options.kind) {
    q = q.eq("kind", options.kind);
  }

  if (options.search) {
    q = q.ilike("name", `%${options.search}%`);
  }

  const { data, error } = await q;

  if (error) {
    console.error("[listMediaAssets]", error.message);
    return { ok: false, error: "database_error" };
  }

  return { ok: true, assets: (data ?? []) as MediaAsset[] };
}

// ---------------------------------------------------------------------------
// getMediaAssetById
// ---------------------------------------------------------------------------

/**
 * Fetches a single media asset by its primary key.
 * Returns `{ ok: false, error: "not_found" }` when the row does not exist.
 */
export async function getMediaAssetById(
  assetId: string,
): Promise<GetMediaAssetResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabaseClient() as any)
    .from("media_assets")
    .select("*")
    .eq("id", assetId)
    .maybeSingle();

  if (error) {
    console.error("[getMediaAssetById]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "not_found" };

  return { ok: true, asset: data as MediaAsset };
}

// ---------------------------------------------------------------------------
// deleteMediaAsset
// ---------------------------------------------------------------------------

/**
 * Deletes the metadata row for a media asset.
 *
 * IMPORTANT: this does NOT delete the file from Google Drive.
 * The Drive file remains under the school's account.  The CMS simply
 * forgets the registration.
 */
export async function deleteMediaAsset(
  assetId: string,
): Promise<DeleteMediaAssetResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabaseClient() as any)
    .from("media_assets")
    .delete()
    .eq("id", assetId);

  if (error) {
    console.error("[deleteMediaAsset]", error.message);
    return { ok: false, error: "database_error" };
  }

  return { ok: true };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Returns a fresh server-side Supabase client. */
function supabaseClient() {
  return createServerClient();
}
