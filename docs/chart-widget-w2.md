# Chart Widget — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-12
**Status:** **Chart widget complete — all 5 types (bar / line / area / pie / donut), single series.** Multi-series, table-reference data, and the rest of W2 (Carousel, Countdown/Alert/Pricing) remain.

A new `chart` leaf widget — a single-series chart drawn as in-house SSR SVG from a pure
geometry function. **Zero client JS, no external chart library**, theme-token colors. Per D3
("in-house SVG generation server-side, pure function data→SVG, fully assertable").

## Shipped

- **Schema** — `WidgetType += "chart"`; `ChartType` (bar/line), `ChartTone` (primary/accent/
  muted), `ChartPoint {label,value}`, `ChartWidgetProps {type?,tone?,points?,showValues?}`.
- **Pure geometry (`chart-utils.ts`)** — `normalizeChartProps` (clamp ≤16 points, drop
  non-finite values, negatives→0); **Cartesian** `computeChartGeometry` → bar rects + line
  points + path (heights ∝ value/max, **max floored at 1** so all-zero is flat not NaN) +
  `computeAreaPath` (line closed to the baseline); **polar** `computePieGeometry(points, {size,
  donut})` → slices (angle ∝ value/total from 12 o'clock clockwise; large-arc flag; donut =
  annular two-arc path; palette-cycled colors); `CHART_TONE_VAR` + a curated `CHART_PALETTE`
  (theme CSS vars); `rowsToChartPoints` / `chartPointsToText` for the editor. **39 assertions**
  (normalize, proportional heights, area path, pie percents/large-arc/donut-two-arcs/zero
  handling/palette-cycle, rows↔points round-trip).
- **Renderer (`ChartWidget.tsx`)** — SSR `<svg role="img">` with an accessible summary. Cartesian
  (bar/line/area): bars (`<rect>`) / line (`<path>` + dots) / area (translucent fill under the
  line) + baseline + axis + optional value labels + x-axis labels. Polar (pie/donut): slice
  `<path>`s with a `<title>` (`label: value (pct%)`). Theme-token fill/stroke; empty placeholder.
- **Registry / palette / inspector** — registry entry (6×4 default, sample data,
  `canHaveBackground:true`); palette tile in the "structure" group; `ChartContentEditor`
  (type + tone selects, show-values toggle, and a `label,value` data textarea that **reuses
  `parseCsv`** from the Table CSV work → `rowsToChartPoints`). Profiles **auto-derived** via the
  registry-computed `STANDARD_PALETTE_WIDGETS`. Count guard 33→34.
- **i18n** — label, description, search keywords, editor strings.

### Validation
tsc ✓ (caught + fixed the exhaustive `WIDGET_LABELS` map), build ✓, all assertion suites ✓
(new `chart-utils` 23; the **palette-discoverability + design-unit-profiles** suites pass →
complete wiring oracle), Hebrew/RGL/package/migration scans clean. **No migration, no package,
no client JS.**

**Live browser QA:** computed geometry draws correctly in the real DOM — **bar**: heights
`[80, 140, 60, 110]` for values `[8, 14, 6, 11]` exactly proportional (max fills the full 140px
plot); **pie** (values 1/1/2 → 25/25/50%): 3 slices with visible area, the 50%/180° slice a
full-height semicircle (88×176 bbox); fills resolve to theme tokens. (Placing via drag + the
editor data textarea are left for manual check.)

## Deferred
Multi-series; data from a table-widget reference or CSV file import; CSS draw-in animation. And
the rest of W2: Carousel (`runtime/carousel.js`), Countdown/Alert/Pricing presets.

## Next
Continue W2 (Carousel, or more chart types) or another track.
