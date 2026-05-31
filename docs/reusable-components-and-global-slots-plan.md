# Reusable Components & Global Slots — Architecture Clarification

> **Phase:** 6AQ (docs-only — no implementation in this document)
> **Date:** 2026-05-31
> **Status:** Architecture clarification for owner review
> **Scope:** No application code, no DB migrations, no routes, no widgets, no
> schema changes, no renderer changes, no packages. This document only defines
> terminology and a recommended future implementation path.

---

## 1. Purpose

The CMS currently has a working **section pattern** feature. It lets an author
save one or more `GridSection` objects as a named, categorized pattern and later
insert a fresh copy of those sections into a page. This is genuinely useful and
should stay.

However, the owner has clarified that section patterns do **not** fully match the
intended model for *reusable complex elements*. The gap is conceptual, not a bug:

- A section pattern, once inserted, **dissolves into ordinary page widgets**.
  Its internal heading/text/button widgets become normal, individually editable
  page widgets. There is no longer any "element" — just a pile of sections and
  widgets that happen to have started life as a pattern.
- The owner wants some created elements/templates — for example a CTA block or a
  Hero composition — to be insertable into a page **as a single item**. Once
  inserted, that item should behave as **one** resizable/movable thing in the
  outer page grid. Its internal widgets should **not** be edited directly inside
  the page. The source should be edited where it was created, and an edit action
  (e.g. double-click) should eventually open that source in its own editor.
- **Header and footer** are a further special case. Beyond being reusable
  elements, they need **assignment rules** so they appear automatically on
  chosen pages (or all pages) without being manually inserted into each one.

This document separates three distinct concepts that have been informally
conflated:

1. **Copy-on-insert section patterns** (what exists today).
2. **Reusable component instances** (the locked, single-item model the owner
   wants).
3. **Global header/footer slots** (site-layout assignment, not page content).

It recommends a phased path to build (2) and (3) **later**, without disturbing
(1) now.

> This is a **terminology and direction** document. Nothing here should be
> implemented in this phase. The immediate page-building workflow continues
> unchanged.

---

## 2. Current Model: Copy-on-Insert Section Patterns

### How it works today

- A saved pattern is a row in the `section_patterns` table. Its `section_json`
  column holds an array of `GridSection` objects (the same shape the page layout
  uses — see `src/lib/grid-cms/schema.ts`).
- Insertion is handled by `cloneSectionsForPatternInsert`
  (`src/lib/content-engine/section-pattern-helpers.ts`). It deep-clones the
  sections, mints **fresh** section and widget IDs, remaps every placement
  `widgetId`, and deep-clones widget `props`.
- `InsertSectionPatternPanel` calls that helper, then hands the cloned sections
  to `insertSectionsFromPattern` in `usePageEditorState.ts`, which appends them
  to `layout.sections` and marks the page dirty.
- The inserted copy is **fully independent**. Editing it does not affect the
  source pattern, and updating the source pattern does not affect any page that
  already used it.
- After insertion, the internal widgets are **ordinary page widgets**. They
  appear individually in the canvas, are individually selectable, and are edited
  through the normal inspector.

### Pros

- **Simple and safe.** No live links, no sync engine, no versioning. A page is
  always a self-contained layout document.
- **Fully editable.** Authors can tweak any inserted section freely — change
  copy, swap an image, adjust the grid — without affecting anything else.
- **No nested-grid complexity.** Everything lives in one flat list of sections
  in one grid model.
- **Proven.** Used successfully to assemble `home-draft`, `about`, the footer
  pattern (Phase 6AL), and the cards patterns (Phase 6AN retry).
- **Great for "starter" sections.** Hero starters, CTA starters, content-block
  starters — anything an author *wants* to customize per page.

### Limits

- **No "element" identity after insert.** The inserted thing is not a unit; it
  is just sections + widgets. You cannot move/resize "the CTA" as one object —
  only its individual widgets.
- **No lock / no encapsulation.** Internal widgets are always directly editable
  in the page. There is no way to present a composition as a sealed item.
- **No source-of-truth link.** There is no "edit the original" affordance,
  because after insert there is no original to point back to.
- **No central update.** Fixing a typo in a pattern does not propagate to the 5
  pages that already used it. Each must be edited by hand (see the footer
  pattern's noted maintenance concern in Phase 6AL).
- **Wrong fit for header/footer.** A footer that should appear on every page must
  currently be inserted into every page as an independent copy. There is no
  assignment rule.

**Conclusion:** Section patterns are excellent for *reusable starter sections*.
They are the wrong tool for *locked, single-item reusable components* and for
*global header/footer slots*. Those need new, separate concepts — not a
modification of section patterns.

---

## 3. Desired Model: Reusable Component / Template Instance

### Terminology chosen

This document uses three terms deliberately:

| Term | Meaning |
|---|---|
| **Reusable Component** | The *feature* / concept as a whole. |
| **Component Source** | The editable master composition, authored once in its own editor context and stored in a `reusable_components` row. |
| **Component Instance** | A reference to a component source embedded in a page as **one** outer grid item (via a `componentInstance` widget). |

**Why this naming, and what was rejected:**

- **"Template" is avoided as the primary term** because the project already uses
  *Content Template* / *Single Template* to mean "a page layout bound to a
  content type that renders entries at public routes" (see
  `content-template-single-model-plan.md`). Reusing "template" here would
  collide with an established, different concept. "Component" is unambiguous.
- **"Symbol" / "linked symbol" is avoided** because it is Figma/Sketch jargon and
  carries assumptions about automatic propagation that we have not yet decided.
- **"Reusable component" + "instance"** mirrors how authors already think about
  Elementor "global widgets", WordPress "synced patterns / reusable blocks", and
  Webflow "components" — the closest mental models to what the owner described.

> Where the owner's brief said "component template instance," read it as:
> **Component Source** (the template) + **Component Instance** (the placed
> reference). The two words name the two ends of the same relationship.

### Behavior of a reusable component

- **Authored once** in its **own editor context** (a dedicated component editor),
  not inside a host page.
- **Contains an internal layout** of atomic widgets (heading, text, button,
  image, cards, etc.) with its own responsive placements — essentially a small,
  self-contained `GridPageLayout`.
- **Inserted into a page as one outer item.** In the page, it occupies a single
  grid cell/placement via a thin `componentInstance` widget that stores only a
  reference (`componentId`), not the inner widgets.
- **Moves/resizes as one unit** in the outer page grid. The author drags or
  resizes "the component," never its internals.
- **Internal widgets are not directly editable in the host page.** The page sees
  a sealed box. To change the inside, the author edits the **component source**.
- **MVP can be fully locked** (no overrides). A later phase may expose a small,
  explicit set of overridable props (e.g. a CTA's headline or button href) —
  but only via a defined override surface, never by exposing all internals.
- **An edit action opens the source.** Double-clicking (or an "Edit component"
  button on the selected instance) opens the component source editor — ideally
  in a new window/tab — so edits happen at the source, in context.
- **Source-update propagation is a deliberate versioning decision**, addressed in
  §7. Updating a source *may or may not* update existing instances; this must be
  chosen on purpose, not by accident.

### How this differs from a section pattern (in one sentence)

> A **section pattern** is a *copy you customize per page*; a **reusable
> component** is a *reference you manage centrally and place as one locked item*.

---

## 4. Relationship to RGL / Nested Grids

The owner asked an important earlier question: **can React Grid Layout (RGL) be
nested inside another RGL?**

### The technical answer

- **Yes, technically.** RGL can be rendered inside a cell of another RGL.
- **But it is risky when both grids are simultaneously *editable*.** Two active,
  draggable, resizable grids competing for the same pointer events create:
  - Drag/drop event capture ambiguity (which grid owns this drag?).
  - Nested resize handles fighting each other.
  - Compaction running at two levels with conflicting results.
  - Width-measurement and breakpoint confusion (inner grid measures the cell,
    outer grid measures the canvas).
  - A confusing UX: it is unclear whether the author is editing the component or
    the page.

This is exactly the class of fragility that already bit the project once — the
Phase 6AN crash came from malformed nested section data missing `layouts`
(see `chamama-cards-patterns-retry.md`). Active-nested-RGL would multiply that
surface area.

### Recommended MVP approach

- **The outer page editor treats a component instance as ONE grid item.** The
  page-level RGL sees a single placement; it does not render an inner editable
  grid.
- **The inner component layout is authored in its own editor context** (a
  separate component editor route), where it is the *only* active RGL.
- **When rendered inside a page**, the inner layout is rendered as a
  **read-only, responsive composition** inside the bounds of the outer item —
  the same way the public renderer already turns a `GridSection` into CSS Grid
  with no RGL.
- **Avoid active-RGL-inside-active-RGL in the first implementation.** One active
  grid at a time. Editing the inside means switching context to the component
  editor.
- **The public renderer remains RGL-free, always.** A component instance renders
  as nested CSS Grid output, never as RGL. This preserves the hard invariant in
  `AGENT_RULES.md` and `VALIDATION_COMMANDS.md` (RGL only ever appears in
  `GridVisualSectionEditor.tsx`).

> **Rule of thumb:** RGL is an *editing* tool, not a *rendering* tool. A
> component instance is rendered (read-only) in the page and only *edited* in its
> own dedicated editor. There is never a need for two live RGL instances at once.

---

## 5. Difference Between Section Patterns and Reusable Components

| Concept | Stored as | Insert behavior | Edited where | Linked to source? | Internal widgets editable in page? | Best use cases |
|---|---|---|---|---|---|---|
| **Atomic widget** | A `WidgetInstance` inside a section's `widgets[]` | Added from the widget palette; becomes a real widget in the section | In the host page inspector | N/A (it *is* the source) | N/A (it is one widget) | Headings, text, buttons, images, cards — the primitives |
| **Section pattern** | `section_patterns.section_json` = `GridSection[]` | Cloned via `cloneSectionsForPatternInsert`; appended as fresh independent sections | In the host page (after it dissolves into normal widgets) | **No** — copy-on-insert, no back-link | **Yes** — fully editable | Reusable *starter* sections an author wants to customize per page |
| **Reusable component / instance** | Source in `reusable_components.layout_json`; page holds a `componentInstance` widget with `componentId` | Inserted as **one** outer grid item referencing the source | **Source** edited in its own component editor; instance only placed/sized in the page | **Yes** — instance references the source | **No** — internals are sealed in the host page | CTA blocks, Hero blocks, repeated promo units, anything that should stay consistent and be managed centrally |
| **Content single template** | A `pages` row + `content_templates` assignment (proposed in `content-template-single-model-plan.md`) | Not "inserted" — it *is* a page layout bound to a content type; renders entries at `/<routeBase>/<entrySlug>` | In the page editor (as a template page) | Bound to a content type via `content_template_bindings` | Yes (it is a page layout) | Rendering many entries (projects, staff, posts) through one layout |
| **Header / footer assignment** | A reusable component **+** a `site_layout_assignments` row (proposed §7) | Not inserted per page — **assigned** by rule (all pages / selected pages / route group / content type) | Source edited in the component editor; assignment edited in a site-layout screen | **Yes** — assignment references a component | **No** — sealed; composed by the renderer, not the page | Site-wide header/nav and footer |

Key reading of the table:

- **The "Linked to source?" and "Internal widgets editable in page?" columns are
  the heart of the distinction.** Section patterns are *unlinked + editable*.
  Reusable components are *linked + sealed*. These are opposite trade-offs, which
  is precisely why they must be **separate features**, not one feature stretched
  to do both.

---

## 6. Header / Footer as Special Global Slots

Header and footer are reusable components **plus** something more: they need
**assignment rules** so they appear automatically.

### Why they are different from ordinary page content

- A footer that belongs on every page should not have to be **manually inserted**
  into every page. Today it is (the Phase 6AL footer is an independent copy on
  each of `home-draft` and `about`), which means every footer fix is a per-page
  edit. That does not scale.
- A header/nav is the same: it is conceptually **site chrome**, not page content.
  It frames the page; it is not part of the page's editorial body.

### Assignment scopes a slot should support

A header or footer assignment should be expressible as one of:

- **All pages** — the default site header/footer.
- **Selected pages** — e.g. a campaign header only on specific pages.
- **Selected route groups** — e.g. everything under a `routeBase` like
  `/projects/*`.
- **Content template pages** — e.g. a specific footer for all `project` single
  pages.
- **Fallback default** — what to use when no more specific rule matches.

### How the renderer should eventually compose a page

Long-term, rendering a public page becomes a **composition** of three layers:

```
┌───────────────────────────────────────────┐
│  assigned HEADER component (by rule)        │  ← site layout slot
├───────────────────────────────────────────┤
│                                             │
│  PAGE layout (sections + widgets)           │  ← page content (today's model)
│                                             │
├───────────────────────────────────────────┤
│  assigned FOOTER component (by rule)        │  ← site layout slot
└───────────────────────────────────────────┘
```

The page author edits the **middle** layer. The header and footer slots are
resolved by the renderer from the assignment rules — not stored in the page
layout. This is the same "resolver-before-render" discipline the content-binding
system already uses: assignments are resolved server-side, then a fully composed,
RGL-free layout is handed to the renderer.

> Until this exists, copy-on-insert footer/nav patterns remain an acceptable
> stopgap (see §12).

---

## 7. Recommended Future Data Model (proposal only — no migrations now)

> The following is a **proposal to record the decision shape**, exactly as
> `content-template-single-model-plan.md` recorded `content_templates` /
> `section_patterns` before they were built. **No migration is written in this
> phase.**

### `reusable_components` — the component source

```
reusable_components
  id            uuid pk
  site_id       uuid  -> sites(id)
  name          text                 -- display name in the component library
  category      text                 -- 'cta' | 'hero' | 'promo' | 'header' | 'footer' | ...
  layout_json   jsonb                -- a self-contained layout (GridSection[] or a small GridPageLayout)
  status        text                 -- 'draft' | 'published' | 'archived'
  created_at    timestamptz
  updated_at    timestamptz
```

- `layout_json` reuses the **existing** canonical schema shape. No new layout
  format. The component editor and the page editor share the same `GridSection`
  model, which keeps the renderer unchanged.
- `status` lets a component be drafted before any page is allowed to reference a
  published version.

### Component instance — a widget prop reference, not a new table

The cleanest MVP is **not** a separate `component_instances` table but a thin
atomic widget that stores a reference:

```
componentInstance widget props
  componentId   string            -- which reusable_components row
  versionId     string | null     -- optional: pin to a frozen version (see versioning)
  overrides     object | null     -- optional: a small, explicit override map (MVP: null/locked)
```

- The page layout already stores widgets as `WidgetInstance` records. A
  `componentInstance` widget fits the existing model perfectly: the page holds a
  **reference**, the renderer resolves the referenced component layout and
  renders it read-only inside the widget's bounds.
- A separate `component_instances` table is only needed if instances must be
  queried/managed independently of their host pages (e.g. "show me every page
  using component X"). That is a later optimization, not MVP.

### `site_layout_assignments` — header/footer slot rules

```
site_layout_assignments
  id            uuid pk
  site_id       uuid  -> sites(id)
  slot          text                 -- 'header' | 'footer'
  component_id  uuid  -> reusable_components(id)
  scope         text                 -- 'all' | 'pages' | 'routeBase' | 'contentType'
  page_id       uuid | null  -> pages(id)        -- when scope = 'pages'
  route_base    text | null                      -- when scope = 'routeBase'
  content_type_id uuid | null -> content_types(id)-- when scope = 'contentType'
  priority      integer              -- higher wins when multiple rules match
  is_active     boolean
  created_at    timestamptz
  updated_at    timestamptz
```

- Resolution: for a given page/route, collect all active assignments for the
  slot, pick the highest-`priority` match, fall back to the `scope='all'`
  default. This is a small, deterministic resolver — no RGL, no client JS.

### Versioning — the deliberate decision

There are three possible instance behaviors. The owner must pick the MVP one:

| Model | Behavior | Pros | Cons |
|---|---|---|---|
| **Linked-live** | Instance always renders the *current* source. Source edit instantly changes every instance. | Central update "just works"; matches header/footer expectation. | A source edit can unexpectedly change many pages; risky without preview. |
| **Frozen-version** | Instance pins `versionId`. Source edits create a new version; instances upgrade explicitly. | Safe, predictable; explicit opt-in to changes. | Requires a versions table + an "upgrade instances" flow. |
| **Copy-on-insert** | Instance is a copy at insert time (≈ today's section pattern). | Simplest; already exists. | Not actually a "component" — defeats the purpose. |

**Recommended MVP:**

- For **header/footer slots** → **linked-live**. That is the whole point of a
  global slot: edit once, update everywhere. Pair it with a preview before
  publish.
- For **in-page component instances** (CTA/Hero) → **linked-live for content,
  locked internals**, but **start without overrides**. If propagation proves too
  surprising in practice, introduce **frozen-version** as the next step. Do
  **not** start with copy-on-insert for components — that is just a section
  pattern wearing a different name.

---

## 8. Recommended MVP Path (phased)

A deliberately small, ordered sequence. Each phase is independently shippable and
does not destabilize the current page-building workflow.

| Phase | Name | Scope | Output |
|---|---|---|---|
| **X1** | Docs & terminology | **This document.** Establish the three concepts and the recommended model. | Agreed vocabulary; no code |
| **X2** | Component source model foundation | DB table `reusable_components` + pure TypeScript types + pure helpers. No UI, no routes beyond CRUD plumbing, no renderer change. | Source records can exist |
| **X3** | Component instance widget | Add a `componentInstance` atomic widget. It renders a referenced component layout **read-only** inside its bounds. **No inner editing from the parent page.** | Components can be placed as one locked item |
| **X4** | Component editor route | A dedicated editor for a component *source* (its own active RGL context). Edit action on an instance opens it. | Components can be authored & edited at source |
| **X5** | Header/footer assignments | `site_layout_assignments` + a site-layout screen to choose a component for the header/footer slot. Renderer composes **assigned header + page + assigned footer**. | True global slots |
| **X6** | Optional overrides / versioning | Expose a small explicit override surface and/or frozen versions, per the §7 decision. | Controlled flexibility |

> **Naming note:** these are placeholder phase IDs (X1–X6) so they do not collide
> with the live `6Axx` sequence. The owner assigns real phase numbers when this
> work is scheduled. X1 (this doc) is the only phase done now.

---

## 9. What NOT To Do Now

Explicit guardrails for this phase and the near term:

- **Do not replace section patterns.** They remain a first-class, supported
  feature for reusable starter sections.
- **Do not convert existing patterns** (`home-draft`, `about`, footer, cards)
  into components. They are working copy-on-insert sections; leave them.
- **Do not add nested active RGL editing inside the page.** One active grid at a
  time (see §4).
- **Do not hard-code a Chamama header/footer** into the engine. Slots and
  components must be generic, site-agnostic data — never Chamama-specific code
  paths (per `chamama-static-site-reference.md` §3).
- **Do not make all components global.** Most components are in-page items.
  Global is a *slot assignment*, an opt-in, not the default.
- **Do not implement any of X2–X6 before the current page-building workflow
  stabilizes.** Cards polish, real pages, and media workflow come first.
- **Do not write migrations, routes, widgets, or schema changes in this phase.**
  This is documentation only.

---

## 10. Impact on Current Roadmap

- **Section patterns remain valid and useful.** Nothing about today's workflow
  changes. Authors keep building pages by inserting and customizing patterns.
- **Cards, nav, footer pattern, anchors, and real-page assembly remain valid.**
  All Phase 6A* work stands. This clarification does not invalidate any of it.
- **The clarification prevents future confusion.** Before this document, "make a
  reusable CTA" was ambiguous — pattern or component? Now the two are named and
  separated.
- **Phase 6AO (cards visual polish) can still happen independently** and is the
  recommended immediate next step. It does not touch any of this.
- **But before building a true template/element system**, this plan should guide
  the design — so the component model is not accidentally reinvented as a
  half-linked section pattern.

---

## 11. Specific Implications for CTA / Hero

- The current `hero` and `cta` widgets are **compound temporary scaffolding**
  (confirmed in `content-template-single-model-plan.md` §13 and `widgets.ts`).
  They were the fast way to prove the binding loop; they are not the final model.
- **Final CTA/Hero should become reusable components**, composed from atomic
  widgets (heading + text + button + image), authored once in the component
  editor.
- A **CTA reusable component inserted into a page should appear as ONE item** in
  the outer grid — a single `componentInstance` placement — not a section that
  dissolves into four separate widgets.
- It should **resize according to its outer bounds** (the page grid placement)
  while its **internal layout follows its own responsive rules** (read-only CSS
  Grid inside the item).
- It should **not expose all internal widgets directly** in the parent page. To
  change the CTA's wording everywhere, edit the component source; to change it
  on one page only, that is what an explicit *override* (X6) is for — not direct
  internal editing.
- **Sequencing caveat (unchanged from the single-model plan):** do not retire
  `hero`/`cta` until atomic widgets are mature *and* the component model (X2–X4)
  exists. Existing `hero`/`cta` instances on published pages must keep rendering
  via literal-prop fallback. Migration is gradual, never a breaking change.

---

## 12. Specific Implications for Header / Footer

- The **footer pattern from Phase 6AL is a good temporary solution.** It makes
  the real pages feel complete today, with no new infrastructure. Keep it.
- **Long-term, the footer should become a reusable component assigned to all
  pages** via a `site_layout_assignments` rule (`slot='footer'`, `scope='all'`)
  — edit once, update everywhere.
- **Header/nav should similarly become a reusable component or site-layout slot**
  (`slot='header'`). The current `nav` widget, inserted per page, is the stopgap.
- **Until the slot system exists, copy-on-insert footer/nav remains acceptable**
  for the current two real pages. The maintenance cost (editing each page
  separately) is low at this scale and is the explicit, accepted trade-off noted
  in the Phase 6AL doc.
- **Migration will be non-destructive:** when slots arrive, the per-page footer
  copies can be removed and replaced by an assignment, page by page, with no
  change to the public output.

---

## 13. Open Questions for Owner

These must be answered before X2+ implementation begins:

1. **Propagation:** Should a reusable component instance update automatically
   when its source changes (linked-live), or only on explicit upgrade
   (frozen-version)? (Recommended: linked-live for slots; linked-live-content +
   no-overrides for in-page MVP.)
2. **Overrides:** Should instances allow local overrides (e.g. a per-page CTA
   headline)? If yes, which props are overridable, and how is the override
   surface defined? (Recommended: none in MVP; add explicitly later.)
3. **Resizing:** Should a component instance be resizable in the outer grid, or
   fixed to a default size? If resizable, does the inner layout reflow to the
   outer size or only to the page breakpoint?
4. **Responsiveness basis:** Should the inner component layout adapt based on the
   **outer item size** (container-responsive) or the **page breakpoint**
   (viewport-responsive)? (The cards widget already uses container-responsive
   grid — that precedent argues for outer-item-size.)
5. **Editor surface:** Should header/footer be edited in the same visual editor
   as pages, or in a separate **global layout editor**? (Recommended: a separate
   site-layout screen for *assignment*; the component editor for *content*.)
6. **Per-type slots:** Should there be different headers/footers per content type
   or per `routeBase` (e.g. a distinct footer on `/projects/*`)? (The proposed
   `scope` column supports this; confirm it is wanted.)
7. **Double-click behavior:** What exactly should double-clicking a component
   instance do — open the source editor in a new tab, open it inline, or show a
   read-only info panel with an "Edit source" button?

---

## 14. Recommendation

1. **Keep current section patterns as copy-on-insert.** They are the right tool
   for reusable starter sections. Do not change their behavior.
2. **Do not retrofit the locked-component model onto section patterns.** The two
   have opposite trade-offs (unlinked+editable vs linked+sealed). Forcing one to
   be the other would break the simple thing that works.
3. **Add a separate future concept — the reusable component / instance** — built
   on its own table (`reusable_components`) and a thin `componentInstance`
   widget, following phases X2–X6.
4. **Treat header/footer as site-layout assignments**, not ordinary page
   sections, in the long term — `site_layout_assignments` resolving an assigned
   header + page + footer at render time.
5. **Continue current immediate work** (Phase 6AO cards polish, real pages, media
   workflow) **but avoid building any new "template/element" features** until the
   terminology and model in this document are confirmed by the owner.

> **Net:** today's section patterns are good and stay. The owner's "insert as one
> locked item, edit at the source, assign header/footer globally" vision is a
> *new, separate* system to be built later, on the path X2 → X6, once the current
> page-building workflow is stable.
