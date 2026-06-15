import { connection } from "next/server";
import { listDesignUnits } from "@/lib/cms/design-units";
import {
  getDesignUnitProfile,
  listCreatableDesignUnitKinds,
} from "@/lib/grid-cms/design-unit-profiles";
import { he } from "@/lib/i18n/he";
import { Greeting } from "@/components/admin/home/Greeting";
import { CreateTiles, type CreateTile } from "@/components/admin/home/CreateTiles";
import { DesignLibrary } from "@/components/admin/home/DesignLibrary";
import type { DesignUnitKind } from "@/lib/cms/design-unit-mappers";
import type {
  LibraryKindFilter,
  LibraryTab,
} from "@/lib/cms/design-unit-library-filter";

/**
 * /admin — Creation Home (Phase E1).
 *
 * Canva-style hub: greeting + "what to create" tiles (driven by the creatable
 * design-unit kinds) + the unit library (tabs / kind chips / search). Existing
 * tool routes remain reachable via the shell sidebar.
 */

const du = he.admin.designUnits;

const CREATE_LABELS: Record<DesignUnitKind, { title: string; description: string }> = {
  page: { title: du.createPage, description: du.createPageDescription },
  component: { title: du.createComponent, description: du.createComponentDescription },
  header: { title: du.createHeader, description: du.createHeaderDescription },
  footer: { title: du.createFooter, description: du.createFooterDescription },
  hero: { title: du.createHero, description: du.createHeroDescription },
  cta: { title: du.createCta, description: du.createCtaDescription },
  card: { title: du.createCard, description: du.createCardDescription },
};

const VALID_TABS: ReadonlySet<string> = new Set([
  "recent",
  "mine",
  "shared",
  "starred",
  "trash",
]);
const VALID_KINDS: ReadonlySet<string> = new Set([
  "all",
  "page",
  "component",
  "header",
  "footer",
  "hero",
  "cta",
  "card",
]);

function buildCreateTiles(): CreateTile[] {
  const tiles: CreateTile[] = [];
  for (const kind of listCreatableDesignUnitKinds()) {
    const profile = getDesignUnitProfile(kind);
    if (!profile.create.active) continue;
    const labels = CREATE_LABELS[kind as DesignUnitKind];
    if (!labels) continue;
    tiles.push({
      kind: kind as DesignUnitKind,
      createUrl: profile.create.createUrl,
      title: labels.title,
      description: labels.description,
    });
  }
  return tiles;
}

export default async function CreationHomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; kind?: string; q?: string }>;
}) {
  await connection();
  const sp = await searchParams;

  const tab: LibraryTab = VALID_TABS.has(sp.tab ?? "")
    ? (sp.tab as LibraryTab)
    : "recent";
  const kind: LibraryKindFilter = VALID_KINDS.has(sp.kind ?? "")
    ? (sp.kind as LibraryKindFilter)
    : "all";
  const query = (sp.q ?? "").slice(0, 200);

  // Include archived so the "trash" tab works; the pure filter partitions them.
  const items = await listDesignUnits({ includeArchived: true });

  return (
    <div className="mx-auto w-full max-w-[1280px] px-6 py-6 pb-16 md:px-8">
      <Greeting />
      <CreateTiles tiles={buildCreateTiles()} />
      <DesignLibrary
        key={`${tab}:${kind}`}
        items={items}
        tab={tab}
        kind={kind}
        initialQuery={query}
      />
    </div>
  );
}
