# Content Template & Single Page Model Plan

> **Phase**: 6P (planning only — no implementation in this document)
> **Date**: 2026-05-29
> **Session**: 132
> **Status**: Architecture decision document for owner review
>
> This document does not add routes, migrations, UI, binding targets, packages,
> or application code of any kind. It defines the architectural direction before
> any of those additions are made.

---

## 1. Purpose

### What the current preview resolver proves

Phases 6C through 6O delivered a working vertical slice: page-scoped widget
prop bindings (stored in `content_template_bindings`), a server-side resolver
(`resolvePageBindingsForEntry`), and a public preview route that accepts
`?entryId=<uuid>` or `?contentType=<key>&entry=<slug>` query params. The
resolver patches the page layout with field values from a real content entry
before handing the layout to the unchanged `GridPageRenderer`.

This proves the full binding loop works: define a field, bind a widget prop,
create an entry, set a value, see it rendered at `/preview/[slug]?entryId=...`.
That is real dynamic content rendering.

### The next product questions

Two product questions now arise from that success:

1. **How do content entries become real public pages?** The current
   `/preview/[slug]?entryId=<uuid>` URL is a dev/admin convenience, not a
   stable public URL. There is no canonical route like `/projects/demo-project`.
   Authors cannot share entry-based page URLs with visitors. The CMS needs a
   template/single-page model that assigns a page layout to a content type and
   generates stable public routes.

2. **How do compound website parts like Hero and CTA become reusable patterns
   rather than permanent first-class widgets?** The product owner has stated
   explicitly that in the final product, widgets should be atomic functional
   elements. Hero and CTA are currently compound scaffolding — useful for
   vertical-slice development, but not the intended final architecture. The CMS
   needs a way to create reusable compositions of atomic elements that authors
   can insert into pages, without those compositions becoming permanent widget
   primitives.

### Why decide this now

The Content Engine has proven its core loop. The natural next impulse is to add
more binding targets (`cta.heading`, `cta.body`, `image.mediaAssetId`,
`richText.html`, etc.). However, each new binding target that is added before
the template/routing model is decided:

- Adds bindings to pages rather than templates, which may require a migration
  when templates become first-class objects.
- Adds more compound widget bindings, deepening the investment in `hero` and
  `cta` as permanent primitives before the atomic widget direction is confirmed.
- Requires a resolver extension for each new prop, growing the resolver without
  a generalized target registry yet.

This document decides the architecture direction before those additions compound
the problem. It is a pause point that prevents overbuilding in the wrong shape.

---

## 2. Current Working State

### Content type and field model

- `content_types` and `content_fields` tables (Supabase, RLS enabled).
- Server-only CRUD helpers in `src/lib/cms/content-engine.ts`.
- Protected JSON routes:
  - `GET/POST /admin/content-engine/types`
  - `GET/POST /admin/content-engine/types/[key]/fields`
- `contentTypeKey` is the stable string identifier throughout binding and
  resolution.
- Field types implemented: `text` (binding + editing). Later phases cover
  `textarea`, `richText`, `media`, `url`, `number`, `boolean`, `date`.

### Content entries and field values

- `content_entries` and `content_field_values` tables.
- Server-only helpers in `src/lib/cms/content-entries.ts`.
- Entry list and edit screens at `/admin/content-engine/types/[key]/entries`
  and `/admin/content-engine/entries/[entryId]`.
- Entries always created as `draft`; status management UI deferred.

### Page-scoped bindings

- `content_template_bindings` table (external — outside `pages.layout`).
- Bindings stored per `page_id` (transitional; no first-class template object
  yet).
- Server-only helpers in `src/lib/cms/content-bindings.ts`.
- Protected JSON routes:
  - `GET/POST /admin/pages/[pageId]/bindings`
  - `DELETE /admin/pages/[pageId]/bindings/[bindingId]`
- Widget props unchanged. Layout JSONB unchanged.

### Hero heading/subheading binding UI

- `HeadingBindingPanel` and `SubheadingBindingPanel` — thin wrappers over the
  reusable `WidgetPropBindingPanel`, driven by `useFieldBinding`.
- Both rendered in the inspector below their respective inputs, visible only
  when the full-screen editor provides `pageId` and `widgetId`.
- Binding operations do not mark layout dirty.

### Shared active entry context

- `ActiveEntryContext` lives in `VisualPageEditorShell` as
  `activeEntryByContentType: Record<string, string | null>`.
- All binding panels for the same content type share one selected entry.
- Bidirectional sync: selecting an entry in one panel mirrors to all others for
  the same content type key.
- Does not affect layout dirty state, trigger save, or mutate widget props.

### Preview resolver

- `resolvePageBindingsForEntry()` in `src/lib/cms/content-binding-resolver.ts`.
- Called server-side in `/preview/[slug]/page.tsx` before `GridPageRenderer`.
- Supports `?entryId=<uuid>` (UUID lookup) and `?contentType=key&entry=slug`
  (slug-based lookup).
- Without query params: layout passes through unchanged. Full backward
  compatibility.
- Pure resolver logic in `content-binding-resolver-pure.ts` (`applyHeroBindingsToLayout`
  for heading + subheading). 24 assertions pass.

### Current Hero/CTA widgets as temporary scaffolding

- `hero` and `cta` are registered in the widget registry (`src/lib/grid-cms/widgets.ts`).
- Both are compound: `HeroWidgetProps` includes heading, subheading, CTA label,
  CTA href, background image, and overlay opacity in one widget.
- `CtaWidgetProps` includes heading, body, button label, and button href.
- These widgets are acceptable scaffolding for proving the binding loop. They
  are **not** intended as permanent primitives in the final product.
- The widget schema (`WidgetType`, `WidgetPropsByType`) currently contains only
  these four types: `"hero" | "richText" | "image" | "cta"`.

### Public renderer remains binding-unaware

- `GridPageRenderer` / `SectionRenderer` / `WidgetRenderer` use only the props
  they receive. They do not know whether props were literal or resolved from a
  content entry.
- No RGL imports in any renderer file.
- Resolver-before-render pattern: binding resolution is server-side, upstream of
  the renderer.

---

## 3. Product Clarification: Widgets vs Patterns vs Templates

The product owner has stated explicitly:

> **Widgets should be atomic functional elements. Compound sections like Hero
> and CTA should be created as reusable compositions, not permanent primitives.**

This distinction shapes the entire future architecture. The following definitions
apply throughout this document.

### Atomic Widget / Element

A primitive functional building block. Does one thing clearly and well. Has no
inherent composition — it renders exactly its own function, nothing more.

**Examples:**
- `text` — a text node or paragraph
- `heading` — an `<h1>`–`<h6>` element
- `image` — a single image with optional caption
- `button` — a link/action trigger
- `richText` — sanitised HTML block
- `video` — a video embed or player
- `gallery` — a collection of images
- `form` — a contact or submission form
- `dynamicField` — renders a single bound content field value
- `list` / `query` — renders a list of content entries
- `embed` — an iframe or external embed
- `map` — a geographic embed
- `divider` — a horizontal rule or spacer

The current `richText` and `image` widgets are close to atomic. The current
`hero` and `cta` are **not** — they are compositions.

### Reusable Section Pattern

A saved composition of atomic widgets/elements and grid layout, stored for
re-insertion into pages or templates. **Not a public route by itself.** When
inserted into a page or template, it is copied as editable sections/widgets.
Authors can modify the copy independently; it does not remain globally linked
to the original pattern (in MVP).

This is conceptually similar to a Canva "design option" or Figma component —
a pre-built section that the author drops into their canvas and then customizes.

**Examples:**
- Hero section (heading widget + subheading widget + button widget + background
  image widget, composed into a grid layout)
- CTA strip (heading widget + paragraph widget + button widget)
- Intro section (image widget + heading widget + richText widget)
- Image-text split (image widget on one side, heading + richText on the other)
- Project header (heading, subheading, metadata row, hero image)
- Gallery strip (heading + gallery widget)
- Testimonial strip (quote + name + avatar, repeated via list widget)
- Team card layout (repeated card pattern using image + heading + text)

The current `hero` and `cta` widgets should eventually migrate into reusable
section patterns composed from atomic widgets. They do not disappear — they are
rebuilt as patterns rather than remaining as monolithic widget types.

### Content Template / Single Template

A page-level layout connected to a content type, used to render individual
entries at stable public URLs. When an author marks a page as a single template
for content type `project`, every published `project` entry can be rendered
through that template at its own URL (e.g. `/projects/demo-project`).

A single template:
- Contains a saved layout (sections + widgets + placements) exactly like a
  normal page.
- Has bindings that connect widget props to fields on its assigned content type.
- Has a routing assignment: a `routeBase` (`"projects"`) and an entry slug that
  together form the public URL.
- Is rendered server-side: resolver applies bindings for the requested entry,
  then passes the patched layout to `GridPageRenderer`.

**Examples:**
- Project Single → renders any `project` entry at `/projects/[entrySlug]`
- Team Member Single → renders any `person` entry at `/team/[entrySlug]`
- Article Single → renders any `article` entry at `/posts/[entrySlug]`

### Archive / Listing Template

A page-level layout used to show a collection of entries of a given content type
in a grid, list, or card pattern. Deferred — requires `relation`, `repeater`,
or a `list/query` widget before it can work.

**Examples:**
- Project Archive → `/projects` — shows all published `project` entries
- Staff Directory → `/team` — shows all published `person` entries

---

## 4. Problem to Solve

### Query params are not public URLs

The current `/preview/[slug]?entryId=<uuid>` pattern is an admin/developer
tool, not a production URL strategy. Problems with it as a final solution:

- Exposing raw UUIDs in public URLs is an antipattern.
- The slug in the URL refers to the *template page*, not the *entry*. Visitors
  would all share one URL with different query params — no canonical per-entry
  URL, no shareable links.
- SEO is impossible: search engines see one page at one URL, not individual
  entries with their own metadata.
- No breadcrumbs, no back-navigation, no hierarchical URL structure.

### Authors need a template assignment model

Today, a page layout and its content entry bindings are stored separately but
with no explicit relationship model. There is no way to say: "this page *is* the
single template for content type `project`." Authors cannot navigate from a
content type to its associated template in the admin. Bindings float between a
page and entries with no formal connection.

### Visitors should reach entries through stable URLs

Final URLs should follow patterns like:
- `/projects/demo-project` — a specific project entry
- `/team/yael-cohen` — a specific person entry
- `/posts/2026-showcase-recap` — a specific article entry

These require the CMS to:
1. Know which layout is the single template for each content type.
2. Know the `routeBase` segment for each content type (`"projects"`, `"team"`,
   `"posts"`).
3. Render the template with the matching entry at request time.
4. Handle draft entries correctly (admin preview vs public only for published).

### Compound sections need a home that is not the widget registry

Currently, `hero` and `cta` live in the widget registry alongside `richText`
and `image`. This conflates two different things:
- Atomic rendering primitives (should stay in the registry forever).
- Compound compositions that happen to be useful pre-built (should be patterns,
  not permanent registry entries).

As more atomic widgets are added (`text`, `heading`, `button`, `dynamicField`,
`list`), the widget registry will grow. If compound widgets also remain there,
authors must distinguish between "add a heading widget" and "add a hero section"
— which are at fundamentally different levels of abstraction. The pattern library
and the widget registry need to be separate.

---

## 5. Core Concepts

The following terms are used consistently throughout this document and in all
future planning for this system.

| Term | Definition |
|---|---|
| **Content Type** | A named kind of structured content: `project`, `person`, `article`. Has a machine `key` and human `label`. |
| **Entry** | A single record of a content type. Has `id`, `slug`, `title`, `status`. Field values stored separately. |
| **Field** | A typed slot on a content type: `title` (text), `body` (richText), `mainImage` (media). |
| **Field Value** | The stored value for one entry × one field. |
| **Atomic Widget / Element** | A primitive functional building block (text, heading, image, button, dynamicField, gallery, etc.). Does one thing. |
| **Section** | A grid-layout container holding one or more widgets. Carries `settings` (maxWidth, background, paddingY) and responsive placements. |
| **Reusable Section Pattern** | A saved composition of atomic widgets/elements and layout. Insertable into pages/templates by copy. Not globally linked in MVP. |
| **Page** | A normal CMS page: has a layout, a slug, a title. Not tied to a content type. Authors edit literal props. |
| **Template Page** | A page marked as a single template for a content type. Its layout is rendered with different entries at public routes. |
| **Single Template** | A template page that renders one entry per request at `/<routeBase>/<entrySlug>`. |
| **Archive/Listing Template** | A template page that renders multiple entries at `/<routeBase>`. Deferred. |
| **Binding** | A persisted link between a widget prop (`hero.heading`) and a content field (`project.title`), stored in `content_template_bindings`. |
| **Rendering Context** | Server-side runtime state built per-request: template layout + bindings + entry + field values → effective props. |
| **Public Route Context** | The URL segment structure that maps a route to a template + entry: `/<routeBase>/<entrySlug>`. |
| **Pattern Library** | An admin UI surface from which authors browse and insert reusable section patterns. Similar in concept to a widget palette but at section/composition level. |

---

## 6. Candidate Data Models for Single Templates

### Option A — Add template fields to the `pages` table

Add columns to the existing `pages` table:

```sql
ALTER TABLE pages
  ADD COLUMN page_kind         text DEFAULT 'normal',   -- 'normal' | 'single' | 'archive'
  ADD COLUMN template_content_type_id uuid REFERENCES content_types(id),
  ADD COLUMN route_base        text,
  ADD COLUMN is_active_template boolean DEFAULT false;
```

**Pros:**
- No new table. Simpler migration.
- The editor route (`/admin/pages/[pageId]/editor`) already works for pages; no
  new route needed to edit template layouts.
- `content_template_bindings` already has `page_id` FK — no FK migration needed.

**Cons:**
- Overloads the `pages` table with template semantics. Future agents reading the
  DB schema must understand that a `pages` row can be either a normal page or a
  template.
- `page_kind`, `template_content_type_id`, and `route_base` are null/default for
  all existing and future normal pages — nullable columns increase schema noise.
- Collisions are harder to reason about: a page with a slug `"projects"` and a
  template with `route_base = "projects"` are both rows in the same table.
- Harder to enforce the invariant "one active single template per content type"
  in the DB without a partial unique index.
- When templates become more complex (e.g. multiple templates per content type,
  version history), the `pages` table grows further.

### Option B — Separate `content_templates` table

A dedicated table for template assignments, pointing to an existing page layout:

```sql
CREATE TABLE content_templates (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id             uuid NOT NULL REFERENCES sites(id),
  content_type_id     uuid NOT NULL REFERENCES content_types(id),
  page_id             uuid NOT NULL REFERENCES pages(id),  -- layout lives in pages
  mode                text NOT NULL DEFAULT 'single',      -- 'single' | 'archive'
  route_base          text NOT NULL,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- One active single template per content type per site
CREATE UNIQUE INDEX content_templates_active_single_idx
  ON content_templates (site_id, content_type_id, mode)
  WHERE is_active = true AND mode = 'single';
```

The `pages` row stores the layout; the `content_templates` row stores the
template assignment metadata. The editor works on the page as normal. The public
route resolver joins `content_templates` → `pages` → layout.

**Pros:**
- Clean separation: pages are layout documents, template assignment is a separate
  concern. Neither concept overloads the other.
- The `pages` table remains unchanged. All existing page tooling (editor, publish,
  duplicate, archive) works on normal pages without knowing they can be templates.
- The unique index enforces the "one active template per content type" invariant
  at the DB level without a partial unique across all pages.
- Extensible: `mode` can add `'archive'`, `'listing'`, `'landing'` later.
  `content_templates` can also add `version`, `fallback_template_id`, etc.
  without touching `pages`.
- The `content_template_bindings` table's `page_id` FK already covers the
  existing binding model; the renderer can look up the template by `page_id`
  from `content_templates`.
- Role-based access is cleaner: `content_templates` can have its own RLS policy
  independent of `pages`.

**Cons:**
- Requires a new migration (one table, one index, one unique constraint).
- Two queries instead of one when loading a public route: look up the template
  by route, then load the page layout. (Both are small indexed queries.)
- Duplicating layout between template and page: the layout lives in `pages.layout`,
  not in `content_templates`. This is a feature (reuse the page editing flow)
  but can be surprising if someone edits the page independently.

### Option C — Template assignment via page metadata JSON

Use the existing `pages.metadata` JSONB column (or add a `template_config` JSONB
column) to store template information:

```json
{
  "pageKind": "single",
  "contentTypeKey": "project",
  "routeBase": "projects",
  "isActiveTemplate": true
}
```

**Pros:**
- No new column, no new table.
- Flexible: new template config keys can be added without a migration.

**Cons:**
- Querying by `metadata->>pageKind` requires a functional index or a full scan.
- No FK integrity: `contentTypeKey` in JSONB cannot reference `content_types.key`
  at the DB level.
- No DB-level unique constraint enforcement for "one active template per content
  type."
- Increases the mental surface of `pages.metadata`; future agents must know to
  check JSONB for template semantics.

### Recommendation: Option B — Separate `content_templates` table

Keep pages as layout documents and template assignment as a separate concern.
Do not implement now — define the schema here so the decision is recorded before
more bindings are added.

The migration in Phase 6R (below) will create this table. Between now and Phase
6R, page-scoped bindings (`page_id` FK in `content_template_bindings`) remain
the working model.

---

## 7. Candidate Data Models for Reusable Section Patterns

### Option A — Dedicated `section_patterns` table

```sql
CREATE TABLE section_patterns (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id               uuid NOT NULL REFERENCES sites(id),
  name                  text NOT NULL,
  category              text,              -- 'hero', 'cta', 'gallery', etc.
  thumbnail_media_asset_id uuid REFERENCES media_assets(id),
  section_json          jsonb NOT NULL,    -- one or more GridSection fragments
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
```

When an author inserts a pattern into a page, the `section_json` fragment is
**copied** into the page layout as new sections. The copy is independent — edits
to the page do not update the pattern, and future pattern updates do not
propagate to existing pages.

**Pros:**
- Patterns are first-class DB objects with their own lifecycle (create, edit,
  delete, archive).
- `section_json` stores valid `GridSection[]` fragments — the same shape the
  page layout uses, so no new schema is needed for the renderer.
- Category grouping allows a pattern library UI organized by section type.
- Thumbnails via existing `media_assets` — no new media infrastructure.
- Copy-on-insert keeps pages independent. Simple, safe, no sync complexity.

**Cons:**
- Requires a new migration.
- Pattern updates do not propagate to already-inserted copies. Authors must
  manually update pages if the original pattern changes. (This is intentional
  in MVP; globally linked symbols are deferred.)
- Editing a pattern requires a dedicated admin surface (a pattern editor, or
  a page used as a pattern staging area).

### Option B — Store patterns as special pages

Mark existing pages as pattern sources (via a `page_kind = 'pattern'` flag
or equivalent). When an author inserts a pattern, copy the relevant sections
from that page into the target page.

**Pros:**
- Reuses the existing page editor for pattern authoring.
- No new table — just a flag on an existing concept.

**Cons:**
- Pattern pages appear in the normal pages list unless filtered.
- A "pattern page" has a slug, publish state, SEO metadata, and header — all
  irrelevant to a section pattern. This conflates the page model with the
  pattern model.
- Selecting sections to export from a full page is awkward: which sections
  constitute the pattern? The whole page? A subset?
- Does not solve the thumbnail/category problem cleanly.

### Option C — Store patterns in `site_settings` JSON

Add a `patterns` array to `site_settings.patterns` JSONB, each item holding a
section fragment.

**Pros:**
- No new table.
- Simple for a small number of patterns.

**Cons:**
- No row-level lifecycle (per-pattern create/update/delete) without JSONB
  surgery.
- No FK references (`thumbnail_media_asset_id` cannot FK-reference `media_assets`
  from inside JSONB).
- Hard to paginate or filter patterns at scale.
- Poorly suited for patterns with thumbnails, categories, or version history.
- Makes `site_settings` more complex.

### Recommendation: Option A — Separate `section_patterns` table (defer implementation)

A dedicated table with `section_json` as a `GridSection[]` fragment. Insertion
copies the fragment into the target page layout. No global linking in MVP.

The table is not created yet. This decision records the shape so Phase 6V (below)
can proceed without re-evaluating the architecture.

---

## 8. URL Strategy for Content Single Pages

### What public URLs should look like

A content entry single page should have a stable, human-readable, shareable URL:

```
/projects/solar-lab-2026
/team/yael-cohen
/posts/2026-showcase-recap
```

The URL pattern is: `/<routeBase>/<entrySlug>`.

### Route pattern options

**Option A — Fixed `/<contentTypeKey>/[entrySlug]`**
- URL is determined entirely by the content type key.
- `project` entries → `/project/[slug]`
- Simple, no configuration needed.
- **Cons:** Content type key may be singular machine-form (`project`, not `projects`).
  Authors may want a different public path.

**Option B — Configurable `routeBase` per content type**
- Each content type has a `routeBase` field (`"projects"`, `"team"`, `"posts"`).
- URL: `/<routeBase>/<entrySlug>`.
- Authors choose the URL prefix when assigning a template.
- **Cons:** One more field to configure; two templates could accidentally claim
  the same `routeBase`.

**Option C — Fully custom route pattern per entry**
- Each entry can override its URL entirely.
- **Cons:** Very complex to manage at scale; hard to reason about collisions or
  route tree structure.

**Recommendation: Option B (configurable `routeBase`)**

Store `route_base` on `content_templates`. The public URL becomes
`/<routeBase>/<entrySlug>`. Collision avoidance is handled at the DB level via
a unique constraint on `route_base` across active templates and existing page
slugs.

### Collision avoidance

A `route_base` value must not collide with:
- Existing page slugs (a page with slug `"projects"` would shadow the template
  route for `route_base = "projects"`).
- Other content templates (two templates cannot share the same `route_base`).
- Reserved path segments (`"admin"`, `"preview"`, `"api"`, `"auth"`, `"media"`,
  `"debug"`).

The DB unique constraint on `route_base` across `content_templates` handles the
same-template case. The page-slug collision case requires an application-level
check when assigning a `route_base`.

### Hebrew slugs vs English slugs

- **Entry slugs** (`content_entries.slug`): should be URL-safe ASCII. Hebrew
  text as slug characters (`%D7%A4%D7%A8%D7%95%D7%99%D7%A7%D7%98`) is valid
  per RFC 3986 but degrades in copy-paste, analytics tools, and social previews.
  Recommendation: require ASCII slug at entry creation; optionally auto-generate
  from the entry title via `normalizeContentKey` (drops Hebrew, replaces spaces
  with hyphens, lowercases). **Owner decision needed** (see §18).
- **Route base**: should be ASCII (`"projects"`, `"team"`). Hebrew route bases
  are technically valid but uncommon in admin tools.

### Draft and preview route behavior

- Public route `/<routeBase>/<entrySlug>` returns 404 if the entry is `draft`
  or `archived`.
- Admin preview uses query-param form: `/preview/[templateSlug]?entryId=<uuid>`.
  This continues to work for draft entries — query-param preview is always
  admin-only.
- Later: a dedicated admin preview route could be `/preview/template/<templateId>?entryId=<uuid>`
  to decouple the preview URL from the page slug.

---

## 9. Rendering Model for Public Single Route

### Flow at request time

```
1. Request arrives: GET /<routeBase>/<entrySlug>

2. Route handler (Next.js dynamic route) receives routeBase + entrySlug.

3. Look up active single template:
   SELECT ct.*, p.layout
   FROM content_templates ct
   JOIN pages p ON p.id = ct.page_id
   WHERE ct.site_id = 'local-site'
     AND ct.route_base = routeBase
     AND ct.mode = 'single'
     AND ct.is_active = true
   LIMIT 1

4. If no template found → 404.

5. Look up entry:
   SELECT * FROM content_entries
   WHERE content_type_id = ct.content_type_id
     AND slug = entrySlug
     AND status = 'published'
   LIMIT 1

6. If no entry found → 404.

7. Load field values for the entry:
   SELECT cfv.*, cf.key AS field_key
   FROM content_field_values cfv
   JOIN content_fields cf ON cf.id = cfv.field_id
   WHERE cfv.entry_id = entry.id

8. Load enriched bindings for the template's page:
   SELECT ctb.*, cf.key AS field_key, ct.key AS content_type_key
   FROM content_template_bindings ctb
   JOIN content_fields cf ON cf.id = ctb.field_id
   JOIN content_types ct ON ct.id = ctb.content_type_id
   WHERE ctb.page_id = ct.page_id  -- or template_id once first-class

9. Apply resolver (existing resolvePageBindingsForEntry pattern):
   resolvedLayout = applyHeroBindingsToLayout(layout, bindings, fieldValues)
   -- future: generalize to all widget/prop types

10. Resolve media assets:
    mediaAssets = resolveMediaAssets(resolvedLayout)

11. Load site theme:
    theme = getSiteTheme('local-site')

12. Render:
    <ThemeVariables theme={theme}>
      <GridPageRenderer layout={resolvedLayout} mediaAssets={mediaAssets} />
    </ThemeVariables>
```

### Key architectural constraints

- **Public renderer remains binding-unaware.** `GridPageRenderer`,
  `SectionRenderer`, `WidgetRenderer` receive only resolved widget props. No
  imports from `content-engine`, `content-bindings`, or any binding layer.
- **Resolver-before-render pattern preserved.** Binding resolution is server-side,
  upstream of the renderer. This invariant must not be violated.
- **Literal widget props remain the fallback.** If a binding exists but the
  entry has no value for the bound field, the literal widget prop is used.
  The public page never crashes on a broken binding.
- **Public renderer must not query Supabase per widget.** All data is loaded
  once per request (steps 3–11 above), not re-fetched per widget at render time.
- **No RGL imports in the public route.** The dynamic route handler is a
  server component; RGL must never be imported there.

---

## 10. Rendering Model for Reusable Section Patterns

### What a reusable section pattern is not

A reusable section pattern is **not**:
- A public URL by itself. It has no slug, no route, no page.
- A widget type registered in `widgetRegistry`. It is not added via the widget
  palette.
- A globally linked symbol. In MVP, it is a saved fragment for insertion, not a
  live reference.

### How insertion works

1. Author browses the pattern library in the editor (a separate UI panel from
   the widget palette).
2. Author selects a pattern (e.g. "Hero section").
3. Editor copies the `section_json` fragment from the pattern record into the
   current page layout as new `GridSection` objects.
4. The new sections are editable: the author modifies heading text, swaps images,
   adjusts layouts — all using existing section/widget editor tools.
5. Changes to the page do not affect the pattern record. Changes to the pattern
   record do not affect previously inserted pages.
6. No binding information is copied from the pattern — bindings are page-specific
   and must be set up separately after insertion.

### Conceptual migration of Hero and CTA

The current `hero` widget type is a compound object. Its replacement in the final
architecture looks like:

- **Atomic widgets introduced**: `text`, `heading`, `image`, `button`,
  `dynamicField`.
- **Hero section pattern created**: a `section_patterns` record with a
  `section_json` that contains a `GridSection` with:
  - One `heading` widget (binds to `project.title` when inserted into a template)
  - One `text` widget (binds to `project.subheading`)
  - One `button` widget (links to CTA href)
  - One `image` widget as background (binds to `project.heroImage`)
- Authors insert the Hero pattern, customize it, and set up bindings as needed.
- The `hero` widget type remains in the registry during the migration period.
  It is removed only once the pattern replacement is mature and existing content
  has been migrated.

**Do not remove `hero` or `cta` from the widget registry now.** Migration is
a separate phase (Phase 6W below) that requires atomic widgets to be mature first.

---

## 11. Template Editor UX

### Single template UX

**Marking a page as a template:**

A normal page is marked as a single template through a page settings affordance
in the editor (e.g. a "Page type" selector in the editor top bar or page
settings panel). Options:

- Normal page (default)
- Single template → content type picker + route base field appear
- Archive/listing template (deferred)

When "Single template" is selected:
1. A content type picker appears (fetches from `GET /admin/content-engine/types`).
2. A `routeBase` field appears (pre-filled from a suggestion based on the content
   type key, e.g. `project` → `"projects"`).
3. The template assignment is saved to `content_templates` (not to `pages.layout`).
4. The page editor continues to function identically — the author edits the
   layout, places widgets, and sets up bindings through the existing binding
   panels.
5. A "Preview with entry" selector appears in the editor (uses `ActiveEntryContext`)
   so the author can preview the template with different entries.

**Binding in a template editor:**

Binding panels work identically to page-scoped bindings today. The only
difference: bindings will eventually point to a `template_id` FK instead of
`page_id` FK in `content_template_bindings`. This migration happens in Phase 6R
when `content_templates` is created.

### Section pattern UX

**Saving a pattern:**

1. Author selects one or more sections in the editor.
2. Author chooses "Save as reusable pattern" (a section context menu action or
   inspector button).
3. A dialog asks for: pattern name (Hebrew allowed), category.
4. Optionally, a thumbnail is generated or chosen from media assets.
5. The selected sections' `GridSection[]` fragment is serialized and stored in
   `section_patterns.section_json`.

**Inserting a pattern:**

1. A pattern library panel (separate from the widget palette) shows available
   patterns with thumbnails and names.
2. Author drags a pattern into the canvas, or clicks to append it.
3. The pattern's `section_json` is copied into the layout as new sections.
4. The author edits the copy normally.

This UX feels similar to a Canva "design options" panel or Figma component
insertion — a catalog of ready-made compositions that the author customizes per
use.

---

## 12. Relationship to ActiveEntryContext

`ActiveEntryContext` is **editor preview state only**. It stores which entry is
currently selected per content type key in the editor session. It does not
affect layout dirty state, does not trigger saves, and does not mutate widget
props.

In a template editor, `ActiveEntryContext` becomes the primary mechanism for
choosing which entry the author previews the template against. In that context:

- The editor exposes a page-level entry selector (content type is fixed by the
  template assignment; only the entry varies).
- The selected entry drives all binding panels' resolved value previews.
- The selected entry determines the `?entryId=...` query param on the preview link.
- The selected entry does not affect the published template layout in any way.

`ActiveEntryContext` can be lifted or extended in a future phase into a visible
template preview selector bar (showing the current entry name with a dropdown
to switch), but its state model remains the same: per-content-type selected
entry ID, stored in the editor shell, not persisted.

**Multiple binding panels for the same content type must continue to share one
selected entry.** This invariant is already implemented and must be preserved in
all future binding panel extensions.

---

## 13. Relationship to Atomic Widget Roadmap

### Why the current registry is compound

The current widget registry contains `hero` and `cta` because they were the
fastest way to prove the binding loop end-to-end. A hero widget with heading,
subheading, CTA label, CTA href, and background image in one `WidgetInstance`
is simpler than assembling those parts from separate atomic widgets — when the
goal is to test the binding resolver, not to design the final widget model.

That vertical-slice goal is now achieved. The registry should not grow by adding
more compound widgets.

### First atomic widgets needed

The following atomic widget types are prerequisites before `hero` and `cta` can
be retired into patterns:

| Widget type | Purpose | Replaces |
|---|---|---|
| `text` | Short text paragraph | Parts of `cta.body` |
| `heading` | `<h1>`–`<h4>` element | Parts of `hero.heading`, `cta.heading` |
| `button` | Link/action button | `hero.ctaLabel/ctaHref`, `cta.buttonLabel/buttonHref` |
| `dynamicField` | Renders a single bound field value inline | Foundation for text/media bindings |
| `media` (or augmented `image`) | Full-bleed or contained image/video | `hero.backgroundMediaAssetId` |

Adding these atomic types allows the following pattern compositions:

- **Hero pattern**: grid section with full-bleed `media` widget + `heading`
  widget + `text` widget + `button` widget.
- **CTA pattern**: grid section with `heading` widget + `text` widget +
  `button` widget.

### Migration plan for compound widgets

**Do not remove `hero` or `cta` now.** The migration must be gradual:

1. **Phase 6W** (below): inventory which compound widgets stay temporarily and
   identify the first atomic widgets that replace them. No code change.
2. Add atomic widget types to the registry in a later phase.
3. Build Hero/CTA section patterns using the new atomic types.
4. New templates and new pages use patterns; existing pages keep their compound
   widgets.
5. Existing `hero` and `cta` widget instances on published pages remain valid
   forever (literal prop fallback; no breaking change).
6. When enough time has passed and no active page uses compound widgets, remove
   `hero` and `cta` from `WidgetType` with a migration that converts any
   remaining instances to the pattern equivalent.

---

## 14. What Should Not Happen

The following patterns are explicitly rejected. Future agents and implementation
phases must not introduce these:

- **Storing entry IDs inside widget props** — widget props are literal values and
  cannot carry DB references. Bindings live externally in `content_template_bindings`.
- **Storing dynamic values inside layout JSON** — `pages.layout` holds literal
  `WidgetInstance` props, not binding metadata or resolved field values.
- **Persisting the active preview entry as layout state** — `ActiveEntryContext`
  is ephemeral editor state. It must not be saved to the DB or included in
  `pages.layout`.
- **Creating one page per entry manually** — for 50 project entries, there should
  be one single template and 50 entries, not 50 pages.
- **Making the public renderer query Supabase per widget** — all DB queries for a
  public route happen in the server component, before the renderer. The renderer
  is a pure React function.
- **Building more compound widgets as permanent primitives** — adding `card`,
  `banner`, `feature`, `testimonial`, etc. to `WidgetType` before the atomic
  widget model is established compounds the migration problem.
- **Building a full CPT builder UI before the template model is clear** — the
  admin content type editor is a power-user escape hatch, not the primary UX
  path. It should not be the first thing built after this plan.
- **Making inserted section patterns globally linked by default in MVP** — patterns
  are copied on insertion. No live link between the pattern record and the pages
  that used it. Global linked symbols are a later feature, not MVP.
- **Forcing every reusable section pattern to have a public URL** — patterns are
  layout fragments, not pages. They have no route.

---

## 15. Incremental Roadmap

### Phase 6Q — Template and pattern model decision

- Final owner decision on `content_templates` table structure.
- Final owner decision on `section_patterns` table structure.
- Answers to open questions in §18 recorded.
- Output: approved data model specs (may be a short addendum to this document).
- No code. No migrations.

### Phase 6R — Single template data model

- DB migration for `content_templates` table (columns: `id`, `site_id`,
  `content_type_id`, `page_id`, `mode`, `route_base`, `is_active`,
  `created_at`, `updated_at`).
- Server-only CRUD helpers for `content_templates`.
- Migrate `content_template_bindings` to support `template_id` FK alongside
  existing `page_id` FK (additive; existing bindings unchanged).
- No public route yet. No admin UI yet.
- Validation: `tsc --noEmit`, `npm run build`, resolver assertions still pass.

### Phase 6S — Admin assignment UI

- Mark a page as a single template in the editor page settings panel.
- Content type picker (reuses `GET /admin/content-engine/types`).
- Route base field (text input, collision check against existing page slugs).
- Saves a row to `content_templates` via a new protected route.
- No public route yet.

### Phase 6T — Template editor preview entry selector

- Page-level active entry selector visible in the editor (page settings panel
  or top bar) when the page is a single template.
- Uses existing `ActiveEntryContext` — no new state model.
- Shows the currently selected entry for the template's content type.
- Drives the "Preview with entry" link in the top bar.

### Phase 6U — Public single route

- Dynamic route handler: `src/app/[routeBase]/[entrySlug]/page.tsx`
  (or equivalent Next.js App Router pattern that avoids collisions with
  `/admin`, `/preview`, `/auth`, `/media`, `/debug`).
- Resolves: `content_templates` by `routeBase` → `pages` by `page_id` →
  `content_entries` by `entrySlug` and `content_type_id`.
- Renders 404 for draft or archived entries.
- Applies existing resolver pipeline (bindings + field values + media assets).
- Renders with `GridPageRenderer` — public renderer unchanged.

### Phase 6V — Reusable section pattern foundation

- DB migration for `section_patterns` table.
- Server-only CRUD helpers.
- Admin pattern list screen.
- "Save as pattern" action in the editor (exports selected sections to
  `section_patterns.section_json`).
- "Insert pattern" in editor: copies `section_json` into the current layout
  as new sections.
- No globally linked symbols. Copy-on-insert only.

### Phase 6W — Atomic widget roadmap

- Inventory of compound widget usage in existing pages.
- Specification of first atomic widget types needed (`heading`, `text`,
  `button`, `dynamicField`).
- Decision: which compound widgets stay temporarily and until when.
- Output: atomic widget spec document.
- No code in this phase.

### Phase 6X — Archive/listing planning

- Deferred until `relation` or `list/query` widget and `repeater` field types
  are available.
- No implementation until single template routing is stable and widely used.

---

## 16. Risks

| Risk | Description | Mitigation |
|---|---|---|
| **Route collisions** | A `routeBase` matching an existing page slug causes ambiguity in Next.js routing. | Application-level check when assigning `routeBase`; DB unique constraint across templates. |
| **Draft vs published templates** | A template page in draft state should not serve public routes. | `content_templates.is_active` + require `pages.status = 'published'` for the template page to serve public routes. |
| **Draft vs published entries** | Published template + draft entry = 404 is the correct behavior. | Public route handler filters `content_entries.status = 'published'` only. |
| **Template deletion** | Deleting a template page removes the layout that all entries depended on. | Soft-delete or archive the template page; do not hard-delete pages associated with active templates. |
| **Entry status lifecycle** | Entries need `draft → published → archived` flow, but current entry admin has no publish UI. | Phase 6T or 6U to add entry publish action; entries stay in draft until explicitly published. |
| **SEO metadata for entries** | Entry-based pages need per-entry `<title>`, `<meta description>`, `og:image`. | Add `seoTitle`, `seoDescription`, `seoImage` fields to `content_entries` or as bound template slots. |
| **Localized / Hebrew slugs** | Entry slugs must be URL-safe; Hebrew titles may not auto-generate clean slugs. | Require explicit ASCII slug at entry creation; surface a normalizer suggestion from Hebrew title. |
| **Performance / caching** | Each public entry URL does multiple DB queries (template, entry, bindings, values, media). | Next.js page caching + ISR for published entries; cache invalidation on entry publish. |
| **Permission boundaries** | Template editors should not be able to delete the underlying page directly. | Admin UI guards; future role-based restrictions. |
| **Pattern versioning** | A pattern is updated but all previously inserted copies are stale. | By design in MVP: copy-on-insert, no propagation. Document this clearly to authors. |
| **Pattern update propagation** | Authors expect updating a pattern to update all pages that used it. | Linked symbols are deferred; MVP is copy-on-insert. If owner wants propagation, design a sync phase. |
| **Normal page vs template confusion** | Authors may not understand that a template is a page. | Clear labeling in the admin UI: "Single Template" badge on the page list for template pages. |
| **Overbuilding patterns before atomic widgets are strong** | A Hero pattern composed of compound widgets still uses `hero` widget type. | Pattern composition should wait until at least `heading`, `text`, and `button` atomic widgets exist. |

---

## 17. Recommendation

The following recommendations are the output of this planning document. They
represent the agreed architectural direction for the CMS before any Phase 6Q+
implementation begins.

**Stop adding more widget-prop bindings for now.** The `hero.heading` and
`hero.subheading` bindings have proven the binding model. Adding `cta.heading`,
`cta.body`, `image.mediaAssetId`, `richText.html` should wait until:
- The template model is decided (§6 recommendation: `content_templates` table).
- The atomic widget direction is confirmed (§13 recommendation: `heading`,
  `text`, `button`, `dynamicField` first).
- Whether `cta` and `hero` should remain as compound widgets or be migrated to
  patterns is decided.

**Design the template/single model first.** The `content_templates` table in
Option B is the recommended data model. It keeps pages as layout documents,
keeps template assignment as a separate concern, and enables the public route
model without overloading the `pages` table.

**Design the reusable section/pattern model alongside it.** The `section_patterns`
table in Option A is the recommended model. Copy-on-insert, no global linking in
MVP.

**Keep the query-param preview as the dev/admin preview path.** `/preview/[slug]?entryId=<uuid>`
continues to work for draft entries and admin QA. It does not need to be removed.

**Preserve the resolver-before-render architecture.** All future content
resolution (entry values → effective widget props) must happen server-side,
before `GridPageRenderer` is called. The renderer must remain binding-unaware.

**Preserve the atomic-widget direction.** Do not add new compound widget types
to `WidgetType`. When the pattern system is ready, existing compound widgets
should be migrated into patterns composed from atomic types.

**Treat current Hero and CTA as temporary scaffolding.** They are valid
development tools. They are not permanent architectural primitives. Their
eventual replacement is planned but not urgent — it requires atomic widgets
to exist first.

---

## 18. Open Questions for Owner

The following questions require explicit owner decisions before Phase 6Q
implementation can begin.

1. **Should public entry URLs use Hebrew slugs or English slugs?**
   Recommendation: ASCII slugs, normalized from English or auto-suggested from
   Hebrew titles via `normalizeContentKey`. Hebrew slugs are technically valid
   but degrade in sharing and analytics contexts.

2. **Should the `routeBase` be editable per content type independently of the
   content type key?**
   Recommendation: yes — the public path (`"projects"`) should be independent
   of the machine key (`"project"`) so Hebrew-speaking admins can use
   any English URL segment they prefer.

3. **Can one content type have multiple single templates?**
   Example: `project` could have a "Full" and "Minimal" template. The DB model
   (unique index on active + content type + mode) currently allows only one
   active single template per content type. Is this constraint correct?

4. **Does each entry need its own SEO fields (`seoTitle`, `seoDescription`,
   `seoImage`)?**
   Recommendation: yes, eventually — but this can be deferred to the Phase 6U
   public route implementation. For now, entries can inherit from the template
   page's SEO metadata.

5. **Should template pages and content entry routes share the same URL namespace?**
   Example: if a normal page exists at slug `"projects"` and a template has
   `routeBase = "projects"`, which wins? Recommendation: require that no normal
   page slug matches any active template's `routeBase` — enforced at assignment
   time.

6. **Should the template itself need to be published separately from entries?**
   Recommendation: the template page must have `status = 'published'` for any
   entry route to be publicly accessible. Unpublishing the template takes all
   entries offline. This mirrors how pages work today.

7. **What happens if a template page is archived or deleted?**
   Should all entries return 404? Should the `content_templates` row be
   cascaded? Recommendation: soft-delete only; require `is_active = false` on
   the template before the page can be archived.

8. **Do we need archive/listing templates before single templates?**
   Recommendation: no — single template first (one entry per URL), archive
   later (listing of entries). Authors can create a manual archive page using
   existing page + content entry list tools in the interim.

9. **Should reusable section patterns be copied or globally linked when inserted?**
   Recommendation: copied (MVP). Globally linked symbols add sync complexity
   that is not needed for the first version. Owner should confirm.

10. **Should pattern updates propagate to existing pages?**
    Recommendation: no in MVP (copy-on-insert). If owner wants propagation,
    design a "linked pattern" feature separately. This is a significant
    complexity addition.

11. **What are the first atomic widgets needed before Hero/CTA can be retired
    as compound primitives?**
    Candidates: `text`, `heading`, `button`, `dynamicField`. Owner should
    confirm which ones are the highest priority and whether any other atomic
    elements are missing from the list.

12. **Should school-specific modules (timetable, room booking, event calendar)
    reuse the same content engine?**
    They likely have their own data models and routes. Understanding whether
    they will bind to the same `content_types` → `content_entries` system
    affects the long-term complexity of the content engine schema.

---

*No application code was created or modified for this document. It is a
planning and architectural decision record.*

*References:*
- `docs/content-engine-plan.md` — original content engine architecture
- `docs/content-engine-checkpoint.md` — Phase 6I checkpoint and strategic options
- `docs/content-binding-abstraction-plan.md` — binding UI abstraction plan (Phase 6J)
- `docs/content-binding-ux-plan.md` — binding UX plan (Phase 6B)
- `docs/content-entry-editing-surface-plan.md` — entry authoring surface plan (Phase 6G)
- `docs/editor-ux-architecture-plan.md` — editor UX architecture and redesign plan
- `docs/editor-component-boundary-map.md` — component boundary classification
- `src/lib/grid-cms/schema.ts` — canonical layout schema
- `src/lib/grid-cms/widgets.ts` — widget registry
- `src/lib/content-engine/types.ts` — content engine types
- `src/lib/cms/content-binding-resolver-pure.ts` — pure resolver helpers
- `src/app/preview/[slug]/page.tsx` — current preview route
