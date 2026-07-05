/**
 * editor-timeline.assertions — M6 #22 keyframe-timeline authoring transforms.
 * Run: npx tsx src/lib/grid-cms/editor-timeline.assertions.ts
 */

import {
  createDefaultTimeline,
  setTimelineDuration,
  setTimelineEasing,
  setTimelineLoop,
  addKeyframe,
  removeKeyframe,
  updateKeyframe,
} from "./editor-timeline";
import { normalizeWidgetTimeline, TIMELINE_MAX_KEYFRAMES } from "./animation-timeline";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-timeline (M6 #22) assertions");

// --- default ----------------------------------------------------------------
const def = createDefaultTimeline();
check("default has 2 keyframes (0/100)", def.keyframes.length === 2 && def.keyframes[0].at === 0 && def.keyframes[1].at === 100);
check("default normalises to a usable timeline", normalizeWidgetTimeline(def) !== undefined);

// --- duration / easing / loop ----------------------------------------------
check("setTimelineDuration", setTimelineDuration(def, 2000).duration === 2000);
check("setTimelineEasing set + clear", setTimelineEasing(def, "linear").easing === "linear" && setTimelineEasing(setTimelineEasing(def, "linear"), undefined).easing === undefined);
check("setTimelineLoop set + clear", setTimelineLoop(def, true).loop === true && setTimelineLoop(setTimelineLoop(def, true), false).loop === undefined);
check("transforms do not mutate input", def.duration === 1000 && def.easing === undefined && def.loop === undefined);

// --- addKeyframe ------------------------------------------------------------
{
  const t = addKeyframe(def);
  check("addKeyframe appends one", t.keyframes.length === 3);
  check("new keyframe sits between last + 100", t.keyframes[2].at === 100); // (100+100)/2 clamped
  // From a single keyframe, the midpoint is 50.
  const single = addKeyframe({ duration: 1000, keyframes: [{ at: 0, opacity: 0 }] });
  check("midpoint from one keyframe is 50", single.keyframes[1].at === 50);
  // Respects the cap.
  let capped = { duration: 1000, keyframes: Array.from({ length: TIMELINE_MAX_KEYFRAMES }, (_, i) => ({ at: i })) };
  check("addKeyframe is a no-op at the cap", addKeyframe(capped).keyframes.length === TIMELINE_MAX_KEYFRAMES);
}

// --- removeKeyframe ---------------------------------------------------------
{
  const t = removeKeyframe(def, 0);
  check("removeKeyframe drops the indexed frame", t.keyframes.length === 1 && t.keyframes[0].at === 100);
  check("removeKeyframe out-of-range → same reference", removeKeyframe(def, 9) === def);
}

// --- updateKeyframe ---------------------------------------------------------
{
  const t = updateKeyframe(def, 0, { opacity: 0.5, translateY: 20, scale: 1.2 });
  check("updateKeyframe sets fields", t.keyframes[0].opacity === 0.5 && t.keyframes[0].translateY === 20 && t.keyframes[0].scale === 1.2);
  check("update keeps `at`", t.keyframes[0].at === 0);
  const cleared = updateKeyframe(t, 0, { translateY: undefined });
  check("undefined value clears a field", cleared.keyframes[0].translateY === undefined && cleared.keyframes[0].opacity === 0.5);
  check("NaN clears a field too", updateKeyframe(t, 0, { scale: NaN }).keyframes[0].scale === undefined);
  check("`at` is never cleared", updateKeyframe(def, 0, { at: undefined }).keyframes[0].at === 0);
  check("update does not mutate input", def.keyframes[0].opacity === 0 && def.keyframes[0].translateY === undefined);
  check("update out-of-range → same reference", updateKeyframe(def, 9, { opacity: 1 }) === def);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-timeline assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-timeline (M6 #22) assertions passed.");
