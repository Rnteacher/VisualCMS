# Unified Component Model — Architecture Reframing

> **Phase:** X5.6A (docs-only — no implementation in this document)
> **Date:** 2026-06-01
> **Status:** Conceptual/product-model correction for owner alignment
> **Scope:** No application code, no DB migrations, no routes, no widgets, no
> schema changes, no renderer changes, no editor changes, no data changes, no
> packages. This document corrects terminology and the product model and proposes
> a future implementation sequence. Nothing here is built in this phase.

> **Relationship to prior docs:** This document supersedes the *framing* (not the
> implementation) of `reusable-components-and-global-slots-plan.md` (Phase 6AQ).
> Phase 6AQ correctly separated three concepts so they would not be conflated
> while they were built (X2–X6). That separation was the right *engineering*
> stepping stone and remains valid in the code. This document corrects the
> *product* model: those separated concepts should converge — at the user/editor
> level — into a single "typed design unit" abstraction. The current separate
> storage stays for now; the convergence is conceptual first.

---

## 1. Purpose

After Phases X2–X6 and the X5.5 global nav/footer migration, the implementation
has four distinct, working building-block concepts:

- `pages.layout` — page content layouts
- `reusable_components.layout_json` — reusable component sources
- `section_patterns.section_json` — copy-on-insert starter snippets
- `site_layout_assignments` — header/footer slot assignment rules

Each works. But the **product model** built around them separates "pages" and
"reusable components" and "site layout assignments" too strongly. The owner has
clarified that, at the level of the user and the editor, these should not feel
like fundamentally different kinds of things managed in fundamentally different
screens.

This document corrects the conceptual model **before more UI is built** on top of
the over-separated framing. The correction: **every editable site building block
is a typed component/unit.** A page is one kind of unit (a publishable, routable
one). A header is another kind (a unit with assignment settings). A hero, CTA,
card, form, section, single template, archive template, and blank block are all
units too — differing by *type*, *settings*, and *containment/routing rules*, not
by being a categorically separate concept with its own separate editor.

This is a docs-only alignment phase. It does not change code, data, or the
current page-building workflow.

---

## 2. Owner Clarification

The owner clarified the intended product model as follows:

- **Everything is a component/unit.** Pages, sections, heroes, CTAs, cards, forms,
  galleries, headers, footers, single templates, archive templates, and custom
  blocks are all editable site components/units.
- **Pages/templates are the publishable/routable units.** A page is ultimately
  what gets published as a route, but it is still a component-like unit that can
  contain other units. A single template and an archive template are also
  component-like units, with special routing/content settings.
- **Header/footer are components with assignment settings.** A header/footer is
  not merely an assignment row managed from a separate admin page. It is a
  component with general settings, and *inside its own general settings* there
  are assignment controls determining where it appears.
- **One editor experience for all unit types.** Editing a page, footer, header,
  hero, form, or section should not feel like a different editor. It should be the
  same visual editor in a different context.
- **The creation screen offers typed units.** The main creation screen should let
  the user create different kinds of units: page, section, hero, CTA, card, form,
  gallery, nav/header, footer, pricing, FAQ, blank component, etc.
- **Recursion must be prevented.** Components containing components can create
  cycles. The model must include cycle prevention and depth limits.
- **Future: multiple projects/sites.** Long term, the CMS should support more than
  one project/site per user or organization. A project roughly means a separate
  website or site workspace. *(Not an implementation target now.)*
- **Future: reusable/shared components across projects.** Users should eventually
  be able to reuse components across multiple projects, and to share components
  with other users. *(Not an implementation target now.)*

The future-facing clarifications are explicitly **not to be implemented now**.
The architecture document must only avoid naming/modeling decisions that make
those futures harder. In particular, the current `local-site` / `site_id` usage
is acceptable scaffolding but should be treated as a **future project/site
boundary**, not as a permanent global singleton.

---

## 3. Current Technical Model

The implementation today has four backing concepts.

| Concept | Backing store | What it is | Status |
|---|---|---|---|
| **Page layout** | `pages.layout` (jsonb) | A `GridPageLayout` of sections + widgets rendered as a route at `/preview/[slug]` (and content single routes). | Works |
| **Reusable component** | `reusable_components.layout_json` (jsonb array) | A self-contained source layout, edited in its own `/admin/components/[id]` editor, referenced by a `componentInstance` widget and by slot assignments. | Works |
| **Section pattern** | `section_patterns.section_json` (jsonb array) | A copy-on-insert starter snippet; on insert it is cloned (fresh IDs) and dissolves into ordinary page widgets. | Works |
| **Site layout assignment** | `site_layout_assignments` (row) | A rule binding a reusable component to a `header`/`footer` slot with a scope (`all` / `page` / `route_base` / `content_type`) and priority. | Works |
| **`componentInstance` widget** | A widget inside a page/component layout | A thin reference (`componentId`) that the renderer resolves to a reusable component, rendered read-only as nested CSS Grid; depth-capped at 1. | Works |
| **`SiteLayoutComposition`** | Renderer component | Composes assigned-header + page + assigned-footer around public page rendering; RGL-free; emits `data-site-layout-slot`. | Works |

### What works

- Layouts persist and render correctly, RGL-free, with canonical
  `col/row/colSpan/rowSpan` placements.
- Reusable components can be authored, published, placed as locked single items,
  and assigned to global header/footer slots.
- Real pages (`home-draft`, `about`, `projects`, `contact`) now use all-scoped
  global header/footer slots (X5.5), removing per-page footer/nav duplication.

### What feels wrong (conceptual friction surfaced after X5.5/X6)

1. **The global header/footer appear in the public preview but not in the page
   editor.** An author editing a page sees only the middle (page) layer; the
   chrome that will frame it is invisible during editing.
2. **`/admin/site-layout` feels like a separate management product**, disconnected
   from the editor where the header/footer content actually lives. Assignment is
   divorced from the thing being assigned.
3. **`/admin/components/[componentId]` feels like *another* editor.** The owner
   expects the *same* editor experience for every editable unit — a page and a
   component should be the same editor in different contexts, not two editors.

### Framing conclusion

The current implementation is a **valid technical stepping stone**. The tables
and renderer are sound and should not be torn down. What needs correcting is the
**conceptual/product model and the UX built on top of it**, *before* more UI is
added that hardens the over-separation. The reframing is conceptual first; DB
consolidation can be deferred (see §13).

---

## 4. Target Product Model: Unified Design Units

### Terminology

This document adopts **`DesignUnit`** as the conceptual abstraction (working term;
the owner may rename).

**Why `DesignUnit` over the alternatives:**

- **`SiteComponent`** — reasonable, but "site" prematurely implies a single-site
  scope, which conflicts with the future multi-project model (§9). A unit may
  belong to a project, or to a workspace library spanning projects.
- **`ComponentUnit`** — redundant ("unit" and "component" overlap).
- **`DesignUnit`** — neutral about scope and about whether the unit is a page, a
  fragment, or chrome. It reads as "an editable design building block," which is
  exactly the shared abstraction. It also avoids colliding with the word
  "component" already used narrowly for `reusable_components` and the
  `componentInstance` widget.

> `DesignUnit` is a **conceptual umbrella**, not a near-term table. In code today
> a unit is physically a `pages` row *or* a `reusable_components` row. The
> abstraction names the shared idea so the editor and creation UX can treat them
> uniformly without forcing immediate storage consolidation.

### Conceptual fields

Not every field applies to every type. A `DesignUnit` conceptually carries:

| Field | Meaning | Applies to |
|---|---|---|
| `id` | Unit identity | all |
| `projectId` / `siteId` | Owning project/site (today: `local-site`) | project-scoped units |
| `ownerId` / `workspaceId` | Future: owning workspace/user for cross-project library | future workspace-scoped units |
| `kind` / `type` | `page` \| `section` \| `hero` \| `cta` \| `card` \| `form` \| `gallery` \| `header` \| `footer` \| `singleTemplate` \| `archiveTemplate` \| `custom` | all |
| `layout` | The canonical `GridPageLayout` / `GridSection[]` content | all |
| `settings` | Type-specific settings bag (see below) | all (shape varies by type) |
| `status` | `draft` \| `published` \| `archived` | all |
| `assignmentSettings` | Where this unit appears (slot + scope + priority) | header/footer (and any future "chrome" type) |
| `routeSettings` | Slug / route base / publish / SEO | page, singleTemplate, archiveTemplate |
| `contentBindingSettings` | Content type + binding configuration | singleTemplate, archiveTemplate, content-bound units |
| `librarySettings` | Future: sharing/visibility (project-local / workspace / shared/public) | future |
| `createdAt` / `updatedAt` | Timestamps | all |

### Type-specific settings (the key point)

The unifying idea is **one abstraction, type-varying settings**:

- **page** → route/slug, publish state, SEO, optional template assignment.
- **singleTemplate / archiveTemplate** → content-type binding, route base,
  list/single mode, content routing settings.
- **header / footer** → **assignment settings** (where it appears) live in the
  unit's own general settings.
- **form** → submission settings (destination, validation, success behavior) —
  *future, no form unit exists yet*.
- **section / hero / cta / card / gallery** → default insertion size and whether
  the unit is offered as an insertable/reusable building block.

Some units are **project-scoped** (pages, templates, local headers/footers).
Some units may eventually be **workspace/user-scoped** (a shared reusable
component library). The abstraction must not assume a unit is forever tied to one
site (§9).

---

## 5. What Remains True From Previous Architecture

The reframing **preserves every existing hard invariant**. None of these change:

- **The public renderer remains RGL-free.** React / CSS Grid / Tailwind only.
- **Active RGL is editor-only** — it appears only in
  `GridVisualSectionEditor.tsx` and never in the public renderer, schema, or
  preview routes.
- **No raw `x/y/w/h` is ever persisted.** Canonical placements stay
  `col/row/colSpan/rowSpan`.
- **Canonical layout schema is library-agnostic** and shared by pages and
  components alike (the same `GridSection`/`GridPageLayout` shape).
- **Hebrew strings stay centralized** in `src/lib/i18n/he.ts`.
- **Component instances are sealed in the host context.** Internals are not
  directly editable in the page; they are edited only at the source.
- **Cycle detection is required** wherever units can contain units.
- **Section patterns / copy-on-insert remain a separate convenience feature** and
  are not retrofitted into the linked-component model.
- **`site_id` can stay for now**, but is treated as a **future project/site
  boundary**, not a permanent global singleton.

The reframing is additive to the mental model, not a rewrite of the engine.

---

## 6. Revised Relationship Between Pages and Components

The corrected model:

- **A page is a routable/publishable design unit** (`kind = page`). It is not a
  separate category from "components" — it is the unit type that owns route and
  publish settings.
- **A page may contain other design units** (via `componentInstance` today, and
  via richer containment later), subject to the recursion rules in §12.
- **A single template / archive template is also a design unit** (`kind =
  singleTemplate` / `archiveTemplate`) with content routing settings.
- **The code may keep separate DB tables for now** (`pages` vs
  `reusable_components`). That is an implementation detail. The product/editor
  model should converge toward **one abstraction** the user perceives.
- **Users should not have to understand that pages and components are stored in
  different places.** The distinction the user sees is *type and behavior*
  (publishable/routable vs embeddable vs chrome), not *storage location*.

> Net: "page" is a *type of unit*, distinguished by route/publish settings — not a
> separate species of object with its own separate editor.

---

## 7. Revised Relationship Between Reusable Components and Section Patterns

Both features stay. They are surfaced together with clear labels rather than
exposed as different database concepts:

- **Section patterns are starter templates / copy-on-insert snippets.** Inserting
  one **clones** it (fresh IDs) and it **dissolves** into ordinary, fully editable
  page widgets. There is no back-link to a source. Best for "give me a starting
  point I will customize per page."
- **Reusable components are linked/sealed source units.** Placing one inserts a
  **reference** (`componentInstance`) that stays linked to the source and is
  **sealed** in the host. Best for "manage this centrally; keep it consistent."

In the unified creation/library experience these appear side by side with
explicit, user-facing labels:

- **"Insert copy"** → copy-on-insert (section pattern behavior).
- **"Insert linked component"** → reference-on-insert (reusable component
  behavior).

The user chooses the *behavior they want*, not a *table*. Existing section
patterns remain useful and must **not** be deleted or retrofitted into linked
components.

---

## 8. Revised Header/Footer Model

- **Header/footer are edited as design units** in the same visual editor used for
  pages — not as opaque rows in a separate admin product.
- **Assignment controls live in the unit's own general settings.** When editing a
  header unit, its settings panel includes "where does this appear" controls.
  Assignment stops being a disconnected database concern and becomes a property of
  the thing being assigned.
- **A central `/admin/site-layout` overview can still exist** as an admin/debug
  surface to see all assignments at once, resolve conflicts, and audit precedence.
  But it must **not** be the *only* or *primary* workflow for managing
  header/footer placement.
- **In the editor, global header/footer appear as locked contextual slots**
  around the page content — visible (so the author sees the real composition) but
  not directly editable in the page context (editing happens in the header/footer
  unit's own context).

Assignment settings should continue to support (these already exist in
`site_layout_assignments`, plus one addition):

- **entire site/project** (`scope = all`)
- **selected pages** (`scope = page`)
- **excluded pages** *(new capability to consider — exclusions; see §16)*
- **route base** (`scope = route_base`)
- **content type / template** (`scope = content_type`)
- **priority / override** (existing precedence: page > content_type > route_base >
  all, then higher priority, then newer)

---

## 9. Future Multi-Project and Shared Component Library Model

This section records **direction only**. Nothing here is implemented now.

- The current implementation is effectively **single-site** via `local-site`, but
  the product target should allow a user/workspace to own **multiple
  projects/sites**.
- A **project/site** is a publishable website workspace. Pages, routes, site
  settings, local nav/footer assignments, and project-specific templates belong to
  a project.
- **Unit scoping tiers** the future model should distinguish:
  - **Project/site-scoped units** — pages, templates, local headers/footers,
    project-specific components. Bound to one `projectId`.
  - **Workspace/user-scoped units** — reusable components in a user/workspace
    library, usable across multiple projects owned by that workspace.
  - **Shared/public units** — components a user can publish/share with other users
    in a later phase (import/fork).
- **Implications for now:**
  - Keep `site_id` but treat it as a **future project/site boundary**, not a
    permanent global singleton. Do not hard-code "there is exactly one site."
  - Avoid naming/APIs that assume a unit is forever tied to one local site (e.g.
    avoid baking `local-site` into shared helper signatures as an immovable
    constant where a `projectId` parameter would be more honest).
  - Do **not** build a project switcher, workspace library, or sharing/import now.
    Only avoid decisions that make them harder later.

---

## 10. Main Creation / Home Screen Implications

Using the Claude Design handoff as the product target (see
`editor-ux-architecture-plan.md` and the visual CMS bundle):

- The main creation screen offers **quick-create tiles for typed units**: page,
  section, hero, CTA, card, form, gallery, nav/header, footer, pricing, FAQ, blank
  component, etc.
- Each tile maps to **typed design-unit creation** (`kind = …`), routing the user
  into the same editor with the appropriate context/settings.
- **Pages and components appear in one content/library environment** with filters
  (by type, by status, by project). The user does not navigate to a separate
  "components admin" vs "pages admin."
- A **future project switcher / sidebar** represents multiple projects/sites
  (§9). Not built now.
- A **future shared component library** is conceptually separate from
  project-local units (§9). Not built now.

---

## 11. Editor Experience Implications

The visual editor should be **one reusable editor shell** reused across contexts:

- Same canvas, same sidebar/palette, same inspector, same breakpoint controls,
  same save/publish concepts (where applicable to the type).

**Only the context changes** — surfaced via the inspector's general-settings and
the surrounding chrome:

| Context | Extra settings surfaced |
|---|---|
| **Page** | route/slug, SEO, publish, optional template assignment, preview |
| **Header / Footer** | assignment settings (where it appears) |
| **Form** *(future)* | submission settings |
| **Component (source)** | source editing; insert/default settings |
| **Section / Hero / CTA** | default insertion size; offered-as-insertable flag |
| **Project** *(future)* | project/site settings and theme |

**Avoid:**

- A visibly separate component editor that feels like a different product.
- A separate mental model for "editing a page" vs "editing a component."
- **Active nested RGL inside active RGL** — one active grid at a time, always
  (see §12 and `reusable-components-and-global-slots-plan.md` §4).

The implementation can keep storage and data-loading separate internally while
presenting one editor shell. This aligns with the existing editor-component
boundary work (`editor-component-boundary-map.md`): the shell is UI/replaceable;
the state hook and RGL adapter are the preserved core.

---

## 12. Recursion and Containment Rules

Because units can contain units, the model **must** prevent cycles and bound
depth. Rules:

- **No self-containment.** A unit cannot contain itself.
- **No indirect cycles.** A unit cannot contain a descendant that (transitively)
  contains it. The containment graph must remain a DAG.
- **Bounded nesting depth.** Enforce a maximum nesting depth (today the
  `componentInstance` renderer caps recursion at depth 1 — a component instance
  inside a component source renders `null` at depth ≥ 1). The unified model should
  generalize this into an explicit, configurable max depth, not a hard-coded `1`
  forever — but it must always be finite and enforced.
- **Type containment constraints:**
  - **header/footer cannot contain page/template units** (chrome cannot embed a
    whole routable page).
  - **a page can contain sections/components**, subject to depth limits.
  - **`componentInstance` inside a component source is restricted or
    depth-capped** (today: capped at depth 1).
- **Resolver safety.** The server-side resolver must **detect and skip cycles
  safely** (render nothing for the offending node rather than infinite-loop), and
  must bound work by the max depth.
- **Editor prevention.** The editor should **warn or prevent** an insertion that
  would create a cycle or exceed max depth, before it is saved.
- **Shared components obey the same rules.** Future workspace/shared components
  imported across projects must also pass cycle and depth checks at the
  destination.

A dedicated **pure cycle/containment validator** (a pure helper plus
server/DB-level enforcement plus editor-time prevention) is the right shape — see
the X7C proposal in §14.

---

## 13. Migration Implications

The current implementation can evolve toward the unified model **without
rollback**:

- **Keep current tables for now.** `pages`, `reusable_components`,
  `section_patterns`, and `site_layout_assignments` stay.
- **Treat `pages` and `reusable_components` as two backing stores for a future
  `DesignUnit` abstraction.** The abstraction can be introduced in the
  type/service layer first, mapping to whichever table holds the row, before any
  table consolidation.
- **Treat `section_patterns` as copy-on-insert starter templates** — a separate
  convenience surfaced in the same library UX, not merged into linked components.
- **Treat `site_layout_assignments` as the current backing store for
  header/footer assignment settings** — later surfaced inside the header/footer
  unit's general settings rather than only on `/admin/site-layout`.
- **Do not roll back X5.5.** The four real pages keep their global header/footer
  slots.
- **Do not reinsert manual nav/footer sections** into the real pages.
- **Next implementation should improve editor/admin UX around the unified model**
  (X5.6B), not consolidate storage.
- **Future DB consolidation can be deferred** until the UX model is proven and the
  multi-project/shared-library direction is concrete.

---

## 14. Recommended Implementation Sequence

A deliberately small, ordered sequence. Each phase is independently shippable and
does not destabilize the current workflow.

### X5.6B — immediate UX fix

- Show global header/footer as **locked slots in the page editor** (visible,
  non-editable in the page context) so authors see the real composition.
- Improve **`/admin/site-layout` discoverability** and reframe it as an overview,
  not the primary workflow.
- Align **`/admin/components/[componentId]` terminology** with "same editor,
  different context" rather than a separate editor product.

### X7A — unified creation/library screen

- Based on the Claude Design handoff.
- **Create typed units from tiles** (page, section, hero, CTA, card, form,
  gallery, header, footer, …).
- **List/filter** pages, components, templates, and patterns in one environment.

### X7B — general settings panel per unit type

- **Page** → route settings.
- **Header/footer** → assignment settings (moved into the unit's own settings).
- **Template** → content-type/route-base assignment settings.
- **Form** → submission settings *(when a form unit exists)*.

### X7C — cycle-prevention / containment validator

- A **pure helper** plus **DB/server validation** plus **editor-time prevention**.
- Generalizes the current depth-1 `componentInstance` cap into an explicit,
  enforced max-depth + DAG check.

### X7D — gradual product unification

- A **shared editor shell** for page / component / template contexts.
- Keep storage separate internally if needed.

### Future (not scheduled, not now)

- Multi-project/site switcher.
- Workspace component library (cross-project reuse).
- Shared/public component library.
- Component import/export/sharing (with dependency handling — see §16).

---

## 15. What NOT To Do Next

Explicit guardrails:

- **Do not build more isolated management screens** without tying them into the
  unified component model.
- **Do not make `/admin/site-layout` the only way to manage header/footer.**
- **Do not add nested active RGL.** One active grid at a time, always.
- **Do not merge DB tables immediately.** Consolidation is deferred (§13).
- **Do not roll back the global slots** (X5.5).
- **Do not keep building real pages before fixing the editor mismatch** if the
  owner prioritizes product coherence — the header/footer-invisible-in-editor gap
  (X5.6B) should come first when product coherence is the goal.
- **Do not implement multi-project support now.**
- **Do not implement a shared component marketplace now.**
- **Do not prematurely decide that every component must belong to exactly one site
  forever** — keep `site_id` as a future project boundary, not a hard singleton.

---

## 16. Open Questions

To be resolved with the owner before the relevant implementation phase:

1. **One table eventually?** Should all units share a single `design_units` table,
   or stay in `pages` + `reusable_components` with a unifying service layer?
2. **Patterns as units or separate templates?** Should section patterns become a
   unit `kind`, or remain a distinct copy-on-insert template feature?
3. **Linked-component update propagation.** When a linked component source
   changes, do instances update live, on explicit upgrade, or by version pin?
4. **Local overrides.** Should component instances allow a small, explicit set of
   per-placement overrides, or stay fully sealed?
5. **Max nesting depth.** What is the enforced maximum containment depth (today
   effectively 1)?
6. **Header/footer exclusions.** Should assignment support *excluded* pages (e.g.
   "all pages except checkout")?
7. **Page containment scope.** Should a page contain only sections, or any unit
   type (subject to §12 constraints)?
8. **First screen.** What does the user see first — a dashboard, a library, or a
   creation grid?
9. **Project/site switching.** How should switching between projects/sites work in
   the navigation model?
10. **Default reuse scope.** Should reusable components be **project-scoped** by
    default or **workspace-scoped** by default?
11. **Sharing/import flow.** How are shared components published and imported?
12. **Shared-component dependencies.** How do shared components carry dependencies
    — fonts, theme tokens, media assets, and nested components — across projects?
13. **Edit-after-import.** Can shared components be edited after import, or are
    they copied/forked at import time?

---

## 17. Recommendation

1. **Accept the owner's unified component/unit model as the product target.**
   Every editable building block is a typed `DesignUnit`; type determines
   settings, routing, assignment, and containment rules.
2. **Keep the current implementation as technical stepping stones.** The tables,
   renderer, resolver, and `componentInstance` widget are sound. Reframe the
   product/UX on top of them; do not tear them down.
3. **Preserve `site_id` as a future project/site boundary** — not a permanent
   global singleton.
4. **Do not implement multi-project or shared component libraries now.** Only
   avoid decisions that make them harder.
5. **Avoid hard-coding the assumption that all components are forever tied to one
   local site.**
6. **Make the immediate next phase X5.6B** — editor/admin UX alignment: show
   header/footer as locked slots in the page editor, reframe `/admin/site-layout`
   as an overview, and align the component editor as "same editor, different
   context."
7. **Then build the unified creation/library screen (X7A)** based on the Claude
   Design handoff.
8. **Defer DB consolidation** until the UX model is clearer and the multi-project
   direction is concrete.

> **Net:** the engine is right; the framing was over-separated. Treat pages,
> components, templates, headers, footers, and blocks as one family of typed
> design units edited in one editor — keep today's storage and invariants, fix
> the editor/admin UX first (X5.6B), and keep the door open to multiple projects
> and a shared component library without building either now.
