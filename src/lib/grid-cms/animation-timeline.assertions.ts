/**
 * animation-timeline.assertions — M3 keyframe timeline compiler (zero-JS CSS).
 * Run: npx tsx src/lib/grid-cms/animation-timeline.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  TIMELINE_DURATION_MAX,
  TIMELINE_MAX_KEYFRAMES,
  normalizeWidgetTimeline,
  hasWidgetTimeline,
  widgetTimelineClassName,
  compileWidgetTimeline,
} from "./animation-timeline";
import { WidgetRenderer } from "./renderer/WidgetRenderer";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("animation-timeline (M3) assertions");

const basic = {
  duration: 800,
  easing: "easeOut" as const,
  keyframes: [
    { at: 0, opacity: 0, translateY: 20 },
    { at: 100, opacity: 1, translateY: 0 },
  ],
};

// --- normalize --------------------------------------------------------------
check("keeps a valid 2-keyframe timeline", normalizeWidgetTimeline(basic)?.keyframes.length === 2);
check("needs >= 2 keyframes", normalizeWidgetTimeline({ duration: 500, keyframes: [{ at: 0 }] }) === undefined);
check("non-object → undefined", normalizeWidgetTimeline(null) === undefined && normalizeWidgetTimeline(7) === undefined);
check("sorts keyframes by at", (() => {
  const n = normalizeWidgetTimeline({ duration: 500, keyframes: [{ at: 100, opacity: 1 }, { at: 0, opacity: 0 }] });
  return n?.keyframes[0].at === 0 && n?.keyframes[1].at === 100;
})());
check("dedupes identical positions (last wins)", (() => {
  const n = normalizeWidgetTimeline({ duration: 500, keyframes: [{ at: 0, opacity: 0 }, { at: 0, opacity: 0.5 }, { at: 100, opacity: 1 }] });
  return n?.keyframes.length === 2 && n?.keyframes[0].opacity === 0.5;
})());
check("clamps `at` into 0..100", (() => {
  const n = normalizeWidgetTimeline({ duration: 500, keyframes: [{ at: -50, opacity: 0 }, { at: 999, opacity: 1 }] });
  return n?.keyframes[0].at === 0 && n?.keyframes[1].at === 100;
})());
check("clamps duration to the max", normalizeWidgetTimeline({ duration: 999999, keyframes: basic.keyframes })?.duration === TIMELINE_DURATION_MAX);
check("invalid duration falls back to default", normalizeWidgetTimeline({ duration: "x" as unknown as number, keyframes: basic.keyframes })?.duration === 1000);
check("drops an unknown easing", normalizeWidgetTimeline({ duration: 500, easing: "bounce" as never, keyframes: basic.keyframes })?.easing === undefined);
check("clamps scale + rotate + opacity + translate", (() => {
  const n = normalizeWidgetTimeline({ duration: 500, keyframes: [{ at: 0, scale: 99, rotate: 9999, opacity: 5, translateX: 99999 }, { at: 100, opacity: 1 }] });
  const k = n!.keyframes[0];
  return k.scale === 5 && k.rotate === 1080 && k.opacity === 1 && k.translateX === 2000;
})());
check("caps the keyframe count", (() => {
  const many = Array.from({ length: TIMELINE_MAX_KEYFRAMES + 6 }, (_, i) => ({ at: i, opacity: i / 100 }));
  return normalizeWidgetTimeline({ duration: 500, keyframes: many })?.keyframes.length === TIMELINE_MAX_KEYFRAMES;
})());
check("loop only when explicitly true", normalizeWidgetTimeline({ duration: 500, loop: true, keyframes: basic.keyframes })?.loop === true && normalizeWidgetTimeline(basic)?.loop === undefined);

check("hasWidgetTimeline mirrors normalize", hasWidgetTimeline(basic) && !hasWidgetTimeline({ duration: 500, keyframes: [{ at: 0 }] }));

// --- class name -------------------------------------------------------------
check("class name is a safe css ident", widgetTimelineClassName("Wgt #12/ab!") === "vc-tl-wgt12ab");
check("blank id → fallback", widgetTimelineClassName("") === "vc-tl-x");

// --- compile ----------------------------------------------------------------
{
  const out = compileWidgetTimeline(basic, "vc-tl-w1");
  check("compiles to a result", !!out && out.className === "vc-tl-w1");
  const css = out!.css;
  check("emits the @keyframes block", css.includes("@keyframes vc-tl-w1{"));
  check("emits 0% and 100% stops", css.includes("0%{") && css.includes("100%{"));
  check("emits opacity + transform", css.includes("opacity:0") && css.includes("transform:translate(0px, 20px)"));
  check("emits the class rule with duration + easing + both", css.includes(".vc-tl-w1{animation:vc-tl-w1 800ms ease-out 1 both}"));
  check("reduced-motion disables the animation", css.includes("@media (prefers-reduced-motion:reduce){.vc-tl-w1{animation:none}}"));
  check("no <, >, or javascript could leak (bounded numeric CSS only)", !/[<>]/.test(css));
}
check("loop compiles to infinite", compileWidgetTimeline({ duration: 500, loop: true, keyframes: basic.keyframes }, "vc-tl-x")!.css.includes(" infinite both}"));
check("scale + rotate compile into the transform", (() => {
  const out = compileWidgetTimeline({ duration: 500, keyframes: [{ at: 0, scale: 0.5, rotate: 45 }, { at: 100, scale: 1, rotate: 0 }] }, "vc-tl-z");
  return out!.css.includes("scale(0.5)") && out!.css.includes("rotate(45deg)");
})());
check("an unusable timeline compiles to undefined", compileWidgetTimeline({ duration: 500, keyframes: [{ at: 0 }] }, "vc-tl-bad") === undefined);

// --- WidgetRenderer wiring (zero-JS scoped <style> + class) -----------------
{
  const widget = {
    id: "w-tl1",
    type: "text",
    props: { text: "Animated" },
    animation: { timeline: basic },
  } as unknown as Parameters<typeof WidgetRenderer>[0]["widget"];

  const html = renderToStaticMarkup(createElement(WidgetRenderer, { widget }));
  check("renderer emits a scoped <style> for the timeline", html.includes("<style") && html.includes("@keyframes vc-tl-w-tl1"));
  check("renderer puts the timeline class on the wrapper", html.includes("vc-tl-w-tl1"));
  check("renderer keeps the widget content", html.includes("Animated"));
  check("rendered timeline CSS is reduced-motion-gated", html.includes("prefers-reduced-motion:reduce"));

  // A widget without a timeline emits no <style> (legacy output unchanged).
  const plain = renderToStaticMarkup(
    createElement(WidgetRenderer, { widget: { id: "w2", type: "text", props: { text: "Plain" } } as unknown as Parameters<typeof WidgetRenderer>[0]["widget"] }),
  );
  check("a non-timeline widget emits no <style>", !plain.includes("@keyframes vc-tl"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} animation-timeline assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ animation-timeline (M3) assertions passed.");
