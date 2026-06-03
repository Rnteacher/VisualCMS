# Design Unit Type Profiles — Phase X7B (foundation)

**Phase:** X7B
**Date:** 2026-06-03
**Status:** Complete (config foundation). Page and component now resolve an
explicit **profile**; future kinds are defined but inactive. Actual per-kind
canvas *resizing* is deferred to X7C.

---

## 1. What a design-unit profile is

Every editable unit opens in the **same** editor (`DesignUnitVisualEditor`, see
`docs/true-single-editor-shell.md`). A *profile* is pure config describing the
per-kind differences fed into that one editor — never a separate editor.

Source: `src/lib/grid-cms/design-unit-profiles.ts` (pure data + pure lookups; no
React, no DB, no `server-only`, no routes, no tables).

A `DesignUnitProfile` has:
- `kind` — one of `page | component | header | footer | form | template`.
- `active` — usable today? Only `page` + `component` are `true`.
- `canvas` — a `DesignUnitCanvasProfile` (see §4).
- `allowedWidgetTypes` — registry-valid `WidgetType[]` for the palette.
- `allowLinkedComponentInsertion` — needs a recursion guard; off until it exists.
- `settingsGroups` — which settings groups apply (see §6).
- `create` — `{ active: true; method; createUrl }` or `{ active: false }`.

Lookups: `getDesignUnitProfile(kind)` (safe fallback to `page` for unknown
kinds), `getAllowedWidgetTypes(kind)` (returns a **fresh copy**),
`listDesignUnitProfiles()`, `getActiveDesignUnitKinds()`.

## 2. Active kinds now

- **page** — `page-full` canvas, full standard palette, linked components
  allowed, settings: `pageMetadata` + `seo` + `template`, create →
  `POST /admin/pages/create`.
- **component** — `component-auto` canvas, full standard palette, linked-component
  insertion **off** (no recursion guard), settings: `componentMetadata`, create →
  `POST /admin/components/create`.

The "standard palette" is derived from the widget registry minus
`componentInstance`, so it can never drift to an unregistered type and matches
today's palette exactly — i.e. **no behavior change** for page/component.

## 3. Future kinds (defined, inactive, passive)

`header`, `footer`, `form`, `template` exist as profile definitions only:
`active: false`, `create: { active: false }`, no routes, no DB. The
`/admin/design-units` "בקרוב" tiles surface header / footer / form / template /
project-site as passive, non-interactive items (no handlers, create nothing).
Their intended allowed widgets:
- header → `nav, image, text, button, heading`
- footer → `nav, text, richText, image, button`
- form → none yet (no form widgets exist)
- template → page-like standard palette (incl. `dynamicField`)

(`project/site` is a future workspace concept, not a unit profile kind.)

## 4. Canvas profile concept

`DesignUnitCanvasProfile` = `{ id, labelKey, description, frame,
defaultBreakpoint, allowedBreakpoints, suggestedMaxWidthPx, suggestedMinHeightPx }`.
Presets: `page-full`, `component-auto`, `header-wide-short`, `footer-wide`,
`form-narrow`, `section-wide`.

**Implemented now:** the editor shows a small **canvas profile label** chip on the
canvas (e.g. "קנבס עמוד" / "קנבס רכיב"), driven by `canvas.labelKey` →
`he.admin.designUnits.canvasLabels`.

**Implemented in X7C (see §9):** actual per-kind canvas *sizing*.
`suggestedMaxWidthPx` / `suggestedMinHeightPx` now drive the real editor canvas
frame via `resolveEditorCanvasFrame`. Page stays full; component is a narrower,
capped surface. (`frame: "flow"` rendering remains future-only.)

## 5. Allowed widgets concept

`profile.allowedWidgetTypes` drives `EditorLeftSidebar`'s palette filter via the
existing `allowedWidgetTypes` capability. The sidebar can only *restrict* the
registered palette, never inject types. Page/component pass the full standard
palette, so the visible palette is unchanged. Future kinds carry restricted
lists for when they go active.

## 6. Per-kind settings concept

`settingsGroups` enumerates which settings apply per kind: `page` →
`pageMetadata | seo | template`; `component` → `componentMetadata`; `header` /
`footer` → `assignment | componentMetadata`; `form` → `submission`; `template` →
`templateBinding | template`. This is a **foundation only** — no new settings
panels were built. Existing wiring is unchanged: the page-settings panel stays
gated by `capabilities.canEditPageSettings` (page), component metadata stays
component-only. Building assignment/submission/templateBinding UIs is future work.

## 7. Implemented vs deferred

**Implemented (X7B):**
- pure profile module + assertions.
- page/component adapters derive `allowedWidgetTypes` and the linked-component
  policy from their profile (behavior unchanged).
- canvas profile **label** chip in the editor.
- `/admin/design-units` future tiles show kind names + canvas hints, passive.

**Deferred:**
- real per-kind canvas sizing/frames (X7C).
- activating header/footer/form/template (their own phases).
- settings panels for assignment/submission/templateBinding.
- DB consolidation / `design_units` table / projects / sharing — explicitly not
  in scope.

## 9. X7C — real per-kind canvas sizing / frames

The editor canvas is now **driven by the canvas profile**, not by
page/component-specific hardcoding.

**Resolver:** `src/lib/grid-cms/editor-canvas-frame.ts` →
`resolveEditorCanvasFrame(canvas, activeBreakpoint)` (pure, tested) returns
`{ maxWidthPx, minHeightPx, showDeviceChrome, frame, labelKey,
defaultBreakpoint, allowedBreakpoints }`. It combines the profile's
`suggestedMaxWidthPx` with the editor's per-breakpoint device cap (desktop =
none, tablet = 768, mobile = 390) by taking the smaller cap, and uses
`suggestedMinHeightPx` as the editable-area minimum. Missing/malformed canvases
fall back to **page-full**.

**Threading:** adapters pass `getDesignUnitProfile(kind).canvas` →
`DesignUnitVisualEditor` (`canvasProfile`) → `GridVisualEditor`, which resolves
the frame once and passes `frameMaxWidthPx` / `showDeviceFrame` /
`frameMinHeightPx` into the shared `GridVisualSectionEditor`. The same
`maxWidthPx` drives the per-section card wrapper and the inner RGL editable
surface, so RGL still measures the correct width. When these props are absent
(e.g. the panel variant), `GridVisualSectionEditor` falls back to its legacy
per-breakpoint device caps — no behavior change for other callers.

**What page does:** `page-full` → desktop unconstrained (fills the workspace),
tablet 768 / mobile 390 device frames — **unchanged** from before X7C.

**What component does:** `component-auto` → desktop capped at **880px** with a
**320px** min editable height, so the desktop component canvas reads as a
component surface, not a full page. Tablet/mobile keep the device caps. No fake
device chrome on the capped desktop surface (`showDeviceChrome` is true only for
tablet/mobile).

**Device chrome:** the rounded/ring/dots device-mock decoration is now gated by
`showDeviceChrome` (tablet/mobile only), decoupled from the width cap — a capped
desktop component canvas is a clean framed surface.

**Future profiles** (`header-wide-short` min-height 88 / wide; `footer-wide`
min-height 240 / wide; `form-narrow` max-width 560; `section-wide`) are resolved
correctly by the pure helper and covered by assertions, but remain **inactive**:
no create flow, no adapter, never reachable in the real UI.

**Breakpoint enforcement — deferred (honest):** `allowedBreakpoints` is exposed
by the resolver but the device switcher does **not** yet restrict breakpoints.
Page and component both keep desktop/tablet/mobile. Enforcing/hiding
disallowed breakpoints is left to a later phase to avoid churn.

**Unchanged:** public renderer, saved layouts, `WidgetPlacement` /
`GridSectionSettings` / canonical schema, RGL persisted coordinates, page
preview output. Only the editor's transient frame sizing changed.

## 10. X7D — Header activated as the first future kind

Header is now the first activated future design-unit kind. This proves a
future profile can become usable without a new editor, a new layout schema, a
new table, or DB consolidation.

**Profile:** `header` is active. It uses `header-wide-short` canvas, keeps
linked reusable-component insertion disabled (`allowLinkedComponentInsertion:
false`), and limits the palette to `nav`, `image`, `text`, `heading`, and
`button`. Footer, form, and template remain inactive with no active create
preset.

**Backing model:** Header units are stored in the existing
`reusable_components` table with `category: "header"`. Normal reusable
components continue to use their existing categories, usually `general`. No
`design_units` table, migration, package, or page/component consolidation was
added.

**Creation route:** `/admin/components/create?kind=header` creates a draft
reusable component named from `he.admin.designUnits.defaultHeaderName`, writes
`category: "header"`, and seeds a valid default header layout. The default is
one grid section with complete desktop/tablet/mobile placements and one `nav`
widget; it contains no raw RGL `x/y/w/h` fields and no `componentInstance`.

**Editor context:** The existing `/admin/components/[componentId]` route stays
the editor entry point. The component adapter detects `category: "header"` and
feeds the Header profile into the same `DesignUnitVisualEditor`. That changes
only context inputs: header canvas label, `header-wide-short` frame, limited
palette, no page publish/preview/settings controls, no linked-components panel,
and a header-specific save button label. There is no separate Header editor.

**Library UI:** `/admin/design-units` now shows Header as an active create tile
and no longer lists Header in the passive "coming soon" row. Header records
appear in the library as Header / כותרת, with their existing editor link. Footer,
form, template, and project/site remain passive.

**Assignment:** Header creation does not assign the Header globally, create
`scope=all` assignments, replace the live site header, or mutate existing
`site_layout_assignments`. Assignment UI remains deferred; the editor only shows
that assignment is separate/not automatic.

**QA:** Programmatic QA created a scratch Header-equivalent row in
`reusable_components`, verified the `category: "header"` marker, valid layout,
Header profile resolution, limited palette, unchanged `pages.layout` rows,
unchanged real page section counts (`home-draft` 5, `about` 6, `projects` 5,
`contact` 4), and no new `site_layout_assignments`; the QA row was cleaned up.
Public previews for `home-draft`, `about`, `projects`, `contact`, and
`component-instance-scratch` returned HTTP 200. Authenticated Chrome QA was
blocked because the Codex Chrome Extension was not available in the selected
Chrome profile.

## 11. X7E — Header assignment settings MVP

Header assignment is now explicit inside the Header design-unit editor. The
same `/admin/components/[componentId]` editor shell is used; when the component
has `category: "header"`, the right inspector receives a Header-only assignment
panel. Normal reusable components do not receive this panel, and page
SEO/settings remain page-only.

**Creation remains separate from assignment:** `/admin/components/create?kind=header`
still creates a draft Header reusable component only. It does not create a
global assignment, does not create `scope=all`, does not replace the live site
header, and does not mutate real pages.

**Assignment model:** X7E reuses the existing `site_layout_assignments` table
and helpers. No new assignment table, migration, package, resolver, renderer, or
public composition logic was added. The existing resolver continues to compose
assigned `header`/page/`footer` slots and higher priority still wins according
to the documented resolver rules.

**Header-specific API:** `GET/POST /admin/components/[componentId]/assignments`
is intentionally narrower than `/admin/site-layout/assignments`. It validates
that the component exists on `local-site`, has `category: "header"`, and is not
archived. `POST` additionally requires `status: "published"`; draft Headers are
not silently assigned because the public resolver only uses published,
non-archived components. The route forces `slot: "header"` and ignores any
client slot/site id.

**Supported MVP scopes:** creation supports only `page` and `all`. Page scope
uses a real selector from existing admin pages and validates the selected page
belongs to the current local site. All-site scope is available but shown with a
strong warning. Priority defaults to `100`. Existing non-MVP assignments created
through the older generic site-layout route can still be displayed for status,
but the Header panel does not create new `route_base` or `content_type`
assignments.

**UI:** The Header assignment panel lists active assignments for the current
Header with scope/target and priority, provides a deactivate action, and exposes
the create form. `/admin/design-units` Header cards also have a secondary
"assignment" action that opens the same Header editor/panel.

**Assertions and QA:** pure rules assertions cover scope allowlisting, page
target validation, priority defaulting, forced `header` slot, and no client
`site_id` propagation. Source-level route assertions cover Header category,
published-only assignment, archived rejection, and deactivation ownership
checks. Programmatic QA verified Header creation has no automatic assignment,
assignment creation writes only `site_layout_assignments`, deactivation affects
only the target assignment, page layouts and real page section counts are
unchanged, a scratch page-scoped assignment renders in the Header slot and is
deactivated/cleaned up, and public previews continue to return HTTP 200.

## 12. X7E-Fix — Header publish unlocks assignment

X7E intentionally required Header assignments to reference only published,
non-archived Header components. The workflow gap was that saving a Header layout
updates only the source layout/version; it does **not** publish the Header.
Newly created Headers therefore stayed `draft` after save, and assignment
remained correctly blocked.

**Fix:** the Header assignment/settings panel now includes Header lifecycle
status plus an explicit publish action. Draft Headers show a publish-first
explanation and a "Publish Header" action. After publish succeeds, the panel
refreshes local state and the assignment form becomes available. Published
Headers remain editable and savable afterwards.

**Safety retained:** draft Headers still cannot be assigned, archived Headers
cannot be published or assigned from this workflow, and publishing does not
create assignments. Publish and assignment remain separate explicit actions; no
`scope=all` assignment is created automatically.

**Server behavior:** `POST /admin/components/[componentId]/publish` is
Header-only. It validates the component exists on `local-site`, has
`category: "header"`, is not archived, then reuses the existing
`publishReusableComponent` helper to set `status: "published"`. It preserves the
component layout/category and follows the existing helper's no-version-bump
publish behavior. It does not touch `pages.layout` or `site_layout_assignments`.

**Unchanged:** no DB migration, package, new table, public renderer change,
automatic assignment, Footer/Form/Template activation, or separate Header editor.

## 8. How to add a new unit kind later (without a separate editor)

1. Add the kind to `DesignUnitKind` and a `DesignUnitProfile` entry in
   `design-unit-profiles.ts` (canvas, allowed widgets, settings groups, create
   preset). Keep `active: false` until its phase.
2. When activating: implement its create route, then build a **thin adapter**
   (like `VisualPageEditorShell` / `ComponentEditorShell`) that builds the
   `EditorUnitConfig` + capabilities from the profile and renders
   `DesignUnitVisualEditor`. Do **not** create a new editor.
3. Add an active create preset + a real create tile only once the route exists.
4. Add canvas sizing in the canvas layer (X7C) keyed off `canvas`, not per
   adapter.
