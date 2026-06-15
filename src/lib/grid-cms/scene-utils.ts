/**
 * scene-utils.ts — Phase M3 (hero scene / sequenced entrance reveal).
 *
 * A SECTION can opt into a "scene": its widgets' entrance animations are
 * auto-STAGGERED into a sequenced reveal (widget 0 first, then each subsequent
 * widget after `stagger` ms). This is a pure authoring convenience over the B2
 * per-widget entrance system — it only supplies a `"load"`-triggered entrance to
 * widgets that DON'T already have their own, so it stays **zero-JS** (pure CSS,
 * reduced-motion-safe) and never overrides an explicit per-widget animation.
 *
 * Pure functions only (asserted in scene.assertions.ts). No React/DB/I-O.
 */

import {
  ANIMATION_PRESET_IDS,
  ANIMATION_EASINGS,
  ANIMATION_DELAY_MAX,
  ANIMATION_DURATION_MIN,
  ANIMATION_DURATION_MAX,
  type AnimationPresetId,
  type AnimationEasing,
  type WidgetEntranceAnimation,
} from "./animation";
import type { GridSection } from "./schema";

/**
 * When the scene's staggered reveal plays.
 *   - `"load"` (default): pure CSS — the staggered entrances play on render. No
 *     JS, reduced-motion-safe.
 *   - `"viewport"` (M2): the reveal plays when the section scrolls into view.
 *     Each widget renders visible at rest with a `data-anim-viewport` attribute
 *     and an inline stagger delay; `runtime/animations.js` (the same observer
 *     used by per-widget viewport entrances) adds the keyframe class on
 *     intersection. JS off ⇒ content visible, no flash, no layout shift.
 *
 * Click/time triggers are deliberately NOT offered at the scene level — a scene
 * is a "reveal these together" affordance, for which only load/viewport make
 * sense.
 */
export type SceneTrigger = "load" | "viewport";

export type SectionScene = {
  /** Entrance preset applied to each (own-animation-less) widget in turn. */
  preset: AnimationPresetId;
  /** Per-widget stagger step in ms. */
  stagger: number;
  /** Delay before the first widget reveals, in ms. */
  baseDelay: number;
  /** Optional per-widget duration override. */
  duration?: number;
  easing?: AnimationEasing;
  /** When the reveal plays. Absent ⇒ "load" (zero-JS). */
  trigger?: SceneTrigger;
};

export const SCENE_TRIGGERS: readonly SceneTrigger[] = ["load", "viewport"];
export const SCENE_DEFAULT_TRIGGER: SceneTrigger = "load";

export const SCENE_STAGGER_MIN = 0;
export const SCENE_STAGGER_MAX = 1000;
export const SCENE_STAGGER_DEFAULT = 120;
export const SCENE_BASE_DELAY_MAX = 2000;

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return value < min ? min : value > max ? max : value;
}

function toInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
}

/**
 * Normalise a stored scene value. Returns `undefined` (scene OFF) when there is
 * no valid preset — the section then renders with no sequenced reveal.
 */
export function normalizeSectionScene(value: unknown): SectionScene | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const v = value as Partial<SectionScene>;
  if (!ANIMATION_PRESET_IDS.includes(v.preset as AnimationPresetId)) return undefined;

  const scene: SectionScene = {
    preset: v.preset as AnimationPresetId,
    stagger: clamp(toInt(v.stagger, SCENE_STAGGER_DEFAULT), SCENE_STAGGER_MIN, SCENE_STAGGER_MAX),
    baseDelay: clamp(toInt(v.baseDelay, 0), 0, SCENE_BASE_DELAY_MAX),
  };
  if (v.duration !== undefined) {
    scene.duration = clamp(toInt(v.duration, ANIMATION_DURATION_MIN), ANIMATION_DURATION_MIN, ANIMATION_DURATION_MAX);
  }
  if (ANIMATION_EASINGS.includes(v.easing as AnimationEasing)) scene.easing = v.easing as AnimationEasing;
  // "load" is the default — only persist a non-default trigger.
  if (v.trigger === "viewport") scene.trigger = "viewport";
  return scene;
}

/**
 * The staggered entrance for the widget at `index` in a scene. Delay is
 * `baseDelay + index*stagger`, clamped to the animation delay ceiling. The
 * trigger mirrors the scene's (`load` ⇒ pure CSS; `viewport` ⇒ the runtime adds
 * the keyframe class on scroll-in, and the same delay supplies the stagger).
 */
export function computeSceneEntrance(scene: SectionScene, index: number): WidgetEntranceAnimation {
  const i = index < 0 ? 0 : index;
  const entrance: WidgetEntranceAnimation = {
    presetId: scene.preset,
    trigger: scene.trigger === "viewport" ? "viewport" : "load",
    delay: clamp(scene.baseDelay + i * scene.stagger, 0, ANIMATION_DELAY_MAX),
  };
  if (scene.duration !== undefined) entrance.duration = scene.duration;
  if (scene.easing !== undefined) entrance.easing = scene.easing;
  return entrance;
}

/** True when a widget already has its own entrance (scene must not override it). */
export function widgetHasOwnEntrance(animation: { entrance?: unknown } | undefined): boolean {
  return Boolean(animation && animation.entrance);
}

/** True when a scene plays on viewport intersection (needs `runtime/animations.js`). */
export function sceneNeedsAnimationRuntime(scene: SectionScene | undefined): boolean {
  return scene?.trigger === "viewport";
}

/**
 * Deep scan: does any section (including nested container panels/cards, which
 * also render through SectionRenderer and honour their own scene) carry a
 * viewport-triggered scene? The public renderer loads `runtime/animations.js`
 * when this is true so the staggered reveal can play on scroll-in; pages with
 * only load scenes stay zero-JS. Pure; never throws.
 */
export function sectionsHaveViewportScene(
  sections: readonly GridSection[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    if (sceneNeedsAnimationRuntime(normalizeSectionScene(section?.settings?.scene))) {
      return true;
    }
    const widgets = section?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      const props = widget.props as { panels?: unknown; cards?: unknown } | undefined;
      const panels = props?.panels;
      if (Array.isArray(panels)) {
        for (const panel of panels) {
          const ps = (panel as { sections?: unknown })?.sections;
          if (Array.isArray(ps) && sectionsHaveViewportScene(ps as GridSection[])) return true;
        }
      }
      const cards = props?.cards;
      if (Array.isArray(cards)) {
        for (const card of cards) {
          const cs = (card as { sections?: unknown })?.sections;
          if (Array.isArray(cs) && sectionsHaveViewportScene(cs as GridSection[])) return true;
        }
      }
    }
  }
  return false;
}
