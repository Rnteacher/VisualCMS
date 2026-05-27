# Content Binding UX Plan — Inspector Integration

> **Phase**: UX Phase 6B
> **Date**: 2026-05-27
> **Status**: Planning only — no implementation in this phase
>
> This document plans the UX for binding widget props to Content Engine fields
> inside the visual editor inspector. No DB migrations, no routes, no UI
> controls, no schema changes, and no packages are added or changed by this
> document.

---

## 1. Purpose

This document defines how widget-prop-to-content-field binding should work
inside the visual editor inspector, so that when the time comes to implement
it, the UX model is already settled.

Specifically, it answers:

- Where in the inspector does binding UI appear?
- How does an author discover, activate, and manage a binding without leaving
  the visual editor?
- Which widget props are the first implementation targets?
- What happens to literal prop values when a binding exists?
- What does the inspector look like in each binding state?
- What routes and helpers will be needed?

The implementation itself is deferred. This is a planning and decision document.

### What this phase preserves

- **The editor-first content model.** Binding should feel like a natural
  extension of authoring, not a prerequisite DB configuration step.
- **Existing literal widget props as the fallback layer.** No existing content
  is migrated or invalidated.
- **The existing widget schema.** `WidgetInstance.props` remains unchanged.
  The binding lives outside the layout JSONB, in an external store.
- **The inspector tab shell** introduced in Phase 6A. Binding UI will slot into
  the existing Content / Design / Advanced tab structure without redesigning
  the editor.

---

## 2. Core principle

**The content engine is editor-first, not admin-schema-first.**

The author never has to open a "Content Type Builder" screen as a required
first step. The primary path to a content field binding is:

1. The author is already in the visual editor, editing a widget.
2. The author decides a prop should be dynamic.
3. The author triggers a bind gesture on that prop — in the inspector.
4. The system asks contextually: "which content type?" and "which field?" —
   offering to create them if they don't exist.
5. The field and binding are created. The literal prop remains as the
   preview/fallback value.

This is the architectural decision recorded verbatim in `docs/content-engine-plan.md`:

> **The content engine should be editor-first, not admin-schema-first.**

The data model remains fully normalized throughout. Content types, fields, and
bindings are always real DB rows with machine keys, validated types, and proper
constraints. "Created from the editor" does not mean "unstructured" — it means
the UX origin is an authoring action rather than a config screen.

An admin/developer escape-hatch screen (list all content types, add fields
manually) can exist later as an advanced path. It is not the primary one.

---

## 3. Current technical foundation

### What exists today

| Layer | Status | Location |
|---|---|---|
| Content type / field type definitions | ✅ Complete | `src/lib/content-engine/types.ts` |
| Pure helpers (`deriveFieldTypeFromWidgetProp`, `normalizeContentKey`, etc.) | ✅ Complete | `src/lib/content-engine/helpers.ts` |
| DB row mappers | ✅ Complete | `src/lib/content-engine/db-types.ts` |
| Server-only CRUD helpers (`createContentType`, `listContentTypes`, `createContentField`, `listContentFields`, `getContentTypeByKey`) | ✅ Complete | `src/lib/cms/content-engine.ts` |
| DB tables for `content_types` and `content_fields` | ✅ Complete | migration `20260525120000_content_engine_foundation.sql` |
| Protected smoke route | ✅ Complete | `POST /admin/content-engine/smoke` |
| Inspector tab shell (Content / Design / Advanced) | ✅ Complete | `src/components/admin/pages/inspector/InspectorTabs.tsx` |
| Modular widget-specific content editors | ✅ Complete | `src/components/admin/pages/inspector/widget-editors/` |
| Widget prop → field type inference | ✅ Complete | `deriveFieldTypeFromWidgetProp` in `helpers.ts` |

### What is missing before binding UI can exist

| Missing piece | Notes |
|---|---|
| `content_entries` table | Not yet created; needed before binding has anything to resolve |
| `content_field_values` table | Not yet created; needed to store actual entry data |
| `content_template_bindings` table | Not yet created; the external binding store |
| Server-only helpers for entries and bindings | CRUD for `content_entries`, `content_field_values`, `content_template_bindings` |
| Routes for content type / field picker | Needed to drive the inspector binding panel |
| Route to create / delete a binding | The save path for the bind gesture |
| Runtime binding resolution | Server-side resolver that turns `(layout + bindings + entry)` → effective props |
| Inspector binding affordance UI | The "bind" button / panel / state machine in the inspector |
| Template / entry rendering model | How the public renderer uses a `ContentRenderingContext` |

None of these are implemented. This document plans the UX for the inspector
affordance; later phases implement the pieces one at a time.

---

## 4. Binding location in the inspector

The inspector tab shell has three tabs: Content, Design, Advanced.

There are three realistic options for where binding UI appears:

### Option A — Field-level bind button inside Content tab

Each bindable prop in the Content tab has a small secondary action beside (or
below) its input — e.g. a chain-link icon button or a "Bind" label that opens
a binding popover/modal.

```
┌─────────────────────────────┐
│ כותרת ראשית                │
│ ┌─────────────────┐  🔗    │   ← bind icon beside the input
│ │ Welcome         │        │
│ └─────────────────┘        │
│ • Bound to: project.title  │   ← bound state shown inline
└─────────────────────────────┘
```

**Pros:** The bind affordance appears exactly where the prop lives. The author
does not need to leave the Content tab or search for the setting. Bound state
is visually co-located with the field.

**Cons:** Adds visual noise to every field row. More complex styling for
field-row components. A single bound field's appearance may be confusing if
the author doesn't understand the binding model.

### Option B — Advanced tab binding table

The Advanced tab contains a "Dynamic bindings" section listing all bound props
for the selected widget, with add/remove controls.

```
Advanced tab
┌─────────────────────────────┐
│ קישורים דינמיים            │
│ heading → project.title    │
│ src → project.main_image   │
│ [+ Add binding]            │
└─────────────────────────────┘
```

**Pros:** All binding management in one place. Content tab stays uncluttered.
Power-user feature is gated behind a tab that most authors never need.

**Cons:** The prop is edited in the Content tab but its binding status is
visible only in the Advanced tab. An author with an active binding on `heading`
sees a plain text field in the Content tab with no indication it's bound —
this is a correctness problem (the literal value is irrelevant if a binding
exists).

### Option C — Hybrid (recommended)

**Field-level bound state indicator in the Content tab, with binding
creation/management in the Advanced tab.**

- In the Content tab, each bindable prop shows a subtle indicator when it is
  currently bound: a small chip or badge — e.g. "🔗 project.title" — replacing
  or overlaying the field. The literal value is shown greyed/disabled.
- A "Manage bindings" link at the bottom of the Content tab (or a visible chip
  click) opens the Advanced tab's binding section.
- In the Advanced tab, a "Dynamic bindings" section lists all bound props and
  provides add/remove controls.

```
Content tab (heading is bound):
┌─────────────────────────────┐
│ כותרת ראשית                │
│ 🔗 project.title            │   ← bound chip; field is read-only
│ (Literal: "Welcome")        │   ← literal value shown as faded preview
└─────────────────────────────┘

Advanced tab:
┌─────────────────────────────┐
│ Dynamic bindings           │
│ ─────────────────          │
│ heading → project.title   [×]│
│ [+ Bind a prop]            │
└─────────────────────────────┘
```

**Pros:** Bound props are visible in both tabs; management is in Advanced so
the Content tab stays clean for most authors. The literal fallback is clearly
communicated.

**Cons:** Slightly more complex to implement (state must propagate across
tabs); the binding creation affordance is one extra click away compared to
Option A.

### Recommendation: **Option C (Hybrid)**

The Content tab is the author's primary working surface. A hidden binding on a
field is a correctness problem — the author might spend time editing a value
that is ignored at render time. The bound-state chip in the Content tab
prevents this. Moving the management surface to the Advanced tab keeps the
Content tab uncluttered for authors who never use bindings.

> **This is a planning recommendation, not a final decision.** Owner input is
> needed on binding discoverability before implementation begins (see §16).

---

## 5. First binding candidates

### Recommended first targets

These are the minimal set of props that cover the common real-world use case
(a "project" or "article" single template) and map cleanly to existing MVP
field types:

| Widget | Prop | Inferred `ContentFieldType` |
|---|---|---|
| `hero` | `heading` | `text` |
| `hero` | `subheading` | `textarea` |
| `image` | `mediaAssetId` | `media` |
| `richText` | `html` | `richText` |
| `cta` | `heading` | `text` |
| `cta` | `body` | `textarea` |
| `cta` | `buttonHref` | `url` |

All of these mappings are already captured in `deriveFieldTypeFromWidgetProp`
in `src/lib/content-engine/helpers.ts`. No new type inference code is needed
for this set.

The **very first prototype** (Phase 6E, §14) should target exactly one prop:
**`hero.heading` → `text` field**. One prop, one content type, one binding.
Proving the full editor-first flow end to end on a single prop is worth more
than a broad but shallow multi-prop implementation.

### Explicitly excluded from first targets

- Repeaters (e.g. a gallery of images)
- Relations (references to other entries)
- Gallery fields
- Nested templates
- Listing / archive rendering
- `hero.backgroundImageUrl` and `hero.backgroundMediaAssetId` (already handled
  by the media picker; the binding layer is a separate concern)
- `image.src` (raw URL; `image.mediaAssetId` is the correct binding target
  for media-backed images)

---

## 6. User flow: binding an existing field

**Pre-condition:** A content type (e.g. `project`) and a field on it (e.g.
`title` of type `text`) already exist in the DB.

1. Author selects a Hero widget in the visual editor.
2. In the inspector Content tab, the heading field shows its literal value
   with a secondary "Bind" affordance (a small chain-link icon or "Bind" label).
3. Author clicks the bind affordance.
4. A binding panel opens (inline popover or bottom-sheet inside the inspector).
   The panel shows:
   - Step 1: "Choose a content type" — a list of existing types (fetched from
     `GET /admin/content-engine/types`).
   - Step 2: After choosing a type, "Choose a field" — a list of compatible
     fields (fetched from `GET /admin/content-engine/types/[key]/fields`,
     filtered to fields whose `fieldType` is compatible with the prop).
5. Author selects `project` → `title`.
6. Author confirms. The client sends a `POST` to a future binding route.
7. The binding row is stored in `content_template_bindings`.
8. The inspector updates:
   - Content tab: heading field shows the `🔗 project.title` bound chip. The
     literal value is shown greyed as the current fallback.
   - Advanced tab: binding appears in the "Dynamic bindings" list.
9. The literal prop value is unchanged. It continues to serve as the preview
   value and fallback until a real entry context exists.

---

## 7. User flow: creating a content type and field from the inspector

This is the key editor-first flow. The author starts from the visual editor
with no prior schema configuration.

1. Author selects a Hero widget in the visual editor.
2. Author clicks the bind affordance for `heading`.
3. The binding panel opens with a list of existing content types. The list may
   be empty. At the bottom: **"+ Create new content type"**.
4. Author types a label, e.g. `"פרויקטים"` (Projects). The system derives a
   suggested machine key: `projects` (via `normalizeContentKey`). Author
   confirms or edits the key.
5. System calls `createContentType("local-site", { key: "projects", label: "פרויקטים" })`.
   Content type is created.
6. The panel advances to "Choose or create a field."
7. The system infers `field_type = "text"` from `hero.heading` via
   `deriveFieldTypeFromWidgetProp("hero", "heading")`. A suggestion is shown:
   "Create a `text` field — suggested because Hero heading is a single-line
   string."
8. Author types a field label, e.g. `"כותרת"` (Title). Suggested key: `title`.
   Author confirms.
9. System calls `createContentField("local-site", { contentTypeKey: "projects", key: "title", label: "כותרת", fieldType: "text" })`.
   Field is created.
10. System creates a binding row: `hero.id / "heading"` → `projects / title`.
11. The inspector updates to show the bound state.
12. The literal prop remains unchanged as the fallback/preview value.

### What this must feel like

- The author never navigates away from the editor.
- The binding panel is a lightweight popover or panel — not a full-page modal.
- Creating a content type or field should feel like filling in one or two
  fields, not configuring a database schema.
- Every creation is explicit (not silent): the author always sees and confirms
  the machine key before it is persisted.
- If the author cancels at any step, no partial records are created in the DB.
  Creation is transactional from the author's perspective.

---

## 8. Compatibility and fallback model

### Literal props remain the canonical foundation

The existing widget props (`HeroWidgetProps.heading`, `ImageWidgetProps.mediaAssetId`,
etc.) are never removed and never converted to a different format. They remain
the source of truth for:

- All existing published pages (no entries, no bindings).
- Pages/templates where a prop is not yet bound.
- Preview rendering when no entry context is available.
- Fallback rendering when a binding is broken or an entry value is missing.

### Binding resolution at render time

```
effective_value(prop):
  if no binding for (widget, prop):
    → use literal prop value
  else:
    if entry context exists and entry has value for bound field:
      → use entry field value
    else:
      apply fallback policy:
        "literal" (default): → use literal prop value
        "hide" (future):     → suppress widget prop / render empty
```

This mirrors how `mediaAssetId` layered on top of `backgroundImageUrl` in the
Image/Hero widgets (Phase 3A): the binding resolver adds a layer above the
literal value without replacing the literal value in the DB.

### Fallback policy

The `ContentFieldBinding.fallbackPolicy` field (already defined in `types.ts`)
controls the fallback when a bound field has no entry value:

- `"literal"` (default at MVP): the literal widget prop is used. The page
  renders as if no binding existed. Safe, always predictable.
- `"hide"` (future, opt-in per-binding): the prop is treated as empty/null.
  Whether the widget renders or hides in that case depends on the widget's own
  null-handling. **Not implemented in the first prototype.**

**Owner decision needed:** Should the first prototype support only `"literal"`
fallback, or should it offer the author a choice at binding time? Recommendation:
`"literal"` only, to minimize edge cases in the first implementation.

### Schema and public renderer are unchanged

The binding layer lives entirely outside `WidgetInstance.props` and outside
`GridPageLayout`. The public renderer (`GridPageRenderer`, `SectionRenderer`,
`WidgetRenderer`) is unchanged. Binding resolution happens server-side before
props reach the renderer, so the widgets receive already-resolved effective
props with the same type as before.

---

## 9. Binding storage options

The earlier architecture plan (`content-engine-plan.md §7`) evaluated two
approaches and recommended Option A. This section confirms and extends that
recommendation.

### Option A — External `content_template_bindings` table (recommended)

Bindings live in a separate DB table with columns:
`(id, site_id, template_id?, page_id?, widget_id, prop_path, content_type_id, field_id, fallback_policy, created_at, updated_at)`.

Bindings are joined with layout + entry at render time, entirely server-side.
Widget props stay literal. Widget schema unchanged.

**This is the correct long-term model.** Every part of the existing codebase
(schema, renderer, save paths) is designed around `WidgetInstance` being
self-contained literal props. The external binding table respects this boundary.

### Option B — Bindings in layout JSON (temporary prototype only)

For the very first binding prototype (Phase 6E), it may be acceptable to store
a minimal binding map at the page level — e.g. a `bindings` key at the root of
`GridPageLayout` that maps `widgetId:propPath → { contentTypeKey, fieldKey }`.
This avoids a DB migration in the prototype phase and lets the binding flow be
tested without the full `content_template_bindings` table.

**Conditions under which this is acceptable:**

- Clearly marked as temporary in code comments and a constant/flag.
- Does not widen `WidgetInstance.props` or any existing type.
- Does not touch the public renderer.
- Is removed and replaced with the external table in Phase 6F or earlier.

**Conditions under which this is not acceptable:**

- If it leaks into the public renderer.
- If it requires changing `WidgetInstance` or `GridPageLayout` schema types
  in a way that's hard to reverse.
- If it is treated as the long-term model.

**Recommendation:** Prefer the external table even for the prototype, if the
migration is straightforward. Only use the layout-JSON fallback if the DB
migration cannot be safely done in the prototype phase window. Either way,
the owner must approve the choice before Phase 6E begins.

---

## 10. Runtime rendering implications

### Normal page (no bindings — current behavior unchanged)

```
server: load page by slug
server: normalizeGridPageLayout(page.layout)
server: resolveMediaAssets(layout)           ← already exists
server: getSiteTheme(siteSlug)               ← already exists
renderer: GridPageRenderer(layout, theme, mediaAssets)
widgets: receive literal props as today
```

No change. Existing pages with no bindings render identically.

### Template or page with bindings (future behavior)

```
server: load page/template by slug
server: identify content context (contentTypeKey + entrySlug from URL params)
server: load entry from content_entries
server: load field values from content_field_values
server: load bindings for (page/template id)
server: resolveBindings(layout, bindings, entry, fieldValues)
  → produces effectiveProps: { widgetId → { propPath → resolvedValue } }
server: resolveMediaAssets(effectiveProps for media fields + layout)
server: getSiteTheme(siteSlug)
renderer: GridPageRenderer(layout with effectiveProps applied, theme, mediaAssets)
widgets: receive resolved effective props (same type as literal props)
```

### Key constraints on the resolver

- **Server-side only.** The raw binding shape (`content_template_bindings`
  rows) never reaches the browser.
- **Widget type unchanged at renderer input.** The effective prop for
  `hero.heading` is still a `string` — the resolver maps the field value
  to the prop's expected type before passing to the renderer. Type mismatch
  falls back to the literal.
- **Public renderer stays RGL-free and binding-unaware.** No changes to
  `GridPageRenderer`, `SectionRenderer`, or `WidgetRenderer` for the binding
  layer. The binding resolution output is injected upstream of the renderer.
- **Media fields integrate with the existing `MediaAssetMap` resolver.** A
  `media` field value stores a `mediaAssetId` UUID. The binding resolver puts
  this into the effective props; the existing `resolveMediaAssets` / `WidgetRenderer`
  chain resolves it as today.
- **Fallback on broken binding.** If `fieldId` references a deleted field or
  `contentTypeId` references a deleted type, the resolver logs a warning and
  falls back to the literal prop. Public render never crashes on a broken binding.

---

## 11. Inspector UI states

Each bindable prop in the inspector can be in one of these states. The UI must
make the current state clear with a minimal but unambiguous signal.

| State | Trigger | UI indication |
|---|---|---|
| **Unbound** | No binding row for this widget/prop | Normal input field; small "Bind" affordance visible on hover or always |
| **Bound — active** | Binding exists; entry has a value for the bound field | Chip: `🔗 project.title`; field disabled/greyed; fallback literal shown as faded |
| **Bound — no entry** | Binding exists; no active entry context (editing a page, not rendering a template) | Chip: `🔗 project.title`; literal shown as active (it is the preview value) |
| **Bound — empty value** | Binding exists; entry exists; entry has no value for this field | Chip with warning indicator; literal fallback active |
| **Bound — field missing** | Binding exists; the target field was deleted | Error chip: `⚠ field not found`; literal active; binding should be cleaned up |
| **Bound — type mismatch** | Field type is incompatible with the prop | Warning chip; literal active |
| **Incompatible prop** | This prop cannot be bound (e.g. `overlayOpacity`) | No bind affordance shown |

States 4–6 are edge cases that require warning indicators and a "Remove binding"
action. They should not block page editing or saving.

For the first prototype (Phase 6E), only states 1, 2, and 3 need to be handled.
States 4–6 can degrade gracefully to the literal with a console warning until a
later phase adds proper recovery UI.

---

## 12. Validation and type compatibility

### Source of truth: `deriveFieldTypeFromWidgetProp`

`src/lib/content-engine/helpers.ts` already implements `deriveFieldTypeFromWidgetProp(widgetType, propPath)`,
which maps known widget props to their expected `MvpContentFieldType`. This is
the canonical compatibility source.

Full mapping:

| Widget | Prop | Compatible field type(s) |
|---|---|---|
| `hero` | `heading` | `text` |
| `hero` | `subheading` | `textarea` |
| `hero` | `ctaLabel` | `text` |
| `hero` | `ctaHref` | `url` |
| `hero` | `backgroundMediaAssetId` | `media` |
| `richText` | `html` | `richText` |
| `image` | `mediaAssetId` | `media` |
| `image` | `alt` | `text` |
| `image` | `caption` | `text` |
| `cta` | `heading` | `text` |
| `cta` | `body` | `textarea` |
| `cta` | `buttonLabel` | `text` |
| `cta` | `buttonHref` | `url` |

### Compatibility rules for the field picker

When the author opens the binding panel for a prop, the field picker should
filter available fields to those with a compatible type. Compatibility rules:

- **Exact match preferred.** `text` prop → show only `text` fields.
- **Permissive widening (open question).** Should `textarea` accept a `text`
  field? Textareas are longer but the format is the same. Recommendation:
  allow it with a warning, but make it opt-in.
- **`richText` → `textarea` widening.** A `richText` field can render its
  value in a `textarea` prop but the HTML markup will be visible as raw text.
  Not recommended; flag as incompatible by default.
- **`media` is strict.** Only `media` fields bind to `media` props. No
  cross-type widening.
- **`url` and `text` cross-binding.** A `url` field could theoretically bind
  to a `text` prop, but mixing semantic types is error-prone. Treat as
  incompatible until explicitly needed.

### Open questions for owner

- Should `textarea` fields be bindable to `text` props and vice versa?
  Recommendation: yes, `text` is a subset of `textarea`; allow both directions.
- Should `richText` fields be bindable to `textarea` props?
  Recommendation: no, the HTML markup would leak as raw text.

---

## 13. Future API/route needs

**Planning only.** None of these routes exist yet. This section lists what
will be needed before any binding UI can be implemented.

### Content type/field picker routes

```
GET /admin/content-engine/types
  → list content types for local-site
  → response: { ok, types: { key, label }[] }

GET /admin/content-engine/types/[key]/fields
  → list fields for a given content type
  → supports ?fieldType= filter for compatibility
  → response: { ok, fields: { key, label, fieldType }[] }
```

The existing `listContentTypes` and `listContentFields` server-only helpers
already provide the underlying DB access. These routes just expose them as
JSON over HTTP for client-side use inside the inspector panel.

### Content type/field creation routes

```
POST /admin/content-engine/types
  → { key, label, description? }
  → calls createContentType

POST /admin/content-engine/types/[key]/fields
  → { key, label, fieldType, required?, options? }
  → calls createContentField
```

These routes let the inspector panel create a content type or field without
requiring a full admin screen.

### Binding CRUD routes

```
POST /admin/pages/[pageId]/bindings
  → { widgetId, propPath, contentTypeKey, fieldKey, fallbackPolicy? }
  → creates a content_template_bindings row

DELETE /admin/pages/[pageId]/bindings/[bindingId]
  → removes a binding row

GET /admin/pages/[pageId]/bindings
  → lists all bindings for a page (for the Advanced tab binding table)
```

These routes use a `pageId` target (transitional model) — pointing to
`content_template_bindings.page_id` rather than `template_id`, which is added
only when templates become first-class objects.

### None of these routes should be implemented now.

They are listed here so future phases do not re-derive the route design from
scratch.

---

## 14. Phased implementation proposal

### Phase 6B — this plan (complete)

Decision document. No code changes.

### Phase 6C — binding data model decision

- Owner approves storage model (external table vs temporary layout JSON).
- If external table: write migration for `content_template_bindings`.
- Server-only helpers for creating/listing/deleting bindings.
- No inspector UI yet.
- No routes yet.
- Outcome: binding storage exists; nothing writes to it.

### Phase 6D — server routes for content type/field picker

- `GET /admin/content-engine/types`
- `GET /admin/content-engine/types/[key]/fields` (with `?fieldType=` filter)
- `POST /admin/content-engine/types` (create content type)
- `POST /admin/content-engine/types/[key]/fields` (create field)
- No binding routes yet. No inspector UI yet.
- Outcome: the inspector can query and create content types/fields via HTTP.

### Phase 6E — inspector binding UI for one prop only

- Target: `hero.heading` → `text` field.
- Binding panel in the inspector (Content tab bound-state indicator +
  Advanced tab management section).
- `POST /admin/pages/[pageId]/bindings` create route.
- `DELETE /admin/pages/[pageId]/bindings/[id]` delete route.
- `GET /admin/pages/[pageId]/bindings` list route.
- One content type, one field, one binding. No other props.
- Literal fallback is the only fallback policy.
- Outcome: end-to-end editor-first flow proven on one prop.

### Phase 6F — runtime binding resolution prototype

- Load bindings server-side when rendering a page.
- `resolveBindings(layout, bindings, entry, fieldValues)` helper.
- One content entry for the chosen content type.
- Template context is page-based (transitional): `content_template_bindings.page_id` set.
- Public preview renders the entry's `title` field value in the Hero heading
  when an entry context is supplied via URL param or query string.
- No dynamic route segment yet (entries accessed by direct ID or debug route).
- Outcome: the full loop — bind → enter value → see it on preview — works for
  one prop.

---

## 15. Non-goals

The following are explicitly not part of this plan or any immediately subsequent
phase:

- **No DB implementation now.** No migration, no route, no helper. This phase
  is planning only.
- **No binding UI now.** The inspector tabs currently show placeholders.
  This document decides what will go there, but no code is written.
- **No content entries or field values.** `content_entries` and
  `content_field_values` tables are not being added in this phase.
- **No template rendering.** Template objects and single/listing/archive routes
  are deferred.
- **No CPT admin screen.** No "admin → Content Types → New" full-page screen.
  The admin escape-hatch is added only after the editor-first flow works.
- **No repeater, gallery, or relation fields.** These are complexity-multipliers
  that land only after the basic binding prototype is validated.
- **No UX redesign.** The inspector tab shell is the structure. Binding UI
  slots into it; it does not change the surrounding editor chrome.
- **No new packages.** Everything described in this plan is implementable with
  the existing stack (React, Tailwind, Supabase, server fetch).

---

## 16. Open questions for owner

Before Phase 6C implementation can begin, the following questions need answers:

1. **Binding UI location.** Should binding controls appear field-by-field in
   the Content tab (hybrid Option C — recommended), or only in the Advanced
   tab as a table (Option B)? The hybrid is recommended for discoverability;
   the Advanced-only approach is cleaner but risks authors not noticing a
   bound field's state.

2. **Empty bound value fallback.** When a binding exists but the entry has no
   value for the bound field, should the UI fall back to the literal prop value
   silently (recommended), or should it show a visual warning that the fallback
   is active? Recommendation: silent fallback at MVP, optional warning in a
   later phase.

3. **Type creation from inspector.** Should the first prototype allow creating
   a new content type directly from the binding panel (full editor-first flow),
   or only let authors choose an existing content type? Recommendation: allow
   creation from the panel to test the editor-first model end to end.

4. **First binding target.** Should the first prototype target `hero.heading`
   (simplest text binding) or `image.mediaAssetId` (media binding, which
   reuses the existing media picker pattern)? Recommendation: `hero.heading`,
   since it introduces the full binding flow without the complexity of the
   media asset layer.

5. **Entry editing surface.** Should entry field values be edited inside the
   visual editor inspector (inline) or in a separate entry form screen?
   Recommendation: separate entry form first (lower risk, simpler UI), inline
   entry editing deferred to a later phase.

6. **Binding storage in prototype.** Should Phase 6E use the external
   `content_template_bindings` table from day one, or is a temporary binding
   map inside the page's layout JSON acceptable for the first prototype?
   Recommendation: external table from day one; the migration is small and the
   correct model is already designed.

7. **Field key generation.** Should field keys be auto-generated from Hebrew
   labels (e.g. `"כותרת"` → `title` via `normalizeContentKey`) with the author
   confirming, or should the author always type the machine key manually?
   Recommendation: auto-generate and show the suggested key for confirmation.
   Do not auto-apply without showing the key — it is permanent and must be
   reviewed.

---

## 17. Recommendation

### Do not implement binding now.

The technical foundation (content types, content fields, DB schema, server
helpers, `deriveFieldTypeFromWidgetProp`, inspector tab shell) is ready. But
the binding storage table, the entry/value tables, and the inspector UI itself
are not yet implemented. Implementing them incrementally — starting with the
storage decision — is the right order.

### Next phase: Phase 6C — binding storage decision.

The owner should decide:

1. External `content_template_bindings` table (recommended — the plan is
   already designed in `content-engine-plan.md §5`).
2. Or: temporary binding map in `GridPageLayout` JSON for the prototype, to be
   replaced by the external table in Phase 6F.

No UI, no inspector changes, no routes in Phase 6C. Just the DB migration (if
external table) and server-only helpers.

### First implementation target: `hero.heading` → `text` field.

One content type. One text field. One binding. One prop on one widget type.
Proving the full editor-first loop on this single case is more valuable than a
broad implementation that hasn't been validated end to end.

### Keep literal props as the permanent fallback layer.

The widget schema (`WidgetInstance.props`) never changes. Literal props are
always valid and always the fallback. No existing page content is at risk from
adding the binding layer.

### Keep the content engine editor-first.

Every implementation phase must resist the pull toward building the admin
content-type-builder screen first. The editor-first path — bind a prop from
the inspector, create the type/field in the same gesture — is the product
direction to validate.

---

*No application code was created or modified for this document. It is a
planning-only record of the UX model, binding location decision, type
compatibility mapping, and phased implementation proposal.*
