/**
 * Assertion tests for section-pattern-helpers.ts pure helpers.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/section-pattern-helpers.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import {
  normalizePatternName,
  normalizePatternCategory,
  isValidPatternName,
  isValidPatternCategory,
  cloneSectionsForPatternInsert,
} from "./section-pattern-helpers";
import {
  collectNestedWidgetIds,
  createDefaultAccordionProps,
  createDefaultTabsProps,
} from "@/lib/grid-cms/container-widgets";
import type {
  AccordionWidgetProps,
  GridSection,
  TabsWidgetProps,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";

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

function assertDeepEqual(label: string, actual: unknown, expected: unknown): void {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr === expectedStr) {
    console.log(`  ✓  ${label}`);
    passed++;
  } else {
    console.error(`  ✗  ${label}`);
    console.error(`       actual:   ${actualStr}`);
    console.error(`       expected: ${expectedStr}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// normalizePatternName
// ---------------------------------------------------------------------------

console.log("\nnormalizePatternName");

assert("trims leading whitespace", normalizePatternName("  Hero Banner") === "Hero Banner");
assert("trims trailing whitespace", normalizePatternName("Hero Banner  ") === "Hero Banner");
assert("trims both", normalizePatternName("  Hero Banner  ") === "Hero Banner");
assert("preserves mixed case", normalizePatternName("Hero Banner") === "Hero Banner");
assert("empty string stays empty", normalizePatternName("") === "");
assert("whitespace-only becomes empty", normalizePatternName("   ") === "");

// ---------------------------------------------------------------------------
// normalizePatternCategory
// ---------------------------------------------------------------------------

console.log("\nnormalizePatternCategory");

assert("lowercases", normalizePatternCategory("Hero") === "hero");
assert("trims and lowercases", normalizePatternCategory("  Hero  ") === "hero");
assert("all-lowercase preserved", normalizePatternCategory("cta") === "cta");
assert("preserves hyphens", normalizePatternCategory("Hero-Section") === "hero-section");
assert("empty string stays empty", normalizePatternCategory("") === "");
assert("whitespace-only becomes empty", normalizePatternCategory("   ") === "");

// ---------------------------------------------------------------------------
// isValidPatternName
// ---------------------------------------------------------------------------

console.log("\nisValidPatternName");

assert("accepts normal name", isValidPatternName("Hero Banner"));
assert("accepts single char", isValidPatternName("A"));
assert("accepts 200-char name", isValidPatternName("A".repeat(200)));
assert("rejects 201-char name", !isValidPatternName("A".repeat(201)));
assert("rejects empty string", !isValidPatternName(""));
assert("rejects whitespace-only", !isValidPatternName("   "));
assert("trims before checking (leading space + valid)", isValidPatternName("  Valid Name  "));

// ---------------------------------------------------------------------------
// isValidPatternCategory
// ---------------------------------------------------------------------------

console.log("\nisValidPatternCategory");

assert("accepts 'hero'", isValidPatternCategory("hero"));
assert("accepts 'cta'", isValidPatternCategory("cta"));
assert("accepts 'general'", isValidPatternCategory("general"));
assert("accepts uppercase (normalised)", isValidPatternCategory("Hero"));
assert("accepts 80-char category", isValidPatternCategory("a".repeat(80)));
assert("rejects 81-char category", !isValidPatternCategory("a".repeat(81)));
assert("rejects empty string", !isValidPatternCategory(""));
assert("rejects whitespace-only", !isValidPatternCategory("   "));

// ---------------------------------------------------------------------------
// cloneSectionsForPatternInsert
// ---------------------------------------------------------------------------

console.log("\ncloneSectionsForPatternInsert");

// Build a deterministic ID factory for testing.
function makeSequentialIdFactory(prefix = "id"): () => string {
  let counter = 0;
  return () => `${prefix}-${++counter}`;
}

// Minimal section fixture used across multiple tests.
const WIDGET_1_ID = "orig-w1";
const WIDGET_2_ID = "orig-w2";
const SECTION_1_ID = "orig-s1";
const SECTION_2_ID = "orig-s2";

const sourceSections: GridSection[] = [
  {
    id: SECTION_1_ID,
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    layouts: {
      desktop: [
        { widgetId: WIDGET_1_ID, col: 1, row: 1, colSpan: 6, rowSpan: 3 },
        { widgetId: WIDGET_2_ID, col: 7, row: 1, colSpan: 6, rowSpan: 3 },
      ],
      tablet: [
        { widgetId: WIDGET_1_ID, col: 1, row: 1, colSpan: 8, rowSpan: 4 },
      ],
    },
    widgets: [
      { id: WIDGET_1_ID, type: "heading", props: { text: "Hello", level: "h1" } },
      { id: WIDGET_2_ID, type: "text", props: { text: "World" } },
    ],
  },
  {
    id: SECTION_2_ID,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "brand", paddingY: "lg" },
    layouts: {
      desktop: [
        { widgetId: "orig-w3", col: 1, row: 1, colSpan: 12, rowSpan: 2 },
      ],
    },
    widgets: [
      { id: "orig-w3", type: "button", props: { label: "Click me", href: "/go" } },
    ],
  },
];

const factory = makeSequentialIdFactory("new");
const cloned = cloneSectionsForPatternInsert(sourceSections, factory);

// Basic length
assert("cloned array has same length as source", cloned.length === sourceSections.length);

// Section IDs differ from source
assert("cloned section 0 id differs from source", cloned[0].id !== SECTION_1_ID);
assert("cloned section 1 id differs from source", cloned[1].id !== SECTION_2_ID);

// Widget IDs differ from source
assert("cloned widget 0 id differs from source", cloned[0].widgets[0].id !== WIDGET_1_ID);
assert("cloned widget 1 id differs from source", cloned[0].widgets[1].id !== WIDGET_2_ID);
assert("cloned widget (section 1) id differs from source", cloned[1].widgets[0].id !== "orig-w3");

// Widget IDs are unique across the clone
const allClonedWidgetIds = cloned.flatMap((s) => s.widgets.map((w) => w.id));
const uniqueClonedWidgetIds = new Set(allClonedWidgetIds);
assert("all cloned widget ids are unique", allClonedWidgetIds.length === uniqueClonedWidgetIds.size);

// Placements reference the cloned (not original) widget IDs
{
  const desktopPlacements = cloned[0].layouts.desktop ?? [];
  const clonedWidgetIds = new Set(cloned[0].widgets.map((w) => w.id));
  const allPlacementsReferCloned = desktopPlacements.every((p) =>
    clonedWidgetIds.has(p.widgetId),
  );
  assert("desktop placements reference cloned widget ids", allPlacementsReferCloned);
}
{
  const tabletPlacements = cloned[0].layouts.tablet ?? [];
  const clonedWidgetIds = new Set(cloned[0].widgets.map((w) => w.id));
  assert(
    "tablet placements reference cloned widget ids",
    tabletPlacements.every((p) => clonedWidgetIds.has(p.widgetId)),
  );
}

// Placements do NOT reference any original widget IDs
{
  const allOriginalWidgetIds = new Set([WIDGET_1_ID, WIDGET_2_ID, "orig-w3"]);
  const allClonedPlacements = cloned.flatMap((s) =>
    Object.values(s.layouts)
      .flat()
      .filter(Boolean),
  );
  const noOriginalRefs = allClonedPlacements.every(
    (p) => !allOriginalWidgetIds.has(p.widgetId),
  );
  assert("no cloned placement references original widget ids", noOriginalRefs);
}

// Placement grid geometry preserved
{
  const origDesktop = sourceSections[0].layouts.desktop ?? [];
  const clonedDesktop = cloned[0].layouts.desktop ?? [];
  assert("placement count preserved (desktop)", clonedDesktop.length === origDesktop.length);
  assert("col preserved in placement 0", clonedDesktop[0].col === origDesktop[0].col);
  assert("row preserved in placement 0", clonedDesktop[0].row === origDesktop[0].row);
  assert("colSpan preserved in placement 0", clonedDesktop[0].colSpan === origDesktop[0].colSpan);
  assert("rowSpan preserved in placement 0", clonedDesktop[0].rowSpan === origDesktop[0].rowSpan);
}

// Widget props preserved
{
  const origProp = (sourceSections[0].widgets[0].props as { text: string }).text;
  const clonedProp = (cloned[0].widgets[0].props as { text: string }).text;
  assert("widget text prop preserved", clonedProp === origProp);
}
{
  const origLevel = (sourceSections[0].widgets[0].props as { level: string }).level;
  const clonedLevel = (cloned[0].widgets[0].props as { level: string }).level;
  assert("widget level prop preserved", clonedLevel === origLevel);
}

// Widget types preserved
assert("widget 0 type preserved", cloned[0].widgets[0].type === "heading");
assert("widget 1 type preserved", cloned[0].widgets[1].type === "text");
assert("section 1 widget type preserved", cloned[1].widgets[0].type === "button");

// Section settings preserved
assert("settings.maxWidth preserved (s0)", cloned[0].settings.maxWidth === "normal");
assert("settings.background preserved (s0)", cloned[0].settings.background === "default");
assert("settings.paddingY preserved (s0)", cloned[0].settings.paddingY === "md");
assert("settings.maxWidth preserved (s1)", cloned[1].settings.maxWidth === "wide");
assert("settings.background preserved (s1)", cloned[1].settings.background === "brand");
assert("settings.paddingY preserved (s1)", cloned[1].settings.paddingY === "lg");

// Only breakpoints present in source are present in clone (tablet absent in section 1)
assert("mobile absent when not in source (s1)", cloned[1].layouts.mobile === undefined);
assert("tablet absent when not in source (s1)", cloned[1].layouts.tablet === undefined);

// Source is not mutated
{
  const originalJson = JSON.stringify(sourceSections);
  cloneSectionsForPatternInsert(sourceSections, makeSequentialIdFactory("mutation-test"));
  assert("source sections not mutated", JSON.stringify(sourceSections) === originalJson);
}

// Props deep clone — mutating cloned props does not affect source
{
  const factory2 = makeSequentialIdFactory("deep");
  const cloned2 = cloneSectionsForPatternInsert(sourceSections, factory2);
  (cloned2[0].widgets[0].props as { text: string }).text = "MUTATED";
  const origText = (sourceSections[0].widgets[0].props as { text: string }).text;
  assert("mutating cloned prop does not affect source", origText === "Hello");
}

// ---------------------------------------------------------------------------
// cloneSectionsForPatternInsert — Container Widget safety (X7L-D)
// ---------------------------------------------------------------------------

console.log("\ncloneSectionsForPatternInsert — container widgets");

// A pattern section holding a Tabs widget AND an Accordion widget, each with
// nested panels/sections/widgets (real defaults). The clone MUST regenerate
// every nested id so two inserts of the same pattern never collide.
function makeContainerPattern(): GridSection[] {
  const tabsProps = createDefaultTabsProps();
  const accordionProps = createDefaultAccordionProps();
  return [
    {
      id: "pat-sec",
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      layouts: {
        desktop: [
          { widgetId: "pat-tabs", col: 1, row: 1, colSpan: 12, rowSpan: 8 },
          { widgetId: "pat-acc", col: 1, row: 9, colSpan: 12, rowSpan: 8 },
        ],
      },
      widgets: [
        { id: "pat-tabs", type: "tabs", props: tabsProps },
        { id: "pat-acc", type: "accordion", props: accordionProps },
      ],
    },
  ];
}

function nestedIdsOfSections(sections: GridSection[]): string[] {
  const ids: string[] = [];
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type === "tabs" || widget.type === "accordion") {
        const panels = (widget.props as TabsWidgetProps | AccordionWidgetProps)
          .panels;
        for (const panel of panels) {
          ids.push(panel.id);
          for (const s of panel.sections) {
            ids.push(s.id);
            for (const w of s.widgets) ids.push(w.id);
          }
        }
      }
    }
  }
  return ids;
}

{
  const source = makeContainerPattern();
  const sourceNestedIds = new Set(nestedIdsOfSections(source));

  const insertA = cloneSectionsForPatternInsert(source);
  const insertB = cloneSectionsForPatternInsert(source);

  const aIds = nestedIdsOfSections(insertA);
  const bIds = nestedIdsOfSections(insertB);

  assert("container pattern insert produces nested ids", aIds.length > 0);
  assert(
    "insert A nested ids differ from the source pattern",
    aIds.every((id) => !sourceNestedIds.has(id)),
  );
  assert(
    "insert B nested ids differ from the source pattern",
    bIds.every((id) => !sourceNestedIds.has(id)),
  );
  // The crux: two inserts of the SAME pattern share NO nested ids.
  const aSet = new Set(aIds);
  assert(
    "two inserts of the same pattern share no nested ids",
    bIds.every((id) => !aSet.has(id)),
  );
  // Nested ids are internally unique within a single insert.
  assert(
    "insert A nested ids are internally unique",
    new Set(aIds).size === aIds.length,
  );
  // Source pattern is not mutated by insertion.
  assert(
    "source container pattern not mutated by insert",
    new Set(nestedIdsOfSections(source)).size === sourceNestedIds.size &&
      [...sourceNestedIds].every((id) =>
        nestedIdsOfSections(source).includes(id),
      ),
  );
}

// A hand-crafted/old pattern that smuggles disallowed nested widgets and raw
// RGL keys inside a Tabs panel must be sanitized on insert.
{
  const dirty: GridSection[] = [
    {
      id: "dirty-sec",
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      layouts: { desktop: [{ widgetId: "dt", col: 1, row: 1, colSpan: 12, rowSpan: 8 }] },
      widgets: [
        {
          id: "dt",
          type: "tabs",
          props: {
            panels: [
              {
                id: "dp",
                title: "P",
                sections: [
                  {
                    id: "ds",
                    type: "gridSection",
                    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
                    widgets: [
                      { id: "ok", type: "heading", props: { text: "Hi", level: "h2" } },
                      { id: "bad1", type: "accordion", props: { panels: [] } },
                      { id: "bad2", type: "componentInstance", props: {} },
                      { id: "bad3", type: "dynamicField", props: {} },
                    ],
                    layouts: {
                      desktop: [
                        // raw RGL keys present alongside canonical fields
                        { widgetId: "ok", col: 1, row: 1, colSpan: 8, rowSpan: 2, x: 0, y: 0, w: 8, h: 2 } as WidgetPlacement,
                      ],
                    },
                  },
                ],
              },
            ],
          } as TabsWidgetProps,
        },
      ],
    },
  ];

  const cleaned = cloneSectionsForPatternInsert(dirty);
  const tabsWidget = cleaned[0].widgets[0];
  const panel = (tabsWidget.props as TabsWidgetProps).panels[0];
  const nestedWidgets = panel.sections[0].widgets;
  assert(
    "insert drops disallowed nested types from a container pattern",
    nestedWidgets.every((w) => w.type === "heading"),
  );
  const nestedPlacements: WidgetPlacement[] = panel.sections[0].layouts.desktop ?? [];
  assert(
    "insert strips raw RGL keys from nested container placements",
    nestedPlacements.every(
      (p) => !["x", "y", "w", "h"].some((k) => k in (p as Record<string, unknown>)),
    ),
  );
  // The host pattern still produced a valid container with regenerated ids.
  assert(
    "sanitized container pattern still has nested widget ids",
    collectNestedWidgetIds((tabsWidget.props as TabsWidgetProps).panels).length > 0,
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
