/**
 * card-design-unit.assertions - Phase X7N-D
 *
 * Guards the source-only Card activation: active profile + card-tile canvas,
 * create/edit/publish/library wiring, explicit page linked-components filter,
 * and unchanged CardsGrid nested insertion restrictions.
 *
 * Run: npx tsx src/lib/grid-cms/card-design-unit.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import { mapComponentToDesignUnit } from "@/lib/cms/design-unit-mappers";
import { createDefaultCardSections } from "./defaults";
import { resolveEditorCanvasFrame } from "./editor-canvas-frame";
import {
  getDesignUnitProfile,
  getReusableComponentDesignUnitKind,
} from "./design-unit-profiles";
import { NESTED_PANEL_ALLOWED_WIDGET_TYPES } from "./containment-policy";
import {
  isPageLinkedComponentCategory,
  PAGE_LINKED_COMPONENT_CATEGORIES,
} from "./linked-component-insertion-policy";
import { widgetRegistry } from "./widgets";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";
import type { WidgetType } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  OK ${label}`);
  } else {
    console.error(`  FAIL ${label}`);
    failures++;
  }
}

function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

function hasRawRglKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasRawRglKeys);
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (["x", "y", "w", "h"].some((key) => key in obj)) return true;
  return Object.values(obj).some(hasRawRglKeys);
}

console.log("card-design-unit assertions");

const profile = getDesignUnitProfile("card");
const registryTypes = new Set(Object.keys(widgetRegistry));

// --- profile + canvas ------------------------------------------------------
check("card profile exists and is active", profile.kind === "card" && profile.active);
check("card canvas is card-tile", profile.canvas.id === "card-tile");
check(
  "card-tile desktop is capped to 420px",
  resolveEditorCanvasFrame(profile.canvas, "desktop").maxWidthPx === 420,
);
check(
  "card-tile min height is 260px",
  resolveEditorCanvasFrame(profile.canvas, "desktop").minHeightPx === 260,
);
check(
  "card allowed widgets are restricted and registry-valid",
  profile.allowedWidgetTypes.length === 10 &&
    profile.allowedWidgetTypes.every((type) => registryTypes.has(type)),
);
check(
  "card blocks linked insertion in its own editor",
  profile.allowLinkedComponentInsertion === false,
);
check(
  "card has no assignment settings group",
  !profile.settingsGroups.includes("assignment"),
);
check(
  "category card resolves to card design-unit context",
  getReusableComponentDesignUnitKind("card") === "card",
);

// --- default Card layout ---------------------------------------------------
const cardSections = createDefaultCardSections();
const widgets = cardSections.flatMap((section) => section.widgets);
const widgetTypes = widgets.map((widget) => widget.type);
const blocked: WidgetType[] = [
  "componentInstance",
  "cardsGrid",
  "tabs",
  "accordion",
  "cards",
  "dynamicField",
];
check(
  "default Card layout validates as reusable-component layout_json",
  validateReusableComponentLayoutJson(cardSections).ok,
);
check(
  "default Card layout is complete desktop/tablet/mobile",
  cardSections.every(
    (section) =>
      Array.isArray(section.layouts.desktop) &&
      Array.isArray(section.layouts.tablet) &&
      Array.isArray(section.layouts.mobile),
  ),
);
check("default Card layout contains no raw RGL keys", !hasRawRglKeys(cardSections));
check(
  "default Card layout contains only allowed primitives",
  widgets.length > 0 && widgets.every((widget) => profile.allowedWidgetTypes.includes(widget.type)),
);
check(
  "default Card layout contains no linked/container/legacy forbidden widgets",
  blocked.every((type) => !widgetTypes.includes(type)),
);

// --- route/editor/library source wiring ------------------------------------
const createSrc = read("src/app/admin/components/create/route.ts");
check("create route recognizes kind=card", /kind === "card"/.test(createSrc));
check("create route maps Card to category card", /isCard\s*\?\s*"card"/.test(createSrc));
check("create route seeds default Card sections", /createDefaultCardSections\(\)/.test(createSrc));

const publishSrc = read("src/app/admin/components/[componentId]/publish/route.ts");
check("publish route recognizes category card", /category === "card"/.test(publishSrc));
check("publish route allows Card in the publishable set", /!isHeader && !isFooter && !isHero && !isCta && !isCard/.test(publishSrc));
check("publish route blocks archived Card", /isCard && current\.component\.isArchived/.test(publishSrc));
check("publish route has no assignment creation", !/createSiteLayoutAssignment/.test(publishSrc));
check("publish route does not mutate pages", !/from\(["']pages["']\)/.test(publishSrc));

const shellSrc = read("src/components/admin/components/ComponentEditorShell.tsx");
check("component editor detects Card kind", /designUnitKind === "card"/.test(shellSrc));
check("Card gets the publish-only panel", /kind=\{isCard \? "card" : isCta \? "cta" : "hero"\}/.test(shellSrc));
check("assignment panel remains header/footer only", /isAssignedDesignUnit = isHeader \|\| isFooter/.test(shellSrc));

const createActionsSrc = read("src/components/admin/design-units/DesignUnitCreateActions.tsx");
check("design-units create surface calls kind=card", /\/admin\/components\/create\?kind=card/.test(createActionsSrc));
const librarySrc = read("src/components/admin/design-units/DesignUnitsLibrary.tsx");
check("library has a Card filter and label", /filterCards/.test(librarySrc) && /typeCard/.test(librarySrc));
const cardUnit = mapComponentToDesignUnit({
  id: "c",
  name: "n",
  category: "card",
  status: "published",
  createdAt: "t",
  updatedAt: "t",
});
check("library kind union includes Card", cardUnit.kind === "card");
check(
  "library assignmentHref is restricted to header/footer (Card excluded)",
  cardUnit.assignmentHref === undefined,
);

// --- linked insertion policy ------------------------------------------------
check(
  "page linked categories are explicit",
  JSON.stringify(PAGE_LINKED_COMPONENT_CATEGORIES) === JSON.stringify(["general", "hero", "cta"]),
);
check("Card is hidden from page linked insertion", !isPageLinkedComponentCategory("card"));
check("Hero/CTA/general remain page-insertable", ["general", "hero", "cta"].every(isPageLinkedComponentCategory));
check("Header/Footer remain hidden from page insertion", !isPageLinkedComponentCategory("header") && !isPageLinkedComponentCategory("footer"));
const listRouteSrc = read("src/app/admin/components/list/route.ts");
check("list route applies the linked category filter", /isPageLinkedComponentCategory/.test(listRouteSrc));

// --- CardsGrid containment remains unchanged --------------------------------
check(
  "CardsGrid nested palette remains leaf-only and excludes componentInstance/card linkage",
  !NESTED_PANEL_ALLOWED_WIDGET_TYPES.includes("componentInstance") &&
    !NESTED_PANEL_ALLOWED_WIDGET_TYPES.includes("cardsGrid"),
);
check(
  "Card is not a widget type and cannot be inserted into CardsGrid",
  !("card" in widgetRegistry) &&
    !NESTED_PANEL_ALLOWED_WIDGET_TYPES.includes("card" as WidgetType),
);
check(
  "legacy cards widget remains registered",
  "cards" in widgetRegistry && "cardsGrid" in widgetRegistry,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} card-design-unit assertion(s) failed.`);
  process.exit(1);
}
console.log("\nOK card-design-unit assertions passed.");
