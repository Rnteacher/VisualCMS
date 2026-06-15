# Overlay Layer & Stacking — Phase C2

**Phase:** C2 (Master Implementation Plan Track C) · **Date:** 2026-06-12
**Status:** **C2-foundation complete** (schema + public renderer + pure helpers + assertions). **C2-editor deferred** — the Ctrl-drag / context-menu authoring UI (design + rationale below).

The plan's C2 ("overlay layer / attachments / z-index") spans a data-model +
public-renderer contract and a sizeable editor-authoring interaction of very
different risk and testability. As with C1 (split into C1a/C1b), the investigation
split it cleanly.

## The model (the key design decision)

An **overlay** widget is an ordinary grid placement tagged `layer: "overlay"`
whose `col`/`row`/`colSpan`/`rowSpan` hold the **already-resolved cell**, plus
attachment metadata (`anchorWidgetId`, `offsetX`, `offsetY`).

Why store the resolved cell rather than resolve from the anchor at render time:

- **CSS grid already stacks overlapping cells.** Two items in the same/overlapping
  `gridColumn`/`gridRow` coexist; `z-index` orders them. So an overlay needs only
  a cell + a z-index — **no absolute positioning, no anchor lookup, no client JS**
  in the public renderer. It stays pure HTML/CSS.
- **Robust against anchor deletion.** The cell is self-contained, so deleting the
  anchor can never orphan or mis-position the rendered overlay. The anchor link is
  pure *editor* semantics (keep the overlay following its anchor; support detach).
- **Responsive for free.** The overlay's cell is stored per breakpoint in
  `layouts`, exactly like every other placement — the editor recomputes it from
  `anchor + offset` whenever the anchor moves; the renderer just reads it.

## C2-foundation ✅ (shipped)

1. **Schema (`schema.ts`)** — additive, optional fields on `WidgetPlacement`:
   `layer?: "flow" | "overlay"` (absent ⇒ flow, legacy unchanged), plus overlay-only
   `anchorWidgetId?`, `offsetX?`, `offsetY?`. New `WidgetLayer` type.
2. **Pure helpers (`overlay-placement.ts`)** — shared by renderer + (future) editor:
   - `OVERLAY_BASE_Z_INDEX = 10` — overlays sit above flow (auto/0) by default,
     well inside the validated `advanced.stacking.zIndex` bound (−10..100).
   - `isOverlayPlacement(p)`.
   - `resolveWidgetZIndex(p, advanced)` — overlays always get a z-index (authored
     value or the base); flow items get one **only** when authored, so default/legacy
     output emits no `z-index` at all.
   - `resolveOverlayCell(anchor, offsetX, offsetY, cols, colSpan)` — clamped
     anchor→cell math (mirrors `editor-drop.pointToGridCell`'s clamping); the
     editor's contract for (re)computing an overlay's stored cell.
3. **Public renderer (`SectionRenderer.getPlacementStyle`)** — emits `zIndex` via
   `resolveWidgetZIndex`. This also makes the long-dormant
   `advanced.stacking.zIndex` field **live** for the first time (previously a
   validated no-op). No existing layout carries `layer:"overlay"` or a stacking
   z-index, so **output is byte-identical** for all current content.
4. **Assertions (`overlay-placement.assertions.ts`)** — 18 checks: overlay detection,
   z-index resolution (overlay base, authored override, `0`/negative honoured, flow
   none), and anchor→cell clamping (offsets, edge clamp, full-width, mobile 4-col).

### C2-foundation validation
tsc ✓, build ✓, all assertion suites ✓ (new `overlay-placement`), Hebrew clean,
RGL boundary clean (pure helper never imports the grid library), package/migration
clean. **No schema migration** (additive optional fields), **no new package**.

## C2-editor ⏸ DEFERRED

The authoring half: **Ctrl-drag** (from the palette or an existing canvas widget)
attaches a new/selected widget as an overlay to the widget under the cursor; a
context menu provides z-order actions (writes `advanced.stacking.zIndex`) and
**detach** (clears the overlay fields, reinserting into flow).

**Why deferred (not rushed into this phase):**
- It requires **excluding overlay items from the grid library's managed flow** in
  the editor (otherwise the compactor pushes them into non-overlapping cells,
  defeating the overlap). That is a non-trivial change to `GridVisualSectionEditor`
  and the RGL adapter — it deserves a focused, dedicated pass.
- Its core gesture (**Ctrl-drag**, like plain drag) is **not verifiable** through
  the browser-automation tooling (HTML5 DnD does not respond to synthetic mouse
  drags — confirmed in C1a QA). Shipping the riskiest part unverifiable, bolted to
  a large editor change, is exactly what this split avoids.

The foundation above is the **contract** C2-editor satisfies: it writes
`layer:"overlay"` + `anchorWidgetId`/`offset*` and keeps `col`/`row` in sync via
`resolveOverlayCell`; the renderer already honours the result. Anchor-delete cascade
(re-flow or delete attached overlays) is an editor-side rule handled there too.

### Design for C2-editor (for the dedicated pass)
1. **RGL exclusion:** partition a section's placements into flow vs overlay before
   building the RGL layout; feed RGL only the flow items. Render overlay items as
   their own absolutely/overlapping editor layer driven by the same stored cells.
2. **Attach (Ctrl-drag):** on drop with the modifier, set `layer:"overlay"`,
   `anchorWidgetId` = widget under the cursor, `offsetX/offsetY` = dropped cell −
   anchor cell; store the resolved cell via `resolveOverlayCell`.
3. **Re-anchor on anchor move:** when an anchor flow widget moves (drag/resize/
   breakpoint), recompute each attached overlay's cell from `anchor + offset`.
4. **Context menu:** bring-forward / send-back (bounded `advanced.stacking.zIndex`)
   and **detach** (delete `layer`/`anchorWidgetId`/`offset*` → back to flow).
5. **Cascade:** deleting an anchor either detaches its overlays to flow or deletes
   them (recommend detach-to-flow — least destructive).

## Next
Per the recommended order, **C3** is next. C2-editor remains available as a
dedicated, focused pass when overlay authoring is prioritised (ideally alongside a
real input path that the browser tooling — or a manual check — can exercise).
