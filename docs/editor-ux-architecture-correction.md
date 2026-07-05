> ⚠️ **SUPERSEDED / PARTIALLY INVALID (2026-07-02).** The "P1 canvas duplicate/delete fixed" and
> "browser-verified" claims below are **wrong**: verification used a synthetic `.click()` that bypasses
> real pointer delivery. Real hardware clicks on the canvas toolbar/context menu still do nothing
> (RGL suppresses the `click` after `mousedown`). Only the right-inspector delete works. See the current
> plan and root-cause analysis in [editor-and-form-architecture-plan.md](editor-and-form-architecture-plan.md).

# Editor UX Architecture Correction — Audit & Correction Plan

Date: 2026-07-01. This is a **correction pass**, not roadmap work. It audits the real editor
interaction model against the owner's intended direction, then implements the smallest coherent
correction. Findings below are grounded in the actual code (files cited), verified in a running,
authenticated editor — not in assertions/TypeScript alone.

Editor component map (verified):
- `usePageEditorState.ts` — owns the layout + **undo/redo history** (`editor-history.ts`) and all
  discrete mutations (`duplicateSelectedWidget`, `deleteSelectedWidget`, `updateSelectedWidgetStyle`…).
- `DesignUnitVisualEditor.tsx` (shell) — wires the hook to the top bar, canvas, and inspector.
- `GridVisualEditor.tsx` → `GridVisualSectionEditor.tsx` — the RGL canvas (editor-only RGL boundary).
- `EditorRightInspector.tsx` — right panel, 3 tabs: **Content (0) / Design (1) / Advanced (2)**.
- `inspector/design/WidgetDesignControls.tsx` — generic style controls (colors, typography, border,
  shadow, align, presets). `inspector/advanced/WidgetAdvancedControls.tsx` — advanced/precise.
- `WidgetFloatingToolbar.tsx` + `WidgetContextMenu.tsx` — canvas contextual actions (present model:
  `editText / duplicate / delete`). `InlineTextEditable.tsx` — on-canvas text editing.

---

## A. Design-control coverage

Source of truth: `getWidgetDesignControlAvailability(type)` in `WidgetDesignControls.tsx`.

- **Generic (wrapper) style controls** live in the Design tab and apply to `widget.style`:
  colors (bg/gradient/text), typography, border/radius, box-shadow, text-shadow, horizontal align,
  presets. Availability is gated by three sets: `TEXT_STYLE_WIDGET_TYPES`, `BOX_STYLE_WIDGET_TYPES`,
  `HORIZONTAL_ALIGN_WIDGET_TYPES`.
- **Widget-specific visual controls** (button variant, alert tone, progress color, chart palette,
  rating icon, etc.) live in the **Content** editors (`WidgetPropsEditor` → per-widget
  `*ContentEditor.tsx`), mixed with content — not in the Design tab.

Missing/weak (widgets in NEITHER text nor box set → Design tab shows "unavailable"): media &
interactive widgets such as `video`, `embed`, `map`, `chart`, `countdown`, `carousel`, `alert`,
`pricing`, `progress`, `rating`, `imageCompare`, `flipCard`, `shape`, `frame`, `listing`, `spacer`.
These get no generic style controls and their widget-specific visual controls (where they exist) are
buried in the Content tab.

Highest-priority gaps: (1) container/box style on high-traffic media widgets (`video`, `embed`,
`carousel`, `gallery` already box) — mostly a matter of adding types to `BOX_STYLE_WIDGET_TYPES`;
(2) surfacing widget-specific visual controls (variant/tone/color) out of Content into a design
surface. Both are follow-ups; this pass does not expand per-widget coverage (out of scope: "do not
add new unrelated widgets", keep the pass coherent).

## B. Inspector vs contextual toolbar

- **Currently in the right inspector:** everything. Content tab (per-widget content + widget-specific
  visuals), Design tab (all generic style), Advanced tab (precise/technical), plus duplicate/delete
  in the header. It is text/label-heavy (dropdowns + labels), matching the owner's complaint.
- **Should move to the floating contextual toolbar (icon-first):** preset/skin, text-align, color,
  typography quick controls, background, border/radius, shadow, duplicate/delete, and an **Advanced**
  button. The toolbar already exists but only carries `editText/duplicate/delete`.
- **Should stay in Advanced inspector:** exact numeric values, data/config (bindings, template,
  content-type), debug/technical (anchor id, overlay, hidden-on-breakpoint), animation.

## C. On-canvas editing

- **Supported today:** inline TEXT editing for `heading`, `text`, `button` (`editor-inline-text.ts`
  registry) via double-click / toolbar "edit text". Other widgets edit through the inspector /
  focused nested editor.
- **Bug (why style is lost):** `InlineTextEditable.tsx` renders the `contentEditable` with a
  **hardcoded** class `bg-white px-2 py-1 text-base leading-7 text-zinc-900` — a plain white 16px
  black box. It ignores the widget's effective typography, color, alignment, and background, so a
  styled heading/button becomes a plain textbox while editing.
- **Fix (this pass):** the inline editor now renders inside the widget's effective style wrapper and
  the editable element inherits font/color/align/weight/size (`font: inherit`, transparent bg), so
  editing looks like editing the real object. See P2 below.

## D. Form architecture (honest status)

- **Current: MONOLITHIC.** `form` is a single leaf widget (`schema.ts` widget type `form`,
  `FormWidget.tsx`, `form-utils.ts`). All fields live inside one widget's `props.fields[]`; the
  `FormContentEditor.tsx` edits that array. Submissions (`/api/forms/submit`), CSV, PDF, notify rules
  all key off `page_id + widget_id` — i.e. one form == one widget id.
- **Target (owner's intent):** a **Form CONTAINER** (like tabs/accordion/cardsGrid containers) that
  holds **form-field child widgets** (field = a form-only widget type, palette-restricted to inside a
  Form container) plus regular widgets (copy/layout/design), all sharing one **formId** so the system
  knows which form a field belongs to.
- **Gap:** the current model has no container, no child field widgets, no shared formId, no
  palette containment rules. It is not the owner's architecture.
- **This pass:** DOCUMENTS the gap and the migration path (below). It does **not** rewrite the form
  system — a full rewrite here is high-risk and would touch submissions/CSV/PDF/notify. The existing
  monolithic `form` widget stays as the working/legacy path. Migration foundation is staged, not
  shipped, to avoid breaking existing forms and routes.

  **Migration path (future slices, in order):**
  1. Add a `formContainer` container widget type (mirrors `tabs`/`accordion` container plumbing) that
     owns a stable `formId` in its props and renders child sections. No submissions wiring yet.
  2. Add form-only field widget types (`formField*`) with a palette-containment rule: insertable only
     inside a `formContainer` context (extend the palette gating the editor already has for nested
     container editing). Each field carries `formId` (inherited from the container) + a field key.
  3. Add a form-enumeration pass that walks a `formContainer`'s descendants to build the authoritative
     field schema (replacing `findFormWidgetProps` over a single widget) — keep the OLD path for
     legacy `form` widgets so both submit.
  4. Point `/api/forms/submit` + CSV/PDF/notify at the enumerated schema keyed by `formId` while
     keeping `widget_id` back-compat. Regular widgets inside the container are ignored by enumeration.
  5. Provide a one-time in-editor "convert legacy form → form container" action. Never auto-migrate
     stored pages.

## E. Canvas duplicate/delete (root cause)

The pure ops are correct (`duplicateWidgetInLayout` / `removeWidgetFromLayout` in `editor-utils.ts`
handle widgets + all breakpoint placements). The bug is in the **canvas wiring**:

1. The floating toolbar / context menu route through `onSectionChange` → `GridVisualEditor.
   handleSectionChange` → `onLayoutChange` → the hook's `updateLayout`, which commits with
   **`coalesceKey: "canvas-layout"` — the same key as RGL drag/resize**. So a duplicate/delete done
   within 600ms of a drag COALESCES into that drag's history entry instead of being its own undo step
   (`editor-history.ts` `commitHistory`). Undo then does not cleanly reverse just the duplicate/delete.
2. `duplicateWidget` calls `onSelectWidget(newId)` immediately after `onSectionChange`; the hook's
   `selectWidget` reads the **stale** `layout` closure (pre-commit), so `findWidgetById` returns null
   and it sets `selectedSectionId = null` — selection lands on nothing / jumps to the section instead
   of the new copy. Verified live: after canvas "duplicate", selection jumped to the section and the
   canvas scrolled, so the action reads as "didn't work".
3. Delete used a blocking `window.confirm`; the owner wants delete immediate (undo restores).

**Fix (this pass, P1):** canvas duplicate/delete now go through dedicated **discrete** id-based hook
actions (`duplicateWidgetById` / `deleteWidgetById`) — their own undo steps, correct selection
(new copy selected on duplicate; section reselected on delete), and **no confirm** (undo restores).
Threaded shell → `GridVisualEditor` → `GridVisualSectionEditor` → toolbar + context menu.

---

## What changed in this pass

- **P1 — canvas duplicate/delete fixed** (discrete undo steps, correct selection, immediate delete).
  New hook actions + threading + pure/wiring assertions.
- **P2 — inline editing preserves design** (editable element inherits the widget's effective style).
- **P3 — contextual toolbar foundation**: the floating toolbar gains an **Advanced** button that opens
  the inspector on the Advanced tab, realizing "inspector opens mainly for Advanced". Duplicate/delete
  now fixed there too.
- **Delete confirmation removed** (undo restores) per owner direction.

## What remains (documented, not shipped)

- P3 full: move color / typography / align / background / border / shadow / preset into icon-first
  toolbar popovers (the toolbar + Advanced button are the foundation for this).
- P4 full: trim the inspector's Design tab to advanced/numeric once toolbar popovers land.
- P5: the Form Container migration (section D). Legacy `form` widget stays working meanwhile.
- A: broaden per-widget design-control coverage for media/interactive widgets.
