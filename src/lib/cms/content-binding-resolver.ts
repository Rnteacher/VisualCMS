/**
 * content-binding-resolver.ts — server-only runtime binding resolution.
 *
 * Phase 6F scope (intentionally narrow):
 *   - Only resolves `hero.heading` bindings (propPath === "heading").
 *   - Only supports `"literal"` fallback policy.
 *   - Only supports page-scoped bindings (not template-scoped).
 *   - Entry is identified by slug+typeKey or by UUID — caller's choice.
 *
 * Import boundary: this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 *
 * The pure layout-patching helper lives in content-binding-resolver-pure.ts
 * and is re-exported from here so callers only need one import.
 */

import "server-only";

import { listPageContentBindingsEnriched } from "@/lib/cms/content-bindings";
import {
  getContentEntryBySlug,
  getContentEntryById,
  listContentFieldValuesForEntry,
} from "@/lib/cms/content-entries";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { ContentFieldValueMap } from "@/lib/content-engine/types";


export {
  applyHeroHeadingBindingsToLayout,
  applyHeroSubheadingBindingsToLayout,
  applyHeroBindingsToLayout,
  applyDynamicFieldBindingsToLayout,
} from "./content-binding-resolver-pure";
import { applyHeroBindingsToLayout as _applyHeroBindings } from "./content-binding-resolver-pure";
import { applyDynamicFieldBindingsToLayout as _applyDynamicFieldBindings } from "./content-binding-resolver-pure";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ResolvePageBindingsInput =
  | {
      /** The page whose bindings to apply. */
      pageId: string;
      /** The layout to patch. */
      layout: GridPageLayout;
      /** Content type key for entry lookup by slug. */
      contentTypeKey: string;
      /** Slug for entry lookup. */
      entrySlug: string;
      entryId?: never;
    }
  | {
      pageId: string;
      layout: GridPageLayout;
      contentTypeKey?: never;
      entrySlug?: never;
      /** Lookup by UUID. */
      entryId: string;
    };

export type ResolvePageBindingsResult =
  | { ok: true; layout: GridPageLayout }
  | { ok: false; reason: string; layout: GridPageLayout };

// ---------------------------------------------------------------------------
// Server-side resolver
// ---------------------------------------------------------------------------

/**
 * Resolves page-scoped bindings for a content entry and returns a patched
 * copy of the layout with bound prop values applied.
 *
 * If the entry is not found, bindings are empty, or any fetch fails, the
 * original layout is returned unchanged (literal fallback at the page level).
 *
 * Safe to call unconditionally; errors degrade gracefully.
 */
export async function resolvePageBindingsForEntry(
  input: ResolvePageBindingsInput,
): Promise<ResolvePageBindingsResult> {
  const { pageId, layout } = input;

  // 1. Fetch bindings for the page (enriched so fieldKey is populated).
  //    Raw mapContentTemplateBindingRow does not include fieldKey because the
  //    DB table stores only field_id.  The enriched helper batch-fetches the
  //    key from content_fields so applyHeroHeadingBindingsToLayout can match
  //    field values by key.
  const bindingsResult = await listPageContentBindingsEnriched({
    siteSlug: getActiveProjectSlug(),
    pageId,
  });

  if (!bindingsResult.ok) {
    console.warn("[resolver] listPageContentBindingsEnriched failed:", bindingsResult.error);
    return { ok: false, reason: bindingsResult.error, layout };
  }

  const { bindings } = bindingsResult;
  if (bindings.length === 0) {
    return { ok: true, layout };
  }

  // 2. Fetch the content entry.
  const entryResult =
    "entryId" in input && input.entryId
      ? await getContentEntryById({ siteSlug: getActiveProjectSlug(), entryId: input.entryId })
      : await getContentEntryBySlug({
          siteSlug: getActiveProjectSlug(),
          contentTypeKey: input.contentTypeKey!,
          slug: input.entrySlug!,
        });

  if (!entryResult.ok) {
    console.warn("[resolver] entry fetch failed:", entryResult.error);
    return { ok: false, reason: entryResult.error, layout };
  }

  if (!entryResult.entry) {
    // Entry not found — preserve literal props.
    return { ok: false, reason: "entry_not_found", layout };
  }

  const entryId = entryResult.entry.id;
  if (!entryId) {
    return { ok: false, reason: "entry_id_missing", layout };
  }

  // 3. Fetch field values for the entry.
  const valuesResult = await listContentFieldValuesForEntry({
    siteSlug: getActiveProjectSlug(),
    entryId,
  });

  if (!valuesResult.ok) {
    console.warn("[resolver] listContentFieldValuesForEntry failed:", valuesResult.error);
    return { ok: false, reason: valuesResult.error, layout };
  }

  // 4. Build a ContentFieldValueMap (keyed by fieldKey).
  const fieldValues: ContentFieldValueMap = {};
  for (const v of valuesResult.values) {
    if (v.fieldKey) {
      fieldValues[v.fieldKey] = v.value;
    }
  }

  // 5. Apply all widget bindings to the layout.
  //    Hero: heading + subheading.
  //    DynamicField: value.
  const afterHero = _applyHeroBindings(layout, bindings, fieldValues);
  const patchedLayout = _applyDynamicFieldBindings(afterHero, bindings, fieldValues);

  return { ok: true, layout: patchedLayout };
}
