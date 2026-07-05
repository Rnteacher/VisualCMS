/**
 * conditions.assertions — Phase B3a
 *
 * Pure assertions for the visibility-condition evaluator + normalizer/validator.
 * Run: npx tsx src/lib/grid-cms/conditions.assertions.ts
 */

import {
  evaluateVisibilityConditions,
  evaluateTimeOfDayWindow,
  evaluateDayOfWeekVisible,
  getConditionDataAttributes,
  hasClientVisibilityCondition,
  normalizeDaysOfWeek,
  normalizeVisibilityConditions,
  parseHHMM,
  sectionsNeedConditionsRuntime,
  validateVisibilityConditions,
  type VisibilityCondition,
} from "./conditions";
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

console.log("conditions assertions");

const now = Date.parse("2026-06-12T12:00:00Z");
const ctx = { nowMs: now };

// --- evaluate ------------------------------------------------------------
check("no conditions → visible", evaluateVisibilityConditions(undefined, ctx));
check("empty array → visible", evaluateVisibilityConditions([], ctx));
check(
  "within [start, end] → visible",
  evaluateVisibilityConditions(
    [{ type: "dateRange", start: "2026-06-01", end: "2026-06-30" }],
    ctx,
  ),
);
check(
  "before start → hidden",
  !evaluateVisibilityConditions(
    [{ type: "dateRange", start: "2026-07-01" }],
    ctx,
  ),
);
check(
  "after end → hidden",
  !evaluateVisibilityConditions([{ type: "dateRange", end: "2026-06-01" }], ctx),
);
check(
  "date-only end is inclusive through that whole day",
  evaluateVisibilityConditions([{ type: "dateRange", end: "2026-06-12" }], ctx),
);
check(
  "AND semantics: one failing condition hides",
  !evaluateVisibilityConditions(
    [
      { type: "dateRange", start: "2026-06-01" },
      { type: "dateRange", start: "2027-01-01" },
    ],
    ctx,
  ),
);
check(
  "unknown condition type is fail-open (visible)",
  evaluateVisibilityConditions(
    [{ type: "auth" } as unknown as VisibilityCondition],
    ctx,
  ),
);

// --- normalize -----------------------------------------------------------
check(
  "normalizes a valid dateRange",
  (() => {
    const n = normalizeVisibilityConditions([
      { type: "dateRange", start: "2026-06-01", end: "2026-06-30" },
    ]);
    return n?.length === 1 && n[0]!.type === "dateRange" && n[0]!.start === "2026-06-01";
  })(),
);
check(
  "drops a dateRange with no bounds",
  normalizeVisibilityConditions([{ type: "dateRange" }]) === undefined,
);
check(
  "drops an unknown type",
  normalizeVisibilityConditions([{ type: "geo", country: "IL" }]) === undefined,
);
check(
  "drops an invalid date but keeps a valid bound",
  (() => {
    const n = normalizeVisibilityConditions([
      { type: "dateRange", start: "not-a-date", end: "2026-06-30" },
    ]);
    const first = n?.[0];
    return (
      n?.length === 1 &&
      first?.type === "dateRange" &&
      first.start === undefined &&
      first.end === "2026-06-30"
    );
  })(),
);
check(
  "non-array → undefined",
  normalizeVisibilityConditions("nope") === undefined,
);

// --- validate ------------------------------------------------------------
check("validator accepts undefined", validateVisibilityConditions(undefined).ok);
check(
  "validator accepts a valid list",
  validateVisibilityConditions([{ type: "dateRange", start: "2026-01-01" }]).ok,
);
check(
  "validator rejects a non-array",
  !validateVisibilityConditions({ type: "dateRange" }).ok,
);
check(
  "validator rejects an unknown type",
  !validateVisibilityConditions([{ type: "weather" }]).ok,
);
check(
  "validator rejects a bad date string",
  !validateVisibilityConditions([{ type: "dateRange", start: "yesterday" }]).ok,
);
check(
  "validator rejects an unknown key",
  !validateVisibilityConditions([{ type: "dateRange", start: "2026-01-01", tz: "UTC" }]).ok,
);
check(
  "validator rejects a dateRange with no bounds",
  !validateVisibilityConditions([{ type: "dateRange" }]).ok,
);

// --- B3b: timeOfDay (client-only) ---------------------------------------
check("parseHHMM valid", parseHHMM("09:30") === 570 && parseHHMM("00:00") === 0 && parseHHMM("23:59") === 1439);
check("parseHHMM invalid", parseHHMM("24:00") === undefined && parseHHMM("9:5") === undefined && parseHHMM("x") === undefined);

check("window: both open → always visible", evaluateTimeOfDayWindow(undefined, undefined, 600));
check("window: from-only, after → visible", evaluateTimeOfDayWindow(540, undefined, 600));
check("window: from-only, before → hidden", !evaluateTimeOfDayWindow(540, undefined, 480));
check("window: to-only, before → visible", evaluateTimeOfDayWindow(undefined, 1020, 600));
check("window: to-only, after → hidden", !evaluateTimeOfDayWindow(undefined, 1020, 1080));
check("window: normal in-range inclusive", evaluateTimeOfDayWindow(540, 1020, 540) && evaluateTimeOfDayWindow(540, 1020, 1020));
check("window: normal out-of-range", !evaluateTimeOfDayWindow(540, 1020, 539) && !evaluateTimeOfDayWindow(540, 1020, 1021));
check(
  "window: overnight wraps midnight",
  evaluateTimeOfDayWindow(1320, 360, 1380) && evaluateTimeOfDayWindow(1320, 360, 120) && !evaluateTimeOfDayWindow(1320, 360, 720),
);

// timeOfDay is fail-open at SSR (server cannot know visitor timezone)
check(
  "timeOfDay always visible at SSR (fail-open)",
  evaluateVisibilityConditions([{ type: "timeOfDay", from: "09:00", to: "17:00" }], ctx),
);

// data attributes for the runtime
check(
  "getConditionDataAttributes emits data-cond-time with both bounds",
  getConditionDataAttributes([{ type: "timeOfDay", from: "09:00", to: "17:00" }])?.["data-cond-time"] === "09:00-17:00",
);
check(
  "getConditionDataAttributes leaves an open side empty",
  getConditionDataAttributes([{ type: "timeOfDay", from: "09:00" }])?.["data-cond-time"] === "09:00-",
);
check(
  "no client condition → no data attributes",
  getConditionDataAttributes([{ type: "dateRange", start: "2026-01-01" }]) === undefined,
);
check("hasClientVisibilityCondition true for timeOfDay", hasClientVisibilityCondition([{ type: "timeOfDay", from: "09:00" }]));
check("hasClientVisibilityCondition false for dateRange-only", !hasClientVisibilityCondition([{ type: "dateRange", start: "2026-01-01" }]));

// normalize + validate
check(
  "normalize keeps a valid timeOfDay, drops a boundless one",
  (() => {
    const n = normalizeVisibilityConditions([
      { type: "timeOfDay", from: "09:00", to: "17:00" },
      { type: "timeOfDay" },
    ]);
    return n?.length === 1 && n[0].type === "timeOfDay";
  })(),
);
check(
  "normalize drops a bad HH:MM",
  normalizeVisibilityConditions([{ type: "timeOfDay", from: "25:00" }]) === undefined,
);
check(
  "normalize keeps dateRange + timeOfDay together",
  normalizeVisibilityConditions([
    { type: "dateRange", start: "2026-01-01" },
    { type: "timeOfDay", from: "09:00" },
  ])?.length === 2,
);
check("validator accepts a valid timeOfDay", validateVisibilityConditions([{ type: "timeOfDay", from: "09:00", to: "17:00" }]).ok);
check("validator rejects a bad HH:MM", !validateVisibilityConditions([{ type: "timeOfDay", from: "9am" }]).ok);
check("validator rejects a boundless timeOfDay", !validateVisibilityConditions([{ type: "timeOfDay" }]).ok);

// runtime-load gate (deep scan)
const todSec = {
  widgets: [
    { id: "w", type: "text", props: {}, advanced: { conditions: [{ type: "timeOfDay", from: "09:00" }] } },
  ],
};
check("sectionsNeedConditionsRuntime true for a top-level timeOfDay", sectionsNeedConditionsRuntime([todSec]));
check(
  "sectionsNeedConditionsRuntime false for dateRange-only",
  !sectionsNeedConditionsRuntime([
    { widgets: [{ id: "w", type: "text", props: {}, advanced: { conditions: [{ type: "dateRange", start: "2026-01-01" }] } }] },
  ]),
);
check(
  "sectionsNeedConditionsRuntime true for a nested (tabs panel) timeOfDay",
  sectionsNeedConditionsRuntime([
    { widgets: [{ id: "t", type: "tabs", props: { panels: [{ id: "p", sections: [todSec] }] } }] },
  ]),
);

// --- M1.5 dayOfWeek --------------------------------------------------------
check("normalizeDaysOfWeek dedups/sorts/bounds", (() => {
  const d = normalizeDaysOfWeek([6, 0, 0, 7, -1, 3, 2.5]);
  return d.join(",") === "0,3,6";
})());
check("evaluateDayOfWeekVisible: in/out of set", evaluateDayOfWeekVisible([1, 3, 5], 3) && !evaluateDayOfWeekVisible([1, 3, 5], 2));
check("evaluateDayOfWeekVisible: empty set fails open (visible)", evaluateDayOfWeekVisible([], 2) && evaluateDayOfWeekVisible(undefined, 0));

check("dayOfWeek is fail-open at SSR (client-only)", evaluateVisibilityConditions([{ type: "dayOfWeek", days: [1, 2, 3] }], ctx));

check("normalize keeps a valid dayOfWeek (sorted/deduped)", (() => {
  const n = normalizeVisibilityConditions([{ type: "dayOfWeek", days: [5, 1, 1] }]);
  return n?.length === 1 && n[0].type === "dayOfWeek" && (n[0] as { days: number[] }).days.join(",") === "1,5";
})());
check("normalize drops an empty dayOfWeek (would always hide → fail-open)", normalizeVisibilityConditions([{ type: "dayOfWeek", days: [] }]) === undefined);
check("normalize drops an all-7 dayOfWeek (no-op)", normalizeVisibilityConditions([{ type: "dayOfWeek", days: [0, 1, 2, 3, 4, 5, 6] }]) === undefined);

check("validate accepts a valid dayOfWeek", validateVisibilityConditions([{ type: "dayOfWeek", days: [0, 6] }]).ok);
check("validate rejects out-of-range days", !validateVisibilityConditions([{ type: "dayOfWeek", days: [0, 9] }]).ok);
check("validate rejects an unknown key", !validateVisibilityConditions([{ type: "dayOfWeek", days: [1], extra: 1 }]).ok);
check("validate rejects an empty day list", !validateVisibilityConditions([{ type: "dayOfWeek", days: [] }]).ok);

check("dayOfWeek emits data-cond-days", getConditionDataAttributes([{ type: "dayOfWeek", days: [0, 6] }])?.["data-cond-days"] === "0,6");
check("hasClientVisibilityCondition true for a dayOfWeek", hasClientVisibilityCondition([{ type: "dayOfWeek", days: [1] }]));
check("time + day conditions emit BOTH attributes (AND)", (() => {
  const a = getConditionDataAttributes([{ type: "timeOfDay", from: "09:00", to: "17:00" }, { type: "dayOfWeek", days: [1, 5] }]);
  return a?.["data-cond-time"] === "09:00-17:00" && a?.["data-cond-days"] === "1,5";
})());
{
  const runtime = readFileSync("public/runtime/conditions.js", "utf8");
  check("conditions.js handles data-cond-days via getDay()", runtime.includes("data-cond-days") && runtime.includes("getDay()"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} conditions assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ conditions assertions passed.");
