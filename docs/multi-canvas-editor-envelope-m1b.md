# Multi-canvas Editor Envelope — Phase M1b-editor (foundation)

**Phase:** M1b-editor (Master Implementation Plan Track M) · **Date:** 2026-06-13
**Status:** **Envelope brain complete + verified.** The pure state model that lets the existing
single-canvas editor edit ONE canvas while the others ride along — including the **lossless
single-canvas save** property. The stateful hook wiring + pages-strip UI + v2 persistence are the
remaining (deliberately separate) integration step.

## Why an envelope (the safe seam)

`usePageEditorState` is built entirely around a single `GridPageLayout` + an undo/redo history
reducer. Rather than refactor all of that to be canvas-aware (high blast-radius on the daily-use
editor), the multi-canvas design keeps the editor editing **one active canvas** as an ordinary
`GridPageLayout` — the entire section/widget/history machinery is untouched — and an **envelope** holds
the other canvases + flow alongside it.

## Shipped — `src/lib/grid-cms/editor-document.ts` (pure)

`EditorDocumentEnvelope = { document: GridDocument; activeIndex }` with:

- `createEnvelope(value)` — persisted v1/v2 → envelope (active clamped).
- `activeLayout(env)` / `activeCanvasId(env)` — the active canvas as a `GridPageLayout`.
- `syncActiveLayout(env, layout)` — write the editor's current layout back into the active canvas.
- `setActiveCanvas(env, layout, i)` — switch active (syncing first), so the other canvases keep their
  edits.
- Envelope canvas ops (each syncs first, then maintains a sensible `activeIndex`): `envAddCanvas`
  (new canvas active), `envDuplicateActiveCanvas` (copy active, with **fresh section/widget ids**),
  `envRemoveCanvas` (never < 1; active clamped), `envMoveCanvas` (moved-active stays active),
  `envUpdateCanvasSettings`, `envSetFlowMode`.
- **`serializeForSave(env, layout)`** — the key property: a **single-canvas + vertical-flow** document
  serializes to **v1 `{ version: 1, sections }`** (byte-identical to the pre-multi-canvas format, so
  existing pages never change shape); multi-canvas or non-vertical flow serializes to the **v2
  `GridDocument`**.
- `envAllSections(env, layout)` — every canvas's sections flattened (for save-time validation passes,
  e.g. CardsGrid linked-ref checks across canvases).

### Validation
`editor-document.assertions.ts` (20): create/active exposure, **lossless single-canvas save**
(round-trips to the exact v1 sections), edits flow through `syncActiveLayout`, add+switch keeps the
other canvas intact, multi-canvas → v2 save (both canvases), duplicate (fresh ids), remove (clamp +
never < 1), move (moved-active stays active), flow (single+horizontal → v2; revert vertical → v1
again), `envAllSections` flatten. tsc ✓, build ✓, full sweep ✓. **No migration, no package, no new
widget, no change to the live editor.**

## Remaining M1b-editor integration (the stateful/server step)

A focused, separate step (only tsc/build + reasoning can verify it — it's React state + DB persistence,
so it warrants care, not a rushed pass):

1. **`usePageEditorState`** — hold an `EditorDocumentEnvelope` (init from `createEnvelope(initialLayout)`);
   the history's `present` stays the **active** `GridPageLayout`. Canvas switch = `setActiveCanvas`
   then `dispatch({type:"reset", layout})` so history never spans a canvas switch. `saveDraft` sends
   `serializeForSave(envelope, present)` (single-canvas ⇒ identical body to today).
2. **Save/publish actions** — `updatePageLayoutDraft` (and publish) currently call
   `normalizeGridPageLayout` (forces v1). Make them `normalizeGridDocument`-aware: store v1 for
   single-canvas (unchanged), v2 for multi; validate CardsGrid refs over `documentToSections`.
3. **`GridVisualEditor`** — render a `PagesStrip` (canvas chips: select/add/duplicate/remove/reorder +
   per-canvas settings + flow-mode picker) driven by the envelope ops; sections rail stays via the
   navigator. he.ts strings for the strip.
4. **Resolvers** — run binding/listing resolution per-canvas once pages can persist v2.
5. **Live thumbnails** (E4) in the strip.

## Next
Wire the integration above (its own careful phase), or continue the recommended order to the next
non-P3 phase.
