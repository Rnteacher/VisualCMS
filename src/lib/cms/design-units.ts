import "server-only";

/**
 * design-units — UI-level unification (Phase X7A)
 *
 * MVP only. This does NOT consolidate the database. Pages still live in `pages`
 * and reusable components in `reusable_components`. This module just projects
 * both into one UI-level list so the admin can present a single "design units"
 * library. No new tables, no migrations.
 */

import { getAdminPagesForSite } from "@/lib/cms/admin-pages";
import { listReusableComponents } from "@/lib/cms/reusable-components";
import { getReusableComponentDesignUnitKind } from "@/lib/grid-cms/design-unit-profiles";

export type DesignUnitKind =
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card";

/** UI-only list item — not a DB model. */
export type DesignUnitListItem = {
  id: string;
  kind: DesignUnitKind;
  title: string;
  subtitle?: string;
  status?: string;
  /** Primary action: open in the unified editor. */
  href: string;
  /** Secondary action: settings/details (pages only for now). */
  settingsHref?: string;
  /** Secondary action for unit-specific assignment settings. */
  assignmentHref?: string;
  createdAt?: string;
  updatedAt?: string;
};

/**
 * Loads existing pages + reusable components for a site and maps both into the
 * unified UI list, newest-updated first. Components that fail to load are simply
 * omitted (pages still render).
 */
export async function getDesignUnitsForSite(
  siteSlug: string,
): Promise<DesignUnitListItem[]> {
  const [pages, componentsResult] = await Promise.all([
    getAdminPagesForSite(siteSlug),
    listReusableComponents({ siteSlug }),
  ]);

  const pageItems: DesignUnitListItem[] = pages.map((page) => ({
    id: page.id,
    kind: "page",
    title: page.title,
    subtitle: `/${page.slug}`,
    status: page.status,
    href: `/admin/pages/${page.id}/editor`,
    settingsHref: `/admin/pages/${page.id}`,
    updatedAt: page.updated_at,
  }));

  const componentItems: DesignUnitListItem[] = componentsResult.ok
    ? componentsResult.components.map((component) => {
        const kind = getReusableComponentDesignUnitKind(component.category);
        return {
          id: component.id,
          kind,
          title: component.name,
          subtitle: component.category,
          status: component.status,
          // The component route IS the unified editor (component/header context).
          href: `/admin/components/${component.id}`,
          assignmentHref:
            kind === "header" || kind === "footer"
              ? `/admin/components/${component.id}`
              : undefined,
          createdAt: component.createdAt,
          updatedAt: component.updatedAt,
        };
      })
    : [];

  return [...pageItems, ...componentItems].sort((a, b) =>
    (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
  );
}
