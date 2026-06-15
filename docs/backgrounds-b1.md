# Backgrounds — Phase B1

**Phase:** B1 (Master Implementation Plan Track B) · **Date:** 2026-06-12
**Status:** **B1a (gradient backgrounds) complete.** Image / video / animated-gradient and section+canvas backgrounds deferred (rationale below).

B1 extends `DesignStyle.background` (solid color already existed) with richer
background types. B1a ships the **gradient** type — pure CSS, SSR, zero client JS —
for any widget that exposes box styling.

## B1a — gradient backgrounds ✅ (shipped)

- **Schema (`design-style.ts`)** — additive `DesignStyle.background.gradient?:
  DesignGradient` (`{ type:"linear", angle:0–360, stops: DesignGradientStop[] }`),
  each stop a shared `DesignColorValue` (custom hex or theme token) + optional
  `position` 0–100. New `DESIGN_GRADIENT_*` bounds. `normalizeGradient`
  (linear-only; angle clamped, 2–3 valid stops required else dropped; 4th stop
  trimmed; colourless stop dropped) wired into `normalizeBackground`;
  `validateGradient` (type/angle/stop-count/stop-color-required/position) wired
  into `validateBackground` with `"gradient"` as a known key.
- **Emitter (`widget-style.ts`)** — pure `buildGradientCss(gradient)` →
  `linear-gradient(<angle>deg, <stops>)`, each stop colour resolved through
  `resolveDesignColor` (custom hex or `var(--cms-color-*)` — **never raw input**).
  `getWidgetInlineStyle` adds `backgroundImage` over the solid `backgroundColor`.
- **Editor control (`WidgetDesignControls`, Design tab)** — a "Gradient" group:
  enable toggle + start/end `ColorControl`s + a bounded angle input. Merges within
  `background` (a gradient no longer drops the solid colour and vice-versa, via the
  new `commitBackgroundPatch`). Strings in `he.ts`.
- **Parity is structural:** `getWidgetInlineStyle` is the SAME emitter called by
  both the public `WidgetRenderer` and the editor `GridVisualSectionEditor`, so a
  gradient renders identically editor=public by construction.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `gradient-style` 17: CSS emitter,
token/hex/position handling, normalize drop/clamp rules, validator rejections),
Hebrew/RGL/package/migration scans clean. **No migration, no package.**

**Live browser QA (authenticated):** in the editor, selecting a widget → Design tab →
enabling the gradient applied `linear-gradient(135deg, rgb(99,102,241),
rgb(168,85,247))` to the canvas widget — the full pipeline (control → style state →
emitter → applied inline style) verified end-to-end in the real DOM. Reverted after.

## Deferred (B1b+)

- **Section + canvas (page) gradients.** Sections use a token background system
  (`GridSectionSettings.background`), not `DesignStyle`; giving sections a style
  background (or extending the section settings) is a separate, larger change.
- **Image backgrounds** (mediaAssetId + fit/position/repeat + overlay) — needs media
  resolution + a layered DOM for the overlay.
- **Video backgrounds** (muted looped `<video>` layer, poster, lazy `preload="metadata"`)
  — the most complex; changes the renderer DOM structure.
- **Animated gradient** (curated keyframe skins) — needs platform CSS keyframes +
  `prefers-reduced-motion` handling; pairs naturally with the B2 animation pass.
- **3-stop authoring UI.** The data model + emitter already handle 3 stops; the
  inspector currently authors 2 (start/end). A 3rd-stop control is a small follow-up.

## Update — B1b backgrounds shipped (2026-06-14)

The deferred B1 background types landed:

- **Section background image** — `GridSectionSettings.backgroundImage` + `backgroundOverlay`
  (`section-background-image-b1.md`).
- **Section background video** — `GridSectionSettings.backgroundVideo` (native muted/loop autoplay,
  poster = `backgroundImage`, reduced-motion hides it) (`section-background-image-b1.md`).
- **Animated gradient** — `DesignGradient.animated?` → `.vc-gradient-animated` (CSS `background-position`
  pan via `@keyframes vc-gradient-pan`; the gradient stays the inline `background-image`). **Zero-JS,
  reduced-motion-safe** (`prefers-reduced-motion` → `animation:none; background-size:auto`). Design-tab
  "animate" checkbox; `gradient-style.assertions.ts` extended.

**B1 media backgrounds are now complete** (solid + gradient + animated gradient + section image + section
video). Minor remainders: a per-*section* gradient background (sections support token/image/video), and a
3-stop authoring control (the model already supports 3 stops).

## Next (original)
Per the recommended order, **B2 (animation system)** follows; the deferred B1 types
(image/video/animated) can land as B1b alongside or before it.
