# Phase X8H — Corrected Design/Advanced controls + linked component insertion

> **Date:** 2026-06-02
> **Why:** Owner manual QA rejected the X8D–X8G "UX looks great" conclusion. The
> Design tab presented controls that did not behave meaningfully in the grid
> editor, margin clipped content, and a generic empty `componentInstance` tile
> sat in the normal widget palette. This phase makes the editor **honest and
> usable** instead of adding new features.

## What changed

### A. Broken widget Design controls hidden
`WidgetDesignControls` no longer renders the X8D–X8G controls (text/background
color tokens, border radius, shadow, horizontal/text alignment, typography).
It now shows a concise "not available yet" placeholder. The `DesignStyle` type
model, the renderer mappings (`widget-style.ts`), and existing saved
`widget.style` data are **all preserved** — previously saved styles still render
on public pages. Section-level Design controls (X8C) are unchanged.

### B. Elementor-like numeric spacing moved to the Advanced tab
A new **Spacing** group in the widget Advanced tab provides numeric **Padding**:

- Linked mode: one value for all sides.
- Unlinked mode: separate top / right / bottom / left.
- px only, range **0–200**, empty input = unset.
- Stored under `widget.style.spacingBox.padding` (sibling to `props`, never in
  `props`). Shape:
  `{ top?, right?, bottom?, left?, linked?, unit: "px" }`.
- Invalid values normalize away; out-of-range clamps to [0,200]; floats round;
  string CSS / `%` / `rem` / `calc` / `var` are rejected; empty collapses away.
- The legacy token-based `style.spacing` (X8D) is retained for backward
  compatibility and does not crash.

### C. Margin — DEFERRED (documented reason)
**Margin is not implemented.** True outside margin cannot be applied safely in
this editor:

> The visual editor lays widgets out with React-Grid-Layout. Each grid item is
> an **absolutely-positioned, fixed-pixel-size box** whose item wrapper and inner
> content div both use `overflow-hidden`
> (`GridVisualSectionEditor.tsx`). Outside margin shifts the widget's content out
> of that fixed box and is clipped — exactly the owner's report ("pushes images
> outside the visible frame and clips it"). It would also desync the editor
> preview from the public CSS-grid renderer. Padding is *inside* spacing and is
> safe, so only Padding is offered. Margin is deferred until the RGL item
> wrapping/clipping is reworked.

No fake/broken margin control is shown. The Advanced spacing group displays a
short note explaining margin is unavailable.

### D. Renderer
`getWidgetSpacingStyle` (in `widget-style.ts`) emits **RTL-aware logical CSS**
generated only from normalized numbers:

| side | logical property |
|------|------------------|
| top | `paddingBlockStart` |
| right | `paddingInlineEnd` |
| bottom | `paddingBlockEnd` |
| left | `paddingInlineStart` |

`WidgetRenderer` merges this with the existing color/typography inline style.
Padding works identically in the editor canvas and the public preview;
selection, drag, and resize remain usable.

### F. Generic `componentInstance` removed from the palette
The empty `componentInstance` tile was removed from the normal widget grid in
`EditorLeftSidebar`. Schema support, public renderer support, existing
instances, and inspector support are all unchanged.

### G. Reusable components are draggable tiles
Component tiles in the **רכיבים מקושרים** (linked components) panel are now
draggable. Dragging a real component onto a section creates a `componentInstance`
referencing that component (`props.componentId` + `props.label`) in the dropped
section — it does **not** clone the component layout into the page. A click
"insert" button remains as a fallback. DnD key: `application/x-linked-component`
(payload `{ id, name }`), handled by `GridVisualSectionEditor`'s drop handler and
routed through `GridVisualEditor` → `VisualPageEditorShell` →
`insertComponentInstance(componentId, label, sectionId)` →
`resolveInsertedComponent` for live preview.

## Files touched
- `src/lib/grid-cms/design-style.ts` — `DesignBoxSpacing` / `DesignSpacingBox`
  types, `normalizeDesignBoxSpacing` / `normalizeDesignSpacingBox`, validators,
  wired into `DesignStyle` + `normalizeDesignStyle` + `validateDesignStyle`.
- `src/lib/grid-cms/widget-style.ts` — `getWidgetSpacingStyle`.
- `src/lib/grid-cms/renderer/WidgetRenderer.tsx` — merge spacing inline style.
- `src/lib/grid-cms/editor-utils.ts` — `updateWidgetStyle` collapses empty style.
- `src/components/admin/pages/inspector/design/WidgetDesignControls.tsx` —
  placeholder.
- `src/components/admin/pages/inspector/advanced/WidgetAdvancedControls.tsx` —
  numeric padding group + `onStyleChange`.
- `src/components/admin/pages/visual-editor/shell/EditorRightInspector.tsx` —
  Design tab placeholder; pass `onStyleChange` to Advanced.
- `src/components/admin/pages/visual-editor/shell/EditorLeftSidebar.tsx` —
  remove componentInstance tile.
- `src/components/admin/pages/visual-editor/linked-components/InsertLinkedComponentPanel.tsx`
  — draggable tiles.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`,
  `GridVisualEditor.tsx`, `VisualPageEditorShell.tsx`,
  `usePageEditorState.ts` — drop-to-insert wiring.
- `src/lib/i18n/he.ts` — new strings.
- `design-style.assertions.ts`, `widget-style.assertions.ts` — new assertions.

## Validation
- `next typegen` ✓ · `tsc --noEmit` ✓ (0 errors) · `npm run build` ✓.
- All 26 assertion suites pass (incl. new spacingBox + spacing-render tests).
- Hebrew scan clean · RGL only in `GridVisualSectionEditor` · no package/migration
  changes · no unsafe CSS.
- Programmatic flow QA (`tmp/x8h-qa-flow.ts`): spacing stored under
  `widget.style` (not props), survives save normalization, renders logical
  padding, clears cleanly; component insertion creates a `componentInstance`
  referencing (not embedding) the source.
- Read-only DB QA (`tmp/x8h-qa-db.mjs`): real page section counts intact
  (home-draft 5, about 6, projects 5, contact 4); no style-in-props, no raw RGL
  coords, no raw CSS, no embedded component layouts.
- Live scratch round-trip (`tmp/x8h-qa-roundtrip.mjs`): padding written to the
  `x8d-widget-style-qa` scratch page renders as `padding-block-start: 32px` /
  `padding-inline-start: 32px` in the published preview, no margin emitted, then
  the original scratch layout was restored.
- Preview regression: `/preview/{home-draft,about,projects,contact,component-instance-scratch,x8d-widget-style-qa}`
  all HTTP 200, 0 RGL markers, 0 error markers.

## Remaining limitations / next step
- Margin remains deferred (see §C). Re-enabling it requires reworking the RGL
  item wrapper so content can extend past the item box without clipping, plus
  editor/public parity.
- Other widget Design controls (color, typography, border, shadow, alignment)
  stay hidden until each is proven to behave correctly in the grid editor.
- **Next recommended step:** owner manual re-QA of the Advanced padding controls
  and component-tile drag insertion; then decide whether to re-introduce a single
  proven Design control (e.g. text alignment) or to tackle real margin.
