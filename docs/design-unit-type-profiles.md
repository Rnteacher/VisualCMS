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
