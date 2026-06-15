# Star Rating Widget — Phase W2

**Phase:** W2 · **Date:** 2026-06-13 · **Status:** Complete.

New `rating` leaf widget — a star rating with **fractional fill** (incl. half-stars). Each star is an
inline SVG; the filled portion is an overlaid gold star clipped to the star's fill percentage, so any
fraction renders with **pure SVG/CSS, zero JS**. Accessible (`role="img"` + descriptive aria-label).

## Shipped
- **`rating-utils.ts`** (pure) — `MAX_RATING_STARS=10`, `clampRatingMax` [1,10] default 5,
  `clampRatingValue` (rounds to 0.5, clamps to max), `normalizeRatingProps`, `setRatingOption`
  (re-clamps value when max changes), `starFillPercent(index,value)`.
- **Schema** — `RatingWidgetProps { value?, max?, label?, showValue? }`; union + `WidgetPropsMap`.
- **Render** — `RatingWidget` (label + `max` stars with per-star clip-fill + optional `value / max`);
  `WidgetRenderer` case; `widgets.ts` registry; `WidgetPartialProps`. No factory/deep-clone (scalar
  props).
- **Authoring** — `RatingContentEditor` (label, value slider step-0.5, max number, showValue);
  palette **marketing** group + star icon; `SectionEditorPanel` label; `he.ts`.

### Validation
`rating.assertions.ts` (18): model (clamp max/value, normalize, setOption re-clamp, `starFillPercent`
full/half/empty), registry, render (label, star svgs, half-fill `width:50%`, value/max, `role=img`,
no `<script>`, no RGL, showValue hides visible span but keeps aria-label, custom max). Widget count
**42 → 43**. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL clean. **No migration, no package.**

## Deferred
Interactive (clickable) input rating — display-only here.
