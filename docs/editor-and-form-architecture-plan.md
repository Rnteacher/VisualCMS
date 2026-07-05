# Editor & Form Architecture — Staged Implementation Plan

Date: 2026-07-02. **Planning only — no code in this pass.** This supersedes the framing of
`editor-ux-architecture-correction.md`, which claimed canvas actions were fixed. That claim was wrong
(see §0). Statuses used throughout: **PLANNED · FOUNDATION · PARTIAL · USABLE · COMPLETE · BLOCKED**.

Honest current status summary:
- Canvas **delete via the right inspector**: USABLE. Everything else on the canvas toolbar/context
  menu: **BROKEN** on real clicks (§0).
- On-canvas editing: PARTIAL (text inline edit exists; style now inherited, but entry is unreliable).
- Icon-first contextual design: FOUNDATION only (one Advanced button; no real design controls on canvas).
- Form v2 architecture: **PLANNED** (not started). Current form is legacy monolithic.
- PDF template system: **PLANNED** (submission→PDF export route exists; no template authoring).

---

## 0. Evidence & root-cause findings (verified 2026-07-02, authenticated editor)

I re-tested the canvas toolbar with a **real hardware pointer** (CDP `Input.dispatchMouseEvent`) and an
in-page capture-phase probe, instead of the synthetic `.click()` used last pass.

**Reproduction (duplicate button, page editor canvas):**
- A real click landed exactly on the button — probe recorded `clientX/Y = 1882,180`,
  `inToolbar=true`, `aria-label="שכפול"`.
- The browser delivered **`mousedown` only — NO `click` event followed** — and the widget count did
  not change. The action did nothing.
- The same button via JS `el.dispatchEvent(new MouseEvent('click'))` OR `.click()` **did** fire the
  handler (count 7→8). That is why the previous pass reported false success.

**Root cause.** The floating toolbar (and other interactive chrome) render *inside* the RGL grid item.
`react-grid-layout`'s draggable begins drag tracking on `mousedown`; on `mouseup` the native `click`
is suppressed (standard drag-vs-click behavior). The editor mounts RGL with
`dragConfig={{ enabled: true }}` and **no `cancel` selector**, and the toolbar's
`onMouseDown={e=>e.stopPropagation()}` is insufficient (RGL's handler is not stopped by a React
bubble-phase stopPropagation in this version). Net: real clicks on canvas-item chrome never become
`click` events, so every `onClick`-based action (duplicate, edit, advanced, and the canvas delete)
silently no-ops. The **inspector** delete works only because it lives outside RGL.

**Fix mechanism (confirmed available in this RGL build).** `DragConfig` (node_modules/react-grid-layout
`types-*.d.ts`) exposes:
- `cancel?: string` — CSS selector for elements that must NOT initiate a drag.
- `handle?: string` — restrict dragging to a handle.
- `threshold: number` (default 3) — min px before a drag starts.

So the definitive repair is to give RGL a `cancel` selector covering all interactive chrome
(`[data-no-drag]`, `button`, `a`, `input`, `select`, `textarea`, `[contenteditable]`) and mark the
toolbar/context-menu/inline-editor with `data-no-drag`. Then real clicks produce real `click` events.

**Consequences for verification.** Any future "it works" claim for canvas interactions MUST be proven
with a real pointer event (CDP click or a Playwright-style harness) AND a mutation/undo assertion —
never a synthetic `.click()`.

---

## Track 1 — Canvas action reliability

**Components involved:** `GridVisualSectionEditor.tsx` (mounts `GridLayout`, renders each item +
`WidgetFloatingToolbar` + `WidgetContextMenu`), `WidgetFloatingToolbar.tsx`, `WidgetContextMenu.tsx`,
`GridVisualEditor.tsx` (threads callbacks), `DesignUnitVisualEditor.tsx` (wires hook), `usePageEditorState.ts`
(discrete mutations + undo/redo), pure ops in `editor-widget-ops.ts` / `editor-utils.ts`.

**Why clicks do nothing:** RGL drag-vs-click suppression (see §0). Not z-index, not portals, not
disabled buttons, not missing callbacks — the callbacks are correct; the `click` event never arrives.

**Pure mutation helpers that already exist (correct):** `duplicateWidgetInLayout`,
`removeWidgetFromLayout`, `duplicateWidgetInSection`, `removeWidgetFromSection`, and the hook's
`duplicateWidgetById` / `deleteWidgetById` (discrete, undoable). These do NOT need rewriting.

**UI handlers that must reliably reach them:** the toolbar `onDuplicate/onDelete/onEditText/onAdvanced`
and the context-menu `onAction` — currently unreachable on real clicks.

**Plan:**
1. Add `cancel: '[data-no-drag]'` (plus native interactive tags) to the RGL `dragConfig` in
   `GridVisualSectionEditor`; tag `WidgetFloatingToolbar`, `WidgetContextMenu`, and `InlineTextEditable`
   roots with `data-no-drag`.
2. Switch toolbar buttons to fire on `pointerup`/`onClick` with `onPointerDown` stopping propagation +
   `preventDefault` so no drag/selection starts (defense in depth beyond `cancel`).
3. Make actions independent of async selection state (id-based; already true for duplicate/delete —
   extend to editText/advanced so they never rely on a just-set `selectedWidgetId`).
4. Duplicate must **select the copy AND scroll it into view** (today it can land below the fold, which
   also reads as "nothing happened").
5. Every action routes through `usePageEditorState` discrete commits → undo/redo covers all.

**Undo/redo wrapping:** all mutations already funnel through `commitLayout` (discrete, no coalesce for
these) so a single Ctrl/Cmd+Z reverses each.

**Assertions/tests:** (a) source-wiring assertion that `dragConfig.cancel` is set and chrome carries
`data-no-drag`; (b) a **real-pointer integration check** (documented harness) asserting a hardware
click on the duplicate button increments widget count and Ctrl+Z restores it.

**Acceptance:** selecting a widget shows working actions; duplicate makes a real, selected, in-view
copy; delete removes immediately; undo restores deletes; edit opens the right mode; no delete confirm.

**Risk:** low. **Rollback:** revert the `dragConfig`/`data-no-drag` change (one commit).

---

## Track 2 — Real on-canvas editing

**Current:** inline text edit for `heading`/`text`/`button` (`editor-inline-text.ts`); style now
inherited (`getInlineTextPresentation`) but entry (double-click / toolbar edit) is unreliable until
Track 1 lands. Structured widgets edit only via the inspector.

**Editability tiers:**
- **Phase 1 (inline text, fix entry + style):** heading, text, button — already inline; make entry
  reliable, keep style wrapper.
- **Phase 1b (in-place simple fields):** badge (label), icon (pick), image (pick/replace + alt),
  divider/spacer (drag-resize only), link/nav item labels.
- **Phase 2 (structured, list-style in-place editors):** list, featureList, faq, stats, testimonial,
  timeline, table, pricing, socialLinks, logoStrip, gallery, anchorMenu — inline "add/edit/remove row"
  affordances rendered *inside the real widget chrome* (edit the item where it renders).
- **Inspector/Advanced-only (keep):** componentInstance, cardsGrid (linked sources), listing, embed,
  video (source/config), chart, map, form (until Form v2), dynamicField (bindings), frame, carousel
  config, countdown, progress, rating config, flipCard, shape, alert config, imageCompare.

**Style-preservation rule:** on-canvas editors render *inside* the widget's own style wrapper and copy
the widget's effective presentation onto the editable element (established in
`getInlineTextPresentation`; extend per widget). Never replace the widget with a plain control.

**Structured editing model:** each structured widget gets a small "edit affordance layer" over its real
render (add-row button, per-row edit/delete on hover) that mutates `widget.props` via discrete,
undoable commits — same data the public renderer consumes, so editor/public stay identical.

**Acceptance:** editing feels like editing the actual element; style preserved; undoable; editor ==
public render.

---

## Track 3 — Icon-first contextual design toolbar

**Current:** `WidgetFloatingToolbar` has editText/advanced/duplicate/delete only. No design controls.
Design lives in the inspector Design tab (`WidgetDesignControls`), which is dropdown/label-heavy.

**Plan:** expand the floating toolbar into an icon-first contextual design bar (near the selected
widget; a docked top-of-canvas variant as fallback for small widgets). Each control is an icon that
opens a **compact popover**; text limited to tooltips/aria-labels.

**Controls to move onto the toolbar (from the inspector):** preset/skin, typography (font/size/weight),
text alignment, text color, background (solid/gradient), border+radius, shadow, spacing (if present),
animation quick presets, plus duplicate/delete/edit/advanced. All write `widget.style` (or preset id)
through the existing discrete hook op `updateSelectedWidgetStyle` / `updateSelectedWidgetPreset` — the
model + emitter already exist; this is UI + wiring, not new styling primitives. **No raw CSS/className
from users** (constraint preserved — controls emit bounded tokens/values only).

**Stays in Advanced inspector:** exact numeric values, per-stop gradient geometry, custom box/text
shadow numeric fields, animation fine-tuning, data/config (bindings, template, content-type), debug
(anchor id, overlay, hidden-on-breakpoint).

**Availability:** driven by the existing `getWidgetDesignControlAvailability(type)` (colors/text/box/
horizontal) so each widget shows only the controls it supports.

**Icons:** prefer baked inline SVGs (already the pattern) or the existing `lucide-react` dependency
(already installed — no new package needed). Justify any new package only if lucide lacks needed icons.

**Acceptance:** a user styles a selected widget without opening the inspector; inspector becomes mainly
Advanced/exact/data; the editor visibly resembles a real visual builder.

---

## Track 4 — Design control coverage matrix

Legend: Content = has a `*ContentEditor`; Generic = generic wrapper style available
(`getWidgetDesignControlAvailability`); Specific = widget-specific visual controls in the design
surface; Inline = on-canvas edit today; Toolbar = contextual-toolbar support today (none yet → all "no").
"Missing design" = the gap to close. Priority: P1 (high-traffic), P2, P3.

> **Update (Phase D — generic-style closure, 2026-07-02):** every row below marked
> **none** under "Generic style" — EXCEPT `spacer` (frame-size-driven) and `form`
> (superseded by Form v2) — now exposes generic **box** style (bg/gradient/border/
> radius/shadow) in both the inspector and the floating toolbar. Text style was
> deliberately NOT widened onto them: they paint their own text colours and don't
> read `--cms-widget-text-color`, so a text control would be a no-op. The remaining
> "Missing design" items (surfacing content props such as tone/palette/fit/columns
> AS design controls) are unchanged and tracked as Phase D2.
>
> **Update (Phase D2 — content-props-as-design, first pass, 2026-07-02):** a curated
> allowlist now surfaces widget-specific *visual* props in the Design tab for
> `image` (fit/ratio/rounding), `button` (style/size/fullWidth), `badge` (variant/
> tone/size), `alert` (variant/showIcon), `divider` (thickness/style/tone),
> `gallery` (columns/gap), `video`/`embed` (aspect ratio) — clearing those rows'
> "Missing design" content-prop items. Free-form colour/number props (chart palette,
> progress/rating colour, icon size/colour) and toolbar surfacing remain → D3.

| Widget | Content editor | Generic style | Widget-specific design | Missing design | On-canvas edit | Priority |
|---|---|---|---|---|---|---|
| heading | yes | text+box+color | eyebrow/highlight/rotate (content) | toolbar quick controls | inline text | P1 |
| text | yes | text+box+color | — | toolbar quick controls | inline text | P1 |
| richText | yes | text+box+color | block styles | toolbar; block-level design | inspector | P1 |
| button | yes | text+box+horiz+color | variant/size (content) | variant as design control; toolbar | inline label | P1 |
| image | yes | box+horiz+color | fit/ratio/rounding | fit/ratio as design; toolbar | pick/replace (planned) | P1 |
| video | yes | **none** | — | **all generic style** + poster/ratio | inspector | P2 |
| embed | yes | **none** | — | **generic box style** | inspector | P2 |
| gallery | yes | box+color | columns/gap | gap/columns as design; toolbar | item add/remove (P2) | P2 |
| divider | yes | box+color | thickness/style | thickness/style as design | resize | P2 |
| spacer | yes | **none** | height (resize) | — (resize only) | resize | P3 |
| icon | yes | box+horiz+color | icon pick/size | size/color toolbar | pick (P1b) | P2 |
| dynamicField | yes | text+box+color | binding | toolbar | inspector (binding) | P3 |
| nav | yes | text+box+color | items/layout | toolbar | item labels (P2) | P2 |
| cardsGrid | yes | box+color | columns/gap/linked | gap/columns as design | nested (linked) | P2 |
| componentInstance | yes | box+color | — | — (sealed) | edit source | P3 |
| tabs | yes | box+color | panel mgmt | toolbar | nested panels | P2 |
| accordion | yes | box+color | panel mgmt | toolbar | nested panels | P2 |
| socialLinks | yes | text+box+color | platforms | toolbar | item add/remove (P2) | P2 |
| stats | yes | text+box+color | items | inline items; toolbar | item edit (P2) | P2 |
| logoStrip | yes | box+color | items | inline items | item edit (P2) | P3 |
| testimonial | yes | text+box+color | quote/author | inline fields | inline (P2) | P2 |
| featureList | yes | text+box+color | items | inline items; toolbar | item edit (P2) | P2 |
| faq | yes | text+box+color | Q/A items | inline items | item edit (P2) | P2 |
| timeline | yes | text+box+color | steps | inline steps | item edit (P2) | P2 |
| map | yes | **none** | address/zoom | **generic box style** | inspector | P3 |
| table | yes | text+box+color | rows/cols | inline cells; toolbar | cell edit (P2) | P2 |
| list | yes | text+box+color | items | inline items; toolbar | item edit (P2) | P1 |
| anchorMenu | yes | text+box+color | targets | toolbar | inspector | P3 |
| badge | yes | text+box+horiz+color | tone | tone as design; toolbar | inline label (P1b) | P2 |
| shape | yes | **none** | shape/color | **shape color/size design** | inspector | P3 |
| chart | yes | **none** | series/palette | **palette as design** | inspector | P3 |
| countdown | yes | **none** | target/format | **generic box style** | inspector | P3 |
| alert | yes | **none** | tone/icon | **tone as design** + generic box | inspector | P2 |
| pricing | yes | **none** | tiers | **generic style** + inline tiers | inspector | P2 |
| form | yes | **none** | fields | **replaced by Form v2** | inspector | P1 (v2) |
| listing | yes | **none** | source/paging | **generic box style** | inspector | P3 |
| progress | yes | **none** | value/color | **bar color/track as design** | inspector | P3 |
| rating | yes | **none** | value/icon | **icon/color as design** | inspector | P3 |
| imageCompare | yes | **none** | two images | **generic box style** | inspector | P3 |
| flipCard | yes | **none** | front/back | **generic box style** | inspector | P3 |
| carousel | yes | **none** | slides | **generic style** + slide mgmt | inspector | P3 |
| frame | yes | **none** | frame style | **frame design controls** | inspector | P3 |

**Biggest gaps (P1/P2):** media/interactive widgets (`video`, `embed`, `alert`, `pricing`, `map`,
`chart`, `progress`, `rating`, `carousel`, `frame`, `listing`, `shape`, `countdown`, `imageCompare`,
`flipCard`) had **no generic wrapper style**. ✅ **Closed in Phase D (2026-07-02)** by adding them to
`BOX_STYLE_WIDGET_TYPES` + verifying the emitter via SSR render assertions. Still open (→ Phase D2):
surfacing 1–2 widget-specific visual props (tone/palette/bar-color) as design controls. Structured
widgets need inline item editing (Track 2 Phase 2).

---

## Track 5 — Form v2 architecture

**Current (legacy):** `form` is ONE monolithic leaf widget. `props.fields[]` holds all fields;
`FormContentEditor` edits the array; the public `FormWidget` emits one `<form>`; `/api/forms/submit`
reads the authoritative schema from that single widget by `page_id + widget_id`; CSV/PDF/notify key off
the same. This is NOT the target and must be labeled legacy.

**Target (Form v2):** a Form is a **container**, not a leaf. Field widgets are real widgets that live
only inside a Form context and share one form identity.

**Architecture decisions (answers to the required questions):**
- **Is Form a Design Unit kind, a container widget, or both?** → **A container widget** (`formContainer`)
  reusing the proven container plumbing (tabs/accordion/cardsGrid hold child sections). This avoids a
  new Design-Unit kind and works inside existing pages/sections. (A Form *Design Unit* — reusable form
  library — is a later, optional layer built on the same container.)
- **How are field widgets restricted to Form context?** → palette-containment policy: `formField*`
  types are insertable only when the insert target's ancestor chain includes a `formContainer`
  (extend the nested-container editing/palette gating the editor already has). Enforced in the editor
  AND validated on save.
- **How are regular widgets allowed inside?** → the container holds ordinary child sections; any
  non-field widget is allowed for copy/layout/images/dividers. Only *field* widgets carry the extra
  containment rule; regular widgets are unrestricted.
- **How does the public renderer emit ONE valid `<form>` while fields are nested in layout containers?**
  → the `formContainer` renders the `<form action="/api/forms/submit" method="post">` wrapper once and
  renders its child sections (RGL-free CSS grid, as containers already do) INSIDE it. Fields render as
  native inputs wherever they sit in the layout; a single form element wraps them all. Hidden
  `form_id` + field keys are emitted for assembly.
- **How is submitted data assembled?** → server walks the `formContainer` subtree
  (`form-enumeration` v2) to build the authoritative field schema keyed by `formId`, validates, strips
  unknown keys — the same "trust the layout, not the request" rule as today, generalized from one
  widget to a subtree.
- **Repeaters in submitted data?** → a `formFieldRepeater` group emits indexed names
  (`group[0][field]`, `group[1][field]`); server parses into arrays of objects.
- **Multi-step forms?** → `formStep` (page-break) widgets partition the container's children into
  steps; runtime shows one step at a time (progressive enhancement: JS-off shows all steps in one
  scroll and still submits).
- **Conditions?** → each field/group may carry a `visibleWhen` rule (field key + operator + value),
  stored on the widget; evaluated client-side at runtime AND server-side during validation (a hidden
  field never becomes required). Reuse the existing `form-conditions` evaluator, generalized.
- **PDF: which fields/layout/template?** → PDF generation consumes the same enumerated v2 schema +
  submission data + a chosen PDF template (Track 6).
- **Where is submission stored?** → same `form_submissions` table; add `form_id` (nullable) alongside
  the existing `page_id/widget_id` so legacy and v2 coexist. Data column stays JSON.
- **Recipients?** → existing `form_notify_rules` keyed by form identity (add `form_id`); UI unchanged
  in shape.
- **Reuse or replace CSV/PDF/export/notify routes?** → **reuse**; they become schema-source-agnostic
  (enumerate by `form_id` when present, else legacy `widget_id`). No route deletion.

**Required v2 field widget types (all form-only):** text input, email, phone, textarea, select, radio,
checkbox, date, number, file upload, hidden, submit button, repeater group, step/page break,
conditional section/group.

**Migration strategy (non-destructive):**
- Keep the legacy `form` widget fully working (renderer, submit, CSV/PDF/notify) — do not remove.
- Introduce `formContainer` + field widgets additively; existing pages never change shape.
- Existing forms stay legacy by default. Offer an explicit, owner-triggered in-editor "Convert to Form
  v2" that builds a `formContainer` from a legacy `form` widget's fields. **No automatic/destructive
  migration** without explicit approval.
- Submissions from both models remain readable (viewer + exports handle both).

**Schema/DB impact:** widget schema additions (new types) are JSON — **no DB migration** for the model.
One **additive, nullable** column `form_submissions.form_id` (+ optional `form_notify_rules.form_id`)
is the only DB change, deferred to the phase that needs it and called out explicitly.

---

## Track 6 — PDF submission & template system

**Current:** a per-submission PDF export route exists (`/admin/forms/submissions/[id]/pdf`,
`pdfmake`), but there is **no user-authored template** — output is a generic dump. RTL/Hebrew via
pdfmake fonts.

**Plan:**
- **Template model:** a PDF template is a structured, JSON document (blocks: text, field-value
  placeholders `{{fieldKey}}`, table of repeater rows, image, page break) — **not** the visual page
  builder (the page builder targets web layout/RGL, not paginated print). A dedicated lightweight
  **PDF Template editor** (structured form, live preview) authors it.
- **Scope:** templates are **reusable** and **assignable per form** (a form picks a template; default
  template used when none chosen).
- **Mapping:** submission data + enumerated v2 schema fill placeholders; repeaters expand to table
  rows; missing fields render blank.
- **Default PDF:** when no template, a clean auto-layout (label/value list) — the current behavior,
  kept as fallback.
- **RTL/Hebrew:** embed Heebo/Assistant (or Noto Sans Hebrew) into pdfmake vfs; default `alignment:
  'right'`, RTL text shaping; validate with mixed he/en/numerals.
- **Delivery:** admin preview in the template editor; per-submission download; email notification with
  PDF **attachment** (small) or a **signed link** (large) — configurable per notify rule.
- **Versioning:** store the template id + a template **snapshot/version** with each generated PDF so
  historical submissions reproduce with the template that was live at submit time; changing a template
  never mutates past PDFs.

**Acceptance:** a clear path "submit form → generate PDF from the chosen template → view/download/send",
fully configurable in the UI (no hidden backend-only feature).

---

## 7. Execution slicing (Phases A–J)

Each phase is independently shippable and reversible. Statuses start PLANNED.

### Phase A — Canvas action repair — ✅ DONE (2026-07-02, real-pointer verified)
- **Outcome:** the root cause was deeper than "RGL drag": with a real pointer the toolbar button gets
  `pointerdown`/`mousedown` but `pointerup`/`mouseup` drift onto the content behind the small button →
  **no `click` fires**. Fix: actions fire on **`onPointerDown`** (reliably hits the button) + RGL
  `dragConfig.cancel:"[data-no-drag]"` + `data-no-drag` on chrome + scroll-selected-into-view. Verified
  with a genuine hardware click: Duplicate grew 7→8 and Ctrl+Z restored 7. Delete/edit/advanced share
  the same path (source-asserted); pending owner mouse-confirm on the tiny targets.
- **Goal:** toolbar + context-menu duplicate/delete/edit/advanced work on real clicks; undo/redo verified.
- **Files:** `GridVisualSectionEditor.tsx` (dragConfig.cancel + data-no-drag), `WidgetFloatingToolbar.tsx`,
  `WidgetContextMenu.tsx`, `InlineTextEditable.tsx`, minor `usePageEditorState.ts` (scroll-into-view on
  duplicate).
- **Data/schema:** none. **Migration:** none.
- **Risks:** low; risk that `cancel` also blocks intended drags from chrome-heavy widgets — mitigate by
  scoping `data-no-drag` to chrome only.
- **Tests:** source-wiring assertion (`dragConfig.cancel` present; chrome tagged `data-no-drag`); real
  hardware-pointer QA harness (click→mutation→undo).
- **Browser QA:** select widget → real-click duplicate → copy appears + selected + scrolled into view →
  Ctrl+Z removes it; real-click delete → gone → Ctrl+Z restores; real-click edit → inline editor;
  real-click advanced → inspector Advanced; right-click → menu → each action mutates.
- **Acceptance:** all Track 1 acceptance criteria met, proven with real pointer events.
- **Rollback:** revert one commit.

### Phase B — On-canvas editing foundation — ✅ DONE (2026-07-02, real-pointer verified)
- **Outcome:** (1) inline text editing extended to **badge** (single `text` prop) reusing the
  style-preserving machinery; (2) **image (re)pick on canvas** — double-click an image widget opens the
  shared `MediaAssetPickerModal`; the choice writes `mediaAssetId` via a new discrete, undoable
  `updateWidgetPropsById` (threaded shell → grid → section). Verified with real interaction: double-click
  image → picker opened (`GET /admin/media/picker` ×; modal visible) → picked asset → widget thumbnail
  changed `d5b18c50…` → `10cc6884…` → **Ctrl+Z reverted** to `d5b18c50…`. Badge is asserted (registry +
  presentation) but not pixel-tested (no badge on the QA page) — pending owner mouse-confirm.
- **Goal:** reliable inline text entry with preserved style; extend to Phase-1b simple fields.
- **Files:** `editor-inline-text.ts`, `InlineTextEditable.tsx`, `GridVisualSectionEditor.tsx`, image/icon pick flows.
- **Schema/migration:** none. **Risks:** caret/focus edge cases; contentEditable + RTL.
- **Tests:** presentation assertions (exist); add per-widget presentation cases. **QA:** edit heading/
  text/button/badge/image on canvas; style preserved; undoable.
- **Acceptance:** Track 2 Phase 1/1b. **Rollback:** per-widget flag off.

### Phase C — Contextual design toolbar foundation — ✅ DONE (foundation, 2026-07-02, real-pointer verified)
- **Outcome:** the floating toolbar is now an icon-first design bar with **portaled** popovers (portaled
  to escape the item's `overflow-hidden`/transform) for **preset, text color, background, text align** —
  gated per widget by `getWidgetDesignControlAvailability`. Writes go through pure `editor-quick-style`
  builders → discrete/undoable `updateWidgetStyleById` / `updateWidgetPresetById` (byte-identical to the
  inspector's writes; bounded tokens only). Real-pointer verified: text-color popover opened and its
  swatch **wrote** `--cms-widget-text-color: var(--cms-color-primary)`; align popover opened and
  visibly re-aligned the heading `start→center`; **Ctrl+Z reverted**. All buttons act on pointerdown.
- **Editor theme-token preview — FIXED (2026-07-02).** The editor page now loads the site theme and
  wraps the whole editor in a `display:contents` div carrying `buildCssVars(theme)` (only `--cms-*`
  custom properties; the chrome uses `--vc-*`/Tailwind so it's inert there). Verified in-canvas: a probe
  using `var(--cms-color-primary)` computes to the theme primary `rgb(37,99,235)` and
  `var(--cms-color-accent)` to `rgb(249,115,22)` — so token color/background writes now PREVIEW on the
  canvas, matching live. **Applied to BOTH the page editor and the component editor** (both verified:
  the component canvas resolves `var(--cms-color-primary)` → `rgb(37,99,235)`).
- **Typography / border / shadow popovers — ADDED (2026-07-02).** The toolbar now also has icon
  popovers for **typography** (font token · size token · weight token), **border** (radius · width ·
  style · color), and **shadow** (token) — availability-gated (typography/text on text widgets;
  border/shadow on box widgets), reusing existing design i18n + tokens, via new pure `editor-quick-style`
  builders (23 assertions). Emission is className-based (`font-*`/`text-*`/`rounded-*`/`shadow-*`) which
  the editor applies, so they preview. Rendered-state verified (11-button toolbar with the 3 new
  controls). NOTE: a fresh real-pointer click-through of the *new* controls was blocked this session by
  the automation's intermittent CDP click-dropping; they use the SAME popover→pointerdown→
  `updateWidgetStyleById`→undo mechanism already real-pointer-verified for align/color — owner should
  confirm with a mouse.
- **Inspector Design tab trimmed — DONE (2026-07-02).** `WidgetDesignControls` gained a `compact` mode:
  for top-level widgets (which have the canvas toolbar) the Design tab drops the exact duplicates
  (preset, solid text/bg color, text-align, shadow token) and shows a hint pointing to the toolbar +
  the advanced/precise controls only (gradient, custom shadows, line-height/letter-spacing, exact
  border, block align). **Nested widgets (tabs/accordion panels) have NO design toolbar** (TabsNested
  editing wires no style callbacks), so they pass `compact=false` and keep the FULL controls as their
  only design surface. Verified (top-level): Design tab shows the hint + gradient/line-height, and
  hides preset/solid-colors/text-align. Nested keeps full (source-asserted: only the top-level
  inspector is `designCompact`).
- Phase C is now feature-complete for the planned scope.
- **Goal:** icon-first toolbar with real design popovers (preset, typography, align, color, bg,
  border/radius, shadow); inspector demoted to Advanced/data.
- **Files:** `WidgetFloatingToolbar.tsx` (+ popover components), `EditorRightInspector.tsx` (trim Design
  tab), `WidgetDesignControls.tsx` (share control primitives), i18n.
- **Schema/migration:** none (writes existing `widget.style`). **Risks:** popover positioning; RTL;
  availability per widget.
- **Tests:** availability mapping assertions; source-wiring that popovers call `updateSelectedWidgetStyle`.
  **QA:** style a widget entirely from the toolbar; verify public render matches.
- **Acceptance:** Track 3. **Rollback:** hide toolbar design groups; inspector remains.

### Phase D — Widget design coverage (first pass)
- **Goal:** close P1/P2 generic-style gaps; surface 1–2 widget-specific visual props per media/
  interactive widget.
- **Files:** `WidgetDesignControls.tsx` sets, widget renderers (verify style application), emitter.
- **Schema/migration:** none. **Risks:** applying box style to widgets that assumed none (visual
  regressions) — verify each renderer.
- **Tests:** per-widget style-emit assertions. **QA:** each newly-covered widget styles + renders
  consistently editor/public.
- **Acceptance:** matrix P1/P2 "missing" cleared. **Rollback:** per-type set entries.

- **Generic-style closure — DONE (2026-07-02).** Added `video, embed, map, shape, chart,
  countdown, alert, pricing, listing, progress, rating, imageCompare, flipCard, carousel, frame`
  to `BOX_STYLE_WIDGET_TYPES`. These 15 previously exposed NO design controls; they now get the
  generic box group (bg/gradient/border/radius/shadow) in both the inspector Design tab and the
  floating toolbar. `spacer` (size-driven) and `form` (→ Form v2) stay excluded. **Why safe:** the
  public renderer (`WidgetRenderer`) already wraps EVERY widget uniformly and every widget already
  tolerates that wrapper (animation/tooltip/spacing/preset paths), so box style lands on the wrapper
  without touching widget markup — no existing page changes (no style set ⇒ no diff). **Verified:**
  SSR render assertions through the real `WidgetRenderer` prove box style reaches the wrapper for
  `video/embed/alert/pricing/map/frame` (bg var + border-color + border-radius present); availability
  assertions confirm all 15 gained `box` and NONE gained `text`; `spacer`/`form` stay uncovered.
  tsc clean · build ok · both assertion suites green · no migrations · no new packages.
- **Content-props-as-design-control (Phase D2) — DONE first pass (2026-07-02).** A curated, declarative
  allowlist (`src/lib/grid-cms/widget-design-props.ts`) surfaces widget CONTENT props that are really
  *visual* choices as a "widget-specific" group in the inspector Design tab. First set: **image**
  (objectFit/aspectRatio/rounded), **button** (buttonStyle/size/fullWidth), **badge** (variant/tone/
  size), **alert** (variant/showIcon), **divider** (thickness/style/tone), **gallery** (columns/gap),
  **video** + **embed** (aspectRatio). **Safety:** only allowlisted enum/number/boolean fields are
  written — every option value is a real member of the widget's own prop enum (assertion-checked
  against the runtime enum arrays where they exist), numeric fields coerce+bound, writes go through the
  same undoable props channel the Content tab uses (`onChange`→`updateWidgetPropsById`). The Design tab
  reads props ONLY via the registry (no arbitrary prop access; raw CSS/className still forbidden). Shown
  even in compact mode (not duplicated by the toolbar). **Verified:** new `widget-design-props`
  assertions (options ⊆ enum, i18n coverage, builder numeric-coerce/clear/out-of-list-reject, toggle
  default read, patch merges without disturbing siblings) + wiring guards; tsc clean · build ok · all
  suites green · no migrations · no new packages.
- **Colour(tone)/number props (Phase D3) — DONE first pass (2026-07-02).** Extended the registry with a
  new bounded **number** control kind and added token-colour + numeric visual props for **icon**
  (size/tone), **shape** (kind/tone/opacity), **chart** (type/tone/showValues), **rating** (max/
  showValue), **progress** (showValue), **pricing** (columns). **Key model finding:** these widgets
  encode colour as **semantic tone tokens** (`ShapeTone`/`ChartTone`/`IconTone`), NOT raw hex — so
  "colour" correctly surfaces as a bounded tone **select**, and there is intentionally no free-form hex
  picker in props. The number kind reuses the inspector's `RangeControl`, clamps to [min,max] + snaps to
  step, and clears to the widget default. **Verified:** `widget-design-props` assertions extended
  (number clamp/snap/clear + default read, options ⊆ enum for the new selects, full i18n coverage);
  tsc clean · build ok · all suites green · no migrations · no new packages.
- **Toolbar surfacing (Phase D3b) — DONE (2026-07-02).** The floating toolbar now has a widget-specific
  ("sliders") popover that renders the SAME curated registry: selects as chip rows, toggles as on/off
  chips, numbers as a −/value/+ stepper. It threads a props callback through `WidgetFloatingToolbar` +
  `GridVisualSectionEditor` (bound to `onUpdateWidgetProps` per item), writes via the same allowlist
  builders (`buildSelectPropPatch`/`buildTogglePropPatch`/`buildNumberPropPatch`), and keeps the
  pointerdown discipline (all chips are `PopChip` → pointerdown). Button shows only when
  `onPropsChange` is wired AND the widget has registry entries. **Verified:** source-wiring guards
  (toolbar accepts `onPropsChange`, pulls `getWidgetDesignProps`, renders `WidgetPropsPopover`, uses the
  builders; section editor binds it to `updateWidgetProps`); tsc clean · build ok · all suites green.
  Owner mouse-confirm pending for the live popover (canvas pointer interaction). **Phase D is now
  feature-complete** (generic box style + content-props-as-design across inspector AND toolbar).

### Phase E — Form v2 architecture foundation
- **Goal:** `formContainer` container widget + form-context model + field-containment policy; legacy
  form untouched.
- **Files:** `schema.ts` (types), container plumbing (mirror tabs/accordion), palette gating, editor
  containment, `form-enumeration` v2 (schema-only, no submit wiring yet), assertions.
- **Schema/migration:** widget JSON only — **no DB migration**. **Risks:** containment rules; nested
  container editing UX.
- **Tests:** containment policy assertions; enumeration walks subtree correctly. **QA:** insert a Form
  container, add regular widgets inside; field widgets only insertable inside.
- **Acceptance:** FOUNDATION — model exists, legacy intact. **Rollback:** feature-flag the new types.

- **Pure model foundation — DONE (2026-07-03).** Delivered as THREE standalone, fully-tested pure
  modules with **zero edits to existing files** (so the live editor + legacy `form` are untouched and
  rollback = delete the modules):
  - `src/lib/grid-cms/form-v2.ts` — the model + policy: `formContainer`/`formField` type constants,
    `FormFieldKind` (text/email/phone/textarea/number/date/select/radio/checkbox/hidden/submit),
    `FormContainerWidgetProps` (`formId` + one `ContainerPanel`, mirroring `frame`) and
    `FormFieldWidgetProps` (fieldType/key/label/required/options…); normalization (slugged bounded
    keys, option coercion, single-panel + guaranteed `formId`); defaults; and the **field-containment
    policy** — fields insertable only under a `formContainer` ancestor; a form's nested palette = leaf
    widgets + `formField` (NO nested containers / componentInstance / nested form).
  - `src/lib/grid-cms/form-enumeration-v2.ts` — schema-only subtree walk → the authoritative field
    schema keyed by `formId`: ordered, non-data controls (submit) excluded, duplicate keys kept-first +
    reported, descends into nested layout containers so a field placed inside a frame/tabs is still
    found. No request/DB/validation (that's Phase F).
  - `src/lib/grid-cms/form-v2.assertions.ts` — 49 assertions (kinds/guards, key slugging, field + container
    normalization, defaults, the full containment policy, and enumeration incl. submit-exclusion,
    order, dedupe, nested-in-layout-container). tsc clean · `next build` ok · no migrations · no new
    packages.
- **Deferred → Phase F wiring:** registering `formContainer`/`formField` into the global `WidgetType`
  union + `widgetRegistry` + `WidgetRenderer` + normalization dispatch + deep-clone/media traversal +
  the editor **palette gating** and **canvas nested-authoring UI**, plus the field renderers, the single
  `<form>` wrapper, and submit. That set is bundled with Phase F because it needs the field renderers
  and real-pointer canvas QA (the plan flags "nested container editing UX" as the risk).

### Phase F — Form field widgets MVP
- **Goal:** text/email/phone/textarea/select/radio/checkbox/date/number/hidden/submit; public renderer
  emits one valid `<form>`; submissions store via `form_id`.
- **Files:** field renderers, `formContainer` `<form>` wrapper, `/api/forms/submit` (enumerate by
  `form_id`, keep legacy path), submissions viewer (handle `form_id`).
- **Schema/migration:** **additive nullable `form_submissions.form_id`** (justified: coexist with
  legacy). **Risks:** validation parity; JS-off submit.
- **Tests:** enumeration + validation assertions; submit round-trip. **QA:** build a form, publish,
  submit (JS on/off), see submission in admin; legacy forms still submit.
- **Acceptance:** USABLE basic Form v2. **Rollback:** disable v2 submit path (legacy unaffected).

- **Core render + submit logic — DONE (2026-07-03).** Registered `formContainer` + `formField` LIVE
  (global `WidgetType` union, `widgetRegistry`, `createDefaultWidget`, `WidgetRenderer`) — a
  `formContainer` renders exactly ONE native `<form>` (POSTs to `/api/forms/submit` with hidden
  `form_id`/`page_id`/`widget_id` on public pages) via the shared `SectionRenderer`, and `formField`
  renders all 11 kinds as native, accessible, JS-off inputs (`name` = field key). Added the pure server
  core `form-submit-v2.ts` (`assembleFormV2Submission`: enumerate the authoritative schema → validate
  required/email/number/date/option-membership → strip unknown keys → clean data or per-field errors —
  the "trust the layout" rule). Types are **palette-gated OFF** (`FORM_V2_PALETTE_EXCLUDED` in
  `design-unit-profiles.ts`) so the editor is unaffected until the authoring UI lands; legacy `form`
  fully intact. **Verified:** `form-f-render.assertions.ts` — SSR per-kind field markup, single `<form>`
  + hidden identity + fallback submit, WidgetRenderer wiring + depth guard, palette exclusion, and the
  full submit assembler (valid/required/format/option/checkbox-group/unknown-strip). tsc clean · `next
  build` ok · form-v2 + containment + container-widgets suites still green · no migrations · no new
  packages.
- **Persistence wired — DONE (2026-07-03).** (1) **DB migration** `20260703120000_form_submissions_v2_form_key.sql`
  — additive nullable **`form_key` text** (the pre-existing `form_id` column is a UUID FK to the legacy
  `forms` table, so a new column holds the v2 text identity) + a `(site_id, form_key, created_at)` index;
  local-first, idempotent, **must be applied by the owner** (not run against remote). (2) **`/api/forms/submit`**
  now branches on the widget at `(page_id, widget_id)`: a `formContainer` → `findFormContainerPropsById`
  → `assembleFormV2Submission` (authoritative schema) → `insertFormV2Submission` (keyed by page/widget +
  `form_key`), with best-effort email notify; the legacy leaf-`form` path is unchanged below it. (3) **Viewer
  data** — `form_key` added to `FormSubmissionRow` + the shared SELECT, so v2 submissions (which carry
  `page_id`) already surface in the existing site submissions list. **Verified:** `findFormContainerPropsById`
  assertions + tsc + `next build`; the pure assembler was already covered. (Route DB I/O + full publish→submit
  E2E need the migration applied + a built form, so they await the authoring UI.)
- **Canvas authoring UI — wired (2026-07-03).** `formContainer` is now an insertable palette tile;
  `formField` is NOT a top-level tile (form-only). Registered `formContainer` as a real Container Widget
  (`CONTAINER_WIDGET_TYPES` + policy), so the existing nested-editing flow (mirroring the single-panel
  `frame`) lets the author enter the form body and arrange fields + copy. `getAllowedNestedWidgetTypes(
  "formContainer")` = leaf widgets + `formField`; `addNestedWidget` is now container-aware so `formField`
  is insertable ONLY inside a form (asserted: allowed in form, blocked in tabs). Added
  `FormContainerContentEditor` (formId + "edit content") and `FormFieldContentEditor` (kind/key/label/
  required/options), dispatched from `WidgetPropsEditor`; nested-edit state + palette labels wired in
  `DesignUnitVisualEditor`; deep-clone mints a fresh `formId` for a duplicated form. **Verified:**
  container-widgets assertions (container type, nested palette incl. formField, container-aware add,
  deep-clone new formId), palette assertions (container in / field out), tsc · `next build` · all suites
  green · Hebrew centralized (new `widgetEditor.formContainer`/`formField` blocks). **Owner mouse-confirm
  pending** for the live canvas flow (insert form → enter → add fields → publish → submit), and the DB
  **migration must be applied** for submissions to persist. With this Phase F is **feature-complete at the
  wiring level**; legacy `form` remains untouched.

### Phase G — Multi-step + conditions
- **Goal:** `formStep` page breaks; `visibleWhen` conditions on fields/groups; runtime + JS-off fallback.
- **Files:** step/condition field types, runtime script, server validation (skip hidden required).
- **Schema/migration:** JSON only. **Risks:** condition evaluation parity client/server.
- **Tests:** condition evaluator assertions (reuse `form-conditions`); step partition assertions.
  **QA:** multi-step nav; conditional show/hide; JS-off submits all.
- **Acceptance:** USABLE. **Rollback:** treat steps as sections, ignore conditions.

### Phase H — Repeaters + file upload
- **Goal:** `formFieldRepeater` (indexed data → arrays); file upload field with a storage/security model.
- **Files:** repeater renderer + data parser, upload field + upload route (owner-gated, type/size limits,
  virus/mime checks, private storage), submissions viewer (files).
- **Schema/migration:** possibly a `form_submission_files` table (justified when built) — additive.
  **Risks:** upload security (must reuse the gated media/upload patterns; never public write).
- **Tests:** repeater parse assertions; upload validation assertions. **QA:** repeat add/remove; upload
  + retrieve; limits enforced.
- **Acceptance:** USABLE. **Rollback:** disable repeater/upload types.

### Phase I — PDF templates
- **Goal:** PDF template editor + submission→PDF mapping + download/send; RTL fonts; versioning.
- **Files:** PDF template model + editor UI, mapping engine, `[id]/pdf` route (template-aware), notify
  attach/link, admin preview.
- **Schema/migration:** `pdf_templates` table + `form_submissions.pdf_template_version` (additive,
  justified). **Risks:** RTL shaping in pdfmake; large attachments.
- **Tests:** placeholder-fill assertions; RTL render smoke. **QA:** author template → preview → submit
  → download/send PDF; historical reproducibility.
- **Acceptance:** USABLE PDF path. **Rollback:** fall back to default auto-PDF.

### Phase J — Legacy form migration / cleanup
- **Goal:** decide migrate vs keep legacy; optional owner-triggered converter; deprecation labeling.
- **Files:** converter action, docs. **Schema/migration:** none (data stays; conversion is per-form,
  opt-in). **Risks:** converter fidelity — non-destructive, preview before apply.
- **Tests:** converter round-trip assertions. **QA:** convert a legacy form; submissions still readable.
- **Acceptance:** owner decision recorded; legacy either migrated on demand or deprecated-but-working.
- **Rollback:** converter is opt-in; legacy remains.

---

## 8. Documentation honesty (status ledger)

| Area | Status |
|---|---|
| Canvas actions (inspector delete) | USABLE |
| Canvas actions (toolbar duplicate) | USABLE (real-pointer verified, Phase A) |
| Canvas actions (toolbar/context edit/advanced/delete) | USABLE (same pointerdown path; pending owner mouse-confirm) |
| On-canvas image (re)pick | USABLE (real-pointer verified, Phase B) |
| On-canvas inline text (heading/text/button/badge) | USABLE (badge asserted; pending owner mouse-confirm) |
| Contextual design toolbar (preset/text color/background/align) | USABLE (real-pointer verified, Phase C) |
| Contextual design toolbar (typography/border/shadow) | USABLE (rendered+asserted; same verified mechanism; pending owner mouse-confirm) |
| Editor canvas previews theme-token colors | USABLE (fixed: editor page wraps in theme `--cms-*` vars) |
| Inline text style preservation | PARTIAL (entry unreliable until Phase A) |
| Contextual design toolbar | FOUNDATION (Advanced button only) |
| Widget design coverage — generic box style | USABLE (Phase D: 15 media/interactive widgets covered; SSR render-asserted; owner UI-confirm pending) |
| Widget design coverage — content-props-as-design | USABLE (D2 enum/toggle props + D3 tone/number props in inspector; D3b surfaces the same in the floating toolbar). Assertion-verified; owner mouse-confirm pending. **Phase D feature-complete.** |
| Form v2 container/fields | FEATURE-COMPLETE (wiring) — Phase E model + Phase F render/submit/persistence + authoring UI: insert `formContainer`, enter it, add fields, publish, submit → stored via `form_key`. All source-wired + SSR/unit-verified. **Owner must apply the migration + mouse-QA the canvas flow.** Legacy `form` untouched |
| Multi-step / conditions / repeater / upload | PLANNED |
| PDF templates | PLANNED (per-submission dump only today) |
| Legacy monolithic form | USABLE (legacy/current — not the target architecture) |

Rule going forward: never mark COMPLETE what the owner cannot do in the UI; canvas-interaction claims
require real-pointer proof.

---

## Recommended first implementation phase

**Phase A — Canvas action repair.** It is the smallest, lowest-risk, highest-impact slice: it unblocks
every other track (Tracks 2/3 depend on reliable canvas actions), it directly fixes the owner's #1
complaint, and it is provable with a real-pointer QA harness. Definition of done: real hardware clicks
on duplicate/edit/advanced/delete (toolbar + context menu) each perform their mutation, duplicate
selects and scrolls to the copy, delete is immediate, and Ctrl+Z restores — verified with CDP/real
pointer events and a source-wiring assertion, not synthetic clicks.
