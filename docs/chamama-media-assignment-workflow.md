# Chamama Media Assignment Workflow

**Phase:** 6AP
**Date:** 2026-05-31
**Status:** Code path complete. Real card media assignment blocked because local `media_assets` has no image assets.

## 1. Purpose

This phase extends the existing media-asset workflow from Image/Hero widgets to static `cards` items. Authors can now attach a registered CMS media asset to an individual card while retaining the older raw `imageUrl` fallback.

No new routes, packages, database migrations, renderer architecture changes, RGL behavior changes, dynamic listing behavior, or Content Engine integration were added.

## 2. Schema

`CardsWidgetItem` now supports:

```ts
mediaAssetId?: string | null;
```

The field is additive. Existing layouts without it continue to render unchanged. `imageUrl` remains valid and is used as the fallback when no asset is selected or when an asset cannot be resolved.

## 3. Renderer Behavior

`WidgetRenderer` resolves card item image sources before rendering `CardsWidget`.

Resolution order for each card:

1. If `mediaAssetId` is present and exists in the resolved `MediaAssetMap`, use the asset URL.
2. If resolution fails or no asset is selected, use `imageUrl`.
3. If neither exists, render the card without an image.

For DB-backed image assets, the public renderer uses the same-origin public media route:

```text
/media/[assetId]
```

This matches the existing Image/Hero behavior.

## 4. Batch Resolution

`collectMediaAssetIds(layout)` now collects:

- `image.mediaAssetId`
- `hero.backgroundMediaAssetId`
- `cards.items[].mediaAssetId`

Public preview therefore resolves card assets in the same single media batch as Image/Hero assets.

## 5. Editor Canvas

The visual editor now builds protected admin thumbnail proxy assets for card media references. When a card item has `mediaAssetId`, the editor canvas can render it through:

```text
/admin/media/[assetId]/thumbnail
```

This keeps Drive credentials and media fetches server-side, consistent with Image/Hero editor previews.

## 6. Inspector Workflow

The cards inspector now has a per-card media control:

- choose from library
- selected asset ID display
- clear selected asset
- small image preview when either `mediaAssetId` or `imageUrl` produces a preview URL

All fixed Hebrew UI strings were added to `src/lib/i18n/he.ts`.

## 7. Browser QA

Authenticated Chrome QA was run on:

```text
/admin/pages/297536a9-8411-4e67-9227-4e11965c3efb/editor
```

Results:

- `home-draft` editor opened without redirecting to login.
- Cards widget section selected successfully.
- Cards inspector showed the new per-card media controls.
- "Choose from library" opened `MediaAssetPickerModal`.
- Picker returned the empty-state message because no image assets exist in local `media_assets`.

No real media asset could be selected or persisted in this environment.

## 8. Data QA

Local DB inspection found:

```text
imageAssetCount: 0
```

Existing cards on `cards-retry-scratch`, `home-draft`, and `about` have no `mediaAssetId` values because there are no real image assets to assign.

This is an environment/content limitation, not a code-path limitation.

## 9. Programmatic QA

Checks completed:

- `collectMediaAssetIds` assertion added for `cards.items[].mediaAssetId`.
- Synthetic renderer assertion confirmed card `mediaAssetId` takes precedence over fallback `imageUrl`.
- Synthetic renderer assertion confirmed fallback `imageUrl` still renders when no media asset is selected.
- Public previews for `home-draft`, `about`, and `cards-retry-scratch` returned HTTP 200 and retained cards.
- Public previews did not contain React Grid Layout markers.

## 10. Follow-up

To complete real Chamama image assignment, first register or sync image assets into the local media library through the existing media admin flow. After image rows exist in `media_assets`, assign them through the card inspector and verify:

- editor card image renders through `/admin/media/[assetId]/thumbnail`
- save draft persists `cards.items[].mediaAssetId`
- refresh keeps the selected asset
- publish succeeds
- preview renders the image through `/media/[assetId]`
