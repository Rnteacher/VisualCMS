# Phase M3 — Section sequenced-entrance "scene"

**Date:** 2026-06-14 · **M2 viewport-trigger follow-up:** 2026-06-15
**Status:** ◐ Core shipped (the staggered-reveal "scene"), now with a **viewport trigger** (M2). Keyframe timeline / parallax deferred (the full stretch).
**No migration. No package.**

---

## What shipped

A **section "scene"**: opt a section in and its widgets' entrance animations are auto-**staggered** into a
sequenced reveal — the common "animated hero" pattern (eyebrow → title → subtitle → CTA appear in turn).
It's a thin authoring convenience over the B2 per-widget entrance system, so it stays **zero-JS** (pure
CSS, reduced-motion-safe) and **never overrides** an explicit per-widget animation.

### Pure logic — `scene-utils.ts`

- `SectionScene = { preset: AnimationPresetId; stagger: number; baseDelay: number; duration?; easing? }`.
- `normalizeSectionScene(value)` — validates the preset (invalid/missing ⇒ `undefined` = scene off) and
  clamps `stagger` (0–1000, default 120), `baseDelay` (0–2000), `duration`.
- `computeSceneEntrance(scene, index)` → a `"load"`-triggered `WidgetEntranceAnimation` with
  `delay = baseDelay + index*stagger`, clamped to the B2 `ANIMATION_DELAY_MAX` ceiling.
- `widgetHasOwnEntrance(animation)` — the guard that keeps explicit animations winning.

### Schema + render

- Additive `GridSectionSettings.scene?: SectionScene` (existing layouts unchanged; the layout normalizer
  passes section settings through, and the render re-normalizes defensively).
- `SectionRenderer` computes the scene once and, per widget index, derives an `entranceOverride` **only
  when the widget has no entrance of its own**, threading it through `ResponsiveWidgetPlacement` →
  `WidgetRenderer`. `WidgetRenderer` uses `widget.animation?.entrance ? widget.animation : { ...own,
  entrance: override }` — so the per-widget animation always wins, and the scene fills the gap.
- Because the entrance is `"load"`-triggered, it renders as the existing B2 CSS keyframe class + inline
  `animation-delay` — **no runtime, no JS**.

### Authoring

`SectionEditorPanel` gains a scene **preset select** (None + the B2 presets) + a **stagger** number
input + (M2) a **trigger select** (load / viewport); strings in `he.ts`
(`sceneLabel`/`sceneNone`/`sceneStaggerLabel`/`sceneTriggerLabel`/`sceneTriggerLoad`/`sceneTriggerViewport`/`sceneHint`).

## M2 — viewport trigger (2026-06-15)

A scene can now reveal **on scroll into view** instead of on page load — the second-most-common hero/section
pattern. It **reuses the existing IntersectionObserver runtime** (`runtime/animations.js`) with **zero new
runtime code**:

- `SectionScene` gains `trigger?: "load" | "viewport"` (absent ⇒ `"load"`, the zero-JS default; only
  `"viewport"` is persisted). `SCENE_TRIGGERS`/`SCENE_DEFAULT_TRIGGER` exported.
- `computeSceneEntrance` now mirrors the scene's trigger onto each widget's entrance. For a viewport scene
  the per-widget entrance is `trigger: "viewport"`, so `WidgetRenderer` emits **`data-anim-viewport="<preset>"`
  with no keyframe class at rest** (visible JS-off) and keeps the **stagger as inline `animation-delay`** —
  the observer adds the class on intersection and the delay sequences the reveal.
- Runtime gate: `sceneNeedsAnimationRuntime(scene)` + a deep-scan `sectionsHaveViewportScene(sections)`
  (walks nested container panels/cards, which also render through `SectionRenderer`). `computeRuntimeNeeds`
  ORs it into `animation`, so the runtime loads when a viewport scene is present and **load-only scenes stay
  zero-JS**.
- Safe by construction: JS off / reduced-motion ⇒ content at rest (the keyframe class is never added, and the
  stylesheet's `prefers-reduced-motion` guard neutralises it even if it is).

## Verification

- `scene.assertions.ts` (**37**): normalize (off when no preset; clamps; easing/duration carry/drop; **trigger**
  persist-viewport / drop-load-default / drop-bogus); `computeSceneEntrance` (delay math, `"load"` trigger,
  preset, negative-index, ceiling clamp, **viewport trigger + stagger preserved**); the **M2 helpers + runtime
  gate** (`sceneNeedsAnimationRuntime`, `sectionsHaveViewportScene` load/viewport/empty); `widgetHasOwnEntrance`;
  **render** — a load scene staggers `animation-delay` (0/100/200ms) and a per-widget entrance (777ms) wins; a
  **viewport scene emits `data-anim-viewport`, no load class at rest, stagger preserved**; no-scene injects nothing.
- Full sweep (**112 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · no migration.

## Deferred (the full M3 stretch)

- A minimal **keyframe timeline** (per-widget enter/exit/move offsets at times → compiled to CSS keyframes
  at publish).
- ~~Parallax via `runtime/mousefx.js`~~ — **shipped** (`mouse-parallax-m3.md`, 2026-06-15). Follow/avoid +
  scroll-driven (splitParallel) parallax remain.

## Hand-check

The section-settings scene control is live React state (not assertion-coverable); the pure stagger logic
and the render application are fully verified. The visual sequenced reveal on a real published page is the
owner hand-check.
