# DesignUnit Linked Component Insertion — Phase X5.7

**Phase:** X5.7
**Date:** 2026-06-01
**Status:** Complete. Linked reusable component insertion added to the page editor; section-pattern terminology clarified as copy-on-insert; component editor aligned as "same editor, component context." No DB migrations, no packages, no renderer architecture changes, no RGL changes.

---

## 1. Purpose

Phase X5.6A reframed the product model: pages, components, headers, footers, and templates are all typed **design units** edited in one editor. X5.7 corrects two concrete UX/product boundaries the owner reported:

- **Issue A** — editing a reusable component (`/admin/components/[componentId]`) still felt like a *separate editor product* from the page editor.
- **Issue B** — complex reusable elements were only insertable through **section patterns**, which copy editable sections into the page, rather than as **linked, sealed `componentInstance` widgets** that behave as one resizable unit.

This phase keeps storage unchanged and stays deliberately narrow.

---

## 2. Problem Corrected

| Before X5.7 | After X5.7 |
|---|---|
| The only way to place a saved composition was a section pattern, which clones editable sections into the page. | A published reusable component can be inserted as **one sealed `componentInstance` widget** from a dedicated panel. |
| Pattern panel was labeled "תבניות סעיפים" — easily confused with reusable components. | Pattern panel is "תבניות להעתקה" with copy-on-insert copy: *"מכניס עותק פתוח לעריכה לתוך העמוד. שינויים בעמוד לא ישפיעו על התבנית המקורית."* |
| Component editor felt like another product. | Component editor shows a source-context note and shares the same canvas/inspector — "same editor, component context." |

---

## 3. Pattern vs Linked Component Distinction

| | Section pattern ("תבניות להעתקה") | Linked component ("רכיבים מקושרים") |
|---|---|---|
| **Insert behavior** | Clones `GridSection[]` with fresh IDs; dissolves into editable page widgets. | Adds **one** `componentInstance` widget referencing the source by `componentId`. |
| **Linked to source?** | No — independent copy. | Yes — references the published `reusable_components` row. |
| **Internals editable in host page?** | Yes, fully. | No — sealed/read-only; edited only at the source. |
| **Behaves as one grid item?** | No — many widgets. | Yes — one outer resizable/draggable item. |
| **Panel label** | תבניות להעתקה | רכיבים מקושרים |
| **Insert button** | הכנס עותק | הוסף כווידג׳ט |

Both features remain. Neither was removed or had its behavior changed (only the pattern panel's labels/copy were clarified).

---

## 4. UI Changes

### Left sidebar (page editor)

- **Pattern panel** renamed to **תבניות להעתקה** with a description clarifying copy-on-insert; insert button now reads **הכנס עותק**. Behavior unchanged.
- **New collapsible panel: רכיבים מקושרים** — description *"מכניס רכיב כיחידה אחת נעולה. את התוכן הפנימי עורכים במקור הרכיב."* Lists published reusable components (name, category, version, status) each with a **הוסף כווידג׳ט** button.

### Component editor

- New **source-context note** banner under the header: *"זהו מקור הרכיב. מופעים של הרכיב בעמודים מתעדכנים ממנו."*

### Hebrew strings

All new/changed strings live in `src/lib/i18n/he.ts`:
- `admin.pages.detail.fullScreenEditor.sectionPattern.*` — clarified labels.
- `admin.pages.detail.fullScreenEditor.linkedComponent.*` — new panel block.
- `admin.components.editor.sourceContextNote` — new component-editor note.

---

## 5. Linked Component Insertion Flow

1. Author opens **רכיבים מקושרים** in the page editor sidebar.
2. The panel fetches `GET /admin/components/list` (protected; published components only; **safe metadata only** — id, name, category, status, version; never `layout_json`).
3. Author clicks **הוסף כווידג׳ט** on a component.
4. `usePageEditorState.insertComponentInstance(componentId, name)`:
   - calls `addWidgetToTargetSection(layout, selectedSectionId, "componentInstance")` (standard default placement across all 3 breakpoints),
   - calls `updateWidgetProps(...)` to set `props.componentId` and `props.label`,
   - selects the new outer widget and marks the page dirty.
5. The widget renders as **one outer grid item**; the component's internal layout renders read-only inside it (existing X3 `ComponentInstanceWidget`).
6. The inspector (`ComponentInstanceContentEditor`) shows `componentId`, `label`, resolved component name, and an **edit source component** link to `/admin/components/[componentId]`.
7. Save → draft persists the `componentInstance` widget (a reference), **not** copied sections. Publish → public renderer resolves the component server-side and renders it RGL-free.

**Key invariants:** no clone of the component layout into the page; no mutation of the reusable component source; no overrides; depth-1 recursion guard from X3 still applies.

---

## 6. Component Editor Alignment

The component editor (`ComponentEditorShell`) already reused the page editor's `GridVisualEditor` canvas and `WidgetPropsEditor` inspector, plus the same breakpoint switcher strings. X5.7 makes the shared context explicit:

- **Same canvas** (`GridVisualEditor`, `variant="canvas"`), **same inspector** (`WidgetPropsEditor`), **same breakpoint controls**, same light top-bar visual language.
- **Component-only terminology:** עריכת רכיב, שמור רכיב, status/category/version.
- **No page-only controls:** no slug, SEO, page settings, template assignment, or preview-entry selector.
- **Source-context note** banner clarifies this is the component source and instances update from it.
- **Back link:** `/admin/site-layout` when opened with `?from=site-layout`, otherwise `/admin`.

A full shell refactor was intentionally out of scope; the change is enough to make it visibly the same editor in a different context.

---

## 7. QA Results

**Public preview regression (HTTP):** `home-draft`, `about`, `projects`, `contact`, `component-instance-scratch` — all HTTP 200, RGL-free, no runtime errors, global `data-site-layout-slot="header"` and `"footer"` present exactly once on real pages; scratch precedence intact.

**Route protection:** `GET /admin/components/list` unauthenticated → HTTP 307 redirect to login; response contains no `layout_json`/`layoutJson`.

**Browser QA:** interactive authenticated browser QA (drag/select/resize, inspector, save/refresh/publish round-trip) was not run because the Google OAuth admin session was unavailable, consistent with prior phases. The behaviors were verified programmatically (below) and via existing X3/X4 component-instance browser QA.

---

## 8. Programmatic Validation

A temporary QA script (`tmp/x57-qa.mts`, removed after running) — **28/28 checks passed**:

- Real page section counts unchanged: home-draft **5**, about **6**, projects **5**, contact **4**.
- No raw RGL `x/y/w/h` in any page layout; every section has desktop/tablet/mobile placements.
- No `nav` widget reinserted into any page layout; no `data-site-layout-slot` markup saved into `pages.layout` (global slots stay outside the page).
- ≥1 published reusable component exists (5 found) as the route's data source.
- Simulated `insertComponentInstance` logic: produces exactly **one `componentInstance` widget** with `props.componentId` = source id and `props.label` = source name; **adds no sections** (no clone); leaves source metadata unchanged; inserted section retains all 3 breakpoint placements.

**Build/type/scan validation:**
- `npx next typegen` ✓ · `npx tsc --noEmit` ✓ · `npm run build` ✓ (new `/admin/components/list` route registered).
- Assertion suites: editor-utils, component-instance-ids (17), section-pattern-helpers (57), reusable-component-helpers (66) — all pass.
- Hebrew scan: matches only `src/lib/i18n/he.ts`.
- RGL boundary scan: matches only `GridVisualSectionEditor.tsx`.
- Package diff: none. Migration diff: none.

---

## 9. Remaining Limitations

- No component **creation** UI in the page editor (create components via `/admin/components/[id]` editor + existing tooling). X5.7 only inserts existing published components.
- No component **search/filter** in the linked-components panel (flat list).
- No **overrides** — instances are fully sealed (per the unified-model decision).
- Component editor alignment is contextual/cosmetic, not a full shared-shell refactor (deferred to X7D).
- Header/footer **assignment settings** still live on `/admin/site-layout`, not yet inside the unit's own general settings (deferred to X7B).
- Interactive authenticated browser QA still pending an available admin session.

---

## 10. Recommended Next Step

Owner review, then choose:
- **X7A** — unified creation/library screen (Claude Design handoff): create typed units from tiles; one library with filters.
- **X7B** — per-unit-type general settings panels (move header/footer assignment into the unit's settings).
- **X7C** — cycle-prevention/containment validator (pure helper + server + editor-time prevention).
- **Editor/media UX polish.**
