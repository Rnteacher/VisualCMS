# Global Slots Editor Integration

**Phase:** X5.6B  
**Date:** 2026-06-01  
**Status:** Implemented

## 1. Purpose

Align the admin/editor UX with the unified DesignUnit reframing after X5.5. Real pages keep their editable body sections in `pages.layout`, while assigned global Header/Footer components are resolved server-side and shown as locked context around the body in the page editor.

## 2. Scope

This phase changes editor/admin UX only. It does not add migrations, packages, widgets, schema fields, overrides, version history, multi-project support, shared libraries, or renderer architecture changes.

## 3. Preserved Invariants

- X5.5 is not rolled back.
- Manual nav/footer sections are not reinserted into real pages.
- Active all-scoped Header/Footer assignments remain in `site_layout_assignments`.
- Global slot sections are not written into `pages.layout`.
- Public rendering remains RGL-free.
- RGL remains editor-only in `GridVisualSectionEditor.tsx`.
- Hebrew UI strings remain centralized in `src/lib/i18n/he.ts`.

## 4. Server Resolution

`src/app/admin/pages/[pageId]/editor/page.tsx` now calls `resolveSiteLayoutSlotsForPage({ siteSlug: "local-site", pageId })` before hydrating the editor shell. The same active assignment resolver used by public preview supplies the editor context.

## 5. Media Resolution

The editor media query now merges media IDs from:

- assigned header component sections
- editable page body layout
- assigned footer component sections
- resolved page-level reusable component instances

This keeps slot images visible in the editor preview without adding any client-side component lookup.

## 6. Canvas Composition

`VisualPageEditorShell` passes `siteLayoutSlots` to `GridVisualEditor`. The canvas renders:

1. locked assigned Header preview
2. editable page body sections
3. locked assigned Footer preview

The editable body remains the only data passed to `usePageEditorState` and the only layout sent to the page layout save route.

## 7. Locked Slot Behavior

Slot previews are rendered outside the editable section loop. They are not part of the navigator, sections dock, selection state, drag targets, resize handles, or `onLayoutChange` flow. Their wrapper stops click/mousedown propagation, and the rendered slot body has `pointer-events: none`.

## 8. Slot Labels And Links

The editor labels are:

- `Header גלובלי`
- `Footer גלובלי`

Each slot preview includes a link to `/admin/components/[componentId]?from=site-layout`, so editing the source remains explicit and separate from the host page body.

## 9. Persistence Model

Saving a page draft still posts only `layout.sections` from the page body. Header/Footer slot sections are resolved context, not page content, so saves cannot persist them into `pages.layout` unless a future feature deliberately changes the model.

## 10. Site Layout Discoverability

`/admin/site-layout` is now linked from the admin sidebar with the label `פריסת אתר`. The dashboard also includes a card with the description `ניהול Header/Footer גלובליים`.

## 11. Site Layout Overview

`/admin/site-layout` now starts with an overview explaining that it is a Header/Footer assignment overview, while content and structure are managed in the component editor. It shows the current active all-scoped Header/Footer assignments separately from the full assignment table.

## 12. Scope Copy

The overview states that `scope="all"` affects only the current project/site and that page, route-base, and content-type assignments take precedence over global assignments. Page-specific/scratch assignments remain visible in the assignment table instead of being conflated with global defaults.

## 13. Component Editor Alignment

The component editor title is now `עריכת רכיב`. It continues to show component name, category, status, and version; retains component-specific save wording (`שמור רכיב`); and does not show page-only controls such as slug, SEO, page settings, preview entry selection, or template assignment.

## 14. Back Navigation

Component editor links opened from `/admin/site-layout` include `?from=site-layout`. In that context, the editor back button returns to `/admin/site-layout`; otherwise it returns to `/admin`.

## 16. Locked Slot Previews Follow The Editor Breakpoint (X7G-Editor-Slot-Responsive-Fix)

**Phase:** X7G-Editor-Slot-Responsive-Fix · **Date:** 2026-06-03

The §6 canvas composition originally rendered the locked Header/Footer previews
through the public `GridPageRenderer`. That renderer emits all three responsive
copies gated by **viewport** media queries (`block md:hidden`,
`hidden md:block lg:hidden`, `hidden lg:block`) plus a viewport-driven
`grid-cols-4 md:grid-cols-8 lg:grid-cols-12`. Inside the wide editor viewport
those media queries always resolve to the desktop copy, so the locked slots
stayed desktop-sized when the editor switched to tablet/mobile — even though the
editable body (`GridVisualSectionEditor`) reflows because it renders the selected
`activeBreakpoint` explicitly.

The locked slots now render through an editor-only, read-only component,
`LockedSlotPreview`
(`src/components/admin/pages/visual-editor/LockedSlotPreview.tsx`), which renders
the assigned slot at the **single** `activeBreakpoint` currently selected in the
editor, with an explicit fixed column count (desktop 12 / tablet 8 / mobile 4).
It reuses the same pure helpers as the public renderer
(`getPlacementForWidget`, `isWidgetHiddenOnBreakpoint`, the section-style class
helpers, and `WidgetRenderer`), so its output matches a real render at that
breakpoint. `GridVisualEditor` passes its `activeBreakpoint` and the resolved
canvas-frame widths into the slot preview, so the locked Header/Footer reflow in
lockstep with the page body and align to the tablet (768) / mobile (390) frame
width (desktop is unconstrained, matching a full-width body).

This is an editor-display change only. The public renderer files are unchanged
and remain RGL-free; the locked slots remain read-only, non-selectable,
non-draggable, non-resizable, excluded from the section dock and selection/save
state, and are never written into `pages.layout` (§7, §9 still hold). Saving a
page after switching breakpoints still posts only the editable body.

## 15. Footer Tel Fix And QA

The global Footer component (`30154f99-41b3-46ff-8765-ad1515e20c2d`) was validated and updated from `tel:0978845490` to `tel:097884549`, while keeping the visible text `09-7884549`. The component version incremented from 1 to 2. The same stale href was also corrected in the Contact page body telephone card after public preview QA exposed it outside the global footer. Programmatic DB QA passed 29/29 checks before the contact-card follow-up: real page body section counts remain 5/6/5/4, slots are not persisted into pages, active all-scoped Header/Footer assignments exist, both slot components validate and are published/non-archived, and the footer tel value is corrected. Public preview QA then confirmed all four real pages return 200 with header/page/footer slot markers, no RGL markers, no runtime error markers, no `tel:0978845490`, and `tel:097884549` present.
