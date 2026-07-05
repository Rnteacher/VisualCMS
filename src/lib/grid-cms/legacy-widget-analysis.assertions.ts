/**
 * legacy-widget-analysis.assertions — D7 legacy detection (M5 #16 dry-run core).
 * Run: npx tsx src/lib/grid-cms/legacy-widget-analysis.assertions.ts
 */

import {
  LEGACY_WIDGET_TYPES,
  isLegacyWidgetType,
  analyzeLegacyWidgets,
  hasLegacyWidgets,
  mergeLegacyUsage,
} from "./legacy-widget-analysis";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("legacy-widget-analysis (M5 #16) assertions");

function sec(id: string, widgets: unknown[]): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    layouts: {},
    widgets: widgets as GridSection["widgets"],
  } as GridSection;
}

check("legacy set is hero/cta/cards", JSON.stringify(LEGACY_WIDGET_TYPES) === JSON.stringify(["hero", "cta", "cards"]));
check("isLegacyWidgetType true/false", isLegacyWidgetType("hero") && isLegacyWidgetType("cta") && isLegacyWidgetType("cards") && !isLegacyWidgetType("text") && !isLegacyWidgetType("cardsGrid"));

// --- top-level scan ---------------------------------------------------------
{
  const sections = [
    sec("s1", [
      { id: "h1", type: "hero", props: {} },
      { id: "t1", type: "text", props: { text: "x" } },
      { id: "c1", type: "cta", props: {} },
    ]),
    sec("s2", [{ id: "cd1", type: "cards", props: {} }, { id: "cd2", type: "cards", props: {} }]),
  ];
  const u = analyzeLegacyWidgets(sections);
  check("counts per type", u.byType.hero === 1 && u.byType.cta === 1 && u.byType.cards === 2);
  check("total is the sum", u.total === 4);
  check("collects legacy widget ids only", JSON.stringify(u.widgetIds) === JSON.stringify(["h1", "c1", "cd1", "cd2"]));
  check("hasLegacyWidgets true", hasLegacyWidgets(sections));
}

// --- nested scan (container panels / cardsGrid cards) ----------------------
{
  const nested = [
    sec("s1", [
      {
        id: "tabs1",
        type: "tabs",
        props: {
          panels: [
            { id: "p1", title: "P", sections: [sec("ns", [{ id: "nh", type: "hero", props: {} }])] },
          ],
        },
      },
      {
        id: "cg1",
        type: "cardsGrid",
        props: {
          cards: [{ id: "card", sections: [sec("cs", [{ id: "nc", type: "cta", props: {} }])] }],
        },
      },
    ]),
  ];
  const u = analyzeLegacyWidgets(nested);
  check("finds legacy widgets nested in panels + cards", u.byType.hero === 1 && u.byType.cta === 1 && u.total === 2);
  check("nested ids collected", u.widgetIds.includes("nh") && u.widgetIds.includes("nc"));
}

// --- empty / defensive ------------------------------------------------------
check("no legacy → zero + not present", (() => {
  const u = analyzeLegacyWidgets([sec("s", [{ id: "t", type: "text", props: {} }])]);
  return u.total === 0 && !hasLegacyWidgets([sec("s", [{ id: "t", type: "text", props: {} }])]);
})());
check("undefined / non-array → empty usage", analyzeLegacyWidgets(undefined).total === 0);

// --- mergeLegacyUsage -------------------------------------------------------
{
  const a = analyzeLegacyWidgets([sec("s", [{ id: "h", type: "hero", props: {} }])]);
  const b = analyzeLegacyWidgets([sec("s", [{ id: "c", type: "cta", props: {} }, { id: "h2", type: "hero", props: {} }])]);
  const m = mergeLegacyUsage([a, b]);
  check("merge sums per type + total", m.byType.hero === 2 && m.byType.cta === 1 && m.total === 3);
  check("merge concatenates ids", JSON.stringify(m.widgetIds) === JSON.stringify(["h", "c", "h2"]));
  check("merge of nothing → empty", mergeLegacyUsage([]).total === 0);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} legacy-widget-analysis assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ legacy-widget-analysis (M5 #16) assertions passed.");
