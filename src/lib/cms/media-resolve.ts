/**
 * media-resolve.ts — server-only helpers for resolving media asset references
 * embedded in a GridPageLayout.
 *
 * Usage pattern:
 *   1. Call `resolveMediaAssets(layout)` in an async Server Component or
 *      route handler.
 *   2. Pass the returned `MediaAssetMap` to `GridPageRenderer` as the
 *      `mediaAssets` prop.
 *   3. The renderer uses the map to prefer asset URLs over raw URL fields.
 *
 * Import boundary:
 *   - This file MUST NOT be imported by client components, public renderer
 *     widgets, or anything reachable from the browser bundle.
 *   - The `import "server-only"` guard enforces this at build time.
 *   - `collectMediaAssetIds` is a pure function but lives here because it
 *     has no useful client-side caller; assertions run under `npx tsx` which
 *     is a Node.js context and satisfies the server-only constraint.
 */

import "server-only";

import { createServerClient } from "@/lib/supabase/server";
import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";
import { collectMediaAssetIds } from "@/lib/grid-cms/media-asset-ids";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";

// Re-export so callers can import both from one place if needed.
export {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
} from "@/lib/grid-cms/media-asset-ids";

// ---------------------------------------------------------------------------
// resolveMediaAssets
// ---------------------------------------------------------------------------

/**
 * Given a raw page layout value (as stored in `pages.layout`), normalises it,
 * collects all referenced media asset IDs, fetches those rows from the
 * database in a single query, and returns a map keyed by asset ID.
 *
 * Returns an empty map when:
 *   - The layout has no media asset references.
 *   - The database query fails (logged, not thrown — renderer falls back).
 *   - A referenced asset no longer exists (omitted from the map silently).
 *
 * IMPORTANT: this does NOT call the Google Drive API.  It only reads from the
 * local `media_assets` metadata table.
 */
export async function resolveMediaAssets(
  layoutRaw: unknown,
): Promise<MediaAssetMap> {
  const layout = normalizeGridPageLayout(layoutRaw);
  const ids = collectMediaAssetIds(layout);

  return resolveMediaAssetsByIds(ids);
}

/**
 * Resolves an explicit list of media asset IDs into a map keyed by asset ID.
 *
 * Use this when IDs are collected from more than one layout source, e.g. a
 * host page layout plus resolved reusable component layouts.
 */
export async function resolveMediaAssetsByIds(
  mediaAssetIds: string[],
): Promise<MediaAssetMap> {
  const ids = Array.from(
    new Set(mediaAssetIds.map((id) => id.trim()).filter(Boolean)),
  );

  if (ids.length === 0) return {};

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("media_assets")
    .select("*")
    .in("id", ids);

  if (error) {
    console.error("[resolveMediaAssets]", error.message);
    return {};
  }

  const map: MediaAssetMap = {};
  for (const asset of (data ?? []) as MediaAsset[]) {
    map[asset.id] = asset;
  }
  return map;
}
