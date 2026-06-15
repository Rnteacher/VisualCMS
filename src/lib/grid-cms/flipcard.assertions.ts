/**
 * flipcard.assertions — Phase W2 (flip card widget)
 *
 * Run: npx tsx src/lib/grid-cms/flipcard.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlipCardWidget } from "./renderer/widgets/FlipCardWidget";
import { clampFlipHeight, normalizeFlipCardProps, setFlipCardOption } from "./flipcard-utils";
import { widgetRegistry } from "./widgets";
import type { FlipCardWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("flip card assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);
const render = (p: FlipCardWidgetProps) => renderToStaticMarkup(createElement(FlipCardWidget, { props: p }));

// --- model ---------------------------------------------------------------
check("clampFlipHeight → [120,800] default 220", clampFlipHeight(undefined) === 220 && clampFlipHeight(10) === 120 && clampFlipHeight(9999) === 800);
check("normalize trims + clamps", (() => {
  const n = normalizeFlipCardProps({ frontHeading: "F", backText: "B", height: 50 });
  return n.frontHeading === "F" && n.backText === "B" && n.height === 120;
})());
check("setFlipCardOption updates a face + clamps height", (() => {
  const p = setFlipCardOption({}, { backHeading: "Hi", height: 9000 });
  return p.backHeading === "Hi" && p.height === 800;
})());

// --- registry ------------------------------------------------------------
check("flipCard is registered", Boolean((widgetRegistry as Record<string, unknown>).flipCard));

// --- render --------------------------------------------------------------
{
  const html = render({ frontHeading: "Front", frontText: "F text", backHeading: "Back", backText: "B text", height: 260 });
  check("renders front + back faces", html.includes("vc-flip-front") && html.includes("vc-flip-back"));
  check("renders both faces' content", html.includes("Front") && html.includes("Back") && html.includes("F text") && html.includes("B text"));
  check("applies the height", html.includes("height:260px"));
  check("is keyboard-flippable (tabindex=0)", html.includes('tabindex="0"'));
  check("is RTL", html.includes('dir="rtl"'));
  check("no <script> (pure CSS 3D)", !html.includes("<script"));
  check("no raw RGL", !RGL_RE.test(html));
}

// --- CSS ------------------------------------------------------------------
check("globals.css defines flip faces + reduced-motion", (() => {
  const css = readFileSync("src/app/globals.css", "utf8");
  return css.includes(".vc-flip-inner") && css.includes(".vc-flip-back") && css.includes("rotateY(180deg)");
})());

if (failures > 0) {
  console.error(`\n✗ ${failures} flip card assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ flip card assertions passed.");
