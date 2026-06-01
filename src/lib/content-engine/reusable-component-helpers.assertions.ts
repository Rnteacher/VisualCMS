/**
 * Assertion tests for reusable-component-helpers.ts pure helpers.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/reusable-component-helpers.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  normalizeReusableComponentName,
  normalizeReusableComponentCategory,
  isValidReusableComponentName,
  isValidReusableComponentCategory,
  isValidReusableComponentStatus,
  isValidSiteLayoutSlot,
  isValidSiteLayoutAssignmentScope,
  normalizeAssignmentRouteBase,
  isValidAssignmentRouteBase,
  isValidAssignmentPriority,
  validateReusableComponentLayoutJson,
} from "./reusable-component-helpers";
import type { GridSection } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// Minimal assert helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ✓  ${label}`);
    passed++;
  } else {
    console.error(`  ✗  ${label}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Name normalisation / validation
// ---------------------------------------------------------------------------

console.log("\nname normalisation / validation");

assert("trims name", normalizeReusableComponentName("  Hero  ") === "Hero");
assert("name preserves case", normalizeReusableComponentName("Hero Block") === "Hero Block");
assert("accepts 'Hero Block'", isValidReusableComponentName("Hero Block"));
assert("accepts name with surrounding ws", isValidReusableComponentName("  Hero  "));
assert("rejects empty name", !isValidReusableComponentName(""));
assert("rejects whitespace-only name", !isValidReusableComponentName("   "));
assert("rejects 201-char name", !isValidReusableComponentName("x".repeat(201)));
assert("accepts 200-char name", isValidReusableComponentName("x".repeat(200)));

// ---------------------------------------------------------------------------
// Category normalisation / validation
// ---------------------------------------------------------------------------

console.log("\ncategory normalisation / validation");

assert("lowercases category", normalizeReusableComponentCategory("CTA") === "cta");
assert("trims + lowercases category", normalizeReusableComponentCategory("  Hero  ") === "hero");
assert("accepts 'cta'", isValidReusableComponentCategory("cta"));
assert("accepts 'Header' (normalised)", isValidReusableComponentCategory("Header"));
assert("rejects empty category", !isValidReusableComponentCategory(""));
assert("rejects whitespace-only category", !isValidReusableComponentCategory("   "));
assert("rejects 81-char category", !isValidReusableComponentCategory("x".repeat(81)));
assert("accepts 80-char category", isValidReusableComponentCategory("x".repeat(80)));

// ---------------------------------------------------------------------------
// Status / slot / scope validators
// ---------------------------------------------------------------------------

console.log("\nstatus / slot / scope validators");

assert("status draft valid", isValidReusableComponentStatus("draft"));
assert("status published valid", isValidReusableComponentStatus("published"));
assert("status archived valid", isValidReusableComponentStatus("archived"));
assert("status 'live' invalid", !isValidReusableComponentStatus("live"));
assert("status '' invalid", !isValidReusableComponentStatus(""));

assert("slot header valid", isValidSiteLayoutSlot("header"));
assert("slot footer valid", isValidSiteLayoutSlot("footer"));
assert("slot 'sidebar' invalid", !isValidSiteLayoutSlot("sidebar"));
assert("slot '' invalid", !isValidSiteLayoutSlot(""));

assert("scope all valid", isValidSiteLayoutAssignmentScope("all"));
assert("scope page valid", isValidSiteLayoutAssignmentScope("page"));
assert("scope route_base valid", isValidSiteLayoutAssignmentScope("route_base"));
assert("scope content_type valid", isValidSiteLayoutAssignmentScope("content_type"));
assert("scope 'routeBase' invalid (snake only)", !isValidSiteLayoutAssignmentScope("routeBase"));
assert("scope '' invalid", !isValidSiteLayoutAssignmentScope(""));

// ---------------------------------------------------------------------------
// Assignment route-base + priority
// ---------------------------------------------------------------------------

console.log("\nassignment route-base + priority");

assert("normalize lowercases", normalizeAssignmentRouteBase("Projects") === "projects");
assert("normalize trims", normalizeAssignmentRouteBase("  team  ") === "team");
assert("accepts 'projects'", isValidAssignmentRouteBase("projects"));
assert("accepts 'project-archive'", isValidAssignmentRouteBase("project-archive"));
assert("accepts 'news2026'", isValidAssignmentRouteBase("news2026"));
assert("rejects uppercase 'Projects'", !isValidAssignmentRouteBase("Projects"));
assert("rejects starts-with-digit", !isValidAssignmentRouteBase("1projects"));
assert("rejects slash", !isValidAssignmentRouteBase("projects/sub"));
assert("rejects empty", !isValidAssignmentRouteBase(""));
assert("rejects underscore", !isValidAssignmentRouteBase("my_projects"));
assert(
  "normalized 'Projects' passes format",
  isValidAssignmentRouteBase(normalizeAssignmentRouteBase("Projects")),
);

assert("priority 0 valid", isValidAssignmentPriority(0));
assert("priority 100 valid", isValidAssignmentPriority(100));
assert("priority -1 invalid", !isValidAssignmentPriority(-1));
assert("priority 1.5 invalid (non-integer)", !isValidAssignmentPriority(1.5));
assert("priority NaN invalid", !isValidAssignmentPriority(Number.NaN));

// ---------------------------------------------------------------------------
// Layout JSON validator — valid case
// ---------------------------------------------------------------------------

console.log("\nvalidateReusableComponentLayoutJson — valid");

const validLayout: GridSection[] = [
  {
    id: "sec-1",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
    layouts: {
      desktop: [
        { widgetId: "w-1", col: 1, row: 1, colSpan: 12, rowSpan: 2 },
        { widgetId: "w-2", col: 1, row: 3, colSpan: 12, rowSpan: 3 },
      ],
      tablet: [
        { widgetId: "w-1", col: 1, row: 1, colSpan: 8, rowSpan: 2 },
        { widgetId: "w-2", col: 1, row: 3, colSpan: 8, rowSpan: 3 },
      ],
      mobile: [
        { widgetId: "w-1", col: 1, row: 1, colSpan: 4, rowSpan: 2 },
        { widgetId: "w-2", col: 1, row: 3, colSpan: 4, rowSpan: 3 },
      ],
    },
    widgets: [
      { id: "w-1", type: "heading", props: { text: "Title", level: "h2" } },
      { id: "w-2", type: "text", props: { text: "Body" } },
    ],
  },
];

{
  const result = validateReusableComponentLayoutJson(validLayout);
  assert("valid layout passes", result.ok === true);
}

// Helper to extract errors for negative cases.
function errorsOf(value: unknown): string[] {
  const result = validateReusableComponentLayoutJson(value);
  return result.ok ? [] : result.errors;
}

// ---------------------------------------------------------------------------
// Layout JSON validator — invalid cases
// ---------------------------------------------------------------------------

console.log("\nvalidateReusableComponentLayoutJson — invalid");

assert("non-array fails", !validateReusableComponentLayoutJson({}).ok);
assert("string fails", !validateReusableComponentLayoutJson("nope").ok);
assert("null fails", !validateReusableComponentLayoutJson(null).ok);
assert("empty array fails", !validateReusableComponentLayoutJson([]).ok);

// Missing layouts object entirely.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as unknown[];
  delete (broken[0] as { layouts?: unknown }).layouts;
  const errs = errorsOf(broken);
  assert("missing layouts object fails", errs.some((e) => e.includes("layouts object")));
}

// Missing a specific breakpoint (desktop).
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: Record<string, unknown>;
  }>;
  delete broken[0].layouts.desktop;
  const errs = errorsOf(broken);
  assert("missing desktop breakpoint fails", errs.some((e) => e.includes("layouts.desktop")));
}

// Missing tablet breakpoint.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: Record<string, unknown>;
  }>;
  delete broken[0].layouts.tablet;
  const errs = errorsOf(broken);
  assert("missing tablet breakpoint fails", errs.some((e) => e.includes("layouts.tablet")));
}

// Missing mobile breakpoint.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: Record<string, unknown>;
  }>;
  delete broken[0].layouts.mobile;
  const errs = errorsOf(broken);
  assert("missing mobile breakpoint fails", errs.some((e) => e.includes("layouts.mobile")));
}

// Raw RGL x/y/w/h on a placement.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: { desktop: Array<Record<string, unknown>> };
  }>;
  broken[0].layouts.desktop[0].x = 0;
  broken[0].layouts.desktop[0].y = 0;
  broken[0].layouts.desktop[0].w = 6;
  broken[0].layouts.desktop[0].h = 2;
  const errs = errorsOf(broken);
  assert("raw RGL x fails", errs.some((e) => e.includes('raw RGL coordinate "x"')));
  assert("raw RGL y fails", errs.some((e) => e.includes('raw RGL coordinate "y"')));
  assert("raw RGL w fails", errs.some((e) => e.includes('raw RGL coordinate "w"')));
  assert("raw RGL h fails", errs.some((e) => e.includes('raw RGL coordinate "h"')));
}

// Placement with missing widgetId.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: { desktop: Array<Record<string, unknown>> };
  }>;
  delete broken[0].layouts.desktop[0].widgetId;
  const errs = errorsOf(broken);
  assert("missing widgetId fails", errs.some((e) => e.includes("non-empty widgetId")));
}

// Placement referencing an unknown widget.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    layouts: { desktop: Array<Record<string, unknown>> };
  }>;
  broken[0].layouts.desktop[0].widgetId = "ghost-widget";
  const errs = errorsOf(broken);
  assert("unknown widgetId ref fails", errs.some((e) => e.includes("unknown widgetId")));
}

// Duplicate widget IDs (within a section).
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<{
    widgets: Array<{ id: string }>;
  }>;
  broken[0].widgets[1].id = "w-1"; // duplicate of widgets[0]
  const errs = errorsOf(broken);
  assert("duplicate widget id fails", errs.some((e) => e.includes("duplicate widget id")));
}

// Duplicate section IDs (across array).
{
  const twoSections = JSON.parse(JSON.stringify(validLayout)) as GridSection[];
  const second = JSON.parse(JSON.stringify(validLayout[0])) as GridSection;
  // keep same section id but rename widgets to avoid widget-id collision noise
  second.widgets = second.widgets.map((w, i) => ({ ...w, id: `dup-w-${i}` }));
  second.layouts = {
    desktop: second.widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 12, rowSpan: 1 })),
    tablet: second.widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 8, rowSpan: 1 })),
    mobile: second.widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 4, rowSpan: 1 })),
  };
  // second keeps id "sec-1" → duplicate
  const errs = errorsOf([...twoSections, second]);
  assert("duplicate section id fails", errs.some((e) => e.includes("duplicate section id")));
}

// Section missing widgets array.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<Record<string, unknown>>;
  delete broken[0].widgets;
  const errs = errorsOf(broken);
  assert("missing widgets array fails", errs.some((e) => e.includes("widgets array")));
}

// Section missing id.
{
  const broken = JSON.parse(JSON.stringify(validLayout)) as Array<Record<string, unknown>>;
  delete broken[0].id;
  const errs = errorsOf(broken);
  assert("missing section id fails", errs.some((e) => e.includes("non-empty string id")));
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
