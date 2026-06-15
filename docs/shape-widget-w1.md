# Shape Widget — Phase W1

**Phase:** W1 (Master Implementation Plan Track W) · **Date:** 2026-06-12
**Status:** **Shape leaf widget complete.** Other W1 items (Frame, Heading v2, Rich Text v2, Button v2, Image v2, Video unification, legacy removal) remain.

W1 is a multi-widget phase. This pass ships the **`shape`** leaf widget — a single
curated decorative SVG filled with a theme color token. SSR-only, **zero client JS**,
no arbitrary SVG/HTML, no links.

## Shipped

The standard leaf-widget integration (mirrors `badge`):

- **Schema** — `WidgetType += "shape"`; `ShapeKind` (8: blob/circle/square/triangle/
  wave/diagonal/ring/star), `ShapeTone` (primary/accent/muted/text), `ShapeWidgetProps`
  (`{ kind?, tone?, opacity? }`); `WidgetPropsByType.shape`.
- **Pure utils (`shape-utils.ts`)** — `SHAPE_KINDS`, `SHAPE_TONES`, `SHAPE_TONE_VAR`
  (tone → `var(--cms-color-*)` with safe fallback), `normalizeShapeProps` (unknown kind/
  tone → default; opacity clamped 0–100, rounded), `setShapeOptions`. 12 assertions.
- **Renderer (`ShapeWidget.tsx`)** — one inline `<svg>` per kind (curated path data on a
  0..100 viewBox), `preserveAspectRatio` `meet` for symmetric kinds / `none` for organic
  ones, token fill + opacity, `aria-hidden` (decorative). Wired into `WidgetRenderer`.
- **Registry (`widgets.ts`)** — default span 3×3, bounded constraints, `canAnimate: true`
  (B2 entrance animations apply), `canHaveBackground: false`.
- **Inspector (`ShapeContentEditor`)** — kind + tone selects + an opacity range. Wired in
  `WidgetPropsEditor`.
- **Palette (`EditorLeftSidebar`)** — a draggable tile in the "base" group.
- **Profiles** — **auto-derived**: `STANDARD_PALETTE_WIDGETS` is computed from the
  registry, so page/general profiles include `shape` with no manual edit; the
  exact-listed header/footer/hero/cta/card profiles are unaffected.
- **i18n (`he.ts`)** — label, description, search keywords, and the editor strings
  (kind/tone option names).
- **Count guard** — `palette-discoverability` widget count 32 → 33.

### Validation
tsc ✓ (caught + fixed the exhaustive `WIDGET_LABELS` map in `SectionEditorPanel`),
build ✓, all assertion suites ✓ (new `shape-utils` 12; the **palette-discoverability**
and **design-unit-profiles** suites act as a completeness oracle — they pass, confirming
palette/group/keyword/registry/profile wiring), Hebrew/RGL/package/migration scans clean.
**No migration, no package, no client JS.**

**Live browser QA (authenticated):** the editor renders with the new "צורה" tile present
and draggable in the palette (no runtime error); the renderer's blob path computes a valid
95×88 bounding box within the 100×100 viewBox, fill resolves to the primary token
(`rgb(79,70,229)` fallback) with honoured `fill-opacity` — the SVG draws correctly in the
real DOM. (Placing it via drag is left for manual check — HTML5 drag isn't tooling-reproducible.)

## Remaining W1 (not started here)
Frame container (ContainerPanel-based, skins), Heading v2 (subtitle/two-tone/decoration +
`runtime/textfx.js`), Rich Text v2, Button v2 (frame==button, hover presets), Image v2,
Video unification (merge `embed`→`video`), legacy `hero`/`cta`/`cards` converters + removal.
Each is its own focused pass.

## Next
Continue W1 (e.g. an additive widget v2) or proceed per the recommended order to
**W3 (preset/skin rollout, partial)** / **B3 (visibility conditions)**.
