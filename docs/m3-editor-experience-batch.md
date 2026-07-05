# Milestone 3 — Editor experience batch (E5 remainder, E3, C2 authoring)

**Date:** 2026-06-15
**Status:** ● Items 9, 10, 11 complete. **No package, no migration.**

Completes Milestone 3: the rest of E5 direct manipulation (context menu + image drop/paste), the E3 zoom
engine, and C2 overlay authoring. Same standard split throughout — a pure, asserted core per feature + a thin,
owner-verified client shell — and every editor mutation is a **section-local transform via `onSectionChange`**, so
no parent prop-threading was needed and the RGL-only-file constraint is preserved.

---

## #9 E5 direct manipulation (remainder)

### Canvas context menu
Right-click a widget → a menu at the cursor with edit-text (text widgets) / duplicate / overlay authoring /
delete, grouped with separators. Closes on outside-click / Escape / scroll.
- **Pure** [`editor-context-menu.ts`]: `getWidgetContextMenu(widgetType, isOverlay)` composes the inline-text +
  overlay capabilities into a grouped item list (asserted 13×).
- **Shell** [`WidgetContextMenu.tsx`] + wiring in `GridVisualSectionEditor.tsx` (`onContextMenu` → open;
  `runContextAction` dispatches each action to its transform).

### Image drop / paste
Drop an image file onto a section → it uploads via the existing owner-gated `/admin/media/upload` route and an
`image` widget referencing the registered asset is inserted. Upload status / failure surface inline; a failure
never throws or loses anything.
- **Pure** [`editor-image-drop.ts`]: `isAcceptedImageFile` / `pickImageFile` (MIME + size bound matching the
  upload route) and `insertImageWidgetIntoSection` (reuses the canonical `addWidgetToSection` placement logic,
  then patches the image props) — asserted 16×.
- **Shell**: file-drop branch added to the section editor's existing drop handler (palette/component drops
  unaffected); `uploadAndInsertImage` does the fetch + insert.
- **Owner-gated**: the actual binary upload requires Google Drive env (same as all media upload); the in-repo
  core (validation + section insert) is fully asserted.

## #10 E3 zoom engine
Zoom is now **continuous** (integer percent, 25–200, 10-step) instead of the old discrete 100/75/50. −/+ step,
clicking the **%** resets to 100, bounds disable the buttons. Scale is applied as before (`scale()` on the canvas
column); editing remains most precise at 100%.
- **Pure** [`editor-zoom.ts`]: `clampZoom` / `zoomIn` / `zoomOut` / `canZoomIn` / `canZoomOut` / `computeFitZoom`
  (fit-to-width, never upscales) / `zoomScale` / `formatZoom` — asserted 14×.
- **Wiring**: `EditorZoom` widened to `number`; controls in `EditorTopBar.tsx`; scale + labels in
  `GridVisualEditor.tsx`.

## #11 C2 overlay authoring
Authoring over the shipped C2 overlay foundation, surfaced through the context menu: **make overlay** / **detach**
(return to flow) and **bring forward** / **send backward** (stacking z-index).
- **Pure** [`editor-overlay-ops.ts`]: `setWidgetOverlay` (toggles `layer:"overlay"` across all breakpoints, strips
  anchor metadata on detach), `isWidgetOverlay`, `setWidgetZIndex` / `nudgeWidgetZIndex(InSection)` (clamped to
  the validated −10..100, built on `OVERLAY_BASE_Z_INDEX`) — asserted 23×. Renderer output unchanged (it reads the
  resolved cell + z-index; pure CSS, no client JS).

## Verification
- 4 new assertion suites — `editor-zoom` (14), `editor-overlay-ops` (23), `editor-context-menu` (13),
  `editor-image-drop` (16).
- Full sweep **124 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no new package/migration.

## Owner hand-check (visual)
The action/value contracts are asserted; the live-editor feel — context-menu placement, right-click vs select,
drag-an-image-in, zoom stepping/reset, overlay stacking — is owner-verified. The image upload needs Drive env to
exercise end-to-end.
