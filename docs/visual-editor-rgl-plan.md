# Visual Editor — React Grid Layout Integration Plan

Status: **planning only** — React Grid Layout is not installed.  
Created: 2026-05-22 (session 11)  
Related: `src/lib/grid-cms/adapters/rgl-types.ts`, `docs/ROADMAP.md` §שלב 3

---

## 1. Purpose

React Grid Layout (RGL) will be used **exclusively** as the interaction layer
inside the admin visual grid editor. Its role is limited to:

- Providing drag/drop repositioning of widgets on the grid canvas.
- Providing resize handles for adjusting `colSpan` and `rowSpan`.
- Visualising widget placement while the editor is open.

RGL must **never** be:

- The canonical database schema. The database always stores the internal
  `GridPageLayout` shape (`col / row / colSpan / rowSpan`).
- A dependency of the public site renderer. Visitors must receive HTML built
  with normal CSS Grid and Tailwind — zero RGL runtime.
- Imported by schema, validation, defaults, or renderer files.
- Imported by any route or component under `src/app/preview/`.
- Treated as the source of truth for layout state. RGL output is transient
  editor state that is always converted back to the internal schema before
  saving.

This separation means that RGL can be replaced, upgraded, or removed in the
future without touching the database, the public renderer, or the API.

---

## 2. Current Architecture Summary

### Canonical schema

`GridPageLayout` (stored in `pages.layout` JSONB) is the single source of
truth for all page layouts. It is defined in `src/lib/grid-cms/schema.ts` and
has no dependency on any editor library.

```
GridPageLayout
  version: 1
  sections: GridSection[]
    id, type, settings, layouts: ResponsiveGridLayouts, widgets: WidgetInstance[]
      ResponsiveGridLayouts:
        desktop?: WidgetPlacement[]
        tablet?:  WidgetPlacement[]
        mobile?:  WidgetPlacement[]
          WidgetPlacement: { widgetId, col, row, colSpan, rowSpan }
```

**Naming convention**: placement uses 1-based `col` / `row` and span counts
`colSpan` / `rowSpan`. This differs deliberately from RGL's 0-based `x` / `y`
and span counts `w` / `h`.

### Public renderer

`src/lib/grid-cms/renderer/GridPageRenderer.tsx` renders `GridPageLayout`
using standard React, CSS Grid inline styles (`gridColumn`, `gridRow`), and
Tailwind utility classes. It has no dependency on React Grid Layout and must
never acquire one.

### Adapter boundary (types only — no implementation yet)

`src/lib/grid-cms/adapters/rgl-types.ts` defines:

- `RglLayoutItem` — mirrors the shape of one RGL layout entry (`i/x/y/w/h`).
- `RglLayout` — an array of `RglLayoutItem`.
- `RglResponsiveLayouts` — partial map of `lg/md/sm` breakpoints.
- `RglAdapterContract` — the interface that the future `rgl-adapter.ts` must
  satisfy (`toRglItem`, `fromRglItem`, `toRglLayout`, `fromRglLayout`).

`src/lib/grid-cms/adapters/index.ts` re-exports these types as the public
surface of the adapter layer.

---

## 3. Package Installation Plan

### Likely package

```
react-grid-layout
```

This package bundles its own CSS. The installation will also require:

```
@types/react-grid-layout   (if not included in the package itself)
```

### CSS import requirements

RGL requires two CSS files at runtime:

```
react-grid-layout/css/styles.css
react-resizable/css/styles.css
```

**Where these imports must live:**

- Import them **only** inside an admin-only editor component or the admin
  editor route layout, **not** in `src/app/layout.tsx` (which affects the
  public site).
- The best location is the top-level editor component itself or, if Next.js
  requires it at route level, in `src/app/admin/layout.tsx` with a comment
  explaining why. Verify during installation whether Next.js 16 allows CSS
  imports inside client components or whether they must go in a layout.
- They must **never** appear in:
  - `src/app/layout.tsx` (root layout — public)
  - `src/app/preview/` (public preview route)
  - any renderer file under `src/lib/grid-cms/renderer/`

### Do not install yet

React Grid Layout is **not** installed in this task. This section documents
the plan for when installation is approved.

---

## 4. Adapter Implementation Plan

### File to create

```
src/lib/grid-cms/adapters/rgl-adapter.ts
```

This file must satisfy the `RglAdapterContract` exported from `rgl-types.ts`.
It will be the **only** file outside the visual-editor component tree that
imports `react-grid-layout` types — and it imports them as types only, not
runtime values.

### Functions to implement

#### `toRglItem(placement: WidgetPlacement): RglLayoutItem`

Converts one internal `WidgetPlacement` to an RGL layout item.

```typescript
// Conversion formulas
x = col - 1       // RGL is 0-based; internal is 1-based
y = row - 1       // same
w = colSpan       // direct mapping — RGL calls it w
h = rowSpan       // direct mapping — RGL calls it h
i = widgetId      // identity mapping
```

#### `fromRglItem(item: RglLayoutItem): WidgetPlacement`

Converts one RGL layout item back to an internal `WidgetPlacement`.

```typescript
// Conversion formulas
widgetId = item.i
col      = item.x + 1    // 0-based → 1-based
row      = item.y + 1    // 0-based → 1-based
colSpan  = item.w        // direct mapping
rowSpan  = item.h        // direct mapping
```

#### `toRglLayout(placements: WidgetPlacement[]): RglLayout`

Maps an array of internal placements to a full RGL layout array by calling
`toRglItem` on each element.

#### `fromRglLayout(layout: RglLayout): WidgetPlacement[]`

Maps a full RGL layout array back to internal placements by calling
`fromRglItem` on each element.

### Widget constraints on RGL items

When producing `RglLayoutItem` values for the editor, populate the optional
constraint fields from the widget registry:

```typescript
minW = widgetRegistry[widgetType].constraints.minColSpan
maxW = widgetRegistry[widgetType].constraints.maxColSpan
minH = widgetRegistry[widgetType].constraints.minRowSpan
maxH = widgetRegistry[widgetType].constraints.maxRowSpan
```

These constrain what the user can drag/resize to in RGL without requiring
any extra validation in the save path.

### Guard: clamp on `fromRglLayout`

After converting back from RGL, pass each resulting `WidgetPlacement` through
`updateWidgetPlacement` (from `editor-utils.ts`) to apply the same clamping
rules that the structured editor already enforces (col 1–12, row ≥ 1,
colSpan/rowSpan within registry constraints, col+colSpan−1 ≤ 12). This
provides a defensive double-check even if RGL emits unexpected values.

---

## 5. Editor Component Plan

All visual editor components are client components (`"use client"`). They may
import `react-grid-layout`. They must **not** save directly to Supabase. All
saves go through the existing protected route:

```
POST /admin/pages/[pageId]/layout
body: { layout: GridPageLayout }
```

### Planned component tree

```
src/components/admin/pages/visual-editor/
  GridVisualEditor.tsx
  GridVisualSectionEditor.tsx
  GridVisualWidgetFrame.tsx
```

#### `GridVisualEditor.tsx`

Top-level visual editor client component.

- Receives `pageId: string` and `initialLayout: GridPageLayout`.
- Manages local `GridPageLayout` state (same pattern as `StructuredLayoutEditor`).
- Renders one `GridVisualSectionEditor` per section.
- Provides save, breakpoint switcher, and section-management controls.
- Converts between internal layout and RGL state through the adapter before
  rendering and after receiving RGL `onLayoutChange` callbacks.
- Does not save directly to Supabase. Uses `fetch` on the `/layout` route.

#### `GridVisualSectionEditor.tsx`

Renders one `GridSection` using `<ReactGridLayout>` (or `<Responsive>`).

- Receives one `GridSection` and emits changes upward via `onChange`.
- Converts `section.layouts.desktop` → `RglLayout` via `toRglLayout` before
  rendering.
- On RGL's `onLayoutChange`, converts the result back with `fromRglLayout`
  and calls `onChange` with the updated section.
- Passes `minW/maxW/minH/maxH` per widget item from the registry.
- Renders each widget's visual frame as a `GridVisualWidgetFrame`.

#### `GridVisualWidgetFrame.tsx`

The draggable/resizable wrapper for one widget on the canvas.

- Receives a `WidgetInstance` and renders its content (can reuse the
  existing renderer widgets or a simplified editor preview).
- Shows a selection outline and a label strip when selected.
- In a future stage, clicking opens the prop editor side panel.

### Coexistence with `StructuredLayoutEditor`

During the transition period both editors may exist simultaneously. The
recommended approach is to gate the visual editor behind a feature flag or
an explicit UI toggle ("עורך ויזואלי / עורך מבנה") so that the structured
editor remains available as a reliable fallback. Both editors share the same
`GridPageLayout` state and the same save route.

---

## 6. Integration Plan

The integration is split into four stages. Each stage produces a working
increment with no regressions.

### Stage 1 — Installation + adapter + read-only render

1. Install `react-grid-layout`.
2. Implement `rgl-adapter.ts` with all four functions.
3. Write manual assertion tests (no test framework required yet) that verify
   round-trip correctness: `fromRglItem(toRglItem(p))` should equal `p` for
   a representative set of placements.
4. Create `GridVisualEditor` and `GridVisualSectionEditor` that render the
   current layout through RGL but with `isDraggable={false}` and
   `isResizable={false}`.
5. Verify that the public renderer route (`/preview/[slug]`) does not import
   RGL at all (run the RGL scan listed in §8).

**Exit criteria:** layout is visible in the visual editor canvas; no RGL code
in the public renderer; build passes; scans clean.

### Stage 2 — Drag and resize on desktop

1. Enable `isDraggable={true}` and `isResizable={true}` on `GridVisualSectionEditor`.
2. Wire `onLayoutChange` → `fromRglLayout` → update local `GridPageLayout` state.
3. Keep existing `StructuredLayoutEditor` accessible as a toggle.
4. Save flow unchanged: "שמירה כטיוטה" POSTs the `GridPageLayout`.
5. Verify live preview updates reflect the moved/resized placement.

**Exit criteria:** drag/resize works on desktop; structured editor still functions;
round-trip save preserves placement correctly.

### Stage 3 — Responsive breakpoints

1. Add a breakpoint switcher (desktop / tablet / mobile) to `GridVisualEditor`.
2. Use RGL's `<Responsive>` component with three breakpoint groups:
   `lg` (desktop) / `md` (tablet) / `sm` (mobile).
3. Map each breakpoint layout change back through `fromRglLayout` to the
   corresponding `section.layouts[breakpoint]` in the internal schema.
4. Handle the case where a widget has no placement for a given breakpoint by
   falling back to the desktop placement (matching what `SectionRenderer` does).
5. Add section settings controls (maxWidth / paddingY / background) to
   `GridVisualSectionEditor`.

**Exit criteria:** separate placement per breakpoint works; public renderer
falls back correctly; no regression on existing pages.

### Stage 4 — UX improvements

1. Widget selection with a prop editor side panel (replaces the in-row
   expand/collapse of `WidgetEditorPanel` in the visual editor context).
2. Keyboard controls (arrow nudge, delete selected widget).
3. Grid overlay visual guides.
4. Undo/redo (consider a simple history stack on `GridPageLayout` snapshots).
5. Snapping improvements if needed.

---

## 7. Safety Boundaries

These constraints must be enforced in every code review and checked by the
automated scan in §8.

| File / directory | May import RGL? |
|---|---|
| `src/lib/grid-cms/schema.ts` | **NO** |
| `src/lib/grid-cms/defaults.ts` | **NO** |
| `src/lib/grid-cms/validate.ts` | **NO** |
| `src/lib/grid-cms/widgets.ts` | **NO** |
| `src/lib/grid-cms/renderer/**` | **NO** |
| `src/app/preview/**` | **NO** |
| `src/app/layout.tsx` (root) | **NO** |
| `src/lib/grid-cms/adapters/rgl-adapter.ts` | **types only** (`import type`) |
| `src/components/admin/pages/visual-editor/**` | **YES** (runtime import) |

Additional rules:

- RGL output (`RglLayout`) is **transient editor state only**. It is never
  persisted to the database. The database always receives `GridPageLayout`.
- The adapter converts **to** RGL format when the editor opens a section, and
  converts **from** RGL format whenever `onLayoutChange` fires.
- The existing `GridPageRenderer` in `src/lib/grid-cms/renderer/` must
  continue to render layouts using only CSS Grid and Tailwind — no RGL runtime.

---

## 8. Validation Checklist for Future Implementation

Run after every meaningful change to the visual editor.

### Build checks

```powershell
npx next typegen
npx tsc --noEmit
npm run build
```

### Hebrew string scan

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Expected: no matches.

### RGL boundary scan — renderer and schema files must be clean

```powershell
Get-ChildItem -Recurse src\lib\grid-cms\renderer,src\app\preview,src\lib\grid-cms\schema.ts,src\lib\grid-cms\defaults.ts,src\lib\grid-cms\validate.ts -Include *.ts,*.tsx |
  Select-String -Pattern 'react-grid-layout|ReactGridLayout|WidthProvider'
```

Expected: **no matches**. Any match here is a critical architecture violation.

### RGL presence scan — must exist only in expected locations

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Select-String -Pattern 'react-grid-layout|ReactGridLayout|WidthProvider'
```

Expected after Stage 1+: matches should appear **only** in:

- `src/lib/grid-cms/adapters/rgl-adapter.ts`
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx`
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`

No other file should import RGL.

---

## 9. Risks and Mitigations

### 9.1 Hydration / client-only issues

RGL requires a browser environment. Rendering it server-side will fail or
produce hydration mismatches.

**Mitigation:** All RGL components must be `"use client"` and, if needed,
wrapped in a `dynamic(() => import(...), { ssr: false })` call. The existing
`StructuredLayoutEditor` already uses `"use client"` — the visual editor will
follow the same pattern.

### 9.2 CSS leakage

RGL's CSS (including `react-resizable` handles) uses class names like
`.react-grid-item`, `.react-resizable-handle`. If these classes are loaded
globally they could bleed into the public preview.

**Mitigation:** Import RGL CSS only inside the admin editor component or
admin route layout, never in the root `src/app/layout.tsx`. During testing,
verify that the public preview route renders with no RGL class names in the
DOM.

### 9.3 Coordinate model mismatch

RGL uses 0-based `x/y` and counts `w/h`; the internal schema uses 1-based
`col/row` and counts `colSpan/rowSpan`. An off-by-one error in the adapter
will silently misplace every widget.

**Mitigation:** The adapter implementation must include explicit round-trip
assertions. The clamping in `updateWidgetPlacement` provides a second line of
defence. Add a dedicated manual test page (`/admin/grid-test`) in Stage 1 that
shows internal placement values alongside the RGL canvas to make mismatches
visible.

### 9.4 RTL behaviour

RGL may not handle right-to-left grids correctly out of the box. Hebrew admin
UI uses `dir="rtl"`. RGL positions widgets by column index from the left, which
may visually mirror incorrectly in an RTL context.

**Mitigation:** During Stage 1, test the canvas in both `dir="rtl"` and
`dir="ltr"` container modes. If RGL reverses column order in RTL, wrap the
canvas in an explicit `dir="ltr"` container for the grid canvas only (a common
pattern for grid editors in RTL projects), while keeping the surrounding admin
chrome in `dir="rtl"`. Document this decision explicitly in the component.

### 9.5 Responsive breakpoint mapping

RGL's responsive breakpoints (`lg/md/sm/xs/xxs`) do not map 1:1 to the
internal `BreakpointName` values (`desktop/tablet/mobile`). The column counts
also differ (RGL defaults to 12/10/6/4/2 cols per breakpoint; the internal
schema uses 12 for desktop and leaves tablet/mobile undefined for now).

**Mitigation:** Use only three RGL breakpoints and define explicit column
counts matching the internal schema. Map `lg → desktop`, `md → tablet`,
`sm → mobile`. Keep `xs` and `xxs` unmapped for now.

### 9.6 Editor/structured-editor state synchronisation

The visual editor and the structured editor both edit the same `GridPageLayout`.
If a user switches between them without saving, one editor's local state must
not overwrite the other's unsaved changes silently.

**Mitigation:** When switching between editor modes, either (a) save first and
reload from the server, or (b) pass the current in-memory `GridPageLayout` from
one editor to the other as `initialLayout`. Implement option (b) first since it
avoids an extra network round-trip.

---

## 10. Next Concrete Coding Task

**Do not implement this now.**

The immediate next coding task after this planning document is:

> Implement `src/lib/grid-cms/adapters/rgl-adapter.ts` — the four conversion
> functions (`toRglItem`, `fromRglItem`, `toRglLayout`, `fromRglLayout`) —
> **without installing React Grid Layout**. Use the existing type definitions
> in `rgl-types.ts` only. Add manual round-trip assertions (plain TypeScript
> `if` checks that `throw` on failure, runnable via `npx ts-node` or a small
> Next.js API route at `/api/adapter-test`) to verify that
> `fromRglItem(toRglItem(placement))` equals the original `placement` for a
> range of representative values. This validates the adapter logic in isolation
> before RGL is installed and before the visual editor components exist.

Completing this task gives a tested, importable adapter that Stage 1 can rely
on immediately once the package is installed.
