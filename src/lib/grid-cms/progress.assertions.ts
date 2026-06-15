/**
 * progress.assertions — Phase W2 (progress / skill bars widget)
 *
 * Run: npx tsx src/lib/grid-cms/progress.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProgressWidget } from "./renderer/widgets/ProgressWidget";
import {
  MAX_PROGRESS_ITEMS,
  PROGRESS_TONES,
  addProgressItem,
  clampProgressValue,
  createDefaultProgressProps,
  deepCloneProgressProps,
  getProgressToneColor,
  moveProgressItem,
  normalizeProgressProps,
  normalizeProgressTone,
  removeProgressItem,
  setProgressOption,
  updateProgressItem,
} from "./progress-utils";
import { widgetRegistry } from "./widgets";
import type { ProgressWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("progress widget assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);
const render = (p: ProgressWidgetProps) => renderToStaticMarkup(createElement(ProgressWidget, { props: p }));

// --- model ---------------------------------------------------------------
check("PROGRESS_TONES has 6", PROGRESS_TONES.length === 6);
check("clampProgressValue clamps [0,100] + rounds", clampProgressValue(-5) === 0 && clampProgressValue(150) === 100 && clampProgressValue(33.7) === 34);
check("normalizeProgressTone coerces unknown → primary", normalizeProgressTone("zzz") === "primary" && normalizeProgressTone("success") === "success");
check("normalize repairs missing/dup ids", (() => {
  const n = normalizeProgressProps({ items: [{ id: "x", label: "a", value: 10, tone: "primary" }, { id: "x", label: "b", value: 20, tone: "accent" }] });
  return n.items.length === 2 && n.items[0].id !== n.items[1].id;
})());
check("normalize caps items + clamps values", (() => {
  const many = Array.from({ length: MAX_PROGRESS_ITEMS + 4 }, (_, i) => ({ id: "i" + i, label: "L", value: 200, tone: "primary" as const }));
  const n = normalizeProgressProps({ items: many });
  return n.items.length === MAX_PROGRESS_ITEMS && n.items[0].value === 100;
})());
check("showValue defaults true, respects false", normalizeProgressProps({ items: [] }).showValue === true && normalizeProgressProps({ items: [], showValue: false }).showValue === false);

const base: ProgressWidgetProps = { items: [
  { id: "a", label: "HTML", value: 80, tone: "primary" },
  { id: "b", label: "CSS", value: 65, tone: "accent" },
] };
check("addProgressItem appends", addProgressItem(base).items.length === 3);
check("removeProgressItem drops by id", removeProgressItem(base, "a").items.every((i) => i.id !== "a"));
check("moveProgressItem reorders", moveProgressItem(base, 0, 1).items[0].id === "b");
check("updateProgressItem clamps value", updateProgressItem(base, "a", { value: 999 }).items[0].value === 100);
check("setProgressOption toggles showValue", setProgressOption(base, { showValue: false }).showValue === false);
check("deepClone regenerates ids", (() => {
  const c = deepCloneProgressProps(base);
  return c.items[0].id !== "a" && c.items[1].id !== "b";
})());
check("getProgressToneColor: primary uses theme var, success fixed", getProgressToneColor("primary").includes("--cms-color-primary") && getProgressToneColor("success") === "#16a34a");

// --- registry / factory --------------------------------------------------
check("progress is registered", Boolean((widgetRegistry as Record<string, unknown>).progress));
check("createDefaultProgressProps seeds 3 items, unique ids", (() => {
  const p = createDefaultProgressProps();
  return p.items.length === 3 && new Set(p.items.map((i) => i.id)).size === 3;
})());

// --- render --------------------------------------------------------------
{
  const html = render({ items: [{ id: "a", label: "Design", value: 75, tone: "accent" }], showValue: true });
  check("renders the label", html.includes("Design"));
  check("renders the fill width %", html.includes("width:75%"));
  check("renders the value % when showValue", html.includes("75%"));
  check("has role=progressbar with aria-valuenow", html.includes('role="progressbar"') && html.includes('aria-valuenow="75"'));
  check("is RTL", html.includes('dir="rtl"'));
  check("no <script> (pure HTML/CSS)", !html.includes("<script"));
  check("no raw RGL", !RGL_RE.test(html));
}
check("showValue=false hides the % label (only the fill width remains)", (() => {
  const html = render({ items: [{ id: "a", label: "X", value: 40, tone: "primary" }], showValue: false });
  return html.includes("width:40%") && !html.includes(">40%<");
})());
check("empty items → renders nothing", render({ items: [] }) === "");

if (failures > 0) {
  console.error(`\n✗ ${failures} progress assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ progress widget assertions passed.");
