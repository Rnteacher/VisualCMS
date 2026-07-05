/**
 * animation-timeline.ts — M3 keyframe timeline: a bounded multi-keyframe widget
 * animation compiled to PURE CSS `@keyframes` (zero-JS, load-triggered).
 *
 * An author specifies keyframes at percentages (0–100) with opacity / translate /
 * scale / rotate; this compiles to a scoped `@keyframes` block + a class rule that
 * applies it, with a `prefers-reduced-motion` override that disables it. The
 * renderer emits the compiled CSS in a `<style>` next to the widget and adds the
 * class — so it degrades to the resting (final) state with JS off or reduced
 * motion, and ships no runtime.
 *
 * Self-contained + pure: no React, no DOM, no imports from the legacy animation
 * module (avoids a cycle). Everything is clamped/bounded so nothing unsafe (and
 * no unbounded CSS) can reach the output.
 */

export type TimelineEasing = "linear" | "ease" | "easeIn" | "easeOut" | "easeInOut";
export const TIMELINE_EASINGS: readonly TimelineEasing[] = [
  "linear",
  "ease",
  "easeIn",
  "easeOut",
  "easeInOut",
];
const EASING_CSS: Record<TimelineEasing, string> = {
  linear: "linear",
  ease: "ease",
  easeIn: "ease-in",
  easeOut: "ease-out",
  easeInOut: "ease-in-out",
};

export const TIMELINE_DURATION_MIN = 100;
export const TIMELINE_DURATION_MAX = 10000;
export const TIMELINE_DURATION_DEFAULT = 1000;
export const TIMELINE_MAX_KEYFRAMES = 12;
const TRANSLATE_LIMIT = 2000;
const SCALE_MIN = 0;
const SCALE_MAX = 5;
const ROTATE_LIMIT = 1080;

export type TimelineKeyframe = {
  /** Position in the timeline, 0–100 (%). */
  at: number;
  /** 0–1. */
  opacity?: number;
  /** px. */
  translateX?: number;
  /** px. */
  translateY?: number;
  /** Unitless scale factor. */
  scale?: number;
  /** degrees. */
  rotate?: number;
};

export type WidgetTimeline = {
  /** Total duration in ms. */
  duration: number;
  easing?: TimelineEasing;
  /** Repeat forever. Absent/false ⇒ play once. */
  loop?: boolean;
  keyframes: TimelineKeyframe[];
};

function clampInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampUnit(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const v = Math.min(max, Math.max(min, value));
  // Keep at most 3 decimals to bound the emitted string.
  return Math.round(v * 1000) / 1000;
}

function normalizeKeyframe(raw: unknown): TimelineKeyframe | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Partial<TimelineKeyframe>;
  const at = clampInt(r.at, 0, 100);
  if (at === undefined) return null;
  const kf: TimelineKeyframe = { at };
  const opacity = clampUnit(r.opacity, 0, 1);
  if (opacity !== undefined) kf.opacity = opacity;
  const tx = clampUnit(r.translateX, -TRANSLATE_LIMIT, TRANSLATE_LIMIT);
  if (tx !== undefined) kf.translateX = tx;
  const ty = clampUnit(r.translateY, -TRANSLATE_LIMIT, TRANSLATE_LIMIT);
  if (ty !== undefined) kf.translateY = ty;
  const scale = clampUnit(r.scale, SCALE_MIN, SCALE_MAX);
  if (scale !== undefined) kf.scale = scale;
  const rotate = clampUnit(r.rotate, -ROTATE_LIMIT, ROTATE_LIMIT);
  if (rotate !== undefined) kf.rotate = rotate;
  return kf;
}

/**
 * Normalise a raw timeline: clamp duration/easing/loop, normalise + clamp each
 * keyframe, sort by `at`, dedupe identical positions (last wins), cap the count.
 * Returns `undefined` when there are fewer than 2 usable keyframes (nothing to
 * animate between).
 */
export function normalizeWidgetTimeline(value: unknown): WidgetTimeline | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Partial<WidgetTimeline>;

  const rawKeyframes = Array.isArray(raw.keyframes) ? raw.keyframes : [];
  const byAt = new Map<number, TimelineKeyframe>();
  for (const entry of rawKeyframes) {
    const kf = normalizeKeyframe(entry);
    if (kf) byAt.set(kf.at, kf); // last at a given position wins
  }
  const keyframes = Array.from(byAt.values())
    .sort((a, b) => a.at - b.at)
    .slice(0, TIMELINE_MAX_KEYFRAMES);
  if (keyframes.length < 2) return undefined;

  const duration = clampInt(raw.duration, TIMELINE_DURATION_MIN, TIMELINE_DURATION_MAX) ?? TIMELINE_DURATION_DEFAULT;
  const easing = TIMELINE_EASINGS.includes(raw.easing as TimelineEasing) ? (raw.easing as TimelineEasing) : undefined;

  const timeline: WidgetTimeline = { duration, keyframes };
  if (easing) timeline.easing = easing;
  if (raw.loop === true) timeline.loop = true;
  return timeline;
}

/** True when a widget animation carries a usable timeline. */
export function hasWidgetTimeline(value: unknown): boolean {
  return normalizeWidgetTimeline(value) !== undefined;
}

/** A safe, stable CSS class/keyframes name derived from a widget id. */
export function widgetTimelineClassName(widgetId: string): string {
  const safe = String(widgetId).toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "x";
  return `vc-tl-${safe}`;
}

function transformOf(kf: TimelineKeyframe): string | undefined {
  const parts: string[] = [];
  if (kf.translateX !== undefined || kf.translateY !== undefined) {
    parts.push(`translate(${kf.translateX ?? 0}px, ${kf.translateY ?? 0}px)`);
  }
  if (kf.scale !== undefined) parts.push(`scale(${kf.scale})`);
  if (kf.rotate !== undefined) parts.push(`rotate(${kf.rotate}deg)`);
  return parts.length ? parts.join(" ") : undefined;
}

/**
 * Compile a (already-normalised or raw) timeline to scoped CSS: an `@keyframes`
 * block named `name`, a `.<name>` rule that runs it, and a reduced-motion
 * override that disables it. Returns `undefined` when the timeline isn't usable.
 */
export function compileWidgetTimeline(
  value: unknown,
  name: string,
): { className: string; css: string } | undefined {
  const timeline = normalizeWidgetTimeline(value);
  if (!timeline) return undefined;

  const frames = timeline.keyframes
    .map((kf) => {
      const decls: string[] = [];
      if (kf.opacity !== undefined) decls.push(`opacity:${kf.opacity}`);
      const t = transformOf(kf);
      if (t) decls.push(`transform:${t}`);
      return `${kf.at}%{${decls.join(";")}}`;
    })
    .join("");

  const easing = EASING_CSS[timeline.easing ?? "easeOut"];
  const iterations = timeline.loop ? "infinite" : "1";
  const css =
    `@keyframes ${name}{${frames}}` +
    `.${name}{animation:${name} ${timeline.duration}ms ${easing} ${iterations} both}` +
    `@media (prefers-reduced-motion:reduce){.${name}{animation:none}}`;

  return { className: name, css };
}
