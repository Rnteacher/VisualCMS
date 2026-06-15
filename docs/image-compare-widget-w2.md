# Image Comparison Slider — Phase W2

**Phase:** W2 · **Date:** 2026-06-13 · **Status:** Complete.

New `imageCompare` leaf widget — a before/after image slider with a draggable divider. SSR renders a
**static split** at the authored position; `runtime/compare.js` (gated) makes the divider draggable.
**JS-off ⇒ the static split** (still a usable comparison).

## Design
Both images are full-width and overlaid; the BEFORE image is clipped on the right via
`clip-path: inset(0 calc(100% - var(--vc-pos)) 0 0)`, and the handle sits at `left: var(--vc-pos)`.
The runtime updates the single `--vc-pos` CSS variable on pointer drag — so any position renders with
pure CSS and the runtime is tiny + dependency-free (pointer events cover mouse + touch).

## Shipped
- **`imagecompare-utils.ts`** (pure) — `safeImageUrl` (relative/http(s) allowlist),
  `clampComparePosition` [0,100], `normalizeImageCompareProps`, `setImageCompareOption`,
  `imageCompareReady` (both images), `sectionsNeedCompareRuntime` (gate).
- **Schema** — `ImageCompareWidgetProps { beforeUrl?, afterUrl?, beforeLabel?, afterLabel?,
  startPosition? }`; union + `WidgetPropsMap`.
- **Render** — `ImageCompareWidget` (after img + clipped before img + handle/grip + labels);
  `WidgetRenderer` case; registry; `WidgetPartialProps`.
- **Runtime** — `public/runtime/compare.js`; gated in `RuntimeScripts.computeRuntimeNeeds` (added
  `compare`) so it loads only when a ready imageCompare widget is on the page.
- **CSS** — `globals.css` `.vc-compare-before` clip + `.vc-compare-handle`/`.vc-compare-grip`.
- **Authoring** — `ImageCompareContentEditor` (before/after URL, labels, start-position slider);
  palette **media** group + icon; `SectionEditorPanel` label; `he.ts`.

### Validation
`imagecompare.assertions.ts` (18): model (url allowlist, clamp, normalize, setOption, ready),
runtime gate, registry, render (both images, clip class + handle, `--vc-pos`, `data-compare`, labels,
no inline `<script>`, no RGL, missing-image→nothing), runtime file (import-free, sets `--vc-pos`,
targets `[data-compare]`), CSS present. Widget count **43 → 44**. tsc ✓, build ✓, full sweep ✓,
Hebrew/RGL clean. **No migration, no package.**

## Deferred
Media-asset picker for the images (URL-only MVP); vertical orientation.
