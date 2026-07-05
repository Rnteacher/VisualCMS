import "server-only";

/**
 * design-units — unified server facade over the split design-unit storage
 * (Phase U1).
 *
 * The database stays split: pages live in `pages`, reusable-component-backed
 * units in `reusable_components`, and copy-on-insert starters in
 * `section_patterns`. This module is the SINGLE read facade that projects all
 * three into one `DesignUnitListItem[]` so callers never reach into three
 * helpers themselves. It delegates — it must never fork the underlying CRUD.
 *
 * Pure projection logic lives in `design-unit-mappers.ts` (testable without a
 * DB); this file only fetches and orchestrates. The active project defaults to
 * the current admin user's project (`getActiveAdminSiteSlug`) — no literal here.
 */

import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getAdminPagesForSite } from "@/lib/cms/admin-pages";
import { listReusableComponents } from "@/lib/cms/reusable-components";
import { listSectionPatterns } from "@/lib/cms/section-patterns";
import {
  mapComponentToDesignUnit,
  mapPageToDesignUnit,
  mapPatternToDesignUnit,
  sortDesignUnitsByUpdatedDesc,
  type DesignUnitListItem,
} from "@/lib/cms/design-unit-mappers";

// Re-export the unified model so existing importers keep one import site.
export type {
  DesignUnitKind,
  DesignUnitSource,
  DesignUnitInsertionMode,
  DesignUnitListItem,
} from "@/lib/cms/design-unit-mappers";

export type ListDesignUnitsOptions = {
  /** Defaults to the active project. */
  projectSlug?: string;
  /**
   * Include `section_patterns` as copy-on-insert units. Defaults to `false` so
   * the standard library view (pages + components) is unchanged; the future
   * insert/library UX opts in.
   */
  includePatterns?: boolean;
  /**
   * Include archived units (archived pages + archived components). Defaults to
   * `false`. The home library opts in so its "trash" view can show archived
   * units; tab filtering then partitions active vs archived. (Pages always load
   * all statuses; this flag controls the components query.)
   */
  includeArchived?: boolean;
};

/**
 * Lists every design unit for a project, newest-updated first.
 *
 * Pages and components always load; patterns load only when `includePatterns`
 * is set. Components/patterns that fail to load are omitted (pages still
 * render) — the facade never throws on a single backing-store error.
 */
export async function listDesignUnits(
  options: ListDesignUnitsOptions = {},
): Promise<DesignUnitListItem[]> {
  const projectSlug = options.projectSlug ?? (await getActiveAdminSiteSlug());
  const includePatterns = options.includePatterns ?? false;
  const includeArchived = options.includeArchived ?? false;

  const [pages, componentsResult] = await Promise.all([
    getAdminPagesForSite(projectSlug),
    listReusableComponents({ siteSlug: projectSlug, includeArchived }),
  ]);

  const pageItems = pages.map((page) =>
    mapPageToDesignUnit({
      id: page.id,
      title: page.title,
      slug: page.slug,
      status: page.status,
      updatedAt: page.updated_at,
    }),
  );

  const componentItems = componentsResult.ok
    ? componentsResult.components.map((component) =>
        mapComponentToDesignUnit({
          id: component.id,
          name: component.name,
          category: component.category,
          status: component.status,
          createdAt: component.createdAt,
          updatedAt: component.updatedAt,
        }),
      )
    : [];

  let patternItems: DesignUnitListItem[] = [];
  if (includePatterns) {
    const patternsResult = await listSectionPatterns({ siteSlug: projectSlug });
    if (patternsResult.ok) {
      patternItems = patternsResult.patterns.map((pattern) =>
        mapPatternToDesignUnit({
          id: pattern.id,
          name: pattern.name,
          category: pattern.category,
          createdAt: pattern.createdAt,
          updatedAt: pattern.updatedAt,
        }),
      );
    }
  }

  return sortDesignUnitsByUpdatedDesc([
    ...pageItems,
    ...componentItems,
    ...patternItems,
  ]);
}
