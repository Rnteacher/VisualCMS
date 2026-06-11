# Nested Container Widgets — Architecture Plan (Tabs / Accordion)

**Phase:** X7L-A (docs / planning) · **Date:** 2026-06-03
**Status:** Architecture decision document for owner review. **No application
code, no schema change, no packages, no migrations, no runtime UI.** The sole
deliverable is this document (plus the X7L-A state notes).

> Decides *how* Tabs and Accordion should be built as **Container Widgets** with
> internal editable canvases, **before** any implementation. Related docs:
> [design-unit-and-widget-expansion-map.md](design-unit-and-widget-expansion-map.md)
> (§7 widget rule, §8 backlog, §10 recursion/containment),
> [design-unit-type-profiles.md](design-unit-type-profiles.md) (typed profiles /
> single editor), and the canonical schema in `src/lib/grid-cms/schema.ts`.

---

## 1. Purpose

Owner clarification for the X7L interactive-widget wave: **Tabs and Accordion
must not be simple title/text widgets.** Each tab / accordion panel must be able
to hold a *real layout of widgets* — an internal canvas — not a single text
field.

That changes the architecture. Tabs and Accordion are no longer leaf widgets;
they are **Container Widgets**: widgets whose `props` carry one or more nested
panels, each with its own canonical layout of widgets. This document defines:

1. The Container Widget concept and how it differs from the existing four
   composition concepts.
2. A canonical, library-agnostic **nested data model** that reuses the existing
   section schema.
3. The **editor architecture** for authoring nested canvases without nesting an
   active RGL grid inside another active RGL grid.
4. A **selection / inspector** path model for host-vs-nested editing.
5. The **public renderer** approach (RGL-free, accessible).
6. **Validation, media/binding traversal, save/duplicate, recursion** rules.
7. A concrete **phased roadmap** (X7L-B Tabs → X7L-C Accordion → X7L-D QA).

This document does **not** implement Tabs or Accordion. It is the contract the
implementation phases will follow.

---

## 2. Why Tabs / Accordion are Container Widgets

A **Container Widget** is still one `WidgetInstance` in the host section's
`widgets[]`, placed by one `WidgetPlacement` (`col/row/colSpan/rowSpan`) like any
other widget. What makes it a *container* is that its `props` hold one or more
**panels**, and each panel owns an internal canonical layout (sections of
widgets). The container's own behavior (which panel is visible/open) governs how
those internal layouts are presented.

How it differs from the existing concepts (see expansion-map §3):

| Concept | Identity / storage | Edit surface | Reuse / linkage |
|---|---|---|---|
| **Leaf Widget** (heading, image, icon…) | one `WidgetInstance`, props are scalar/array data | host inspector | none (it *is* its source) |
| **Container Widget** (tabs, accordion, future slider/cards-grid) | one `WidgetInstance`; `props` contain **panels → nested sections → widgets** | host inspector **+ a nested editing scope** for the active panel | content is **local** to the host page/component; no central master |
| **Design Unit** (page/component/header/footer/hero/cta) | separate record (`pages` / `reusable_components`) | its own editor *context* (canvas/palette/status) | authored once, reused/assigned |
| **Linked Component** (`componentInstance`) | host widget storing only `componentId` | edited **at the source** unit | sealed reference; source edits propagate |
| **Section Pattern** | `section_patterns` row | dissolves into ordinary widgets on insert | copy-on-insert, no back-link |

**Decision rule (extends expansion-map §3.5):**
> Use a **Container Widget** when one widget's *behavior* must control **multiple
> internal layout regions**, and that content is **local to the host** page /
> component rather than centrally managed. If the composition must be managed
> centrally or placed as one locked item → it is a **Design Unit / Linked
> Component**, not a Container Widget. If it is a single behavior-free grouping →
> it is a **Section Pattern**.

Why not make a tab panel a Design Unit / `componentInstance`? Because the content
is page-local (authored inline, not a reusable master), and allowing
`componentInstance` inside a panel would immediately require the recursion guard
(expansion-map §10), which is explicitly deferred to X7N. Container Widgets give
us nested *layouts* without nested *linkage*.

---

## 3. Current Invariants (must be preserved)

- **RGL is editor-only.** `react-grid-layout` may appear **only** in
  `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`. The
  RGL-full-presence scan must continue to match that one file.
- **Public renderer is RGL-free.** `GridPageRenderer` → `SectionRenderer` →
  `WidgetRenderer` use CSS Grid (`grid-cols-4 md:grid-cols-8 lg:grid-cols-12`)
  and the `col/row/colSpan/rowSpan` → `gridColumn/gridRow` mapping only.
- **Canonical placements** use `col / row / colSpan / rowSpan`. Raw RGL
  `x/y/w/h` are **never persisted** (the adapter converts at the editor boundary
  in `src/lib/grid-cms/adapters`).
- **Hebrew** fixed UI strings live only in `src/lib/i18n/he.ts`.
- **No new DB migrations** unless absolutely necessary (nested layouts live
  inside `widget.props`, inside the existing `pages.layout` / component
  `layout_json` JSON — so **none** is needed).
- **No Forms now.** Card deferred until the X7N recursion/containment guard.
- **`componentInstance` stays blocked** in non-page / nested contexts until the
  recursion guard exists.

---

## 4. Data Model Options

The unit of nested content should reuse the canonical schema as much as possible
so the public renderer, validators, media collectors, and editor mutation
helpers can be **shared** rather than duplicated.

**Option A — panel stores a full `GridPageLayout`**
```ts
type ContainerPanel = { id: string; title: string; layout: GridPageLayout };
```
- Pros: identical to a page; existing `editor-utils` helpers (`addSection`,
  `addWidgetToSection`, …) operate directly on it.
- Cons: heavy. `GridPageLayout` carries `version` and multi-section semantics
  that are overkill per panel; encourages deep section trees inside a widget;
  larger documents; conflates "page root" with "panel".

**Option B — panel stores `sections: GridSection[]`** *(recommended)*
```ts
type ContainerPanel = { id: string; title: string; sections: GridSection[] };
```
- Pros: reuses the exact `GridSection` shape (settings + `layouts` +
  `widgets`); the public `SectionRenderer` renders it **unchanged**; validators
  and media collectors that already walk `GridSection` can be reused via a small
  adapter; grows from one section to many without a shape change.
- Cons: needs a thin wrapper for the editor mutation helpers (which currently
  take a `GridPageLayout`); MVP must constrain section count.

**Option C — a new lightweight `GridContainerLayout`**
```ts
type GridContainerLayout = { sections: GridSection[] }; // GridPageLayout minus `version`
```
- Essentially Option B with a named wrapper. Slightly cleaner for passing one
  object around, but adds a near-duplicate type. Only adopt if the editor
  helpers strongly prefer one object over a bare array.

**Decision:** adopt **Option B** (`sections: GridSection[]`) as the canonical
nested shape, optionally wrapped by Option C's `GridContainerLayout` purely as an
editor-side convenience type if helper ergonomics demand it. Document explicitly
that **nested sections use the same canonical schema as top-level sections**,
scoped inside the container widget's `props`.

### 4.1 Decisions on the open data-model questions

| Question | Decision (MVP) | Rationale |
|---|---|---|
| One section per panel, or multiple? | **Exactly one** section per panel in MVP, but typed as `sections: GridSection[]`. | Massively reduces editor complexity (no add/remove-section UI inside a panel) while keeping the door open to multiple sections later with no shape change. |
| `sections: GridSection[]` vs `layout: GridPageLayout`? | **`sections: GridSection[]`**. | Reuses `SectionRenderer` + validators; avoids the heavy page-root semantics. |
| Same `GridSectionSettings`? | **Yes** — identical type. | Authors get the same maxWidth/background/padding tokens; renderer is unchanged. |
| Nested sections have their own IDs? | **Yes**, stable, generated once. | Required for selection paths, React keys, and targeted mutation. |
| Nested widget IDs globally unique across the whole page layout? | **Yes — globally unique.** | Lets traversal/selection treat a widget id as unique anywhere; prevents collisions when a container is **duplicated** (deep-clone regenerates all nested ids). Avoids subtle bugs where the same id exists at top level and inside a panel. |
| Panel IDs stable & generated once? | **Yes.** | They key the active-panel selector, ARIA `aria-controls`/`id` pairing, and reorder operations. |
| Desktop/tablet/mobile placements inside panels? | **Yes — full responsive `layouts`** exactly like top-level sections. | The public renderer already emits all three breakpoints; nested content must reflow identically. |

---

## 5. Recommended MVP Data Model

Nested content lives entirely inside `widget.props`. **No schema migration**;
these are new `WidgetType`s + `WidgetPropsByType` entries added additively in
X7L-B/C (not in this phase).

```ts
// Shared building block (canonical sections, scoped inside a widget).
type ContainerPanel = {
  id: string;            // stable, unique, generated once
  title: string;         // normalized, non-empty
  sections: GridSection[]; // MVP: exactly one; canonical schema; full responsive layouts
};

// Tabs
type TabsWidgetProps = {
  activePanelId?: string;   // editor-remembered active tab; renderer defaults to first
  panels: ContainerPanel[]; // >= 1
};

// Accordion
type AccordionWidgetProps = {
  behavior?: "single" | "multiple"; // default "single"
  panels: Array<ContainerPanel & { initiallyOpen?: boolean }>;
};
```

Notes:
- `activePanelId` is an **authoring/editor** hint and a public default-open
  selection; it must be validated to reference an existing panel (else fall back
  to the first panel).
- `panels` must be non-empty; a freshly created container starts with **two**
  default panels (a real tabs/accordion needs at least two to be meaningful), each
  containing one empty default section.
- Container widgets get registry entries with sensible default placement
  (full-width, several rows) and constraints, like other widgets. Their default
  props build the starter panels via `createDefaultContainerPanel`.
- **Limits (MVP):** max **8 panels** per container; max **1 section** per panel;
  max **~30 nested widgets** per container (soft cap enforced by validator /
  editor "add" guard) to keep documents bounded.

---

## 6. Editor Architecture Options

The host editor (`GridVisualEditor` → `GridVisualSectionEditor`) renders every
top-level widget as an RGL grid item. A Container Widget is **one** such item.
The question is how to author the *inner* canvas.

**Option 1 — active nested RGL embedded inside the outer RGL item**
- The selected container renders a live, draggable RGL grid for the active panel
  *inside* its own frame.
- Risks: nested drag/resize events bubble to the outer grid (dragging an inner
  widget drags the whole container; resizing inner resizes outer); pointer/touch
  handler conflicts; focus/selection ambiguity; RGL width measurement inside a
  resizing parent is fragile. Requires aggressive `stopPropagation`, separate RGL
  instances with isolated `onLayoutChange`, and careful `draggableCancel`
  selectors. High implementation + regression risk.

**Option 2 — explicit "focus nested panel editor" mode** *(recommended)*
- The container stays one normal outer RGL item. Selecting it shows panel
  management in the inspector. Activating **"Edit panel content"** enters a
  **nested editing scope**: the central canvas temporarily edits **only the
  selected panel's** layout using the *same* `GridVisualSectionEditor`, while the
  host page grid is paused/dimmed behind a breadcrumb
  `Page → Tabs widget → Panel title`. **Exit** returns to the host canvas.
- Only **one** active RGL canvas exists at any time (host **or** one nested
  panel), so there is **no active-RGL-inside-active-RGL** and no event-nesting
  problem. Reuses the proven section editor wholesale.

**Option 3 — side-by-side nested canvas overlay**
- A split/overlay panel hosts the nested canvas next to the page. More UI work
  than Option 2 for no MVP benefit; same single-active-RGL property as Option 2
  if implemented carefully. Defer.

---

## 7. Recommended Editor Mode

**Adopt Option 2 — focused nested editing scope.** Rationale: it guarantees the
single-active-RGL invariant, reuses `GridVisualSectionEditor` unchanged for the
inner canvas, and keeps host selection/drag/resize behavior intact.

Behavior contract:
- The host page treats the container as **one** draggable/resizable outer widget;
  in host scope the container renders a **read-only preview** (CSS-grid preview of
  the active panel, like the public renderer) — **not** a live nested RGL.
- Selecting the container in host scope opens its inspector with **panel
  management**: add / rename / reorder / duplicate / delete panel, and choose the
  active panel.
- Each panel row has an **"Edit content"** action → enters nested scope for that
  panel. A breadcrumb shows `Page → <container label> → <panel title>` with an
  **Exit / Done** affordance back to host scope.
- In nested scope the central canvas is the standard section editor bound to the
  **active panel's section(s)**; the palette is the **restricted nested palette**
  (§9); the inspector edits nested widgets exactly as it edits top-level widgets.
- Switching the active panel in nested scope swaps which panel's layout the canvas
  edits. Hidden panels are **not** mounted as live RGL canvases.

This mirrors how the project already isolates editing surfaces (one editor,
different context) and how locked slots render read-only previews via shared pure
helpers.

---

## 8. Selection Path Model

The editor currently uses a **flat** selection model threaded as props:
`selectedWidgetId`, `selectedSectionId`, `activeBreakpoint`. Container editing
needs a **path**.

Introduce a discriminated `SelectionPath` (editor-only type, not persisted):

```ts
type HostSelection = {
  scope: "host";
  sectionId: string | null;
  widgetId: string | null;
};

type NestedSelection = {
  scope: "nested-container";
  containerWidgetId: string;   // the host container widget
  panelId: string;             // active panel being edited
  nestedSectionId: string | null;
  nestedWidgetId: string | null;
};

type SelectionPath = HostSelection | NestedSelection;
```

Documented behaviors:
- **Breadcrumb:** host scope shows `Page`/`Component`; nested scope shows
  `Page → <container label> → <panel title>` (panel title from `panels[].title`,
  container label from a registry/i18n label). The breadcrumb is the exit control.
- **Inspector tabs:** unchanged set (content / design / advanced), but they bind
  to the *currently selected entity*: in host scope that is the container widget
  (whose content tab = panel management); in nested scope it is the selected
  nested widget. The container's own content tab and a nested widget's content tab
  are never shown simultaneously.
- **Delete / duplicate routing:** the operation reads `scope`. In host scope it
  affects the **outer** container (delete removes the whole container; duplicate
  deep-clones it — §13). In nested scope it affects the **inner** widget within
  `panels[panelId].sections[…]` only, never the outer container.
- **Save:** there is **one** page/component dirty state. Nested edits mutate the
  container widget's `props.panels[…]` inside the same in-memory `GridPageLayout`;
  saving serializes the whole layout (§13). No separate nested save route.
- **`activeBreakpoint`** is shared across scopes: switching desktop/tablet/mobile
  in nested scope reflows the nested canvas using the same breakpoint, exactly as
  top-level.

`activePanelId` in props persists the **last-edited** panel for author
convenience; `SelectionPath` is **runtime editor state** only.

---

## 9. Allowed Nested Widgets

Nested panels expose a **restricted palette** in X7L-B/C — a profile-like
allowlist resolved by a pure helper `getAllowedNestedWidgetTypes(containerType)`.

**Allowed (MVP nested palette):**
`heading`, `text`, `richText`, `image`, `button`, `divider`, `spacer`, `icon`.

**Allowed only if proven safe/useful (evaluate during X7L-B):** `cards`, `nav`.
Lean to **excluding** both for the first MVP — `cards` is itself a mini-grid and
`nav` is chrome-oriented; add them in X7L-D polish if there is demand.

**Explicitly disallowed inside nested panels (MVP):**
- `componentInstance` — would need the recursion/containment guard (§14).
- `tabs`, `accordion`, and any future container widget — **no container inside a
  container** in MVP (prevents nested-container recursion).
- legacy `hero`, legacy `cta` — monolithic compound widgets; keep them top-level.
- `dynamicField` — binding traversal into nested layouts is unproven (§12);
  disallow until a binding phase explicitly enables it.
- any future form-field widgets — Forms are a separate track.

Rationale: prevent recursion, unbounded depth, and unresolved source/linkage
before the X7N guard exists.

---

## 10. Public Renderer Model

**Hard rule:** nested panel content is rendered by the **existing public
`SectionRenderer` / CSS-Grid** path — never RGL. The container widgets get new
public renderer components that lay out their chrome (tab strip / accordion
headers) and then render each panel's `sections[]` through `SectionRenderer`.

**Tabs**
- Accessible **ARIA Tabs** pattern: a `role="tablist"` of `role="tab"` buttons
  (`aria-selected`, `aria-controls`, roving `tabindex`) and `role="tabpanel"`
  regions (`aria-labelledby`).
- **SSR strategy:** server-render **all** panels' nested sections; the
  non-active panels are hidden (`hidden` attribute / `display:none`) so content is
  in the DOM for SEO and no-JS fallback. A **small client island** toggles
  visibility and handles keyboard nav (Arrow keys, Home/End, Enter/Space per the
  ARIA tabs pattern). This is **progressive enhancement**: with JS off, all panels
  are reachable (the tablist degrades to in-page anchors / visible content).
- The client island is a leaf interactive component; it does **not** import RGL
  and does **not** re-introduce editor logic. It receives already-rendered panel
  markup as children.

**Accordion**
- MVP: native `<details>`/`<summary>` per panel — **zero JS**, built-in
  keyboard/AT support, `initiallyOpen` → `open` attribute. `behavior: "multiple"`
  maps directly to independent `<details>`.
- `behavior: "single"` (only one open at a time) needs light client logic
  (shared `name` attribute on `<details>` where supported, or a tiny client
  island). Define both; implement `multiple` first if `single` adds risk.
- Each panel's content renders its nested `sections[]` via `SectionRenderer`.

**Accessibility / safety for both**
- Hidden panels must remain accessible (DOM-present, toggled by `hidden`/`open`),
  not removed, so AT and no-JS users reach them.
- Malformed/empty panels render nothing (skip safely) rather than throwing (§11).
- No `dangerouslySetInnerHTML`, no raw user markup — nested widgets render through
  the same safe `WidgetRenderer`.

---

## 11. Validation / Normalization

Add pure validators/normalizers (in X7L-B, reused by X7L-C). They run in the
editor (repairable) and in `normalizeGridPageLayout` / a nested normalizer before
public render (skip-safe).

Rules:
- Panel IDs present, **stable, unique** within the container (regenerate on
  collision in the editor; drop duplicate-id panels safely in the renderer).
- Titles normalized (trimmed; fallback to a localized `"Panel N"` if empty).
- Every panel has **complete nested `layouts`** for `desktop` / `tablet` /
  `mobile`; every nested section has complete layouts; missing breakpoints are
  back-filled by clamping desktop (reusing `clampPlacementToColumnCount` /
  `copyBreakpointLayout`).
- Every nested widget type is in the **allowed nested palette** (§9); disallowed
  types are dropped (renderer) or blocked at insert (editor).
- Nested widgets have **globally unique IDs**; collisions regenerated on
  duplicate/clone.
- **No raw RGL keys** (`x/y/w/h`) anywhere in nested placements.
- **No `componentInstance`**, **no nested container widgets** in MVP.
- **Caps:** panels ≤ 8, sections/panel = 1 (MVP), nested widgets/container ≤ ~30.
- **Fallback behavior:** editor shows a repairable placeholder for a malformed
  panel ("panel content could not be loaded — reset"); the public renderer skips
  invalid panel content and renders the rest.

Recommended **pure helpers** (framework-free, testable; mirror `editor-utils`):
- `isContainerWidgetType(type)`
- `getAllowedNestedWidgetTypes(containerType)`
- `createDefaultContainerPanel(opts)`
- `normalizeContainerPanels(props, containerType)`
- `validateNestedGridSections(sections, allowed)`
- `collectNestedWidgetIds(panels)`
- `updateNestedWidgetProps(panels, panelId, widgetId, nextProps)`
- `duplicateNestedWidget(panels, panelId, widgetId)`
- `addNestedWidget(panels, panelId, sectionId, type)` /
  `removeNestedWidget(panels, panelId, widgetId)`
- `addPanel` / `removePanel` / `renamePanel` / `reorderPanels` / `duplicatePanel`
- `flattenLayoutForMediaAssetIds(layout)` — extends the existing media-id
  collector to also descend into container `props.panels[].sections[]` (§12).

These operate on the container's `panels` (or a `GridSection`), returning new
copies — never mutating — exactly like the existing `editor-utils`.

---

## 12. Media / Bindings Traversal

- **Media assets:** the server media-id collector currently walks
  `layout.sections[].widgets[]`. It must be extended to **descend into container
  widgets**: for `tabs`/`accordion` props, walk `panels[].sections[].widgets[]`
  and collect `image.mediaAssetId` (and any future asset refs). The public
  preview media map and the editor thumbnail proxy must therefore include nested
  image assets. Implement via the new `flattenLayoutForMediaAssetIds` helper so
  both top-level and nested assets are gathered in one pass.
- **Bindings:** the content-binding resolver currently targets top-level widgets.
  Because **`dynamicField` is disallowed in nested panels for MVP** (§9), the
  resolver does **not** need to traverse nested layouts yet. When a later phase
  allows dynamic widgets inside panels, the resolver must be extended to traverse
  `panels[].sections[].widgets[]` with the same propPath model; until then, no
  binding traversal change is required.

---

## 13. Save / Duplicate / Pattern Insertion

- **Save/load:** nested panels live in `widget.props`, which is part of
  `pages.layout` / component `layout_json`. The **existing single save
  operation** persists them with the rest of the layout. **No new route, no new
  table, no autosave** for nested content. One page/component dirty state.
- **Duplicate a container widget:** must **deep-clone** every panel, nested
  section, and nested widget with **fresh unique IDs** (panels, sections,
  widgets, and all placement `widgetId`s regenerated). The existing
  `duplicateWidgetInLayout` shallow-copies `props`; container types need a
  type-aware deep clone (`duplicateContainerWidget`) so the copy does not share
  ids with the original.
- **Copy/paste (if/when added):** same rule — regenerate all nested IDs on paste.
- **Section pattern insertion:** in MVP, pattern insert should **either reject
  sections containing container widgets** *or* deep-clone them with regenerated
  nested IDs. Recommend **reject-with-message** for the first MVP (simplest,
  safe), then enable safe deep-clone in X7L-D. Patterns must never produce
  duplicate nested IDs.

---

## 14. Recursion Boundary

Explicit MVP rules (consistent with expansion-map §10):
- **No `componentInstance` inside tabs/accordion panels** in X7L-B/C.
- **No tabs/accordion (or any container) inside tabs/accordion** in X7L-B/C.
- These two rules mean nested content is **always depth-1 leaf widgets**, so
  X7L-B/C need **no** recursion/containment guard.
- Card and nested linked components continue to wait for the **X7N** containment
  guard (cycle + depth cap + container-repeat semantics).

**Future path (post-X7N guard):**
- Once `validateContainment(graph, maxDepth)` and the editor "insertable sources"
  filter exist, nested panels may allow `componentInstance` (with depth/cycle
  checks) and, eventually, **container-in-container** up to the agreed depth cap.
- The **Cards/Grid** container can then reuse this exact nested-panel model
  (a Cards/Grid is a container whose "panels" are card slots), and Slider / Modal
  / Mega Menu reuse it as additional container widget types.

---

## 15. Implementation Roadmap

| Phase | Title | Scope |
|---|---|---|
| **X7L-A** | **Nested container architecture (this doc)** | Docs/planning only. No code. |
| **X7L-B** | **Tabs container widget MVP** | Add `tabs` to `WidgetType`/`WidgetPropsByType`/registry (default 2 panels × 1 section); nested-panel pure helpers + validators (§11); **public accessible Tabs renderer** (ARIA tabs, SSR all panels, small client island, nested sections via `SectionRenderer`); **editor focused nested-panel mode** (§7) + inspector panel management (§ add/rename/reorder/duplicate/delete/active); restricted nested palette (§9); media traversal (§12); deep-clone duplicate (§13); **assertions** (RGL-free public, canonical placements, allowed nested types, no `componentInstance`/nested containers, panel id uniqueness, malformed-repair). No nested `componentInstance`. |
| **X7L-C** | **Accordion container widget MVP** | Add `accordion` reusing the **same** nested-panel helpers/validators/editor mode; **public accessible Accordion renderer** (native `<details>` for `multiple`; light client for `single`); inspector panel management reuse; assertions. |
| **X7L-D** | **QA & polish** | Browser QA (auth editor), keyboard a11y audit (tabs roving tabindex, Home/End; accordion details), malformed-data repair, copy/duplicate/deep-clone, optional `cards`/`nav` in nested palette, optional safe pattern-insert deep-clone. |
| **(X7N)** | Recursion/containment guard | Prereq before allowing `componentInstance` or container-in-container inside panels, and before a Card design unit / Cards-Grid container. |

---

## 16. Open Questions (for owner)

1. **Panel section count:** confirm **one section per panel** for MVP (recommended)
   vs allowing multiple sections per panel from the start.
2. **Nested palette breadth:** include `cards` / `nav` in the nested palette now,
   or keep the strict 8-type leaf set for MVP (recommended: strict set first)?
3. **Editor mode:** confirm **focused nested-panel mode** (recommended) vs trying
   active nested RGL inside the container frame.
4. **Accordion single-open:** is `behavior: "single"` required in the MVP, or is
   `multiple` (native `<details>`, zero JS) enough for X7L-C with `single` added
   in X7L-D?
5. **Tabs no-JS fallback:** acceptable that, with JS disabled, all tab panels are
   shown stacked (progressive enhancement) rather than tabbed?
6. **Pattern insertion:** reject container widgets in patterns for MVP
   (recommended) vs deep-clone immediately?
7. **Default panel count:** start new containers with **two** panels (recommended)
   vs one?

---

## 17. Recommendation

1. **Model Tabs/Accordion as Container Widgets** — one host `WidgetInstance` whose
   `props.panels[]` each carry `sections: GridSection[]` (the canonical schema),
   MVP-constrained to **one section per panel** but typed to grow.
2. **Reuse the canonical section model** end-to-end: the public `SectionRenderer`
   renders nested sections **unchanged** (CSS Grid, RGL-free), and pure helpers
   mirror `editor-utils` for nested mutation.
3. **Use a focused nested-panel editor mode** (Option 2) so only **one** active
   RGL canvas ever exists — no active-RGL-inside-active-RGL, no event nesting.
4. **Adopt the `SelectionPath` discriminated model** (host vs nested-container) so
   breadcrumb, inspector, delete/duplicate, and save all route correctly within
   **one** page/component dirty state.
5. **Keep the recursion boundary hard:** no `componentInstance`, no
   container-in-container, no `dynamicField` inside panels in MVP — so X7L-B/C
   need **no** containment guard. Defer those (and Card/Cards-Grid) to **X7N**.
6. **Public renderers:** ARIA Tabs with SSR-all-panels + a small client island;
   Accordion via native `<details>` (`multiple`) with optional light client for
   `single`. Both render nested content through the existing public path.
7. **No schema migration / package / runtime change in X7L-A.** Implementation
   begins at **X7L-B (Tabs MVP)**.

> **Net:** Container Widgets give Tabs/Accordion *real internal layouts* by
> reusing the canonical section model inside `widget.props`, edited through a
> focused single-RGL nested mode and rendered publicly via the existing RGL-free
> CSS-Grid path — with recursion deliberately bounded until the X7N guard. Next:
> **X7L-B — Tabs container widget MVP.**

---

## 18. X7L-B — Tabs implemented (first Container Widget)

**Date:** 2026-06-03 · **Status:** Shipped. Tabs is the first real Container
Widget, implementing the model above. Accordion (X7L-C) will reuse the same
helpers; Card/Forms remain deferred.

- **Data model used (as recommended):** `tabs` is a canonical `WidgetType`;
  `TabsWidgetProps = { activePanelId?, panels: ContainerPanel[] }` and
  `ContainerPanel = { id, title, sections: GridSection[] }` live in
  `src/lib/grid-cms/schema.ts`. MVP = **one section per panel** (typed as an
  array to grow); panels default to **two**; nested sections carry full
  desktop/tablet/mobile placements; all ids are stable and globally unique. No
  table, route, or migration — nested layouts live entirely in `widget.props`.
- **Pure helpers:** `src/lib/grid-cms/container-widgets.ts` — `isContainerWidgetType`,
  `getAllowedNestedWidgetTypes`, `createDefaultContainerPanel`,
  `createDefaultTabsProps`, `normalizeContainerPanels` / `normalizeTabsProps`
  (repair empty/malformed panels, strip raw RGL keys, drop disallowed nested
  types, backfill breakpoints, fall back `activePanelId`), `validateNestedGridSections`,
  `collectNestedWidgetIds`, panel ops (`add/rename/duplicate/remove/reorder`),
  nested-widget ops (`add/remove/duplicate/updateProps`, `setPanelSection`),
  `deepCloneContainerWidgetProps`, and `collectContainerMediaAssetIds`. The
  module imports neither RGL nor `editor-utils` (cycle-free); `defaults.ts`
  special-cases `createDefaultWidget("tabs")` to build fresh-id panels.
- **Public renderer (RGL-free):** `renderer/widgets/TabsWidget.tsx` (server)
  normalizes props, renders each panel's `sections` through the existing
  `SectionRenderer` (CSS Grid), and delegates the tab strip + selection/keyboard
  to a small `renderer/widgets/TabsClient.tsx` island ("use client", no RGL, no
  editor imports). ARIA Tabs pattern (`role=tablist/tab/tabpanel`, `aria-selected`,
  `aria-controls`, `aria-labelledby`, roving `tabIndex`, Arrow/Home/End,
  RTL-aware). Progressive enhancement: all panels are SSR'd; only after mount are
  inactive panels `hidden`, so content is never unreachable without JS.
- **Focused nested editor mode:** the host page treats Tabs as one outer RGL
  widget showing a read-only CSS-grid preview (`EditorTabsPreview`,
  `pointer-events-none`). The Tabs inspector (`TabsContentEditor`) manages panels
  (active select, rename, add, duplicate, delete with last-panel guard, reorder)
  and **"Edit content"** enters nested scope. In nested scope
  (`TabsNestedEditing.tsx` → palette / canvas / inspector swapped into the shell
  slots), the **same** `GridVisualSectionEditor` edits the active panel's single
  section, with a `Page → Tabs → panel` breadcrumb and a "back to page" exit.
  Only **one** active RGL canvas is mounted at a time (host canvas is unmounted
  while nested) — no active-RGL-inside-active-RGL. Nested edits write back via
  `updateWidgetProps(layout, containerId, { panels })`, so the single page/
  component dirty state and save flow persist them.
- **Nested palette (restricted):** heading, text, richText, image, button,
  divider, spacer, icon. Disallowed and dropped/blocked: `componentInstance`,
  `tabs`, `accordion`, `dynamicField`, legacy `hero`/`cta`, `cards`, `nav`.
- **Media traversal:** `media-asset-ids.ts` descends into
  `tabs.props.panels[].sections[].widgets[]`, so nested image assets resolve in
  both the public preview and the editor proxy. `dynamicField` stays disallowed
  in panels, so no binding traversal is needed yet.
- **Duplication:** `duplicateWidgetInLayout` deep-clones a Tabs widget via
  `deepCloneContainerWidgetProps` (fresh panel/section/widget/placement ids) so
  the copy shares no ids with the original.
- **Recursion boundary maintained:** normalization + a depth guard in
  `WidgetRenderer` ensure a `tabs` can never render inside a `tabs`; no
  `componentInstance` or container-in-container inside panels. X7L-B needs no
  containment guard. Card/Cards-Grid and nested linked components still wait for
  **X7N**.
- **Known limitations (MVP):** one section per panel; reorder via up/down
  buttons (no drag); accordion not yet implemented; section-pattern insertion of
  a section containing a Tabs widget is not yet specially handled (deep-clone on
  pattern insert is deferred to X7L-D); nested widgets edit content only (design/
  advanced tabs are host-level). No packages, migrations, or assignment changes.

**Next:** **X7L-C — Accordion** reusing the same nested-panel helpers + a native
`<details>` public renderer.

---

## 19. X7L-C — Accordion implemented (second Container Widget)

**Date:** 2026-06-04 · **Status:** Shipped. Accordion reuses the X7L-B container
infrastructure; Card/Forms remain deferred.

- **Data model reused:** `accordion` is a canonical `WidgetType`;
  `AccordionWidgetProps = { behavior?: "single" | "multiple"; panels: AccordionPanel[] }`
  where `AccordionPanel = ContainerPanel & { initiallyOpen?: boolean }`. Same
  one-section-per-panel MVP, canonical placements, fresh-id panels via
  `createDefaultWidget("accordion")` (two panels, behavior `multiple`, first panel
  `initiallyOpen`). Nested content lives in `widget.props`; no table/route/migration.
- **Generalized helpers:** `container-widgets.ts` now lists `accordion` in
  `CONTAINER_WIDGET_TYPES`; `getAllowedNestedWidgetTypes` returns the shared
  restricted palette for both container types. The nested-widget ops
  (`addNestedWidget`/`removeNestedWidget`/`duplicateNestedWidget`/
  `updateNestedWidgetProps`/`setPanelSection`) were made generic over
  `{ panels: ContainerPanel[] }`, so Tabs and Accordion share them. Added
  `createDefaultAccordionProps`, `normalizeAccordionProps`, accordion panel ops
  (add/rename/duplicate/remove/reorder + `setAccordionBehavior` +
  `setAccordionPanelInitiallyOpen`); `clonePanelWithNewIds` and
  `normalizeContainerPanels` now preserve `initiallyOpen`; `deepCloneContainerWidgetProps`
  has an accordion branch. Tabs helpers/behavior unchanged.
- **Public renderer (RGL-free, JS-free):** `renderer/widgets/AccordionWidget.tsx`
  renders one native `<details>`/`<summary>` per panel, with nested `sections`
  via the existing `SectionRenderer`. `initiallyOpen` → `open` (first panel opens
  by default when none is marked). `behavior: "single"` uses the native
  `details name` grouping (one-open), degrading to independent panels where
  unsupported — **no client island, no packages**. All panels SSR'd and reachable
  without JS; native keyboard/AT support.
- **Editor reuse:** host read-only preview (`EditorAccordionPreview`,
  `pointer-events-none`); the focused nested-panel mode was generalized — the same
  `TabsNestedEditing` palette/canvas/inspector now serves any container type
  (container-generic strings + a `breadcrumbLabel` prop), and
  `DesignUnitVisualEditor` resolves the selected container (tabs **or** accordion)
  via `normalizeTabsProps`/`normalizeAccordionProps` and writes back through
  `updateWidgetProps(layout, containerId, { … })`. Only one active RGL canvas at a
  time. Inspector: `AccordionContentEditor` (behavior select + per-panel
  `initiallyOpen` toggle + add/rename/duplicate/delete-with-last-guard/reorder +
  "Edit content").
- **Nested palette (restricted):** identical to Tabs (heading/text/richText/image/
  button/divider/spacer/icon). `componentInstance`, `tabs`, `accordion`,
  `dynamicField`, legacy `hero`/`cta`, `cards`, `nav` are dropped/blocked.
- **Media traversal:** `media-asset-ids.ts` descends into both `tabs` and
  `accordion` panels.
- **Duplication:** `duplicateWidgetInLayout` deep-clones an Accordion (fresh
  panel/section/widget/placement ids, preserving behavior + initiallyOpen).
- **Recursion boundary maintained:** depth guard in `WidgetRenderer` + normalization
  ensure no accordion-in-accordion, tabs-in-accordion, or container-in-container;
  no `componentInstance` inside panels. No containment guard needed; Card/Cards-Grid
  + nested linked components still wait for **X7N**.
- **Known limitations (MVP):** one section per panel; reorder via up/down buttons;
  `behavior: "single"` relies on native `details name` support (graceful
  degradation otherwise); section-pattern insertion of a section containing a
  container widget is still not specially handled (deferred to X7L-D); nested
  widgets edit content only. No packages, migrations, or assignment changes.

**Next:** **X7L-D** (QA & polish: drag-reorder, single-open hardening, pattern
deep-clone) or the next widget wave — Card/Cards-Grid still gated on the **X7N**
recursion/containment guard.

---

## §20 — X7L-D: Container Widgets QA & Polish

**Date:** 2026-06-04. **Status:** Shipped.

A focused QA/polish pass over Tabs + Accordion before the next widget wave. No new
widgets, packages, migrations, design-unit kinds, schema changes, or
public-renderer-architecture changes.

### Audit findings
- **Shared helpers are correct.** Nested-widget ops are generic over
  `{ panels: ContainerPanel[] }`; the restricted palette, normalization, and
  `deepCloneContainerWidgetProps` serve both container types. Nested editor labels
  are container-generic (`containerNested` strings + `breadcrumbLabel`) — no "Tabs"
  text leaks when editing an Accordion.
- **One Tabs-specific leftover fixed:** `WidgetPartialProps` (in `editor-utils.ts`)
  listed `Partial<TabsWidgetProps>` but not `Partial<AccordionWidgetProps>`, so the
  Accordion inspector's `onChange` was structurally widened to the Tabs shape
  (the `behavior` field fell through untyped). Added `Partial<AccordionWidgetProps>`
  to the union.
- **Main safety gap (fixed):** `cloneSectionsForPatternInsert` deep-cloned widget
  props with a plain JSON round-trip, which preserved the **same** nested panel /
  section / widget ids for a container widget. Inserting a pattern containing a
  Tabs/Accordion twice would have produced duplicate nested ids.
- **No public renderer imports editor code; no editor chrome leaks; RGL stays only
  in `GridVisualSectionEditor.tsx`.** Confirmed by scans + assertions.

### Section-pattern container safety (Option 2 — deep-clone)
`cloneSectionsForPatternInsert` now routes Container Widgets through
`deepCloneContainerWidgetProps(widget.type, widget.props)` instead of a JSON clone.
This regenerates **every** nested id (panel ids, nested section ids, nested widget
ids, nested placement `widgetId`s) so inserting the same pattern any number of
times can never collide. The same call normalizes the nested model — dropping any
disallowed nested widget types (`componentInstance`, nested containers,
`dynamicField`, legacy `hero`/`cta`, …) and stripping raw RGL `x/y/w/h` — so an
old or hand-crafted pattern cannot smuggle a forbidden nested widget or raw RGL key
into a page. Leaf widgets keep their existing JSON deep-clone. (Pattern *save*
stores a snapshot as-is; regeneration happens at *insert*, the only point where
duplication is possible.)

### Accordion `single`-open: hardened/verified
`behavior: "single"` uses a native `<details name="…">` group whose name derives
from the accordion's first panel id (`accordion-<panelId>`). Panel ids are globally
unique and are regenerated on duplicate / deep-clone / pattern-insert, so **two
separate Accordion widgets on one page always use distinct group names and never
cross-control each other**. `multiple` emits no `name` (fully independent panels).
This stays zero-JS; on the rare engine without `details name` support it degrades
to independent panels (acceptable). No client island was added.

### Editor UX review (Parts B/C)
The focused nested-panel UX already satisfies the target: breadcrumb
`Unit › Tabs/Accordion › panel`, a scoped nested palette (title + scope helper),
a "back to page" exit, a panel switcher, and an inspector empty state. Found
adequate — no redesign. **Drag-reorder is intentionally deferred**; panel reorder
stays on the keyboard-accessible up/down buttons (lower risk in a QA phase).

### Deep-clone regression (Part F)
Verified (assertions): duplicating a Tabs/Accordion regenerates outer id + all
nested ids; duplicating a layout/section containing a container does not share
nested ids; pattern insert twice yields disjoint nested ids; reorder / rename /
`initiallyOpen` / behavior changes do **not** regenerate ids.

### Validation
`next typegen` ✓, `tsc --noEmit` ✓ (0), `npm run build` ✓, all **42** assertion
suites ✓ (extended `section-pattern-helpers.assertions.ts` with container-insert
dedup/sanitize; extended `accordion-widgets.assertions.ts` with single-group-name
non-interference). Hebrew / RGL-boundary / RGL-full scans clean (RGL only in
`GridVisualSectionEditor.tsx`); no new packages; migration diff empty.
Programmatic QA (`tmp/x7ld-qa.ts`): a page with Tabs + two single-behavior
Accordions renders publicly (HTTP 200) with `role=tablist`, ≥4 `<details>`,
distinct accordion group names, clickable nested anchors, no RGL/editor-chrome/
pointer-events/runtime markers; real page counts (5/6/5/4) + previews + assignment
count unchanged. Authenticated browser QA unavailable (admin 307 → `/admin/login`).

### Remaining limitations (unchanged)
One section per panel; up/down reorder (no drag); `single` relies on native
`details name`; nested widgets are leaf-only. Card/Cards-Grid + nested linked
components still gated on **X7N**.

---

## §21 — X7L-E: Nested editing unified with the single editor shell

**Date:** 2026-06-04. **Status:** Shipped. Editor-only (no public renderer,
schema, package, migration, or assignment change).

**Owner-reported issue.** When editing a Tabs/Accordion panel, the nested editor
rendered a **separate** widget palette and a **separate** properties inspector
(`TabsNestedPalette` + `TabsNestedInspector`, bespoke `<aside>` panels with their
own widget tiles and their own duplicate/delete buttons), instead of reusing the
single shell panels.

**What was unified.**
- The nested **widget palette** is now the SAME `EditorLeftSidebar`, rendered in a
  context-aware mode: `showHostTools={false}` (hides the host navigator /
  responsive tools / section patterns), `showLinkedComponents={false}`,
  `allowComponentInstances={false}`, `allowedWidgetTypes` = the restricted nested
  set (heading/text/richText/image/button/divider/spacer/icon), plus a
  `paletteContextLabel` / `paletteContextHelper` ("editing panel content").
  Widgets are drag-added onto the nested canvas through the same tiles and the
  same `application/x-widget-type` drop handled by `GridVisualSectionEditor`.
- The nested **inspector** is now the SAME `EditorRightInspector`. The selected
  nested widget flows through the normal selected-element chip + Content / Design
  / Advanced tabs (`WidgetPropsEditor` + `WidgetDesignControls` +
  `WidgetAdvancedControls`); only the change / duplicate / delete callbacks are
  rewired to operate on the nested panel section. Empty state is the normal
  "click a widget to edit" prompt.
- Nested **style + advanced** editing is now wired: new pure
  `updateNestedWidgetStyle` / `updateNestedWidgetAdvanced` helpers in
  `container-widgets.ts` (same merge semantics as `editor-utils`), so the Design
  and Advanced tabs work on nested widgets instead of being absent.
- `TabsNestedEditing.tsx` was trimmed to export **only** `TabsNestedCanvas` (the
  focused canvas: breadcrumb `Unit › Tabs/Accordion › Panel` + panel switcher +
  the single `GridVisualSectionEditor` + a back-to-page exit). `TabsNestedPalette`
  and `TabsNestedInspector` were deleted.

**Panel-management controls** (add / rename / duplicate / delete-with-last-guard /
reorder / behavior / initially-open) remain solely in `TabsContentEditor` /
`AccordionContentEditor`, reached through the normal inspector content path — no
duplicate controls. **Canvas behavior** is unchanged (one active RGL canvas; host
preview read-only; RGL only in `GridVisualSectionEditor.tsx`).

**Regression guard.** `nested-editing-unification.assertions.ts` asserts the single
editor uses `EditorLeftSidebar` + `EditorRightInspector` in both modes, that no
`TabsNestedPalette`/`TabsNestedInspector` exist or are referenced, that the nested
canvas renders no `<aside>` / `WidgetPropsEditor` of its own, that nested mode
passes restricted capabilities + `selectedWidgetMatch` + style/advanced callbacks,
and that panel controls live only in the content editors.

**Remaining limitations.** Nested section settings are intentionally not exposed
in nested mode (the inspector shows the normal empty/selected-widget state); the
focused canvas still owns the breadcrumb + panel switcher (framed as context, not
a second editor). Public Tabs/Accordion/Gallery/Video/Embed behavior unchanged.

---

## §22 — X7N-A: Recursion / Containment Guard Foundation

**Date:** 2026-06-04. **Status:** Shipped (pure policy foundation; conservative —
no behavior change).

Added `src/lib/grid-cms/containment-policy.ts`, a framework-free module (imports
only `schema` types — no React/DB/RGL/browser) that is now the SINGLE source of
truth for recursion/containment decisions. It prepares — but does NOT yet enable —
Card/Cards-Grid, nested `componentInstance`, and future container widgets.

**Classification + policy.** `isContainerWidgetType` / `isLinkedWidgetType` /
`isPotentiallyRecursiveWidgetType`; `getDefaultContainmentPolicy()` encodes the
conservative defaults — componentInstance allowed only at **page** top-level;
nested container panels accept the leaf allowlist only (no componentInstance, no
nested container, no dynamicField/cards/nav/gallery/video/embed/legacy-hero/cta);
linked-component chains capped at **depth 3**; cycles denied; malformed input
fails **closed**.

**Decisions.** `canInsertWidgetInContext(type, ctx)` is the recursion gate
(per-kind palette allow-lists stay in the design-unit profiles);
`canInsertComponentInstance(sourceId, ctx, graph)` adds self-reference, cycle, and
depth checks over a `ComponentReferenceGraph` (`Record<string,string[]>`).

**Graph model + extraction.** `detectSelfReference`, `detectCycle`/`detectCycleFrom`,
`computeContainmentDepth` (longest simple chain; `Infinity` on cycle),
`validateContainmentGraph`, `isValidComponentReferenceGraph`.
`collectContainmentEdgesFromLayout` / `…FromSections` walk top-level sections AND
container panels, returning deterministic, stable, debuggable paths
(`section:<id>/widget:<id>` and
`section:<id>/widget:<tabs>/panel:<pid>/section:<sid>/widget:<nwid>`); never throw,
never mutate. `findDisallowedContainmentEdges` flags any edge the policy disallows
in its current position (e.g. a smuggled nested componentInstance).

**Centralization (Part H).** `container-widgets.ts` now derives its nested
allowlist from `NESTED_PANEL_ALLOWED_WIDGET_TYPES` in the policy (one-directional
import; identical 8 leaf types), so the nested palette and the guard can never
drift. An assertion enforces equality with `getAllowedNestedWidgetTypes`.

**Editor + renderer (conservative).** No visible behavior change. The nested
palette stays restricted via the policy-sourced allowlist; the editor's per-kind
componentInstance gating remains via capabilities/profiles (consistent with the
policy, asserted). The public renderer is unchanged — its existing structural
`depth >= 1` guards (in `WidgetRenderer` for tabs/accordion and in
`ComponentInstanceWidget` for nested links) remain the fail-safe; the policy
helpers are available for editor/route use but are not wired into the render path.

**Still disabled.** No Card/Cards-Grid UI; no nested componentInstance in any
production palette; no container-in-container; no relaxed nested palette. The
policy merely makes future relaxation expressible + testable.

**Limitation.** Full multi-component cycle detection at render time needs the
component reference graph (built from `reusable_components`), which the renderer
does not assemble today; a route/editor caller can build it via
`collectComponentInstanceIdsFromSections` and feed `validateContainmentGraph` /
`canInsertComponentInstance`. The renderer's depth cap remains the runtime safety
net in the meantime.

---

## Section 23 - X7N-C: CardsGrid local Container Widget MVP

CardsGrid now reuses the Container Widget model after Tabs and Accordion. It is a
new local widget type (`cardsGrid`) whose `props.cards[]` each hold one nested
`GridSection[]` layout in the MVP. It uses the same focused nested editing
pattern: one editor shell, one shared sidebar, one shared inspector, and one
active RGL canvas at a time.

Differences from Tabs/Accordion are visual and data-model only: cards render as
a public CSS grid of local card slots rather than tabs or native details panels.
The nested palette stays conservative and policy-derived
(heading/text/richText/image/button/divider/spacer/icon). `componentInstance`,
nested containers, legacy `cards`, dynamicField, media widgets beyond image,
Forms, and linked Card Design Units remain disabled inside CardsGrid cards.

The public renderer is RGL-free and zero-JS, renders `data-widget="cardsGrid"`,
and delegates each card's nested sections to `SectionRenderer`. The containment
policy now classifies `cardsGrid` as a container and traverses
`cardsGrid.cards[].sections[]` for edge extraction and disallowed-edge detection.

---

## Section 24 - X7N-D: Card source unit, no nested linked insertion

Card is now active as a reusable Design Unit source (`category = "card"`), but
it is not a Container Widget and is not insertable into CardsGrid in this phase.
CardsGrid remains local-only: `props.cards[].sections[]` is unchanged, and the
nested card palette still uses the conservative leaf allowlist from the
containment policy.

The Card source profile uses a narrow `card-tile` canvas and primitive widgets
only. It blocks linked insertion inside Card, has no assignment behavior, and is
hidden from the page linked-components panel by an explicit category allowlist.
This keeps the product model clear: Card can be authored and published as a
future source, but CardsGrid linked Card placement still waits for the later
graph-validation phase.

## X7N-E note — CardsGrid gains a controlled linked-card exception

CardsGrid now has **one** controlled nested linked-component exception: a card
slot may reference a published `category: "card"` source (`mode: "linkedCard"`,
`componentId`), validated by the reusable-component reference graph (cycle +
depth) and the server save/publish boundary. **Tabs and Accordion remain
leaf-only** — their nested palettes still exclude `componentInstance`, containers,
and linked Cards, and nothing about their behavior changed. The linked Card is
represented as a CardsGrid card reference, not a generic free `componentInstance`
widget, so the global "no componentInstance in nested panels" rule still holds
everywhere else.

## X7N-F note — polish only, exception scope unchanged

X7N-F polished the CardsGrid linked-card authoring experience (live editor
resolution of a picked source, inspector badge/status/sealed hints, equal-height /
empty-slot rendering) without changing the containment surface. CardsGrid remains
the **only** controlled linked-card exception; **Tabs and Accordion remain
leaf-only** (nested palettes still exclude `componentInstance`, containers, and
linked Cards) and their behavior is unchanged.
