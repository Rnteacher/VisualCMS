# Carousel Widget — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-13
**Status:** **Carousel container widget complete.** Alert/Pricing presets remain in W2.

A new `carousel` Container Widget: slides that the visitor pages through. It reuses the
**entire** existing container-widget model (the same one tabs/accordion use) — so it inherits
the nested-canvas editing UX, the recursion guard, and the deep-clone/duplicate path for free —
but its **public renderer is the first container with zero React**: pure HTML + CSS scroll-snap,
enhanced by a framework-free `runtime/carousel.js`.

## Shipped

- **Schema** — `WidgetType += "carousel"`; `CarouselWidgetProps { panels: ContainerPanel[],
  activePanelId?, autoplay?, autoplaySeconds?, loop? }`. Slides are plain `ContainerPanel`s, so
  every nested-layout helper already understands them.
- **Pure model (`container-widgets.ts`)** — `carousel` added to `CONTAINER_WIDGET_TYPES` and the
  leaf-only nested allowlist; `normalizeCarouselProps` (repairs slides via the shared
  `normalizeContainerPanels`, resolves `activePanelId`, clamps `autoplaySeconds` 2–30, coerces
  flags), `createDefaultCarouselProps` (2 starter slides, loop on), slide ops
  (`addCarouselSlide`/`remove`/`rename`/`duplicate`/`reorder`/`setCarouselActiveSlide`/
  `setCarouselOptions`), and a `deepCloneContainerWidgetProps("carousel", …)` case (regenerates
  every panel/section/widget id, preserves autoplay/loop). Nested-widget operations are the
  existing generic `WithPanels` ops — **no new nested logic**.
- **Recursion (`containment-policy.ts`)** — `carousel` added to `CONTAINER_WIDGET_TYPES_POLICY`
  and `RECURSIVE_WIDGET_TYPES`; **both** edge collectors descend into carousel `panels[].sections`
  exactly like tabs/accordion, so the recursion graph and reference-id collection see nested
  carousel content. Slides only allow leaf widgets (shared allowlist) → no componentInstance, no
  nested containers; the renderer is also depth-guarded.
- **Renderer (`CarouselWidget.tsx`)** — **pure HTML + CSS, zero React island** (unlike Tabs'
  `TabsClient`). A `[data-carousel]` section wraps a `[data-carousel-track]` scroll-snap strip;
  each slide is a `[data-carousel-slide]` rendered through the SAME `SectionRenderer` (depth 1).
  With JS off, every slide is reachable by horizontal scroll/swipe. Prev/next buttons and dots are
  rendered **`hidden`** at SSR (no inert controls) and revealed by the runtime. RTL track.
- **Runtime (`public/runtime/carousel.js`, ~2.5KB dep-free IIFE)** — reveals the controls; wires
  prev/next/dots to `scrollIntoView` the target slide (**RTL-safe** — no signed scroll math); keeps
  the active dot in sync with manual scroll via an IntersectionObserver rooted on the track;
  optional autoplay (`data-carousel-autoplay` + `data-carousel-interval`) that pauses on
  hover/focus and is skipped under `prefers-reduced-motion`. Loop honored via `data-carousel-loop`.
- **Conditional load** — `GridPageRenderer` injects `runtime/carousel.js` only when a carousel is
  present (deep scan via the shared `collectContainmentEdgesFromSections`). Pages without one ship
  zero carousel JS.
- **Editor** — `CarouselContentEditor` (slide list with title/edit-content/duplicate/reorder/delete
  + autoplay/interval/loop) wired through `WidgetPropsEditor`; the nested-editing dispatcher in
  `DesignUnitVisualEditor` treats carousel like tabs/accordion (generic `WithPanels` ops);
  duplicate-on-canvas uses the container deep-clone (`isContainerWidgetType` now true for carousel);
  media collection descends carousel slides. On the canvas the carousel renders via the real
  `WidgetRenderer` (a static scroll strip). Palette tile in the **interactive** group.
- **i18n** — label, description, search keywords, full editor strings + public ARIA labels.

### Validation
container-widgets assertions **+22** (container-type membership, shared allowlist, defaults,
normalize clamp/coerce/repair, slide ops + caps, deep-clone id-freshness + field preservation,
zero-React progressive SSR markup, controls-hidden-at-rest, recursion edges incl. nested-panel
descent, runtime import/RGL-free). Count guard 35→**36**; profiles auto-derived. tsc ✓, build ✓,
full assertion sweep ✓, Hebrew/RGL scans clean (RGL still only in `GridVisualSectionEditor`).
**No migration, no package.**

## Deferred
- **Linked-card slides** (the `ContainerSlot` dual-mode generalization shared with cardsGrid) — MVP
  slides are nested ContainerPanels only.
- A dedicated editor preview (like `EditorTabsPreview`) with in-canvas slide switching — the
  carousel currently edits via the slide list + nested editor and previews via the real renderer.
- Per-slide transition animations, vertical orientation, thumbnails strip.

## Next
Remaining W2: **Alert / Pricing** preset compositions (await the Frame widget / cardsGrid presets
from W1/W3).
