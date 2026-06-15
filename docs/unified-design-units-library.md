# Unified Design Unit Library — Phase X7A (MVP)

**Phase:** X7A
**Date:** 2026-06-03
**Status:** Complete (MVP). One admin library surface lists existing **pages**
and **reusable components** as a single family of editable design units, with
quick-create actions that open new units directly in the unified editor.

---

## 1. Why

After X5.11 the *editor* is unified, but the *product* still felt split: pages
lived under `/admin/pages` and reusable components had no library surface at all
(only the per-id editor route). X7A adds a first unified library so the admin
starts behaving like one design-unit system, directionally aligned with the
Claude Design / Visual CMS handoff the owner provided.

## 2. What this is NOT (MVP boundaries)

No DB consolidation, no migrations, no packages, no `design_units` table, no
multi-project/site, no sharing/marketplace, no mini-previews, no editor or public
renderer changes. Existing `/admin/pages` and `/admin/components/[id]` routes are
untouched and still work.

## 3. Reference direction (handoff)

The provided `Visual CMS-handoff` bundle (Claude Design export, RTL Hebrew) shows
a Canva-style home: a "what do you want to create?" tile grid, then a filterable
library of design-unit **cards** (name, kind badge, status, edited time,
thumbnail), with a sidebar hinting at future **projects/teams** and shared units.
We reused only the *product/UX ideas* — a single visual library, create tiles,
type filters, cards over tables — implemented in the existing Next.js/Tailwind
admin. No handoff code was imported; mini-previews and projects/sharing were
deliberately deferred.

## 4. What was added

### Route
`/admin/design-units` — server component, protected by the existing `/admin/*`
proxy auth.

### UI-level model (no DB model)
`src/lib/cms/design-units.ts`:
- `DesignUnitListItem` = `{ id, kind: "page" | "component", title, subtitle?,
  status?, href, settingsHref?, createdAt?, updatedAt? }`.
- `getDesignUnitsForSite(siteSlug)` loads existing pages (`getAdminPagesForSite`)
  + components (`listReusableComponents`) and maps both into one list,
  newest-updated first. Pages → `href: /admin/pages/[id]/editor`, `settingsHref:
  /admin/pages/[id]`. Components → `href: /admin/components/[id]` (the unified
  editor in component context).

### Screen
- `src/app/admin/design-units/page.tsx` — header + helper text + create actions
  + library.
- `src/components/admin/design-units/DesignUnitCreateActions.tsx` — two
  quick-create tiles (page / component); one click creates with defaults and
  routes straight into the editor.
- `src/components/admin/design-units/DesignUnitsLibrary.tsx` — All / Pages /
  Components filter chips (with counts) over a responsive grid of cards. Each
  card: kind-colored band + glyph, type badge, title, subtitle (slug/category),
  status chip, updated date, primary "open editor" + secondary "settings"
  (pages). The band is an abstract visual, **not** a layout preview.

### Create behavior
- **Page:** reuses `POST /admin/pages/create` with default title
  (`he.admin.designUnits.defaultPageTitle`) and empty slug → existing auto
  `page-<N>` slug → redirect to `/admin/pages/[id]/editor`.
- **Component:** new `POST /admin/components/create` calls the existing
  `createReusableComponent` helper with `category: "general"` and a valid default
  layout `[createDefaultGridSection()]` (one empty section, complete
  desktop/tablet/mobile placements, no raw RGL, no componentInstance). Name
  defaults to `he.admin.designUnits.defaultComponentName` with a numbered
  fallback. Redirect to `/admin/components/[id]`. Writes only to
  `reusable_components`.

### Navigation
Added `יחידות עיצוב` to the admin sidebar nav (`src/app/admin/layout.tsx`),
between Dashboard and Pages. Existing Pages link kept.

### Hebrew
All strings under `he.admin.designUnits` + `he.admin.nav.designUnits`. No raw
Hebrew outside `he.ts`.

## 5. Product model surfaced (concise helper text)

The screen states the model in one line: pages are routable/publishable units;
components are reusable units embedded into pages as a sealed instance; both open
in the same editor. Filters reinforce that pages and components are one family.

## 6. QA

- **Browser QA: honestly blocked** — `/admin/design-units` returns HTTP 307 →
  `/admin/login`, so authenticated click-through could not be performed.
- **Programmatic:**
  - default component layout: 1 empty section, complete desktop/tablet/mobile, no
    raw RGL, no componentInstance.
  - component create round-trip (direct DB, mirrors the route): inserts only into
    `reusable_components` (draft, valid layout), leaves every `pages.layout` row
    byte-identical, then cleans up.
  - real pages intact: home-draft 5, about 6, projects 5, contact 4.
  - public previews `/preview/{home-draft,about,projects,contact,component-instance-scratch}`
    all HTTP 200.

## 7. Validation

`next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓ (new routes
`/admin/design-units` and `/admin/components/create` present) · all 29 assertion
suites pass · Hebrew/RGL-boundary/RGL-full/package/migration scans clean.

## 7b. X7A.1 polish (toward the handoff direction)

A focused UX pass that keeps the data model and editor untouched:

- **Stronger creation surface** — `DesignUnitCreateActions` is now a "מה תרצו
  ליצור?" section: two prominent **product cards** (page / component) with icon
  tile, title, description, and a `+ יצירה` affordance, plus a muted **"בקרוב"**
  row of non-interactive future tiles (כותרת/פוטר, טופס, תבנית, פרויקט/אתר). The
  future tiles are passive `<li>` elements (`aria-disabled`, no handlers) — they
  create nothing and have no routes. No new unit types were implemented.
- **Improved library area** — `DesignUnitsLibrary` gains a header row
  (`libraryTitle` + total count) above the filter chips; cards get a subtle hover
  lift, a solid primary "open editor" button, clearer page-vs-component band
  glyphs (layered document vs building blocks), and a tidier status/date row. No
  numeric per-item counters (no "0 widgets" style metadata).
- **Passive future-vision hint** — one muted, non-clickable line under the
  creation surface: "כרגע עובדים באתר המקומי · פרויקטים וספרייה משותפת — בקרוב".
  Not a feature, not interactive.
- **Dashboard discoverability** — `/admin` now shows a **יחידות עיצוב** card
  first (links to `/admin/design-units`), alongside the existing sidebar link.
- All new strings under `he.admin.designUnits` / `he.admin.dashboard.cards.designUnits`.

Still deliberately not done: real thumbnails/screenshots, projects/sites,
sharing, new unit types, DB consolidation.

## 8. Next recommended step

Owner manual QA of `/admin/design-units` (confirm pages + components appear,
badges/filters clear, create flows land in the editor). Then X7B (per-unit-type
settings) or growing this surface toward the handoff (projects/sites grouping,
real card previews) — each still without DB consolidation until explicitly
planned.

---

## 9. Phase U1 — unified service facade + single project source of truth

**Phase:** U1 · **Date:** 2026-06-12 · **Status:** Complete.

First phase of the Master Implementation Plan (`docs/MASTER_IMPLEMENTATION_PLAN.md`).
Turns the X7A surface into a real **service layer** and removes the scattered
single-site literal, with **no DB consolidation, no migration, no package**.

### What changed
- **`src/lib/cms/active-project.ts`** (new, `server-only`) — `getActiveProjectSlug()`
  + `DEFAULT_PROJECT_SLUG`. The single source of truth for the active project
  slug. The ONLY executable `"local-site"` literal now lives here. Synchronous
  and constant today; Track S makes it request-scoped without touching callers.
- **`src/lib/cms/design-unit-mappers.ts`** (new, pure) — the unified list model
  (`DesignUnitListItem` with new `source` and `insertionMode` fields) and pure
  mappers `mapPageToDesignUnit` / `mapComponentToDesignUnit` /
  `mapPatternToDesignUnit` + `sortDesignUnitsByUpdatedDesc`. Pure → unit-testable
  without a DB. `insertionMode`: pages `none`, components `link`, patterns `copy`.
- **`src/lib/cms/design-units.ts`** (rewritten, `server-only`) — now a thin
  **facade**: `listDesignUnits({ projectSlug?, includePatterns? })` fetches pages
  + reusable components (+ optionally section patterns) and delegates all mapping
  to the pure module. It never forks the underlying CRUD. Section patterns join
  the same listing as copy-on-insert units when `includePatterns` is set
  (default off, so the current library view is unchanged).
- **`design-unit-profiles.ts`** — added `listCreatableDesignUnitKinds()` (active
  profiles whose create preset is active = the 7 creatable kinds). The single
  query for "what can I create, and how" (`profile.create.createUrl`).
- **`"local-site"` sweep** — 56 server entry-point files (route handlers, server
  pages, server-only CMS helpers) now resolve the project through
  `getActiveProjectSlug()` instead of the literal.

### Deliberate exceptions (not "literals outside the helper")
- **i18n data** — `he.ts` still contains a display string mentioning the slug.
- **Pure fallback defaults** — `header-assignment-rules.ts` /
  `footer-assignment-rules.ts` keep `siteSlug = "local-site"` *default
  parameters*. These files are pure and **client-reachable** (imported by a
  client component), so they must NOT import the `server-only` helper. Every real
  caller passes the resolved slug; the default is only a defensive fallback.
- **Doc comments** describing the "fixed server-side, never from request"
  security property are unchanged — the property still holds (helper returns a
  constant server-side).

### Deliberately deferred (documented, not built)
- New creatable kinds `section` / `gallery` / `content-block` (each needs a
  canvas profile + default-section factory + create-route branch + i18n +
  assertions, like hero/cta/card each got their own phase). The existing 7 kinds
  already prove the model.
- Write facade (`saveDesignUnit` / `publishDesignUnit`) — added when a caller
  exists (Track E editor work), to avoid speculative unused code.
- Making `DesignUnitCreateActions` / `DesignUnitsLibrary` data-driven from
  `listCreatableDesignUnitKinds()` — they are throwaway scaffolding slated for
  replacement by the real Creation Home (Plan phase E1); per `AGENT_RULES` §11
  we do not over-invest in them.

### Validation
`npx next typegen` ✓, `npx tsc --noEmit` ✓, `npm run build` ✓, all 63
`*.assertions.ts` suites ✓ (new `design-unit-mappers.assertions.ts`; three
source-text design-unit assertions migrated to behavior checks against the pure
mapper), Hebrew scan clean (none outside `he.ts`), RGL boundary clean (only
`GridVisualSectionEditor.tsx`), package diff empty, no migrations.

### Next recommended step
Plan phase **E1** (Creation Home) or **U2** (storage-consolidation decision gate).
