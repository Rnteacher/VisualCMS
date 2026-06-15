/**
 * site-layout-retired.assertions — Phase H1 (retire /admin/site-layout)
 *
 * The standalone /admin/site-layout page is retired: header/footer assignment
 * now lives in-editor (DesignUnitAssignmentPanel) and the page forwards to the
 * design-units library. These are source-level guards (the page + sidebar are
 * server/client React that we don't render here).
 *
 * Run: npx tsx src/lib/grid-cms/site-layout-retired.assertions.ts
 */

import { readFileSync } from "node:fs";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("site-layout retirement assertions");

// --- the page is now a redirect to the design-units library ---------------
{
  const page = readFileSync("src/app/admin/site-layout/page.tsx", "utf8");
  check("site-layout page imports redirect from next/navigation", page.includes('from "next/navigation"') && page.includes("redirect"));
  check("site-layout page redirects to /admin/design-units", page.includes('redirect("/admin/design-units")'));
  check("site-layout page no longer renders the old assignments table", !page.includes("CreateAssignmentForm") && !page.includes("listSiteLayoutAssignments"));
}

// --- the sidebar no longer links to the retired page ----------------------
{
  const sidebar = readFileSync("src/components/admin/home/AdminSidebar.tsx", "utf8");
  check("sidebar has no /admin/site-layout nav link", !sidebar.includes('"/admin/site-layout"'));
  check("sidebar still links to the design-units library", sidebar.includes('"/admin/design-units"'));
}

// --- the component editor's site-layout back-link points to the library ----
{
  const editorPage = readFileSync("src/app/admin/components/[componentId]/page.tsx", "utf8");
  check("from=site-layout back-link now targets /admin/design-units", editorPage.includes('"/admin/design-units"') && !editorPage.includes('? "/admin/site-layout"'));
}

// --- the in-editor assignment panel (the replacement) still exists ---------
{
  const shell = readFileSync("src/components/admin/components/ComponentEditorShell.tsx", "utf8");
  check("ComponentEditorShell still wires DesignUnitAssignmentPanel", shell.includes("DesignUnitAssignmentPanel"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} site-layout retirement assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ site-layout retirement assertions passed.");
