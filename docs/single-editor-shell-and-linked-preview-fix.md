# Single Editor Shell and Linked Preview Fix — Phase X5.8

**Phase:** X5.8  
**Date:** 2026-06-01  
**Status:** Complete. Fixes the X5.7 owner review issues: inserted linked components now resolve into a live editor preview immediately, and the component editor uses the same editor shell structure as the page editor.

---

## 1. Purpose

X5.8 corrects two concrete UX defects left after X5.7:

- A newly inserted linked reusable component rendered as an empty page-editor frame until reload because the client only had the reusable component map loaded at page-open time.
- The component editor still had a visibly separate shell, even though it reused some editor internals.

This phase keeps storage, schema, public rendering, RGL behavior, packages, and migrations unchanged.

---

## 2. Root Cause

The page editor server loader resolves `componentInstance` references present in the initial page layout and passes them to the client as `reusableComponents`.

When the author inserted a new linked component in the editor:

1. `usePageEditorState.insertComponentInstance(componentId, name)` added one `componentInstance` widget to local layout.
2. The local `reusableComponents` prop still did not contain that newly referenced component.
3. `ComponentInstanceWidget` correctly rendered nothing for unresolved components, which is safe for public rendering but looked like an empty frame in the editor.

The issue was not the public renderer or the widget schema. It was a missing editor-time resolver after insertion.

---

## 3. Resolver Route

Added:

- `GET /admin/components/[componentId]/resolved`

The route is under `/admin`, so it is protected by the existing admin proxy. It returns one published, non-archived reusable component plus media assets needed by that component's layout.

The generic list route remains metadata-only:

- `GET /admin/components/list` still returns id, name, category, status, version.
- It still does not expose `layout_json`.

The resolved route validates component layout before returning it and rejects missing, draft, archived, or invalid components.

---

## 4. Editor Insert Flow

`VisualPageEditorShell` now owns local resolved maps:

- `resolvedReusableComponents`
- `resolvedMediaAssets`

On linked component insert:

1. The editor still inserts exactly one `componentInstance` widget.
2. It fetches `/admin/components/[componentId]/resolved` if the component is not already in the local map.
3. It merges the returned component into `resolvedReusableComponents`.
4. It merges returned media assets into `resolvedMediaAssets`.
5. The new widget is already selected by `usePageEditorState`, and the frame updates into a live preview when the resolver returns.

No component internals are cloned into the page layout.

---

## 5. Editor Frame UI

`GridVisualSectionEditor` now renders `componentInstance` widgets through an editor-only frame:

- Header label: linked component.
- Source component name or fallback label/id.
- `ערוך מקור` link to `/admin/components/[componentId]`.
- Live read-only preview inside the frame when resolved.
- Missing/unresolved placeholder when the component cannot be loaded.

The inner preview remains sealed with pointer events disabled. The outer widget remains the selectable, draggable, resizable grid item.

Public rendering is unchanged: unresolved public component instances still render safely as nothing.

---

## 6. Shared Editor Shell

Added shared shell component:

- `DesignUnitEditorShell`

Both page and component editors now render through this shared layout:

- top bar
- left sidebar
- central canvas
- right inspector
- section dock

The page editor keeps page-only controls: slug, preview, publish, page settings, template preview.  
The component editor hides page-only controls and shows component metadata/status/version plus `שמור רכיב`.

`ComponentEditorShell` is now a state/config wrapper over the same sidebar, `GridVisualEditor`, `EditorRightInspector`, and `EditorSectionsDock` used by the page editor.

---

## 7. Component Editor Scope

The component editor remains scoped to editing `reusable_components.layout_json`.

In this context:

- Section patterns are still available as copy-on-insert.
- Linked component insertion is hidden to avoid nested linked-component authoring in this phase.
- The componentInstance palette tile is hidden in the component editor for the same reason.
- Page metadata, SEO, publish, preview-entry, and template controls are not shown.

This keeps the visual shell unified without introducing cycle prevention, overrides, or version-pinning UI.

---

## 8. QA Results

Authenticated admin browser QA was attempted against:

- `/admin/pages/0b0e1c2f-259e-405b-8aa5-1b9720122631/editor`

It redirected to `/admin/login`, so interactive authenticated insertion/save/publish QA remains blocked by the missing local admin session.

Completed checks:

- Public scratch preview `/preview/component-instance-scratch` renders the linked QA component plus header/footer; browser DOM found 3 component nodes and visible CTA component text.
- Public home preview `/preview/home-draft` renders normally.
- Unauthenticated `GET /admin/components/[id]/resolved` redirects to `/admin/login` with HTTP 307, confirming the route is protected.
- DB sanity verified the Header, Footer, and QA reusable components are published, unarchived, and have one layout section each.
- Scratch page remains published and contains exactly one `componentInstance` reference to the QA component.

---

## 9. Validation

Passed:

- `npx next typegen`
- `npx tsc --noEmit`
- `npm run build`
- Hebrew scan: no Hebrew outside `src/lib/i18n/he.ts`
- RGL boundary scan: no RGL in renderer/preview/schema/theme paths
- Full RGL scan: only editor-only `GridVisualSectionEditor.tsx`
- Package diff: none
- Migration diff: none

The editor first-section scan still reports existing non-rendering string matches (`id.slice(...)`) plus the pattern insertion helper's `sections[0]`; these are not a single-section render path.

---

## 10. Remaining Limitations

- Authenticated browser insertion/save/refresh/publish QA still needs an available admin OAuth session.
- No component creation/library unification was added.
- No overrides, version pinning, or cycle-prevention UI was added.
- Header/footer assignment settings still live in `/admin/site-layout`.
- Public renderer architecture was not changed.

Recommended next step: owner review of X5.8, then X7A/X7B/X7C planning for unified creation/library, per-unit settings, and cycle prevention.
