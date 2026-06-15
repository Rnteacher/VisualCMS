# Multi-canvas Render + Page Flow Modes — Phases M1b & M2

**Phases:** M1b (multi-canvas public render) + M2 (page flow modes) · **Date:** 2026-06-13
**Status:** **Render + flow core complete.** `GridDocumentRenderer` renders v2 documents as full-height
canvas segments with a **single** runtime pass; flow modes (`vertical` CSS-snap, `horizontal` runtime)
ship; `splitParallel` is accepted but degrades to vertical for now. **Pages-strip editor UI + live page
wiring remain (M1b-editor / M2-editor).**

Builds directly on the M1 document model (`document-model-v2-m1.md`).

## M1b — multi-canvas public render

- **`RuntimeScripts` extraction.** The gated public-runtime `<script>` block moved out of
  `GridPageRenderer` into a shared `RuntimeScripts` component (`computeRuntimeNeeds` + the tags).
  `GridPageRenderer` gained a `suppressRuntimeScripts?` prop (**default false** ⇒ existing behaviour is
  byte-identical, verified by the full sweep + build).
- **`GridDocumentRenderer`.** Renders a normalized v2 document: each canvas is a
  `<section data-canvas data-canvas-index class="grid-cms-canvas">` rendered through the existing
  `GridPageRenderer` with runtimes **suppressed**; the document then injects the runtimes **ONCE** over
  *all* canvases' sections. This is the key correctness win — two countdowns/forms/carousels across
  separate canvases yield exactly **one** runtime `<script>`, not one per canvas (asserted).
- **Single-canvas = normal page body.** A single-canvas document renders one segment with **no
  full-height chrome** and no `data-multi-canvas`, so a v1 layout wrapped to one canvas looks like
  today. Multi-canvas segments get `min-height` from `resolveCanvasSegmentStyle` (full-height, or the
  fixed px).

## M2 — page flow modes

- **Model.** `GridDocument.flow?: { mode: "vertical" | "horizontal" | "splitParallel" }` (additive;
  absent ⇒ vertical). `normalizeFlowMode`, `getDocumentFlowMode`, `documentNeedsScrollModesRuntime`
  (non-vertical only), `setDocumentFlowMode` (setting `vertical` drops the flow object to keep v1 wraps
  clean). Flow survives the canvas ops.
- **Render.** The document wrapper carries `data-flow-mode` + `grid-cms-flow-<mode>`.
  `runtime/scroll-modes.js` is injected **only** for non-vertical modes.
- **Degradation is the invariant.** SSR markup is **always a vertical stack** of full-height segments,
  so **JS-off (and `prefers-reduced-motion`) leave a readable top-to-bottom document.** Modes are
  progressive enhancements layered on by the runtime — which engages by setting `data-flow-active`
  (CSS keys off it).
  - **vertical** (default): pure-CSS `scroll-snap` between full-height canvases — **zero JS**.
  - **horizontal**: `runtime/scroll-modes.js` opts the document into a flex row and maps vertical wheel
    → horizontal scroll (reduced-motion early-return).
  - **splitParallel**: `runtime/scroll-modes.js` lays the canvases in a 2-column grid (even source-index =
    left, odd = right) AND (✅ 2026-06-15) gives the **right column a bounded independent scroll rate** — a
    small CLAMPED upward parallax (`SPLIT_MAX=40px`, `SPLIT_RATE=0.06`, rAF-throttled, `translate3d`).
    **Safe by construction:** upward-only + clamped ⇒ no top gap, no unbounded drift (saturates after
    ~`MAX/RATE` px); mobile (≤640px, single column) and reduced-motion/JS-off ⇒ synced scroll. The actual
    visual smoothness is the owner hand-check.
    - **Authorable split ratio (✅ 2026-06-15).** `DocumentFlow.splitRatio?` (left-column %, clamped 30–70,
      default 50, persisted only when ≠ 50). The renderer emits a `--cms-split-cols` CSS var (e.g.
      `60fr 40fr`) consumed by `grid-template-columns: var(--cms-split-cols, 1fr 1fr)` — inert until the
      runtime activates the grid, default falls back to even. `PagesStrip` ratio dropdown (splitParallel only)
      → `setDocumentSplitRatio` (no-op off splitParallel; preserves a sibling background transition). The
      **draggable divider** remains deferred; the discrete ratio is the shipped slice.
- **CSS** (`globals.css`): `.grid-cms-canvas`, `.grid-cms-flow-vertical[data-multi-canvas]` snap,
  `.grid-cms-flow-horizontal[data-flow-active]` row, reduced-motion guard.

### Validation
`document-model.assertions.ts` extended (+10 flow: mode default/keep, vertical-dropped,
runtime-gate-non-vertical, set-then-revert drops flow, flow survives ops) — now 42.
New `document-render.assertions.ts` (23): v1-wrap single segment (no `data-multi-canvas`, no forced
100vh), multi-canvas (segments in order, full-height, indices), **single runtime pass** (two countdowns
→ one script), flow modes (data-attr + class + scroll-modes gate + **SSR stays a vertical stack**),
empty→nothing, no raw RGL; runtime import-free + reduced-motion + `data-flow-active`; CSS present.
tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No migration, no package, no new widget.**
`GridPageRenderer`'s existing callers are unchanged (default `suppressRuntimeScripts=false`).

## Live page render wired (M1b, 2026-06-13)
`SiteLayoutComposition`'s **page body** now renders through `GridDocumentRenderer` (instead of
`GridPageRenderer` directly). Both public pages (`/preview/[slug]`, `/[routeBase]/[entrySlug]`) feed it
through `SiteLayoutComposition`, so this covers them in one place. A **v1 layout normalises to a single
canvas** → no `data-multi-canvas`, no full-height chrome, inner `grid-cms-page` preserved, content +
runtime scripts unchanged (asserted in `site-layout-document.assertions.ts`); a **v2 document** renders
its canvases as full-height segments. The header/footer slots still render via `GridPageRenderer`
(single-canvas chrome). *Note:* the binding + listing resolvers run on the v1 `{sections}` layout
**before** composition; when the editor begins persisting v2 documents (below), those resolvers will need
to run per-canvas.

## Deferred (M1b-editor)
- **Pages-strip editor UI** (add/duplicate/reorder/delete canvas, per-canvas settings popover, flow-mode
  picker, live thumbnails) + **storage save/load as v2** — the deep part: `usePageEditorState` is built
  around a single `GridPageLayout` + history, so canvas editing needs a split/assemble seam (edit the
  ACTIVE canvas as today; hold the other canvases + flow alongside; reassemble the `GridDocument` on
  save). Until then the render path is live but nothing persists v2, so every page stays single-canvas.
- **splitParallel** runtime (independent column scroll rates); **per-canvas transitions** (bg/image
  crossfade, enter/exit B2 presets, snap, side page numbers) — the rest of M2.
- Nested-container id deep remap on canvas duplicate (M1); per-canvas binding/listing resolution.

## Next
Wire the editor (M1b-editor: pages strip + flow picker) + live multi-canvas page render, or continue the
recommended order to the next non-P3 phase (S1, or the H2 unit-panel mega).
