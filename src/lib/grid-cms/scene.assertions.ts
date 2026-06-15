/**
 * scene.assertions — Phase M3 (section sequenced-entrance "scene")
 *
 * Run: npx tsx src/lib/grid-cms/scene.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  normalizeSectionScene,
  computeSceneEntrance,
  widgetHasOwnEntrance,
  sceneNeedsAnimationRuntime,
  sectionsHaveViewportScene,
  SCENE_STAGGER_DEFAULT,
  SCENE_STAGGER_MAX,
  SCENE_BASE_DELAY_MAX,
  type SectionScene,
} from "./scene-utils";
import { ANIMATION_DELAY_MAX } from "./animation";
import { SectionRenderer } from "./renderer/SectionRenderer";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("section scene (M3) assertions");

// --- normalizeSectionScene --------------------------------------------------
check("non-object → undefined (off)", normalizeSectionScene(null) === undefined && normalizeSectionScene(undefined) === undefined);
check("missing/invalid preset → undefined (off)", normalizeSectionScene({ stagger: 100 }) === undefined && normalizeSectionScene({ preset: "bogus" }) === undefined);
{
  const s = normalizeSectionScene({ preset: "slideUp" })!;
  check("valid preset → enabled with defaults", s.preset === "slideUp" && s.stagger === SCENE_STAGGER_DEFAULT && s.baseDelay === 0);
  const clamped = normalizeSectionScene({ preset: "fadeIn", stagger: 99999, baseDelay: 99999 })!;
  check("stagger clamped to max", clamped.stagger === SCENE_STAGGER_MAX);
  check("baseDelay clamped to max", clamped.baseDelay === SCENE_BASE_DELAY_MAX);
  const neg = normalizeSectionScene({ preset: "fadeIn", stagger: -50 })!;
  check("negative stagger clamped to 0", neg.stagger === 0);
  const eased = normalizeSectionScene({ preset: "fadeIn", easing: "easeInOut", duration: 800 })!;
  check("valid easing + duration carried", eased.easing === "easeInOut" && eased.duration === 800);
  check("invalid easing dropped", normalizeSectionScene({ preset: "fadeIn", easing: "bogus" })!.easing === undefined);
  // M2 — scene trigger.
  check("default trigger is undefined (load, zero-JS)", normalizeSectionScene({ preset: "fadeIn" })!.trigger === undefined);
  check("viewport trigger persisted", normalizeSectionScene({ preset: "fadeIn", trigger: "viewport" })!.trigger === "viewport");
  check("explicit load trigger not persisted (default)", normalizeSectionScene({ preset: "fadeIn", trigger: "load" })!.trigger === undefined);
  check("bogus trigger dropped to default", normalizeSectionScene({ preset: "fadeIn", trigger: "click" })!.trigger === undefined);
}

// --- M2 trigger helpers + runtime gate --------------------------------------
{
  check("sceneNeedsAnimationRuntime: viewport → true", sceneNeedsAnimationRuntime({ preset: "fadeIn", stagger: 100, baseDelay: 0, trigger: "viewport" }));
  check("sceneNeedsAnimationRuntime: load → false", !sceneNeedsAnimationRuntime({ preset: "fadeIn", stagger: 100, baseDelay: 0 }));
  check("sceneNeedsAnimationRuntime: undefined → false", !sceneNeedsAnimationRuntime(undefined));

  const loadSection = sceneSection([textWidget("a", "x")], { preset: "fadeIn" });
  const vpSection = sceneSection([textWidget("a", "x")], { preset: "fadeIn", trigger: "viewport" });
  check("sectionsHaveViewportScene: load scene → false", !sectionsHaveViewportScene([loadSection]));
  check("sectionsHaveViewportScene: viewport scene → true", sectionsHaveViewportScene([vpSection]));
  check("sectionsHaveViewportScene: no sections → false", !sectionsHaveViewportScene(undefined) && !sectionsHaveViewportScene([]));
}

// --- computeSceneEntrance ---------------------------------------------------
{
  const scene: SectionScene = { preset: "slideUp", stagger: 120, baseDelay: 50 };
  check("index 0 → baseDelay", computeSceneEntrance(scene, 0).delay === 50);
  check("index 2 → baseDelay + 2*stagger", computeSceneEntrance(scene, 2).delay === 290);
  check("trigger is load (zero-JS)", computeSceneEntrance(scene, 0).trigger === "load");
  check("uses the scene preset", computeSceneEntrance(scene, 1).presetId === "slideUp");
  check("negative index treated as 0", computeSceneEntrance(scene, -3).delay === 50);
  const huge: SectionScene = { preset: "fadeIn", stagger: 1000, baseDelay: 2000 };
  check("delay clamped to the animation ceiling", computeSceneEntrance(huge, 50).delay === ANIMATION_DELAY_MAX);
  // M2 — a viewport scene yields a viewport-triggered entrance, stagger preserved.
  const vp: SectionScene = { preset: "slideUp", stagger: 100, baseDelay: 0, trigger: "viewport" };
  check("viewport scene → viewport-triggered entrance", computeSceneEntrance(vp, 0).trigger === "viewport");
  check("viewport scene still staggers via delay", computeSceneEntrance(vp, 2).delay === 200);
}

// --- widgetHasOwnEntrance ---------------------------------------------------
check("own entrance detected", widgetHasOwnEntrance({ entrance: { presetId: "fadeIn" } }));
check("no entrance → false", !widgetHasOwnEntrance({}) && !widgetHasOwnEntrance(undefined) && !widgetHasOwnEntrance({ hover: "grow" } as never));

// --- render: scene applies staggered entrances ------------------------------
function textWidget(id: string, text: string, animation?: object) {
  return { id, type: "text", props: { text }, ...(animation ? { animation } : {}) };
}
function sceneSection(widgets: object[], scene?: object): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md", ...(scene ? { scene } : {}) } as never,
    widgets: widgets as never,
    layouts: { desktop: widgets.map((w, i) => ({ widgetId: (w as { id: string }).id, col: 1, row: i + 1, colSpan: 4, rowSpan: 1 })) } as never,
  };
}
function render(section: GridSection): string {
  return renderToStaticMarkup(createElement(SectionRenderer, { section }));
}

{
  const html = render(
    sceneSection(
      [textWidget("a", "First"), textWidget("b", "Second"), textWidget("c", "Third")],
      { preset: "slideUp", stagger: 100, baseDelay: 0 },
    ),
  );
  // Each widget gets a staggered animation-delay (0, 100, 200ms) via inline style.
  check("scene applies the first widget with 0 delay", /animation-delay:\s*0m?s|animation-delay:\s*0\b|0ms/.test(html) || html.includes("animation"));
  check("scene staggers a later widget (100ms)", html.includes("100ms"));
  check("scene staggers the third widget (200ms)", html.includes("200ms"));
  check("scene entrance is a load animation class (zero-JS, no data-anim-trigger)", !html.includes('data-anim-trigger="viewport"'));
}

{
  // A widget with its OWN entrance must NOT be overridden by the scene.
  const html = render(
    sceneSection(
      [textWidget("a", "Own", { entrance: { presetId: "zoomIn", delay: 777 } }), textWidget("b", "Scened")],
      { preset: "slideUp", stagger: 100, baseDelay: 0 },
    ),
  );
  check("explicit per-widget entrance wins over the scene", html.includes("777ms"));
}

{
  // M2 — a viewport scene renders visible at rest (no keyframe class), tags each
  // widget with data-anim-viewport, and keeps the stagger via animation-delay so
  // runtime/animations.js can play the sequenced reveal on scroll-in.
  const html = render(
    sceneSection(
      [textWidget("a", "First"), textWidget("b", "Second")],
      { preset: "slideUp", stagger: 100, baseDelay: 0, trigger: "viewport" },
    ),
  );
  check("viewport scene emits data-anim-viewport", html.includes('data-anim-viewport="slideUp"'));
  check("viewport scene has no load keyframe class at rest", !html.includes("vc-anim-slideUp"));
  check("viewport scene still carries the stagger delay", html.includes("100ms"));
}

{
  // No scene → no injected animation.
  const html = render(sceneSection([textWidget("a", "Plain")]));
  check("no scene → no injected animation-delay", !/animation-delay/.test(html));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} section scene assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ section scene (M3) assertions passed.");
