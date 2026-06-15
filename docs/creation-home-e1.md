# Creation Home — Phase E1

**Phase:** E1 (Master Implementation Plan Track E) · **Date:** 2026-06-12 · **Status:** Complete (core slice; star persistence deferred to E1.1).

Replaces the placeholder `/admin` dashboard with the Canva-style **Creation Home**
and adopts the "Studio Soft" admin shell from the Claude Design handoff
(`tmp/design-handoff-2`). Built entirely on the U1 facade — **no migration, no
package**.

## What shipped

**Admin shell (`src/app/admin/layout.tsx`)** — one unified chrome for the whole
admin section:
- `AdminTopBar` (client) — brand, centered global search (→ `/admin?q=`),
  upgrade/help/notifications/account cluster.
- `AdminSidebar` (client) — RTL workspace nav (home + mine/shared/starred/trash
  → `/admin?tab=…`), a **management group** linking every existing tool route
  (library, pages, media, content, site-layout, design, settings — nothing
  orphaned), a single-project row (`בקרוב`), a storage card, and `LogoutButton`.
  Active state is pathname-based only (no `useSearchParams` → no Suspense/build
  friction on the static `/admin/settings`).

**Creation Home (`src/app/admin/page.tsx`)** — server component reading
`?tab/&kind/&q`, fetching `listDesignUnits({ includeArchived: true })`:
- `Greeting` stripe.
- `CreateTiles` (client) — one tile per `listCreatableDesignUnitKinds()`; the
  POST target is the **profile's** `create.createUrl` (single source of truth,
  no hardcoded URLs); page kinds open the page editor, component-backed kinds the
  component editor.
- `DesignLibrary` (client) — tabs (recent/mine/shared/starred) + kind chips +
  instant text filter + responsive card grid. `tab`/`kind` are URL-driven
  (shareable, survive refresh); search is local state for instant filtering.

**Pure library logic (`src/lib/cms/design-unit-library-filter.ts`)** —
`filterLibraryUnits` / `matchesTab` / `countLibraryTabs` / `countLibraryKinds`.
Single-user/single-project policy lives here, tested by
`design-unit-library-filter.assertions.ts` (25 checks):
- `recent`/`mine` → active units; `shared` → empty (Track S); `starred` → empty
  (E1.1); `trash` → archived units (reuses the existing `archived` status — **no
  new schema**).

**Facade (`design-units.ts`)** — added `includeArchived?` so the trash view can
surface archived units; the pure filter partitions active vs archived.

**Tokens (`globals.css`)** — `--vc-*` "Studio Soft" palette, namespaced so it
never collides with the public `--cms-*` theme variables.

All strings under `he.admin.home` (reusing `he.admin.designUnits` kind/create
labels). Icons are inline SVGs (`src/components/admin/home/icons.tsx`) — no
icon-library dependency.

## Deliberate scope decisions
- **Star persistence → E1.1.** Star needs a column on two tables (a migration);
  the starred tab renders empty for now. Avoided a migration in this slice.
- **Trash = `archived` status** (existing), not a new `trashed_at`. Archive
  action available on active **pages** via the existing archive route; component
  archive/duplicate/restore deferred (no routes for them yet).
- **Live thumbnails → E4.** Cards use gradient kind-bands as placeholders, per
  the plan (E4 makes them live).
- **Shared/teams/projects → Track S.** Rendered as inert affordances.
- The old `/admin/design-units` page + `DesignUnitCreateActions` are left intact
  (still reachable via the sidebar "library" link); the home is additive.
- Now-dead `AdminCard.tsx` and `he.admin.dashboard`/`he.admin.status` keys are
  left in place (harmless) — flagged for a separate cleanup.

## Validation
`npx next typegen` ✓ · `npx tsc --noEmit` ✓ · `npm run build` ✓ (`/admin` now
dynamic; `/admin/settings` still static) · **64** assertion suites ✓ (new
`design-unit-library-filter.assertions.ts`) · Hebrew scan clean (none outside
`he.ts`) · RGL boundary clean (only `GridVisualSectionEditor.tsx`) · package diff
empty · no migrations. Runtime smoke: prod server boots; `/admin` → 307 to
`/admin/login` under proxy auth (no 500); `/admin/login` → 200. Authenticated
browser QA pending (project OAuth limitation).

## Next
Plan phase **E2** (editor shell redesign + undo/redo). Optional follow-up **E1.1**
(star persistence migration; component archive/duplicate routes; live thumbnails
arrive with **E4**).
