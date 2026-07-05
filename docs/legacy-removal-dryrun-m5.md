# Milestone 5 / #16 — Legacy widget removal (D7): DRY-RUN

**Date:** 2026-06-15
**Status:** ◐ Dry-run complete (read-only). **Conversion + stored-layout rewrite NOT performed — awaiting owner
confirm.**

---

## Blast radius (read-only scan of stored layouts)

A text scan of every stored layout for `"type": "hero" | "cta" | "cards"`:

| Source | Total rows | hero | cta | cards | **Affected** |
|---|---|---|---|---|---|
| `pages` | 13 | 1 | 0 | 6 | **7** |
| `reusable_components` | 14 | 0 | 0 | 0 | **0** |

- **7 pages** would be rewritten; **0 components**.
- **`cta` is unused** anywhere → nothing to convert for it.
- The bulk is **`cards` (6 pages)**; **`hero` is 1 page**.

(The precise per-widget count comes from the pure `analyzeLegacyWidgets` at apply time; the table above is the
read-only text-scan blast radius.)

## Detection core (shipped, non-destructive)

`legacy-widget-analysis.ts` — pure `analyzeLegacyWidgets(sections)` (deep, incl. nested container panels /
cardsGrid cards) + `hasLegacyWidgets` + `mergeLegacyUsage`. Asserted 13×. This is read-only; it powers the dry-run
and will drive the precise apply-time selection.

## Proposed conversion (NOT yet applied)

- **`cards` → `cardsGrid`** (6 pages): the legacy `cards` widget (title / intro / columns / items[]) maps cleanly
  to the modern `cardsGrid` widget. Lowest risk.
- **`hero` → composition** (1 page): the `hero` widget (heading / subheading / ctaLabel+ctaHref / backgroundImage)
  becomes a section background image (`backgroundImage` + `backgroundOverlay` from `overlayOpacity`) plus
  `heading` + `text` + `button` widgets. This is **lossy on exact positioning** (one cell → several stacked
  widgets) and touches the section's background.
- **`cta`**: nothing (unused).

## Before applying — safety

The rewrite mutates `pages.layout` for 7 rows. Recommended before apply:
1. A reversible **per-row backup** of the affected `pages.layout` values (so the rewrite can be undone), OR rely on
   the owner-approved **Supabase squash point** as the rollback baseline.
2. Apply behind a single transaction; re-run the assertion sweep + a render smoke on the 7 pages.

**Next step requires explicit owner confirmation** to build + run the conversion (it rewrites stored layouts).
