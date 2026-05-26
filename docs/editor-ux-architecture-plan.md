# Editor UX Architecture Plan

> **Status**: Planning only — no implementation in this document.
> **Created**: Session 98 / 2026-05-26
> **Based on**: Claude Design handoff archives + current codebase audit

---

## 1. Purpose

This document defines the future editor UX direction for the Grid CMS Platform. It
translates the Claude Design mockup archives into an implementation-agnostic
architecture plan that can guide future development batches without requiring an
immediate visual redesign.

**Clarifications:**

- The current admin/editor UI is **temporary functional scaffolding**. It proves
  the data model, save/load paths, and rendering architecture. It is not a final
  product design.
- The Claude Design archives are **reference material only** — UX inspiration,
  visual hierarchy reference, interaction model reference, and naming conventions.
  They are not implementation-ready React components and should not be copied into
  the codebase.
- This plan should **guide future implementation batches** without blocking the
  current engine-stability work (Content Engine bindings, theme system, branding).
- **Data model and engine stability remain the priority.** The visual redesign
  should follow a stable schema, not lead it.

---

## 2. Source Material Reviewed

### Project documentation

- `docs/state/PROJECT_STATE.md` — current phase, route inventory, schema status
- `docs/state/AGENT_RULES.md` — mandatory agent constraints
- `docs/state/COLLABORATION_MODEL.md` — model division of responsibility
- `docs/state/VALIDATION_COMMANDS.md` — build and scan commands
- `docs/content-engine-plan.md` — editor-first content engine architecture
- `docs/design-system-audit.md` — Phase 7A token audit and roadmap
- `docs/design-radius-shadow-decision.md` — Phase 7D token strategy
- `docs/media-drive-plan.md` — media/Drive architecture
- `docs/drive-auth-model.md` — OAuth model decision

### Source code files

- `src/lib/grid-cms/schema.ts` — canonical layout schema
- `src/lib/grid-cms/defaults.ts` — default widget props
- `src/lib/grid-cms/renderer/GridPageRenderer.tsx` — public renderer root
- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — per-section renderer
- `src/lib/grid-cms/renderer/WidgetRenderer.tsx` — per-widget renderer
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — current editor shell
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — RGL canvas
- `src/components/admin/pages/WidgetPropsEditor.tsx` — current inspector
- `src/app/admin/design/page.tsx` — current design/branding admin

### Claude Design archives inspected

**Archive 1 — `Visual CMS-handoff.zip`**

Files: `editor.jsx`, `editor-chrome.jsx`, `editor-panels.jsx`, `editor-data.jsx`,
`school-canvas.jsx`, `design-canvas.jsx`, `icons.jsx`, `app.jsx`.

**Archive 2 — `Visual CMS-handoff (1).zip`**

Files: `home.jsx`, `home-data.jsx`, `home-previews.jsx`, `icons.jsx`,
`editor-data.jsx`.

### Key UX patterns observed in the Claude archives

**Editor shell** (`editor.jsx` / `editor-chrome.jsx`):
- Five distinct regions: top toolbar, right widget panel, center canvas, left
  inspector, bottom sections dock.
- In RTL layout: widgets panel on the right (logical start), inspector on the
  left (logical end), canvas in the middle.
- Three visual variants: "light" (default), "pro" (dark/Figma-like), "soft"
  (warm/rounded corners).

**Top toolbar** (`editor-chrome.jsx` — `TopToolbar`):
- App logo + site identity (school name).
- Page breadcrumb: `[folder] / [page name]` with a dropdown.
- Undo/redo buttons with disabled states.
- Device toggle (desktop / tablet / mobile) as a segmented control.
- Zoom +/- with numeric display.
- Collaborator avatar strip (multi-user intent).
- Preview button (eye icon).
- Publish button (rocket icon, accent color).
- Auto-save indicator ("נשמר אוטומטית · לפני 2 דק׳").

**Widget library panel** (`editor-chrome.jsx` — `WidgetsPanel`):
- Collapsible accordion with 6 categories:
  - Basic (7): heading, paragraph, button, image, icon, spacer, divider
  - Media (4): video, gallery, slider, carousel
  - General (4): tabs, accordion, map, icon list
  - Forms (3): contact form, text input, submit button
  - Social (3): Facebook, Instagram, YouTube
  - Advanced (2): custom HTML, shortcode
- Search input that filters across all categories.
- Two layouts: grid (3 cols, "soft" variant) or list (Pro variant).
- Drag-to-canvas model ("גרור לקנבס").
- "Pro" variant adds a vertical icon rail (Figma-style) with: Widgets, Layers,
  Media, Pages, Settings.

**Center canvas** (`editor.jsx`, `school-canvas.jsx`):
- `SchoolCanvas` renders the live site preview at configurable device width and
  zoom level.
- Every block is hoverable (dashed outline) and selectable (solid outline +
  floating label tag).
- Click-outside deselects.
- Canvas background: dot grid pattern.
- Device frame: `desktop=1200px`, `tablet=820px`, `mobile=390px`.
- A floating status chip at bottom shows: `{devWidth}px · {zoom}% · {sectionId}`.

**Inspector / Properties panel** (`editor-panels.jsx` — `PropertiesPanel`):
- Header shows selected element ID + widget type icon, plus duplicate/delete icons.
- Empty state: "בחר אלמנט בקנבס כדי לערוך".
- Three tabs:
  - **Content** (תוכן): text content, HTML tag (H1–H4 selector), link URL,
    text alignment (right/center/left/justify).
  - **Design** (עיצוב): font family, font weight, font size (slider), line height
    (slider), text color, hover color, color palette.
  - **Advanced** (מתקדם): padding (slider), margin (T/R/B/L inputs), responsive
    override, animation type (none/fade/slide), custom CSS textarea.

**Sections dock** (`editor-panels.jsx` — `SectionsDock`):
- Horizontal strip at the bottom showing all page sections as mini thumbnails.
- Each thumbnail is a miniature visual preview of the section type (hero,
  about, programs, news, staff, contact).
- Active section highlighted; click to navigate.
- "גרור לסידור" hint — drag to reorder.
- "סקשן חדש" button at the top-right of the dock.

**Dashboard / home** (`home.jsx` — Archive 2):
- Canva-like project dashboard, separate from the editor.
- Top bar: logo, global search (with keyboard shortcut hint), toolbar actions,
  avatar.
- Left sidebar: navigation (home, recent, starred, shared, trash), project list,
  teams list.
- Main area: greeting + featured stripe, "what do you want to create?" grid
  (12 create tiles: page, section, hero, CTA, card, form, gallery, nav, footer,
  pricing, FAQ, blank), design library grid with filter tabs.
- Design library cards: preview thumbnail, name, kind tag, owner/shared-with-me
  indicator, edited timestamp, size, star/menu hover actions.

---

## 3. Core UX Direction

The target product feel is a **canvas-first visual CMS editor** — closer to
Elementor or Webflow in interaction model, with Figma-influenced chrome in the
Pro variant and a warm, accessible feel in the Soft variant.

**Defining characteristics of the target product:**

1. **Canvas is primary** — the page preview is always visible and interactive.
   The editor is not a form list; it is a canvas with surrounding panels.

2. **Persistent chrome** — the top bar and sidebars stay visible at all times.
   Panels may collapse but the shell structure does not change.

3. **Right panel = content library / navigation** — widgets, layers, media, pages.
   This is the "what can I add or select?" side.

4. **Left panel = inspector** — this is the "what does the selected element do?"
   side. Tabbed: content, design, advanced.

5. **Bottom dock = page navigator** — sections as a horizontal thumbnail strip
   for quick navigation and reordering.

6. **Hebrew RTL first** — logical properties throughout. RTL layout means the
   widget panel is visually on the right, the inspector on the left.

7. **Device-responsive previewing** — the canvas switches device widths; this is
   part of the core editing loop, not a secondary mode.

8. **Inline status** — save state, dirty state, and publish state are visible in
   the chrome without modal interruption.

9. **Drag-to-place model** — widgets are dragged from the library onto the canvas,
   not just clicked into a target section.

10. **The dashboard is a separate surface** — a Canva-style project/design library
    sits outside the editor. It is a future concern; the editor is the current
    priority.

**Important caveats:**
- The current scaffolding UI may be **radically replaced** when this plan is
  implemented. Current components should be kept modular and loosely coupled.
- The current code's primary value is the **data model, save/load paths, and
  public renderer** — not the visual shell. These must be preserved intact through
  any UX redesign.

---

## 4. Non-Negotiable Architecture Constraints

These constraints apply to the future UX just as they do to the current
scaffolding. The visual redesign cannot violate them.

| Constraint | Rule |
|---|---|
| **RGL scope** | React Grid Layout remains editor-only unless explicitly replaced by a different drag library. It must never be imported by the public renderer, schema, preview routes, or server components. |
| **Public renderer is RGL-free** | `GridPageRenderer`, `SectionRenderer`, `WidgetRenderer` and all public route rendering must use only React / CSS Grid / Tailwind. |
| **Canonical layout is library-agnostic** | The DB column `pages.layout` always stores `col/row/colSpan/rowSpan`. Raw RGL `x/y/w/h` must never be persisted. Any drag library is an adapter. |
| **Hebrew strings centralized** | All fixed Hebrew UI strings live in `src/lib/i18n/he.ts`. No Hebrew hard-coded in any other `.ts/.tsx` file. New editor UI must follow this rule. |
| **Google OAuth only** | Auth model does not change. No email/password login introduced in editor redesign. |
| **Media via `media_assets`** | Drive/media assets are always referenced through `media_assets.id` UUIDs. The editor may not introduce a separate asset reference model. |
| **Theme from `site_settings.theme`** | Theme tokens come from JSONB; CSS vars are injected server-side via `ThemeVariables`. The editor may preview theme changes but must not duplicate theme state. |
| **Branding from `site_settings.branding`** | Logo lives in `site_settings.branding.logoMediaAssetId`. The editor chrome may show the logo but must not invent a separate branding store. |
| **Content Engine is editor-first** | Content type definitions emerge from editor flow. No separate admin CPT-builder screen should be the UX origin. |
| **No service role keys in client code** | All server-side operations (Drive, Supabase secret key) stay in server components, route handlers, and server actions. |

---

## 5. Proposed Future Editor Regions

The future editor shell has seven named regions. Each is described below with its
current equivalent, future responsibilities, data dependencies, and whether it is
replaceable UI or core logic.

### 5.1 Top App Bar / Global Chrome

**Purpose:** Global identity, page context, action controls, and status.

**Current equivalent:** The `<header>` block in `VisualPageEditorShell.tsx` —
back button, page title/slug/status, breakpoint switcher, zoom controls, save
button.

**Future responsibilities:**
- App logo and site name (from `site_settings.branding`).
- Page breadcrumb: `[site] / [page name]` with navigation dropdown.
- Undo / Redo buttons with stack depth indicators.
- Device toggle: desktop / tablet / mobile (segmented control).
- Zoom control: numeric +/- with presets.
- Collaborator avatars (future multi-user).
- Preview button → opens `/preview/[slug]` in a new tab or an overlay.
- Publish / Save Draft buttons with inline status.
- Auto-save indicator with timestamp.

**Data needed:** page title, slug, status, save state, breakpoint selection, zoom
level, `site_settings.branding.logoMediaAssetId`.

**Replaceable?** Yes — pure UI shell. Core logic (save, dirty tracking,
`beforeunload` guard) must be extracted to a stable editor state layer first.

---

### 5.2 Left Sidebar — Widget Library / Navigator Panel

**Purpose:** "What can I add?" — widget catalog, layers, media, page list.

**Current equivalent:** The left `<aside>` in `VisualPageEditorShell.tsx` —
flat widget type buttons, add-section button, responsive tools.

**Future responsibilities:**
- Icon rail (Pro variant): switches between sub-panels:
  - **Widgets** — categorized widget catalog with search and drag-to-canvas.
  - **Layers** — page structure tree (sections → widgets, with selection sync).
  - **Media** — searchable media asset picker inline.
  - **Pages** — page list for quick navigation without leaving the editor.
  - **Settings** — page metadata / SEO fields inline.
- Widget categories: Basic, Media, General, Forms, Social, Advanced (see
  Section 13 for full list).
- Search input filtering across all categories.
- "Add Section" button.
- Drag gesture originator (drag → drop onto canvas).

**Data needed:** widget registry, `WidgetType[]`, `GridSection[]` tree for
Layers view, `media_assets` list for Media view, page list for Pages view.

**Replaceable?** Yes — the icon rail, accordion, and drag behavior are pure UI.
The underlying widget registry and editor state mutations are core logic.

---

### 5.3 Right Sidebar — Inspector / Properties Panel

**Purpose:** "What does the selected element do?" — props, design, advanced
controls for the currently selected widget or section.

**Current equivalent:** The right `<aside>` in `VisualPageEditorShell.tsx` —
flat `WidgetPropsEditor` for selected widget, flat section settings selects.

**Future responsibilities (three tabs):**
- **Content tab** — widget-type-specific text fields, media picker, CTA links,
  HTML tag selector, alignment. This is what `WidgetPropsEditor` covers today.
- **Design tab** — per-widget typography overrides, color overrides, spacing
  sliders, color palette reference.
- **Advanced tab** — padding/margin box model, per-breakpoint overrides,
  animation type/duration/trigger, custom CSS textarea, content binding
  controls (future Content Engine integration).

When a section is selected instead of a widget:
- Section settings (maxWidth, background, paddingY) — currently flat selects;
  future: richer controls.
- Section-level design overrides.
- Section delete/duplicate.

**Data needed:** `WidgetInstance` props by type, `GridSectionSettings`, theme
tokens for color palette reference, media assets for picker, future content
field bindings.

**Replaceable?** Partially — the tab UI and field controls are replaceable.
The prop-mutation callbacks and type mapping logic should be extracted to a
stable API (`updateWidgetProps`, `updateSectionSettings`) before redesigning
the UI. These helpers already exist in `editor-utils.ts`.

---

### 5.4 Central Canvas

**Purpose:** The live, interactive page preview. The editing surface.

**Current equivalent:** `GridVisualEditor` → `GridVisualSectionEditor` (RGL
canvas) in `VisualPageEditorShell.tsx`.

**Future responsibilities:**
- Renders a preview of the page at the current device width and zoom level.
- Overlays selection and hover outlines on elements.
- Receives drop events from the widget library (drag-to-place).
- Supports resize handles on selected widgets.
- Shows a floating label tag above the selected element.
- Shows a dot-grid or subtle grid background outside the page frame.
- Bottom status chip: device width, zoom, current section context.

**Data needed:** `GridPageLayout`, `BreakpointName`, zoom, selected widget ID,
hovered widget ID, theme CSS vars (injected by `ThemeVariables`).

**Replaceable?** Partially. The canvas rendering and selection overlay are UI.
The underlying grid computation (col/row/colSpan/rowSpan → CSS grid areas) is
core logic that the public renderer already uses — the editor canvas should
approximate it rather than diverge from it.

---

### 5.5 Bottom Sections Dock

**Purpose:** Page-level navigator — all sections as a horizontal thumbnail strip.

**Current equivalent:** None. Sections are only listed implicitly via the
inspector's section counter and the editor canvas itself.

**Future responsibilities:**
- Horizontal scrollable strip showing every section in the page.
- Each entry is a mini visual preview (section kind thumbnail).
- Click to scroll the canvas to that section.
- Active section highlighted.
- Drag to reorder sections.
- "New Section" button.
- Section count indicator.

**Data needed:** `GridSection[]` array, active section ID, section kind for
thumbnail variant.

**Replaceable?** Yes — pure UI navigation. Does not touch schema. The section
order is already part of `GridPageLayout.sections[]`.

---

### 5.6 Widget/Library Drawer (Drag Origin)

**Purpose:** The source of new widgets — the "library" aspect of the left panel.

**Current equivalent:** The flat button list in the left sidebar.

**Future responsibilities:**
- Renders draggable widget tiles or list items.
- On drag start: provides widget type payload.
- On drop: canvas receives the type and creates a new `WidgetInstance` with
  default props.
- On click (alternative): adds widget to the selected section or the last
  section.

**Data needed:** `WIDGET_CATEGORIES` (defined in registry), theme accent color
for hover states.

**Replaceable?** Yes — pure UI drag source. The creation logic
(`addWidgetToTargetSection`) already exists in `editor-utils.ts`.

---

### 5.7 Contextual Toolbar (Floating)

**Purpose:** Quick actions for the selected element — duplicate, delete, move up/
down, and potentially drag handle.

**Current equivalent:** Duplicate and Delete buttons inside the right inspector
panel.

**Future responsibilities:**
- Small floating bar above or below the selected widget on the canvas.
- Actions: move up, move down, duplicate, delete.
- Possibly: drag handle for section reordering.

**Data needed:** selected widget ID, section ID, section index.

**Replaceable?** Yes — pure UI overlay.

---

### 5.8 Status / Save / Publish Area

**Purpose:** Inline save state and publish action. Currently in the top bar;
may remain there or become a dedicated area.

**Current equivalent:** Save button + status text in the top header.

**Future responsibilities:**
- Save Draft (POST to `/admin/pages/[pageId]/layout`).
- Publish (POST to `/admin/pages/[pageId]/publish`).
- Dirty state indicator.
- Auto-save indicator with last-saved timestamp.
- Error state with retry.
- `beforeunload` guard on dirty state.

**Data needed:** `isDirty`, `saveStatus`, page ID.

**Replaceable?** Partially — the UI is replaceable; the save/publish logic and
dirty state guard must be preserved.

---

### 5.9 Optional: Command / Search Palette

**Purpose:** Keyboard-first quick access to widgets, pages, actions.

**Current equivalent:** None.

**Future responsibilities:**
- `Cmd+K` / `Ctrl+K` shortcut.
- Search for widget types, pages, sections, editor actions.
- Defer until core editor is stable.

**Replaceable?** Yes — pure UI overlay, no schema dependency.

---

## 6. Canvas Model

### Current model

The current canvas is an RGL grid editor per section. Each section mounts an
`<ResponsiveGridLayout>` wrapping widget tiles. RGL emits `x/y/w/h` during drag
and resize; an adapter converts to `col/row/colSpan/rowSpan` on commit. The
canvas does not resemble the public renderer exactly — RGL rows are variable
height by default, but the public renderer uses CSS Grid with uniform row spans.

### Target model

The canvas should evolve toward a **canonical-first preview with editing
overlay** — a surface that closely approximates what the public renderer
produces, with selection and drag affordances layered on top.

**Key design principles:**

1. **Canvas = approximate public renderer + editing chrome.** The canvas should
   use the same grid math as `SectionRenderer` for placement, then add hover/
   selection outlines, floating toolbars, and drop targets as an overlay layer.

2. **Breakpoint controls stay.** Desktop / tablet / mobile switching must remain
   first-class. The canvas resizes to match the target device width; widget
   placements load from the corresponding `layouts.desktop/tablet/mobile` key.

3. **Grid snapping stays.** Normal flow placement with column/row snapping is the
   default. Free-form overlap is an opt-in mode (see Section 9).

4. **The canvas represents canonical layout, not RGL state.** At any point in
   time the canvas reflects the `GridPageLayout` currently in memory. RGL (or any
   future drag library) is an adapter that computes placement deltas and commits
   them back to the canonical form.

5. **Canvas zoom is local UI state.** Zoom (100% / 75% / 50%) is never persisted
   to the DB.

6. **Future canvas capabilities** (not for immediate implementation):
   - Nested layout editing (drill-in mode for template instances).
   - Overlay/layer mode for positioned elements.
   - Sticky preview approximation.
   - Animation preview mode.
   - Content binding highlight (fields with live data visible).
   - Section reorder via drag in the dock or the canvas itself.

---

## 7. RGL Strategy and Escape Hatches

### What RGL is good for now

React Grid Layout gives the editor:
- Drag-to-place and drag-to-move for widgets within a section.
- Resize handles to change `colSpan` and `rowSpan`.
- Collision prevention within the flat section grid.

These are the correct responsibilities for the current phase, and they are well-
isolated behind the adapter layer in `GridVisualSectionEditor.tsx`.

### Where RGL may become limiting

| Scenario | RGL limitation |
|---|---|
| Nested layouts (template inside section) | Nested RGL instances create complex event handling and selection conflicts |
| Overlay/z-index elements | RGL assumes all items are in normal flow; overlay requires position:absolute outside the RGL grid |
| Free-form canvas (Webflow-style) | RGL is optimized for grid snapping; free-form positioning would require a different library |
| Per-widget responsive overrides | RGL breakpoints are predefined; per-widget responsive props need custom adapter work |
| Large widget counts | RGL re-renders the full grid on any layout change; performance may degrade with many widgets |

### How to avoid RGL lock-in

**The adapter is the key.** The current adapter in `GridVisualSectionEditor.tsx`
converts between `WidgetPlacement` (canonical) and RGL's `Layout` items. As long
as this adapter remains the only place that knows about RGL coordinates, the rest
of the codebase is safe.

**Schema-first rule:** Any new layout capability (overlay, sticky, animation,
nested) must be modeled in `src/lib/grid-cms/schema.ts` first. Only then should
an editor UI adapter be added. Never add editor capabilities that have no schema
representation.

**Replacement path:** If RGL is replaced (e.g., by a custom drag engine, `dnd-kit`
with grid constraints, or a Framer Motion canvas), the replacement must:
1. Accept the same `WidgetPlacement[]` as input.
2. Emit `WidgetPlacement[]` mutations on drag/resize.
3. Not change the public renderer, schema, or any route handler.

The canonical `GridPageLayout` must survive any editor library replacement
without a DB migration.

---

## 8. Nested Layouts / Grid Inside Grid

### The core problem

A reusable "Hero" or "Programs section" template may want its own internal
layout — for example, a two-column arrangement of sub-widgets inside a card
widget. This is not supported in the current flat `GridSection → WidgetInstance`
model.

### Questions to answer before implementing

1. **Flattened on insert vs. live-linked instances?** A template inserted onto a
   page could either be flattened (its widgets become first-class citizens in the
   section) or remain a live-linked template instance (changes to the template
   propagate to all uses). Flattened is simpler; live-linked requires a template
   ref schema.

2. **Editing model:** Does editing a nested layout happen inline (the canvas drills
   in) or in a separate tab/panel?

3. **Schema:** Where does a nested layout live? Options:
   - As a widget prop (e.g., `ContainerWidgetProps.innerLayout: GridPageLayout`).
   - As a reference to a separate `templates` table.
   - As a special section type with nested sections.

### Recommended phased approach

**MVP (now):** Flat page layout only. One level of `GridSection → WidgetInstance`.
No nested layout. This is the current state and it is correct for the MVP.

**Phase N (future):** Reusable section/template as a single parent widget with
an `innerLayout` prop. The inner layout is a `GridPageLayout` stored inside the
widget's props JSONB. The editor mounts a secondary canvas (or a modal canvas)
to edit the inner layout. The outer canvas shows the template as an opaque block.

**Phase N+1 (future):** Live-linked template instances. Template definitions live
in a `section_templates` table. Widget props carry a `templateId` reference. The
editor differentiates between "editing this instance" (local overrides) and
"editing the template" (shared changes).

### Warnings

- **Do not mount unlimited RGL instances inside RGL without explicit interaction
  rules.** Event bubbling, selection, drag, resize, and keyboard shortcuts all
  become ambiguous when editors are nested. Design the interaction model (focus
  mode, breadcrumbs, escape to exit) before implementation.
- **Save boundaries must be defined.** Does saving the outer page save nested
  content? Does the inner layout have its own dirty state?

---

## 9. Layers / Overlap / Z-Index

### Current model

The current grid avoids overlap. All widgets are in normal flow within the CSS
grid. This is correct for the MVP — it is predictable and produces accessible,
readable layouts.

### Owner concern

Modern school website design sometimes requires elements that overlay each other:
a floating card over a hero image, an icon badge positioned over a photo grid,
a sticky announcement bar, etc.

### Recommended approach

**Keep normal flow as the default.** The grid layout model produces consistent,
accessible results. Overlay is an opt-in feature, not the default editing mode.

**Do not allow arbitrary overlap everywhere.** Free-form absolute positioning
everywhere makes the canvas unpredictable and the schema complex.

**Future schema additions** (do not add now — no widgets consume them):

```typescript
// Future additions to WidgetInstance — schema-first, not UI-first
type PositionMode = "flow" | "overlay";

type WidgetInstance<TType extends WidgetType = WidgetType> = {
  id: string;
  type: TType;
  props: WidgetPropsByType[TType];
  // Future:
  positionMode?: PositionMode;         // default: "flow"
  overlayAnchor?: string | null;       // widget ID to anchor to, or null = section
  overlayOffsetX?: number;             // px from anchor
  overlayOffsetY?: number;             // px from anchor
  zIndex?: number;                     // only meaningful in overlay mode
};
```

**Layers panel** (future): The "Layers" icon in the Pro variant icon rail should
show a tree of `sections → widgets` with visibility toggles and z-index display.
In overlay mode, the layers panel becomes essential. In normal flow mode, it is
still useful for selection and reordering.

**Public renderer** can implement overlay using `position: absolute` within a
`position: relative` section wrapper. The CSS is straightforward; the schema
design and editor interaction model are the hard parts.

---

## 10. Sticky / Fixed Behavior

### Current model

No sticky or fixed behavior. All elements scroll normally. This is correct for
the MVP.

### Future approach

Sticky/fixed behavior should be a **property of the widget wrapper or section
wrapper**, not of RGL itself. RGL is a positioning tool; sticky is a scroll
behavior.

**Future schema additions** (schema-first, not UI-first):

```typescript
// Future additions to GridSectionSettings
type PositionBehavior = "normal" | "sticky" | "fixed";

type GridSectionSettings = {
  maxWidth: "narrow" | "normal" | "wide" | "full";
  background: "default" | "muted" | "dark" | "brand";
  paddingY: "none" | "sm" | "md" | "lg" | "xl";
  // Future:
  positionBehavior?: PositionBehavior; // default: "normal"
  stickyTop?: number;                  // px from top when sticky
};
```

**Editor preview** may only approximate sticky behavior (a banner at the top of
the canvas rather than actual `position: sticky` in a scrolling parent).

**Public renderer** should implement the actual CSS behavior using `position: sticky`
or `position: fixed` with `z-index` management.

**Warning:** Fixed/sticky elements in a canvas editor create scroll-position
confusion. If the canvas is inside a scrollable container and the page element is
`position: fixed`, it will anchor to the viewport rather than the canvas — which
is not the correct preview behavior. Add only after core layout is stable, and
design the preview approximation carefully.

---

## 11. Animations

### Current model

No animations. Widgets render statically. This is correct for the MVP.

### Owner intent (from Claude archives)

The Advanced inspector tab shows an animation entry control with three options:
none / fade / slide. This is the desired future state for entry animations.

### Future approach

**Separate animation state from RGL state.** During drag and resize, RGL applies
CSS transforms to widget tiles. If entry animations are applied to the same DOM
element, they conflict with RGL's transform during editing.

**Use inner wrappers for animation:** The animation should be applied to a child
element inside the RGL tile, not to the RGL tile itself.

**Future schema additions** (do not add now):

```typescript
// Future additions to WidgetInstance
type AnimationType = "none" | "fade" | "slide-up" | "slide-in" | "zoom";
type AnimationTrigger = "load" | "scroll-into-view";

type WidgetAnimation = {
  type: AnimationType;
  duration?: number;   // ms, default 300
  delay?: number;      // ms, default 0
  trigger?: AnimationTrigger; // default: "scroll-into-view"
};

type WidgetInstance<TType extends WidgetType = WidgetType> = {
  id: string;
  type: TType;
  props: WidgetPropsByType[TType];
  // Future:
  animation?: WidgetAnimation;
};
```

**Public renderer** can use `IntersectionObserver` for scroll-triggered entry
animations, with a CSS class toggle. No animation library needed for basic types.

**Editor should disable animations during drag/resize** to avoid visual glitches.
A "preview animations" toggle in the toolbar can enable them on demand.

---

## 12. Inspector Model

### Current model

The inspector is a flat `WidgetPropsEditor` component that switches on widget
type and renders appropriate fields. Section settings are a separate flat list of
selects. Both live in the right sidebar of `VisualPageEditorShell.tsx`.

### Future inspector architecture

The inspector should be **modular by selected target type:**

```
InspectorPanel
  ├── when widget selected:
  │     ├── WidgetHeader (type, ID, duplicate, delete)
  │     ├── ContentTab     — WidgetContentEditor[type]
  │     ├── DesignTab      — WidgetDesignEditor[type] + theme palette ref
  │     └── AdvancedTab    — LayoutEditor, ResponsiveEditor, AnimationEditor, ContentBindingEditor (future)
  └── when section selected:
        ├── SectionHeader (label, duplicate, delete)
        ├── SectionSettingsEditor (maxWidth, background, paddingY)
        └── SectionAdvancedEditor (positionBehavior, stickyTop — future)
```

**Design principles:**

- **Modular by target type.** A tab should not render fields that do not apply
  to the selected widget. Each widget type has its own `ContentEditor` and
  `DesignEditor` component.
- **Data mutations go through stable callbacks.** The inspector does not
  directly mutate layout state. It calls `updateWidgetProps(layout, widgetId,
  nextProps)` and `updateSectionSettings(layout, sectionId, nextSettings)` —
  functions that already exist in `editor-utils.ts`. The inspector should not
  have deep coupling to the layout data structure.
- **Hebrew labels stay centralized.** All inspector field labels, tab names, and
  placeholder text must go through `src/lib/i18n/he.ts`.
- **Content binding tab (future):** When the Content Engine binding UI is ready,
  it appears in the Advanced tab as a "Content Binding" section with field
  dropdowns. It does not appear as a separate admin screen.

---

## 13. Navigator / Layers Model

### Current model

No explicit navigator. Sections are visible on the canvas. Selection state is
tracked in `VisualPageEditorShell.tsx` by `selectedSectionId` and
`selectedWidgetId`. There is no tree view.

### Future navigator architecture

The Layers panel (behind the icon rail's "Layers" icon) should show:

```
Page
  ├── Section 1 (hero)
  │     ├── Widget: hero-abc123
  │     └── Widget: richText-def456
  ├── Section 2 (about)
  │     ├── Widget: image-ghi789
  │     └── Widget: cta-jkl012
  └── Section 3 (contact)
```

**Selection sync:** Selecting a widget in the tree selects it on the canvas, and
vice versa. This is a sync of `selectedWidgetId`/`selectedSectionId` state.

**Future capabilities (not now):**
- Toggle visibility (hide/show sections or widgets from view; does not remove
  from DB).
- Lock (prevent accidental edits).
- Drag to reorder sections in the tree.
- Overlay layer markers (when overlay mode exists).
- Nested template tree (when nested layouts exist).
- Breadcrumb trail for drill-in editing.

---

## 14. Content Engine Integration

### Connection to editor-first principle

The content engine decision (see `docs/content-engine-plan.md`) is that content
types should **emerge from editor flow** — not be defined in a separate admin
screen before use. This directly shapes how the binding UI should be designed.

### Binding UI location

Content bindings should appear **contextually in the inspector's Advanced tab**,
not as a separate admin screen. The flow is:

1. Editor selects a widget (e.g., Hero).
2. In the Advanced tab, a "Content Binding" section shows available content type
   fields if any content type has been associated with this page template.
3. The editor maps `hero.heading` → `project.title`, or
   `hero.backgroundMediaAssetId` → `project.mainImage`, etc.
4. A bound field shows the live field value from the current content entry.

### Future binding examples

| Widget field | Content Engine field |
|---|---|
| `HeroWidgetProps.heading` | `project.title` |
| `HeroWidgetProps.backgroundMediaAssetId` | `project.mainImage` (media asset) |
| `RichTextWidgetProps.html` | `project.body` |
| `ImageWidgetProps.mediaAssetId` | `project.mainImage` |
| `CtaWidgetProps.heading` | `program.shortTitle` |
| `CtaWidgetProps.buttonHref` | `program.registrationUrl` |

### Template editing vs. entry editing

This distinction needs an owner decision (see Section 18):

- **Template editing:** The editor modifies the layout structure and bindings.
  Editing changes which field appears where.
- **Entry editing:** The editor (or a simplified entry editor) modifies the
  content values (the actual text, images, etc.) for a specific content entry.

These are two different modes. The current editor is a template editor. Entry
editing can either happen inline in the canvas (rich experience, complex to build)
or in a separate form UI (simpler, less visually satisfying).

---

## 15. Media / Theme / Branding Integration

### Media

- The `MediaAssetPickerModal` already exists and works.
- Future drag-from-media-panel behavior: dragging a media asset from the Layers
  panel's "Media" sub-panel onto the canvas should create an Image widget pre-
  populated with the `mediaAssetId`.
- The Drive/media pipeline (`/media/[assetId]`) is the canonical public delivery
  route. The editor should not introduce any alternative image delivery path.

### Theme

- `/admin/design` already manages theme tokens separately from the editor.
- The future editor may show a **read-only theme palette reference** in the
  Design tab (the current color swatches from the Claude handoff's Design tab).
  This is a visual reference, not an edit surface in the editor.
- The editor should not duplicate theme state into widget props (e.g., do not
  add a `widgetPrimaryColor` field that shadows `--cms-color-primary`).
- If a future "design overrides" per-widget feature is added (e.g., override the
  button color for one widget only), it should store only the delta, not a copy
  of the full theme.

### Branding

- `site_settings.branding.logoMediaAssetId` is already editable from
  `/admin/design`.
- The editor chrome (top bar) may display the site logo from this field as a
  visual indicator. It should resolve `/media/[logoMediaAssetId]` for display.
- Favicon and social image are future branding additions; they should remain in
  `/admin/design`, not in the editor.

---

## 16. Implementation Roadmap

These phases describe future work. None starts in this session.

### UX Phase 1 — This architecture plan (COMPLETE)

Create `docs/editor-ux-architecture-plan.md`. This is the current session's
output. No application code changes.

---

### UX Phase 2 — Component Boundary Map

**Goal:** Identify which current editor components are safely replaceable vs.
which contain core logic that must be preserved.

**Tasks:**
- Map all editor-related components and utilities.
- For each, classify: UI-only (replaceable), logic (must be preserved), hybrid
  (must be split).
- Produce `docs/editor-component-boundary-map.md`.
- No UI rewrite in this phase.

**Key files to audit:**
- `VisualPageEditorShell.tsx` — hybrid (shell UI + save logic + dirty state)
- `GridVisualSectionEditor.tsx` — hybrid (RGL adapter + canvas chrome)
- `WidgetPropsEditor.tsx` — hybrid (field UI + widget prop types)
- `editor-utils.ts` — pure logic (replaceable API consumers, not the functions)

---

### UX Phase 3 — Editor State Abstraction

**Goal:** Extract save logic, dirty tracking, selection state, and layout
mutation API from the visual shell into a stable layer.

**Tasks:**
- Define an `EditorState` type and a set of editor action functions.
- Move `handleSave`, `handleLayoutChange`, `handleSelectWidget`,
  `handleSelectSection`, `isDirty`, `saveStatus` out of `VisualPageEditorShell`
  into a hook or context provider.
- The visual shell becomes a pure presenter consuming editor state.
- No visual redesign in this phase.

**Why now:** This extraction is the prerequisite for safely replacing the visual
shell in Phase 6 without breaking save/publish flows.

---

### UX Phase 4 — Navigator / Layers Prototype

**Goal:** Add a read-only section/widget tree to the left panel.

**Tasks:**
- Render `GridSection[]` as a collapsible tree.
- Sync with `selectedSectionId` / `selectedWidgetId` (bidirectional).
- No drag reorder yet.
- No visual shell redesign.

**Why now:** The navigator is low-risk (no new schema, no new routes) and
immediately useful for debugging and section navigation.

---

### UX Phase 5 — Inspector Modularization

**Goal:** Split the flat `WidgetPropsEditor` into tab-based content / design /
advanced sub-panels.

**Tasks:**
- Add Content / Design / Advanced tab structure to the inspector.
- Move existing props fields into the Content tab.
- Add Design tab with typography/color reference (read-only theme palette).
- Add Advanced tab shell (animation fields as placeholders; no schema change yet).
- No schema changes. No new routes.

---

### UX Phase 6 — Claude Visual Direction Prototype

**Goal:** Build the target visual shell behind a feature flag or isolated route.

**Tasks:**
- Create a new editor shell component matching the Claude Design chrome:
  - Top bar with full control set.
  - Icon rail + collapsible widget panel.
  - Canvas with dot-grid background and selection chrome.
  - Inspector with three tabs.
  - Sections dock.
- Gate behind a `?variant=new` query param or a separate route
  (`/admin/pages/[pageId]/editor-v2`).
- Wire to the same editor state layer from Phase 3.
- No change to public renderer, schema, or routes.
- No production replacement until QA passes.

---

### UX Phase 7 — Advanced Schema Features (Owner Approval Required)

**Goal:** Extend the schema to support overlay, sticky, and animation — once the
visual shell is stable and widgets are consuming existing CSS vars.

**Tasks:**
- Schema first: add `positionMode`, `zIndex`, `animation`, `positionBehavior`
  fields.
- Public renderer support: implement overlay CSS, sticky behavior, entry
  animations via `IntersectionObserver`.
- Editor support: overlay drop targets, sticky preview approximation, animation
  preview mode.

**Prerequisite:** Widgets must consume CSS vars (radius, shadow, grid gap) before
this phase adds more per-widget design controls.

---

## 17. Non-Goals

The following are **explicitly excluded** from this plan and from any upcoming
implementation phase unless explicitly requested:

- No redesign implementation now (not until Phase 6 at the earliest).
- No copying of Claude archive code into the application.
- No nested layout implementation until Phase N is explicitly scoped.
- No overlay/z-index schema or implementation until Phase 7.
- No sticky/fixed behavior until Phase 7.
- No animation schema or implementation until Phase 7.
- No Content Engine binding UI until the engine has an approved UX flow.
- No new widget types added without owner approval and schema-first design.
- No DB schema changes in any UX phase unless the change is pure addition with
  backward-compatible normalization.
- No packages added without explicit need (no drag library replacement, no
  animation library, no design-token library).

---

## 18. Open Questions for Owner

Before proceeding with Phase 6 (Claude visual prototype), the following decisions
are needed:

1. **Editor personality: Elementor, Webflow, Figma, or custom hybrid?**
   The Claude archives show three variants (light, pro, soft). The "soft" variant
   is warmest and most accessible; the "pro" is most power-user. Which should be
   the primary target?

2. **Should layers be visible by default or advanced (icon rail)?**
   The Pro variant hides Layers behind an icon rail. The Soft variant may expose
   it more directly. Does the target user need layers always visible?

3. **Should overlap/overlay be per-section or global?**
   If a section supports overlay items, does that apply to the whole page canvas,
   or only to sections explicitly marked as overlay-capable?

4. **Should reusable sections behave as copies or live-linked instances?**
   Copies are simpler (no reference schema). Live-linked instances require a
   `section_templates` table and a two-mode edit flow.

5. **Should nested template editing happen inline or drill-in?**
   Inline: the canvas zooms into the template's internal layout. Drill-in: a
   breadcrumb appears and the canvas resets to show only the template. Each has
   different implications for RGL event handling.

6. **Should content entry editing happen in the canvas or in forms?**
   Canvas editing is richer (inline editing of bound fields). Form editing is
   simpler (a standard admin CRUD screen). Both are valid; the choice affects
   Content Engine Phase 4B+ scoping significantly.

7. **Should the design system panel stay at `/admin/design` or move inside the
   editor?**
   Currently they are separate. The Claude archives show theme colors available as
   a palette inside the Design tab. Should the theme be editable from within the
   editor, or is `/admin/design` the canonical location?

8. **Should sticky/fixed behavior be MVP or Phase 7+?**
   If the school site needs a sticky nav bar or announcement ribbon as a
   near-term requirement, this changes the prioritization.

9. **Should entry animations be MVP or Phase 7+?**
   The Claude Advanced tab shows fade/slide-up as entry animation options. If
   this is a near-term requirement, the schema should be added sooner.

10. **How closely should the Claude Design visual direction be followed?**
    The archives show pixel-level detail (colors, fonts, radii, shadow variants).
    Should the implementation match these exactly, or use them as a loose
    reference while fitting the existing Tailwind/design-system setup?

---

## 19. Recommendation

**Do not implement the redesign immediately.**

The Claude Design archives define a clear and desirable product direction. They
should be used as that — product direction reference — not as an immediate
implementation target.

**Why not immediately:**
- The editor state is still coupled to the visual shell (Phase 3 extraction has
  not been done).
- The inspector has no stable mutation API abstraction yet (Phase 5 not done).
- The navigator/layers tree does not exist yet (Phase 4 not done).
- Implementing Phase 6 (visual redesign) before Phases 2–5 would mean
  rebuilding a tightly-coupled system, not replacing a cleanly-separated one.

**What to do now:**
1. Complete this architecture plan (Phase 1 — this document). ✓
2. Begin **UX Phase 2**: component boundary map. Identify what can be safely
   replaced vs. what contains core logic. This is a docs-only pass, not code.
3. When Phase 2 is complete, proceed to **UX Phase 3**: editor state abstraction.
   This is a refactor, not a redesign.

**Keep RGL** as the current editor adapter until schema and component boundaries
are stronger. RGL is containable; the adapter pattern works. Replacing it before
the architecture is cleaner would be a distraction.

**Continue building the engine** in a way that supports the future UI:
- Extract editor state to a stable hook.
- Keep widget props mutation functions pure and stable.
- Keep the inspector extensible (the tab structure can be added later).
- Keep schema changes additive and backward-compatible.

When Phases 2–5 are complete, the visual redesign (Phase 6) becomes a shell
swap, not an architectural overhaul. That is the goal.

---

*This document covers planning only. No application code was created or modified.*
*Source: Claude Design handoff archives + current codebase audit. Session 98.*
