# Flip Card Widget — Phase W2

**Phase:** W2 · **Date:** 2026-06-13 · **Status:** Complete.

New `flipCard` leaf widget — a two-faced card that flips on hover / keyboard focus via a **pure CSS 3D
transform**. ZERO client JS; `tabIndex={0}` + `:focus-within` make it keyboard- and touch-flippable;
reduced-motion = instant flip.

## Shipped
- **`flipcard-utils.ts`** (pure) — `clampFlipHeight` [120,800] default 220, `normalizeFlipCardProps`,
  `setFlipCardOption`.
- **Schema** — `FlipCardWidgetProps { frontHeading?, frontText?, backHeading?, backText?, height? }`;
  union + `WidgetPropsMap`.
- **Render** — `FlipCardWidget` (front/back faces); `WidgetRenderer` case; registry;
  `WidgetPartialProps`. **CSS** in globals.css (`.vc-flip*` 3D flip + reduced-motion guard).
- **Authoring** — `FlipCardContentEditor` (front/back heading+text, height slider); palette
  **interactive** group + icon; `SectionEditorPanel` label; `he.ts`.

### Validation
`flipcard.assertions.ts` (12): model (clamp/normalize/setOption), registry, render (both faces +
content, height, tabindex, RTL, no `<script>`, no RGL), CSS present. Widget count **44 → 45**.
tsc ✓, build ✓, full sweep ✓, Hebrew/RGL clean. **No migration, no package.**

## Deferred
Per-face background image/colour; click-to-flip on touch (hover/focus covers it today).
