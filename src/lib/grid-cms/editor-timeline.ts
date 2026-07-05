/**
 * editor-timeline.ts — pure, immutable edit transforms for authoring a keyframe
 * timeline (M6 #22 authoring UI). The model + compiler live in
 * `animation-timeline.ts`; this is the editor-side core the inspector control
 * calls, so the keyframe-editing behaviour is assertable and the React control
 * stays a thin shell. No React, no DOM.
 */

import {
  TIMELINE_DURATION_DEFAULT,
  TIMELINE_MAX_KEYFRAMES,
  type TimelineEasing,
  type TimelineKeyframe,
  type WidgetTimeline,
} from "./animation-timeline";

/** A sensible starting timeline (a 2-keyframe fade-in over the default duration). */
export function createDefaultTimeline(): WidgetTimeline {
  return {
    duration: TIMELINE_DURATION_DEFAULT,
    keyframes: [
      { at: 0, opacity: 0 },
      { at: 100, opacity: 1 },
    ],
  };
}

/** Set the duration (ms). Clamped at the editor layer is unnecessary — persist clamps. */
export function setTimelineDuration(tl: WidgetTimeline, duration: number): WidgetTimeline {
  return { ...tl, duration };
}

export function setTimelineEasing(tl: WidgetTimeline, easing: TimelineEasing | undefined): WidgetTimeline {
  const next = { ...tl };
  if (easing) next.easing = easing;
  else delete next.easing;
  return next;
}

export function setTimelineLoop(tl: WidgetTimeline, loop: boolean): WidgetTimeline {
  const next = { ...tl };
  if (loop) next.loop = true;
  else delete next.loop;
  return next;
}

/**
 * Append a keyframe at the midpoint between the last keyframe and 100% (or 50%
 * when there's nothing to interpolate from). No-op at the keyframe cap.
 */
export function addKeyframe(tl: WidgetTimeline): WidgetTimeline {
  if (tl.keyframes.length >= TIMELINE_MAX_KEYFRAMES) return tl;
  const last = tl.keyframes[tl.keyframes.length - 1];
  const at = last ? Math.min(100, Math.round((last.at + 100) / 2)) : 50;
  return { ...tl, keyframes: [...tl.keyframes, { at, opacity: 1 }] };
}

/** Remove the keyframe at `index` (bounds-checked). */
export function removeKeyframe(tl: WidgetTimeline, index: number): WidgetTimeline {
  if (index < 0 || index >= tl.keyframes.length) return tl;
  return { ...tl, keyframes: tl.keyframes.filter((_, i) => i !== index) };
}

/** Patch one field of the keyframe at `index`. A `null`/`undefined` value clears the field. */
export function updateKeyframe(
  tl: WidgetTimeline,
  index: number,
  patch: Partial<Record<keyof TimelineKeyframe, number | undefined>>,
): WidgetTimeline {
  if (index < 0 || index >= tl.keyframes.length) return tl;
  const keyframes = tl.keyframes.map((kf, i) => {
    if (i !== index) return kf;
    const next: TimelineKeyframe = { ...kf };
    for (const [key, value] of Object.entries(patch)) {
      const k = key as keyof TimelineKeyframe;
      if (value === undefined || (typeof value === "number" && !Number.isFinite(value))) {
        if (k !== "at") delete next[k];
      } else {
        next[k] = value as number;
      }
    }
    return next;
  });
  return { ...tl, keyframes };
}
