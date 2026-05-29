# Content Next Product Direction Decision

> **Phase:** 6W
> **Date:** 2026-05-29
> **Status:** Owner decision document
>
> This is a planning document only. It does not add application code, routes,
> migrations, UI, packages, widgets, section patterns, entry workflow, schema
> changes, renderer behavior, media behavior, theme behavior, or branding
> behavior.

---

## 1. Purpose

Phase 6V completed the public single route vertical slice. The Content Engine
now proves that dynamic templates can render real public URLs: a published
template page can be assigned to a content type, an entry can be resolved from
`/<routeBase>/<entrySlug>`, bindings can be applied, media can be resolved, and
the unchanged `GridPageRenderer` can render the final page.

The next question is no longer technical feasibility. The engine has shown that
dynamic templates can work. The question is product order: should the next phase
focus on entry lifecycle, permanent atomic widgets, or reusable section patterns?

This document compares those three directions and recommends the next phase for
the owner to approve.

---

## 2. Current Working State

The current Content Engine supports the following working pieces:

- **Content types**: normalized `content_types` records for structured content
  kinds such as `project`.
- **Fields**: normalized `content_fields` records, currently proven with text
  fields.
- **Entries**: `content_entries` records with title, slug, content type, and
  status.
- **Field values**: `content_field_values` rows store per-entry values for
  fields.
- **Bindings**: `content_template_bindings` stores widget prop to content field
  bindings outside layout JSON.
- **Active entry context**: editor preview state tracks the active entry by
  content type so bound controls can share one selected entry.
- **Template assignment**: `content_templates` assigns an active single template
  to a content type and `routeBase`.
- **Template preview entry selector**: template editing can preview against a
  selected entry without persisting that selection into layout JSON.
- **Public single route**: `src/app/[routeBase]/[entrySlug]/page.tsx` resolves
  a public single-entry route through the active template.
- **Hero dynamic rendering**: Hero heading and subheading can render dynamic
  field values through the resolver-before-render pipeline.
- **Temporary Hero/CTA widgets**: `hero` and `cta` remain compound scaffolding
  widgets used to prove the vertical slice.

The renderer remains binding-unaware. Bindings are resolved server-side before
rendering, and literal widget props remain the fallback when a binding is absent
or unresolved.

---

## 3. Strategic Constraint: Hero/CTA Are Scaffolding

Hero and CTA are useful development scaffolding. They made the dynamic content
slice practical because one compound widget could demonstrate several product
ideas quickly: headings, supporting copy, actions, media, and themed buttons.

They are not the desired final primitive widget model. The final app should have
atomic widgets and elements: heading, text, button, image/media, dynamic field,
and later richer primitives such as list/query, gallery, form, divider, and
embed.

Hero, CTA, intro blocks, project headers, feature grids, image-text splits, and
similar website sections should eventually become reusable section patterns
composed from atomic widgets. They should not all become permanent first-class
widget types.

Therefore, adding more bindings to Hero/CTA has diminishing value. It improves
the current scaffold, but it does not move the product closer to the final
composition model.

---

## 4. Option A - Entry Publish/Status Workflow

This option adds a meaningful entry status lifecycle: `draft`, `published`, and
`archived`. Public single routes should eventually render only published entries.
Admin controls would allow authors to publish and unpublish entries, possibly
with `published_at`, `updated_at`, and status badges in entry lists and edit
screens.

### Pros

- Makes the public content model more production-safe.
- Prevents draft content from appearing publicly.
- Important before a real launch.

### Cons

- Does not advance the visual building model.
- Does not help replace Hero/CTA.
- Current local and QA flow already works with draft entries.
- Can be deferred until content authoring matures.

Entry status is a real requirement. It is not the best next step unless public
deployment is close enough that draft leakage is the dominant risk.

---

## 5. Option B - First Atomic Widgets

This option adds the first permanent atomic widgets:

- `heading`
- `text`
- `button`
- `dynamicField`

These become the building blocks for real section patterns. `dynamicField` is
especially important because it can render a bound field value directly instead
of binding only specific props on compound widgets.

### Pros

- Directly supports the final product vision.
- Reduces dependence on temporary Hero/CTA widgets.
- Enables reusable section patterns to be meaningful.
- Helps move from compound widgets to composable website parts.

### Cons

- Requires widget registry, schema, editor, and renderer work.
- Requires inspector editors for new widgets.
- Requires careful migration and compatibility with existing Hero/CTA widgets.
- `dynamicField` needs clear binding UX.

Atomic widgets are the missing layer between the current proof-of-concept
compound widgets and the future pattern system.

---

## 6. Option C - Reusable Section Pattern Foundation

This option adds a `section_patterns` model. Authors could save one or more
sections as a reusable pattern, then insert that pattern into a page or template
by copying the saved section JSON. This is similar to Canva design options, but
for website sections.

### Pros

- Very close to the owner's product vision.
- Makes the editor feel more powerful.
- Enables reusable site parts.

### Cons

- If built before atomic widgets, patterns will be composed from temporary
  compound widgets.
- This risks cementing Hero/CTA as primitives.
- Pattern foundation has versioning and copy-vs-linked questions.
- Might add complexity before the element model is ready.

Section patterns are important, but they should be composed from the right
primitive layer. Building them on top of Hero/CTA now would produce the wrong
long-term shape.

---

## 7. Recommended Order

Recommended order:

1. First atomic widgets foundation.
2. Then reusable section patterns.
3. Then entry publish/status workflow before real launch.

Rationale:

- Atomic widgets are the missing layer between current compound scaffolding and
  the future section-pattern system.
- Section patterns should be composed from atomic widgets, not from temporary
  Hero/CTA widgets.
- Entry status is important but less urgent than establishing the correct
  content-building model because the public route already works and this is
  still a development-stage CMS.

If the owner is preparing for real public deployment soon, entry publish/status
should move earlier. If the focus is product vision and editor model, atomic
widgets should come first.

---

## 8. Proposed Phase 6X - Atomic Widgets Foundation

If this recommendation is accepted, Phase 6X should implement the first atomic
widget foundation.

Phase 6X target:

- Add atomic widgets: `heading`, `text`, `button`, and `dynamicField`.
- Keep Hero/CTA temporarily.
- Do not remove or migrate existing widgets yet.
- Add widget registry entries, default props, editor controls, renderer branches,
  and placement defaults.
- Use the existing layout schema.
- Avoid DB migrations unless absolutely necessary.
- Do not add section patterns yet.
- Do not change public route behavior.

Phase 6X should stay narrow. The goal is to introduce the primitive layer, not
to redesign the editor or replace all existing pages.

---

## 9. Atomic Widget Definitions

### Heading Widget

Purpose: render a semantic heading.

Initial props:

- `text`
- `level`: `h1`, `h2`, `h3`, or `h4`

Later:

- alignment
- typography overrides
- generic binding support

### Text Widget

Purpose: render body copy.

Initial shape should be either a plain paragraph or simple rich text. This needs
one explicit decision: whether `text` is separate from existing `richText`, or
whether existing `richText` should be renamed or re-scoped. A narrow first pass
can keep `richText` as the larger HTML block and add `text` as a simpler
paragraph widget.

### Button Widget

Purpose: render a themed link/action.

Initial props:

- `label`
- `href`
- style variant using theme button tokens

Later:

- target
- icon
- alignment
- advanced accessibility controls

### DynamicField Widget

Purpose: render a selected content field value from the active rendering
context.

Rules:

- In editor/template preview, it uses `ActiveEntryContext`.
- In public single routes, it uses the route entry context.
- It should not store an entry ID.
- It should store content type and field binding information externally where
  possible, or use existing binding infrastructure.

The widget's layout props should describe presentation. The content model
reference should remain outside layout JSON when practical.

---

## 10. DynamicField Design Question

There are two possible designs.

### A. DynamicField Uses Existing `content_template_bindings`

The widget has a prop such as `value`, and that prop is bound to a field through
`content_template_bindings`. The resolver patches the prop before rendering, the
same way Hero heading/subheading bindings work today.

Benefits:

- Reuses the existing external binding model.
- Keeps layout JSON free of content model references.
- Preserves the resolver-before-render architecture.

Tradeoff:

- Requires a clear binding UI for a widget whose purpose is itself dynamic.

### B. DynamicField Stores a Direct Field Reference in Widget Props

The widget props store a content type and field reference directly.

Benefits:

- Simpler rendering path.
- Easier to inspect one widget instance and understand what it renders.

Tradeoff:

- Risks putting content model references inside layout JSON.
- Creates a second binding mechanism beside `content_template_bindings`.

### Recommendation

Prefer the existing external binding table if possible. Keep layout JSON free of
content field references where practical. If `dynamicField` needs props, keep
them focused on display formatting and leave the field binding external.

---

## 11. Migration Strategy for Hero/CTA

Do not delete Hero/CTA now. Keep them as scaffolding and compatibility widgets.
Existing pages and templates should continue to render.

Once atomic widgets and section patterns exist:

- Create a Hero pattern composed from heading, text, button, image/media, and
  dynamicField where needed.
- Create a CTA pattern composed from heading, text, and button.

Eventually, hide Hero/CTA from the new widget palette, but keep renderer support
for old pages. Removing or migrating stored Hero/CTA instances is a later
compatibility project, not part of Phase 6X.

---

## 12. Risks

- Atomic widget scope creep.
- Duplicating RichText/Text functionality.
- `dynamicField` binding model complexity.
- Breaking current Hero/CTA pages.
- Creating patterns too early.
- Delaying entry status too long.
- Editor UI clutter as the widget list grows.

Mitigation: implement the atomic widgets narrowly, keep Hero/CTA compatibility,
and defer section patterns until the primitive layer is usable.

---

## 13. Owner Decision Checklist

The owner should decide:

- Should Phase 6X start with atomic widgets?
- Should `text` be separate from existing `richText`, or should existing
  RichText be renamed or re-scoped?
- Should `dynamicField` be introduced now or after heading/text/button?
- Should Hero/CTA remain visible in the palette during the transition?
- Is public launch close enough that entry publish/status should come first?
- Should section patterns be copy-on-insert for MVP?
- Which pattern should be first after atomic widgets: Hero, CTA, project header,
  or image-text split?

---

## 14. Final Recommendation

Proceed with Phase 6X: first atomic widgets foundation.

Keep it narrow:

- Add `heading`, `text`, and `button` first.
- Consider `dynamicField` either in the same phase or as Phase 6Y depending on
  binding complexity.
- Do not build `section_patterns` until atomic widgets exist.
- Do not expand Hero/CTA bindings further.

This order keeps the product moving toward the intended editor model without
cementing temporary compound widgets as permanent primitives.

---

## References

- `docs/state/PROJECT_STATE.md`
- `docs/content-template-single-model-plan.md`
- `docs/content-engine-checkpoint.md`
- `docs/content-binding-abstraction-plan.md`
- `docs/content-entry-editing-surface-plan.md`
- `docs/editor-ux-architecture-plan.md`
- `src/lib/grid-cms/widgets.ts`
- `src/lib/grid-cms/schema.ts`
- `src/lib/grid-cms/editor-utils.ts`
- `src/lib/grid-cms/renderer/WidgetRenderer.tsx`
- `src/components/admin/pages/inspector/widget-editors/HeroContentEditor.tsx`
- `src/components/admin/pages/inspector/widget-editors/CtaContentEditor.tsx`
- `src/app/[routeBase]/[entrySlug]/page.tsx`
