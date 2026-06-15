# Animation System — Phase B2

**Phase:** B2 (Master Implementation Plan Track B) · **Date:** 2026-06-12
**Status:** **B2a (load-triggered CSS entrance) + B2b (viewport trigger + JS runtime) complete.** Click/time triggers, exit/hover, and editor replay remain (rationale below).

B2 adds entrance/exit/hover animations. B2a ships the **entrance** animation on a
**load** trigger — pure CSS, **zero client JS**, a11y- and CLS-safe — for any widget
that the public renderer wraps.

## B2a — load-triggered entrance animations ✅ (shipped)

A curated keyframe plays once when the widget first renders on the public page.

- **Pure model + emitter (`animation.ts`)** — `WidgetAnimation.entrance?:
  { presetId, duration?, delay?, easing? }`; 7 presets (`fadeIn`, `slideUp/Down/Left/Right`,
  `zoomIn`, `blurIn`); bounded duration (100–3000ms) / delay (0–3000ms) / easing.
  `normalizeWidgetAnimation` (unknown preset ⇒ dropped, fail-safe), `validateWidgetAnimation`,
  and the emitters `getEntranceAnimationClassName` (`vc-anim vc-anim-<id>`) +
  `getEntranceAnimationStyle` (inline duration/delay/easing).
- **Schema** — additive `WidgetInstance.animation?`. Normalized alongside style/advanced
  in `validate.ts`.
- **CSS (`globals.css`)** — `.vc-anim` + per-preset keyframes + a
  `@media (prefers-reduced-motion: reduce)` guard that disables them.
- **Public renderer (`WidgetRenderer`)** — merges the animation class + inline timing
  onto the widget wrapper (sibling to the existing style wrapper).
- **Editor producer (`WidgetAdvancedControls`, Advanced tab)** — an "Entrance animation"
  group: preset `<select>` (None + 7) + duration/delay inputs. New
  `updateWidgetAnimation` (editor-utils) → `updateSelectedWidgetAnimation` (hook) →
  `onWidgetAnimationChange` threaded through the shell + inspector. Strings in `he.ts`.

### Safe by construction
- The **resting** (no-animation) state is the natural one (opacity 1, no transform), so
  **content is always visible** if the animation never runs (JS off is irrelevant — these
  are pure-CSS load animations; but even with CSS animation unsupported, the base style shows).
- Only `opacity`/`transform`/`filter` animate → **no layout shift (CLS)**.
- `prefers-reduced-motion: reduce` disables the animation in CSS → content at rest.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `animation` 16: className/style emit,
easing mapping, normalize drop/clamp, validator rejections), Hebrew/RGL/package/migration
scans clean. **No migration, no package, no client JS.**

**Live browser QA (authenticated):** on a public preview, an injected `vc-anim vc-anim-slideUp`
computed `animation-name: vc-slideUp` with `fill-mode: both` and honoured inline timing
(`vc-blurIn` too) — the keyframe classes bind in the real public DOM. In the editor, the
Advanced tab renders the Animation group with the 8-option preset select. Full pipeline
(control → state → emitter → applied class → keyframe) confirmed by composition.

## B2b — viewport trigger + JS runtime ✅ (shipped)

The platform's **first public client JS** — established cleanly, with no inline scripts, no
CLS, and no flash.

- **Trigger field** — `WidgetEntranceAnimation.trigger?: "load" | "viewport"` (absent ⇒
  `load`; normalize drops a redundant `load`, validator allowlists it).
- **Renderer model (no-flash, no-CLS)** — a `viewport` entrance emits **only**
  `data-anim-viewport="<presetId>"` (+ harmless inline timing) and **NO** keyframe class, so the
  element is **fully visible at rest**. There is no JS-gated hidden initial state to flash and
  no content-hidden risk with JS off. `getEntranceAnimationClassName` returns the class for
  `load` only; `getEntranceAnimationDataAttributes` returns the attr for `viewport` only.
- **Runtime (`public/runtime/animations.js`)** — a ~1.8 KB dependency-free IIFE: an
  `IntersectionObserver` adds `vc-anim vc-anim-<presetId>` (reusing the B2a keyframes + the
  element's inline timing) when the widget scrolls into view, then unobserves it. No IO support
  ⇒ reveals all immediately. `prefers-reduced-motion` still neutralises the keyframe.
- **Conditional load** — `GridPageRenderer` injects `<script src="/runtime/animations.js"
  defer>` **only** when `sectionsHaveViewportAnimation()` (a pure deep scan incl. container
  panels / cardsGrid cards) finds one. Pages with no / load-only animations ship **zero JS**.
- **Editor producer** — a "when" select (load / viewport) added to the Advanced-tab animation
  group.

### B2b validation
tsc ✓, build ✓, all assertion suites ✓ (animation suite extended to 29: trigger normalize/
validate, class-for-load-only, data-attr-for-viewport, `sectionsHaveViewportAnimation` incl.
nested), Hebrew/RGL/package/migration scans clean. **No package; the runtime is plain JS, not
React.** Live QA: the runtime file serves correctly (1795 bytes); the renderer/data-attr/load-
gate behaviour is asserted. The IO-triggered playback itself could **not** be exercised in the
automation tab (it is backgrounded — `visibilityState: "hidden"`, so IntersectionObserver /
rAF do not fire); the logic is the standard IO pattern and matches an inline reproduction. To
confirm visually: open a page with a viewport-triggered widget in a foreground tab and scroll.

## B2c — click/time triggers + hover effects (2026-06-13)

**Status:** ✅ complete. Adds the remaining *trigger* options and a pure-CSS *hover* effect;
exit animations and the editor replay button remain deferred.

- **Triggers** — `AnimationTrigger += "click" | "time"`:
  - `click` — a replayable attention effect. The element is visible at rest with
    `data-anim-click="<preset>"`; the runtime adds `vc-anim vc-anim-<preset>` on click and
    removes it on `animationend` so a later click can re-fire (a forced reflow restarts a rapid
    double-click).
  - `time` — plays **once** after `delay` ms from page load. Renderer emits
    `data-anim-time="<preset>"` + `data-anim-after="<ms>"`; the runtime sets a timeout then adds
    the class. `getEntranceAnimationStyle` deliberately omits the CSS `animation-delay` for
    `time` so the wait is not double-counted.
  - Both reuse the B2b contract (visible at rest, no keyframe class at SSR, no flash/CLS).
- **Hover** — `WidgetAnimation.hover?: HoverEffectId` (`grow` / `lift` / `glow` / `tilt`).
  **Pure CSS, zero JS**: emitted as `vc-hover vc-hover-<id>`; the `:hover` transition lives in
  `globals.css` and is neutralised under `prefers-reduced-motion`. Additive — the resting state
  is unchanged, so it degrades to nothing.
- **Runtime gate** — `GridPageRenderer` now injects `runtime/animations.js` when
  `sectionsNeedAnimationRuntime()` (deep scan) finds **any** non-`load` trigger
  (viewport/click/time). A page with only `load` entrances and/or hover effects still ships
  **zero** public JS. `runtime/animations.js` stays a single dependency-free IIFE
  (`initViewport` + `initClick` + `initTime`).
- **Editor** — the Animation group gained the two trigger options and a hover-effect select;
  the preset/trigger/hover handlers preserve each other's sibling value.

### Validation
Animation assertions 29→**48** (click/time data-attrs, time-skips-CSS-delay, hover class +
normalize/validate, runtime-gate covers all non-load triggers, hover needs no runtime). tsc ✓,
build ✓, full assertion sweep ✓, Hebrew/RGL scans clean. No migration, no package.

## Still deferred
- **Exit animations** (`exit?`) — leaving-viewport effects have content-visibility subtleties
  (must never hide content without JS) and a second IO direction; intentionally not built yet.
- **Section-level** animation and the **editor replay / hover simulation** button.

## Next
The runtime-loading pattern established here is reused by **B3b** (`runtime/conditions.js`) and
the **W2** carousel/table runtimes.
