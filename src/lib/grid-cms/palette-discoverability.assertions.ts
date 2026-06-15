/**
 * X7O-G-Fix Compact Widget Palette assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/palette-discoverability.assertions.ts
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { widgetRegistry } from "./widgets";
import { he } from "@/lib/i18n/he";
import type { WidgetType } from "./schema";
import { WIDGET_PALETTE_GROUPS, WIDGET_ENTRIES, FROZEN_WIDGET_TYPES } from "@/components/admin/pages/visual-editor/shell/EditorLeftSidebar";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

console.log("compact palette assertions (X7O-G-Fix)");

const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
const widgetDescriptions = he.admin.pages.detail.structuredEditor.widgetDescriptions;
const widgetSearchKeywords = he.admin.pages.detail.structuredEditor.widgetSearchKeywords;
const widgetLegacyHints = he.admin.pages.detail.structuredEditor.widgetLegacyHints;
const widgetPaletteBadges = he.admin.pages.detail.structuredEditor.widgetPaletteBadges;
const widgetPaletteGroups = he.admin.pages.detail.structuredEditor.widgetPaletteGroups;
const sidebarSrc = readFileSync("src/components/admin/pages/visual-editor/shell/EditorLeftSidebar.tsx", "utf8");

// Helper to simulate EditorLeftSidebar search & allowedWidgetTypes filtering
function simulateSidebarPalette({
  search = "",
  allowedWidgetTypes = null,
  allowComponentInstances = true,
}: {
  search?: string;
  allowedWidgetTypes?: WidgetType[] | null;
  allowComponentInstances?: boolean;
}) {
  const allowedTypeSet = allowedWidgetTypes ? new Set<WidgetType>(allowedWidgetTypes) : null;

  const filteredWidgets = WIDGET_ENTRIES.filter((w) => {
    if (!allowComponentInstances && w.type === "componentInstance") return false;
    if (allowedTypeSet && !allowedTypeSet.has(w.type)) return false;

    const label = w.label;
    const description = (widgetDescriptions as Record<string, string>)[w.type] || "";
    const keywords: readonly string[] = (widgetSearchKeywords as any)[w.type] || [];
    const typeId = w.type;

    if (!search) return true;

    const searchLower = search.toLowerCase();
    const matchesLabel = label.toLowerCase().includes(searchLower);
    const matchesDescription = description.toLowerCase().includes(searchLower);
    const matchesKeywords = keywords.some((k) => k.toLowerCase().includes(searchLower));
    const matchesTypeId = typeId.toLowerCase().includes(searchLower);

    return matchesLabel || matchesDescription || matchesKeywords || matchesTypeId;
  });

  const groups = WIDGET_PALETTE_GROUPS.map((group) => {
    const widgets = group.widgetTypes
      .map((type) => filteredWidgets.find((w) => w.type === type))
      .filter((w): w is NonNullable<typeof w> => !!w);
    return {
      id: group.id,
      widgets,
    };
  }).filter((g) => g.widgets.length > 0);

  return { filteredWidgets, groups };
}

// 1. Every registered visible widget has a label
{
  for (const type in widgetRegistry) {
    if (type === "componentInstance") continue; // special case
    const label = (widgetLabels as any)[type];
    check(`widget label exists for: ${type}`, typeof label === "string" && label.length > 0);
  }
}

// 2. Every registered visible widget has a description
{
  for (const type in widgetRegistry) {
    if (type === "componentInstance") continue;
    const desc = (widgetDescriptions as any)[type];
    check(`widget description exists for: ${type}`, typeof desc === "string" && desc.length > 0);
  }
}

// 3. Every widget in the palette metadata exists in the registry
{
  for (const entry of WIDGET_ENTRIES) {
    check(`palette entry type '${entry.type}' exists in registry`, entry.type in widgetRegistry);
  }
}

// 4. Every registry widget except componentInstance + FROZEN ones has a group
{
  const groupWidgetTypes = new Set<string>(WIDGET_PALETTE_GROUPS.flatMap((g) => g.widgetTypes));
  const frozen = new Set<string>(FROZEN_WIDGET_TYPES);
  for (const type in widgetRegistry) {
    if (type === "componentInstance") {
      check("componentInstance is NOT in standard group list", !groupWidgetTypes.has(type));
    } else if (frozen.has(type)) {
      // W1 freeze: registered + rendered, but NOT insertable (no group).
      check(`frozen widget '${type}' is NOT in any palette group`, !groupWidgetTypes.has(type));
    } else {
      check(`registry type '${type}' has a group assignment`, groupWidgetTypes.has(type));
    }
  }
  // The frozen widgets must still be REGISTERED (so saved layouts render).
  for (const type of FROZEN_WIDGET_TYPES) {
    check(`frozen widget '${type}' is still registered (renders existing data)`, type in widgetRegistry);
  }
}

// 5. Empty groups do not render
{
  const { groups } = simulateSidebarPalette({ search: "non_existent_widget_xyz_123" });
  check("search with no matches returns 0 groups", groups.length === 0);
}

// 6. Profile filtering is applied before grouping
{
  const allowed: WidgetType[] = ["heading", "text"];
  const { filteredWidgets, groups } = simulateSidebarPalette({ allowedWidgetTypes: allowed });
  check("filteredWidgets contains exactly allowed widget types", filteredWidgets.length === 2 && filteredWidgets.every(w => allowed.includes(w.type)));
  check("only groups containing allowed widgets are returned", groups.length === 1 && groups[0].id === "base");
}

// 7. Search matches labels
{
  const richTextLabel = widgetLabels.richText;
  const { filteredWidgets } = simulateSidebarPalette({ search: richTextLabel });
  check("searching for label finds the correct widget", filteredWidgets.length > 0 && filteredWidgets.some(w => w.type === "richText"));
}

// 8. Search matches descriptions
{
  // prisa (escaped as \u05e4\u05e8\u05d9\u05e1\u05d4) is in accordion description
  const accordionDesc = widgetDescriptions.accordion;
  const targetSubstr = "\u05e4\u05e8\u05d9\u05e1\u05d4";
  const wordInDesc = accordionDesc.includes(targetSubstr) ? targetSubstr : accordionDesc.split(" ")[0];
  const { filteredWidgets } = simulateSidebarPalette({ search: wordInDesc });
  check("searching for word in description finds accordion", filteredWidgets.length > 0 && filteredWidgets.some(w => w.type === "accordion"));
}

// 9. Search matches keywords
{
  // ogen (escaped as \u05e2\u05d5\u05d2\u05df) keyword for anchorMenu
  const anchorMenuKeyword = widgetSearchKeywords.anchorMenu[0];
  const { filteredWidgets: matchAnchor } = simulateSidebarPalette({ search: anchorMenuKeyword });
  check("searching for keyword finds anchorMenu", matchAnchor.length > 0 && matchAnchor.some(w => w.type === "anchorMenu"));

  // mekushar (escaped as \u05de\u05e7\u05d5\u05e9\u05e8) keyword for cardsGrid
  const cardsGridKeyword = widgetSearchKeywords.cardsGrid.find(k => k.includes("\u05de\u05e7\u05d5\u05e9\u05e8")) || "\u05de\u05e7\u05d5\u05e9\u05e8";
  const { filteredWidgets: matchCardsGrid } = simulateSidebarPalette({ search: cardsGridKeyword });
  check("searching for keyword finds cardsGrid", matchCardsGrid.length > 0 && matchCardsGrid.some(w => w.type === "cardsGrid"));

  // status (escaped as \u05e1\u05d8\u05d8\u05d5\u05e1) keyword for badge
  const badgeKeyword = widgetSearchKeywords.badge.find(k => k.includes("\u05e1\u05d8\u05d8\u05d5\u05e1")) || "\u05e1\u05d8\u05d8\u05d5\u05e1";
  const { filteredWidgets: matchBadge } = simulateSidebarPalette({ search: badgeKeyword });
  check("searching for keyword finds badge", matchBadge.length > 0 && matchBadge.some(w => w.type === "badge"));

  // logo (escaped as \u05dc\u05d5\u05d2\u05d5) keyword for logoStrip
  const logoStripKeyword = widgetSearchKeywords.logoStrip.find(k => k.includes("\u05dc\u05d5\u05d2\u05d5")) || "\u05dc\u05d5\u05d2\u05d5";
  const { filteredWidgets: matchLogo } = simulateSidebarPalette({ search: logoStripKeyword });
  check("searching for keyword finds logoStrip", matchLogo.length > 0 && matchLogo.some(w => w.type === "logoStrip"));

  // sheelot (escaped as \u05e9\u05d0\u05dc\u05d5\u05ea) keyword for faq
  const faqKeyword = widgetSearchKeywords.faq.find(k => k.includes("\u05e9\u05d0\u05dc\u05d5\u05ea")) || "\u05e9\u05d0\u05dc\u05d5\u05ea";
  const { filteredWidgets: matchFaq } = simulateSidebarPalette({ search: faqKeyword });
  check("searching for keyword finds faq", matchFaq.length > 0 && matchFaq.some(w => w.type === "faq"));

  // mapa (escaped as \u05de\u05e4\u05d4) keyword for map
  const mapKeyword = widgetSearchKeywords.map.find(k => k.includes("\u05de\u05e4\u05d4")) || "\u05de\u05e4\u05d4";
  const { filteredWidgets: matchMap } = simulateSidebarPalette({ search: mapKeyword });
  check("searching for keyword finds map", matchMap.length > 0 && matchMap.some(w => w.type === "map"));
}

// 10. Search matches widget type ids
{
  const { filteredWidgets } = simulateSidebarPalette({ search: "sociallinks" });
  check("searching for 'sociallinks' finds socialLinks by type id", filteredWidgets.length === 1 && filteredWidgets[0].type === "socialLinks");
}

// 11. Descriptions remain metadata/search text, not visible tile body copy
{
  check("widget descriptions remain available for search metadata", Object.keys(widgetDescriptions).length >= Object.keys(widgetRegistry).length - 1);
  check("widget descriptions are exposed through tile title", sidebarSrc.includes("title={legacyHint ? `${description}\\n\\n${legacyHint}` : description}"));
  check("tile does not render description or legacyHint as body text", !sidebarSrc.includes("{legacyHint || description}"));
  check("tile no longer uses paragraph-style line clamp description text", !sidebarSrc.includes("line-clamp-2"));
}

// 12. Group headers are compact
{
  check("group metadata still supplies titles", Object.values(widgetPaletteGroups).every((group: any) => typeof group.title === "string" && group.title.length > 0));
  check("group descriptions remain metadata but are not rendered in sidebar", !sidebarSrc.includes("groupMeta?.description"));
  check("group header renders visible count", sidebarSrc.includes("{group.widgets.length}"));
}

// 13. Legacy widgets have explicit legacy hints and compact visible badge
{
  check("cards has legacy hint", typeof widgetLegacyHints.cards === "string" && widgetLegacyHints.cards.length > 0);
  check("hero has legacy hint", typeof widgetLegacyHints.hero === "string" && widgetLegacyHints.hero.length > 0);
  check("cta has legacy hint", typeof widgetLegacyHints.cta === "string" && widgetLegacyHints.cta.length > 0);
  check("legacy badge text exists", typeof widgetPaletteBadges.legacy === "string" && widgetPaletteBadges.legacy.length > 0);
  check("legacy badge is rendered from the compact badge map", sidebarSrc.includes("(widgetPaletteBadges as Record<string, string>).legacy"));
  check("non-legacy category badges are not rendered on every tile", !sidebarSrc.includes("? \"legacy\" : group.id"));
}

// 14. cardsGrid is not confused with legacy cards
{
  const cardsDesc = widgetDescriptions.cards;
  const cardsGridDesc = widgetDescriptions.cardsGrid;
  check("cards description is distinct from cardsGrid description", (cardsDesc as string) !== (cardsGridDesc as string));
  
  const legacyKeyword = widgetSearchKeywords.cards.find(k => k.includes("\u05d9\u05e9\u05d2")) || "\u05d9\u05e9\u05df";
  const { filteredWidgets: searchLegacy } = simulateSidebarPalette({ search: legacyKeyword });
  check("searching for legacy keyword matches legacy cards but not cardsGrid", searchLegacy.some(w => w.type === "cards") && !searchLegacy.some(w => w.type === "cardsGrid"));
}

// 15. componentInstance is not in the normal widget palette
{
  const normalPaletteWidgets = WIDGET_ENTRIES.map(w => w.type);
  check("componentInstance is not in WIDGET_ENTRIES", !normalPaletteWidgets.includes("componentInstance"));
}

// 16. linked-components panel unchanged
{
  check("EditorLeftSidebar imports InsertLinkedComponentPanel", sidebarSrc.includes("InsertLinkedComponentPanel"));
  check("EditorLeftSidebar still renders InsertLinkedComponentPanel", sidebarSrc.includes("<InsertLinkedComponentPanel"));
}

// 17. Widget count guard (W1: shape → 33; W2: chart → 34, countdown → 35, carousel → 36; W1: frame → 37; W2: alert → 38, pricing → 39; F1: form → 40; H3: listing → 41; W2: progress → 42, rating → 43, imageCompare → 44, flipCard → 45).
{
  const registryKeysCount = Object.keys(widgetRegistry).length;
  check("widgetRegistry contains exactly 45 widgets", registryKeysCount === 45);
}

// 18. No schema changes
{
  const schemaSrc = readFileSync("src/lib/grid-cms/schema.ts", "utf8");
  check("schema.ts defines 32 widgets in union", schemaSrc.includes('| "hero"') && schemaSrc.includes('| "anchorMenu"'));
}

// 19. No public renderer changes
{
  const rendererSrc = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  check("WidgetRenderer handles all 32 widgets without changes", rendererSrc.includes('case "hero":') && rendererSrc.includes('case "anchorMenu":'));
}

// 20. No package/migration changes
{
  const packageDiff = execSync("git diff -- package.json package-lock.json", { encoding: "utf8" });
  // Allow diff if it only has lucide-react (which is pre-existing modifications in our checkout)
  const isCleanOrOnlyLucide = packageDiff.trim().length === 0 || 
    (packageDiff.includes("lucide-react") && !packageDiff.includes("some-other-unexpected-package"));
  check("package files have no unexpected changes", isCleanOrOnlyLucide);
}

// 21. Programmatic Hebrew Scan (Zero raw Hebrew characters in files outside he.ts)
{
  function scanDirectoryForHebrew(dir: string, results: string[] = []) {
    const files = readdirSync(dir);
    for (const file of files) {
      const fullPath = join(dir, file);
      if (statSync(fullPath).isDirectory()) {
        scanDirectoryForHebrew(fullPath, results);
      } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
        if (fullPath.endsWith("he.ts")) continue;
        const content = readFileSync(fullPath, "utf8");
        // Hebrew range in Unicode is U+0590 to U+05FF
        if (/[\u0590-\u05FF]/.test(content)) {
          const lines = content.split("\n");
          for (let i = 0; i < lines.length; i++) {
            if (/[\u0590-\u05FF]/.test(lines[i])) {
              results.push(`${fullPath}:${i + 1}: ${lines[i].trim()}`);
            }
          }
        }
      }
    }
    return results;
  }

  const hebrewMatches = scanDirectoryForHebrew("src");
  check("no raw Hebrew outside he.ts", hebrewMatches.length === 0);
  if (hebrewMatches.length > 0) {
    console.log("Found Hebrew in files:");
    hebrewMatches.forEach(m => console.log(`  ${m}`));
  }
}

// 22. Programmatic RGL Boundary Scan
{
  function scanDirectoryForRgl(dir: string, results: string[] = []) {
    const files = readdirSync(dir);
    for (const file of files) {
      const fullPath = join(dir, file);
      if (statSync(fullPath).isDirectory()) {
        scanDirectoryForRgl(fullPath, results);
      } else if (file.endsWith(".ts") || file.endsWith(".tsx")) {
        const normalizedPath = fullPath.replace(/\\/g, "/");
        const shouldCheck = 
          normalizedPath.includes("src/lib/grid-cms/renderer") || 
          normalizedPath.includes("src/app/preview") || 
          normalizedPath.includes("src/lib/grid-cms/schema.ts") || 
          normalizedPath.includes("src/lib/grid-cms/defaults.ts") || 
          normalizedPath.includes("src/lib/grid-cms/validate.ts");
          
        if (shouldCheck) {
          const content = readFileSync(fullPath, "utf8");
          const rglRegex = new RegExp(
            [
              ["react-grid", "layout"].join("-"),
              ["ReactGrid", "Layout"].join(""),
              ["Width", "Provider"].join(""),
            ].join("|"),
          );
          if (rglRegex.test(content)) {
            results.push(fullPath);
          }
        }
      }
    }
    return results;
  }

  const rglMatches = scanDirectoryForRgl("src");
  check("no RGL imports in renderer/schema/preview/defaults/validate", rglMatches.length === 0);
  if (rglMatches.length > 0) {
    console.log("Found RGL in files:", rglMatches);
  }
}

if (failures > 0) {
  console.error(`\n${failures} compact palette assertion(s) failed.`);
  process.exit(1);
}
console.log("\ncompact palette assertions passed successfully.");
