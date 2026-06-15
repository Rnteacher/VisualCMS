# Phase M3 — Mouse-parallax (`runtime/mousefx.js`)

**Date:** 2026-06-15
**Status:** ✅ Shipped. The first of the M3 "mousefx" stretch goals (the keyframe timeline + follow/avoid behaviours remain deferred).
**No migration. No package.**

---

## What shipped

A per-widget **mouse-parallax** effect: the widget translates by a fraction of the pointer's offset from the
viewport centre — the subtle "the foreground follows the mouse" hero effect. It's a **pure enhancement** that
reuses the existing per-widget `WidgetAnimation` model and the renderer's data-attribute pipeline, with **one
small new vanilla runtime** (`runtime/mousefx.js`) loaded only when a parallax widget is present.

### Safe by construction (the project's animation contract)

- The element renders **at rest** (no transform) — JS off / no fine pointer / reduced-motion ⇒ it sits exactly
  where it rendered. **No layout shift** (it only ever sets `translate`, not size/position).
- It uses the **independent CSS `translate` property** (not `transform`), so the parallax **composes with —
  and never fights — an entrance keyframe's `transform`**.
- The runtime **no-ops** under `prefers-reduced-motion: reduce` or when there is no `(pointer: fine)` (touch),
  and the stylesheet also forces `translate: none` under reduced-motion as a belt-and-braces guard.

### Model — `animation.ts`

- `ParallaxDepth = "subtle" | "medium" | "strong"`; `WidgetParallax = { depth }`; additive
  `WidgetAnimation.parallax?`.
- `PARALLAX_DEPTHS` + `PARALLAX_DEPTH_PX` (bounded max travel: subtle 6 / medium 14 / strong 26 px).
- `normalizeWidgetAnimation` / `validateWidgetAnimation` extended (drop/reject invalid depth + unknown keys; a
  parallax-only animation is retained).
- Emitters: `hasMouseParallax`, `getMouseParallaxClassName` (`"vc-mousefx"`),
  `getMouseParallaxDataAttributes` (`data-mousefx="<maxPx>"`), and the deep-scan
  `sectionsNeedMousefxRuntime` (walks nested container panels / cardsGrid cards).

### Render + runtime gate

- `WidgetRenderer` appends the `vc-mousefx` class + `data-mousefx` attribute to the widget wrapper (alongside
  the existing entrance/exit/hover emitters; parallax is preserved through the scene `entranceOverride` merge).
- `RuntimeScripts.computeRuntimeNeeds` gains `mousefx: sectionsNeedMousefxRuntime(sections)` → injects
  `runtime/mousefx.js` **only** when a parallax widget exists. Pages without parallax ship **zero** mousefx JS.

### Runtime — `public/runtime/mousefx.js`

Vanilla IIFE, zero deps. Bails on reduced-motion / coarse pointer / no targets. On `mousemove` (rAF-throttled,
passive listener) it computes the pointer offset from centre normalised to `[-1, 1]` per axis and sets each
target's `--mfx-x` / `--mfx-y` to `offset * maxPx` (maxPx from `data-mousefx`, hard-ceiled at 200). The
`.vc-mousefx` class consumes those vars via `translate` with a short ease-out transition.

### CSS — `globals.css`

`.vc-mousefx { translate: var(--mfx-x,0) var(--mfx-y,0); transition: translate 120ms ease-out; will-change:
translate; }` + a `prefers-reduced-motion` override forcing `translate: none`.

### Authoring

`WidgetAdvancedControls` (the B2 Animation group) gains a **parallax depth select** (None / subtle / medium /
strong); the existing animation handlers were threaded to preserve `parallax` across hover/exit/entrance edits.
`he.ts`: `animationParallaxLabel` / `animationParallaxNone` / `animationParallaxDepths.{subtle,medium,strong}`.

## Verification

- `animation.assertions.ts` extended (+~20): normalize/validate (depth drop/reject, unknown-key reject,
  non-object reject, parallax-only retained, survives alongside entrance+hover); emitters (class, bounded
  `data-mousefx`, monotonic travel, no-parallax→nothing, `hasMouseParallax`); **runtime gate** (top-level +
  nested needs-runtime, no-parallax→zero-JS, empty→false); and the **runtime/CSS contracts** (mousefx.js
  guards reduced-motion + fine pointer, reads `data-mousefx`, drives `--mfx-x/--mfx-y`, rAF-throttles;
  `.vc-mousefx` uses the independent `translate`; reduced-motion override present).
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Deferred (the rest of the M3 stretch)

- A minimal **keyframe timeline** (per-widget enter/exit/move offsets at times → compiled to CSS keyframes at
  publish).
- **Follow / avoid** mouse behaviours and **scroll-driven parallax** (independent per-column scroll rates in
  splitParallel canvases) — separate behaviours from this pointer-follow effect.

## Hand-check

The pure model, emitters, runtime gate and the runtime/CSS contracts are fully asserted. The actual visual
pointer-follow on a real published page (and that it composes cleanly with an entrance animation on the same
widget) is the owner hand-check — it requires a real mouse + a browser.
