/**
 * design-unit-mappers.assertions — Phase U1
 *
 * Pure assertions for the unified design-unit projection. Run:
 *   npx tsx src/lib/cms/design-unit-mappers.assertions.ts
 */

import {
  mapComponentToDesignUnit,
  mapPageToDesignUnit,
  mapPatternToDesignUnit,
  sortDesignUnitsByUpdatedDesc,
  type DesignUnitListItem,
} from "./design-unit-mappers";
import { listCreatableDesignUnitKinds } from "@/lib/grid-cms/design-unit-profiles";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("design-unit-mappers assertions");

// --- page mapper -----------------------------------------------------------
const page = mapPageToDesignUnit({
  id: "p1",
  title: "Home",
  slug: "home",
  status: "published",
  updatedAt: "2026-06-10T00:00:00Z",
});
check("page → source page", page.source === "page");
check("page → kind page", page.kind === "page");
check("page → insertionMode none (a destination, not insertable)", page.insertionMode === "none");
check("page → href opens the page editor", page.href === "/admin/pages/p1/editor");
check("page → settingsHref opens page settings", page.settingsHref === "/admin/pages/p1");
check("page → subtitle is the slug path", page.subtitle === "/home");
check("page → no assignmentHref", page.assignmentHref === undefined);

// --- component mapper: generic --------------------------------------------
const generic = mapComponentToDesignUnit({
  id: "c1",
  name: "Promo block",
  category: "general",
  status: "draft",
  createdAt: "2026-06-01T00:00:00Z",
  updatedAt: "2026-06-02T00:00:00Z",
});
check("component(general) → source component", generic.source === "component");
check("component(general) → kind component", generic.kind === "component");
check("component → insertionMode link (sealed reference source)", generic.insertionMode === "link");
check("component → href opens the component editor", generic.href === "/admin/components/c1");
check("component(general) → no assignmentHref", generic.assignmentHref === undefined);
check("component → subtitle is the category", generic.subtitle === "general");

// --- component mapper: category → kind derivation -------------------------
const byCategory: Array<[string, string]> = [
  ["header", "header"],
  ["footer", "footer"],
  ["hero", "hero"],
  ["cta", "cta"],
  ["card", "card"],
  ["anything-else", "component"],
];
for (const [category, expectedKind] of byCategory) {
  const item = mapComponentToDesignUnit({
    id: "x",
    name: "n",
    category,
    status: "published",
    createdAt: "t",
    updatedAt: "t",
  });
  check(`component(${category}) → kind ${expectedKind}`, item.kind === expectedKind);
}

// --- assignmentHref only for header / footer ------------------------------
for (const category of ["header", "footer"]) {
  const item = mapComponentToDesignUnit({
    id: "h",
    name: "n",
    category,
    status: "published",
    createdAt: "t",
    updatedAt: "t",
  });
  check(`component(${category}) → has assignmentHref`, item.assignmentHref === "/admin/components/h");
}
for (const category of ["hero", "cta", "card", "general"]) {
  const item = mapComponentToDesignUnit({
    id: "h",
    name: "n",
    category,
    status: "published",
    createdAt: "t",
    updatedAt: "t",
  });
  check(`component(${category}) → no assignmentHref`, item.assignmentHref === undefined);
}

// --- pattern mapper --------------------------------------------------------
const pattern = mapPatternToDesignUnit({
  id: "pat1",
  name: "Hero starter",
  category: "hero",
  createdAt: "2026-06-01T00:00:00Z",
  updatedAt: "2026-06-03T00:00:00Z",
});
check("pattern → source pattern", pattern.source === "pattern");
check("pattern → insertionMode copy (clone on insert)", pattern.insertionMode === "copy");
check("pattern → kind derived from category", pattern.kind === "hero");
check("pattern → no status (patterns have no lifecycle)", pattern.status === undefined);
check("pattern → no assignmentHref", pattern.assignmentHref === undefined);

// --- ordering: newest updated first; missing updatedAt sorts last ---------
const unordered: DesignUnitListItem[] = [
  { id: "a", source: "page", kind: "page", insertionMode: "none", title: "a", href: "#", updatedAt: "2026-01-01T00:00:00Z" },
  { id: "b", source: "component", kind: "component", insertionMode: "link", title: "b", href: "#", updatedAt: "2026-06-01T00:00:00Z" },
  { id: "c", source: "pattern", kind: "component", insertionMode: "copy", title: "c", href: "#" },
];
const sorted = sortDesignUnitsByUpdatedDesc(unordered);
check("sort → newest updatedAt first", sorted[0].id === "b" && sorted[1].id === "a");
check("sort → missing updatedAt sorts last", sorted[2].id === "c");
check("sort → does not mutate input", unordered[0].id === "a");

// --- creatable kinds: the unified create API ------------------------------
const creatable = listCreatableDesignUnitKinds().sort();
check(
  "creatable kinds are exactly the 7 active create presets",
  JSON.stringify(creatable) ===
    JSON.stringify(["card", "component", "cta", "footer", "header", "hero", "page"]),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} design-unit-mappers assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ design-unit-mappers assertions passed.");
