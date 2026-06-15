/**
 * design-unit-library-filter.assertions — Phase E1
 *
 * Pure assertions for the Creation Home library filtering. Run:
 *   npx tsx src/lib/cms/design-unit-library-filter.assertions.ts
 */

import {
  countLibraryKinds,
  countLibraryTabs,
  filterLibraryUnits,
  matchesTab,
} from "./design-unit-library-filter";
import type { DesignUnitListItem } from "./design-unit-mappers";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

function unit(over: Partial<DesignUnitListItem> & { id: string }): DesignUnitListItem {
  return {
    source: "page",
    kind: "page",
    insertionMode: "none",
    title: "untitled",
    href: "#",
    ...over,
  };
}

console.log("design-unit-library-filter assertions");

const items: DesignUnitListItem[] = [
  unit({ id: "p1", kind: "page", title: "Home page", status: "published", updatedAt: "2026-06-10T00:00:00Z" }),
  unit({ id: "p2", kind: "page", title: "About", status: "draft", updatedAt: "2026-06-09T00:00:00Z" }),
  unit({ id: "c1", source: "component", kind: "hero", insertionMode: "link", title: "Big hero", subtitle: "hero", status: "published", updatedAt: "2026-06-08T00:00:00Z" }),
  unit({ id: "c2", source: "component", kind: "footer", insertionMode: "link", title: "Site footer", subtitle: "footer", status: "draft", updatedAt: "2026-06-07T00:00:00Z" }),
  unit({ id: "c3", source: "component", kind: "component", insertionMode: "link", title: "Old block", subtitle: "general", status: "archived", updatedAt: "2026-06-01T00:00:00Z" }),
];

// --- tab membership --------------------------------------------------------
check("recent hides archived", filterLibraryUnits(items, { tab: "recent", kind: "all", query: "" }).every((i) => i.status !== "archived"));
check("recent includes all 4 active units", filterLibraryUnits(items, { tab: "recent", kind: "all", query: "" }).length === 4);
check("mine equals recent today (single user)", filterLibraryUnits(items, { tab: "mine", kind: "all", query: "" }).length === 4);
check("shared is empty (no ownership yet)", filterLibraryUnits(items, { tab: "shared", kind: "all", query: "" }).length === 0);
check("starred is empty (no star yet)", filterLibraryUnits(items, { tab: "starred", kind: "all", query: "" }).length === 0);
check("trash shows only archived", (() => {
  const t = filterLibraryUnits(items, { tab: "trash", kind: "all", query: "" });
  return t.length === 1 && t[0].id === "c3";
})());
check("matchesTab(archived, trash) true", matchesTab(items[4], "trash"));
check("matchesTab(archived, recent) false", !matchesTab(items[4], "recent"));

// --- kind filter -----------------------------------------------------------
check("kind=page returns only pages", filterLibraryUnits(items, { tab: "recent", kind: "page", query: "" }).every((i) => i.kind === "page"));
check("kind=hero returns the hero", (() => {
  const r = filterLibraryUnits(items, { tab: "recent", kind: "hero", query: "" });
  return r.length === 1 && r[0].id === "c1";
})());
check("kind=card returns none here", filterLibraryUnits(items, { tab: "recent", kind: "card", query: "" }).length === 0);

// --- text query ------------------------------------------------------------
check("query matches title (case-insensitive)", (() => {
  const r = filterLibraryUnits(items, { tab: "recent", kind: "all", query: "FOOT" });
  return r.length === 1 && r[0].id === "c2";
})());
check("query matches subtitle/category", filterLibraryUnits(items, { tab: "recent", kind: "all", query: "hero" }).some((i) => i.id === "c1"));
check("query with no match returns empty", filterLibraryUnits(items, { tab: "recent", kind: "all", query: "zzzzz" }).length === 0);

// --- combined tab + kind + query -------------------------------------------
check("trash + kind=component + query finds archived block", (() => {
  const r = filterLibraryUnits(items, { tab: "trash", kind: "component", query: "old" });
  return r.length === 1 && r[0].id === "c3";
})());

// --- counts ----------------------------------------------------------------
const tabCounts = countLibraryTabs(items);
check("tab counts: recent=4", tabCounts.recent === 4);
check("tab counts: shared=0, starred=0", tabCounts.shared === 0 && tabCounts.starred === 0);
check("tab counts: trash=1", tabCounts.trash === 1);

const kindCounts = countLibraryKinds(items);
check("kind counts: all=4 (archived excluded)", kindCounts.all === 4);
check("kind counts: page=2", kindCounts.page === 2);
check("kind counts: hero=1, footer=1", kindCounts.hero === 1 && kindCounts.footer === 1);
check("kind counts: component=0 (the only component is archived)", kindCounts.component === 0);

// --- purity ----------------------------------------------------------------
const before = items.length;
filterLibraryUnits(items, { tab: "recent", kind: "all", query: "x" });
check("filter does not mutate input", items.length === before);

if (failures > 0) {
  console.error(`\n✗ ${failures} design-unit-library-filter assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ design-unit-library-filter assertions passed.");
