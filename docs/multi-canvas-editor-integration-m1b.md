# Multi-canvas Editor Integration — Phase M1b-editor (wired)

**Phase:** M1b-editor · **Date:** 2026-06-13
**Status:** **Wired end-to-end.** Pages can now be edited as multi-canvas documents: add / switch /
duplicate / remove / reorder canvases + pick a flow mode from a bottom **PagesStrip**; the document is
loaded, saved (v1 for single-canvas — **byte-identical** — or v2 for multi), and rendered publicly.

Builds on the pure envelope (`multi-canvas-editor-envelope-m1b.md`) + the render path
(`multi-canvas-render-flow-m1b-m2.md`).

## The wiring (load → edit → save → render)

- **Load** — `/admin/pages/[pageId]/editor` now `normalizeGridDocument(page.layout)` (a v1 layout wraps
  to one canvas). It passes `initialLayout` = the **active (first) canvas** and a new
  `initialDocument` prop through `VisualPageEditorShell` → `DesignUnitVisualEditor` →
  `usePageEditorState`; media/component collectors run over the **flat** (all-canvas) view.
- **Edit** — `usePageEditorState` holds an `EditorDocumentEnvelope`. `history.present` stays the
  **active canvas's** `GridPageLayout`, so the entire existing section/widget/history/inspector
  machinery is untouched. New canvas API: `canvases`, `activeCanvasIndex`, `flowMode`, `switchCanvas`,
  `addCanvas`, `duplicateActiveCanvas`, `removeCanvas`, `moveCanvas`, `setFlowMode`. Each op syncs the
  current layout into the envelope, then resets history to the new active canvas (undo is per-canvas).
- **PagesStrip** (`shell/PagesStrip.tsx`, pages only) — a bottom strip of numbered canvas chips
  (select / move / remove) + add + duplicate + a flow-mode `<select>` (shown for >1 canvas). he.ts
  `fullScreenEditor.pagesStrip`.
- **Save** — `saveDraft` sends `serializeForSave(envelope, present)`: **single-canvas + vertical flow →
  v1 `{version:1,sections}` (byte-identical body to before)**; multi-canvas / non-vertical → the v2
  document. `EditorUnitConfig.buildLayoutBody` now accepts `GridPageLayout | GridDocument` (pages pass
  it straight through; components — always single-canvas — narrow to `.sections`).
- **Persist** — `updatePageLayoutDraft` is now `normalizeGridDocument`-aware: it stores **v1 for
  single-canvas + vertical** (identical to the old `normalizeGridPageLayout` result) and the **v2
  document** otherwise; CardsGrid linked-ref validation runs over the flattened sections of all
  canvases. `publishPage` / duplicate-page are status-only / copy-as-is ⇒ already v2-safe.
- **Public render** — `SiteLayoutComposition`'s page body renders via `GridDocumentRenderer` (M1b).
  `/preview/[slug]` + `/[routeBase]/[entrySlug]` run the binding/listing resolvers + media/component
  collectors over a **flat** view (all canvases' sections — the resolvers map sections 1:1), then
  **redistribute** the patched sections back into the document via
  `redistributeSectionsToDocument(doc, flat.sections)` for render. So **v2 multi-canvas pages fully
  resolve dynamic content** (bindings + listings + media + componentInstances) across every canvas;
  v1 pages render the flat layout directly (unchanged).

## The single-canvas invariant (provably unchanged)

A page with one canvas and vertical flow round-trips through **v1** at every layer — load
(`initialDocument` has one canvas ⇒ `initialLayout` = its sections), save (`serializeForSave` → v1
body), persist (stored `{version:1,sections}` identical to the old normaliser), render (one canvas =
normal body, no full-height chrome). The only visible addition is the **PagesStrip** at the bottom of
the page editor (one chip + add button).

## Validation
tsc ✓, build ✓, full assertion sweep ✓ (incl. `editor-document.assertions.ts` 20, the envelope brain),
Hebrew/RGL scans clean. **No migration, no package, no new widget.**

> **Not assertion-coverable (verify by hand):** the stateful round-trip — add a canvas, edit each,
> switch between them, save, reload, confirm all canvases persist; and that a normal single-canvas page
> still saves + renders identically. The canvas-switch logic + lossless serialization are unit-tested
> in the envelope; the React/DB glue is tsc/build + reasoning only. Also eyeball the PagesStrip layout
> (the canvas is wrapped in a `flex` column with the strip pinned to the bottom).

## Deferred
- Per-canvas settings popover (name/height) in the strip; E4 live thumbnails on chips.
- splitParallel runtime; per-canvas transitions (rest of M2); nested-container id deep remap on
  duplicate.

## Next
Per-canvas resolver support, or the next non-P3 phase in the recommended order.
