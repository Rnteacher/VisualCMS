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
