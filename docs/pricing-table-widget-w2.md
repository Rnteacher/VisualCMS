# Pricing Table Widget — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-13
**Status:** **Complete.** New `pricing` leaf widget — a responsive row of pricing plans, **pure HTML + CSS**.

A new **pricing table** leaf widget renders a responsive row of pricing plans/tiers. Each plan has a
name, price, optional period/description, a bullet **feature list**, and an optional **CTA button**.
One plan can be marked **featured** (a highlighted card with a ring + "recommended" badge). It is
**pure HTML + CSS** — no client JS, no runtime, no external library.

> The plan originally pencilled pricing in as a `cardsGrid` preset; a dedicated leaf widget is far
> cleaner (bounded structured props, exclusive-featured logic, shared href policy) and matches the
> Alert/Stats widget pattern. The cardsGrid route is dropped.

## Design

- **Bounded structured props** (`pricing-utils.ts`): ≤ `MAX_PRICING_PLANS` (4) plans, each with
  ≤ `MAX_PRICING_FEATURES` (10) features; every plan gets a stable unique id (repaired on normalize).
- **Exclusive featured.** At most ONE plan is `featured` — `normalizePricingProps` keeps the first,
  and `updatePricingPlan({featured:true})` clears the flag on every other plan.
- **Editor round-trip.** `normalizeFeatures` PRESERVES empty feature rows (so "add row → type" works);
  the renderer skips blank features. (Mirrors how `stats` preserves empty items.)
- **Shared href safety.** The CTA reuses `wrapper-link.sanitizeHref` (relative/anchor/http(s)/mailto/
  tel only; `javascript:`/`data:`/`//`/backslash/control-bytes rejected). The button renders only
  when both a label and a safe href exist.
- **Theme-aware, zero JS.** Cards use CSS-var colours (`--cms-color-surface/border/primary`); the
  featured ring/badge/CTA use `--cms-color-primary`. Inline check-bullet SVG (no icon-allowlist
  growth). `GridPageRenderer` untouched — no runtime.

## Shipped

- **Model (`src/lib/grid-cms/pricing-utils.ts`, pure)** — `PRICING_COLUMNS`, `MAX_PRICING_PLANS=4`,
  `MAX_PRICING_FEATURES=10`, id-gen, `normalizePricingProps`, plan ops (add/remove/move/update +
  exclusive-featured), feature ops (add/update/remove), `setPricingOption`, `deepClonePricingProps`,
  `createDefaultPricingProps`, `getPricingColumnsClass`.
- **Schema** — `PricingPlan` / `PricingColumns` / `PricingWidgetProps`; `"pricing"` in the
  `WidgetType` union + `WidgetPropsMap`.
- **Registry / render** — `widgets.ts` entry (default 3 plans seeded via factory in `defaults.ts`);
  `PricingWidget` + `WidgetRenderer` case; deep-clone branch in `editor-utils.ts`.
- **Authoring** — `PricingContentEditor` (columns; per-plan name/price/period/description, feature
  add/remove, CTA label+href, featured checkbox, reorder/remove) wired into `WidgetPropsEditor`;
  palette **marketing** group + `WIDGET_ENTRIES` icon; `SectionEditorPanel` label.
- **i18n (`he.ts`)** — `widgetLabels.pricing`, hint, keywords, and the `widgetEditor.pricing` block
  (description, columns, plan/feature labels, CTA labels, featured label + `featuredBadge`).

### Validation
`pricing.assertions.ts` (31): normalize (id-repair, plan/feature caps, blank-feature preservation,
exclusive-featured, columns default/coerce), operations (add/remove/move/update, exclusive-featured,
feature add+update, setOption, deep-clone id-regen, columns class), registry/factory, render (names/
prices/features, featured badge via `he`, safe CTA, unsafe-CTA drop, RTL, **no `<script>`**, no raw
RGL, empty→nothing, render skips blank features). Widget count guard **38 → 39**. tsc ✓, build ✓,
full sweep ✓, Hebrew/RGL scans clean. **No migration, no package.**

## Deferred
- Per-plan custom accent / variant; annual-vs-monthly toggle (would need JS).
- Rich-text descriptions (currently plain) — pairs with Rich Text v2.

## Next
Track H assignment-in-settings, or the P3 chamama benchmark.
