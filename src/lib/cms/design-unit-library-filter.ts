/**
 * design-unit-library-filter — pure filtering/counting for the Creation Home
 * library (Phase E1).
 *
 * Pure: no Supabase, no React, no `server-only`, no Hebrew. Importable by the
 * server home page, the client library component, and assertion scripts.
 *
 * The home shows tabs (recent / mine / shared / starred / trash), kind filter
 * chips, and a text search. Single-project / single-user today:
 *   - `recent` / `mine` → all non-archived units.
 *   - `shared` → empty until ownership exists (Track S).
 *   - `starred` → empty until star persistence exists (E1.1).
 *   - `trash` → archived units only.
 * The component just renders whatever these pure functions return, so the policy
 * lives in one tested place.
 */

import type {
  DesignUnitKind,
  DesignUnitListItem,
} from "@/lib/cms/design-unit-mappers";

export type LibraryTab = "recent" | "mine" | "shared" | "starred" | "trash";

/** Kind filter chip value: every unit kind, plus an "all" pseudo-value. */
export type LibraryKindFilter = "all" | DesignUnitKind;

export type LibraryFilter = {
  tab: LibraryTab;
  kind: LibraryKindFilter;
  query: string;
};

const isArchived = (item: DesignUnitListItem): boolean =>
  item.status === "archived";

/** Lowercased haystack for text search: title + subtitle + kind. */
function haystack(item: DesignUnitListItem): string {
  return `${item.title} ${item.subtitle ?? ""} ${item.kind}`.toLowerCase();
}

/**
 * Whether an item belongs to a tab, BEFORE kind/query narrowing.
 * `trash` is the only tab that shows archived units; every other tab hides them.
 */
export function matchesTab(item: DesignUnitListItem, tab: LibraryTab): boolean {
  if (tab === "trash") return isArchived(item);
  if (isArchived(item)) return false;
  // No ownership model yet → shared is always empty; everything is "mine".
  if (tab === "shared") return false;
  // No star persistence yet → starred is always empty.
  if (tab === "starred") return false;
  // recent / mine → all active units.
  return true;
}

/** Applies tab → kind → query in order. Does not mutate the input. */
export function filterLibraryUnits(
  items: DesignUnitListItem[],
  filter: LibraryFilter,
): DesignUnitListItem[] {
  const q = filter.query.trim().toLowerCase();
  return items.filter((item) => {
    if (!matchesTab(item, filter.tab)) return false;
    if (filter.kind !== "all" && item.kind !== filter.kind) return false;
    if (q && !haystack(item).includes(q)) return false;
    return true;
  });
}

/** Per-tab counts (ignoring kind/query), for the tab badges. */
export function countLibraryTabs(
  items: DesignUnitListItem[],
): Record<LibraryTab, number> {
  const counts: Record<LibraryTab, number> = {
    recent: 0,
    mine: 0,
    shared: 0,
    starred: 0,
    trash: 0,
  };
  for (const tab of Object.keys(counts) as LibraryTab[]) {
    counts[tab] = items.filter((item) => matchesTab(item, tab)).length;
  }
  return counts;
}

/**
 * Per-kind counts within the active (non-archived) set, for the chip badges.
 * `all` counts every active unit.
 */
export function countLibraryKinds(
  items: DesignUnitListItem[],
): Record<LibraryKindFilter, number> {
  const active = items.filter((item) => !isArchived(item));
  const counts = {
    all: active.length,
    page: 0,
    component: 0,
    header: 0,
    footer: 0,
    hero: 0,
    cta: 0,
    card: 0,
  } as Record<LibraryKindFilter, number>;
  for (const item of active) {
    counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  }
  return counts;
}
