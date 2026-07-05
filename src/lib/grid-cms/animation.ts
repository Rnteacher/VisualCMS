/**
 * animation — pure entrance-animation model + emitter (Phase B2a).
 *
 * B2a ships **load-triggered** CSS entrance animations: a curated keyframe plays
 * once when the widget first renders. This is pure CSS — no client JS — so it
 * works with scripting disabled and is safe by construction:
 *   - the resting (no-animation) state is the natural one (opacity 1, no
 *     transform), so content is ALWAYS visible if the animation never runs;
 *   - only `opacity`/`transform` are animated → no layout shift (CLS);
 *   - `prefers-reduced-motion: reduce` disables the animation in CSS (see
 *     globals.css), leaving content at its resting state.
 *
 * Viewport / click / time triggers + exit/hover + the IntersectionObserver
 * runtime (`runtime/animations.js`) are Phase B2b. The preset library + this
 * model are shared by both.
 *
 * Pure: no React (type-only `CSSProperties`), no Supabase, no `server-only`, no
 * Hebrew.
 */

import type { CSSProperties } from "react";
import type { GridSection } from "./schema";
import { normalizeWidgetTimeline, type WidgetTimeline } from "./animation-timeline";

/** Curated entrance keyframe presets. Each maps to a `vc-anim-<id>` CSS class. */
export type AnimationPresetId =
  | "fadeIn"
  | "slideUp"
  | "slideDown"
  | "slideLeft"
  | "slideRight"
  | "zoomIn"
  | "blurIn";

export type AnimationEasing =
  | "linear"
  | "ease"
  | "easeIn"
  | "easeOut"
  | "easeInOut";

/**
 * When the entrance animation plays.
 *   - `"load"` (default): pure CSS, plays on render (Phase B2a).
 *   - `"viewport"`: plays when the widget scrolls into view (Phase B2b).
 *   - `"click"`: plays each time the widget is clicked (Phase B2c) — an
 *     attention/replay effect; the runtime removes the class on `animationend`
 *     so it can fire again.
 *   - `"time"`: plays once after `delay` ms from page load (Phase B2c).
 *
 * For every trigger other than `"load"`, the renderer emits a `data-anim-*`
 * attribute (no keyframe class) so the element is fully visible at rest, and
 * `runtime/animations.js` adds the class on the matching event. JS off ⇒
 * content visible, no flash, no layout shift.
 */
export type AnimationTrigger = "load" | "viewport" | "click" | "time";

/**
 * Pure-CSS hover effect ids (Phase B2c). Applied as `vc-hover vc-hover-<id>`;
 * the effect is a `:hover` transition (no keyframes, no JS) and is neutralised
 * under `prefers-reduced-motion`.
 */
export type HoverEffectId = "grow" | "lift" | "glow" | "tilt";

/**
 * Mouse-parallax depth (Phase M3 mousefx). A widget with parallax translates by a
 * fraction of the pointer's offset from the viewport centre — a subtle "the
 * foreground follows the mouse" hero effect. Depth maps to a bounded max travel
 * in px (see `PARALLAX_DEPTH_PX`). Pure enhancement: with JS off / no fine
 * pointer / reduced-motion the element sits at rest (no transform), so it is
 * always readable and never shifts layout (it uses the independent CSS
 * `translate` property, which composes with — and never fights — an entrance
 * keyframe's `transform`).
 */
export type ParallaxDepth = "subtle" | "medium" | "strong";

export type WidgetParallax = {
  depth: ParallaxDepth;
};

export type WidgetEntranceAnimation = {
  presetId: AnimationPresetId;
  /** Duration in ms. */
  duration?: number;
  /** Delay in ms. For the `"time"` trigger this is the post-load delay. */
  delay?: number;
  easing?: AnimationEasing;
  /** When the animation plays. Absent ⇒ "load". */
  trigger?: AnimationTrigger;
  /**
   * B2 — replay the entrance every time the element re-enters the viewport
   * (instead of playing once). Only meaningful for the `"viewport"` trigger.
   */
  replay?: boolean;
};

/**
 * B2 — exit animation: plays (the entrance keyframe in reverse) when the element
 * scrolls OUT of the viewport, and is cleared on re-entry. Intentionally minimal
 * (preset only, fixed timing via the `.vc-anim-out` class) so its timing can't
 * clash with the entrance's inline duration on the same element.
 */
export type WidgetExitAnimation = {
  presetId: AnimationPresetId;
};

export type WidgetAnimation = {
  entrance?: WidgetEntranceAnimation;
  /** Pure-CSS hover effect (Phase B2c). */
  hover?: HoverEffectId;
  /** B2 — viewport-leave exit animation. */
  exit?: WidgetExitAnimation;
  /** M3 — mouse-parallax (the foreground follows the pointer); runtime/mousefx.js. */
  parallax?: WidgetParallax;
  /**
   * M6 #22 — keyframe timeline: a bounded multi-keyframe animation compiled to
   * pure CSS `@keyframes` (zero-JS, load-triggered, reduced-motion-safe). See
   * `animation-timeline.ts`.
   */
  timeline?: WidgetTimeline;
};

export const ANIMATION_PRESET_IDS: readonly AnimationPresetId[] = [
  "fadeIn",
  "slideUp",
  "slideDown",
  "slideLeft",
  "slideRight",
  "zoomIn",
  "blurIn",
];

export const ANIMATION_EASINGS: readonly AnimationEasing[] = [
  "linear",
  "ease",
  "easeIn",
  "easeOut",
  "easeInOut",
];

export const ANIMATION_TRIGGERS: readonly AnimationTrigger[] = [
  "load",
  "viewport",
  "click",
  "time",
];

export const HOVER_EFFECT_IDS: readonly HoverEffectId[] = [
  "grow",
  "lift",
  "glow",
  "tilt",
];

export const PARALLAX_DEPTHS: readonly ParallaxDepth[] = [
  "subtle",
  "medium",
  "strong",
];

/** Bounded max pointer-follow travel (px) per depth. */
export const PARALLAX_DEPTH_PX: Record<ParallaxDepth, number> = {
  subtle: 6,
  medium: 14,
  strong: 26,
};

export const ANIMATION_DEFAULT_TRIGGER: AnimationTrigger = "load";

/** Triggers played by `runtime/animations.js` (everything but pure-CSS `load`). */
export const ANIMATION_RUNTIME_TRIGGERS: readonly AnimationTrigger[] = [
  "viewport",
  "click",
  "time",
];

export const ANIMATION_DURATION_MIN = 100;
export const ANIMATION_DURATION_MAX = 3000;
export const ANIMATION_DURATION_DEFAULT = 600;
export const ANIMATION_DELAY_MIN = 0;
export const ANIMATION_DELAY_MAX = 3000;
export const ANIMATION_DEFAULT_EASING: AnimationEasing = "easeOut";

const EASING_CSS: Record<AnimationEasing, string> = {
  linear: "linear",
  ease: "ease",
  easeIn: "ease-in",
  easeOut: "ease-out",
  easeInOut: "ease-in-out",
};

function isPreset(value: unknown): value is AnimationPresetId {
  return (
    typeof value === "string" &&
    (ANIMATION_PRESET_IDS as readonly string[]).includes(value)
  );
}

function isEasing(value: unknown): value is AnimationEasing {
  return (
    typeof value === "string" &&
    (ANIMATION_EASINGS as readonly string[]).includes(value)
  );
}

function isTrigger(value: unknown): value is AnimationTrigger {
  return (
    typeof value === "string" &&
    (ANIMATION_TRIGGERS as readonly string[]).includes(value)
  );
}

function isHoverEffect(value: unknown): value is HoverEffectId {
  return (
    typeof value === "string" &&
    (HOVER_EFFECT_IDS as readonly string[]).includes(value)
  );
}

function isParallaxDepth(value: unknown): value is ParallaxDepth {
  return (
    typeof value === "string" &&
    (PARALLAX_DEPTHS as readonly string[]).includes(value)
  );
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return Math.max(min, Math.min(max, rounded));
}

// ---------------------------------------------------------------------------
// Normalizer / validator
// ---------------------------------------------------------------------------

/**
 * Normalizes a `WidgetAnimation`, dropping anything unrenderable. An entrance
 * with an unknown preset is dropped (fail-safe ⇒ no animation, content visible).
 */
export function normalizeWidgetAnimation(
  value: unknown,
): WidgetAnimation | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const result: WidgetAnimation = {};

  const raw = (value as { entrance?: unknown }).entrance;
  if (typeof raw === "object" && raw !== null) {
    const e = raw as Record<string, unknown>;
    if (isPreset(e.presetId)) {
      const entrance: WidgetEntranceAnimation = { presetId: e.presetId };
      const duration = clampInt(
        e.duration,
        ANIMATION_DURATION_MIN,
        ANIMATION_DURATION_MAX,
      );
      if (duration !== undefined) entrance.duration = duration;
      const delay = clampInt(e.delay, ANIMATION_DELAY_MIN, ANIMATION_DELAY_MAX);
      if (delay !== undefined) entrance.delay = delay;
      if (isEasing(e.easing)) entrance.easing = e.easing;
      // "load" is the default — only persist a non-default trigger.
      if (isTrigger(e.trigger) && e.trigger !== ANIMATION_DEFAULT_TRIGGER) {
        entrance.trigger = e.trigger;
      }
      // Replay only applies to the viewport trigger; persist only when true.
      if (e.replay === true && entrance.trigger === "viewport") {
        entrance.replay = true;
      }
      result.entrance = entrance;
    }
  }

  const hover = (value as { hover?: unknown }).hover;
  if (isHoverEffect(hover)) result.hover = hover;

  const exitRaw = (value as { exit?: unknown }).exit;
  if (typeof exitRaw === "object" && exitRaw !== null) {
    const x = exitRaw as Record<string, unknown>;
    if (isPreset(x.presetId)) result.exit = { presetId: x.presetId };
  }

  const parallaxRaw = (value as { parallax?: unknown }).parallax;
  if (typeof parallaxRaw === "object" && parallaxRaw !== null) {
    const p = parallaxRaw as Record<string, unknown>;
    if (isParallaxDepth(p.depth)) result.parallax = { depth: p.depth };
  }

  const timeline = normalizeWidgetTimeline((value as { timeline?: unknown }).timeline);
  if (timeline) result.timeline = timeline;

  return result.entrance || result.hover || result.exit || result.parallax || result.timeline
    ? result
    : undefined;
}

export type AnimationValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

export function validateWidgetAnimation(
  value: unknown,
): AnimationValidationResult {
  if (value === undefined || value === null) return { ok: true };
  if (typeof value !== "object") {
    return { ok: false, errors: ["animation must be an object"] };
  }
  const errors: string[] = [];
  const entrance = (value as { entrance?: unknown }).entrance;
  const hover = (value as { hover?: unknown }).hover;
  const exit = (value as { exit?: unknown }).exit;
  const parallax = (value as { parallax?: unknown }).parallax;
  const timeline = (value as { timeline?: unknown }).timeline;
  const known = Object.keys(value as Record<string, unknown>);
  for (const k of known) {
    if (k !== "entrance" && k !== "hover" && k !== "exit" && k !== "parallax" && k !== "timeline") {
      errors.push(`animation has unknown key "${k}"`);
    }
  }
  if (timeline !== undefined && normalizeWidgetTimeline(timeline) === undefined) {
    errors.push("animation.timeline must be an object with at least 2 valid keyframes");
  }
  if (hover !== undefined && !isHoverEffect(hover)) {
    errors.push("animation.hover must be a known hover effect");
  }
  if (parallax !== undefined) {
    if (typeof parallax !== "object" || parallax === null) {
      errors.push("animation.parallax must be an object");
    } else {
      const p = parallax as Record<string, unknown>;
      for (const k of Object.keys(p)) {
        if (k !== "depth") errors.push(`animation.parallax has unknown key "${k}"`);
      }
      if (!isParallaxDepth(p.depth)) {
        errors.push("animation.parallax.depth must be subtle|medium|strong");
      }
    }
  }
  if (exit !== undefined) {
    if (typeof exit !== "object" || exit === null) {
      errors.push("animation.exit must be an object");
    } else {
      const x = exit as Record<string, unknown>;
      for (const k of Object.keys(x)) {
        if (k !== "presetId") errors.push(`animation.exit has unknown key "${k}"`);
      }
      if (!isPreset(x.presetId)) errors.push("animation.exit.presetId must be a known preset");
    }
  }
  if (entrance !== undefined) {
    if (typeof entrance !== "object" || entrance === null) {
      errors.push("animation.entrance must be an object");
    } else {
      const e = entrance as Record<string, unknown>;
      for (const k of Object.keys(e)) {
        if (!["presetId", "duration", "delay", "easing", "trigger", "replay"].includes(k)) {
          errors.push(`animation.entrance has unknown key "${k}"`);
        }
      }
      if (e.replay !== undefined && typeof e.replay !== "boolean") {
        errors.push("animation.entrance.replay must be a boolean");
      }
      if (!isPreset(e.presetId)) {
        errors.push("animation.entrance.presetId must be a known preset");
      }
      if (e.trigger !== undefined && !isTrigger(e.trigger)) {
        errors.push("animation.entrance.trigger must be a known trigger");
      }
      for (const [key, min, max] of [
        ["duration", ANIMATION_DURATION_MIN, ANIMATION_DURATION_MAX],
        ["delay", ANIMATION_DELAY_MIN, ANIMATION_DELAY_MAX],
      ] as const) {
        const v = e[key];
        if (
          v !== undefined &&
          (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
        ) {
          errors.push(`animation.entrance.${key} must be an integer ${min}-${max}`);
        }
      }
      if (e.easing !== undefined && !isEasing(e.easing)) {
        errors.push("animation.entrance.easing must be a known easing");
      }
    }
  }
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Emitter (shared by the public renderer; B2b reuses it for the JS runtime)
// ---------------------------------------------------------------------------

/** True when the entrance plays on viewport intersection (Phase B2b). */
export function hasViewportEntranceAnimation(
  animation: WidgetAnimation | undefined,
): boolean {
  return animation?.entrance?.trigger === "viewport";
}

/**
 * True when the widget's entrance is played by `runtime/animations.js` rather
 * than pure CSS — i.e. any trigger other than `load` (Phase B2c). A `load`
 * entrance and a hover effect need no runtime.
 */
export function hasRuntimeEntranceAnimation(
  animation: WidgetAnimation | undefined,
): boolean {
  const trigger = animation?.entrance?.trigger;
  return (
    trigger !== undefined &&
    (ANIMATION_RUNTIME_TRIGGERS as readonly string[]).includes(trigger)
  );
}

/**
 * Deep scan: does any widget in these sections (including nested container panels
 * and cardsGrid cards) have an animation matching `predicate`? Pure; never throws.
 */
function sectionsHaveAnimationMatching(
  sections: readonly GridSection[] | undefined,
  predicate: (animation: WidgetAnimation | undefined) => boolean,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    const widgets = section?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      if (predicate(widget.animation)) return true;
      const props = widget.props as
        | { panels?: unknown; cards?: unknown }
        | undefined;
      const panels = props?.panels;
      if (Array.isArray(panels)) {
        for (const panel of panels) {
          const ps = (panel as { sections?: unknown })?.sections;
          if (Array.isArray(ps) && sectionsHaveAnimationMatching(ps as GridSection[], predicate)) {
            return true;
          }
        }
      }
      const cards = props?.cards;
      if (Array.isArray(cards)) {
        for (const card of cards) {
          const cs = (card as { sections?: unknown })?.sections;
          if (Array.isArray(cs) && sectionsHaveAnimationMatching(cs as GridSection[], predicate)) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

/**
 * Deep scan: does any widget use a viewport-triggered entrance? Retained for the
 * B2b contract / assertions. Pure; never throws.
 */
export function sectionsHaveViewportAnimation(
  sections: readonly GridSection[] | undefined,
): boolean {
  return sectionsHaveAnimationMatching(sections, hasViewportEntranceAnimation);
}

/**
 * Deep scan: does any widget need `runtime/animations.js` (any non-`load`
 * trigger — viewport/click/time)? The public page renderer loads the runtime
 * ONLY when this is true; pages with only load entrances + hover ship zero JS.
 */
export function sectionsNeedAnimationRuntime(
  sections: readonly GridSection[] | undefined,
): boolean {
  return sectionsHaveAnimationMatching(
    sections,
    (a) => hasRuntimeEntranceAnimation(a) || hasExitAnimation(a),
  );
}

/**
 * CSS class for a widget's entrance animation (`vc-anim vc-anim-<presetId>`), or
 * `undefined`. Emitted ONLY for the `load` trigger — a `viewport` entrance gets
 * no class at render (so it is visible at rest); `runtime/animations.js` adds the
 * class on intersection.
 */
export function getEntranceAnimationClassName(
  animation: WidgetAnimation | undefined,
): string | undefined {
  const entrance = animation?.entrance;
  if (!entrance || !isPreset(entrance.presetId)) return undefined;
  // Only the pure-CSS `load` trigger gets the keyframe class at render. Every
  // runtime trigger (viewport/click/time) renders visible at rest; the runtime
  // adds the class on its event.
  if (hasRuntimeEntranceAnimation(animation)) return undefined;
  return `vc-anim vc-anim-${entrance.presetId}`;
}

/**
 * `data-*` attributes for a runtime-played entrance (viewport/click/time —
 * Phases B2b/B2c). The runtime reads the per-trigger attribute (carrying the
 * preset id) and adds the keyframe class on the matching event; for `time` it
 * also reads `data-anim-after` (ms after load). Returns `undefined` for
 * `load`/no animation, so those render with no attribute and play via pure CSS.
 */
export function getEntranceAnimationDataAttributes(
  animation: WidgetAnimation | undefined,
): Record<string, string> | undefined {
  const entrance = animation?.entrance;
  if (!entrance || !isPreset(entrance.presetId)) return undefined;
  switch (entrance.trigger) {
    case "viewport":
      return entrance.replay
        ? { "data-anim-viewport": entrance.presetId, "data-anim-replay": "" }
        : { "data-anim-viewport": entrance.presetId };
    case "click":
      return { "data-anim-click": entrance.presetId };
    case "time":
      return {
        "data-anim-time": entrance.presetId,
        "data-anim-after": String(entrance.delay ?? 0),
      };
    default:
      return undefined;
  }
}

/**
 * `data-anim-exit="<presetId>"` for a widget with an exit animation, else
 * `undefined`. `runtime/animations.js` plays the keyframe (in reverse) when the
 * element leaves the viewport and clears it on re-entry.
 */
export function getExitAnimationDataAttributes(
  animation: WidgetAnimation | undefined,
): Record<string, string> | undefined {
  const exit = animation?.exit;
  if (!exit || !isPreset(exit.presetId)) return undefined;
  return { "data-anim-exit": exit.presetId };
}

/** True when a widget needs `runtime/animations.js` for an exit animation. */
export function hasExitAnimation(animation: WidgetAnimation | undefined): boolean {
  return Boolean(animation?.exit && isPreset(animation.exit.presetId));
}

/**
 * CSS class for a pure-CSS hover effect (`vc-hover vc-hover-<id>`), or
 * `undefined`. No JS, no keyframes — a `:hover` transition neutralised under
 * reduced-motion (Phase B2c).
 */
export function getHoverEffectClassName(
  animation: WidgetAnimation | undefined,
): string | undefined {
  const hover = animation?.hover;
  if (!isHoverEffect(hover)) return undefined;
  return `vc-hover vc-hover-${hover}`;
}

/** True when a widget has a valid mouse-parallax (needs `runtime/mousefx.js`). */
export function hasMouseParallax(animation: WidgetAnimation | undefined): boolean {
  return Boolean(animation?.parallax && isParallaxDepth(animation.parallax.depth));
}

/**
 * CSS class for a mouse-parallax widget (`vc-mousefx`), or `undefined`. The class
 * consumes the `--mfx-x`/`--mfx-y` vars set by the runtime via the independent
 * CSS `translate` property — composes with any entrance keyframe `transform`.
 */
export function getMouseParallaxClassName(
  animation: WidgetAnimation | undefined,
): string | undefined {
  return hasMouseParallax(animation) ? "vc-mousefx" : undefined;
}

/**
 * `data-mousefx="<maxPx>"` for a parallax widget (the bounded max pointer-follow
 * travel for its depth), else `undefined`. `runtime/mousefx.js` reads it and
 * drives `--mfx-x`/`--mfx-y`. Returns no attribute for no/invalid parallax, so
 * the element renders at rest with no runtime hook.
 */
export function getMouseParallaxDataAttributes(
  animation: WidgetAnimation | undefined,
): Record<string, string> | undefined {
  const parallax = animation?.parallax;
  if (!parallax || !isParallaxDepth(parallax.depth)) return undefined;
  return { "data-mousefx": String(PARALLAX_DEPTH_PX[parallax.depth]) };
}

/**
 * Deep scan: does any widget (incl. nested container panels / cardsGrid cards)
 * use mouse-parallax? The public renderer loads `runtime/mousefx.js` only when
 * this is true; pages without parallax ship zero mousefx JS. Pure; never throws.
 */
export function sectionsNeedMousefxRuntime(
  sections: readonly GridSection[] | undefined,
): boolean {
  return sectionsHaveAnimationMatching(sections, hasMouseParallax);
}

/**
 * Inline timing for a widget's entrance animation (duration/delay/easing), or
 * `undefined` when there is none. Only bounded numeric/enum values are emitted.
 */
export function getEntranceAnimationStyle(
  animation: WidgetAnimation | undefined,
): CSSProperties | undefined {
  const entrance = animation?.entrance;
  if (!entrance || !isPreset(entrance.presetId)) return undefined;

  const style: CSSProperties = {
    animationDuration: `${entrance.duration ?? ANIMATION_DURATION_DEFAULT}ms`,
    animationTimingFunction: EASING_CSS[entrance.easing ?? ANIMATION_DEFAULT_EASING],
  };
  // The `time` trigger applies its offset via the runtime timeout (data-anim-after),
  // so do not also emit a CSS animation-delay (that would double-count the wait).
  if (entrance.delay && entrance.trigger !== "time") {
    style.animationDelay = `${entrance.delay}ms`;
  }
  return style;
}
