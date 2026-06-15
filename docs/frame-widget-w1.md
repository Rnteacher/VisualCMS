# Frame Widget — Phase W1

**Phase:** W1 (Master Implementation Plan Track W) · **Date:** 2026-06-13
**Status:** **Frame container widget complete.** Heading v2, Rich Text v2, Button v2, Image v2,
Video unification, and legacy removal remain in W1.

A new `frame` Container Widget: a **single decorative panel** wrapped in a curated skin. It is the
plan's W1 "Frame widget (new container): single-panel container reusing the ContainerPanel
machinery … with background/border/shadow/preset skins". It reuses the **entire** existing
container model (the same one tabs/accordion/carousel use), forced to exactly one panel, and adds a
curated, sanitization-safe skin layer.

## Shipped

- **Schema** — `WidgetType += "frame"`; `FrameWidgetProps { panels: ContainerPanel[], variant? }`;
  `FrameVariant = "subtle" | "elevated" | "outline" | "brutalist" | "glass"`.
- **Pure model (`container-widgets.ts`)** — `frame` added to `CONTAINER_WIDGET_TYPES` and the
  leaf-only nested allowlist; `normalizeFrameProps` (**forces a single panel** via
  `normalizeContainerPanels(...).slice(0,1)`, falls back to the default skin for unknown variants),
  `createDefaultFrameProps`, `setFrameVariant`, and a `deepCloneContainerWidgetProps("frame", …)`
  case (fresh ids, preserves variant). Nested-widget editing uses the existing generic `WithPanels`
  ops — **no new nested logic**.
- **Recursion (`containment-policy.ts`)** — `frame` added to `CONTAINER_WIDGET_TYPES_POLICY` and
  `RECURSIVE_WIDGET_TYPES`; **both** edge collectors descend into the frame's `panels[].sections`
  exactly like the other containers. Slides only allow leaf widgets (shared allowlist); the renderer
  is also depth-guarded.
- **Skins (`globals.css`)** — `.vc-frame` base + five curated variants as **platform CSS classes**,
  theme-token aware (`--vc-surface/--vc-fg/--vc-border/--vc-accent` with safe fallbacks):
  `subtle` (tinted card), `elevated` (shadow), `outline` (accent border), `brutalist` (hard offset
  shadow), `glass` (`backdrop-filter` blur). **No arbitrary CSS reaches the DB** — `variant` is an
  allowlisted token; the renderer only emits `vc-frame vc-frame-<variant>`.
- **Renderer (`FrameWidget.tsx`)** — pure HTML + CSS, **zero JS**: wraps the single panel's sections
  (rendered through the shared `SectionRenderer`, depth 1) in the skin class + a
  `data-frame-variant` attribute. Empty-panel guard.
- **Editor** — `FrameContentEditor` (skin-variant `<select>` + "edit content" → focused nested
  editor) wired through `WidgetPropsEditor`; the nested-editing dispatcher in
  `DesignUnitVisualEditor` treats frame like tabs/accordion (single-panel, generic ops);
  duplicate-on-canvas uses the container deep-clone; media collection descends the frame panel.
  Palette tile in the **interactive** group. The canvas previews via the real `WidgetRenderer` (the
  skinned static frame).
- **i18n** — label, description, search keywords, editor strings + variant labels.

### Validation
container-widgets assertions **+~17** (container-type membership, shared allowlist, single-panel
default + forced normalization, variant allowlist/fallback, `setFrameVariant`, deep-clone
id-freshness + variant preservation, skin-class SSR markup, `data-frame-variant`, recursion edges
incl. nested-panel descent, every variant present in globals.css). Count guard 36→**37**; profiles
auto-derived. tsc ✓, build ✓, full assertion sweep ✓, Hebrew/RGL scans clean (RGL still only in
`GridVisualSectionEditor`). **No migration, no package.**

## Deferred
- **Comic / Excalidraw hand-drawn** skin (needs a curated SVG filter / border-image — a later skin
  pass), corner-badge and other W3 preset variants.
- Background/gradient controls on the frame itself beyond the curated skins (the Design tab's
  widget background already applies to the frame wrapper).
- Wrapper-link (`advanced.wrapperLink`) on the frame.

## Next
Remaining W1: Heading v2, Rich Text v2, Button v2, Image v2, Video unification, legacy widget
removal. The Frame skin layer is also the seed for the **W3 preset/skin system**.
