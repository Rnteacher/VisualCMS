/**
 * rating.assertions — Phase W2 (star rating widget)
 *
 * Run: npx tsx src/lib/grid-cms/rating.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RatingWidget } from "./renderer/widgets/RatingWidget";
import {
  MAX_RATING_STARS,
  clampRatingMax,
  clampRatingValue,
  normalizeRatingProps,
  setRatingOption,
  starFillPercent,
} from "./rating-utils";
import { widgetRegistry } from "./widgets";
import type { RatingWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("rating widget assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);
const render = (p: RatingWidgetProps) => renderToStaticMarkup(createElement(RatingWidget, { props: p }));

// --- model ---------------------------------------------------------------
check("clampRatingMax → [1,10] default 5", clampRatingMax(undefined) === 5 && clampRatingMax(0) === 1 && clampRatingMax(99) === MAX_RATING_STARS);
check("clampRatingValue rounds to 0.5 + clamps to max", clampRatingValue(3.7, 5) === 3.5 && clampRatingValue(-1, 5) === 0 && clampRatingValue(9, 5) === 5);
check("normalize defaults (max 5, showValue true)", (() => {
  const n = normalizeRatingProps({ value: 4.5 });
  return n.max === 5 && n.value === 4.5 && n.showValue === true;
})());
check("setRatingOption re-clamps value when max shrinks", setRatingOption({ value: 4.5, max: 5 }, { max: 3 }).value === 3);
check("setRatingOption toggles showValue + sets label", (() => {
  const p = setRatingOption({ value: 3 }, { showValue: false, label: "Reviews" });
  return p.showValue === false && p.label === "Reviews";
})());
check("starFillPercent: full / half / empty", starFillPercent(1, 4.5) === 100 && starFillPercent(5, 4.5) === 50 && starFillPercent(6, 4.5) === 0);

// --- registry ------------------------------------------------------------
check("rating is registered", Boolean((widgetRegistry as Record<string, unknown>).rating));
check("rating default value 4.5 / max 5", (() => {
  const d = widgetRegistry.rating.defaultProps as RatingWidgetProps;
  return d.value === 4.5 && d.max === 5;
})());

// --- render --------------------------------------------------------------
{
  const html = render({ value: 4.5, max: 5, label: "Quality", showValue: true });
  check("renders the label", html.includes("Quality"));
  check("renders max star svgs", (html.match(/<svg/g) ?? []).length >= 5);
  check("renders a half-filled star (width:50%)", html.includes("width:50%"));
  check("renders the numeric value / max", html.includes("4.5") && html.includes("/ 5"));
  check("has role=img with an aria-label", html.includes('role="img"') && html.includes("aria-label"));
  check("no <script> (pure SVG/CSS)", !html.includes("<script"));
  check("no raw RGL", !RGL_RE.test(html));
}
// The numeric value/max stays in the aria-label (a11y); only the VISIBLE span
// (tabular-nums) is hidden when showValue=false.
check("showValue=false hides the visible numeric span", !render({ value: 3, max: 5, showValue: false }).includes("tabular-nums") && render({ value: 3, max: 5, showValue: true }).includes("tabular-nums"));
check("custom max renders that many stars", (render({ value: 2, max: 3 }).match(/relative inline-block/g) ?? []).length === 3);

if (failures > 0) {
  console.error(`\n✗ ${failures} rating assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ rating widget assertions passed.");
