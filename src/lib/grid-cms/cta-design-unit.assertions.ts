/**
 * cta-design-unit.assertions - Phase X7J
 *
 * Source-level guards for CTA design-unit wiring that pure profile assertions
 * cannot cover: create route maps kind=cta to category cta, publish route
 * accepts CTA, the component editor gives CTA a publish-only panel (not the
 * assignment panel), and the linked insertion path remains page-only.
 *
 * Run: npx tsx src/lib/grid-cms/cta-design-unit.assertions.ts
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

console.log("cta-design-unit assertions");

// --- create route: kind=cta -> category "cta" + CTA default layout ----------
const createSrc = read("src/app/admin/components/create/route.ts");
check("create route recognizes kind === \"cta\"", /kind === "cta"/.test(createSrc));
check("create route maps CTA kind to category \"cta\"", /isCta\s*\?\s*"cta"/.test(createSrc));
check("create route seeds the default CTA layout", /createDefaultCtaSections\(\)/.test(createSrc));

// --- publish route accepts CTA and blocks archived CTA ----------------------
const publishSrc = read("src/app/admin/components/[componentId]/publish/route.ts");
check("publish route recognizes the CTA category", /category === "cta"/.test(publishSrc));
check(
  "publish route allows CTA alongside header/footer/hero",
  /!isHeader && !isFooter && !isHero && !isCta && !isCard/.test(publishSrc),
);
check(
  "publish route blocks archived CTA from publishing",
  /isCta && current\.component\.isArchived/.test(publishSrc),
);
check("publish route has no site-layout assignment creation", !/createSiteLayoutAssignment/.test(publishSrc));
check("publish route does not mutate pages", !/from\(["']pages["']\)/.test(publishSrc));

// --- component editor: CTA gets publish panel, not assignment panel ---------
const shellSrc = read("src/components/admin/components/ComponentEditorShell.tsx");
check("editor shell detects the CTA design-unit kind", /designUnitKind === "cta"/.test(shellSrc));
check(
  "assignment panel is gated to assigned units (header/footer), excluding CTA",
  /isAssignedDesignUnit = isHeader \|\| isFooter/.test(shellSrc),
);
check("CTA renders the publish-only panel", /kind=\{isCard \? "card" : isCta \? "cta" : "hero"\}/.test(shellSrc));

// --- publish panel: publish-only, never assignments -------------------------
const panelSrc = read("src/components/admin/components/DesignUnitPublishPanel.tsx");
check("publish panel supports CTA settings", /kind === "cta"/.test(panelSrc));
check("publish panel posts to the publish route", /\/publish`/.test(panelSrc));
check("publish panel never calls an assignments endpoint", !/\/assignments/.test(panelSrc));

// --- library: CTA is a real kind but no assignment action -------------------
const ctaUnit = mapComponentToDesignUnit({
  id: "c",
  name: "n",
  category: "cta",
  status: "published",
  createdAt: "t",
  updatedAt: "t",
});
check("library kind union includes CTA", ctaUnit.kind === "cta");
check(
  "library assignmentHref is restricted to header/footer (CTA excluded)",
  ctaUnit.assignmentHref === undefined,
);
const createActionsSrc = read("src/components/admin/design-units/DesignUnitCreateActions.tsx");
check("design-units create surface calls kind=cta", /\/admin\/components\/create\?kind=cta/.test(createActionsSrc));
const librarySrc = read("src/components/admin/design-units/DesignUnitsLibrary.tsx");
check("design-units library has a CTA filter", /filterCtas/.test(librarySrc));

// --- insertion boundaries ---------------------------------------------------
const pageShellSrc = read("src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx");
check(
  "page context still allows linked-component insertion",
  /canInsertLinkedComponents:\s*pageProfile\.allowLinkedComponentInsertion/.test(pageShellSrc),
);
check(
  "component-like contexts use profile linked-insertion policy",
  /canInsertLinkedComponents:\s*profile\.allowLinkedComponentInsertion/.test(shellSrc),
);
check(
  "CTA profile keeps linked insertion disabled",
  /kind:\s*"cta"[\s\S]*?allowLinkedComponentInsertion:\s*false/.test(
    read("src/lib/grid-cms/design-unit-profiles.ts"),
  ),
);
check(
  "componentInstance insertion creates an outer componentId reference",
  /insertComponentInstance/.test(read("src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx")) &&
    /componentId/.test(read("src/components/admin/pages/visual-editor/usePageEditorState.ts")),
);
check(
  "public componentInstance renderer keeps public content interactive",
  !/pointerEvents\s*:\s*["']none["']/.test(
    read("src/lib/grid-cms/renderer/widgets/ComponentInstanceWidget.tsx"),
  ),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} cta-design-unit assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ cta-design-unit assertions passed.");
