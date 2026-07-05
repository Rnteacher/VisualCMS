# Milestone 3 / E5 — Floating contextual toolbar

**Date:** 2026-06-15
**Status:** ◐ Second E5 sub-slice shipped — floating contextual toolbar. (E5 remainder: canvas context menu →
image drop/paste.) **No package, no migration.**

---

## What shipped

Selecting a widget on the editor canvas now shows a small **floating toolbar** pinned inside its top corner with
quick actions, so common edits don't require a trip to the right-inspector:

- **Edit text** — only for inline-text-editable widgets (`text` / `heading` / `button`); enters the E5 inline
  editor (same as double-click).
- **Duplicate** — clones the widget in place (fresh ids, placement stacked below) and selects the copy.
- **Delete** — removes the widget and all its per-breakpoint placements.

The toolbar hides while inline-editing the widget's text, and swallows its own pointer/keys so clicking a button
never starts an RGL drag or re-selects.

## Design — reuse the canonical transforms; no prop-threading

The inspector's duplicate/delete live several components up and don't reach the section editor. Rather than
thread new callbacks through the whole tree, the toolbar acts **section-locally** through the
`onSectionChange` the section editor already owns:

- **Pure core** [`grid-cms/editor-widget-ops.ts`]: `removeWidgetFromSection` / `duplicateWidgetInSection` wrap the
  CANONICAL page-level transforms (`removeWidgetFromLayout` / `duplicateWidgetInLayout`) by treating one section
  as a single-section layout — so behaviour (deep id regeneration for nested items, per-breakpoint placement
  handling) is **identical to the inspector**, with zero duplicated logic. Both return the SAME reference / `null`
  on a no-op (unknown id). Plus the toolbar action model `getWidgetToolbarActions(widgetType)` (every widget gets
  duplicate + delete; inline-text widgets also get editText).
- **Presentation** [`visual-editor/WidgetFloatingToolbar.tsx`]: renders the action set with icons; pure wiring.
- **Editor wiring** [`GridVisualSectionEditor.tsx`]: shows the toolbar for the selected widget (not while
  inline-editing); `duplicateWidget` applies the transform + selects the new id, `deleteWidget` applies the
  removal. RGL-only-file constraint preserved (no RGL added).

## Verification

- `editor-widget-ops.assertions.ts` — **17 checks**: remove drops widget + all-breakpoint placements + no-op
  same-reference + no input mutation; duplicate adds exactly one widget with a fresh distinct id, copies props,
  adds a placement, doesn't mutate, unknown id → null; action model (`text`→editText+dup+del, `image`→dup+del).
- Full sweep **120 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no new package/migration.

## Owner hand-check (visual)

The action *contract* (correct section transforms) is asserted; the on-canvas feel — toolbar placement, that
clicks don't drag, that Duplicate/Delete land as expected — is owner-verified in the live editor.

## Next E5 sub-slices (unchanged order)

canvas context menu → image drop/paste. Each ships green on its own.
