# Editor Component Boundary Map

> **Phase**: UX Phase 2
> **Created**: Session 99 / 2026-05-26
> **Status**: Documentation only — no code changes.
> **Prerequisite reading**: `docs/editor-ux-architecture-plan.md`

---

## 1. Purpose

This document maps every current editor-related file to one of five boundary
categories: UI-only, core logic, hybrid, adapter, or server boundary.

The map answers the question: **"What can be freely replaced during the future
UX redesign, and what must be preserved exactly?"**

No code is changed in this phase. The goal is to prepare for
**UX Phase 3 — editor state/action abstraction**: extracting save logic, dirty
tracking, selection state, and layout mutation API from the visual shell into a
stable, testable layer that any future UI can consume.

A future UX redesign implemented without first doing Phase 3 would risk breaking
save/dirty behavior, losing the `beforeunload` guard, or inadvertently persisting
raw RGL coordinates to the DB — because all of that logic currently lives inside
the same large component as the visual chrome.

---

## 2. Classification Legend

| Category | Symbol | Meaning |
|---|---|---|
| **UI-only / replaceable** | 🎨 | Visual shell, panels, layout chrome. Can be redesigned freely without touching data or behavior. The public renderer does not depend on it. |
| **Core logic / preserve** | 🔒 | Pure schema types, layout mutation functions, canonical placement math. Must be preserved exactly. Future UI must call these, not replicate them. |
| **Hybrid / must split** | ⚠️ | Component that mixes UI chrome with core state, save logic, selection state, or canonical layout mutation. Must be split before a safe visual redesign. |
| **Adapter / isolate** | 🔌 | RGL conversion layer. Wraps a third-party library. Should remain isolated; library can be replaced if the adapter contract is preserved. |
| **Server boundary** | 🌐 | Route handler, DB persistence, page data loader. Stable API contract; UI redesign should use the same routes. |

---

## 3. File / Component Inventory

| File | Primary responsibility | Category | Why | Future action | Risk if replaced blindly |
|---|---|---|---|---|---|
| `src/app/admin/pages/[pageId]/editor/page.tsx` | Server component — loads page data, normalizes layout, renders `VisualPageEditorShell` | 🌐 Server boundary (data loader) | Server-only; calls `getAdminPageById` + `normalizeGridPageLayout`; passes props to client shell | Keep as server loader; replace only the client component it renders | Data normalization step (`normalizeGridPageLayout`) would be skipped if caller bypasses this |
| `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` | Full editor — chrome, sidebars, selection state, dirty tracking, save logic, breakpoint/zoom, inspector orchestration | ⚠️ Hybrid / must split | Mixes: top-bar chrome, widget library panel, inspector panel, save button, selection state, `isDirty`, `beforeunload` guard, save request, `useRouter`, layout mutation dispatch, and all `handleXxx` callbacks | Split into `usePageEditorState` hook + separate presenter components for each region; see Section 4 | Replacing the chrome would silently lose dirty guard, `beforeunload`, save flow, and selection sync if they are not extracted first |
| `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` | Canvas coordinator — renders all sections, manages controlled vs. uncontrolled layout, owns standalone save path, computes device frame label | ⚠️ Hybrid / must split | Mixes: section list render, zoom/scale transform, canvas chrome (device frame label, zoom notes), a duplicate standalone save path (`handleSave` that bypasses the shell's save), and `useEffect` on `initialLayout` | Remove standalone save path (it duplicates the shell's); extract canvas chrome into `EditorCanvasArea`; reduce to a pure list of `GridVisualSectionEditor` instances | Duplicate save path means two independent save flows exist; replacing one without deleting the other could cause stale save state |
| `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` | RGL canvas per section — placement conversion, ResizeObserver, breakpoint col count, device frame decoration, selection chrome, empty placeholders, editor media map | ⚠️ Hybrid + 🔌 Adapter | Mixes RGL import, RGL-specific layout state, `useEditableSurfaceWidth` hook, canonical↔RGL conversion, widget tile selection chrome, editor-only media asset URL builder, and empty-state placeholder logic | Extract: `useEditableSurfaceWidth` as standalone hook; editor thumbnail URL builder as module-level helper; selection chrome as a separate overlay component; keep pure adapter behavior in `rgl-adapter.ts`; see Section 5 | Moving RGL imports to other files would violate the RGL-editor-only rule; losing `arePlacementsEqual` guard would cause excessive layout change events |
| `src/components/admin/pages/WidgetPropsEditor.tsx` | Inspector forms — per-widget content forms, preview state, media picker state, href helpers, rich-text snippet toolbar | ⚠️ Hybrid / must split | Mixes: pure UI form fields, preview state (`useState`), media picker open/close state, href validation helpers, Drive URL detection, rich-text snippet insertion, and one component per widget type all in one file | Split into per-widget sub-components (`HeroContentEditor`, `ImageContentEditor`, etc.) + shared field primitives + move href helpers to a utility module; see Section 6 | Replacing `WidgetPropsEditor` without extracting the media picker state would lose the picker open/close lifecycle; href helpers duplicated elsewhere would diverge |
| `src/lib/grid-cms/editor-utils.ts` | Pure layout mutations — add/remove/update/duplicate sections and widgets; placement math; breakpoint copy | 🔒 Core logic / preserve | Framework-free pure functions. No React, no Supabase. Each function takes a `GridPageLayout` and returns a new one. Already has assertions file. | Keep exactly. Future UI must call these; never replicate their logic inline. Expand assertions if behavior changes. | Any UI that reimplements placement math inline risks diverging from the canonical `col/row/colSpan/rowSpan` model and may produce subtly wrong layouts |
| `src/lib/grid-cms/adapters/rgl-adapter.ts` | RGL coordinate conversion — `toRglItem`, `fromRglItem`, `toRglLayout`, `fromRglLayout`, `applyRglLayoutToSection` | 🔌 Adapter / isolate | The only file that translates canonical `col/row/colSpan/rowSpan` ↔ RGL `x/y/w/h`. All RGL coordinate math is contained here. | Keep isolated. If RGL is replaced, this file is the replacement target — swap out the internals while keeping the public function signatures stable. | If raw RGL `x/y/w/h` logic escapes this module (e.g., a UI component directly reads `item.x` from RGL), coordinates could be persisted to the DB, corrupting canonical layout |
| `src/lib/grid-cms/adapters/rgl-types.ts` | RGL coordinate types — `RglLayoutItem`, `RglLayout`, `RglAdapterContract` | 🔌 Adapter / isolate | Type definitions for the adapter contract. Scoped to the adapter module; not exported to public renderer. | Keep scoped. Do not import `RglLayoutItem` outside `adapters/` or `GridVisualSectionEditor.tsx`. | RGL types leaking into schema or renderer would create an implicit dependency on the library shape |
| `src/lib/grid-cms/adapters/index.ts` | Re-export barrel for adapter module | 🔌 Adapter / isolate | Exports `applyRglLayoutToSection`, `toRglLayout`, and type re-exports | No change needed | — |
| `src/lib/grid-cms/schema.ts` | Canonical layout type definitions — `GridPageLayout`, `GridSection`, `WidgetPlacement`, `WidgetInstance`, all widget prop types | 🔒 Core logic / preserve | Source of truth for everything persisted to the DB and consumed by the public renderer. Any change here requires schema migration and renderer updates. | Do not modify without explicit schema versioning. Future features (overlay, animation, nested) must add optional fields with safe defaults rather than replacing existing shapes. | Schema change without migration would corrupt existing pages.layout JSONB rows |
| `src/lib/grid-cms/defaults.ts` | Safe default creation — `createDefaultGridSection()`, `createDefaultWidget(type)` | 🔒 Core logic / preserve | Pure factory functions producing valid `GridSection` and `WidgetInstance` values. Used by `editor-utils.ts` for add/duplicate operations. | Keep. Future widgets must add a case here before they can be added via the editor. | Default props that violate schema would produce invalid persisted layouts |
| `src/lib/grid-cms/widgets.ts` | Widget registry — per-type constraints, default placements | 🔒 Core logic / preserve | Single source of truth for `minColSpan`, `maxColSpan`, `minRowSpan`, `maxRowSpan`, and `defaultPlacement` per widget type. Used by editor-utils placement math. | Keep. New widget types must be registered here first. | Registry and schema diverging would allow editor to create placements that exceed column constraints |
| `src/lib/grid-cms/validate.ts` | Layout normalization — `normalizeGridPageLayout` | 🔒 Core logic / preserve | Called by the server page loader; ensures DB-loaded layout conforms to the current schema version before passing to the client. | Keep. Must be called on every DB-to-client load path. | Skipping normalization would surface raw DB JSONB into the editor without safety checks on version/shape |
| `src/lib/grid-cms/renderer/GridPageRenderer.tsx` | Public renderer root — iterates sections, passes theme/media maps | 🎨 UI-only (public) | Independent of editor chrome. No RGL. No admin imports. | Do not couple to editor components. UX redesign must not touch this file unless rendering behavior intentionally changes. | Importing editor state or admin helpers here would break the public/editor separation |
| `src/lib/grid-cms/renderer/SectionRenderer.tsx` | Public section renderer — CSS Grid layout, section settings styles | 🎨 UI-only (public) | Reads `col/row/colSpan/rowSpan`; renders with `gridColumn`/`gridRow` CSS. No RGL. | Keep RGL-free. The canonical placement math here is the reference for what the editor canvas should approximate. | Any RGL import here would violate the RGL-editor-only invariant |
| `src/lib/grid-cms/renderer/WidgetRenderer.tsx` | Public widget dispatcher — picks asset URL, renders correct widget | 🎨 UI-only (public) | No admin state. Contains `pickAssetUrl` logic for resolving media assets. | Do not add editor-only logic here. Inspector previews that need asset URLs should use the admin thumbnail proxy, not replicate `pickAssetUrl`. | Admin/editor-only imports here would couple the public renderer to admin infrastructure |
| `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx` | Hero widget renderer | 🎨 UI-only (public) | Pure render, no state, no editor coupling | No change for UX redesign | — |
| `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx` | CTA widget renderer | 🎨 UI-only (public) | Pure render, no state, no editor coupling | No change for UX redesign | — |
| `src/lib/grid-cms/renderer/widgets/ImageWidget.tsx` | Image widget renderer | 🎨 UI-only (public) | Pure render, no state, no editor coupling | No change for UX redesign | — |
| `src/lib/grid-cms/renderer/widgets/RichTextWidget.tsx` | Rich-text widget renderer | 🎨 UI-only (public) | Pure render, no state, no editor coupling | No change for UX redesign | — |
| `src/lib/grid-cms/section-style.ts` | Section CSS class helpers — background, paddingY, maxWidth → CSS | 🔒 Core logic / preserve | Pure string mappers used by both editor and renderer. Changing these changes visual output for all pages. | Extend when new tokens are added; do not change mappings without checking both editor and public render | Renaming Tailwind class keys here changes the visual output of all published pages |
| `src/lib/grid-cms/media-asset-ids.ts` | Pure helper — collects media asset IDs from a layout | 🔒 Core logic / preserve | Used by server page loader to resolve assets before render | Keep. Do not duplicate inline. | — |
| `src/app/admin/pages/[pageId]/layout/route.ts` | POST: save draft layout | 🌐 Server boundary | Calls `updatePageLayoutDraft`; validates layout via `normalizeGridPageLayout`; returns `{ ok }` | UI redesign should use the same route. Do not change the request shape without updating all callers. | Changing the response shape without updating the client save logic would silently break dirty/saved state |
| `src/app/admin/pages/[pageId]/publish/route.ts` | POST: publish page | 🌐 Server boundary | Sets `status = "published"` + `published_at` | Stable; keep | — |
| `src/app/admin/pages/[pageId]/metadata/route.ts` | POST: save page metadata | 🌐 Server boundary | Slug normalization + metadata update | Stable; keep | — |
| `src/app/admin/pages/[pageId]/duplicate/route.ts` | POST: duplicate page | 🌐 Server boundary | Deep-copies layout JSONB; assigns new slug | Stable; keep | — |
| `src/app/admin/pages/[pageId]/archive/route.ts` | POST: archive page | 🌐 Server boundary | Sets `status = "archived"` | Stable; keep | — |
| `src/lib/i18n/he.ts` | All fixed Hebrew UI strings | 🔒 Core logic / preserve | Single source of truth. No Hebrew may be hard-coded in any other file. | New editor UI strings must be added here first before use in components. | Adding Hebrew strings inline in any component breaks the centralization invariant and makes future translation/editing hard |

---

## 4. Detailed Analysis: `VisualPageEditorShell.tsx`

### Why it is hybrid

`VisualPageEditorShell.tsx` is the largest mixing point in the codebase. A single
component carries at least **nine distinct responsibilities**:

| Responsibility | Current location | Should move to |
|---|---|---|
| Page chrome (header bar) | Inline JSX | `EditorShellChrome` (UI-only) |
| Widget library sidebar | Inline JSX | `WidgetLibraryPanel` (UI-only) |
| Inspector panel orchestration | Inline JSX | `EditorInspectorPanel` (UI-only) |
| Canvas area container | Inline JSX | `EditorCanvasArea` (UI-only) |
| Selected section ID state | `useState` | `usePageEditorState` hook |
| Selected widget ID state | `useState` | `usePageEditorState` hook |
| Breakpoint / zoom state | `useState` | `usePageEditorState` hook |
| Dirty state + `beforeunload` guard | `useState` + `useEffect` | `usePageEditorState` hook |
| Save status + save request | `useState` + `async function handleSave` | `usePageEditorState` hook |
| Layout in memory | `useState` | `usePageEditorState` hook |
| Layout mutation callbacks (`handleAddWidget`, etc.) | `function handleXxx` | `usePageEditorState` hook |
| Route refresh after save | `useRouter` + `router.refresh()` | `usePageEditorState` hook |

**The key problem:** the `isDirty` flag, `beforeunload` listener, and save request
all live in the same function scope as the top-bar JSX. You cannot replace the
top bar without also moving the `useEffect` that registers the unload guard, or
you silently lose the unsaved-changes protection.

### Recommended split

```
src/components/admin/pages/visual-editor/
  usePageEditorState.ts       ← all state + actions (no JSX)
  VisualPageEditorShell.tsx   ← presenter: wires hook to region components
  EditorShellChrome.tsx       ← top bar UI (logo, breadcrumb, controls, status)
  EditorWidgetLibraryPanel.tsx ← left sidebar: widget buttons + responsive tools
  EditorInspectorPanel.tsx    ← right sidebar: widget/section props + actions
  EditorCanvasArea.tsx        ← canvas wrapper: zoom, device frame label
```

### What must be preserved through the split

- **Dirty guard.** The `beforeunload` listener must be registered by the state
  hook, not by the chrome. It should fire whenever `isDirty === true` regardless
  of which shell wraps the hook.
- **Layout save flow.** The save fetch to `POST /admin/pages/[pageId]/layout`
  must remain the only write path. No second save path should exist.
- **Selection sync.** Selecting a widget on the canvas must also set the active
  section. The selection state and the `findWidgetById` lookup must travel
  together.
- **Canonical layout mutations.** All layout changes must go through `editor-utils`
  functions (`addWidgetToTargetSection`, `updateWidgetProps`, etc.). The hook
  should call these; UI components should not call them directly.

---

## 5. Detailed Analysis: `GridVisualSectionEditor.tsx`

### Why it is hybrid + adapter

`GridVisualSectionEditor.tsx` has the most mixed responsibilities of any file:

| Responsibility | Nature | Current location |
|---|---|---|
| RGL CSS import (`react-grid-layout/css/styles.css`) | Adapter boundary | Top of file |
| `toRglLayout` / `applyRglLayoutToSection` calls | Adapter usage | Inside component body |
| `useEditableSurfaceWidth` — ResizeObserver measurement | Reusable hook | Defined inline in same file |
| `BREAKPOINT_COLS` / `BREAKPOINT_MAX_WIDTH_PX` constants | Canvas constants | Module-level in same file |
| `resolveEditableSurfaceMaxWidth` — canvas width math | Pure helper | Defined inline |
| `clampPlacementsToColumns` — fallback placement clamping | Pure helper | Defined inline (duplicates logic in `editor-utils.ts`) |
| `getEditorPlaceholderType` — empty state detection | Editor-specific logic | Defined inline |
| `buildEditorThumbnailAsset` / `buildEditorMediaAssetsForWidget` — admin media map | Editor-specific helper | Defined inline |
| `arePlacementsEqual` — change detection guard | Pure helper | Defined inline |
| Device frame decoration (dots bar for tablet/mobile) | UI-only | JSX inside render |
| Debug panel (`?debugCanvas=1`) | Dev tooling | JSX inside render, gated by `debugEnabled` |
| Section title + widget count header | UI-only | JSX inside render |
| Widget tile selection chrome (border + ring) | UI-only | JSX inside render |
| Empty placeholder text | UI-only (uses `he.ts`) | JSX inside render |
| `GridLayout` (RGL) instantiation + `onLayoutChange` | Adapter usage | JSX inside render |

### What the RGL boundary looks like today

```
GridVisualSectionEditor
  ├── imports RGL CSS                    ← library boundary
  ├── imports GridLayout from rgl        ← library boundary
  ├── calls toRglLayout()                ← adapter usage
  ├── handles onLayoutChange → RGL[]     ← adapter usage
  ├── calls applyRglLayoutToSection()    ← adapter commit
  └── renders <GridLayout>               ← library render
```

The adapter functions (`toRglLayout`, `applyRglLayoutToSection`) are already
isolated in `src/lib/grid-cms/adapters/rgl-adapter.ts`. The component correctly
calls them rather than doing the conversion inline. This is the right pattern.

### Recommended split

```
src/components/admin/pages/visual-editor/
  GridVisualSectionEditor.tsx    ← keep as RGL adapter component (narrow scope)
    imports: rgl-adapter.ts, useEditableSurfaceWidth
    responsibility: RGL ↔ canonical placement round-trip only
  
  useEditableSurfaceWidth.ts     ← extract ResizeObserver hook (standalone)
  
  WidgetSelectionTile.tsx        ← extract: selection chrome + placeholder
    responsibility: renders one widget tile with selection ring, click handler,
                    placeholder, and WidgetRenderer call
  
  SectionDeviceFrame.tsx         ← extract: device frame dots bar
    responsibility: shows/hides the tablet/mobile dots decoration

src/lib/grid-cms/adapters/      ← already correct location
  rgl-adapter.ts                 ← pure coordinate conversion (keep as-is)
  rgl-types.ts                   ← type definitions (keep scoped)
```

### Inline helpers that duplicate `editor-utils.ts`

`clampPlacementsToColumns` in this file is functionally equivalent to
`clampPlacementToColumnCount` in `editor-utils.ts`. They differ only in whether
they operate on a single placement or an array. This duplication should be
eliminated when Phase 3 is done — the inline version should call the utility.

### Critical invariants

- **RGL import and CSS must remain inside `GridVisualSectionEditor.tsx`** or its
  direct adapter component. They must never appear in the public renderer,
  schema, validate, or any server file.
- **The `onLayoutChange` handler inside this component receives `Layout[]`
  (RGL format) and must immediately convert via `applyRglLayoutToSection`
  before propagating.** This conversion must not be moved to the parent
  without ensuring the parent never stores raw `x/y/w/h`.
- **`arePlacementsEqual` prevents noisy re-renders when RGL emits unchanged
  layouts.** If it is removed during refactoring, every mouse move over the
  canvas would trigger a state update and a dirty flag.

---

## 6. Detailed Analysis: `WidgetPropsEditor.tsx`

### Why it is hybrid

The file contains multiple distinct responsibilities bundled into one export:

| Responsibility | Nature |
|---|---|
| `HeroForm` — hero prop fields + picker + preview | UI + state |
| `ImageForm` — image prop fields + picker + preview | UI + state |
| `RichTextForm` — textarea + snippet toolbar | UI |
| `CtaForm` — CTA fields + alignment + inline preview | UI |
| `previewStatus` useState | Local UI state (per form) |
| `pickerOpen` useState | Local UI state (per form) |
| `buildAdminMediaThumbnailUrl` | Editor-only helper |
| `getInspectorPreviewSrc` | Helper mixing Drive URL parsing + admin thumbnail URL |
| `DriveDetectedHint` | Drive-detection UI |
| `shouldShowHrefWarning` / `hasAllowedHrefPrefix` / `applyHrefPrefix` | Pure href utilities |
| `HrefPrefixButtons` | Pure UI component |
| `Field` | Pure UI wrapper |

**Note on `getInspectorPreviewSrc`:** this function mixes two concerns — it
calls `parseDriveFileId` (Drive-specific) and falls back to a plain URL. This
is the only place in the inspector that has a dependency on Drive URL shape.
Future abstraction should treat this as an opaque "resolve preview URL" helper
rather than directly checking for Drive file IDs.

### Recommended split

```
src/components/admin/pages/visual-editor/inspector/
  WidgetPropsEditor.tsx          ← keep as switcher (switch on widget.type)
  HeroContentEditor.tsx          ← Hero form: text fields + media picker + preview
  ImageContentEditor.tsx         ← Image form: src + media picker + preview
  RichTextContentEditor.tsx      ← RichText form: textarea + snippet toolbar
  CtaContentEditor.tsx           ← CTA form: fields + alignment + preview

src/components/admin/pages/visual-editor/inspector/shared/
  Field.tsx                      ← field label wrapper
  HrefPrefixButtons.tsx          ← href prefix helper row
  DriveDetectedHint.tsx          ← Drive URL detection hint

src/lib/grid-cms/inspector-utils.ts  ← (new) pure helpers:
  shouldShowHrefWarning()
  hasAllowedHrefPrefix()
  applyHrefPrefix()
  getInspectorPreviewSrc()        ← pure URL resolver (no Drive-specific behavior)
```

The `pickerOpen` and `previewStatus` states belong inside each per-widget form
component. The `onChange` callback remains the only communication channel back
to the parent.

### Future tabs

When the inspector gains Content / Design / Advanced tabs (Phase 5), the current
`WidgetPropsEditor` maps to the **Content tab only**. The Design and Advanced tabs
will be separate components. Adding tabs to the current monolithic component
before splitting would create three tabs all reading from one large function scope.

### Current component can remain until inspector redesign

`WidgetPropsEditor.tsx` works correctly today. The split is not urgent — it should
happen as part of Phase 5 (inspector modularization), not before. The one firm
rule: **do not add Content Engine binding UI to this file before the split
exists.** Binding UI added to the current monolithic component would be very
difficult to move into the future Advanced tab.

---

## 7. Pure Logic to Preserve

### `schema.ts` — Canonical source of truth

Every piece of code that touches `GridPageLayout`, `GridSection`,
`WidgetInstance`, or `WidgetPlacement` depends on this file. It has no
dependencies of its own. Any change here cascades through:
- The editor (shell, canvas, inspector)
- The public renderer (`SectionRenderer`, `WidgetRenderer`)
- The DB persistence layer (`updatePageLayoutDraft`, `normalizeGridPageLayout`)
- The media resolution helpers (`collectMediaAssetIds`)

**Rule:** Schema changes require explicit versioning (`version: 1` → `2`) and a
corresponding normalizer in `validate.ts`. Future features must add **optional**
fields with safe defaults to remain backward-compatible with existing DB rows.

### `defaults.ts` — Safe creation

`createDefaultGridSection()` and `createDefaultWidget(type)` are the single
source of truth for what a newly-created section or widget looks like.
`editor-utils.ts` calls these; nowhere else should construct a `GridSection` or
`WidgetInstance` from scratch.

**Rule:** Adding a new widget type requires: (1) a new entry in `schema.ts`
types, (2) a new case in `defaults.ts`, (3) a new entry in `widgets.ts`, and
(4) a new renderer in `renderer/widgets/`. All four must happen together.

### `editor-utils.ts` — Layout mutation API

This is the most important pure-logic file for the future redesign. All 13 layout
mutation operations are implemented here:

```
findWidgetById          updateSectionSettings   clampPlacementToColumnCount
ensureAtLeastOneSection addWidgetToSection       getNextRowForPlacements
addSection              addWidgetToTargetSection copyBreakpointLayout
removeSection           addWidgetToFirstSection  updateWidgetPlacement
removeWidgetFromLayout  duplicateWidgetInLayout  updateWidgetProps
getBreakpointColumnCount
```

**Rule:** The future `usePageEditorState` hook must call these functions. No UI
component should directly construct or mutate a `GridPageLayout` object. The
assertions file (`editor-utils.assertions.ts`) must be kept passing; if behavior
changes, assertions must be updated or added.

### `adapters/rgl-adapter.ts` — Coordinate isolation

The only file that knows how to convert `col/row/colSpan/rowSpan` ↔
`x/y/w/h`. The public adapter contract (`RglAdapterContract`) is the interface
that a replacement drag library would need to satisfy.

**Rule:** Raw RGL coordinates (`x`, `y`, `w`, `h`) must never appear outside
this module and `GridVisualSectionEditor.tsx`. If they appear elsewhere, there is
a risk that they get persisted to the DB as the canonical form.

---

## 8. Public Renderer Boundary

The three public renderer files form a **completely independent subtree** from
the editor:

```
GridPageRenderer.tsx
  └── SectionRenderer.tsx
        └── WidgetRenderer.tsx
              └── HeroWidget, CtaWidget, ImageWidget, RichTextWidget
```

**Current imports (correct):**
- `schema.ts` types — shared, safe
- `section-style.ts` — shared CSS helpers
- `media-asset-ids.ts` — shared collection helper
- `responsive-placement.ts` — canonical CSS Grid placement math
- `ThemeVariables.tsx` — CSS var injection (server component)

**Must NOT import:**
- Any file from `visual-editor/`
- Any file from `admin/`
- `rgl-adapter.ts` or RGL types
- `editor-utils.ts`
- Supabase client

**UX redesign rule:** The UX redesign phase must not touch these renderer files.
If canvas preview in the editor needs to approximate the renderer output, it
should reuse `SectionRenderer` and `WidgetRenderer` directly — which
`GridVisualSectionEditor` already does by calling `<WidgetRenderer>` inside each
RGL tile. This pattern is correct and should be maintained.

---

## 9. Server / Persistence Boundary

The server boundary defines the **stable API contract** between the editor client
and the database. The UI redesign should use exactly these routes.

| Route | Method | Contract |
|---|---|---|
| `POST /admin/pages/[pageId]/layout` | `{ layout: GridPageLayout }` → `{ ok: boolean, error?: string }` | Primary save path. Validates layout via `normalizeGridPageLayout`. |
| `POST /admin/pages/[pageId]/publish` | empty body → `{ ok: boolean }` | Marks page published; sets `published_at`. |
| `POST /admin/pages/[pageId]/metadata` | `{ title, slug, description, seoTitle, seoDescription }` → `{ ok, error? }` | Slug normalization; unique check. |
| `POST /admin/pages/[pageId]/duplicate` | empty body → `{ ok, pageId? }` | Deep-copies layout JSONB. |
| `POST /admin/pages/[pageId]/archive` | empty body → `{ ok }` | Sets `status = "archived"`. |

**Current concern:** `GridVisualEditor.tsx` contains a **second independent
save path** (`handleSave` inside the `panel` variant) that calls the same layout
route. This means there are currently two places in the editor that can issue a
save request. The panel variant save path should be removed when Phase 3 extracts
the canonical save logic into `usePageEditorState`.

**Data loader:**
`src/app/admin/pages/[pageId]/editor/page.tsx` is the server component that loads
and normalizes the page before hydrating the client shell. It calls
`normalizeGridPageLayout` which enforces the canonical schema. This call must
remain on every load path. If the editor is refactored to load layout data via
a client fetch, the normalization step must be replicated server-side in a route
handler, not skipped.

---

## 10. Proposed Phase 3 Refactor Target

**This is proposed only. Do not implement in this phase.**

### Goal

Extract the editor's volatile state and all action functions into a single hook
so that any visual shell can consume them.

### Proposed module

```
src/components/admin/pages/visual-editor/usePageEditorState.ts
```

### Proposed API surface

```typescript
type UsePageEditorStateResult = {
  // State
  layout: GridPageLayout;
  selectedSectionId: string | null;
  selectedWidgetId: string | null;
  activeBreakpoint: BreakpointName;
  zoom: 100 | 75 | 50;
  isDirty: boolean;
  saveStatus: "idle" | "saving" | "saved" | "error";

  // Selection
  selectSection(sectionId: string): void;
  selectWidget(widgetId: string): void;   // also sets selectedSectionId
  clearSelection(): void;

  // Layout mutations (all delegate to editor-utils.ts)
  addWidget(type: WidgetType, targetSectionId?: string | null): void;
  duplicateWidget(widgetId: string): void;
  deleteWidget(widgetId: string): void;
  updateWidgetProps(widgetId: string, nextProps: WidgetPartialProps): void;
  addSection(): void;
  removeSection(sectionId: string): void;
  updateSectionSettings(
    sectionId: string,
    nextSettings: Partial<GridSectionSettings>,
  ): void;
  copyBreakpointLayout(from: BreakpointName, to: BreakpointName): void;

  // Editor controls
  setBreakpoint(breakpoint: BreakpointName): void;
  setZoom(zoom: 100 | 75 | 50): void;

  // Persistence
  saveDraft(): Promise<void>;
  canLeave(): boolean;  // false when isDirty; shows confirm dialog
};
```

### What stays in the hook

- `isDirty` state and `beforeunload` useEffect registration
- `saveStatus` state
- `layout` useState
- Selection state (`selectedSectionId`, `selectedWidgetId`)
- All `handle*` callbacks, implemented by calling `editor-utils.ts` functions
- The `fetch` call to `POST /admin/pages/[pageId]/layout`
- `router.refresh()` after successful save

### What stays in UI components

- All JSX
- Tailwind classes
- Any component-local UI state (e.g., accordion open/close in widget library)
- Animation of save status text

### Prerequisites for Phase 3

Before extracting the hook:
1. Remove the duplicate save path in `GridVisualEditor.tsx` (panel variant).
2. Confirm that all layout mutations already go through `editor-utils.ts`
   (they do — this is already true).
3. Add a `usePageEditorState.test.ts` (or assertions file) that covers the
   dirty flag, selection sync, and mutation round-trips before changing the
   code.

---

## 11. Migration Strategy for Future Redesign

The safe migration sequence for the Claude Design visual shell:

| Phase | Action | Risk |
|---|---|---|
| Phase 2 (this doc) | Understand boundaries | None — docs only |
| Phase 3 | Extract `usePageEditorState` | Low — refactor, not redesign; verify `isDirty`/`beforeunload` survive |
| Phase 4 | Add read-only navigator (section/widget tree) | Low — new component, read-only |
| Phase 5 | Modularize inspector (content/design/advanced tabs) | Medium — per-widget forms split |
| Phase 6 | Build Claude-style shell behind `?variant=new` or `/editor-v2` route | Medium — verify save flow, dirty guard, RGL boundary |
| Phase 7 | Schema additions (overlay, animation, sticky) | High — requires migration + renderer support |

**Gate between Phase 5 and Phase 6:** Do not begin the visual shell redesign
(Phase 6) until `usePageEditorState` exists and all five inspector forms are
individual components. With those in place, Phase 6 becomes a pure shell swap:
mount the new chrome, wire it to the hook, verify the existing save/dirty behavior
is unchanged.

---

## 12. Risks

| Risk | Description | Mitigation |
|---|---|---|
| **Shell replaced before state extracted** | Replacing chrome before Phase 3 would require re-implementing `isDirty`, `beforeunload`, and save logic in the new shell from scratch, with high probability of subtle behavioral differences. | Complete Phase 3 before any Phase 6 work. |
| **RGL adapter spreads** | If `toRglLayout` or `fromRglLayout` are called outside `GridVisualSectionEditor`, raw `x/y/w/h` could be stored or compared across the codebase, eventually reaching the DB. | Enforce: `adapters/` and `GridVisualSectionEditor.tsx` are the only files that touch RGL types. |
| **Duplicate save path stays** | `GridVisualEditor.tsx` has a second `handleSave`. If Phase 3 is done without removing it, two independent save paths will exist, producing independent dirty states. | Delete the panel-variant save path in Phase 3 before the hook is wired. |
| **Inspector tabs added too early** | Adding Design/Advanced tabs to `WidgetPropsEditor.tsx` before splitting it would create three tabs all reading from one large function scope, making the future split much harder. | Wait for Phase 5 before adding inspector tabs. |
| **Media/theme logic duplicated in editor** | If inspector redesign adds a color picker that writes to theme state locally, a parallel theme state would exist alongside `site_settings.theme`, producing inconsistency. | All theme changes must continue to go through `/admin/design` routes. The editor may read theme tokens for palette display only. |
| **Public renderer coupled to editor chrome** | If `GridPageRenderer` or its widgets import any admin/editor helper (e.g., for admin thumbnail URL), the public renderer becomes dependent on admin infrastructure. | Run regular import-path scans to verify `renderer/` never imports from `admin/` or `visual-editor/`. |
| **`he.ts` bypassed** | New editor UI adding Hebrew strings inline (not via `he.ts`) would break centralization and make future string management difficult. | Enforce: all Hebrew UI strings in `he.ts`. Add key first, import second. |

---

## 13. Recommended Next Step

**UX Phase 3: Editor State/Action Abstraction**

Extract the volatile editor state and all action callbacks from
`VisualPageEditorShell.tsx` into `usePageEditorState.ts`.

**Scope:**
- Create `src/components/admin/pages/visual-editor/usePageEditorState.ts` with
  the proposed API from Section 10.
- Refactor `VisualPageEditorShell.tsx` to consume the hook and pass state/actions
  to child components as props.
- Remove the duplicate `handleSave` in `GridVisualEditor.tsx`.
- Verify: `isDirty` + `beforeunload` behavior is unchanged; save succeeds; dirty
  state clears after save; `router.refresh()` fires; confirm dialog fires on
  guarded back button.

**Still no visual redesign in Phase 3.** The shell must look identical after
Phase 3. The only observable change is internal structure.

**Do not implement the Claude visual shell yet.** Phase 6 depends on Phase 3
completing cleanly. Starting Phase 6 before Phase 3 would produce a tightly-
coupled shell that is as hard to maintain as the current one.

---

*This document covers planning only. No application code was created or modified.*
*Session 99.*
