# Phase M2 — Viewport-triggered canvas entrances

**Date:** 2026-06-15
**Status:** ✅ Shipped. The canvas-level analog of the M2 section-scene viewport trigger.
**No migration. No package. No new runtime file** (extends the existing `runtime/animations.js`).

---

## What shipped

A multi-canvas document's per-canvas entrance animation (M2: fade / slideUp / slideDown / zoom) can now play
**when the canvas scrolls into view**, not just on page load. This is the natural fit for a tall vertical
multi-canvas document, where lower canvases are off-screen at load and a load-triggered entrance would finish
before the visitor ever sees it.

It **reuses the existing `runtime/animations.js`** (one small new observer; no new runtime file) and keeps the
zero-JS contract: the canvas renders **visible at rest**, and JS off ⇒ it simply stays visible (no class, no
layout shift).

### Model — `document-model.ts`

- `CanvasEntranceTrigger = "load" | "viewport"` + `CANVAS_ENTRANCE_TRIGGERS`; additive
  `CanvasSettings.entranceTrigger?`.
- `normalizeCanvasSettings`: persists `entranceTrigger: "viewport"` **only alongside a chosen `entrance`**
  (load is the default and never stored).
- `getCanvasEntranceClassName(canvas)`: returns the keyframe class for a **load** entrance, and **`undefined`
  for a viewport** entrance (visible at rest; the runtime adds the class on intersection).
- `getCanvasEntranceDataAttributes(canvas)`: `{ "data-canvas-anim": "<entrance>" }` for a viewport entrance.
- `canvasEntranceNeedsRuntime(canvas)` + `documentHasViewportCanvasEntrance(doc)` — the runtime-load gate.

### Render + runtime gate

- `GridDocumentRenderer` spreads `getCanvasEntranceDataAttributes(canvas)` onto each canvas `<section>`.
- The canvas entrance is a **document-level** concern (canvas settings, not in any section), so
  `sectionsNeedAnimationRuntime(allSections)` can't see it. `RuntimeScripts` gained an optional
  `extraAnimation?: boolean` prop; the document renderer passes
  `extraAnimation={documentHasViewportCanvasEntrance(doc)}` to force-load `runtime/animations.js` when (and
  only when) a viewport canvas entrance exists. Documents with only load entrances stay zero-JS.

### Runtime — `public/runtime/animations.js`

New `initCanvas()`: observes `[data-canvas-anim]`, and on scroll-in adds
`vc-canvas-enter vc-canvas-enter-<entrance>` (once, then unobserves + drops the attribute). No
IntersectionObserver ⇒ it plays immediately for all. The CSS classes already existed (M2 load entrances), so
no stylesheet change beyond a comment; `prefers-reduced-motion` neutralises the keyframe as before.

### Authoring

`PagesStrip`'s per-canvas settings popover gains a **trigger select** (load / viewport), shown only when an
entrance is chosen. The chip carries `entranceTrigger` (mapped in `usePageEditorState`); `he.ts`
`pagesStrip.entranceTrigger` / `.entranceTriggerLoad` / `.entranceTriggerViewport`.

## Verification

- `document-model.assertions.ts`: trigger persist-with-entrance / drop-without-entrance / drop-redundant-load;
  viewport → no class + `data-canvas-anim`; load → class + no data attr; `canvasEntranceNeedsRuntime`
  (viewport/load/none); `documentHasViewportCanvasEntrance` scans all canvases.
- `document-render.assertions.ts`: a viewport canvas entrance renders **no keyframe class at rest**, emits
  `data-canvas-anim`, and **force-loads `/runtime/animations.js`**; a load entrance loads no runtime; the
  runtime exposes `initCanvas` + `data-canvas-anim` + `vc-canvas-enter`.
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Deferred (the rest of the M2 canvas stretch)

- **Crossfade transitions** between canvases (background/image), and split-mode independent scroll rates
  (splitParallel parallax) — separate behaviours.

## Hand-check

The pure model, render emit, runtime gate and runtime/CSS contracts are asserted. The actual scroll-in reveal
of a lower canvas on a real published multi-canvas document is the owner hand-check (needs a browser + scroll).
