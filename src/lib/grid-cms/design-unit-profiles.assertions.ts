/**
 * design-unit-profiles.assertions — Phase X7B
 *
 * Pure assertions for the design-unit profile config. Run:
 *   npx tsx src/lib/grid-cms/design-unit-profiles.assertions.ts
 */

import { widgetRegistry } from "./widgets";
import type { WidgetType } from "./schema";
import {
  getActiveDesignUnitKinds,
  getAllowedWidgetTypes,
  getDesignUnitProfile,
  listDesignUnitProfiles,
  type DesignUnitKind,
} from "./design-unit-profiles";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

const registryTypes = new Set<string>(Object.keys(widgetRegistry));

console.log("design-unit-profiles assertions");

// --- existence -------------------------------------------------------------
const page = getDesignUnitProfile("page");
const component = getDesignUnitProfile("component");
check("page profile exists and is active", page.kind === "page" && page.active);
check(
  "component profile exists and is active",
  component.kind === "component" && component.active,
);

// --- active kinds today ----------------------------------------------------
const activeKinds = getActiveDesignUnitKinds().sort();
check(
  "exactly page + component are active today",
  JSON.stringify(activeKinds) === JSON.stringify(["component", "page"]),
);

// --- future profiles are inactive + have no active create preset -----------
const futureKinds: DesignUnitKind[] = ["header", "footer", "form", "template"];
for (const kind of futureKinds) {
  const profile = getDesignUnitProfile(kind);
  check(`${kind} profile is inactive (future)`, profile.active === false);
  check(
    `${kind} has no active create preset`,
    profile.create.active === false,
  );
}

// --- page allowed widgets non-empty + registry-valid -----------------------
check("page allowed widgets are non-empty", page.allowedWidgetTypes.length > 0);

// --- component does NOT enable linked-component insertion (no guard yet) ----
check(
  "component does not allow linked-component insertion (no recursion guard)",
  component.allowLinkedComponentInsertion === false,
);
// componentInstance must never be an allowed *palette* widget in any profile.
for (const profile of listDesignUnitProfiles()) {
  check(
    `${profile.kind} allowed widgets exclude componentInstance`,
    !profile.allowedWidgetTypes.includes("componentInstance" as WidgetType),
  );
}

// --- every allowed widget type exists in the registry ----------------------
for (const profile of listDesignUnitProfiles()) {
  const allValid = profile.allowedWidgetTypes.every((type) =>
    registryTypes.has(type),
  );
  check(`${profile.kind} allowed widgets all exist in registry`, allValid);
}

// --- active create presets point to an implemented route -------------------
const IMPLEMENTED_CREATE_ROUTES = new Set([
  "/admin/pages/create",
  "/admin/components/create",
]);
for (const profile of listDesignUnitProfiles()) {
  if (profile.create.active) {
    check(
      `${profile.kind} active create preset points to an implemented route`,
      IMPLEMENTED_CREATE_ROUTES.has(profile.create.createUrl),
    );
  }
}

// --- disabled future presets do not carry an active create action ----------
const inactiveWithUrl = listDesignUnitProfiles().filter(
  (p) => !p.active && p.create.active,
);
check(
  "no inactive profile has an active create preset",
  inactiveWithUrl.length === 0,
);

// --- profile lookup returns safe fallback for unknown kind -----------------
const fallback = getDesignUnitProfile("definitely-not-a-kind");
check("unknown kind falls back to the page profile", fallback.kind === "page");

// --- canvas profile shape --------------------------------------------------
for (const profile of listDesignUnitProfiles()) {
  const c = profile.canvas;
  check(
    `${profile.kind} canvas has id + label key + breakpoints`,
    typeof c.id === "string" &&
      typeof c.labelKey === "string" &&
      c.allowedBreakpoints.length > 0 &&
      c.allowedBreakpoints.includes(c.defaultBreakpoint),
  );
}

// --- no mutation: getAllowedWidgetTypes returns a fresh copy ----------------
const a = getAllowedWidgetTypes("page");
const lengthBefore = a.length;
a.push("componentInstance" as WidgetType);
const b = getAllowedWidgetTypes("page");
check(
  "getAllowedWidgetTypes returns a fresh copy (mutation does not leak)",
  b.length === lengthBefore && !b.includes("componentInstance" as WidgetType),
);

// Profile objects are stable across calls.
check(
  "repeated profile lookup is deeply equal",
  JSON.stringify(getDesignUnitProfile("component")) ===
    JSON.stringify(getDesignUnitProfile("component")),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} design-unit-profiles assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ design-unit-profiles assertions passed.");
