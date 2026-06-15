/**
 * hero-design-unit.assertions — Phase X7I
 *
 * Source-level guards for the Hero design-unit wiring that pure profile
 * assertions can't cover: the create route maps kind=hero → category hero, the
 * publish route accepts hero, the component editor gives Hero a publish panel
 * (NOT the assignment panel), and the Hero publish panel never touches the
 * assignment endpoint. Pure profile/layout facts live in
 * design-unit-profiles.assertions.ts.
 *
 * Run: npx tsx src/lib/grid-cms/hero-design-unit.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import { mapComponentToDesignUnit } from "@/lib/cms/design-unit-mappers";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}
function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

console.log("hero-design-unit assertions");

// --- create route: kind=hero → category "hero" + hero default layout --------
const createSrc = read("src/app/admin/components/create/route.ts");
check(
  "create route recognizes kind === \"hero\"",
  /kind === "hero"/.test(createSrc),
);
check(
  "create route maps hero kind to category \"hero\"",
  /isHero\s*\?\s*"hero"/.test(createSrc),
);
check(
  "create route seeds the default hero layout",
  /createDefaultHeroSections\(\)/.test(createSrc),
);

// --- publish route accepts hero (and still rejects non-design-unit) ---------
const publishSrc = read("src/app/admin/components/[componentId]/publish/route.ts");
check(
  "publish route recognizes the hero category",
  /category === "hero"/.test(publishSrc),
);
check(
  "publish route allows hero alongside header/footer",
  /!isHeader && !isFooter && !isHero/.test(publishSrc),
);
check(
  "publish route blocks archived hero from publishing",
  /isHero && current\.component\.isArchived/.test(publishSrc),
);

// --- component editor: hero gets a publish panel, NOT the assignment panel ---
const shellSrc = read("src/components/admin/components/ComponentEditorShell.tsx");
check(
  "editor shell detects the hero design-unit kind",
  /designUnitKind === "hero"/.test(shellSrc),
);
check(
  "assignment panel is gated to assigned units (header/footer), excluding hero",
  /isAssignedDesignUnit = isHeader \|\| isFooter/.test(shellSrc),
);
check(
  "hero renders the publish-only panel (DesignUnitPublishPanel)",
  /isPublishOnlyDesignUnit \? \(\s*<DesignUnitPublishPanel/.test(shellSrc) &&
    /kind=\{isCard \? "card" : isCta \? "cta" : "hero"\}/.test(shellSrc),
);

// --- hero publish panel: publish-only, never the assignment endpoint --------
const panelSrc = read("src/components/admin/components/DesignUnitPublishPanel.tsx");
check(
  "hero publish panel posts to the publish route",
  /\/publish`/.test(panelSrc),
);
check(
  "hero publish panel never calls an assignments endpoint",
  !/\/assignments/.test(panelSrc),
);

// --- library projection: hero is NOT given an assignment action -------------
check(
  "library assignmentHref is restricted to header/footer (hero excluded)",
  mapComponentToDesignUnit({
    id: "h",
    name: "n",
    category: "hero",
    status: "published",
    createdAt: "t",
    updatedAt: "t",
  }).assignmentHref === undefined,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} hero-design-unit assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ hero-design-unit assertions passed.");
