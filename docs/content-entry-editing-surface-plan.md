# Content Entry Editing Surface — Planning Document

**Phase:** 6G (planning only — no code changes)
**Date:** 2026-05-27
**Status:** Draft for owner review

---

## 1. Purpose

Phase 6F proved that runtime binding resolution works end-to-end: a published page
can render a `hero.heading` value pulled from a `content_entries` + `content_field_values`
row instead of the literal text stored in the layout. The binding infrastructure
(DB schema, server-only CRUD helpers, resolver, preview route integration) is complete.

The missing piece is an **authoring surface**. Phase 6F QA required inserting test
data directly via raw SQL because no UI or protected JSON routes exist for managing
content entries and their field values. Authors cannot use the binding feature in
practice until they can create entries, choose which entry is "active" for a preview,
and edit field values through the admin interface.

This document maps the problem space, compares candidate UX models, recommends an
approach, and defines the minimum implementation target for the next phase (Phase 6H).

---

## 2. Current Working Loop

What exists today after Phase 6F:

| Capability | Status |
|---|---|
| Define content types (key, label) | ✅ DB + helpers + `GET/POST /admin/content-engine/types` |
| Define fields on a type (key, label, fieldType) | ✅ DB + helpers + `GET/POST /admin/content-engine/types/[key]/fields` |
| Bind a page widget prop to a content field | ✅ Inspector `HeadingBindingPanel` + `GET/POST/DELETE /admin/pages/[pageId]/bindings` |
| Create a content entry (title, slug, status) | ✅ Server helper `createContentEntry()` — no route/UI |
| Edit field values for an entry | ✅ Server helper `upsertContentFieldValue()` — no route/UI |
| Resolve bindings at preview time | ✅ `resolvePageBindingsForEntry()` + `/preview/[slug]?entry=…` |
| Choose active entry for a preview | ⚠️ Manual: add `?contentType=…&entry=…` or `?entryId=…` to URL by hand |

Authors can view the bound heading change by hand-crafting a preview URL.
They cannot create, list, or edit entries through any admin screen.
Field values must be inserted via SQL.

---

## 3. Product Problem

The `content_template_bindings` table connects a widget prop to a content field.
But a binding is only useful when a real content entry carries the field value that
fills that prop at render time.

Without an entry editing surface:

- Authors cannot create entries for a bound type.
- Authors cannot set or update field values (e.g. change the heading for each project).
- The preview URL query params (`?entry=slug`) have no discoverable way to populate.
- The entire binding feature is invisible to non-technical users.

**The binding infrastructure is wired but the authoring half is absent.**
Until entries and values are editable through the admin, the Content Engine runtime
resolver is unreachable in normal usage.

---

## 4. Candidate UX Models

Three distinct approaches to surfacing entry creation and editing:

---

### Model A — Inspector-Inline

Entry field values are edited directly inside the visual editor's inspector panel,
contextually adjacent to the binding control.

**How it works:**
When a widget prop has an active binding, the `HeadingBindingPanel` (or a sibling
section) exposes a small inline form to set the field value for the currently active
entry. An entry selector (dropdown or text input) lets the editor choose which entry
to edit. Entry creation happens via a "New entry" button inside the panel.

**Pros:**
- Zero navigation: binding + editing are co-located.
- Immediately obvious to users who are already in the inspector.
- No new page/route required.

**Cons:**
- Inspector panel is already crowded. Each additional binding prop will need its
  own inline editing section — this scales poorly.
- The "active entry" concept is unclear: which entry are we editing? The one previewed?
  The one selected from a dropdown? State leaks between inspector and canvas.
- Editing multiple field values for one entry (title, subheading, image, etc.) requires
  switching widget/prop repeatedly — no single-entry view.
- Template-level thinking (one entry = multiple props across multiple widgets) is hidden.
- Inline creation of entries without a proper list view creates orphan management risk.

---

### Model B — Separate Admin Screen

A dedicated `/admin/content/[type]` list view and `/admin/content/[type]/[entryId]`
edit screen, modeled after traditional CMS admin interfaces.

**How it works:**
A new top-level "Content" nav item in the admin sidebar leads to a content type
selector. Each type has a list page showing all entries. Each entry has a full editing
screen with one form field per content field defined for the type. The editor opens
a preview by clicking a button that appends `?entry=slug` to the preview URL.

**Pros:**
- Clean separation of concerns: content editing is decoupled from layout editing.
- Scales naturally to many fields, many entries, any content type.
- Traditional mental model that non-technical authors recognize.
- Entry list gives full visibility: draft / published / archived status management.

**Cons:**
- Risk of sliding toward a "schema-first CPT admin" flow — the opposite of the
  editor-first philosophy established in the content engine plan.
- Authors must context-switch between the visual editor (binding) and the content
  screen (editing). The connection between "bound prop" and "field value" is not
  visible without navigating back and forth.
- Requires more routes and UI components before the loop is usable.
- Implies a full content management UI investment that may be premature.

---

### Model C — Hybrid (Recommended)

The inspector handles **binding** (which field drives this prop) and shows the
**current resolved value** for the active entry. A separate, focused entry editor
screen handles **value authoring** for a single entry at a time. The inspector
provides a direct link to that screen, closing the context gap.

**How it works:**

1. `HeadingBindingPanel` in the inspector is extended to:
   - Show the currently resolved value (e.g. "Runtime Bound Heading QA") if an
     active entry is known.
   - Show an "Edit entry" link → `/admin/content-engine/entries/[entryId]`.
   - Show a "Choose entry" affordance (query-param update) or entry selector.

2. A focused entry edit screen at `/admin/content-engine/entries/[entryId]` renders:
   - Entry title/slug/status (editable).
   - One input per field defined for the content type.
   - Save button that calls `POST /admin/content-engine/entries/[entryId]/values`.
   - A "Preview with this entry" link → `/preview/[slug]?entryId=[entryId]`.

3. An entry list screen at `/admin/content-engine/types/[key]/entries` renders:
   - Table of entries for a content type.
   - Status badge, slug, title, created/updated dates.
   - "New entry" button that calls `POST` and redirects to the edit screen.

**Pros:**
- Inspector stays lean: binding is managed there, value display is contextual.
- Entry editing is in a dedicated screen that scales to many fields without crowding.
- The "Edit entry" link closes the context gap — no need to navigate blindly.
- The entry list covers discovery and management without building a full CPT admin.
- Entry editing is isolated from layout editing — binding does not mark layout dirty.
- Preview link from the entry screen closes the author's loop without manual URL crafting.

**Cons:**
- Requires two new screens (list + edit) — more implementation work than Model A.
- "Active entry" for inspector resolved-value display requires passing context from
  the preview URL or storing editor state — needs a clear decision (§6 below).
- Inspector → entry screen navigation breaks the visual editing flow momentarily.

---

## 5. Recommended First Model

**Model C — Hybrid.**

The editor-first philosophy means binding lives naturally in the inspector.
But entry editing does not fit the inspector model — it is content data management,
not widget configuration. The hybrid model preserves the correct conceptual
separation while keeping binding and editing close enough to be usable.

The key insight: the inspector's job is to wire the connection (binding) and show
its current effect (resolved value display). The entry editor's job is to manage
the data that fills that connection. A direct link between the two closes the
workflow without merging them.

This model also sets up the right architecture for future expansion:
- Multiple fields per entry (beyond `heading`) will all appear on the entry edit screen.
- Multiple entries for a type (e.g. one entry per school project) will appear on the
  list screen.
- Template-level bindings (one entry drives multiple pages) can follow the same pattern.

---

## 6. Entry Context Model

**The question:** How does the inspector know which entry to show the resolved value
for? How does the visual editor communicate "active entry" to the preview?

### Current state (Phase 6F)

The preview URL carries the active entry via query params:
- `?contentType=project&entry=demo-project` — by slug
- `?entryId=afabdb72-...` — by UUID

The visual editor has no concept of an active entry. The inspector does not show
resolved values. There is no editor-side entry selector.

### Recommended approach for Phase 6H

**Keep query params as the source of truth for preview.**
Do not add editor-side entry state to the visual editor yet.

The entry edit screen provides a "Preview with this entry" link that opens the preview
URL with `?entryId=[entryId]` appended. Authors open the preview in a new tab.
The inspector does not need to show a resolved value in Phase 6H — that is a Phase 6I
concern.

**Why not store active entry in editor state?**
- The visual editor state (`usePageEditorState`) owns layout mutations. Adding entry
  selection would mix content selection with layout editing — conceptually different
  concerns.
- The preview URL approach is stateless and shareable — a link with `?entryId=…` is
  a valid preview URL for any viewer.
- Entry state in the inspector would require the inspector to call a resolver on the
  client — pulling server-only logic into client code or requiring an API round-trip.

**Future (Phase 6I+):** An entry selector in the inspector panel can update the
current preview URL (via a popout or sidebar) without touching editor state.
The resolved value preview in the inspector can be added once the entry context
is stable.

---

## 7. Minimal First Implementation Target (Phase 6H)

Phase 6H delivers the minimum set of protected JSON routes and admin screens
that make entry creation and value editing possible without a SQL console.

### 7.1 Protected JSON Routes (using existing `content-entries.ts` helpers)

| Route | Method | Handler |
|---|---|---|
| `/admin/content-engine/types/[key]/entries` | GET | List entries for a content type |
| `/admin/content-engine/types/[key]/entries` | POST | Create a new entry |
| `/admin/content-engine/entries/[entryId]` | GET | Get a single entry with its field values |
| `/admin/content-engine/entries/[entryId]/values` | POST | Upsert one or more field values |

All routes:
- Are protected by the existing auth proxy (`/admin/:path*` matcher).
- Hardcode `siteSlug = "local-site"`.
- Never accept `siteSlug` from request body or query params.
- Delegate entirely to existing server-only helpers in `src/lib/cms/content-entries.ts`.
- Return JSON; no UI rendering.

### 7.2 Admin Screens

**Entry list:** `/admin/content-engine/types/[key]/entries`
- Server Component (protected by auth proxy).
- Fetches entries via `GET` route above.
- Table: title, slug, status badge, created/updated date.
- "New entry" button → form that POSTs and redirects to edit screen.
- Functional scaffolding only — temporary UI, not final design.

**Entry edit:** `/admin/content-engine/entries/[entryId]`
- Server Component (protected by auth proxy).
- Fetches entry + field values via `GET` route above.
- Form: title (text), slug (text), one text input per field defined for the type.
- Save button → `POST /admin/content-engine/entries/[entryId]/values`.
- "Preview with this entry" link → `/preview/[slug]?entryId=[entryId]` (requires knowing page slug — can be a manual param for Phase 6H or a fixed page link if a single preview page exists).
- Functional scaffolding only.

### 7.3 What Phase 6H Does NOT Include

- No entry status management UI (draft/published/archived toggle) — data model supports it, UI is deferred.
- No rich text or structured field type editors — only `text` fields in Phase 6H.
- No inspector resolved-value preview — Phase 6I concern.
- No entry selector in inspector — Phase 6I concern.
- No multi-entry preview switcher on the preview page — Phase 6I concern.
- No delete entry route — Phase 6H is create + edit only.
- No migration changes — all DB schema is already in place from Phase 6F.

---

## 8. Entry Editing UI — Later Phases

After Phase 6H validates the routes and basic screens, subsequent phases can add:

**Entry list enhancements:**
- Status filter (draft / published / archived).
- Sort by updated_at descending.
- Per-row edit / preview links.
- Pagination (when entry counts grow).
- Entry delete (metadata-only; no cascading content purge).

**Entry edit form enhancements:**
- Field type-aware editors: textarea for long text, number input for numeric fields,
  date picker for date fields, media asset picker for image fields.
- Per-field validation (required, max length, format).
- Inline save confirmation / toast.
- Unsaved-changes guard (warn before navigation, similar to visual editor dirty state).

**Entry status management:**
- Publish / archive / revert-to-draft buttons.
- Published entries shown in a different badge color.
- Filter by status on list.

**Relations and lookup fields:** deferred — not in scope until content engine schema
reaches Phase 4B+ of `content-engine-plan.md`.

---

## 9. Inspector Integration — Later Phases

After Phase 6H proves the entry routes, the inspector can be enhanced:

**Phase 6I — Resolved value preview in inspector:**
- `HeadingBindingPanel` reads `?entryId` or `?entry` from the current URL (or
  a stored editor context) and fetches the resolved value from a new
  `GET /admin/pages/[pageId]/bindings/preview?entryId=…` route.
- Displays the resolved value below the literal heading input as a read-only hint.

**Phase 6I — Entry selector in inspector:**
- A dropdown or search-ahead in `HeadingBindingPanel` lists entries for the bound
  content type.
- Selecting an entry updates the preview URL query param (`?entryId=…`) via
  `router.push` or `window.history.replaceState`.
- The canvas preview refreshes with the selected entry's values.

**Phase 6J — Inspector "Edit entry" link:**
- When an entry is active (selected or from URL), the panel shows an
  "Edit entry" link → `/admin/content-engine/entries/[entryId]`.
- Opens in a new tab to avoid losing editor state.

These enhancements close the full authoring loop:
bind a prop (inspector) → pick an entry (inspector) → see resolved value (inspector)
→ edit values (entry screen) → preview (new tab).

---

## 10. Runtime Preview Implications

### Current (Phase 6F)

- `/preview/[slug]` accepts `?contentType=<key>&entry=<slug>` or `?entryId=<uuid>`.
- The resolver is called only when at least one of these params is present.
- Without params, the layout renders with literal prop values (unchanged behaviour).
- The preview URL is the only mechanism for specifying an active entry.

### Future considerations

**Named entry as page param (Phase 6I+):**
For content type templates (one page per entry — e.g. `/projects/solar-lab-2026`),
the entry will be identified by the page slug or a URL segment, not by query param.
This is a future template routing concern — not in scope until template rendering
is added to the roadmap.

**Entry selector on preview page (Phase 6I+):**
A floating "Previewing as: [entry name]" bar on the preview page (visible only to
authenticated admins) could let authors switch entries without editing the URL.
This requires a client-side entry picker component on the preview page — a non-trivial
addition deferred to Phase 6I.

**No changes to the resolver contract in Phase 6H:**
The `resolvePageBindingsForEntry` function and its inputs/outputs are stable.
Phase 6H adds no new resolver behaviour — only the routes and screens that make
existing resolver inputs (entryId/slug) easier to discover and populate.

---

## 11. Non-Goals

The following are explicitly **out of scope** for Phases 6H and 6I:

- **CPT builder / content type UI** — types and fields are created via protected routes
  (already done). No visual "add field" UI, no drag-to-reorder fields.
- **Template rendering** — no route for `/projects/[slug]` or equivalent dynamic templates.
  Entry selection remains a manual query param until template routing is designed.
- **Archive / trash** — no archived entry management UI.
- **Relations / lookups** — no entry-to-entry linking or reference fields.
- **Rich text entry UI** — no block editor, no markdown editor, no WYSIWYG for entry fields.
  Field type `text` only.
- **Multi-site entries** — `siteSlug` remains hardcoded to `"local-site"`.
- **Entry history / versioning** — no revision tracking.
- **Bulk edit / import** — no CSV import or multi-entry edit.
- **Public entry listing / API** — no public-facing endpoint for content entries.
  The public renderer only uses entries during binding resolution at page render time.
- **Widget schema changes** — no new widget props, no new binding targets.
- **Media bindings** — no `hero.backgroundMediaAssetId → image_field` binding.
  Phase 6H is text-only.
- **Package additions** — no new npm packages for Phase 6H or 6I.

---

## 12. Open Questions for Owner

The following decisions affect Phase 6H scope and are best made before implementation:

**Q1 — Entry list navigation:**
Where should the entry list be reachable from in the admin sidebar?
Options: (a) "Content" nav item (new sidebar link); (b) from the page settings screen
for pages that have bindings; (c) not in the sidebar — only reachable via the
inspector "Edit entry" link (Phase 6I). Recommendation: (a), since it keeps content
management visible and independent of page context.

**Q2 — Slug handling:**
Phase 6F schema defines `slug` as nullable on `content_entries`. Should Phase 6H
require a slug on creation (to enable `?entry=slug` preview URLs), or is UUID-based
lookup (`?entryId=…`) sufficient for the first phase? Recommendation: require slug
on creation in Phase 6H for discoverability.

**Q3 — Status workflow:**
Should Phase 6H create entries in `draft` status only, or should the creation form
let authors set `draft | published | archived`? Recommendation: create as `draft`
always in Phase 6H; status management UI is deferred.

**Q4 — "Preview with this entry" link destination:**
The entry edit screen should link to a preview URL. But which page? Options:
(a) Ask the author to copy-paste a page slug manually; (b) Show a list of pages
that have at least one binding for this content type; (c) Always link to a known
fixed preview page slug. Recommendation: (b) — fetching bound pages from
`content_template_bindings` is straightforward with existing helpers.

**Q5 — Inspector entry selector in Phase 6H or Phase 6I:**
Should Phase 6H include an entry selector in the inspector (allowing the editor to
change `?entryId` in the preview URL from within the inspector), or is that strictly
Phase 6I? Recommendation: Phase 6I — Phase 6H delivers routes and screens only.

**Q6 — Entry delete:**
Should Phase 6H include `DELETE /admin/content-engine/entries/[entryId]`? Deleting
an entry orphans its field values (cascade is handled by FK) but leaves bindings
intact (binding points to a field, not an entry). Recommendation: include the route
in Phase 6H for completeness, but no UI confirmation dialog yet.

---

## 13. Recommended Next Implementation Phase

### Phase 6H — Entry CRUD Routes + Basic Editing Screens

**Deliverables:**

1. `GET /admin/content-engine/types/[key]/entries` — list entries for type.
2. `POST /admin/content-engine/types/[key]/entries` — create entry (title, slug required).
3. `GET /admin/content-engine/entries/[entryId]` — single entry + field values.
4. `POST /admin/content-engine/entries/[entryId]/values` — upsert field values.
5. `DELETE /admin/content-engine/entries/[entryId]` — delete entry (optional, see Q6).
6. `/admin/content-engine/types/[key]/entries` — Server Component list screen.
7. `/admin/content-engine/entries/[entryId]` — Server Component edit screen.
8. Add "Content" link to admin sidebar (nav item → types list or a landing screen).

**No new DB migrations.** All schema is in place from Phase 6F.

**No new packages.**

**No changes to:** widget schema, layout schema, public renderer, preview resolver,
theme system, media system, or existing binding infrastructure.

**Boundary invariants unchanged:**
- `siteSlug` hardcoded to `"local-site"` in all routes.
- `server-only` on all server helpers.
- Service-role key never in client code.
- No Hebrew outside `he.ts`.
- No raw RGL persistence.
- No remote Supabase changes.

### Phase 6I — Inspector Entry Selector + Resolved Value Preview

After Phase 6H is QA'd:

1. Add entry selector (dropdown) to `HeadingBindingPanel` — lists entries for the
   bound content type, updating `?entryId` in the preview URL on selection.
2. Add resolved value hint below the literal heading input when an entry is active.
3. Add "Edit entry" link in the inspector when an entry is selected.
4. Add "Previewing as: [entry name]" bar to `/preview/[slug]` for authenticated admins.

### Phase 6J — Additional Bound Props

After Phase 6I proves the inspector entry selector pattern:

1. Expand binding to `hero.subheading` (second text prop).
2. Add field type `textarea` support (multi-line input in entry editor).
3. Add resolved value preview for subheading in inspector.
