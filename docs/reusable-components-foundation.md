# Reusable Component Model — DB Foundation

**Phase:** X2
**Date:** 2026-05-31
**Status:** Foundation complete. Migration applied to local DB. Types, pure helpers, assertions, and server-only helpers added. No UI, no routes, no renderer integration, no `componentInstance` widget.

---

## 1. Purpose

Phase X2 lays the database and type foundation for the **reusable component / global slot** architecture described in Phase 6AQ (`docs/reusable-components-and-global-slots-plan.md`). It creates the storage for:

1. **Reusable component sources** — editable master compositions (a CTA block, a Hero block, a header, a footer) authored once and intended to be referenced as linked instances in future phases.
2. **Site layout slot assignments** — rules that assign a reusable component to a global `header` or `footer` slot, scoped to all pages / a single page / a route group / a content type.

This phase creates **only** the DB tables, pure TypeScript types/helpers, assertion tests, and server-only CRUD helpers. Nothing in this phase is wired to the editor, the public renderer, or any page. Creating a component or an assignment has **no effect on rendered output yet**.

---

## 2. Relationship to Phase 6AQ

Phase 6AQ (docs-only) defined three distinct concepts and recommended a phased path X1–X6:

| Phase | Name | Status |
|-------|------|--------|
| X1 | Docs & terminology | ✅ complete (`reusable-components-and-global-slots-plan.md`) |
| **X2** | **Component source model foundation** | ✅ **this phase** |
| X3 | `componentInstance` widget | not started |
| X4 | Component editor route | not started |
| X5 | Header/footer assignment resolver | not started |
| X6 | Optional overrides / versioning | not started |

X2 implements the data model proposed in Phase 6AQ §7 (`reusable_components` + `site_layout_assignments`), with the deliberate naming and shape decisions recorded there. It does **not** implement the `componentInstance` widget (X3), the component editor (X4), or the renderer-side slot resolver (X5).

---

## 3. Tables Created

Migration: `supabase/migrations/20260531120000_reusable_components_and_slots.sql` (applied to local DB).

### `public.reusable_components` — the component source

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | `gen_random_uuid()` |
| `site_id` | uuid NOT NULL | → `sites(id)` on delete cascade |
| `name` | text NOT NULL | non-empty (trimmed) |
| `description` | text NULL | optional |
| `category` | text NOT NULL default `'general'` | non-empty (trimmed) |
| `layout_json` | jsonb NOT NULL | **array** of `GridSection` objects (jsonb_typeof = 'array') |
| `status` | text NOT NULL default `'draft'` | `draft` \| `published` \| `archived` |
| `version` | integer NOT NULL default `1` | `>= 1` |
| `is_archived` | boolean NOT NULL default `false` | soft-delete |
| `created_at` / `updated_at` | timestamptz | `set_updated_at` trigger |

**Constraints:** name non-empty, category non-empty, status valid, version ≥ 1, `layout_json` must be a JSON array.
**Indexes:** `(site_id, category)`, `(site_id, status)`, `(site_id, is_archived)`, `(site_id, created_at desc)`.
**RLS:** enabled, no public policies (admin/service-role only).

### `public.site_layout_assignments` — header/footer slot rules

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | `gen_random_uuid()` |
| `site_id` | uuid NOT NULL | → `sites(id)` on delete cascade |
| `slot` | text NOT NULL | `header` \| `footer` |
| `component_id` | uuid NOT NULL | → `reusable_components(id)` **on delete restrict** |
| `scope` | text NOT NULL default `'all'` | `all` \| `page` \| `route_base` \| `content_type` |
| `page_id` | uuid NULL | → `pages(id)` on delete cascade (scope=page) |
| `route_base` | text NULL | route-base format (scope=route_base) |
| `content_type_id` | uuid NULL | → `content_types(id)` on delete cascade (scope=content_type) |
| `priority` | integer NOT NULL default `100` | `>= 0`; higher wins |
| `is_active` | boolean NOT NULL default `true` | |
| `created_at` / `updated_at` | timestamptz | `set_updated_at` trigger |

**Constraints:** slot valid, scope valid, priority ≥ 0, route_base format (`^[a-z][a-z0-9-]*$` or null), and a **scope-targets** CHECK enforcing:
- `all` → `page_id`, `route_base`, `content_type_id` all null
- `page` → `page_id` not null
- `route_base` → `route_base` not null
- `content_type` → `content_type_id` not null

**Indexes:** `(site_id, slot, is_active, priority desc)`, `(site_id, scope)`, sparse `(site_id, page_id)`, sparse `(site_id, route_base)`, sparse `(site_id, content_type_id)`, `(component_id)`.
**Uniqueness:** intentionally **not** added in this phase — multiple active assignments may match; the future resolver (X5) picks the highest-priority match and falls back to `scope='all'`.
**RLS:** enabled, no public policies.

---

## 4. Type / Helper Files

| File | Purpose |
|------|---------|
| `src/lib/content-engine/reusable-component-db-types.ts` | `ReusableComponentRow`, `ReusableComponent`, `ReusableComponentStatus`, `mapReusableComponentRow` |
| `src/lib/content-engine/site-layout-assignment-db-types.ts` | `SiteLayoutAssignmentRow`, `SiteLayoutAssignment`, `SiteLayoutSlot`, `SiteLayoutAssignmentScope`, `mapSiteLayoutAssignmentRow` |
| `src/lib/content-engine/reusable-component-helpers.ts` | name/category normalizers + validators, status/slot/scope validators, route-base + priority helpers, `validateReusableComponentLayoutJson` |
| `src/lib/content-engine/reusable-component-db-types.assertions.ts` | 19 assertions |
| `src/lib/content-engine/site-layout-assignment-db-types.assertions.ts` | 26 assertions |
| `src/lib/content-engine/reusable-component-helpers.assertions.ts` | 66 assertions |
| `src/lib/cms/reusable-components.ts` | server-only CRUD helpers |
| `src/lib/cms/site-layout-assignments.ts` | server-only CRUD helpers |

All pure files follow the project convention: no Supabase / React / server-only imports, no Hebrew strings, no side effects. snake_case rows → camelCase app types; nullable DB fields → optional (absent) properties; unknown union values → defensive fallback in the mapper.

All new pure types and helpers are re-exported from `src/lib/content-engine/index.ts`. Server-only helpers are **not** exported from the pure index.

---

## 5. Validation Rules

### Name / category
- `name`: non-empty after trim, ≤ 200 chars.
- `category`: non-empty after trim (lowercased), ≤ 80 chars.

### Status / slot / scope
- `status` ∈ `{draft, published, archived}`.
- `slot` ∈ `{header, footer}`.
- `scope` ∈ `{all, page, route_base, content_type}`.

### Assignment route-base / priority
- `route_base`: `^[a-z][a-z0-9-]*$` after normalize (trim + lowercase).
- `priority`: non-negative integer.

### `validateReusableComponentLayoutJson(value)`

Conservative-but-strict validator mirroring the Phase 6AN recovery invariants. Returns `{ ok: true }` or `{ ok: false, errors: string[] }`. Fails when:

- value is not an array, or is an empty array.
- a section is missing a non-empty string `id`, or has a duplicate section id.
- a section is missing its `widgets` array.
- a widget is missing a non-empty string `id`, or has a duplicate widget id (across all sections).
- a section is missing `layouts`, or any of `layouts.desktop` / `layouts.tablet` / `layouts.mobile` is not an array (**this is the exact invariant whose absence crashed the editor in Phase 6AN**).
- a placement contains raw RGL coordinates `x` / `y` / `w` / `h`.
- a placement is missing a non-empty `widgetId`.
- a placement's `widgetId` references a widget not present in the same section.

It does **not** deeply validate widget props or numeric placement ranges — those remain the renderer/editor's concern.

---

## 6. Server Helper Functions

All server-only (`import "server-only"`), service-role Supabase client, hardcoded `local-site` consistent with existing helpers (`siteSlug` input). All return discriminated `{ ok: true, ... } | { ok: false, error }` results.

### `src/lib/cms/reusable-components.ts`
- `createReusableComponent` — validates name/category/status + `validateReusableComponentLayoutJson` before insert; returns `invalid_layout` with `details: string[]` on layout failure.
- `listReusableComponents` — filters by category/status/includeArchived; orders by `created_at desc`.
- `getReusableComponentById`
- `archiveReusableComponent` — sets `is_archived = true`, `status = 'archived'`.
- `publishReusableComponent` — sets `status = 'published'`, `is_archived = false`.

### `src/lib/cms/site-layout-assignments.ts`
- `createSiteLayoutAssignment` — validates slot/scope/priority, resolves scope-specific target fields (forces non-required targets null to match the DB CHECK), normalizes route_base.
- `listSiteLayoutAssignments` — filters by slot/includeInactive; orders by slot then `priority desc`.
- `deactivateSiteLayoutAssignment` — sets `is_active = false`.
- `getActiveSiteLayoutAssignmentsForSlot` — returns active candidates for a slot ordered by priority (the read primitive a future X5 resolver will use). Performs **no** page/route matching and **no** rendering.

---

## 7. What Is Intentionally Not Implemented

Per the Phase X2 brief and Phase 6AQ §9 guardrails:

- ❌ No UI (no component library panel, no component editor, no assignment screen).
- ❌ No `componentInstance` widget (that is X3).
- ❌ No editor integration.
- ❌ No public routes (none were required by the tests).
- ❌ No public renderer change — pages still render exactly as before; slots are not composed.
- ❌ No page composition (assigned-header + page + assigned-footer) — that is X5.
- ❌ No RGL behavior change; no nested active RGL.
- ❌ No page layout schema change.
- ❌ No packages added.
- ❌ No connection to existing pages; no migration/conversion of existing section patterns, nav, footer, or CTA sections.
- ❌ No versioning/override mechanics beyond a `version` counter column (no version table, no upgrade flow).

---

## 8. How This Differs From Section Patterns

| Aspect | Section pattern (`section_patterns`) | Reusable component (`reusable_components`) |
|--------|--------------------------------------|--------------------------------------------|
| Column | `section_json` | `layout_json` (named differently on purpose) |
| Insert model | **Copy-on-insert** — cloned with fresh IDs and dissolved into ordinary editable page widgets | **Source of linked instances** — a page will hold only a reference (`componentId`) in a future phase |
| Link to source | None (independent copy) | Instance references the source |
| Internal widgets editable in page | Yes | No (sealed; edited at source) |
| Central update | No (per-page edits) | Intended (linked-live, future phase) |
| Status lifecycle | `is_archived` only | `draft` / `published` / `archived` + `version` |
| Global slot assignment | N/A | `site_layout_assignments` (header/footer) |

The two models have deliberately **opposite** trade-offs (unlinked+editable vs linked+sealed), which is why they are separate tables and separate features — not one stretched to do both (Phase 6AQ §5, §14).

---

## 9. Future Phases

- **X3 — `componentInstance` widget:** a thin atomic widget storing `componentId` (+ optional `versionId`/`overrides`), rendered **read-only** as nested CSS Grid inside its outer page placement. No inner editing from the host page. Public renderer stays RGL-free.
- **X4 — Component editor route:** a dedicated editor for a component *source* with its own single active RGL context; an "edit component" action on an instance opens it.
- **X5 — Header/footer assignment resolver:** a server-side resolver that, for a given page/route, selects the highest-priority matching assignment per slot (falling back to `scope='all'`) and composes assigned-header + page + assigned-footer at render time. Uses `getActiveSiteLayoutAssignmentsForSlot` as its read primitive.
- **X6 — Overrides / versioning:** an explicit, small override surface and/or frozen versions, per the Phase 6AQ §7 decision.

Owner decisions still open before X3+ (Phase 6AQ §13): propagation (linked-live vs frozen-version), overrides, resizing, responsiveness basis, editor surface, per-type slots, double-click behavior.

---

## 10. Validation Results

| Check | Result |
|-------|--------|
| `npx next typegen` | ✅ Types generated successfully |
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run build` | ✅ clean |
| New assertion suites | ✅ 19 + 26 + 66 = 111 assertions pass |
| DB constraint smoke test (local) | ✅ 13/13 checks pass (valid insert, status/version/array CHECKs, scope-targets CHECK, slot CHECK, on-delete-restrict) |
| Migration applied to local DB | ✅ `20260531120000_reusable_components_and_slots.sql` |
| Hebrew scan (outside `he.ts`) | ✅ no matches |
| RGL full presence scan | ✅ only `GridVisualSectionEditor.tsx` |
| RGL boundary scan (renderer/preview/schema) | ✅ no matches |
| Package diff | ✅ no changes |
| Routes added | ✅ none |
| Public renderer / RGL / schema behavior | ✅ unchanged |

**DB constraint smoke test note:** a temporary script (`tmp/verify-x2-tables.ts`, deleted after run) inserted a valid component and assignment, confirmed defaults (`version=1`, `is_archived=false`, `is_active=true`), and confirmed rejections for invalid status, non-array `layout_json`, `version < 1`, `scope='all'` with a target set, `scope='page'` without a `page_id`, invalid slot, and `on delete restrict` blocking deletion of an assigned component.
