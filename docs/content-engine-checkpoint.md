# Content Engine Checkpoint — After Phase 6I

> **Type**: Owner decision document  
> **Date**: 2026-05-28  
> **Session**: 116  
> **Status**: For owner review — no implementation in this document  
>
> This document is a structured pause point after completing the first full
> Content Engine vertical slice. It summarizes what works, what does not exist,
> what the architecture has confirmed, what risks appear if expansion continues
> without consolidation, and what the owner should decide next.

---

## 1. Purpose

Phases 6C through 6I have delivered a complete vertical slice of the Content
Engine — from the binding storage model through the runtime resolver and the
authoring surface. This is the first moment where the engine can be used
end-to-end by a content author (with a single caveat: browser admin auth QA
has not been completed due to session limitations).

Before expanding further, this checkpoint gives the owner a clear picture of
where the system stands, what risks accumulate if feature expansion continues
immediately, and which of three strategic paths to take next.

---

## 2. What Now Works

The following pieces are implemented, tested at the automated level, and
verified in the public preview where auth is not required:

### Content Type and Field Model

- `content_types` and `content_fields` tables with RLS enabled.
- Server-only CRUD helpers (`listContentTypes`, `getContentTypeByKey`,
  `createContentType`, `listContentFields`, `createContentField`).
- Protected JSON picker routes:
  - `GET /admin/content-engine/types` — list all content types
  - `POST /admin/content-engine/types` — create a type
  - `GET /admin/content-engine/types/[key]/fields?fieldType=text` — list fields
  - `POST /admin/content-engine/types/[key]/fields` — create a field
- `contentTypeKey` is the stable string key used throughout binding and
  resolution; `id` (UUID) is the foreign key anchor in the DB.

### Page-Scoped Binding Storage

- `content_template_bindings` table with RLS enabled.
- External binding model: bindings are stored outside `pages.layout` JSONB.
  Widget props are unmodified by binding existence.
- Server-only helpers: `createPageBinding`, `listPageContentBindings`,
  `listPageContentBindingsEnriched` (enriches with `fieldKey`/`fieldLabel`
  from `content_fields`), `deletePageBinding`.
- Protected JSON binding CRUD routes:
  - `GET /admin/pages/[pageId]/bindings` — list enriched bindings for a page
  - `POST /admin/pages/[pageId]/bindings` — create a binding
  - `DELETE /admin/pages/[pageId]/bindings/[bindingId]` — remove a binding

### Hero Heading Binding UI (Inspector)

- `HeadingBindingPanel` component below the `hero.heading` input in
  `HeroContentEditor`, rendered only when `pageId` and `widgetId` are present
  (i.e., only in the full-screen editor).
- Three states: loading, unbound (with "bind" button), bound.
- Picker state: content type dropdown → text-field dropdown → "Bind" action.
  Content types fetched from `GET /admin/content-engine/types`. Text fields
  fetched from `GET .../fields?fieldType=text`.
- Binding saved via `POST /admin/pages/[pageId]/bindings`.
- Binding removed via `DELETE /admin/pages/[pageId]/bindings/[bindingId]`.
- Binding operations do **not** mark the layout dirty — bindings are external
  to layout JSON.

### Inspector Entry Selector (Phase 6I)

- When a binding is active, `HeadingBindingPanel` fetches entries for the
  bound content type from `GET /admin/content-engine/types/[key]/entries/list`.
- Renders a dropdown of available entries (title + optional slug).
- On entry selection, fetches `GET /admin/content-engine/entries/[entryId]/values`
  and resolves the bound `fieldKey`'s value.
- Shows: resolved value string, or "no value set" if missing.
- Provides: "Edit entry" link (opens entry editor in new tab), "Preview" link
  (opens `/preview/[slug]?entryId=[id]` when `pageSlug` is available).
- `pageSlug` is threaded from `VisualPageEditorShell` → `WidgetPropsEditor`
  → `HeroContentEditor` → `HeadingBindingPanel`.

### Entry and Field Value Model

- `content_entries` and `content_field_values` tables with RLS enabled.
  (Migration `20260527160000_content_entries_and_values.sql`.)
- Server-only helpers: `createContentEntry`, `getContentEntryById`,
  `getContentEntryBySlug`, `listContentEntries`, `listContentFieldValuesForEntry`,
  `upsertContentFieldValue`, `getContentEntryWithValues`.

### Entry List and Edit Screens

- `/admin/content-engine` — content types list, entry point for content authoring.
- `/admin/content-engine/types/[key]/entries` — entry list + `CreateEntryForm`
  client component (POST to `.../create` sub-route, required `title` + `slug`).
- `/admin/content-engine/entries/[entryId]` — field-value editor with
  `EntryValuesForm` client component.
- All new entry screens are linked from the "Content" nav item in the admin shell.
- Entries always created as `draft` status.
- Slug is required at creation time; no entry-delete UI in this phase.

### Public Preview Runtime Resolver

- `resolvePageBindingsForEntry()` in `content-binding-resolver.ts` (server-only).
- Fetches enriched bindings for the page, fetches the content entry (by UUID
  or by `contentTypeKey` + slug), fetches field values, builds a `ContentFieldValueMap`,
  and applies `hero.heading` patches to a copy of the layout.
- The public renderer (`GridPageRenderer`) receives the patched layout and
  renders it without knowing bindings exist — it sees only widget props.
- Preview URL forms accepted:
  - `/preview/[slug]?entryId=<uuid>` — lookup by entry UUID
  - `/preview/[slug]?contentType=<key>&entry=<slug>` — lookup by type + slug
  - `/preview/[slug]` (no params) — literal layout, unchanged behaviour
- Degradation: any resolver failure (entry not found, empty bindings,
  DB error) returns the original layout unchanged.

---

## 3. What Does Not Exist Yet

These areas are explicitly deferred and have not been started:

### Template / Single / Archive Routing

- No `/projects/[slug]` style dynamic single-entry routes.
- No content-type-aware archive or listing pages.
- Pages are still one-to-one with slug — no template instance routing.

### Field Editors Beyond Text

- Only `fieldType === "text"` fields are accepted in `upsertContentFieldValue`.
- No `textarea`, `richText`, `media`, `url`, or `relation` field type editing UI.
- No field type picker when creating fields from the admin.
- The entry editor displays an "unsupported" note for non-text fields.

### More Widget Prop Bindings

- Only `hero.heading` is bound; the resolver only patches this path.
- `hero.subheading`, `cta.heading`, `cta.body`, `image.mediaAssetId` are not bound.
- The resolver has no `switch (propPath)` path for any other prop.
- Each new prop requires: resolver code, inspector UI per widget, and Hebrew strings.

### Page-Level Active Entry Context

- There is no global "active entry" selection for a page or editor session.
- The current inspector entry selector is local to the `HeadingBindingPanel` —
  it only shows in the bound inspector panel and does not affect the canvas render.
- A page being edited cannot show the bound content type's resolved values in
  the canvas itself.

### Entry Creation from the Inspector

- Authors cannot create a new entry from inside the binding panel.
- They must navigate to `/admin/content-engine/types/[key]/entries`, create an
  entry there, then return to the editor and select it.
- This round-trip is workable but not author-friendly.

### Author-Friendly Content Type and Field Creation

- Content types and fields can only be created through the protected JSON APIs
  (no admin UI for creating/editing content type schema from the inspector).
- The editor-first model from `content-engine-plan.md` (§2) — "the system asks
  contextually: which content type? which field? create them if they don't exist"
  — is not yet implemented.

### Full Browser Admin QA

- All automated validation passes (`tsc --noEmit`, `npm run build`, assertions).
- Public preview resolver verified end-to-end.
- **Browser admin QA has not been completed** because the in-app browser has
  had no authenticated admin session across recent sessions, redirecting to
  `/admin/login`. Entry create/edit flows, binding panel interactions, and media
  admin regressions have not been browser-verified.

---

## 4. Architectural Decisions Confirmed

Phase 6C through 6I have stress-tested the core architecture. The following
decisions have held up and are confirmed correct:

| Decision | Evidence |
|---|---|
| **Editor-first model** | Inspector binding felt natural; authors stay in the editor to bind, preview, and navigate to entry editing. No separate schema-builder step required for the basic flow. |
| **External binding table** | Bindings stored in `content_template_bindings` (outside layout JSONB) means widget props are unchanged, layouts stay valid without bindings, and the resolver patches a copy rather than mutating stored data. Correct. |
| **Literal widget props as fallback** | Without `?entryId=` params, the public page renders exactly as before — literal prop value in the layout. The resolver degrades gracefully. No breakage of existing pages. |
| **Resolver-before-render pattern** | `resolvePageBindingsForEntry()` runs server-side in the page loader, patches the layout, and passes the patched layout to `GridPageRenderer`. The renderer sees only widget props — no knowledge of bindings. Clean separation. |
| **Public renderer is binding-unaware** | `GridPageRenderer`, `SectionRenderer`, `WidgetRenderer` have zero imports from the binding or content-engine layers. The renderer processes whatever props arrive; it does not know whether they were literal or resolved. |
| **Inspector is the correct binding origin** | Binding UI in the Content tab of the inspector, immediately adjacent to the prop field it binds, is the right location. Authors naturally reach for it while editing the widget. |
| **Hybrid entry editing model** | Binding in inspector + value editing on dedicated entry screen is viable. The "edit entry" link from the inspector makes the navigation discoverable. |

---

## 5. Risks If We Continue Expanding Bindings Immediately

If the next step is "add `hero.subheading`, then `cta.heading`, then
`cta.body`" without first consolidating, the following risks accumulate:

### Duplicated Binding UI Logic Per Field

`HeadingBindingPanel` is ~390 lines. Adding a `SubheadingBindingPanel` would
duplicate: the three-state rendering (loading / unbound / bound), the picker
flow, the entry selector, the resolved value display, and the action links.
Before adding the second binding, a reusable `WidgetPropBindingPanel` (or
at minimum a shared custom hook `useFieldBinding`) should exist.

### No Generalized Binding Field Component

The current component is hand-wired to `propPath === "heading"` and is
mounted at a specific location in `HeroContentEditor`. The resolver is also
hand-wired: `applyHeroHeadingBindingsToLayout` patches only `hero.heading`.
A second prop binding requires both a new component and a new resolver branch,
which are essentially the same pattern again — this should be generalized first.

### No Page-Level Entry Context Selector Yet

Each `HeadingBindingPanel` has its own entry selector state. If two bound
fields appear in the same section (e.g. `heading` and `subheading`), each
would have an independent entry dropdown — the author would select the same
entry twice. A page-level "active entry" context (managed at the editor shell
or inspector level) is the correct solution but does not exist.

### No Type-Aware Field Editors Beyond Text

All current bound fields are `fieldType === "text"`. Binding `cta.body` to a
`textarea` or `richText` field type requires: a new field type in the DB,
new editor UI in the entry edit form, and a resolver that handles the type.
Expanding binding targets before these editors exist means binding types that
cannot be populated through the admin UI.

### Auth-Limited Browser QA Gap

The binding panel, entry creation, and entry editing flows have not been
verified in a real browser admin session. Expanding the surface before clearing
this gap means QA debt grows faster than it can be discharged.

### Increasing UI Complexity Before UX Redesign

`HeadingBindingPanel` is already a non-trivial component with seven state
variables. Adding more binding panels will deepen the scaffolding complexity
before the planned major UX redesign. The redesign (see `editor-ux-architecture-plan.md`)
explicitly defers redesigning the inspector until the engine is stable — but
building more complex scaffolding now increases the redesign surface.

---

## 6. Option A — Expand Binding Coverage

### What this means

- Next target: `hero.subheading → text/textarea` field.
- Then: `cta.heading → text`, `cta.body → textarea`, `image.mediaAssetId → media`.
- Each requires: resolver branch, inspector component, Hebrew strings,
  `he.ts` keys, `pageSlug` threading.

### Pros

- Proves the binding pattern works across multiple widget types.
- Demonstrates the runtime resolver handling multiple prop types.
- Makes more of the existing widget set content-driven.

### Cons

- Duplicates binding UI logic before a shared component exists.
- Requires a page-level entry selector context to be usable with multiple
  bound props in the same section.
- Auth-limited QA gap grows with each new surface.
- Builds more scaffolding before the planned redesign.

---

## 7. Option B — Improve Entry Authoring Flow

### What this means

- Add entry creation shortcut inside the binding panel (inline mini-form or
  modal) so authors do not have to leave the editor to create an entry.
- Add a page-level active entry context selector (e.g. in the editor top bar
  or inspector header) that drives all bound panels and the canvas preview.
- Show resolved values more systematically in the canvas (not just the inspector).

### Pros

- Makes the existing `hero.heading → text` slice substantially more usable
  without expanding binding coverage.
- Solves the round-trip problem (editor → entry screen → back to editor).
- Page-level entry context is a prerequisite for multi-field binding anyway.
- Reduces auth QA gap: author flow is shorter and more testable.

### Cons

- Still page-bound — does not move toward the template/single/archive model.
- Canvas-level binding preview requires threading resolved values into the
  editor canvas, touching `VisualPageEditorShell` and `GridVisualSectionEditor`.
- More inspector UI before the redesign.

---

## 8. Option C — Pause Content Engine and Return to Editor UX/Design

### What this means

- The hard engine loop (binding → entry → values → resolver → preview) is
  proven. The architecture is confirmed correct.
- Pause all Content Engine expansion and return to the editor shell/design
  planning work described in `editor-ux-architecture-plan.md`.
- Specifically: proceed with UX redesign planning, the Phase 3+ state
  abstraction work, or a polish/usability pass on the existing editor.

### Pros

- Avoids overbuilding backend scaffolding before the final editor product shape
  is decided.
- The editor shell redesign (deferred in `editor-component-boundary-map.md`)
  is the highest-leverage improvement for author experience.
- Keeps the current Content Engine narrow and well-tested rather than broad
  and partially QA'd.

### Cons

- Content Engine remains narrow — only one prop, one widget, no templates.
- Authors who need more dynamic content cannot use the engine practically yet.
- The inspector UI redesign will eventually need to absorb the binding panel
  anyway, so deferring it means the panel gets redesigned as part of that work.

---

## 9. Recommendation

### Do not expand to multiple props yet.

The immediate priority should be **one consolidation step** before any new
binding target:

1. **Plan or implement a reusable binding UI abstraction** — either a shared
   hook (`useFieldBinding`) or a generalized `WidgetPropBindingPanel` component
   with configurable `propPath`. This eliminates the duplication risk.

2. **Decide the page-level entry context model** — a page-level active entry
   state is a prerequisite for multi-field binding UX. Decide now whether it
   lives in the editor shell, a React context, or a URL param before
   implementing the second bound prop.

3. **Then choose one of:**
   - Add `hero.subheading` as the second binding (Option A, narrow).
   - Add the entry creation shortcut from the inspector (Option B, usability).
   - Return to editor UX/design planning (Option C, redesign-first).

The consolidation step is **not a large implementation** — it may be as small
as a planning document (Phase 6J docs-only), or a light refactor extracting a
hook. Its value is that the second binding is then built on a stable base
rather than duplicating the first.

---

## 10. Proposed Next Implementation Phase

**Phase 6J — Binding UI Abstraction Plan (docs-only or very light refactor)**

Deliverables:
- A planning document (`docs/content-binding-abstraction-plan.md`) that:
  - Defines the shared `useFieldBinding` hook contract or the
    `WidgetPropBindingPanel` component contract.
  - Defines the page-level active entry context model (where it lives, what
    it exposes, how it interacts with the inspector and canvas).
  - Maps which existing `HeadingBindingPanel` code is specific to
    `hero.heading` and which is reusable.
  - Defines the resolver extension model for additional prop paths.
- Optional: extract the reusable hook from `HeadingBindingPanel` if it is
  straightforward (pure extraction, no new behaviour).

**What Phase 6J does not include:**
- No new binding targets.
- No new routes.
- No new resolver branches.
- No UI redesign.
- No DB migrations.

The planning document should be short and decision-focused (similar in style to
`content-binding-ux-plan.md`). Implementation follows in 6K.

---

## 11. Open Questions for Owner

The following questions require owner decisions before Phase 6J can be finalized:

1. **Should Content Engine expansion continue now, or pause for editor
   UX/design work?**
   The engine loop is proven. Pausing is a valid strategic choice if the
   editor shell redesign is higher priority.

2. **Is the first vertical slice (`hero.heading → text`) enough proof of
   concept?**
   Or do you need to see a second prop bound before being confident the
   pattern generalizes?

3. **Should the next binding target be `hero.subheading`?**
   This is the lowest-friction extension: same widget, same resolver, same
   field type. Or should it be a different widget (`cta`, `image`) to stress-test
   cross-widget generalization?

4. **Should entry creation happen from inside the binding panel?**
   The current round-trip (editor → entry screen → editor) is functional but
   not author-friendly. An inline create affordance would improve the flow but
   adds inspector complexity before the redesign.

5. **Should active entry context be selected globally for a page preview?**
   A page-level active entry selector in the editor top bar (or as a URL
   param) would make all bound panels and the canvas preview consistent.
   This is a prerequisite for multi-field binding UX.

6. **Should bindings move from page-scoped toward template-scoped before
   expanding binding coverage?**
   Current bindings are stored per-page (`page_id` FK). Single/archive
   template routing requires template-scoped bindings. Expanding to more props
   while still page-scoped may require a migration later.

7. **Is the current admin entry screen good enough for now?**
   `/admin/content-engine/entries/[entryId]` is a minimal field-value editor.
   It handles only `text` fields and has no status management, delete action,
   or publishing flow for entries. Is this acceptable for the next few phases?

8. **Should browser auth QA be solved before more Content Engine work?**
   All recent sessions have been blocked from admin browser QA by missing
   auth sessions. The content entry creation flow, binding panel interactions,
   and media admin regressions have not been verified in a real browser.
   Should this be addressed first?

---

## 12. Recommendation Summary

| Question | Recommendation |
|---|---|
| Expand binding coverage now? | **No** — consolidate first |
| Build broad CPT admin UI? | **No** — keep editor-first; avoid schema-builder screen |
| Implement template/single/archive routing now? | **No** — deferred; page-scoped model sufficient for current scope |
| Add entry creation shortcut in inspector? | **Maybe** — part of Phase 6J decision |
| Build page-level active entry context? | **Yes, plan it in 6J** — prerequisite for multi-field binding |
| Add reusable binding UI abstraction? | **Yes, plan it in 6J** before second binding target |
| Return to editor UX/design? | **Owner decision** — valid alternative to any Content Engine work |
| Browser auth QA? | **Should not be blocked** — investigate auth session availability |

The minimum safe next step is a Phase 6J planning document that settles the
binding abstraction and entry context questions. Feature expansion follows only
after those are decided.

---

*References:*
- `docs/content-engine-plan.md` — original architecture plan
- `docs/content-binding-ux-plan.md` — binding UX plan (Phase 6B)
- `docs/content-entry-editing-surface-plan.md` — entry authoring surface plan (Phase 6G)
- `docs/editor-ux-architecture-plan.md` — editor UX architecture
- `docs/editor-component-boundary-map.md` — component boundary classification
- `src/components/admin/pages/inspector/widget-editors/HeadingBindingPanel.tsx`
- `src/lib/cms/content-binding-resolver.ts`
- `src/app/preview/[slug]/page.tsx`
