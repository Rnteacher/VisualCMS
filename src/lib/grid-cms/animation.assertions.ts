/**
 * animation.assertions — Phase B2a
 *
 * Pure assertions for the entrance-animation model + emitter. Run:
 *   npx tsx src/lib/grid-cms/animation.assertions.ts
 */

import {
  ANIMATION_DURATION_DEFAULT,
  ANIMATION_DURATION_MAX,
  getEntranceAnimationClassName,
  getEntranceAnimationDataAttributes,
  getExitAnimationDataAttributes,
  getEntranceAnimationStyle,
  getHoverEffectClassName,
  getMouseParallaxClassName,
  getMouseParallaxDataAttributes,
  hasExitAnimation,
  hasMouseParallax,
  hasRuntimeEntranceAnimation,
  hasViewportEntranceAnimation,
  normalizeWidgetAnimation,
  sectionsHaveViewportAnimation,
  sectionsNeedAnimationRuntime,
  sectionsNeedMousefxRuntime,
  PARALLAX_DEPTH_PX,
  validateWidgetAnimation,
} from "./animation";
import type { GridSection } from "./schema";
import { readFileSync } from "node:fs";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("animation assertions");

// --- className -----------------------------------------------------------
check(
  "no animation → no class",
  getEntranceAnimationClassName(undefined) === undefined,
);
check(
  "fadeIn → vc-anim vc-anim-fadeIn",
  getEntranceAnimationClassName({ entrance: { presetId: "fadeIn" } }) ===
    "vc-anim vc-anim-fadeIn",
);
check(
  "slideUp → vc-anim vc-anim-slideUp",
  getEntranceAnimationClassName({ entrance: { presetId: "slideUp" } }) ===
    "vc-anim vc-anim-slideUp",
);

// --- inline style --------------------------------------------------------
check(
  "default duration + easing when unset",
  (() => {
    const s = getEntranceAnimationStyle({ entrance: { presetId: "fadeIn" } });
    return (
      s?.animationDuration === `${ANIMATION_DURATION_DEFAULT}ms` &&
      s?.animationTimingFunction === "ease-out" &&
      s?.animationDelay === undefined
    );
  })(),
);
check(
  "explicit duration/delay/easing are emitted (easing mapped to CSS)",
  (() => {
    const s = getEntranceAnimationStyle({
      entrance: { presetId: "zoomIn", duration: 800, delay: 200, easing: "easeInOut" },
    });
    return (
      s?.animationDuration === "800ms" &&
      s?.animationDelay === "200ms" &&
      s?.animationTimingFunction === "ease-in-out"
    );
  })(),
);

// --- normalizer ----------------------------------------------------------
check(
  "normalizes a valid entrance",
  (() => {
    const n = normalizeWidgetAnimation({
      entrance: { presetId: "slideLeft", duration: 500, delay: 100, easing: "easeIn" },
    });
    return (
      n?.entrance?.presetId === "slideLeft" &&
      n.entrance.duration === 500 &&
      n.entrance.delay === 100 &&
      n.entrance.easing === "easeIn"
    );
  })(),
);
check(
  "drops an entrance with an unknown preset (fail-safe)",
  normalizeWidgetAnimation({ entrance: { presetId: "explode" } }) === undefined,
);
check(
  "clamps an out-of-range duration",
  normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", duration: 999999 } })
    ?.entrance?.duration === ANIMATION_DURATION_MAX,
);
check(
  "drops an unknown easing but keeps the preset",
  (() => {
    const n = normalizeWidgetAnimation({
      entrance: { presetId: "fadeIn", easing: "wobble" },
    });
    return n?.entrance?.presetId === "fadeIn" && n.entrance.easing === undefined;
  })(),
);
check(
  "no entrance → undefined",
  normalizeWidgetAnimation({}) === undefined,
);

// --- validator -----------------------------------------------------------
check(
  "validator accepts a valid animation",
  validateWidgetAnimation({ entrance: { presetId: "blurIn", duration: 700 } }).ok,
);
check("validator accepts undefined", validateWidgetAnimation(undefined).ok);
check(
  "validator rejects an unknown preset",
  !validateWidgetAnimation({ entrance: { presetId: "nope" } }).ok,
);
check(
  "validator rejects an out-of-range duration",
  !validateWidgetAnimation({ entrance: { presetId: "fadeIn", duration: 99999 } }).ok,
);
check(
  "validator rejects an unknown entrance key",
  !validateWidgetAnimation({ entrance: { presetId: "fadeIn", loop: true } }).ok,
);
check(
  "validator rejects an unknown top-level key",
  !validateWidgetAnimation({ entrance: { presetId: "fadeIn" }, exit: {} }).ok,
);

// --- B2b: viewport trigger -----------------------------------------------
check(
  "load trigger (absent) → keyframe class, no data attr",
  (() => {
    const a = { entrance: { presetId: "fadeIn" as const } };
    return (
      getEntranceAnimationClassName(a) === "vc-anim vc-anim-fadeIn" &&
      getEntranceAnimationDataAttributes(a) === undefined &&
      !hasViewportEntranceAnimation(a)
    );
  })(),
);
check(
  "viewport trigger → data attr, NO keyframe class (visible at rest)",
  (() => {
    const a = { entrance: { presetId: "slideUp" as const, trigger: "viewport" as const } };
    return (
      getEntranceAnimationClassName(a) === undefined &&
      getEntranceAnimationDataAttributes(a)?.["data-anim-viewport"] === "slideUp" &&
      hasViewportEntranceAnimation(a)
    );
  })(),
);
check(
  "viewport trigger still emits inline timing",
  getEntranceAnimationStyle({
    entrance: { presetId: "zoomIn", trigger: "viewport", duration: 700 },
  })?.animationDuration === "700ms",
);
check(
  "normalize keeps an explicit viewport trigger",
  normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport" } })
    ?.entrance?.trigger === "viewport",
);
check(
  "normalize drops a redundant load trigger (default)",
  normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "load" } })
    ?.entrance?.trigger === undefined,
);
check(
  "normalize drops an unknown trigger",
  normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "hover" } })
    ?.entrance?.trigger === undefined,
);
check(
  "validator rejects an unknown trigger",
  !validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "scroll" } }).ok,
);
check(
  "validator accepts a viewport trigger",
  validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport" } }).ok,
);

// --- sectionsHaveViewportAnimation (runtime-load gate) -------------------
function sec(widgets: GridSection["widgets"]): GridSection {
  return {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    widgets,
    layouts: {},
  };
}
check(
  "no viewport animation → false",
  !sectionsHaveViewportAnimation([
    sec([{ id: "w", type: "text", props: { text: "x" }, animation: { entrance: { presetId: "fadeIn" } } }]),
  ]),
);
check(
  "a top-level viewport animation → true",
  sectionsHaveViewportAnimation([
    sec([{ id: "w", type: "text", props: { text: "x" }, animation: { entrance: { presetId: "fadeIn", trigger: "viewport" } } }]),
  ]),
);
check(
  "a nested (tabs panel) viewport animation → true",
  sectionsHaveViewportAnimation([
    sec([
      {
        id: "t",
        type: "tabs",
        props: {
          panels: [
            {
              id: "p",
              title: "P",
              sections: [
                sec([{ id: "nw", type: "text", props: { text: "y" }, animation: { entrance: { presetId: "zoomIn", trigger: "viewport" } } }]),
              ],
            },
          ],
        },
      },
    ]),
  ]),
);
check("empty/undefined sections → false", !sectionsHaveViewportAnimation(undefined));

// --- B2c: click / time triggers ------------------------------------------
check(
  "click trigger → data-anim-click, no keyframe class at rest",
  getEntranceAnimationClassName({ entrance: { presetId: "fadeIn", trigger: "click" } }) === undefined &&
    getEntranceAnimationDataAttributes({ entrance: { presetId: "fadeIn", trigger: "click" } })?.["data-anim-click"] === "fadeIn",
);
check(
  "time trigger → data-anim-time + data-anim-after carries the delay",
  (() => {
    const d = getEntranceAnimationDataAttributes({
      entrance: { presetId: "zoomIn", trigger: "time", delay: 1500 },
    });
    return d?.["data-anim-time"] === "zoomIn" && d?.["data-anim-after"] === "1500";
  })(),
);
check(
  "time trigger → no CSS animation-delay (runtime timeout owns the wait)",
  getEntranceAnimationStyle({ entrance: { presetId: "zoomIn", trigger: "time", delay: 1500 } })?.animationDelay === undefined,
);
check(
  "load trigger with delay → CSS animation-delay still emitted",
  getEntranceAnimationStyle({ entrance: { presetId: "fadeIn", delay: 200 } })?.animationDelay === "200ms",
);
check(
  "validator accepts click and time triggers",
  validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "click" } }).ok &&
    validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "time" } }).ok,
);
check(
  "normalizer keeps a click trigger",
  normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "click" } })?.entrance?.trigger === "click",
);

// --- B2c: hover effects (pure CSS) ---------------------------------------
check(
  "hover effect → vc-hover vc-hover-grow",
  getHoverEffectClassName({ hover: "grow" }) === "vc-hover vc-hover-grow",
);
check("unknown/absent hover → no class", getHoverEffectClassName({}) === undefined);
check(
  "normalizer keeps a known hover, drops an unknown one",
  normalizeWidgetAnimation({ hover: "lift" })?.hover === "lift" &&
    normalizeWidgetAnimation({ hover: "spin" }) === undefined,
);
check(
  "hover survives alongside an entrance",
  (() => {
    const n = normalizeWidgetAnimation({ entrance: { presetId: "fadeIn" }, hover: "tilt" });
    return n?.entrance?.presetId === "fadeIn" && n?.hover === "tilt";
  })(),
);
check(
  "validator rejects an unknown hover effect",
  !validateWidgetAnimation({ hover: "spin" }).ok,
);
check(
  "hover-only animation needs no runtime",
  !hasRuntimeEntranceAnimation({ hover: "grow" }) &&
    !sectionsNeedAnimationRuntime([sec([{ id: "w", type: "text", props: { text: "x" }, animation: { hover: "grow" } }])]),
);

// --- B2c: runtime-load gate covers all non-load triggers -----------------
check(
  "load entrance needs no runtime",
  !hasRuntimeEntranceAnimation({ entrance: { presetId: "fadeIn" } }),
);
check(
  "click/time/viewport entrances need the runtime",
  hasRuntimeEntranceAnimation({ entrance: { presetId: "fadeIn", trigger: "click" } }) &&
    hasRuntimeEntranceAnimation({ entrance: { presetId: "fadeIn", trigger: "time" } }) &&
    hasRuntimeEntranceAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport" } }),
);
check(
  "sectionsNeedAnimationRuntime true for a nested click entrance",
  sectionsNeedAnimationRuntime([
    sec([
      {
        id: "t",
        type: "tabs",
        props: {
          panels: [
            {
              id: "p",
              title: "P",
              sections: [
                sec([{ id: "nw", type: "text", props: { text: "y" }, animation: { entrance: { presetId: "zoomIn", trigger: "click" } } }]),
              ],
            },
          ],
        },
      },
    ]),
  ]),
);
check(
  "sectionsNeedAnimationRuntime false for load-only page",
  !sectionsNeedAnimationRuntime([
    sec([{ id: "w", type: "text", props: { text: "x" }, animation: { entrance: { presetId: "fadeIn" } } }]),
  ]),
);

// --- B2 replay (viewport re-entry) ---------------------------------------
{
  const replayAnim = normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport", replay: true } });
  check("normalize keeps replay for a viewport entrance", replayAnim?.entrance?.replay === true);
  const loadReplay = normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "load", replay: true } });
  check("replay dropped for a non-viewport (load) entrance", loadReplay?.entrance?.replay === undefined);
  const noReplay = normalizeWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport" } });
  check("replay omitted when not set", noReplay?.entrance?.replay === undefined);

  check("validate accepts replay boolean", validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport", replay: true } }).ok);
  check("validate rejects non-boolean replay", !validateWidgetAnimation({ entrance: { presetId: "fadeIn", trigger: "viewport", replay: "yes" } }).ok);

  const attrs = getEntranceAnimationDataAttributes({ entrance: { presetId: "fadeIn", trigger: "viewport", replay: true } });
  check("viewport+replay emits data-anim-replay", attrs?.["data-anim-viewport"] === "fadeIn" && attrs?.["data-anim-replay"] === "");
  const attrsNoReplay = getEntranceAnimationDataAttributes({ entrance: { presetId: "fadeIn", trigger: "viewport" } });
  check("viewport without replay emits no data-anim-replay", attrsNoReplay?.["data-anim-replay"] === undefined);

  const runtime = readFileSync("public/runtime/animations.js", "utf8");
  check("animations.js honours data-anim-replay (keeps observing / resets on exit)", runtime.includes("data-anim-replay") && runtime.includes("resetViewport"));
}

// --- B2 exit animation (viewport-leave) -----------------------------------
{
  const exitAnim = normalizeWidgetAnimation({ exit: { presetId: "slideUp" } });
  check("normalize keeps a valid exit animation", exitAnim?.exit?.presetId === "slideUp");
  check("normalize drops an exit with an invalid preset", normalizeWidgetAnimation({ exit: { presetId: "nope" } }) === undefined);
  check("an exit-only animation is retained (not dropped as empty)", !!normalizeWidgetAnimation({ exit: { presetId: "fadeIn" } }));

  check("validate accepts a valid exit", validateWidgetAnimation({ exit: { presetId: "zoomIn" } }).ok);
  check("validate rejects an exit with an unknown key", !validateWidgetAnimation({ exit: { presetId: "zoomIn", duration: 200 } }).ok);
  check("validate rejects an exit with a bad preset", !validateWidgetAnimation({ exit: { presetId: "bogus" } }).ok);

  check("getExitAnimationDataAttributes emits data-anim-exit", getExitAnimationDataAttributes({ exit: { presetId: "slideDown" } })?.["data-anim-exit"] === "slideDown");
  check("no exit → no data-anim-exit", getExitAnimationDataAttributes({ entrance: { presetId: "fadeIn" } }) === undefined);
  check("hasExitAnimation true for a valid exit", hasExitAnimation({ exit: { presetId: "fadeIn" } }));

  // Gating: an exit-only widget needs the animation runtime.
  const sec: GridSection = {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: "w", type: "text", props: { text: "x" }, animation: { exit: { presetId: "fadeIn" } } }],
    layouts: { desktop: [{ widgetId: "w", col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
  check("exit-only widget needs the animation runtime", sectionsNeedAnimationRuntime([sec]));

  const runtime = readFileSync("public/runtime/animations.js", "utf8");
  check("animations.js handles exit (initExit + data-anim-exit + vc-anim-out)", runtime.includes("initExit") && runtime.includes("data-anim-exit") && runtime.includes("vc-anim-out"));
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines reversed exit classes", css.includes(".vc-anim-out") && /\.vc-anim-out\s*{[\s\S]*animation-direction:\s*reverse/.test(css));
  check("globals.css disables exit under reduced-motion", /prefers-reduced-motion[\s\S]*vc-anim-out[\s\S]*animation:\s*none/.test(css));
}

// --- M3 mouse-parallax ----------------------------------------------------
{
  // normalize / validate
  const p = normalizeWidgetAnimation({ parallax: { depth: "medium" } });
  check("normalize keeps a valid parallax", p?.parallax?.depth === "medium");
  check("a parallax-only animation is retained (not dropped as empty)", !!normalizeWidgetAnimation({ parallax: { depth: "subtle" } }));
  check("normalize drops an invalid parallax depth", normalizeWidgetAnimation({ parallax: { depth: "extreme" } }) === undefined);
  check("parallax survives alongside an entrance + hover", (() => {
    const n = normalizeWidgetAnimation({ entrance: { presetId: "fadeIn" }, hover: "lift", parallax: { depth: "strong" } });
    return n?.entrance?.presetId === "fadeIn" && n?.hover === "lift" && n?.parallax?.depth === "strong";
  })());
  check("validate accepts a valid parallax", validateWidgetAnimation({ parallax: { depth: "subtle" } }).ok);
  check("validate rejects a bad parallax depth", !validateWidgetAnimation({ parallax: { depth: "nope" } }).ok);
  check("validate rejects an unknown parallax key", !validateWidgetAnimation({ parallax: { depth: "medium", speed: 2 } }).ok);
  check("validate rejects a non-object parallax", !validateWidgetAnimation({ parallax: "fast" }).ok);

  // emitters
  check("hasMouseParallax true for valid, false otherwise", hasMouseParallax({ parallax: { depth: "medium" } }) && !hasMouseParallax({ hover: "grow" }) && !hasMouseParallax(undefined));
  check("class is vc-mousefx (composes via CSS translate)", getMouseParallaxClassName({ parallax: { depth: "medium" } }) === "vc-mousefx");
  check("no parallax → no class", getMouseParallaxClassName({ entrance: { presetId: "fadeIn" } }) === undefined);
  check("data-mousefx carries the bounded max px for the depth", getMouseParallaxDataAttributes({ parallax: { depth: "strong" } })?.["data-mousefx"] === String(PARALLAX_DEPTH_PX.strong));
  check("subtle < medium < strong (monotonic travel)", PARALLAX_DEPTH_PX.subtle < PARALLAX_DEPTH_PX.medium && PARALLAX_DEPTH_PX.medium < PARALLAX_DEPTH_PX.strong);
  check("no parallax → no data attr", getMouseParallaxDataAttributes({ hover: "grow" }) === undefined);

  // runtime gate (top-level + nested) + zero-JS for non-parallax pages
  check("parallax widget needs the mousefx runtime", sectionsNeedMousefxRuntime([sec([{ id: "w", type: "text", props: { text: "x" }, animation: { parallax: { depth: "subtle" } } }])]));
  check("no-parallax page needs no mousefx runtime", !sectionsNeedMousefxRuntime([sec([{ id: "w", type: "text", props: { text: "x" }, animation: { hover: "grow" } }])]));
  check("nested (tabs panel) parallax → needs the runtime", sectionsNeedMousefxRuntime([
    sec([{ id: "t", type: "tabs", props: { panels: [{ id: "p", title: "P", sections: [sec([{ id: "nw", type: "text", props: { text: "y" }, animation: { parallax: { depth: "medium" } } }])] }] } }]),
  ]));
  check("empty/undefined sections → no mousefx runtime", !sectionsNeedMousefxRuntime(undefined) && !sectionsNeedMousefxRuntime([]));

  // runtime + CSS contracts (safe by construction)
  const runtime = readFileSync("public/runtime/mousefx.js", "utf8");
  check("mousefx.js guards reduced-motion + fine pointer", runtime.includes("prefers-reduced-motion") && runtime.includes("pointer: fine"));
  check("mousefx.js reads data-mousefx + drives --mfx-x/--mfx-y", runtime.includes("data-mousefx") && runtime.includes("--mfx-x") && runtime.includes("--mfx-y"));
  check("mousefx.js throttles via requestAnimationFrame", runtime.includes("requestAnimationFrame"));
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css .vc-mousefx uses the independent translate property", /\.vc-mousefx\s*{[\s\S]*translate:\s*var\(--mfx-x/.test(css));
  check("globals.css disables parallax under reduced-motion", /prefers-reduced-motion[\s\S]*vc-mousefx[\s\S]*translate:\s*none/.test(css));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} animation assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ animation assertions passed.");
