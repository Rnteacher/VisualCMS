/**
 * design-unit-profiles.assertions — Phase X7B
 *
 * Pure assertions for the design-unit profile config. Run:
 *   npx tsx src/lib/grid-cms/design-unit-profiles.assertions.ts
 */

import { widgetRegistry } from "./widgets";
import type { GridSection, WidgetPlacement, WidgetType } from "./schema";
import {
  createDefaultHeaderSections,
  createDefaultFooterSections,
  createDefaultHeroSections,
  createDefaultCtaSections,
  createDefaultCardSections,
} from "./defaults";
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
const footer = getDesignUnitProfile("footer");
const hero = getDesignUnitProfile("hero");
const cta = getDesignUnitProfile("cta");
const card = getDesignUnitProfile("card");
check("page profile exists and is active", page.kind === "page" && page.active);
check(
  "component profile exists and is active",
  component.kind === "component" && component.active,
);
check(
  "header profile exists and is active",
  header.kind === "header" && header.active,
);
check(
  "footer profile exists and is active",
  footer.kind === "footer" && footer.active,
);
check("hero profile exists and is active", hero.kind === "hero" && hero.active);
check("cta profile exists and is active", cta.kind === "cta" && cta.active);
check("card profile exists and is active", card.kind === "card" && card.active);

// --- active kinds today ----------------------------------------------------
const activeKinds = getActiveDesignUnitKinds().sort();
check(
  "exactly page + component + header + footer + hero + cta + card are active today",
  JSON.stringify(activeKinds) ===
    JSON.stringify(["card", "component", "cta", "footer", "header", "hero", "page"]),
);

// --- future profiles are inactive + have no active create preset -----------
const futureKinds: DesignUnitKind[] = ["form", "template"];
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
    JSON.stringify(["button", "heading", "icon", "image", "nav", "text"]),
);
check(
  "header settings include component metadata and assignment",
  header.settingsGroups.includes("componentMetadata") &&
    header.settingsGroups.includes("assignment"),
);
check(
  "footer uses the footer-wide canvas",
  footer.canvas.id === "footer-wide",
);
check(
  "footer does not allow linked-component insertion (no recursion guard)",
  footer.allowLinkedComponentInsertion === false,
);
check(
  "footer allowed widgets are footer-appropriate",
  JSON.stringify([...footer.allowedWidgetTypes].sort()) ===
    JSON.stringify([
      "badge",
      "button",
      "divider",
      "heading",
      "icon",
      "image",
      "list",
      "nav",
      "richText",
      "socialLinks",
      "spacer",
      "text",
    ]),
);
check(
  "footer settings include component metadata and assignment",
  footer.settingsGroups.includes("componentMetadata") &&
    footer.settingsGroups.includes("assignment"),
);

// --- hero profile (X7I) ----------------------------------------------------
check("hero uses the hero-band canvas", hero.canvas.id === "hero-band");
check(
  "hero does not allow linked-component insertion (no recursion guard)",
  hero.allowLinkedComponentInsertion === false,
);
check(
  "hero allowed widgets are hero-appropriate primitives",
  JSON.stringify([...hero.allowedWidgetTypes].sort()) ===
    JSON.stringify(["button", "heading", "icon", "image", "richText", "spacer", "text"]),
);
check(
  "hero allowed widgets all exist in the registry",
  hero.allowedWidgetTypes.every((type) => registryTypes.has(type)),
);
check(
  "hero allowed widgets exclude componentInstance",
  !hero.allowedWidgetTypes.includes("componentInstance" as WidgetType),
);
check(
  "hero allowed widgets exclude the legacy monolithic hero widget",
  !hero.allowedWidgetTypes.includes("hero" as WidgetType),
);
check(
  "hero settings include component metadata",
  hero.settingsGroups.includes("componentMetadata"),
);
check(
  "hero has NO assignment settings group (inserted, not assigned)",
  !hero.settingsGroups.includes("assignment"),
);
check(
  "hero active create preset targets the hero create route",
  hero.create.active === true &&
    hero.create.active &&
    hero.create.createUrl === "/admin/components/create?kind=hero",
);
check(
  "category hero resolves to hero design-unit context",
  getReusableComponentDesignUnitKind("hero") === "hero",
);

// --- cta profile (X7J) -----------------------------------------------------
check("cta uses the cta-band canvas", cta.canvas.id === "cta-band");
check(
  "cta does not allow linked-component insertion (no recursion guard)",
  cta.allowLinkedComponentInsertion === false,
);
check(
  "cta allowed widgets are cta-appropriate primitives",
  JSON.stringify([...cta.allowedWidgetTypes].sort()) ===
    JSON.stringify(["button", "heading", "icon", "image", "richText", "spacer", "text"]),
);
check(
  "cta allowed widgets all exist in the registry",
  cta.allowedWidgetTypes.every((type) => registryTypes.has(type)),
);
check(
  "cta allowed widgets exclude componentInstance",
  !cta.allowedWidgetTypes.includes("componentInstance" as WidgetType),
);
check(
  "cta allowed widgets exclude the legacy monolithic cta widget",
  !cta.allowedWidgetTypes.includes("cta" as WidgetType),
);
check(
  "cta settings include component metadata",
  cta.settingsGroups.includes("componentMetadata"),
);
check(
  "cta has NO assignment settings group (inserted, not assigned)",
  !cta.settingsGroups.includes("assignment"),
);
check(
  "cta active create preset targets the cta create route",
  cta.create.active === true &&
    cta.create.active &&
    cta.create.createUrl === "/admin/components/create?kind=cta",
);
check(
  "category cta resolves to cta design-unit context",
  getReusableComponentDesignUnitKind("cta") === "cta",
);

// --- card profile (X7N-D) --------------------------------------------------
check("card uses the card-tile canvas", card.canvas.id === "card-tile");
check(
  "card does not allow linked-component insertion",
  card.allowLinkedComponentInsertion === false,
);
check(
  "card allowed widgets are restricted card primitives",
  JSON.stringify([...card.allowedWidgetTypes].sort()) ===
    JSON.stringify([
      "badge",
      "button",
      "divider",
      "heading",
      "icon",
      "image",
      "list",
      "richText",
      "spacer",
      "text",
    ]),
);
check(
  "card allowed widgets all exist in the registry",
  card.allowedWidgetTypes.every((type) => registryTypes.has(type)),
);
for (const blocked of [
  "componentInstance",
  "cardsGrid",
  "tabs",
  "accordion",
  "cards",
  "dynamicField",
] as WidgetType[]) {
  check(
    `card allowed widgets exclude ${blocked}`,
    !card.allowedWidgetTypes.includes(blocked),
  );
}
check(
  "card settings include component metadata",
  card.settingsGroups.includes("componentMetadata"),
);
check(
  "card has NO assignment settings group",
  !card.settingsGroups.includes("assignment"),
);
check(
  "card active create preset targets the card create route",
  card.create.active === true &&
    card.create.active &&
    card.create.createUrl === "/admin/components/create?kind=card",
);
check(
  "category card resolves to card design-unit context",
  getReusableComponentDesignUnitKind("card") === "card",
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
  "/admin/components/create?kind=footer",
  "/admin/components/create?kind=hero",
  "/admin/components/create?kind=cta",
  "/admin/components/create?kind=card",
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
  "active create presets are page + component + header + footer + hero + cta + card only",
  JSON.stringify(
    listDesignUnitProfiles()
      .filter((p) => p.create.active)
      .map((p) => p.kind)
      .sort(),
  ) === JSON.stringify(["card", "component", "cta", "footer", "header", "hero", "page"]),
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
  "category footer resolves to footer design-unit context",
  getReusableComponentDesignUnitKind("footer") === "footer",
);
check(
  "category cta resolves to cta design-unit context",
  getReusableComponentDesignUnitKind("cta") === "cta",
);
check(
  "category card resolves to card design-unit context",
  getReusableComponentDesignUnitKind("card") === "card",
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

// --- default footer layout -------------------------------------------------
const defaultFooterSections = createDefaultFooterSections();
const defaultFooterValidation =
  validateReusableComponentLayoutJson(defaultFooterSections);
const footerAllowed = new Set<WidgetType>(footer.allowedWidgetTypes);
const footerWidgets = defaultFooterSections.flatMap((section) => section.widgets);

check(
  "default footer layout validates as reusable-component layout_json",
  defaultFooterValidation.ok,
);
check(
  "default footer layout has one section",
  defaultFooterSections.length === 1,
);
check(
  "default footer layout has complete desktop/tablet/mobile layouts",
  defaultFooterSections.every(sectionHasCompleteLayouts),
);
check(
  "default footer layout has no raw RGL x/y/w/h coordinates",
  defaultFooterSections.every((section) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((placement) => !hasRawRglKeys(placement)),
    ),
  ),
);
check(
  "default footer layout uses only allowed footer widgets",
  footerWidgets.length > 0 &&
    footerWidgets.every((widget) => footerAllowed.has(widget.type)),
);
check(
  "default footer layout does not include componentInstance",
  footerWidgets.every((widget) => widget.type !== "componentInstance"),
);

// --- default hero layout (X7I) ---------------------------------------------
const defaultHeroSections = createDefaultHeroSections();
const defaultHeroValidation =
  validateReusableComponentLayoutJson(defaultHeroSections);
const heroAllowed = new Set<WidgetType>(hero.allowedWidgetTypes);
const heroWidgets = defaultHeroSections.flatMap((section) => section.widgets);

check(
  "default hero layout validates as reusable-component layout_json",
  defaultHeroValidation.ok,
);
check("default hero layout has one section", defaultHeroSections.length === 1);
check(
  "default hero layout has complete desktop/tablet/mobile layouts",
  defaultHeroSections.every(sectionHasCompleteLayouts),
);
check(
  "default hero layout has no raw RGL x/y/w/h coordinates",
  defaultHeroSections.every((section) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((placement) => !hasRawRglKeys(placement)),
    ),
  ),
);
check(
  "default hero layout uses only allowed hero widgets",
  heroWidgets.length > 0 &&
    heroWidgets.every((widget) => heroAllowed.has(widget.type)),
);
check(
  "default hero layout does not include componentInstance",
  heroWidgets.every((widget) => widget.type !== "componentInstance"),
);
check(
  "default hero layout does not include the legacy hero widget",
  heroWidgets.every((widget) => widget.type !== "hero"),
);
check(
  "default hero layout composes the intended primitives (heading/text/button/image)",
  JSON.stringify([...new Set(heroWidgets.map((w) => w.type))].sort()) ===
    JSON.stringify(["button", "heading", "image", "text"]),
);
{
  // Every placement, in every breakpoint, references a widget that exists in
  // the section (internally consistent IDs/placements).
  const consistent = defaultHeroSections.every((section) => {
    const ids = new Set(section.widgets.map((w) => w.id));
    return (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((pl) => ids.has(pl.widgetId)),
    );
  });
  check("default hero layout placements reference existing widgets", consistent);
}

// --- default cta layout (X7J) ----------------------------------------------
const defaultCtaSections = createDefaultCtaSections();
const defaultCtaValidation =
  validateReusableComponentLayoutJson(defaultCtaSections);
const ctaAllowed = new Set<WidgetType>(cta.allowedWidgetTypes);
const ctaWidgets = defaultCtaSections.flatMap((section) => section.widgets);

check(
  "default cta layout validates as reusable-component layout_json",
  defaultCtaValidation.ok,
);
check("default cta layout has one section", defaultCtaSections.length === 1);
check(
  "default cta layout has complete desktop/tablet/mobile layouts",
  defaultCtaSections.every(sectionHasCompleteLayouts),
);
check(
  "default cta layout has no raw RGL x/y/w/h coordinates",
  defaultCtaSections.every((section) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((placement) => !hasRawRglKeys(placement)),
    ),
  ),
);
check(
  "default cta layout uses only allowed cta widgets",
  ctaWidgets.length > 0 &&
    ctaWidgets.every((widget) => ctaAllowed.has(widget.type)),
);
check(
  "default cta layout does not include componentInstance",
  ctaWidgets.every((widget) => widget.type !== "componentInstance"),
);
check(
  "default cta layout does not include the legacy cta widget",
  ctaWidgets.every((widget) => widget.type !== "cta"),
);
check(
  "default cta layout composes the intended primitives (heading/text/button)",
  JSON.stringify([...new Set(ctaWidgets.map((w) => w.type))].sort()) ===
    JSON.stringify(["button", "heading", "text"]),
);
{
  const consistent = defaultCtaSections.every((section) => {
    const ids = new Set(section.widgets.map((w) => w.id));
    return (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((pl) => ids.has(pl.widgetId)),
    );
  });
  check("default cta layout placements reference existing widgets", consistent);
}

// --- default card layout (X7N-D) -------------------------------------------
const defaultCardSections = createDefaultCardSections();
const defaultCardValidation =
  validateReusableComponentLayoutJson(defaultCardSections);
const cardAllowed = new Set<WidgetType>(card.allowedWidgetTypes);
const cardWidgets = defaultCardSections.flatMap((section) => section.widgets);

check(
  "default card layout validates as reusable-component layout_json",
  defaultCardValidation.ok,
);
check("default card layout has one section", defaultCardSections.length === 1);
check(
  "default card layout has complete desktop/tablet/mobile layouts",
  defaultCardSections.every(sectionHasCompleteLayouts),
);
check(
  "default card layout has no raw RGL x/y/w/h coordinates",
  defaultCardSections.every((section) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((placement) => !hasRawRglKeys(placement)),
    ),
  ),
);
check(
  "default card layout uses only allowed card widgets",
  cardWidgets.length > 0 &&
    cardWidgets.every((widget) => cardAllowed.has(widget.type)),
);
for (const blocked of [
  "componentInstance",
  "cardsGrid",
  "tabs",
  "accordion",
  "cards",
  "dynamicField",
] as WidgetType[]) {
  check(
    `default card layout does not include ${blocked}`,
    cardWidgets.every((widget) => widget.type !== blocked),
  );
}
check(
  "default card layout composes intended primitives (icon/heading/text/button)",
  JSON.stringify([...new Set(cardWidgets.map((w) => w.type))].sort()) ===
    JSON.stringify(["button", "heading", "icon", "text"]),
);
{
  const consistent = defaultCardSections.every((section) => {
    const ids = new Set(section.widgets.map((w) => w.id));
    return (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (section.layouts[bp] ?? []).every((pl) => ids.has(pl.widgetId)),
    );
  });
  check("default card layout placements reference existing widgets", consistent);
}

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
