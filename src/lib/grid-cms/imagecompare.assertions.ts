/**
 * imagecompare.assertions — Phase W2 (image comparison slider)
 *
 * Run: npx tsx src/lib/grid-cms/imagecompare.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ImageCompareWidget } from "./renderer/widgets/ImageCompareWidget";
import {
  clampComparePosition,
  imageCompareReady,
  normalizeImageCompareProps,
  safeImageUrl,
  sectionsNeedCompareRuntime,
  setImageCompareOption,
} from "./imagecompare-utils";
import { widgetRegistry } from "./widgets";
import type { GridSection, ImageCompareWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("image compare assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);
const render = (p: ImageCompareWidgetProps) => renderToStaticMarkup(createElement(ImageCompareWidget, { props: p }));

// --- model ---------------------------------------------------------------
check("safeImageUrl allows relative + http(s)", safeImageUrl("/media/a.jpg") === "/media/a.jpg" && safeImageUrl("https://x.co/a.png") === "https://x.co/a.png");
check("safeImageUrl rejects unsafe", safeImageUrl("javascript:x") === "" && safeImageUrl("//evil") === "" && safeImageUrl("data:x") === "");
check("clampComparePosition → [0,100] default 50", clampComparePosition(undefined) === 50 && clampComparePosition(-5) === 0 && clampComparePosition(150) === 100);
check("normalize sanitises urls + clamps position", (() => {
  const n = normalizeImageCompareProps({ beforeUrl: "/b.jpg", afterUrl: "javascript:x", startPosition: 999 });
  return n.beforeUrl === "/b.jpg" && n.afterUrl === "" && n.startPosition === 100;
})());
check("setImageCompareOption updates + sanitises", setImageCompareOption({}, { afterUrl: "//evil", startPosition: 30 }).afterUrl === "" && setImageCompareOption({}, { startPosition: 30 }).startPosition === 30);
check("imageCompareReady needs both images", !imageCompareReady({ beforeUrl: "/b.jpg" }) && imageCompareReady({ beforeUrl: "/b.jpg", afterUrl: "/a.jpg" }));

// --- runtime gate ---------------------------------------------------------
function section(props: ImageCompareWidgetProps): GridSection {
  return {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: "w", type: "imageCompare", props }],
    layouts: { desktop: [] },
  };
}
check("sectionsNeedCompareRuntime true only when ready", sectionsNeedCompareRuntime([section({ beforeUrl: "/b.jpg", afterUrl: "/a.jpg" })]) && !sectionsNeedCompareRuntime([section({ beforeUrl: "/b.jpg" })]));

// --- registry ------------------------------------------------------------
check("imageCompare is registered", Boolean((widgetRegistry as Record<string, unknown>).imageCompare));

// --- render --------------------------------------------------------------
{
  const html = render({ beforeUrl: "/before.jpg", afterUrl: "/after.jpg", beforeLabel: "Old", afterLabel: "New", startPosition: 40 });
  check("renders both images", html.includes("/before.jpg") && html.includes("/after.jpg"));
  check("renders the before-clip class + handle", html.includes("vc-compare-before") && html.includes("vc-compare-handle"));
  check("sets the --vc-pos start position", html.includes("--vc-pos:40%"));
  check("data-compare marker present (runtime target)", html.includes("data-compare"));
  check("renders both labels", html.includes("Old") && html.includes("New"));
  check("no inline <script> (runtime injected by page)", !html.includes("<script"));
  check("no raw RGL", !RGL_RE.test(html));
}
check("missing an image → renders nothing", render({ beforeUrl: "/b.jpg" }) === "");

// --- orientation ---------------------------------------------------------
check("orientation defaults to horizontal", normalizeImageCompareProps({}).orientation === "horizontal");
check("orientation normalises vertical", normalizeImageCompareProps({ orientation: "vertical" }).orientation === "vertical");
check("setImageCompareOption sets orientation", setImageCompareOption({}, { orientation: "vertical" }).orientation === "vertical");
{
  const v = render({ beforeUrl: "/b.jpg", afterUrl: "/a.jpg", orientation: "vertical" });
  check("vertical render adds class + data attr", v.includes("vc-compare-vertical") && v.includes('data-compare-orientation="vertical"'));
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines vertical clip + handle", css.includes(".vc-compare-vertical .vc-compare-before") && css.includes(".vc-compare-vertical .vc-compare-handle"));
  const runtime = readFileSync("public/runtime/compare.js", "utf8");
  check("compare.js handles vertical (clientY)", runtime.includes("clientY") && runtime.includes("data-compare-orientation"));
}

// --- runtime file ---------------------------------------------------------
{
  const runtime = readFileSync("public/runtime/compare.js", "utf8");
  check("compare.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
  check("compare.js sets --vc-pos + targets [data-compare]", runtime.includes("--vc-pos") && runtime.includes("data-compare"));
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines vc-compare clip + handle", css.includes(".vc-compare-before") && css.includes(".vc-compare-handle"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} image compare assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ image compare assertions passed.");
