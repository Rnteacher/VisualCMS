/**
 * pricing.assertions — Phase W2 (pricing table widget)
 *
 * Run: npx tsx src/lib/grid-cms/pricing.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PricingWidget } from "./renderer/widgets/PricingWidget";
import {
  MAX_PRICING_FEATURES,
  MAX_PRICING_PLANS,
  addPricingFeature,
  addPricingPlan,
  createDefaultPricingProps,
  deepClonePricingProps,
  genPricingPlanId,
  getPricingColumnsClass,
  movePricingPlan,
  normalizePricingProps,
  removePricingPlan,
  setPricingOption,
  updatePricingFeature,
  updatePricingPlan,
} from "./pricing-utils";
import { widgetRegistry } from "./widgets";
import { he } from "@/lib/i18n/he";
import type { PricingWidgetProps } from "./schema";

const pricingT = he.admin.pages.detail.structuredEditor.widgetEditor.pricing;

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("pricing widget assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: PricingWidgetProps): string {
  return renderToStaticMarkup(createElement(PricingWidget, { props }));
}

const sample: PricingWidgetProps = {
  columns: 3,
  plans: [
    { id: "a", name: "Basic", price: "₪0", period: "/mo", features: ["One", "Two"], ctaLabel: "Start", ctaHref: "/signup" },
    { id: "b", name: "Pro", price: "₪99", features: ["All of Basic", "Priority"], featured: true, ctaLabel: "Buy", ctaHref: "javascript:alert(1)" },
  ],
};

// --- normalize -----------------------------------------------------------
check("normalize repairs missing/duplicate ids", (() => {
  const n = normalizePricingProps({ plans: [{ id: "x", name: "A", price: "1", features: [] }, { id: "x", name: "B", price: "2", features: [] }] });
  return n.plans.length === 2 && n.plans[0].id !== n.plans[1].id;
})());
check("normalize caps plans at MAX_PRICING_PLANS", (() => {
  const many = Array.from({ length: MAX_PRICING_PLANS + 3 }, (_, i) => ({ id: "p" + i, name: "P", price: "1", features: [] }));
  return normalizePricingProps({ plans: many }).plans.length === MAX_PRICING_PLANS;
})());
check("normalize caps features per plan", (() => {
  const feats = Array.from({ length: MAX_PRICING_FEATURES + 5 }, (_, i) => "f" + i);
  return normalizePricingProps({ plans: [{ id: "a", name: "A", price: "1", features: feats }] }).plans[0].features.length === MAX_PRICING_FEATURES;
})());
check("normalize PRESERVES blank features (editor add-then-type round-trips)", (() => {
  const n = normalizePricingProps({ plans: [{ id: "a", name: "A", price: "1", features: ["x", "", "y"] }] });
  return n.plans[0].features.length === 3;
})());
check("render SKIPS blank features", (() => {
  const html = render({ plans: [{ id: "a", name: "A", price: "1", features: ["Keep", "  ", "AlsoKeep"] }] });
  // Two non-blank bullets → two <li> with the check bullet svg.
  return html.includes("Keep") && html.includes("AlsoKeep") && (html.match(/<li/g) ?? []).length === 2;
})());
check("normalize keeps only the FIRST featured plan", (() => {
  const n = normalizePricingProps({ plans: [
    { id: "a", name: "A", price: "1", features: [], featured: true },
    { id: "b", name: "B", price: "2", features: [], featured: true },
  ] });
  return n.plans[0].featured === true && n.plans[1].featured === undefined;
})());
check("normalize defaults columns to 3", normalizePricingProps({ plans: [] }).columns === 3);
check("normalize coerces invalid columns to 3", normalizePricingProps({ plans: [], columns: 7 as never }).columns === 3);

// --- operations ----------------------------------------------------------
check("addPricingPlan appends an empty plan", addPricingPlan(sample).plans.length === 3);
check("addPricingPlan respects the cap", (() => {
  const full: PricingWidgetProps = { plans: Array.from({ length: MAX_PRICING_PLANS }, () => ({ id: genPricingPlanId(), name: "", price: "", features: [] })) };
  return addPricingPlan(full).plans.length === MAX_PRICING_PLANS;
})());
check("removePricingPlan drops by id", removePricingPlan(sample, "a").plans.every((p) => p.id !== "a"));
check("movePricingPlan reorders", movePricingPlan(sample, 0, 1).plans[0].id === "b");
check("updatePricingPlan patches a field", updatePricingPlan(sample, "a", { name: "Renamed" }).plans[0].name === "Renamed");
check("featured is exclusive (set on b clears a)", (() => {
  const withAfeatured: PricingWidgetProps = { plans: [
    { id: "a", name: "A", price: "1", features: [], featured: true },
    { id: "b", name: "B", price: "2", features: [] },
  ] };
  const n = updatePricingPlan(withAfeatured, "b", { featured: true });
  const a = n.plans.find((p) => p.id === "a");
  const b = n.plans.find((p) => p.id === "b");
  return b?.featured === true && a?.featured === undefined;
})());
check("addPricingFeature + updatePricingFeature", (() => {
  let p = addPricingFeature(sample, "a");
  const idx = p.plans.find((x) => x.id === "a")!.features.length - 1;
  p = updatePricingFeature(p, "a", idx, "New feature");
  return p.plans.find((x) => x.id === "a")!.features[idx] === "New feature";
})());
check("setPricingOption changes columns", setPricingOption(sample, { columns: 2 }).columns === 2);
check("deepClonePricingProps regenerates plan ids", (() => {
  const c = deepClonePricingProps(sample);
  return c.plans.length === 2 && c.plans[0].id !== "a" && c.plans[1].id !== "b";
})());
check("getPricingColumnsClass maps 2/3/4", getPricingColumnsClass(2).includes("sm:grid-cols-2") && getPricingColumnsClass(4).includes("lg:grid-cols-4"));

// --- registry / factory --------------------------------------------------
check("pricing is registered", Boolean((widgetRegistry as Record<string, unknown>).pricing));
check("createDefaultPricingProps seeds 3 plans with unique ids + one featured", (() => {
  const p = createDefaultPricingProps();
  const ids = new Set(p.plans.map((x) => x.id));
  return p.plans.length === 3 && ids.size === 3 && p.plans.filter((x) => x.featured).length === 1;
})());

// --- render --------------------------------------------------------------
{
  const html = render(sample);
  check("renders plan names + prices", html.includes("Basic") && html.includes("Pro") && html.includes("₪99"));
  check("renders feature bullets", html.includes("Priority") && html.includes("All of Basic"));
  check("renders the featured badge", html.includes(pricingT.featuredBadge));
  check("renders a safe CTA href", html.includes('href="/signup"'));
  check("drops an unsafe CTA href (javascript:)", !html.includes("javascript:"));
  check("is RTL", html.includes('dir="rtl"'));
  check("renders no <script> (pure HTML/CSS)", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}
check("empty plans → renders nothing", render({ plans: [] }) === "");

if (failures > 0) {
  console.error(`\n✗ ${failures} pricing assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ pricing widget assertions passed.");
