# Component Instance Widget Foundation

**Phase:** X3
**Date:** 2026-05-31
**Status:** Complete. Widget schema, registry, resolver, renderer, editor integration all added. QA component published; scratch page HTTP 200 with component content confirmed. No migration needed (X2 schema is sufficient).

---

## 1. Purpose

Phase X3 adds the minimal runtime/editor foundation for placing a reusable component source into a page as a single locked/read-only outer widget. The `componentInstance` widget type references a row in `reusable_components` (created in Phase X2) by its UUID. At render time the component's inner layout is resolved and rendered read-only inside the widget's outer grid cell.

The host page sees it as one widget. Inner widgets are not individually selectable or editable from the host page. The component editor route (X4) and header/footer assignment resolution (X5) are explicitly deferred.

---

## 2. Relationship to X2 and 6AQ

- **Phase 6AQ (X1):** Defined the three-concept model (section patterns / reusable components / global slots) and the `reusable_components` + `site_layout_assignments` proposed schema.
- **Phase X2:** Created both tables, pure types/helpers, assertion suites, and server-only CRUD helpers. No UI or runtime integration.
- **Phase X3 (this phase):** Adds the `componentInstance` widget type, the resolution pipeline, the public renderer integration, and basic editor support.

After X3, a component can be created via DB tools, referenced in a page layout, and rendered publicly — but editing the component source requires direct DB access until Phase X4 (component editor route).

---

## 3. Widget Schema

**New in `src/lib/grid-cms/schema.ts`:**

```ts
export type ComponentInstanceWidgetProps = {
  /** UUID of the reusable_components row to render. */
  componentId?: string;
  /** Optional editor-only display label (not rendered publicly). */
  label?: string;
};
```

`"componentInstance"` added to `WidgetType` union and to `WidgetPropsByType`.

**Registry entry (widgets.ts):**

| Field | Value |
|-------|-------|
| `defaultPlacement` | `col:1, row:1, colSpan:12, rowSpan:4` |
| `defaultProps` | `{ label: "רכיב מוטמע" }` |
| `constraints` | minColSpan:2, maxColSpan:12, minRowSpan:2, maxRowSpan:20 |
| `capabilities` | canHaveBackground:false, canAnimate:false, canLink:false |

---

## 4. Resolution Flow

```
Preview page
  │
  ├── collectReusableComponentIds(layout)  → string[]   [pure]
  │
  └── resolveReusableComponents(ids)       → ReusableComponentMap  [server-only]
        │
        ├── DB query: reusable_components WHERE id IN (...) AND status='published' AND is_archived=false
        └── validateReusableComponentLayoutJson(component.layoutJson)  [pure validator]
              ↓ invalid → log + skip (excluded from map)
              ↓ valid   → included in map
```

Map passed as `reusableComponents` prop to `GridPageRenderer` → `SectionRenderer` → `WidgetRenderer`.

**When `componentInstance` widget is encountered in `WidgetRenderer`:**

```
componentId present + in map + depth=0
  → ComponentInstanceWidget renders inner GridSection[] read-only (CSS Grid)
  → depth incremented to 1 for inner WidgetRenderer calls
  → nested componentInstance at depth>=1 → renders nothing (no recursion)

componentId missing / not in map / depth>=1
  → renders nothing (safe public placeholder — no error, no crash)
```

---

## 5. Renderer Behavior

**Public (no RGL):** The component's `layoutJson` (an array of `GridSection` objects) is rendered by `ComponentInstanceWidget` using the same responsive CSS Grid approach as `SectionRenderer` — one copy per breakpoint (mobile/tablet/desktop), `grid-cols-4 md:grid-cols-8 lg:grid-cols-12`, each section with its own background/padding tokens. The outer widget cell has `pointer-events: none` to prevent accidental interaction.

**Missing/unresolved component:** renders nothing. No error boundary needed — the renderer simply returns `null`.

**Depth guard:** `depth` prop in `WidgetRenderer` (default 0). Inner renders pass `depth + 1` (=1). Any `componentInstance` widget encountered at depth >= 1 renders nothing (placeholder returns `null`). Prevents infinite recursion.

**Media assets in components:** Component inner widgets may reference `mediaAssetId`. In Phase X3, component media is **not collected or resolved** — the inner WidgetRenderer receives an empty `reusableComponents: {}` and the `mediaAssets` passed through from the host page (which does not include component-inner IDs). Use components without media dependencies in X3. Documented as Phase X3 limitation; collecting component media IDs is deferred.

**RGL invariant preserved:** `ComponentInstanceWidget.tsx` has zero imports from `react-grid-layout`. RGL full-presence scan confirms only `GridVisualSectionEditor.tsx` imports RGL. RGL boundary scan confirms renderer/preview/schema are RGL-free.

---

## 6. Editor Behavior

**Palette tile:** `componentInstance` entry added to `WIDGET_ENTRIES` in `EditorLeftSidebar.tsx` with a distinct icon (framed content + plus marker). Searchable by "רכיב מוטמע" in the palette search.

**Inspector (`ComponentInstanceContentEditor`):**
- `componentId` text input (UUID, dir="ltr", no autocomplete).
- `label` text input (optional editor-only display name).
- Amber read-only note: inner layout is sealed; component editor deferred to X4.
- Sky note shown when `componentId` is set: confirms component lookup is render-time only.

**Canvas rendering in editor:** The editor canvas uses `WidgetRenderer` via `GridVisualSectionEditor`. Since the editor does NOT currently pass a `reusableComponents` map into the canvas, `componentInstance` widgets render nothing in the editor canvas (same as when component is unresolved). The widget is selectable/resizable/deletable as a normal grid item. The label appears in the inspector.

> A future improvement: resolve components server-side in the editor page loader and pass the map through to the canvas, giving authors a preview of the component content inside the editor. Deferred to X4.

**SectionEditorPanel label map:** updated to include `componentInstance`.
**WidgetPropsEditor:** case added for `componentInstance`.

---

## 7. QA Component / Scratch Page Result

**QA component created:**

| Field | Value |
|-------|-------|
| **ID** | `d1653608-8cd7-4980-a8a0-466230201bf3` |
| **Name** | CTA reusable component — QA |
| **Category** | `cta` |
| **Status** | `published` |
| **Layout** | 1 section: brand bg, xl paddingY, 3 widgets: heading ("רכיב CTA לדוגמה") + text + button ("התחלה") |
| **Media assets** | None — Phase X3 limitation confirmed |

**Scratch page:**

| Field | Value |
|-------|-------|
| **ID** | `0b0e1c2f-259e-405b-8aa5-1b9720122631` |
| **Slug** | `component-instance-scratch` |
| **Preview** | `http://localhost:3000/preview/component-instance-scratch` |
| **Sections** | 2: nav + componentInstance referencing QA component |

**QA script results (13/13 checks passed):**

| Check | Result |
|-------|--------|
| component layout validates | ✅ |
| component inserted | ✅ |
| component status published | ✅ |
| component version 1 | ✅ |
| scratch page inserted | ✅ |
| scratch page published | ✅ |
| componentInstance widget in round-trip | ✅ |
| componentId stored correctly | ✅ |
| preview HTTP 200 | ✅ |
| no RGL in HTML | ✅ |
| component heading in HTML ("רכיב CTA לדוגמה") | ✅ |
| component button text in HTML ("התחלה") | ✅ |
| no credential leakage | ✅ |

---

## 8. Limitations

| Limitation | Detail |
|------------|--------|
| **No component editor** | Component source must be created/edited via DB tools or scripts. Phase X4 will add a dedicated editor route. |
| **No component picker in inspector** | `componentId` is a plain text input (UUID). A proper picker would need a new protected JSON route — deferred. |
| **No canvas preview of component content** | Editor canvas shows an empty placeholder. Requires passing `reusableComponents` map to the canvas — deferred to X4. |
| **Component media not resolved** | Inner widgets referencing `mediaAssetId` will use `null`/fallback URLs. Use media-free components in X3. |
| **Draft components not rendered** | Only `status='published'` components render. Draft components show as empty/missing. This is intentional for public safety. |
| **No overrides** | All `componentInstance` props beyond `componentId`/`label` are reserved for Phase X6. |
| **No versioning** | Always renders the current source. Frozen-version model deferred to X6. |
| **No global slot resolution** | `site_layout_assignments` exists (X2) but no renderer reads it yet. Deferred to X5. |
| **Nested componentInstance** | A `componentInstance` inside a component's own layout renders as nothing (depth cap = 1). Nested components are not supported in X3. |

---

## 9. Validation Results

| Check | Result |
|-------|--------|
| `npx next typegen` | ✅ Types generated successfully |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run build` | ✅ clean |
| New assertions: `component-instance-ids.assertions.ts` | ✅ 17 assertions pass |
| Updated `editor-utils.assertions.ts` (added componentInstance to WIDGET_TYPES) | ✅ passes |
| `reusable-component-db-types` (19), helpers (66), site-layout (26), template (48), section-pattern (57) | ✅ all pass |
| QA script (13/13) | ✅ |
| Hebrew scan (outside `he.ts`) | ✅ no matches |
| RGL full presence | ✅ only `GridVisualSectionEditor.tsx` |
| RGL boundary (renderer/preview/schema) | ✅ no matches |
| Package diff | ✅ no changes |
| DB migration added | ✅ none — X2 schema sufficient |

---

## 10. Recommended Next Step

- **X4 — Component editor route:** A dedicated admin route (`/admin/components/[componentId]`) with its own active RGL context for authoring component source layouts. Also: pass resolved components into the editor canvas preview so authors can see the component in context before publishing.
- **X5 — Header/footer assignment resolver:** Renderer-side composition of assigned-header + page + assigned-footer using `site_layout_assignments` + `getActiveSiteLayoutAssignmentsForSlot`.
- **Or pause component work** and continue real-page assembly / Phase 6AR media UX polish.
