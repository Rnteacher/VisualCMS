# Phase 6Z — Direction Decision

> **Phase**: 6Z (docs-only decision)
> **Date**: 2026-05-29
> **Session**: 143
> **Status**: Decision recorded — see Recommendation below
>
> This document compares three candidate next-step paths and records the chosen
> direction. No code, migrations, routes, or UI changes are made in this phase.

---

## Context

Phase 6Y-QA is complete. The `dynamicField` atomic widget is fully implemented,
browser-verified, and passing all automated checks. The public single route
(`/[routeBase]/[entrySlug]`) is implemented and working. All four atomic widget
primitives (`heading`, `text`, `button`, `dynamicField`) are in place.

Three meaningful paths are available as the next implementation step.

---

## The Three Candidate Paths

### Path 1 — Reusable Section Pattern Foundation

**What it is:**
A `section_patterns` DB table storing saved `GridSection[]` fragments. Admin
CRUD for patterns. "Save as pattern" action in the editor (exports selected
sections). "Insert pattern" panel in the editor (copies fragment into layout).
Copy-on-insert — no global linking in MVP. Defined in Phase 6V of the
`content-template-single-model-plan.md` architecture document.

**What it unlocks:**
- Authors can save and re-insert Hero/CTA compositions made from atomic widgets.
- The long-term migration path for retiring `hero` and `cta` compound widgets
  becomes practical: build Hero and CTA as section patterns composed from
  `heading`, `text`, `button`, and `image` atomic widgets; insert them by copy.
- Separates the widget palette (atomic primitives) from the pattern library
  (compositions), which is the intended final architecture.

**Dependencies:**
- Requires a new DB migration (`section_patterns` table).
- Requires new editor UI: save-as-pattern affordance, pattern library panel,
  drag-or-click-to-insert.
- Atomic widgets (`heading`, `text`, `button`, `dynamicField`) must exist to
  compose meaningful patterns. ✅ Done as of Phase 6X/6Y.

**What it does NOT fix:**
- Entries remain permanently in `draft` — published content is not achievable.
- The public single route continues to render draft entries (a temporary
  accommodation); published/draft semantics are not enforced.

**Scope:** Medium. One migration, two new editor panels, one new action.

---

### Path 2 — Entry Publish/Status Workflow

**What it is:**
Add `draft → published → archived` lifecycle management to content entries.
Concretely:

1. **Entry publish action** — a "Publish" button on the entry edit screen
   (`/admin/content-engine/entries/[entryId]`) that sets `status = 'published'`.
2. **Entry archive action** — an "Archive" button that soft-deletes the entry
   from public routes.
3. **Entry status badge** — visible status indicator on the entry list and edit
   screens.
4. **Public single route tightening** — update the route handler to only serve
   entries with `status = 'published'` (currently renders draft entries as a
   temporary accommodation).
5. **Admin preview** — the query-param preview path
   (`/preview/[slug]?entryId=<uuid>`) continues to work for draft entries as
   the admin QA tool.

**What it unlocks:**
- The public single route becomes genuinely functional end-to-end: authors
  publish an entry, it appears at its public URL; unpublish removes it.
- Content lifecycle semantics match what users expect from a CMS.
- Browser QA for the full content workflow becomes possible without workarounds.
- Sets the foundation for future features that depend on published-entry status:
  sitemaps, ISR cache invalidation, content calendars.

**Dependencies:**
- No new DB migration needed: `content_entries.status` column already exists
  with `draft/published/archived` values.
- Only requires a new POST route (`/admin/content-engine/entries/[entryId]/publish`
  and `/archive`), a client button, and a server helper update.
- The public single route handler already has the scaffolding to filter by
  status — the filter is currently relaxed to allow draft entries while publish
  UI was deferred.

**What it does NOT fix:**
- No section patterns (Hero/CTA retirement remains deferred).
- No migration tooling.

**Scope:** Small. Two new protected route handlers, two new button components,
one update to the public route status filter.

---

### Path 3 — Migration-Aware Temporary Site Workflow

**What it is:**
Development/deployment hygiene tooling for the local Supabase setup. Concretely:

1. **DB reset script** — a PowerShell or npm script that runs all migrations
   cleanly against a freshly started local Supabase instance (instead of relying
   on accumulated manual migration state).
2. **Seed script** — a minimal data seed that creates `local-site`, a sample
   content type (`project`), fields (`title`, `description`, `mainImage`),
   one published entry (`demo-project`), and a published template page with
   bindings — so after a reset, the entire feature set is immediately verifiable.
3. **Migration checklist** — documentation of the local Supabase instance
   startup sequence (start → reset → migrate → seed) for new agents or after
   system restarts.

**What it unlocks:**
- Any agent or collaborator can restore a known-good local state in one command.
- Prevents silent test failures caused by stale DB state (e.g. leftover bindings
  from earlier sessions pointing to deleted widgets).
- Simplifies the transition to a remote Supabase staging instance if/when that
  becomes needed.

**Dependencies:**
- No new application code.
- Requires reading the existing migration files and deriving a canonical startup
  sequence.
- Must NOT use `supabase db push` against remote. Local only.

**What it does NOT fix:**
- Does not add product features (entries remain draft, no patterns).
- Does not address the public route publish semantics gap.

**Scope:** Small. Tooling and documentation only.

---

## Comparison Matrix

| Criterion | Path 1: Patterns | Path 2: Entry Publish | Path 3: Migration Tooling |
|---|---|---|---|
| **Unblocks existing feature?** | No | **Yes** — public single route | No |
| **User-facing impact** | High (editor UX) | **High** (content lifecycle) | None |
| **DB migration needed?** | Yes | No | No |
| **New editor UI needed?** | Yes (2 panels) | No | No |
| **Scope** | Medium | **Small** | Small |
| **Atomic widget prerequisite?** | ✅ Met | N/A | N/A |
| **Enables Hero/CTA retirement?** | Partially | No | No |
| **Fixes existing architectural gap?** | No | **Yes** | No |
| **Time to verify in browser?** | Medium | Short | N/A |

---

## Recommendation

**Implement Path 2 (Entry Publish/Status Workflow) first.**

### Reasoning

The public single route at `/[routeBase]/[entrySlug]` is already built and
passing QA. However, no entry can currently be published — entries are always
created as `draft`, and the public route renders them only as a temporary
accommodation. This means the feature is effectively non-functional from an
author's perspective: a real visitor cannot reach content through a public URL
because there is no way to transition an entry to `published` state.

Path 2 is the smallest possible fix that makes the public single route genuinely
usable end-to-end. It requires no new DB migration, adds only two small route
handlers and two button components, and completes an already-invested feature
rather than starting a new one. After Path 2, an author can:

1. Create a content entry.
2. Publish it.
3. Share a real public URL (e.g. `/projects/demo-project`).
4. Unpublish or archive it to remove it from public view.

This is the foundational content lifecycle that all other content features
depend on.

### Sequencing

**After Path 2**, the recommended next step is:

- **Path 1 (Section Patterns)** — now that entries can be published and the
  content lifecycle is complete, the editor UX benefit of reusable section
  patterns becomes meaningful. Authors need patterns to efficiently build
  template layouts without repeating widget composition work. The atomic widget
  prerequisites are met. Path 1 also advances the Hero/CTA retirement roadmap.

- **Path 3 (Migration Tooling)** — can be done in parallel with or after any
  path. It is infrastructure maintenance rather than product development. Treat
  it as a periodic cleanup task rather than a gated phase.

### What Path 2 (Phase 6AA) implementation should include

Per the scope definition above:

1. `POST /admin/content-engine/entries/[entryId]/publish` — sets status to
   `published`. Requires existing `updateContentEntryStatus` helper (or a new
   one in `src/lib/cms/content-entries.ts`).
2. `POST /admin/content-engine/entries/[entryId]/archive` — sets status to
   `archived`. Draft and published entries can be archived. Archived entries
   cannot be returned to draft (or require explicit unarchive action — owner
   decision).
3. **Status badge** on `/admin/content-engine/entries/[entryId]` and the entry
   list screen — shows current status with a colored chip.
4. **Publish / Archive buttons** on the entry edit screen — client action
   buttons, each calling the appropriate POST route. Disable when already in
   target state.
5. **Public route status filter** — update `getContentEntryBySlugAndContentTypeId`
   in `src/lib/cms/content-entries.ts` to require `status = 'published'`. The
   current query probably has a comment noting this filter is relaxed; it should
   be enforced.
6. **Hebrew strings** in `src/lib/i18n/he.ts` — all new UI labels.
7. **Assertions** in `content-entries.ts` assertions file for the new helpers.

Nothing in this list requires a DB migration, a new package, or changes to
the public renderer, the layout schema, the binding resolver, or the editor
canvas.

### What Path 2 explicitly does NOT include

- Entry version history.
- Content scheduling (publish at a future date/time).
- Role-based publish permissions.
- Entry duplication.
- SEO fields per entry.
- ISR or cache invalidation on publish.
- Any change to the template assignment model.
- Any change to the widget registry, editor canvas, or public renderer.

---

## Decision Record

| Decision | Choice |
|---|---|
| **Next implementation phase** | Path 2 — Entry publish/status workflow |
| **Phase name** | Phase 6AA |
| **Scope** | Publish/archive routes + status UI + public route filter enforcement |
| **After Phase 6AA** | Path 1 — Reusable section pattern foundation (Phase 6AB) |
| **Path 3 timing** | Opportunistic — alongside any phase as a cleanup task |

---

*No application code was created or modified for this document.*

*References:*
- `docs/content-template-single-model-plan.md` — architecture plan (Phase 6P)
- `docs/state/PROJECT_STATE.md` — current project state
- `src/lib/cms/content-entries.ts` — entry CRUD helpers
- `src/app/[routeBase]/[entrySlug]/page.tsx` — public single route handler
- `src/app/admin/content-engine/entries/[entryId]/page.tsx` — entry edit screen
