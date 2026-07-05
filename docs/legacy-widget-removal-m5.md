# Milestone 5 / #16 — Legacy widget removal (D7): FULL CODE REMOVAL

**Date:** 2026-06-16
**Status:** ● Complete. **No package, no migration.** Owner chose **full code removal** (the stored pages are
disposable tryouts, so no data migration/backup was needed).

---

## What was removed

The three legacy monolithic widgets — **`hero`, `cta`, `cards`** — are gone from the codebase entirely:

- **Schema**: removed from the `WidgetType` union + `WidgetPropsByType`; deleted `HeroWidgetProps`,
  `CtaWidgetProps`, `CardsWidgetProps`, `CardsWidgetItem`.
- **Renderers/editors**: deleted `HeroWidget.tsx`, `CtaWidget.tsx`, `CardsWidget.tsx` and their inspector editors
  `HeroContentEditor`, `CtaContentEditor`, `CardsContentEditor`; removed their dispatch cases + imports from
  `WidgetRenderer` and `WidgetPropsEditor`.
- **Registry/defaults/palette**: removed the entries from `widgetRegistry`, the palette (`EditorLeftSidebar`,
  `FROZEN_WIDGET_TYPES` now `[]`), the section-editor label maps, the design-controls style sets, the
  section-dock mini previews, and `media-asset-ids` extraction.
- **Type-driven sweep**: removing the union members surfaced every real reference via `tsc` (filtering out the
  unrelated unit-*kinds* `hero`/`cta`/`card`, `cardsGrid`, and `ctaLabel`/style tokens), which were then fixed
  across ~20 source + assertion files.

## Graceful degradation (disposable data)

The throwaway pages that still reference these widgets don't crash: `WidgetRenderer`'s `default` case returns
`null`, so a removed widget simply renders nothing. (`cardsGrid` — the modern container — is unaffected.)

## Detection helper retained

`legacy-widget-analysis.ts` (the dry-run's pure detector: `analyzeLegacyWidgets` deep scan + `mergeLegacyUsage`,
asserted 13×) is kept — it's still useful for spotting any leftover legacy widgets in stored data. The earlier
**dry-run report** (`legacy-removal-dryrun-m5.md`, 7 pages affected) is now historical; no conversion was run
(full removal instead).

## Verification

- All legacy-widget assertions updated (registered-guards, palette loops, media fixtures, source-file checks,
  widget-count guards 45→42) — the suites now assert the widgets are GONE rather than frozen.
- Full sweep **130 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · RGL scan clean · Hebrew scan =
  `he.ts` only · no package/migration.
- Unused `he.ts` legacy strings (widgetLabels/legacyHints/descriptions for hero/cta/cards) were intentionally
  LEFT (some assertions still reference their existence; harmless dead strings).

## Milestone 5 status
- #16 legacy widget removal — ✅ (full code removal).
- #17 D6 scoped custom CSS — ✅.
- #18 grid density 12→24 — pending (rescales stored layouts; data disposable, so low-risk now).
- #19 listing-template kind + per-page OG image — pending (small additive; OG field may want a migration).
