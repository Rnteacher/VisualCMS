# Phase M2 — Canvas background crossfade

**Date:** 2026-06-15
**Status:** ✅ Shipped (opt-in, additive). Clears the deferred "bg/image **crossfade transitions**" M2 item.
**No migration. No package.**

---

## What shipped

A multi-canvas document can opt into a **background crossfade**: a fixed two-layer stage behind the content
smoothly crossfades (colour **or** image) to whichever canvas dominates the viewport as you scroll — the
"cinematic scrolling backdrop" pattern. Opt-in and **purely additive**: absent ⇒ each canvas keeps its own
background (current behaviour).

### Degradation contract (why it's safe)

The per-canvas backgrounds are **still SSR'd** as inline styles. The fixed stage is rendered but **inert**
until `runtime/bg-crossfade.js` sets `data-bg-crossfade-active` on the document — only then does the
stylesheet transparent-out the per-canvas backgrounds and reveal the stage. So:

- **JS off** ⇒ stage never activates ⇒ per-canvas backgrounds show exactly as before. No layout shift.
- **`prefers-reduced-motion`** ⇒ the runtime returns immediately (same as JS off).
- **No IntersectionObserver** ⇒ the stage stays on the first canvas's background (still readable).

### Model — `document-model.ts`

- `DocumentBackgroundTransition = "crossfade"` + `DOCUMENT_BACKGROUND_TRANSITIONS`; additive
  `GridDocument.backgroundTransition?` (only "crossfade" persisted).
- `normalizeGridDocument` reads/preserves it; **both** `setDocumentFlowMode` and the new
  `setDocumentBackgroundTransition` preserve the sibling field (flow ⇄ transition coexist).
- Queries: `getDocumentBackgroundTransition`, `documentNeedsBgCrossfadeRuntime` (crossfade **and**
  multi-canvas), and `getCanvasBackgroundData(canvas)` → `data-canvas-bg-color` / `data-canvas-bg-image` for
  the runtime.

### Render — `GridDocumentRenderer.tsx`

When `documentNeedsBgCrossfadeRuntime(doc)`: the document gets `data-bg-crossfade`, a fixed
`.grid-cms-bg-stage` with two `.grid-cms-bg-layer`s is rendered, each canvas section carries its
`data-canvas-bg-*`, and `runtime/bg-crossfade.js` is injected. Otherwise **nothing** extra renders (zero
overhead for non-crossfade documents).

### Runtime — `public/runtime/bg-crossfade.js`

Vanilla IIFE, zero deps. Bails on reduced-motion. Activates (sets `data-bg-crossfade-active`), seeds the front
layer with canvas 0's background, then an IntersectionObserver (multi-threshold) tracks the most-visible
canvas and **alternates the two layers' opacity** to crossfade to its background (colour + image both fade via
opacity — the robust two-layer technique, not a non-animatable `background-image` transition).

### CSS — `globals.css`

`.grid-cms-bg-stage` (fixed, behind, `pointer-events:none`) + `.grid-cms-bg-layer` (absolute, `opacity`
transition 600ms). The activation rule `.grid-cms-document[data-bg-crossfade-active] > .grid-cms-canvas`
transparents the per-canvas inline backgrounds (`!important` beats inline) and lifts canvas content above the
stage. A reduced-motion guard kills the layer transition.

### Authoring

`PagesStrip` gains a document-level **background-transition** select (None / crossfade), multi-canvas only,
wired through `usePageEditorState` → `envSetBackgroundTransition` → `setDocumentBackgroundTransition`. `he.ts`
`pagesStrip.bgTransition` / `.bgTransitionNone` / `.bgTransitions.crossfade`.

## Verification

- `document-model.assertions.ts`: default none; normalize persist/drop; set/clear; **flow ⇄ transition
  coexist** (each setter preserves the other, incl. flow→vertical keeping the crossfade);
  `documentNeedsBgCrossfadeRuntime` (crossfade+multi vs single/none); `getCanvasBackgroundData` color/image.
- `document-render.assertions.ts`: crossfade document emits `data-bg-crossfade`, the two-layer stage, per-canvas
  bg data, and force-loads `bg-crossfade.js`; a non-crossfade document emits **none** of it; the runtime is
  import-free with the reduced-motion guard + activation flag; the stylesheet transparents canvas bgs only
  under `[data-bg-crossfade-active]`.
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Deferred (rest of the M2/M3 stretch)

- splitParallel **independent scroll rates** (scroll-driven parallax); split-mode editor (side-by-side ratio
  divider); a keyframe timeline (M3).

## Hand-check

The pure model, render emit, runtime gate and the runtime/CSS contracts are asserted. The actual scroll-driven
crossfade (two canvases with different backgrounds, JS-on vs JS-off vs reduced-motion) is the owner hand-check
— it needs a browser + scroll.
