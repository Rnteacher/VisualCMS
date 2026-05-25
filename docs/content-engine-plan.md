# Content Engine — Architecture Plan

> Planning document. **No implementation in this pass.** Do not add migrations,
> routes, UI, types, or DB tables based on this document alone. Do not change
> widget schema or DB schema. Future implementation phases will reference this
> plan when proposing actual code changes.
>
> This document supersedes `docs/ROADMAP.md` שלב 10 ("CPT בסיסי") and §4.5
> ("CPT — Custom Post Types") of `docs/SYSTEM_SPEC.md` in one key respect:
> **the entry point for content modeling is the visual editor, not a separate
> admin schema-builder screen.** The data model and feature set in those
> documents remain valid; only the UX flow shifts.

Updated: 2026-05-25
Author: Session 86 (Content Engine planning)

---

## 1. Purpose

The Content Engine exists to move the CMS from "edit page layout with literal
text and image URLs" to "edit page/template layout whose widgets can bind to
structured, reusable content."

Concrete goals it enables, in order of arrival:

- **Dynamic content types** — projects, people, articles, events, productions,
  rooms, equipment, etc. Each is a typed record with a stable shape.
- **Structured entries** — actual data, separately editable from the layout
  that displays it.
- **Field bindings from widgets to content fields** — a Hero heading widget
  on a "project single" template can resolve to `currentEntry.title` instead
  of a literal string.
- **Reusable single/listing/archive views (later)** — the same project layout
  renders for every project entry; a `/projects` archive shows a list of all
  entries; a `/projects/[slug]` route renders the single template with the
  matched entry.
- **Replace hard-coded page-only content with CMS-managed content (gradually)**
  — pages currently store all content inside their `layout` JSONB. The
  Content Engine introduces a parallel "content lives in entries, layouts
  reference entries" model that coexists with the literal-prop model. There
  is no big-bang migration: literal props remain valid forever as the
  fallback/default/preview layer.

The Content Engine is **not** a generic database builder. It is a typed
content layer wired to widgets and templates, scoped to what the CMS actually
needs to render.

---

## 2. Core principle: editor-first content modeling

This is the architectural decision that distinguishes this Content Engine from
the classic CPT-first workflow.

### Classic workflow (rejected as primary UX)

1. Admin opens a "Content Type Builder" screen.
2. Admin creates `Project` content type and defines fields (title, body,
   mainImage, etc.).
3. Admin creates Project entries (one per project).
4. Admin then maps widgets/templates to those fields, possibly in a separate
   template builder.

This is how WordPress + ACF, Strapi, Sanity, etc. typically work. The author
must reason about schema before they ever see a layout.

### Desired workflow (editor-first)

1. Author opens a single template, a content-aware page, or the visual editor.
2. Author drags or selects a widget (e.g. Hero) and starts authoring.
3. Author marks a widget prop as **dynamic / bound to content**:
   - via an inline "bind to content field" affordance on the inspector
   - or by adding a generic "dynamic field" widget
4. System asks contextually:
   - which content type does this template belong to (or create one)?
   - which field on that content type (or create one)?
   - field type is inferred from the widget/prop (text → text field; image
     widget's `mediaAssetId` → media field), but the author can override if
     the change is safe.
5. System creates the content type and/or field record if needed.
6. System stores a binding from `widget.prop` → `(contentType, field)`.
7. Author then fills in field values either inline (in an entry-aware editor
   mode) or in a dedicated entry editor — both modes operate on the same
   structured `content_entries` / `content_field_values` data.
8. At render time, bound props resolve from the entry; unbound props keep
   their literal value.

### Decision (record verbatim)

> **The content engine should be editor-first, not admin-schema-first.**

The author should never have to begin in a separate "Content Type Builder"
screen as the only path. A schema-builder screen may exist later as an
advanced/admin affordance, but it is **not** the primary entry point.

---

## 3. Important distinction: data model vs UX flow

The editor-first decision is about **UX flow**, not about the **data model**.

What stays structured and deterministic:

- Content types are persisted as discrete rows with stable machine keys.
- Fields are persisted as discrete rows with a known type, key, and options.
- Entries hold typed values keyed by field.
- Bindings are persisted as discrete rows pointing to a content type + field.
- The backend can list, query, validate, and migrate this model identically
  to how a classic CPT system would.

What changes:

- The **origin** of a content-type or field record is often an authoring
  action ("the author asked to bind a widget prop, so we created the field"),
  not a config screen.
- The UX never forces the author to think in DB-table terms.
- Records created from the editor must be just as well-formed as records
  created from an explicit admin screen. There is no "lite" type or
  "unstructured" entry.

> "Created from editor" ≠ "unstructured." The backend remains normalized;
> only the human path to creating a record is progressive.

This distinction matters because future implementation must resist the
temptation to store free-form key/value pairs "because the author just typed
something." Every binding must resolve to a real field record on a real
content type, even when that record was just created by the same authoring
gesture.

---

## 4. Proposed core concepts

These are the conceptual entities the Content Engine introduces. **Names,
shapes, and field lists are proposals; final naming happens in a later
type-only foundation phase.**

### Content Type

A typed kind of content the site uses.

- Examples: `project`, `person`, `article`, `event`, `production`, `room`,
  `equipment`.
- Stable machine `key` (snake_case, ASCII).
- Human-readable `label` (Hebrew allowed, used in UI).
- Optional `description` (Hebrew).
- Created either explicitly via an admin affordance, or progressively as a
  side-effect of an editor action ("bind this template to a new content type
  called `project`").

### Content Field

A typed slot on a content type.

- Belongs to exactly one content type.
- Examples: `title`, `subtitle`, `body`, `mainImage`, `date`, `gallery`,
  `tags`, `link`.
- Has a `field_type` from a small allowlist (see §6).
- Has validation/options (required, min/max, allowlist for select, etc.).
- Created when an author adds or binds a dynamic field. The first binding
  creates the field; subsequent bindings reuse it.

### Content Entry

A single record of a content type.

- Examples: one project ("Solar Lab 2026"), one person ("Yael Cohen"),
  one event ("Showcase Night").
- Has `id`, `site_id`, `content_type_id`, optional `slug`, `title`, `status`
  (draft/published/archived).
- Field values are stored separately (see Field Value).

### Field Value

The stored value for one entry × one field.

- One row per (entry × field) pair, or a JSONB column on the entry — both
  shapes are evaluated in §5.
- Type-aware: text values store strings, media values store an asset ID,
  date values store an ISO date.
- Always reads through a validation layer matched to the field's
  `field_type`.

### Field Binding

The link between a widget prop (or future template slot) and a content field.

- Examples:
  - `Hero.heading` → `project.title`
  - `Hero.subheading` → `project.subtitle`
  - `Image.mediaAssetId` → `project.mainImage`
  - `RichText.html` → `project.body`
  - `CTA.buttonHref` → `project.link`
- Stored separately from the widget props themselves (see §7).

### Template

A layout (sections + widgets + placements) intended to be rendered against a
content entry rather than as a standalone page.

- May be associated with a content type (a "single template for `project`").
- May also be associated with multiple content types (rare; e.g. a generic
  hero-with-body template usable by both projects and articles).
- Implementation deferred to a later phase (see §9).

### Template Instance / Rendering Context

Runtime context that supplies a specific content entry to a specific template.

- Example: render the `project_single` template with `entry = <project ID>`
  at the route `/projects/[slug]`.
- Not a stored record at MVP; it is a request-scoped object the renderer
  builds from URL params + DB queries.

---

## 5. Proposed future database model

**Proposal only. No schema changes in this task.** Naming, column types, and
table boundaries can all be refined in a later DB phase. The goal here is to
ensure the editor-first UX has a coherent normalized backend it can write to.

### `content_types`

| column        | type        | notes                                       |
|---------------|-------------|---------------------------------------------|
| `id`          | uuid PK     |                                             |
| `site_id`     | uuid FK     | scopes to `sites`                           |
| `key`         | text        | snake_case, unique per site                 |
| `label`       | text        | display label (Hebrew allowed)              |
| `description` | text NULL   |                                             |
| `created_at`  | timestamptz |                                             |
| `updated_at`  | timestamptz |                                             |

Unique constraint: `(site_id, key)`.

### `content_fields`

| column            | type          | notes                                  |
|-------------------|---------------|----------------------------------------|
| `id`              | uuid PK       |                                        |
| `site_id`         | uuid FK       |                                        |
| `content_type_id` | uuid FK       | parent content type                    |
| `key`             | text          | snake_case, unique per content type    |
| `label`           | text          | display label                          |
| `field_type`      | text          | from allowlist (see §6)                |
| `required`        | boolean       | default false                          |
| `options`         | jsonb         | per-type options (select choices, etc.)|
| `sort_order`      | integer       | author-defined ordering                |
| `created_at`      | timestamptz   |                                        |
| `updated_at`      | timestamptz   |                                        |

Unique constraint: `(content_type_id, key)`.

### `content_entries`

| column            | type          | notes                                    |
|-------------------|---------------|------------------------------------------|
| `id`              | uuid PK       |                                          |
| `site_id`         | uuid FK       |                                          |
| `content_type_id` | uuid FK       |                                          |
| `slug`            | text NULL     | unique per content type when set         |
| `title`           | text          | denormalised display label               |
| `status`          | text          | `draft` \| `published` \| `archived`     |
| `created_at`      | timestamptz   |                                          |
| `updated_at`      | timestamptz   |                                          |
| `published_at`    | timestamptz N |                                          |

Unique constraint (when slug not null): `(content_type_id, slug)`.

### `content_field_values`

Two shapes worth evaluating in the DB phase:

**Shape A — row per field value (normalized):**

| column       | type        | notes                                |
|--------------|-------------|--------------------------------------|
| `id`         | uuid PK     |                                      |
| `site_id`    | uuid FK     |                                      |
| `entry_id`   | uuid FK     |                                      |
| `field_id`   | uuid FK     |                                      |
| `value`      | jsonb       | type-aware payload                   |
| `created_at` | timestamptz |                                      |
| `updated_at` | timestamptz |                                      |

Unique constraint: `(entry_id, field_id)`.

**Shape B — JSONB blob on entry:**

Add a `values jsonb` column on `content_entries` keyed by field id (or field
key). Simpler to read; harder to query/filter by field value; harder to
enforce uniqueness/validation at the row level.

Recommendation (subject to later review): **Shape A** for MVP because it makes
binding resolution and listing-query filters trivial. Re-evaluate if write
throughput becomes a concern.

### `content_template_bindings`

| column            | type        | notes                                  |
|-------------------|-------------|----------------------------------------|
| `id`              | uuid PK     |                                        |
| `site_id`         | uuid FK     |                                        |
| `template_id`     | uuid FK NULL| points to a template record (when separate templates exist) |
| `page_id`         | uuid FK NULL| or directly to a `pages` row (transitional) |
| `widget_id`       | text        | matches `WidgetInstance.id`            |
| `prop_path`       | text        | e.g. `"heading"`, `"backgroundMediaAssetId"` |
| `content_type_id` | uuid FK     |                                        |
| `field_id`        | uuid FK     |                                        |
| `created_at`      | timestamptz |                                        |
| `updated_at`      | timestamptz |                                        |

One of `template_id` / `page_id` must be set (CHECK constraint). Unique
constraint: `(template_id or page_id, widget_id, prop_path)`.

### `content_templates` (optional, defer)

If/when templates become first-class objects distinct from pages:

| column            | type        | notes                                 |
|-------------------|-------------|---------------------------------------|
| `id`              | uuid PK     |                                       |
| `site_id`         | uuid FK     |                                       |
| `content_type_id` | uuid FK NULL| primary content type this template serves |
| `kind`            | text        | `single` \| `listing` \| `archive`    |
| `label`           | text        |                                       |
| `layout`          | jsonb       | same shape as `pages.layout`          |
| `created_at`      | timestamptz |                                       |
| `updated_at`      | timestamptz |                                       |

Naming, RLS policies, and indexes are deferred to the DB phase.

> Reminder: this section is a proposal. **No schema changes are made in this
> task.** Implementation phases below decide which tables actually land first.

---

## 6. Field types

Initial allowlist of `field_type` values. Conservative on purpose — every
field type is a forever commitment to a validator, an editor input, a
renderer mapping, and a migration path.

### MVP (first DB phase)

| `field_type` | purpose                                  | binding example                          |
|--------------|------------------------------------------|------------------------------------------|
| `text`       | single-line string                       | `Hero.heading`, `entry.title`            |
| `textarea`   | multi-line plain text                    | `Hero.subheading`                        |
| `richText`   | sanitised HTML (matches `RichTextWidget`)| `RichText.html`, `entry.body`            |
| `number`     | numeric                                  | sort weight, year                        |
| `boolean`    | true/false                               | featured flag                            |
| `date`       | ISO date (no time)                       | event date                               |
| `url`        | absolute or root-relative URL            | `CTA.buttonHref`                         |
| `media`      | reference to `media_assets.id`           | `Image.mediaAssetId`, `Hero.backgroundMediaAssetId` |

### Later (after editor binding prototype lands)

| `field_type`  | notes                                                                |
|---------------|----------------------------------------------------------------------|
| `email`       | trivially added; defer until a widget/template actually needs it     |
| `select`      | requires `options.choices` shape                                      |
| `multiSelect` | requires `options.choices` + multi-value storage                      |
| `relation`    | reference to another entry — needs a careful "which content type" UX |
| `repeater`    | array of subfield groups — non-trivial UX                            |
| `gallery`     | repeater of media references                                          |

### Important constraints

- **Media field must reuse `media_assets`.** No parallel storage. A media
  field stores a `media_asset.id` (UUID); the renderer resolves it through
  the same `MediaAssetMap` path that Image/Hero widgets already use.
- **Rich text is carried forward as HTML.** The existing `RichTextWidget`
  stores HTML; a `richText` content field stores the same shape so a
  binding is a 1:1 copy. Changing the rich-text format requires a separate
  migration plan and is out of scope here.
- **Relation/repeater are not first.** They unlock listing/archive
  templates but introduce significant UX complexity. They land only after
  the binding prototype (Phase 5 below) proves the editor-first flow.

---

## 7. Widget binding model

This is the most consequential design decision because it determines whether
the Content Engine needs to mutate the existing widget schema.

### Option A — external binding table

Bindings live in a separate `content_template_bindings` row referencing
`(widget_id, prop_path, field_id)`.

**Pros:**

- Widget schema unchanged. `WidgetInstance.props` keeps current shape; no
  optional `bindings` block to validate per widget type.
- DB queries can answer "which widgets bind to this field" cheaply, useful
  for orphan detection when a field is deleted.
- Binding resolution is a single join, independent of widget type.
- A page or template's `layout` JSONB stays focused on layout/composition;
  it doesn't pretend to be a content schema.
- Reversible: removing all bindings is one DELETE; the layout is untouched.

**Cons:**

- Bindings live in a second store. Saving a template requires writing both
  `pages.layout` (or `content_templates.layout`) and any binding rows.
- Importing/exporting a template requires bundling both the layout and the
  binding rows.

### Option B — bindings inside widget props or layout JSONB

Bindings live inside the layout JSONB, either:

- as a `bindings` sub-object on each `WidgetInstance` (`widget.bindings.heading
  = { contentTypeId, fieldId }`), or
- as a top-level `layout.bindings` array keyed by `(widgetId, propPath)`.

**Pros:**

- One write path. The same JSONB save persists layout + bindings together.
- Easier to copy/duplicate a template — bindings travel with the layout.

**Cons:**

- Widget prop validation must learn about bindings (every prop is suddenly
  either a literal value or a `{ binding: … }` placeholder). The current
  type system in `src/lib/grid-cms/schema.ts` would need a generic
  `Bindable<T>` wrapper or every prop's type widened.
- Listing/aggregating "what binds to field X" becomes a JSONB scan instead
  of a SQL join.
- Couples the content model to the visual layout shape — exactly the kind
  of coupling the existing schema-vs-RGL separation deliberately avoids.
- Risks polluting every widget schema. A new widget added later must
  carry the binding shape even if it never binds.

### Recommendation: **Option A (external binding table) with a small layout-level fallback for non-DB cases**

Concrete plan:

1. Bindings live in `content_template_bindings`. Widget props stay literal.
2. The renderer receives the layout, the bindings for that layout, and a
   resolved content entry, and produces effective props.
3. Widget literal props remain valid as the **default / fallback / preview**
   value. If a binding exists but the entry has no value for that field,
   the renderer falls back to the literal prop.
4. The editor's inspector shows whether a prop is "literal" or "bound to
   `<content_type>.<field>`". Switching back to literal removes the binding
   row but keeps the literal prop intact.
5. No changes to `WidgetInstance` or `WidgetPropsByType` schemas. The
   editor stays focused on visual composition; the binding affordance is
   an inspector-level concern that calls a separate save path.

This mirrors how `mediaAssetId` was added to Image/Hero widget props
(Phase 3A): a small additive layer that the renderer resolves, with raw
URL fields preserved as the fallback. The binding model generalizes that
pattern for arbitrary widget props.

---

## 8. Editor-first creation flow

The user-facing flow when the Content Engine lands. This is the UX target;
implementation can be iterative.

### Scenario A — author starts from a single template

1. Author opens (or creates) a template called "Project Single."
2. Editor asks: "What content type is this template for?"
   - Existing: pick from list.
   - New: type `project`, system creates a `content_types` row + opens an
     empty entry for preview only.
3. Author drags a Hero widget into the template.
4. Author selects the heading prop in the inspector. Inspector shows two
   modes: "Literal value" (current) and "Bind to content."
5. Author picks "Bind to content."
6. Editor asks: "Which field on `project`?"
   - Existing: pick from list.
   - New: type `title`, system suggests `field_type = text` based on prop
     type, author confirms, system creates a `content_fields` row.
7. System creates a `content_template_bindings` row tying
   `(template, hero.id, "heading")` → `(project, title)`.
8. Preview renders. If the previewing entry has no value for `title`, the
   literal placeholder prop is used.

### Scenario B — author starts from a content-aware page

Same as A, but the page is not associated with a single content type up
front. The first dynamic binding the author creates triggers the "which
content type" question for the whole page. Subsequent bindings on the same
page reuse the chosen content type without re-asking.

### Scenario C — author edits an entry

1. Author opens the entries list for `project`.
2. Author opens an entry (or creates one).
3. Editor shows form fields for each `content_fields` row, in `sort_order`.
4. Author fills values; the editor also offers a "preview in template" view
   that shows the template with this entry's values.

This entry-editing form can later be extended into an in-template inline
editing mode where the author edits field values directly on the canvas.
That richer mode is **not** the MVP; the entry form is enough to prove the
flow.

### What this flow must guarantee

- Every binding refers to a real (`content_type`, `field`) pair. No
  ad-hoc keys.
- No required step ever forces the author to leave the editor unless they
  choose to. The "explicit content type builder screen" exists as an
  optional admin path later, not as a prerequisite.
- The author can switch a prop back to "literal" at any time. The binding
  row is removed; the literal value remains.
- Hebrew labels work everywhere (content type label, field label, UI
  prompts) via the same `src/lib/i18n/he.ts` centralization rule.

---

## 9. Templates and reusable elements

The project owner has flagged this concern: templates may be elements
created in the app and reused across pages, so template UI probably should
**not** be built too early.

### Distinguish four levels of reuse

1. **Reusable design/layout blocks** — e.g. a "feature card" composition
   the author wants to drop into multiple pages. Pure layout, no content
   binding required. Closest analogue in existing roadmap: theme section
   presets (`SectionPreset` in SYSTEM_SPEC §4.8).
2. **Single templates for a content type** — `project_single`,
   `person_single`, etc. The template renders one entry per request and is
   tied to a content type via routing.
3. **Listing templates** — render N entries of a content type as cards in
   a grid/list/carousel. Requires `relation`/`repeater` or a "list of
   entries" data source.
4. **Archive templates** — site-level pages that auto-list entries of a
   content type, often paginated (`/projects`, `/news`).

### Recommendation

- **Do not build any template UI in the next phase.** Build the data model
  and the editor binding prototype against existing pages first.
- **Plan the data model so templates can later be first-class objects.**
  The `content_template_bindings` table is designed so it can point either
  to a `pages.id` (transitional) or a `content_templates.id` (when
  templates exist).
- **Reusable design blocks come from theme presets (later), not from the
  Content Engine.** Don't conflate the two systems.
- **Single templates land first** (when templates arrive at all). Listing
  and archive come after relation/repeater fields exist.

---

## 10. Runtime rendering model

How rendering works in each case once the Content Engine is live. Pseudocode
intent only — no commitment to specific API shapes.

### Normal page (current behavior, unchanged)

```
load page by slug
render page.layout with literal widget props
```

### Single template

```
load route params (e.g. content type "project", slug "solar-lab-2026")
load template by content type (e.g. project_single)
load entry by (content type, slug)
load bindings for template
for each widget in template.layout:
  for each prop in widget.props:
    if binding exists for (widget.id, prop.path):
      resolve from entry.field_values
      if resolved value is non-null:
        use resolved value
      else:
        use literal prop (fallback)
    else:
      use literal prop
render with effective props
```

### Listing / archive

```
load route params (e.g. content type "project", optional taxonomy filter)
load archive template (or fallback listing renderer)
query entries matching filter
for each entry:
  render a card template (a sub-template) bound to that entry
  // same single-template resolution above, repeated per entry
paginate / window as needed
```

Archive routes likely need a new dynamic route segment
(e.g. `/p/[contentType]/[slug]`) but that is a routing decision deferred to a
later phase.

### Important

- The public renderer must remain free of editor libraries (no RGL).
- The resolver must be **server-side** so the browser never sees the raw
  binding shape.
- If a binding references a deleted field or content type, the resolver
  must fall back to the literal prop and surface a warning in admin —
  never crash the public render.

---

## 11. Migration strategy from current page system

Current state of the world (post-Phase 4G):

- `pages` table with `layout` JSONB (canonical `GridPageLayout`).
- Widgets hold literal props (`Hero.heading`, `Image.src`, `RichText.html`,
  `CTA.buttonHref`, etc.).
- Media reference fields (`mediaAssetId`, `backgroundMediaAssetId`) link
  to `media_assets` rows; renderer resolves via `MediaAssetMap`.
- No content types, no entries, no bindings.

### Migration philosophy

- **Existing pages continue to work.** A page with no bindings renders
  exactly as today. Literal props are the canonical fallback forever.
- **Content-aware templates are additive.** Adding bindings to a page (or
  later, a template) does not invalidate that page's literal props; it
  layers a resolver on top.
- **No breaking migration is required at first.** Adding `content_types`,
  `content_fields`, `content_entries`, `content_field_values`, and
  `content_template_bindings` tables is purely additive. Existing pages
  don't need a single row in any of them.
- **The widget schema stays unchanged.** No `Bindable<T>` wrapper, no
  `bindings` block on `WidgetInstance`. Binding lives outside the widget
  data.

### Eventual cleanup (much later, optional)

- Pages whose entire content has been moved to entries can be marked as
  "auto-generated from template + entry" and their `layout.widgets[].props`
  treated as preview-only.
- Pages with mixed literal + bound content keep their literal props for
  the unbound parts. No forced migration.

---

## 12. Non-goals for the next implementation phase

To prevent overbuild, the next phase must explicitly **not** include:

- No full CPT builder UI ("admin → content types → new type → add fields →
  …" screens as the primary path).
- No template builder UI.
- No `relation` field, no `repeater` field, no `gallery` field.
- No archive/listing rendering, no listing widget.
- No dynamic route segments for content entries
  (`/p/[contentType]/[slug]` etc.).
- No DB migrations beyond what the chosen sub-phase explicitly approves.
- No new packages (the existing stack is sufficient for all foundation
  work).
- No UX redesign in this planning task.
- No changes to `media_assets`, theme tokens, widget schema, or Drive
  integration.

---

## 13. Proposed implementation phases

Each phase is small, vertical, and stops at a clean checkpoint. None of these
should be started without explicit owner approval.

### Phase 1 — Architecture plan (this document)

- Output: `docs/content-engine-plan.md`.
- No code. No tables. No types.

### Phase 2 — Type-only foundation

- Add pure TypeScript types for content types, fields, entries, field values,
  and bindings in a new `src/lib/content-engine/types.ts` (or similar).
- Add pure helpers (`deriveFieldTypeFromWidgetProp`, etc.) — no I/O.
- No DB, no UI, no routes.
- Validation: `tsc --noEmit` + `npm run build` pass.

### Phase 3 — DB migration for content types/fields

- Add `content_types` and `content_fields` tables.
- Server-only CRUD helpers (`createContentType`, `listContentTypes`,
  `createContentField`, `listContentFields`).
- No entries table yet, or a minimal `content_entries` shell if needed for
  type checking.
- No UI integration.
- Pure types from Phase 2 wire to the DB row shapes.

### Phase 4 — Minimal admin CRUD (optional, low-priority)

- `/admin/content-types` and `/admin/content-types/[id]` for create/list of
  types and fields. Hebrew labels via `he.ts`.
- This is **not** the primary UX path; it's a developer/admin escape hatch
  used to verify the model works before the editor flow exists.
- No visual editor integration.

### Phase 5 — Editor binding prototype

- One widget prop binding only — e.g. `Hero.heading` → text field on a
  chosen content type.
- Add `content_template_bindings` table + minimal CRUD.
- Inspector affordance: a "bind to content" toggle on the heading prop only.
- Renderer reads bindings for a page and resolves them server-side.
- Out of scope: relation/repeater fields, listing widgets, template
  objects, archive routes.

### Phase 6 — Single template prototype

- Promote the binding model from "bindings on a page" to "bindings on a
  template that renders against an entry."
- Add `content_templates` table OR allow a `pages` row to be flagged as a
  template (decision deferred to this phase).
- Add `content_entries` and `content_field_values` (Shape A from §5).
- One dynamic route segment (e.g. `/p/[contentTypeKey]/[entrySlug]`).
- Resolver: load template + entry + bindings + media assets, render.

### Phase 7 — UX redesign / integration

- Tie the binding affordance into the eventual UX redesign (out of scope
  here; deferred until owner direction).
- Inline entry editing on the canvas, if desired.
- Listing/archive widgets and routes.

Phases 6 and 7 each contain enough complexity to warrant their own
architecture pass before any code lands.

---

## 14. Open questions for project owner

Concrete questions whose answers will narrow or adjust the plan above.

1. **Should content types be globally managed at all, or only progressively
   created through editor actions?** Recommendation: both paths exist, but
   editor-first is the primary one and an admin list view is added later
   (Phase 4).
2. **Should every page be eligible to become a template?** Or are templates
   a separate object kind (`content_templates`)? Affects Phase 6 schema.
3. **Are templates pages, sections, or separate objects?** Related to the
   previous question; impacts how a template is rendered against an entry.
4. **Should field values be edited inside the visual editor, or only in a
   dedicated entry form?** Recommendation: entry form first (lower risk),
   in-canvas inline editing later.
5. **Should entries have slugs / status / publish flow like pages do?**
   Recommendation: yes — but the publish flow can be simpler at first
   (just `draft` → `published`).
6. **How should media fields connect to existing `media_assets`?**
   Recommendation: store `media_asset.id` as the field value; render via
   the existing `MediaAssetMap` resolver.
7. **Should content types support Hebrew labels and English machine keys?**
   Recommendation: yes — `key` is snake_case ASCII (`project`, `staff_member`),
   `label` is free-form (typically Hebrew). Mirrors existing widget naming.
8. **Should this system support multiple sites later?**
   Recommendation: yes — every table includes `site_id` from day one, same
   as `pages` and `media_assets`. Multi-site activation is a separate phase
   but the data model is ready.
9. **Should bindings store a fallback policy** (e.g. "if entry value is
   null, use literal prop" vs "hide widget")? Recommendation: literal-prop
   fallback only at MVP; "hide if null" can be a per-binding flag added
   later.
10. **Is the editor allowed to silently create content types and fields,
    or must every creation be confirmed by the author?** Recommendation:
    explicit confirmation, but minimal friction (one click in the inspector).
    Never silent — content-type/field creation is a permanent change.

---

## 15. Recommendation

The next concrete action **after** this plan is approved:

- **Do not implement full CPT now.**
- **Do not implement full template UI now.**
- **Do not start a UX redesign now.**
- **Next step is Phase 2 — type-only foundation.** Pure TypeScript types
  and helpers for content types, fields, entries, field values, and
  bindings. No DB, no UI, no routes. This validates the conceptual model
  in code without committing to any schema or UX.
- Preserve the **editor-first philosophy** in every subsequent phase.
  Whenever a future phase pulls toward "first build an admin screen for
  managing content types," push back to "the primary path is from the
  editor; the admin screen is a backup."
- Keep all existing constraints intact: no widget schema changes, no DB
  schema changes, no theme touches, no Drive touches, no UX redesign
  during Content Engine work. Each layer evolves on its own cadence.

---

## 16. Related documents

- `docs/state/PROJECT_STATE.md` — current project state.
- `docs/SYSTEM_SPEC.md` — system vision; §4.5 (CPT) and §4.7 (Templates)
  describe the destination this Content Engine evolves toward.
- `docs/ROADMAP.md` — שלב 10 ("CPT בסיסי") and שלב 11 ("Templates")
  outline a classic CPT-first workflow; this plan supersedes the UX
  ordering there while keeping the data-model destination compatible.
- `docs/media-drive-plan.md` — media asset architecture; media fields in
  the Content Engine reuse this layer.
- `docs/drive-auth-model.md` — Drive identity model; unaffected by the
  Content Engine.
