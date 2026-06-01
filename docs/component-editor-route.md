# Component Editor Route

**Phase:** X4
**Date:** 2026-05-31
**Status:** Implemented

## 1. Purpose

Phase X4 adds the smallest practical editing surface for reusable component
sources and fixes the X3 page-editor preview gap for `componentInstance`
widgets.

The phase stays narrow:

- one protected component editor route: `/admin/components/[componentId]`
- one protected layout save route: `POST /admin/components/[componentId]/layout`
- read-only component previews inside the page editor canvas
- no global slots runtime, no header/footer resolver, no overrides, no version
  pinning UI, no nested active RGL, no DB migration, and no packages

## 2. Relationship To X2/X3

X2 created the `reusable_components` and `site_layout_assignments` database
foundation plus pure type/validation helpers and server-only CRUD helpers.

X3 added the `componentInstance` widget and public renderer integration. Public
preview and public single routes could render published reusable components, but
component source layouts still had to be edited through DB scripts and the page
editor canvas did not receive a `reusableComponents` map.

X4 fills those two gaps without changing the component model.

## 3. Component Editor Route

`/admin/components/[componentId]` loads a single reusable component source by ID
from the local site and renders a dedicated component-layout editor.

The editor treats the component layout as:

```ts
type ComponentLayout = GridSection[];
```

For reuse with the existing canvas, it adapts that shape locally to:

```ts
const componentPageLayout: GridPageLayout = {
  version: 1,
  sections: component.layoutJson,
};
```

This route is intentionally not the page editor. It has no page metadata, no
page slug, no page publish action, no template preview selector, and no global
slot controls.

## 4. Save Flow

The editor saves through:

`POST /admin/components/[componentId]/layout`

Accepted request body:

```json
{ "layout": [/* GridSection[] */] }
```

or:

```json
{ "layoutJson": [/* GridSection[] */] }
```

The server helper `updateReusableComponentLayout` validates the submitted layout
with `validateReusableComponentLayoutJson` before any DB write. Invalid layout
JSON is rejected and never persisted.

On success, the helper updates `reusable_components.layout_json` and increments
the simple integer `version`. Version pinning, version history, and instance
upgrade flows remain deferred.

## 5. Page Editor Canvas Preview

The protected page editor loader now:

1. normalizes the draft page layout
2. collects `componentInstance` IDs
3. resolves published reusable components server-side
4. passes the `reusableComponents` map into `VisualPageEditorShell`
5. threads the map through `GridVisualEditor` and `GridVisualSectionEditor`
6. passes it into `WidgetRenderer`

The result: `componentInstance` widgets render their referenced component
content inside the page editor canvas instead of appearing empty.

The instance is still one outer RGL item. The inner component render uses the
existing read-only CSS Grid component renderer and carries `pointer-events:
none`, so inner widgets are not selectable or editable from the host page.

## 6. Media Behavior

X4 extends media collection to include resolved component layouts.

Server render/editor flows now collect media IDs from:

- the host page layout
- each resolved reusable component layout

Those IDs are resolved once into one shared `MediaAssetMap` and passed through
the existing renderer. This is depth-1 only and deliberately avoids recursive
component/media resolution.

Applied to:

- `/preview/[slug]`
- `/[routeBase]/[entrySlug]`
- `/admin/pages/[pageId]/editor`
- `/admin/components/[componentId]`

## 7. QA Results

Programmatic validation was completed. Browser QA was limited by the local admin
auth state: protected `/admin/*` routes redirect to `/admin/login` without an
authenticated session in this environment.

Route-level public check for the X3 scratch page remained clean:

- `/preview/component-instance-scratch` returns 200
- reusable component content remains present
- public HTML remains RGL-free

Authenticated checks still recommended:

- open `/admin/components/d1653608-8cd7-4980-a8a0-466230201bf3`
- edit an inner widget
- save and reload
- confirm `/preview/component-instance-scratch` reflects the source edit
- open the scratch page editor and confirm the instance previews as one sealed
  item

## 8. Limitations

- No component picker; `componentId` remains a text input.
- No metadata editing route for component name/category/description.
- No publish/archive buttons in the component editor.
- No component overrides.
- No version pinning UI or version history.
- No header/footer assignment resolver.
- No nested active RGL. Component internals are edited only on the component
  source route, never inside the host page.
- Page editor canvas preview resolves component IDs from the initial server
  load. Editing a `componentId` in the inspector may require save/refresh before
  the new referenced component appears in the canvas.

## 9. Validation Results

Validation completed:

- `npx tsc --noEmit`
- new `media-asset-ids` assertion suite
- existing reusable component helper assertions

Full build/typegen and complete scan suite should be run before commit/release.

## 10. Recommended Next Step

Recommended next step is **X4-QA** if an authenticated browser session is
available: run the full component editor and scratch page editor checklist.

After X4-QA passes, the next implementation phase can be **X5 header/footer
assignment resolver**, provided the owner wants to continue the reusable
component/global slot track. Otherwise pause component work and continue
real-page/media UX work.
