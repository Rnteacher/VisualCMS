# MASTER IMPLEMENTATION PLAN — Visual CMS Platform

**Date:** 2026-06-11
**Status:** Ratified planning document (no implementation in this document)
**Supersedes:** `ROADMAP.md` phase ordering for everything after the current X8 track. Does **not** supersede `SYSTEM_SPEC.md` core principles, `AGENT_RULES.md`, or the Key Invariants in `PROJECT_STATE.md` — it builds on them.
**Inputs read:** all `docs/**`, both Claude Design handoff bundles (editor: `Visual CMS-handoff.zip`; creation home: `Visual CMS-handoff (1).zip`, extracted under `tmp/design-handoff-1/` and `tmp/design-handoff-2/`), the full `src/` implementation, all 9 migrations, `package.json`, and the canonical schema (`src/lib/grid-cms/schema.ts`).

This plan takes the application from its current state (a working but scaffolding-UI, single-site, single-user grid CMS) to the full product vision: a Canva/Elementor/Wix-inspired visual website builder with two work arenas, a unified design-unit model, local/global insertion, direct manipulation editing, animations, conditions, dynamic content, forms, projects, and sharing — while preserving every existing architectural invariant.

---

## Part 1 — Current State Analysis

### 1.1 What already exists (strong, keep)

| Area | State |
|---|---|
| **Canonical schema** | `GridPageLayout v1` → `GridSection[]` → `WidgetInstance[]` + responsive placements (`col/row/colSpan/rowSpan`, 3 breakpoints). Library-agnostic; RGL never persisted. (`src/lib/grid-cms/schema.ts`) |
| **RGL isolation** | `react-grid-layout` is imported by exactly **one** file: `GridVisualSectionEditor.tsx`. Adapter layer converts to/from canonical placements. |
| **Unified editor** | One editor (`DesignUnitVisualEditor`) for all unit kinds, driven by `design-unit-profiles.ts` (page + component active; header/footer/form/template defined but inactive). Left palette (grouped, searchable), right inspector (Content/Design/Advanced tabs), top bar (breakpoints, zoom 50/75/100, save/publish), bottom sections dock. |
| **Widget registry** | 31 widget types incl. container widgets (tabs, accordion, cardsGrid with local/linkedCard dual mode) and `componentInstance` (sealed linked instance). |
| **Recursion safety** | `containment-policy.ts`: reference graph build, self/cycle/depth validation (cap 3), fail-closed, enforced at editor and route level. This is the foundation §15 of the vision asks for — it must be **extended**, not rebuilt. |
| **Reusable components** | `reusable_components` (draft/published/archived, versioned, category incl. `card`), `site_layout_assignments` (header/footer slots, scope precedence resolver), `section_patterns` (copy-on-insert clones with full ID remapping). |
| **Content engine** | `content_types/fields/entries/values`, `content_template_bindings`, `content_templates` with routeBase; runtime binding resolver; public single route `/[routeBase]/[entrySlug]`; editor-first (inverted) model already decided — exactly matches vision §21. |
| **Design system** | Theme tokens in `site_settings.theme` → `ThemeVariables` CSS variables; sanitized per-widget `DesignStyle` (tokens + bounded custom hex/numbers, no arbitrary CSS) + `DesignAdvanced` (htmlId, sanitized className, visibility, zIndex placeholder); section style tokens. |
| **Media** | Google Drive as canonical store: upload, folder sync, picker modal, server thumbnail proxy. No WordPress-style library as primary flow — aligned with vision §19. |
| **i18n** | All Hebrew in `src/lib/i18n/he.ts` (2,565 lines); Hebrew scan in validation suite. |
| **Validation discipline** | ~60 `*.assertions.ts` suites, `npx next typegen` / `tsc --noEmit` / `npm run build`, Hebrew scan, RGL boundary scan, package diff, migration diff (`docs/state/VALIDATION_COMMANDS.md`). |
| **Security** | Service-role key server-only (`src/lib/supabase/server.ts`); browser uses publishable key; admin behind Google OAuth; RLS enabled (no public policies); sanitizers fail closed (map embeds, hrefs, style values). |

### 1.2 What is partially implemented

- **Local vs global insertion** exists as two disconnected mechanisms: section patterns (= "local copy") and `componentInstance` / linked Cards (= "global instance"). There is no unified drag-with-choice UX, no Ctrl/Alt modifiers, no double-click-to-open-source from the canvas (only inspector links).
- **Design-unit kinds**: profiles for header/footer/form/template exist but are inactive; header/footer assignment lives on a separate `/admin/site-layout` admin page instead of inside the unit's own settings (the X5.6A doc already records this as wrong).
- **Zoom**: stepped 50/75/100 only. No fit-to-screen, no free zoom, no canvas pan.
- **Undo/redo**: does not exist (the design mockup shows it; `usePageEditorState` has no history stack).
- **Thumbnails**: bottom dock and library use abstract SVG placeholders — vision §14 requires live representations.
- **Tabs interactivity**: editor-side panel switching exists; public `TabsClient.tsx` is a **React client component** — the only real editor-tech leak into public output (see §1.4 and Decision D1).
- **Nav widget**: flat horizontal MVP — no dropdowns, no mobile collapse, no mega menu, no logo from design system.
- **video / embed**: two separate widgets; vision §19 wants one.
- **Visibility**: `DesignVisibility` supports breakpoint hiding only.
- **Legacy widgets**: `hero`, `cta`, `cards` are marked legacy in the palette but still registered and present in saved data.

### 1.3 What conflicts with the product vision

1. **Admin is a multi-page scaffold** (`/admin/pages`, `/admin/components`, `/admin/design-units`, `/admin/media`, `/admin/content-engine`, `/admin/site-layout`, `/admin/design`...) vs. the vision's **two arenas** (creation home + editor). `AGENT_RULES.md` §11 explicitly says the current UI is temporary — the redesign this plan schedules is the sanctioned one.
2. **Single hard-coded site** (`"local-site"` literal threaded through every CMS helper) vs. projects/workspaces/sharing. The docs already treat `site_id` as a future project boundary — good — but the literal must be eliminated behind a context.
3. **Sections dock ≠ Canva pages strip.** The vision's bottom strip holds *canvas pages* (multi-page documents, scenes, form steps, transitions). The current dock lists *sections of one layout*. These are different axes; both are needed (see Document Model, §2.3).
4. **The current grid is flow-only**: drag-in appends/reflows; no exact-drop placement, no overlay layer, no z-index control, no sticky, no attachment. Vision §18 requires all of these.
5. **No animation, background, preset, condition, or form systems** at all.
6. **Custom CSS / free classes** requested in vision §7 conflicts with the deliberate X8J sanitization policy (no arbitrary CSS). Resolved via Decision D6 — scoped and parsed, never raw passthrough.

### 1.4 Editor-tech leakage into public rendering

- Public pages are rendered by **Next.js RSC** — server-rendered React. Widget renderers are deliberately zero-client-JS, but the framework still ships its runtime, and `TabsClient.tsx` hydrates. Strictly, "no React on the live site" is not true today and never has been; the *spirit* (no RGL, no editor state, no client framework dependence for content) **is** true.
- This is the single most consequential decision in the plan → **Decision D1** with a recommended path that keeps the invariant honest: HTML/CSS-first output, a small framework-free vanilla JS *interaction runtime* for behaviors, React never required for content to display, and an optional static-export publishing pipeline as the final guarantee.

### 1.5 Duplication / debt to clean before building

- `tmp/` holds ~80 QA scripts and logs — harmless but should be pruned/archived (they are referenced by SESSION_ARCHIVE; move, don't delete silently).
- `hero`/`cta`/`cards` legacy widgets duplicate what heading+text+button / cardsGrid compose. Plan: freeze → migrate saved data → remove (Phase W1).
- Section patterns vs reusable components will converge UX-wise into one "element library" (Phase U1) while keeping separate storage initially.
- `video` + `embed` merge (Phase W1).
- `/admin/site-layout` page dissolves into unit settings (Phase H1).

### 1.6 Recursion risk inventory

| Surface | Today | Required |
|---|---|---|
| `componentInstance` in page | graph-validated, depth cap 3 ✅ | keep |
| Linked Card in cardsGrid | graph-validated ✅ | keep |
| Generic nested instance (instance in component, in tabs/accordion panels) | disabled | enable **only** behind the same `validateComponentGraphForInsertion`, never bypass |
| Mega-menu panels referencing units | n/a | must go through the same graph (Phase H2) |
| Carousel/grid linked cards | n/a | same model as cardsGrid linked cards |
| Multi-canvas documents embedding units | n/a | unit references inside canvases enter the same graph |

**Strategy (vision §15):** one reference graph, one validator, called at: (a) palette drag-over (UI disable + tooltip), (b) drop/insert action, (c) save route (fail closed), (d) DB CHECK on depth is not feasible in jsonb — route validation is the authoritative gate, so every write path must go through the shared helpers (`collectReusableComponentReferenceIds*`).

---

## Part 2 — Target Architecture

### 2.1 Two arenas

- **Creation Home** (`/admin` root, replacing the dashboard): the Studio-Soft design from handoff-2 — top bar with global search (⌘K), RTL-start sidebar (home / my designs / shared / starred / trash, projects list, teams, storage), greeting stripe, create-tiles grid (one tile per active design-unit kind), library grid with tabs (recent/mine/shared/starred) + kind filter chips + live-thumbnail cards (owner avatar, shared badge, star, kebab menu).
- **Editor** (`/admin/editor/[unitId]`, today `/admin/pages/[id]/editor` + `/admin/components/[id]`): the Studio-Soft variant from handoff-1 — top toolbar (identity + breadcrumb, undo/redo, device toggle, zoom cluster, presence avatars, preview, publish), widgets panel on the **right** (RTL start), inspector on the **left**, bottom strip (canvas pages / sections), dotted workspace background, floating zoom/device chip.
- Everything else (theme editing, project settings, contacts/teams) lives in modals/panels inside these two arenas, or under one consolidated settings surface. New standalone admin pages require explicit justification.

### 2.2 Unified design-unit model

Everything editable is a **typed design unit** (the X5.6A reframing, now implemented):

```
DesignUnit (concept; service-layer type, not one table yet)
  id, kind, name, projectId (site_id), status, version
  kind ∈ page | section | hero | cta | card | form | gallery | header
         | footer | menu | modal | single-template | listing-template
         | content-block | product-page (later)
  document: DesignDocument (see 2.3)
  settings: per-kind settings groups (profiles already define this)
```

- **Physical storage stays split** (`pages`, `reusable_components`) until Phase U2 proves a consolidation migration is justified; a unified service layer (`src/lib/cms/design-units.ts`, expanded) presents one API. Pages remain the routable/publishable kind.
- **Insertion**: any published unit can be inserted into a host as
  - **local copy** — clone-with-ID-remap (exactly today's `cloneSectionsForPatternInsert` semantics), or
  - **global instance** — `componentInstance` reference (sealed, double-click opens source), guarded by the containment graph.
  Section patterns become "starter templates" inside the same library UI (they are simply units whose default insertion mode is *copy*).

### 2.3 Document model (schema v2 — additive)

The single biggest schema evolution. Today a unit *is* one `GridPageLayout`. The vision needs multi-canvas documents (Canva pages, form steps, hero scenes, split-scroll pairs) with transitions.

```ts
type DesignDocument = {
  version: 2;
  canvases: DesignCanvas[];          // >= 1; v1 layouts normalize to one canvas
  flow?: DocumentFlowSettings;       // page mode: vertical | horizontal | splitParallel
  transitions?: CanvasTransition[];  // between canvas i and i+1
};
type DesignCanvas = {
  id: string;
  name?: string;
  settings: CanvasSettings;          // background, heightMode (auto | fixedPx), split config
  sections: GridSection[];           // EXACTLY today's GridSection — unchanged
};
```

- **Normalization, not migration**: a v1 `GridPageLayout` loads as `{ version: 2, canvases: [{ sections }] }` via a pure normalizer (same pattern as every additive change so far). The DB jsonb columns don't change shape requirements; the `version` field and normalizer carry compatibility. Writers emit v2.
- `GridSection`, placements, and widgets are untouched — every renderer, assertion, and inspector keeps working per-canvas.
- The bottom strip shows **canvases** for multi-canvas kinds (page documents, forms, hero scenes) and **sections** as a secondary expandable rail (navigator already covers section browsing).

### 2.4 Layout model extensions (overlay, z-index, sticky, precision)

Additive fields, all optional, all normalized:

```ts
type WidgetPlacement = {
  ...existing,
  layer?: "flow" | "overlay";     // default flow (RGL-managed)
  anchorWidgetId?: string;        // overlay only: host widget it is attached to
  offsetX?: number; offsetY?: number; // overlay only, grid-unit offsets from anchor
};
// advanced.stacking.zIndex (already exists, bounded) becomes live
// advanced.sticky?: { mode: "page" | "section" | "untilWidgetId"; offsetPx? }
```

**RGL modeling rule (vision §18, the clean way):** RGL continues to manage **flow items only**. Overlay items are *removed from the RGL layout array* and rendered as absolutely-positioned children of the canvas, positioned by `anchor widget's resolved rect + offset`. When the anchor moves/reflows, overlays follow automatically because their position derives from the anchor's placement at render time. This avoids fighting RGL's collision engine (`allowOverlap` global flag is all-or-nothing and breaks compaction) and keeps the adapter pure. Ctrl-drag converts flow→overlay (capturing the drop target as anchor); detaching converts back with a collision-free reinsertion.

**Grid precision:** column count becomes a function of canvas width (`columnsFor(widthPx)` — e.g. 24 cols ≥1200px, 16 at tablet, 8 at mobile) with a row height of half the current value. Existing placements are scaled ×2 by the normalizer (pure, assertable, lossless for integer spans).

### 2.5 Rendering architecture (Decision D1 — recommended path)

One canonical schema, two renderers, one styling source:

1. **Editor renderer** — React, interactive, RGL for flow drag/resize, overlays/inline editing/floating toolbar on top. Already reuses public widget renderers for parity; this stays mandatory.
2. **Public renderer** — Next.js RSC producing **pure HTML + CSS**, plus a framework-free **interaction runtime**: small hand-written vanilla JS modules (`public/runtime/*.js` served as static assets, or a single `cms-runtime.js`), progressively enhancing `data-*` attributes:
   - `runtime/tabs.js` (replaces `TabsClient.tsx` — removes the last React client component from public output),
   - `runtime/animations.js` (IntersectionObserver entrance/exit),
   - `runtime/sticky.js` (until-element collision),
   - `runtime/carousel.js`, `runtime/menu.js`, `runtime/scroll-modes.js`, `runtime/forms.js`, `runtime/listing.js` (added by their phases).
   Every behavior must degrade gracefully with JS disabled (content visible, native semantics first — the `<details>` accordion pattern already proves this).
3. **Static export guarantee (later, Phase P2)**: a publish-time snapshot pipeline can render any published page to standalone HTML+CSS+runtime JS (no Next server) for external-domain hosting. Because widgets are server-rendered with zero hydration, this is `renderToStaticMarkup`-class work, not a rewrite.

**Honest statement of the exception (required by the brief):** the live site is *served* by Next.js, which ships its router runtime even for RSC-only pages. No content or interaction depends on it — disable JS and the site still renders and (mostly) works. React is used **as a server templating engine only**. If the owner requires literally zero framework bytes, the Phase P2 static export is the mechanism; building a second hand-rolled string-template renderer instead would duplicate 33 widget renderers and is explicitly rejected as a violation of "one canonical rendering model".

### 2.6 Presets / skins system (vision §9, §16)

A single mechanism powering "design templates per widget":

```ts
// widget.style already exists; add:
widget.presetId?: string;
// preset registry (pure data): per widget type, a list of presets:
type WidgetPreset = {
  id; labelKey; previewHints;
  style: DesignStyle;            // token-level styling
  skinClass?: string;            // maps to a curated CSS class shipped in globals.css
  propPatches?: Partial<props>;  // e.g. decorations on heading
};
```

Presets that need "what you can't build by hand" (decorative lines, marks, comic borders, animated accents) are implemented as **curated skin classes** in the platform stylesheet — authored once, sanitization-safe (no arbitrary CSS reaches the DB), theme-token aware. The inspector shows a visual preset strip; selection writes `presetId` + merged style. Applies to widgets and to Frame/heading/button first.

### 2.7 Live thumbnails (vision §14 — no duplicated rendering)

- On every successful **save and publish**, the server renders the unit through the **existing public renderer** (`renderToStaticMarkup` of `GridPageRenderer`/canvas subset + collected theme CSS variables) into a self-contained HTML snapshot stored in a new `unit_snapshots` table (`unit_ref`, `kind`, `html`, `width`, `height`, `updated_at`).
- Display everywhere (home cards, bottom strip, pickers, template library) via a sandboxed `<iframe srcdoc>` scaled with CSS transform (`pointer-events: none`, `sandbox=""` — no scripts execute in thumbnails).
- One render path; zero screenshot packages; updates atomically with content. Strip thumbnails for the *currently open* unit render live from in-memory state with the same component at small scale (editor side), so unsaved edits preview correctly.

### 2.8 Data model evolution summary (all migrations, each tied to a requirement)

| Migration | Tables | Required by | Phase |
|---|---|---|---|
| `unit_snapshots` | snapshots | live thumbnails §14 | E4 |
| `forms + form_submissions` | form definitions live in unit document; submissions need a table | forms §20 | F1 |
| `projects` generalization (`sites` rename-in-place + `owner_id`) | projects = sites | projects §5 | S1 |
| `profiles`, `unit_shares`, `teams`, `team_members`, `edit_locks` | sharing/teams/locking §22 | S1–S3 |
| (conditional) `design_units` physical consolidation | only if U2 proves the split harms | U2 decision |
| content engine: none new | dynamic model already exists | — |

No other migrations are anticipated. Anything else must be justified against this table.

---

## Part 3 — Decisions Required From the Owner (before the listed phase)

Each has a recommendation; implementation proceeds with the recommendation unless overridden.

- **D1 — Public output vehicle** (before R1): Accept Next.js SSR as the server-templating vehicle with a vanilla-JS runtime and zero hydration (recommended), with static HTML export added at P2 as the hard guarantee? The alternative (hand-rolled string renderer) duplicates all widget renderers and is rejected by planning rule "one canonical rendering model".
- **D2 — Rich text editor** (before W1): build in-house on `contenteditable` + `document.execCommand`-free custom command layer (recommended first; zero packages, RTL-native, bounded feature set: bold/italic/underline/strike, links, lists, alignment, color from tokens, clear formatting), escalate to **TipTap** only if in-house proves insufficient (that escalation = justified package, ~3 packages).
- **D3 — Charts** (before W2): in-house SVG chart renderer (bar/line/pie/donut/area) with CSS-animated draw (recommended; clean static output, no package) vs a chart library. Recommendation: in-house.
- **D4 — Lottie/JSON animation backgrounds** (before D-phase B1): requires `lottie-web` (or `@lottiefiles/dotlottie-web`) on the public runtime — a real package with real bytes. Recommendation: **defer** to a later opt-in sub-phase; CSS animated gradients + video backgrounds cover most needs.
- **D5 — Workspaces timing** (affects ordering): sharing/teams (Track S) is scheduled after the editor/widget tracks. If real collaborators are needed sooner, S1 can move up at the cost of delaying widgets. Recommendation: keep as ordered (single owner is the only current user).
- **D6 — Custom CSS in Advanced tab** (before E3): vision asks for free CSS; current policy forbids arbitrary CSS (XSS/layout-bomb safety). Recommendation: support **scoped custom CSS** parsed server-side with an allowlist grammar (selector locked to the widget's generated id, declaration allowlist, no `url()` except https images, no `@import`/`expression`), stored only if it parses clean. Raw passthrough stays forbidden.
- **D7 — Legacy widgets** (`hero`, `cta`, `cards`) (before W1): freeze now, auto-convert saved instances (hero → heading+text+button+background section; cards → cardsGrid local), then delete renderers. Recommendation: yes, with a reversible conversion report.
- **D8 — Editor visual variant**: handoff-1 offers Light/Pro/Soft; the home design (handoff-2) is built on the **Soft** token set. Recommendation: **Studio Soft** as the single product theme (option to add Pro/dark later via tokens).
- **D9 — PDF generation for forms** (before F5): Hebrew RTL PDF requires a real library (`@react-pdf/renderer` has weak RTL; recommendation: server-side Playwright-less approach using `pagedjs`/print-CSS is fragile — realistic options are `pdfmake` with bidi handling or headless Chromium). This is genuinely package-heavy; F5 stays a decision gate.
- **D10 — Image stock search** (vision §19, image widget "search stock sources"): requires an external API (Unsplash/Pexels) + key. Recommendation: defer behind a provider interface; Drive gallery + upload + paste cover the MVP.

---

## Part 4 — Phase Plan

Phases are grouped in tracks; tracks interleave (see Part 7 master order). Every phase ends with the **Standard Validation Block**:

> `npx next typegen` → `npx tsc --noEmit` → `npm run build` → full `*.assertions.ts` sweep → Hebrew scan (no Hebrew outside `he.ts`) → RGL boundary scan (RGL only in editor adapter files) → package diff → migration diff → update `PROJECT_STATE.md` (+ `SESSION_ARCHIVE.md` details). UI strings only via `he.ts`. Icons over text per product direction.

The per-phase "Checklist" is the acceptance gate an implementation agent must satisfy before marking the phase complete.

---

### Track U — Unification & groundwork

#### Phase U1 — Unified design-unit service layer + insertion convergence
1. **Objective:** one service API and one conceptual library over pages / reusable components / section patterns; activate `section`, `hero`, `cta`, `card`, `gallery`, `content-block` as creatable component-kind aliases (they are categories of `reusable_components`, which already supports `category`).
2. **Findings:** `design-unit-profiles.ts` + `design-units.ts` + `/admin/design-units` already half-do this; categories exist on `reusable_components`; patterns live in their own table with clone helpers.
3. **Changes:** expand `src/lib/cms/design-units.ts` into the canonical `listDesignUnits / getDesignUnit / createDesignUnit / saveDesignUnit / publishDesignUnit` facade (delegating to pages/components helpers); map pattern entries into the same listing as `insertionMode: "copy"` items; activate the kind profiles (palette restrictions per kind already defined); replace the `"local-site"` literal with a `getActiveProjectId()` context helper (still returning the single site — pure refactor, prepares Track S).
4. **Files:** `src/lib/cms/design-units.ts`, `design-unit-profiles.ts`, `reusable-components.ts`, `pages.ts`, `section-patterns.ts`, all callers of `"local-site"` (mechanical sweep), `/admin/design-units` page.
5. **Schema:** none. (Categories/kinds are data values, not columns.)
6. **UI/UX:** `/admin/design-units` lists everything through the facade; creation tiles per active kind.
7. **Public impact:** none.
8. **Risks:** facade must not fork logic — it delegates; the literal sweep must be exhaustive (grep-verified).
9. **Validation:** facade assertions (kind routing, listing union, no behavior change for pages/components).
10. Standard Validation Block.
11. **Docs:** update `unified-design-units-library.md`, PROJECT_STATE.
**Checklist:** all unit kinds creatable from one API · zero `"local-site"` literals outside the context helper · existing pages/components routes behave identically · all suites green.

#### Phase U2 — Storage consolidation decision (docs-only gate)
After U1 + E-track usage, evaluate whether the pages/components split causes real duplication (versioning, snapshots, shares will multiply per-table logic). Produce a decision doc: consolidate into `design_units` (one migration, data copy, view-based compatibility) **or** keep split permanently. No code in this phase. *(Default expectation: consolidation becomes justified when Track S adds ownership/sharing columns — better one table than five duplicated policies.)*

---

### Track E — Two arenas & editor experience

#### Phase E1 — Creation Home (handoff-2 implementation)
1. **Objective:** replace the `/admin` dashboard with the Canva-style creation home, pixel-faithful to handoff-2 (Studio Soft tokens).
2. **Findings:** design fully specified in `tmp/design-handoff-2/visual-cms/project/home.jsx` + `home-data.jsx` (layout, tokens, tile catalog, card anatomy, tabs/chips/filters). Current `/admin` is scaffolding.
3. **Changes:** new home shell (top bar w/ global search, sidebar nav, greeting stripe, create-tiles grid bound to active kinds from U1, library grid with tabs recent/mine/shared/starred + kind chips); search across units (name, kind, project); star/trash become unit metadata (additive jsonb or columns on both tables — prefer a small `unit_flags` jsonb on each, no migration: store in existing `settings`/metadata columns if present, else a justified tiny migration); kebab menu (open, duplicate, rename, archive). Shared/teams sections render but stay inert until Track S.
4. **Files:** `src/app/admin/page.tsx` (+ new `src/components/admin/home/*`), `he.ts`, `globals.css` (Soft tokens as CSS variables).
5. **Schema:** possibly `is_starred boolean` + `trashed_at timestamptz` on `pages` and `reusable_components` (justified: home UX requires them; two-column additive migration).
6. **UI/UX:** per design; icons-first; RTL logical properties everywhere.
7. **Public impact:** none.
8. **Risks:** don't break existing admin routes — old pages remain reachable until E-track completes, then get redirects.
9. **Validation:** route renders for all unit mixes; filters/tabs/search assertions on pure filter helpers.
10. Standard Validation Block.
11. **Docs:** PROJECT_STATE; screenshot QA notes in SESSION_ARCHIVE.
**Checklist:** create-from-tile opens the editor with the right kind profile · library shows all units with correct kind chips · star/archive round-trip · thumbnails show placeholder until E4 then live.

#### Phase E2 — Editor shell redesign + undo/redo
1. **Objective:** restyle `DesignUnitVisualEditor` to handoff-1 Studio Soft, and add a real history engine.
2. **Findings:** shell components already match the mockup's decomposition (`EditorTopBar`, `EditorLeftSidebar`, `EditorRightInspector`, `EditorSectionsDock`); no undo/redo exists; zoom is stepped.
3. **Changes:** visual restyle (tokens, spacing, tile grid 2-col, category dots, search, inspector tabs styling, dock card styling, dotted canvas bg, floating zoom/device chip); **history stack in `usePageEditorState`** — command-pattern over layout mutations (bounded depth ~100, coalescing for text typing), wired to top-bar undo/redo + Ctrl+Z/Ctrl+Shift+Z; autosave indicator ("נשמר אוטומטית" pattern) — draft autosave debounce as part of this phase (save path exists).
4. **Files:** shell components, `usePageEditorState.ts`, `he.ts`.
5. **Schema:** none.
6. **UI/UX:** per design; keep all current capabilities (no feature regressions while restyling).
7. **Public impact:** none.
8. **Risks:** history must wrap **every** mutation entry point (the hook centralizes them — verify no rogue setState on layout outside the hook; Editor UX Phase 3 already consolidated this).
9. **Validation:** history assertions (do/undo/redo/coalesce/dirty interplay).
10. Standard Validation Block.
11. **Docs:** PROJECT_STATE.
**Checklist:** undo/redo correct across add/move/resize/props/style/section ops · autosave never races manual save · visual parity with mockup at 1440px.

#### Phase E3 — Zoom/viewport engine + canvas sizing per kind
1. **Objective:** graphic-editor zoom (fit / 100% / steps / Ctrl+wheel), full-page initial fit, page-height drag handle, non-page units with kind default sizes and free interactive resize.
2. **Findings:** `EditorZoom` is 50|75|100 with CSS transform; `resolveEditorCanvasFrame` already resolves per-kind width caps; canvas profiles define suggested sizes.
3. **Changes:** continuous zoom (25–200, fit-to-screen computed from workspace rect), pan (space-drag), bottom-edge drag for page min-height (writes `canvas.settings.heightMode/fixedPx` — vertical only for pages), corner/edge resize for component-kind canvases writing suggested size (stored as unit setting; live values remain relative); zoom chip per mockup.
4. **Files:** `DesignUnitVisualEditor`, `editor-canvas-frame.ts`, `usePageEditorState`, dock.
5. **Schema:** `CanvasSettings.heightMode` (additive to document model — coordinate with M1; if M1 not yet landed, store as unit-level setting and migrate forward).
6. **UI/UX:** cursor affordances, snapping of zoom to 100 at proximity.
7. **Public impact:** fixed canvas height renders as `min-height` on the section wrapper.
8. **Risks:** zoom must not break RGL hit-testing (RGL works in unscaled coordinates — keep transform on an outer wrapper and convert pointer coordinates, the existing approach; assert drag accuracy at 50%/150%).
9. **Validation:** placement accuracy assertions under zoom via adapter math tests.
10. Standard Validation Block.
**Checklist:** fit/100/in/out/wheel all work · drag/resize pixel-accurate at any zoom · page height drag persists and renders.

#### Phase E4 — Live thumbnails & snapshots
Implements §2.7. **Migration:** `unit_snapshots`. Server snapshot on save/publish using public renderer (`renderToStaticMarkup` + theme CSS); `<iframe srcdoc sandbox>` thumbnail component used by home cards, dock, pickers, pattern library; live in-editor strip thumbnails from current state. **Risks:** snapshot must strip any per-request data (bindings resolved with placeholder entry or fallback text); sanitize: snapshots contain no scripts. **Checklist:** every card/dock thumbnail is a true render · stale snapshot impossible after save · no screenshot/browser packages added.

#### Phase E5 — Direct manipulation editing
1. **Objective:** Wix-style on-canvas editing (vision §7).
2. **Findings:** editor previews already render real widget output; inspector is the only edit path today; tabs nested editing exists as a pattern for "enter nested context".
3. **Changes:**
   - **Inline text editing**: double-click heading/text/button/badge/richText opens contenteditable-in-place bound to the same prop update path (coalesced history); Escape/blur commits.
   - **Floating contextual toolbar** above selection: per-widget quick controls (text style, alignment, color token, preset strip trigger, link; image: replace/fit; common: duplicate/delete/animate shortcut). Driven by a per-widget-type declarative toolbar spec (pure data) so it scales to all widgets.
   - **Right-click context menu** on canvas items: duplicate, delete, copy/paste style, z-order actions (enabled in C2), convert-to-component, save-as-pattern (exists), attach/detach (C2).
   - **Image placeholder drag**: drop an image file onto an image widget → upload via existing `/admin/media/upload` → assign `mediaAssetId`. Click opens compact menu (upload / gallery picker / URL) replacing the form-style inspector flow as primary.
   - **Paste/drag image onto empty canvas** → auto-create image widget at drop cell (depends on C1 exact-drop).
   - **Tabs/accordion/cardsGrid in-canvas state switching** already partially exists — unify so clicking a tab header/accordion summary/carousel dot in the editor switches the edited panel.
4. **Files:** new `src/components/admin/pages/visual-editor/direct/*` (FloatingToolbar, InlineTextEditor, CanvasContextMenu, useDropMedia), `GridVisualSectionEditor` (selection rects, event wiring), toolbar spec module, `he.ts` (tooltips only — icons first).
5. **Schema:** none.
6. **Public impact:** none.
7. **Risks:** contenteditable XSS — inline editor emits plain text for text widgets and goes through the richText sanitizer for richText; event conflicts with RGL drag (drag handles vs click-to-edit: single click selects, double click edits, drag from grip/edges moves — explicit hit zones).
8. **Validation:** sanitizer assertions; toolbar spec completeness assertion (every palette widget type has a spec entry).
10. Standard Validation Block.
**Checklist:** all text widgets inline-editable · image drop/paste works to widget and canvas · context menu and floating toolbar on every widget · no RGL drag regressions.

---

### Track C — Canvas engine (vision §18)

#### Phase C1 — Grid precision + exact-drop placement
1. **Objective:** double grid density, width-adaptive columns, drop-at-cursor insertion with reflow.
2. **Findings:** Phase 7H added width-aware density and grid dots; palette drop currently appends; RGL supports `droppingItem` for external drag-in at cursor.
3. **Changes:** `columnsFor(widthPx)` (≥24 desktop, scaled tablet/mobile), halve row height; **placement normalizer** scales legacy placements ×2 (pure + assertions, lossless); palette tiles become RGL external drag sources using `droppingItem` so the ghost lands at the cursor cell and RGL's collision/compaction reflows neighbors (this also powers E5 image-drop and C3 unit-drop); element move keeps push/reflow (RGL vertical compaction; evaluate `compactType` per section setting "free" vs "compact" — default compact to honor "moving elements pushes others").
4. **Files:** `GridVisualSectionEditor.tsx`, `adapters/*`, `defaults.ts` (default spans ×2), normalizer in `validate.ts`/schema module.
5. **Schema:** none structural — placements stay integers; version note in normalizer.
6. **Public impact:** public CSS grid column counts must match the new density (renderer reads section column count from same `columnsFor` helper → keep single source).
7. **Risks:** the ×2 scale must be applied exactly once (idempotence flag in layout, e.g. `gridDensity: 2` on the document; absent = legacy ×1 to be scaled on load).
8. **Validation:** round-trip adapter assertions at new density; legacy-layout scaling assertions; public/editor column parity assertion.
10. Standard Validation Block.
**Checklist:** drop lands at cursor in all sections/breakpoints · legacy pages render pixel-equivalent · density helper is the single source for editor + renderer.

#### Phase C2 — Overlay layer, attachments, z-index
Implements §2.4. Ctrl-drag (palette or canvas) → overlay item anchored to the widget under the cursor; overlay items render absolutely above flow items in editor **and** public renderer (anchor rect + offset → CSS absolute within section); context menu z-order actions write `advanced.stacking.zIndex` (bounded, already normalized); detach reinserts into flow. **Risks:** anchor deletion (cascade rule: orphaned overlays re-enter flow at anchor's last position — normalizer enforces); responsive: overlays inherit per-breakpoint anchor rects, with per-breakpoint offset overrides. **Public impact:** `SectionRenderer` gains an overlay render pass (pure CSS absolute, no JS). **Checklist:** attach/move-with-anchor/detach correct across breakpoints · publish renders identical stacking · recursion-irrelevant (overlays are placements, not references) · no `allowOverlap` global RGL mode enabled.

#### Phase C3 — Sticky behaviors
`advanced.sticky` per §2.4: `page` → `position: sticky` on widget wrapper w/ top offset; `section` → sticky within section (CSS containment via section as scroll context is not possible — implement as sticky bounded by section bounds, which native CSS sticky already does when the parent is the section); `untilWidgetId` → `runtime/sticky.js` (IO sentinel on target, toggles a class). Editor simulates with the same CSS inside the scrollable canvas. **Checklist:** three modes verified in editor + public · zero React in public behavior · JS-off degradation = plain flow (acceptable).

---

### Track L — Local/Global insertion (vision §8)

#### Phase L1 — Unified insert flow with mode choice
1. **Objective:** drag any library unit onto the canvas → small inline dialog (local 📄 / global 🔗, icons-first); Ctrl-drag = global, Alt-drag = local (skip dialog); double-click a sealed instance opens its source with `returnTo` (route already exists for cards — generalize).
2. **Findings:** both halves exist (clone-insert for patterns; componentInstance insert via linked-components panel); `linked-component-insertion-policy.ts` + containment policy gate references; profiles gate which kinds may host links.
3. **Changes:** palette gains a "האלמנטים שלי" group listing published units (with kind chips + thumbnails from E4, project filter from S-track later); drop pipeline: resolve modifier/dialog → local: fetch unit document → clone canvases→sections with ID remap → insert at cursor (C1); global: validate graph (`validateComponentGraphForInsertion`) → insert `componentInstance` at cursor with kind-derived default span; enable nested instance hosting where profiles allow (tabs/accordion panels get linked-card-style slots) — every new host edge goes through the same validator; UI pre-checks the graph on dragstart and disables illegal drops with a cycle tooltip.
4. **Files:** `EditorLeftSidebar`, new `useUnitDrop`, `containment-policy.ts` (host-edge coverage), `linked-component-insertion-policy.ts`, routes for resolved source fetch (exist), `he.ts`.
5. **Schema:** none.
6. **Public impact:** none new (instances already render).
7. **Risks:** THE recursion phase — checklist requires graph assertions for: self-insert, 2-cycle, 3-cycle, depth-cap, cross-host (cardsGrid→component→tabs→instance) chains; fail-closed on resolver errors.
8. **Validation:** extended containment assertions; route-level rejection tests (scratch QA scripts pattern).
10. Standard Validation Block.
**Checklist:** Ctrl/Alt/dialog all work · double-click opens source and returns · illegal drops impossible at UI **and** route level · existing pages unaffected.

---

### Track D′ — Design & behavior systems

#### Phase B1 — Backgrounds (vision §13)
Extend `DesignStyle.background` (widget/section) + canvas settings (page): solid (token/custom hex — exists), **gradient** (2–3 stops, angle, token-or-hex, normalized), **image** (mediaAssetId + fit/position/repeat + overlay), **video** (muted looped autoplay `<video>` layer, mediaAssetId, poster, public = pure HTML), **animated gradient** (curated keyframe skins — no arbitrary CSS). Lottie/JSON deferred per D4. Editor: background control panel in Design tab + section/canvas settings; live preview. Public: style generator extends the existing sanitized pipeline. **Checklist:** every background type renders editor=public · sanitizer rejects non-https/unknown values · perf: video bg lazy + `preload="metadata"`.

#### Phase B2 — Animation system (vision §12)
1. **Objective:** entrance/exit/hover/scroll animations for every widget & section, working in editor preview and public output.
2. **Changes:** `widget.animation? / section.animation?: { entrance?: { presetId, duration, delay, easing, trigger: "viewport" | "load" | "click" | "time" }, exit?, hover?: presetId }` — normalized, bounded. **Preset library** = curated CSS keyframes in platform CSS (fade/slide×4/zoom/blur/flip/reveal-mask/draw-line…, ~20 to start). Public: renderer emits `data-anim-*` attributes; `runtime/animations.js` (IntersectionObserver + class toggling, ~2KB, no deps); JS-off = content visible (animations are enhancement: initial state non-hidden via `@media (scripting: enabled)` guard or class added by runtime before first paint). Editor: same CSS, replay button on selection + hover simulation; floating-toolbar shortcut.
3. **Risks:** CLS/a11y — respect `prefers-reduced-motion` globally; never `display:none` initial states.
**Checklist:** presets render identically editor/public · reduced-motion honored · zero React/zero packages in runtime · content visible with JS disabled.

#### Phase B3 — Visibility conditions (vision §11)
Phase-1 conditions (server-evaluable or trivially client-evaluable): **breakpoint/device** (extends existing `DesignVisibility`), **language**, **date range**, **auth state** (anonymous/authenticated — relevant once Track S exists; until then hidden behind capability), **time-of-day** (client runtime). Schema: `advanced.conditions?: Condition[]` (AND list of typed conditions, normalized allowlist). Server-evaluable conditions filter at render; client-only ones emit `data-cond-*` + `runtime/conditions.js`. **Future extensions (documented, not built):** geo/location, role granularity, content-value conditions, inter-element value conditions (needs the forms variable bus, F2). Editor: Advanced tab condition builder + canvas "hidden by condition" ghosting. **Checklist:** SSR-filtered conditions leave no trace in HTML · editor preview can simulate any condition state.

---

### Track W — Widget overhaul

#### Phase W1 — Core atomic widgets (vision §19 part 1)
- **Frame widget** (new container): single-panel container reusing the `ContainerPanel` machinery (tabs/accordion pattern — nested sections, same nested-editing UX), with background/border/shadow/preset skins: subtle, neo-brutalist, comic/Excalidraw (hand-drawn borders via curated SVG filter/border-image skins), glass, elevated. Containment: counts as a host in the reference graph.
- **Heading v2** (merge into one widget): optional subtitle, two-tone spans, rotating/typed dynamic text (runtime module `runtime/textfx.js`), decoration presets (underline marks, circles, lines — skin classes + inline SVG), animated variants. Additive props on `HeadingWidgetProps` + presets; existing headings normalize.
- **Rich Text v2** per D2 (in-house contenteditable, RTL-first, token colors, sanitizer hardened).
- **Button v2**: widget frame == button frame (grid item sizes the button exactly — remove inner padding wrapper), hover/click animation presets, direction-aware hover (pure CSS trick where possible, else `runtime/hoverdir.js`), icon button, image button, presets.
- **Image v2**: E5 interaction model becomes primary; compact click-menu; aspect/focal controls; (stock search deferred per D10).
- **Video unification**: merge `embed` into `video` (source = upload | youtube | vimeo via URL paste auto-detection); normalizer maps legacy `embed` widgets; style presets (rounded/framed/offset-shadow), autoplay/loop/controls/poster (all exist).
- **Icon/Shape**: icon picker from curated registry (exists); new `shape` leaf widget (curated SVG shapes/blobs/dividers, token fill).
- **Legacy removal** per D7: converters for `hero`/`cta`/`cards` → composition; delete after conversion report.
**Checklist per widget:** schema additive + normalized · public zero-React behavior · presets wired · inline/direct editing supported · profile lists updated · assertions per widget.

#### Phase W2 — Data & content-area widgets (vision §19 part 2)
- **Table v2**: interactive editing grid in inspector + on-canvas cell editing; CSV import (client-side parse, no package — RFC4180 subset parser, pure + assertions); public sorting/search via `runtime/table.js` (progressive: static table without JS); responsive modes (stack/scroll/priority columns); caps raised sensibly.
- **Charts** (new, per D3): types bar/line/area/pie/donut; data from inline table editor or CSV import or table-widget reference; in-house SVG generation server-side (pure function data→SVG, fully assertable), CSS draw-in animation; theme token palette.
- **Carousel** (new container widget): panels = ContainerPanel **or** linked cards (cardsGrid dual-mode generalized into a shared `ContainerSlot` helper); public `runtime/carousel.js` (scroll-snap based, buttons/dots, autoplay option); editor in-canvas slide switching.
- **Content-area unification**: tabs/accordion/carousel/cardsGrid all support both arbitrary nested widgets and template/global cards through the shared slot model (vision §19 "content area widgets").
- **Countdown, alert/notice, pricing** as preset-driven compositions where possible (pricing = cardsGrid preset; alert = badge/frame preset; countdown = small leaf widget + `runtime/countdown.js`).
**Checklist:** CSV import round-trip assertions · charts SVG snapshot assertions · carousel JS-off shows all slides stacked/scrollable · slot model shared (no per-widget forks).

#### Phase W3 — Preset/skin system rollout
Implement §2.6 registry + inspector preset strip; author 3–6 genuinely distinct presets per major widget (heading, button, frame, image, cardsGrid, table, divider, video, testimonial, faq, timeline); curated skin CSS in platform stylesheet; preset thumbnails rendered live (E4 mechanism on a fixture document). **Checklist:** presets change real visual structure (not just font) · all skin CSS theme-token aware · zero arbitrary CSS in DB.

---

### Track H — Site chrome & dynamic content

#### Phase H1 — Header/Footer as first-class units (vision §20)
Activate `header`/`footer` kinds end-to-end: create from home tiles; edit in the unified editor with the kind's canvas profile; **assignment settings move into the unit's own settings panel** (scope all/pages/routeBase/contentType, priority — same `site_layout_assignments` storage, new UI surface); `/admin/site-layout` becomes a read-only overview then is removed; editor shows assigned header/footer as **locked slot previews** around page canvases (X5.6B intent); header behaviors: fixed/sticky/auto-hide/restyle-on-scroll (`runtime/header.js` + curated style states); logo + slogan widgets bound to design-system branding tokens; mobile menu collapse for nav. **Checklist:** assignment editable inside the unit · page editor shows real chrome (locked) · scroll behaviors public-verified · old admin page removed with redirect.

#### Phase H2 — Menu & Mega menu (vision §20)
`menu` widget v2: items = links | page references | **unit-panel references** (mega menu panels are design units inserted by reference — goes through the containment graph; depth-capped); horizontal/vertical, hover/click open, entrance/exit animations (B2 presets), full mobile behavior (drawer via `runtime/menu.js`); editor in-canvas open-state editing. **Checklist:** mega panels recursion-guarded · keyboard/a11y (focus trap, escape) · JS-off: top-level links work.

#### Phase H3 — Single & Listing templates + listing widget (vision §20–21)
Activate `template` kinds: **single-template** (exists as `content_templates` — surface in home/editor with dynamic widget palette incl. `dynamicField`, entry-preview selector already exists) and **listing-template** (new: a card-shaped unit bound to a content type, rendered per entry). **Listing widget** (new container/leaf hybrid): picks content type + listing-template (or inline card design), query options (filter by field, sort, limit), pagination/search/filter UI powered by `runtime/listing.js` + a public JSON endpoint (`/api/listing` — server route, published entries only, rate-limited, no service fields). Dynamic-data option on widgets = existing binding system surfaced in every text/media widget's inspector (the `WidgetPropBindingPanel` abstraction already exists for this). **Create-CPT-from-canvas**: "mark as dynamic" flow on a selected widget/unit → inline content-type/field creation (routes exist from picker phases). **Checklist:** chamama "projects" page reproducible as listing · public listing works JS-off for page 1 (SSR) · bindings available on all relevant widgets.

---

### Track M — Multi-canvas documents (vision §6, §17)

#### Phase M1 — Document model v2 + pages strip
Implements §2.3. Normalizer v1→v2 (+ assertions); bottom strip becomes the canvas-pages strip for multi-canvas kinds: add/duplicate/reorder/delete canvas, per-canvas settings popover, live thumbnails (E4); sections rail remains via navigator. Pages (routable units) default to **one canvas**; multi-canvas pages = the slide/snap-flow experience of §17. **Public impact:** multi-canvas pages render canvases as full-height segments in source order (plain HTML). **Checklist:** v1 documents load/save losslessly · single-canvas UX unchanged · strip reorder updates public order.

#### Phase M2 — Page modes & transitions (vision §17)
`flow.mode`: vertical (default) | horizontal | splitParallel. `runtime/scroll-modes.js`: scroll-snap (CSS first), horizontal translate-on-scroll, split-parallel = two columns with independent scroll rates (transform-driven, IO/scroll-linked; prefer CSS scroll-driven animations where supported, JS fallback); per-side speed/direction/mobile-visible-side settings; transitions between canvases: bg-color crossfade, bg-image crossfade, enter/exit animation per canvas (B2 presets), snap, side page numbers/titles. Editor: split mode shows two canvases side-by-side with a draggable ratio divider; transition chips between strip thumbnails (video-editor style). **Risks:** the highest-complexity public runtime — must stay dependency-free, must degrade to plain vertical scroll, and must be excluded from pages that don't use it (per-page runtime manifest so simple pages ship ~0 JS). **Checklist:** all three modes on real test pages · JS-off = readable vertical document · runtime loaded only when used.

#### Phase M3 — Hero scenes & timeline (vision §20 hero) — *stretch, after M2*
Hero/banner units may use canvases as **scenes**; minimal keyframe timeline (per-widget enter/exit/move offsets at times) stored as bounded data, compiled to CSS keyframes at publish; mouse-relative behaviors (parallax/follow/avoid) via `runtime/mousefx.js` presets. Explicitly a stretch phase — ship parallax + scenes first, full timeline editor only if M2 proves stable.

---

### Track F — Forms (vision §20) — each sub-phase independently shippable

- **F1 — Foundation:** `form` kind activation (multi-canvas = steps later); field widgets (input, textarea, select, radio/checkbox group, date, file→Drive, hidden, consent) — public = native HTML form elements, zero JS required for basic submit; **migration:** `form_submissions` (+ form identity = unit id); submit endpoint (`POST /api/forms/[unitId]` — validation server-side from the form's field schema, honeypot + rate limit); submissions viewer in home (per form unit); email notification (single recipient, via configured SMTP/provider env — provider choice is an env concern, not a package: use `fetch` to a mail API, e.g. Resend HTTP API, **decision gate** on provider).
- **F2 — Logic:** conditional fields/steps (reuses B3 condition engine over *form variable* sources), variables, repeaters; `runtime/forms.js` grows accordingly.
- **F3 — Multi-step:** steps = canvases (M1) with B2 transition animations; progress widget; click-object-to-advance interactions.
- **F4 — Data mapping:** map submission → content entry (CPT) creation (content engine write path with strict field mapping); dynamic recipients by answer.
- **F5 — PDF generation:** decision gate D9; Hebrew RTL PDF from a template unit. Implemented only after explicit owner approval of the package approach.
**Checklist (F1):** form submits with JS disabled · spam guard verified · submissions visible + CSV export · RLS on submissions.

---

### Track S — Projects, workspaces, sharing (vision §5, §22)

- **S1 — Projects & ownership.** Migration: `sites` gains `owner_id uuid` (+ rename concept to projects in UI; table rename optional — prefer keeping `sites` table name, UI says "פרויקט"); units gain nothing (already site-scoped); `profiles` table (auth.users mirror); `getActiveProjectId()` becomes real (project switcher in home sidebar; "כל הפרויקטים" default since elements are workspace-shared per vision — units belong to the **workspace** (owner), with optional `project_id` *assignment* for filtering: additive nullable `project_id` column on both unit tables, where `site_id` becomes the workspace boundary). Internal URL per project: route prefix `/p/[projectSlug]/...` for preview; external domains deferred to P1. RLS rewritten for owner-scoped access (this is the real multi-tenant hardening — every policy written and tested, anon role gets nothing, admin routes now authorize by ownership not just by login).
- **S2 — Sharing & teams.** Migrations: `unit_shares` (unit ref, email/user, view|edit), `teams`, `team_members`, `project_shares`. Home "שותפו איתי"/teams sections go live; invite-by-email flow (pending invites keyed by email, claimed on first login).
- **S3 — Edit locking & presence.** `edit_locks` (unit ref, user, heartbeat timestamp); acquiring the editor takes/refreshes the lock; others get read-only mode + "X עורך עכשיו" avatar chip (mockup's collaborator avatars); stale locks expire (heartbeat TTL ~60s). Supabase Realtime presence is the natural transport (already in supabase-js — no new package); fallback to polling if Realtime is off locally. **No real-time co-editing** — explicitly out of scope forever per the brief.
**Checklist (S1):** a second Google account cannot see the first account's units (tested) · all existing single-user flows unchanged for the owner.

---

### Track P — Production & benchmark

- **P1 — Production readiness.** Cloud Supabase project (apply migrations via CI, never `db push` from dev), Vercel deployment, env separation, Drive OAuth prod credentials, image proxy/caching strategy for media on the public site (Drive thumbnail proxying through the admin route is not acceptable publicly — add a public, cached, signed media route), security pass (headers, CSP for public site — strict since output is plain HTML+runtime), custom domain wiring per project, sitemap/robots/social-image SEO from page settings (page settings panel gains: SEO title/description/social image/indexing — fields exist partially; complete them here), 404/error pages.
- **P2 — Static export pipeline (D1 follow-through).** Publish-time static HTML+CSS+runtime export per page → storage; serving mode per project: SSR (default) or exported static. This is the "no framework bytes" guarantee.
- **P3 — Chamama benchmark.** Rebuild https://chamama.netlify.app/ exactly: header/footer units, hero with animation, manifesto sections, projects listing (content engine), staff cards, contact form (F1), anchors, mobile. Produce a gap report; every gap becomes a fix task. **The plan is not "done" until this page set ships pixel-faithful with no React-dependent content.**

---

## Part 5 — Reference feature mapping (vision §16)

Legend: ✅ planned phase · 🎨 = preset/skin, not a widget · ⚙ = system feature, not a widget · ⏸ deferred · ❌ rejected (reason).

| Reference | Disposition |
|---|---|
| Elementor core widget set | ✅ covered across W1/W2 + existing 31 widgets; pre-composed combos (icon-box, dual-header) intentionally **not** widgets — they are unit templates (§6 of the brief) |
| Animated text | ✅ Heading v2 rotating/typed text (W1) |
| Advanced carousel | ✅ Carousel container (W2) |
| Unfold | 🎨 frame/text "collapsed with fade + expand" preset + tiny runtime hook (W3) |
| Mega menu / mobile menu | ✅ H2 |
| 3D hover/flip box, iHover | 🎨 card/frame hover presets (CSS 3D transforms) (W3) |
| Icon box | ❌ as widget — composition/template (icon+heading+text) |
| Grid widget | ✅ cardsGrid + listing widget (H3) |
| Image separator / scroll / comparison / hotspots / layers / accordion-image | image-comparison ✅ small leaf widget + `runtime/compare.js` (W2 stretch); hotspots ✅ overlay layer (C2) makes this a composition; separator 🎨 shape widget; image-scroll/Ken-Burns 🎨 image presets; image-layers ⏸ (needs M3 timeline) |
| SVG draw | 🎨 shape/icon draw-in animation preset (B2, `stroke-dashoffset`) |
| Lottie (widget + container) | ⏸ Decision D4 |
| Pricing table | 🎨 cardsGrid preset (W2) |
| Charts | ✅ W2 |
| Countdown | ✅ W2 leaf |
| Modal box | ✅ `modal` unit kind: a unit opened by button/menu trigger, rendered via `runtime/modal.js` (H2-adjacent; schedule with H2) |
| Alert box | 🎨 frame/badge preset |
| Off-canvas | ✅ part of menu/modal runtime (H2) |
| Magic scroll / horizontal / vertical / multi-scroll | ✅ M2 page modes (multi-scroll = splitParallel) |
| Animated shape divider | 🎨 section divider skins (B1/W3) |
| Parallax container / Ken Burns / animated gradients container | ✅ B1 backgrounds + B2/M3 mousefx |
| Particles container | ⏸ canvas-JS heavy; curated lightweight CSS particle skin maybe in W3; full particles rejected for perf |
| Blob generator | 🎨 shape widget blob presets |
| Background transition | ✅ M2 canvas transitions |
| Liquid glass | ❌ gimmick, heavy shaders, poor a11y/perf; glass-blur preset (CSS backdrop-filter) in W3 covers the look |
| Tooltip global | ✅ `advanced.tooltip` small addition (B3-adjacent, `runtime/tooltip.js`) |
| Floating effects | 🎨 B2 hover/idle float presets |
| Display conditions | ⚙ B3 |
| Equal height | ⚙ already in cardsGrid; grid rows handle the rest |
| Wrapper link | ✅ `advanced.wrapperLink` (sanitized href) — small W1 addition |
| Custom cursor | ❌ a11y/UX harm; rejected |
| Badge global | ✅ exists (badge widget) + corner-badge preset on frame/card |

---

## Part 6 — Explicitly deferred / explicitly not implemented

**Deferred (documented future phases, not in this plan's tracks):**
store/commerce (product page kind, cart, checkout, payments — design the `product-page` kind name into the kind enum now, build later); booking/appointments; events/calendar; room/equipment/book lending; Lottie backgrounds (D4); stock image search (D10); PDF generation (F5 gate); geo/role-granular/content-value/inter-element visibility conditions; full hero timeline editor (M3 stretch); physical `design_units` consolidation (U2 gate); localization of the *admin UI* beyond Hebrew.

**Not implemented, ever (with reasons):**
real-time collaborative editing (brief excludes it; locking instead); WordPress-style media library as primary flow (brief excludes it); raw/arbitrary CSS or HTML passthrough into stored documents (security invariant; D6 scoped CSS is the ceiling); custom cursor & liquid-glass effects (a11y/perf); persisting RGL coordinates (invariant); service-role in client (invariant); React-required content on the public site (invariant per D1 — React stays a server templating engine only, framework bytes removable via P2).

---

## Part 7 — Recommended order of implementation

Dependencies, then interleaving for value:

```
U1 → E1 → E2 → C1 → E3 → E4 → E5 → C2 → C3 → L1
   → B1 → B2 → W1 → W3(partial) → B3 → W2
   → H1 → H2 → M1 → M2 → H3
   → F1 → F2 → F3
   → S1 → S2 → S3 → U2(gate)
   → P1 → F4 → P2 → M3 → P3 (benchmark gate)
```

Rationale: unify the model first (U1) so both arenas are built on it once; arenas + canvas engine next because every later feature lands inside them; insertion (L1) needs C1's exact-drop; design systems (B*) before the widget wave so new widgets are born with presets/animations; chrome and documents before forms (forms reuse canvases + conditions); sharing late (single user today, D5); production + benchmark last. Each phase is a shippable vertical slice; nothing blocks the owner from using the system between phases.

---

## Part 8 — Per-phase final checklist (template)

Copy into every phase's completion report:

```
[ ] Objective met; demo path documented (URL + steps)
[ ] No Hebrew outside he.ts (scan clean)
[ ] RGL only in editor adapter files (scan clean)
[ ] No raw RGL/x,y,w,h persisted; canonical schema only
[ ] No service-role client-side; routes protected; new inputs sanitized fail-closed
[ ] No new packages (or: package justified in plan §D-decision, owner-approved)
[ ] No new migrations (or: migration listed in Part 2.8 table, additive, RLS included)
[ ] Recursion: any new reference edge goes through containment-policy (+ assertions)
[ ] Public output: zero React-dependent behavior; JS-off degradation verified
[ ] Editor/public parity: same canonical render path (no forked renderers)
[ ] npx next typegen ✓  npx tsc --noEmit ✓  npm run build ✓
[ ] Full *.assertions.ts sweep ✓ (new assertions added for new pure logic)
[ ] PROJECT_STATE.md updated (concise) + SESSION_ARCHIVE.md entry
[ ] Owner QA notes / blocked items recorded honestly
```

---

## Part 9 — Chamama benchmark mapping (vision §23)

| chamama.netlify.app element | Mechanism in this plan |
|---|---|
| Sticky header w/ nav + mobile menu | H1 header unit + H2 menu |
| Hero w/ animated entrance | heading v2 + B1 background + B2 animation (M3 optional scenes) |
| Manifesto/content sections | existing widgets + W1 + presets |
| Projects grid + project pages | content engine + H3 listing widget + single template |
| Staff cards | cardsGrid + card units (exists) + W3 presets |
| Contact section + form | F1 form unit embedded |
| Footer | H1 footer unit |
| Anchors/scroll behavior | exists (anchorId) + B2 scroll animations |
| Exact visual fidelity | P3 acceptance gate |

---

*End of plan. The next prompt may ask to implement Phase U1; this document plus `PROJECT_STATE.md` is sufficient context to begin without redesigning the system.*
