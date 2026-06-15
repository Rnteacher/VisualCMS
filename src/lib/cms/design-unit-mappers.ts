/**
 * design-unit-mappers — pure projection of stored records into the unified
 * design-unit list model (Phase U1).
 *
 * Rules (mirrors the *-db-types / *-pure convention):
 *   - No Supabase import.
 *   - No React import.
 *   - No `server-only` import. (Pure — importable by the server facade in
 *     `design-units.ts` AND by assertion scripts run with `npx tsx`.)
 *   - No Hebrew strings.
 *
 * The DB stays split across `pages`, `reusable_components`, and
 * `section_patterns`. These mappers project each backing record into ONE list
 * item shape so the UI/library has a single conceptual model. The async fetch +
 * map orchestration lives in `design-units.ts` (server-only); the mapping logic
 * lives here so it is unit-testable without a database.
 */

import {
  getReusableComponentDesignUnitKind,
  type ReusableComponentDesignUnitKind,
} from "@/lib/grid-cms/design-unit-profiles";

// ---------------------------------------------------------------------------
// Unified list model
// ---------------------------------------------------------------------------

/**
 * The kind shown in the unified library. A page is its own kind; every
 * reusable-component-backed unit (and every section pattern, via its category)
 * resolves through `getReusableComponentDesignUnitKind`.
 */
export type DesignUnitKind = "page" | ReusableComponentDesignUnitKind;

/** Which backing store a unit comes from. */
export type DesignUnitSource = "page" | "component" | "pattern";

/**
 * How this unit is placed into a host canvas (drives the future insert UX, L1).
 *   - `"none"` — not insertable; it is a destination (pages).
 *   - `"copy"` — inserted as an editable clone with fresh IDs (section patterns).
 *   - `"link"` — inserted as a sealed reference to a source (reusable components).
 */
export type DesignUnitInsertionMode = "none" | "copy" | "link";

/** UI-level list item — not a DB model. */
export type DesignUnitListItem = {
  id: string;
  source: DesignUnitSource;
  kind: DesignUnitKind;
  insertionMode: DesignUnitInsertionMode;
  title: string;
  subtitle?: string;
  status?: string;
  /** Primary action target (open in the unified editor / library). */
  href: string;
  /** Secondary action: settings/details (pages only for now). */
  settingsHref?: string;
  /** Secondary action for unit-specific assignment settings (header/footer). */
  assignmentHref?: string;
  createdAt?: string;
  updatedAt?: string;
};

// ---------------------------------------------------------------------------
// Mapper inputs — the minimal fields each mapper needs, in camelCase
// ---------------------------------------------------------------------------

export type DesignUnitPageInput = {
  id: string;
  title: string;
  slug: string;
  status: string;
  updatedAt: string;
};

export type DesignUnitComponentInput = {
  id: string;
  name: string;
  category: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type DesignUnitPatternInput = {
  id: string;
  name: string;
  category: string;
  createdAt: string;
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// Mappers (pure)
// ---------------------------------------------------------------------------

/** A page → a routable, non-insertable design unit opened in the page editor. */
export function mapPageToDesignUnit(page: DesignUnitPageInput): DesignUnitListItem {
  return {
    id: page.id,
    source: "page",
    kind: "page",
    insertionMode: "none",
    title: page.title,
    subtitle: `/${page.slug}`,
    status: page.status,
    href: `/admin/pages/${page.id}/editor`,
    settingsHref: `/admin/pages/${page.id}`,
    updatedAt: page.updatedAt,
  };
}

/**
 * A reusable component → a linkable source design unit. Its kind is derived from
 * the component's category (header/footer/hero/cta/card, else component). The
 * component route IS the unified editor for that kind; header/footer also expose
 * an assignment entry point.
 */
export function mapComponentToDesignUnit(
  component: DesignUnitComponentInput,
): DesignUnitListItem {
  const kind = getReusableComponentDesignUnitKind(component.category);
  return {
    id: component.id,
    source: "component",
    kind,
    insertionMode: "link",
    title: component.name,
    subtitle: component.category,
    status: component.status,
    href: `/admin/components/${component.id}`,
    assignmentHref:
      kind === "header" || kind === "footer"
        ? `/admin/components/${component.id}`
        : undefined,
    createdAt: component.createdAt,
    updatedAt: component.updatedAt,
  };
}

/**
 * A section pattern → a copy-on-insert design unit. Patterns have no standalone
 * editor route (they dissolve into ordinary widgets on insert), so `href` points
 * back at the library; insertion happens inside the editor's pattern panel.
 * Kind is derived from the pattern's category, like components.
 */
export function mapPatternToDesignUnit(
  pattern: DesignUnitPatternInput,
): DesignUnitListItem {
  const kind = getReusableComponentDesignUnitKind(pattern.category);
  return {
    id: pattern.id,
    source: "pattern",
    kind,
    insertionMode: "copy",
    title: pattern.name,
    subtitle: pattern.category,
    href: "/admin/design-units",
    createdAt: pattern.createdAt,
    updatedAt: pattern.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Ordering
// ---------------------------------------------------------------------------

/** Newest-updated first; missing `updatedAt` sorts last. Does not mutate input. */
export function sortDesignUnitsByUpdatedDesc(
  items: DesignUnitListItem[],
): DesignUnitListItem[] {
  return [...items].sort((a, b) =>
    (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
  );
}
