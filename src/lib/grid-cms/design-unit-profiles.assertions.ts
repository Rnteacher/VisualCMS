/**
 * design-unit-profiles.assertions — Phase X7B
 *
 * Pure assertions for the design-unit profile config. Run:
 *   npx tsx src/lib/grid-cms/design-unit-profiles.assertions.ts
 */

import { widgetRegistry } from "./widgets";
import type { GridSection, WidgetPlacement, WidgetType } from "./schema";
import { createDefaultHeaderSections } from "./defaults";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";
import {
  getActiveDesignUnitKinds,
  getAllowedWidgetTypes,
  getDesignUnitProfile,
  getReusableComponentDesignUnitKind,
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
const header = getDesignUnitProfile("header");
check("page profile exists and is active", page.kind === "page" && page.active);
check(
  "component profile exists and is active",
  component.kind === "component" && component.active,
);
check(
  "header profile exists and is active",
  header.kind === "header" && header.active,
);

// --- active kinds today ----------------------------------------------------
const activeKinds = getActiveDesignUnitKinds().sort();
check(
  "exactly page + component + header are active today",
  JSON.stringify(activeKinds) ===
    JSON.stringify(["component", "header", "page"]),
);

// --- future profiles are inactive + have no active create preset -----------
const futureKinds: DesignUnitKind[] = ["footer", "form", "template"];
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
check(
  "header uses the header-wide-short canvas",
  header.canvas.id === "header-wide-short",
);
check(
  "header does not allow linked-component insertion (no recursion guard)",
  header.allowLinkedComponentInsertion === false,
);
check(
  "header allowed widgets are header-appropriate",
  JSON.stringify([...header.allowedWidgetTypes].sort()) ===
    JSON.stringify(["button", "heading", "image", "nav", "text"]),
);
check(
  "header settings include component metadata and assignment",
  header.settingsGroups.includes("componentMetadata") &&
    header.settingsGroups.includes("assignment"),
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
  "/admin/components/create?kind=header",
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
check(
  "active create presets are page + component + header only",
  JSON.stringify(
    listDesignUnitProfiles()
      .filter((p) => p.create.active)
      .map((p) => p.kind)
      .sort(),
  ) === JSON.stringify(["component", "header", "page"]),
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

// --- reusable-component marker -> design-unit kind -------------------------
check(
  "category header resolves to header design-unit context",
  getReusableComponentDesignUnitKind("header") === "header",
);
check(
  "non-header category resolves to component design-unit context",
  getReusableComponentDesignUnitKind("general") === "component",
);

// --- default header layout -------------------------------------------------
const defaultHeaderSections = createDefaultHeaderSections();
const defaultHeaderValidation =
  validateReusableComponentLayoutJson(defaultHeaderSections);
const headerAllowed = new Set<WidgetType>(header.allowedWidgetTypes);
const headerWidgets = defaultHeaderSections.flatMap((section) => section.widgets);

function hasRawRglKeys(placement: WidgetPlacement): boolean {
  return ["x", "y", "w", "h"].some((key) => key in placement);
}

function sectionHasCompleteLayouts(section: GridSection): boolean {
  return (
    Array.isArray(section.layouts.desktop) &&
    Array.isArray(section.layouts.tablet) &&
    Array.isArray(section.layouts.mobile)
  );
}

check(
  "default header layout validates as reusable-component layout_json",
  defaultHeaderValidation.ok,
);
check(
  "default header layout has one section",
  defaultHeaderSections.length === 1,
);
check(
  "default header layout has complete desktop/tablet/mobile layouts",
  defaultHeaderSections.every(sectionHasCompleteLayouts),
);
check(
  "default header layout has no raw RGL x/y/w/h coordinates",
  defaultHeaderSections.every((section) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((placement) => !hasRawRglKeys(placement)),
    ),
  ),
);
check(
  "default header layout uses only allowed header widgets",
  headerWidgets.length > 0 &&
    headerWidgets.every((widget) => headerAllowed.has(widget.type)),
);
check(
  "default header layout does not include componentInstance",
  headerWidgets.every((widget) => widget.type !== "componentInstance"),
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
