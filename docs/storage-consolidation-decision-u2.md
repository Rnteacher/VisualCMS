# Phase U2 — Storage consolidation decision (gate)

**Date:** 2026-06-14
**Status:** ✅ Decision recorded. **No code in this phase** (docs-only gate).
**Decision: KEEP THE SPLIT for now — consolidate at a defined trigger (see below).**

---

## The question

Should the three design-unit tables — `pages`, `reusable_components`, `section_patterns` — be consolidated
into one `design_units` table (one migration, data copy, view-based compatibility), or kept split
permanently? The gate exists because versioning, snapshots, ownership, sharing, and locking can multiply
per-table logic. The plan's *default expectation* was that Track S would justify consolidation.

This doc evaluates it now that Track S (S1 ownership, S2 sharing, S3 locking) is actually built, so the
duplication is concrete rather than hypothetical.

## Evidence gathered

### The three tables have genuinely different shapes

| | `pages` | `reusable_components` | `section_patterns` |
|---|---|---|---|
| Body column | `layout` = `{version, sections}` (object) | `layout_json` = `sections[]` (array) | `section_json` = `sections[]` (array) |
| Routing | `slug`, `page_kind`, `seo_*`, `published_at`, `theme_id`, unique `(site_id, slug)` | — | — |
| Versioning | — | `version` | — |
| Ordering / thumb | — | — | `sort_order`, `thumbnail_media_asset_id` |
| Status | `draft/published/archived` | `draft/published/archived` | `is_archived` boolean |
| Insertion semantics | destination (`none`) | sealed reference (`link`) | editable clone (`copy`) |

A single table would need many nullable columns + a `kind` discriminator, and would **lose per-kind
constraints** (e.g. `pages` needs unique `(site_id, slug)`; patterns have no slug; the body-shape CHECK
differs object-vs-array).

### The duplication is real but currently *small*

- **RLS**: 5 public-read policies × 3 tables = 15 today. Per-unit sharing/owner policies would triple
  similarly **if** units became owner-scoped at the row level.
- **Polymorphic refs** (the strongest signal): S2 `unit_shares` and S3 `edit_locks` both key units by
  `(unit_kind, unit_id)` with **no foreign key** (you can't FK three tables). Consolidation would turn
  these into real FKs with cascade integrity.
- **BUT** — two big mitigations already exist:
  1. **U1 already unified the application layer.** `listDesignUnits()` is a facade and `DesignUnitListItem`
     is a single UI model; nothing above the DAL sees three tables. The split does **not** leak into the
     product.
  2. **Ownership is site-inherited, not per-unit.** S1 put `owner_id` on `sites`; units inherit it via
     `site_id`. So Track S did **not** add owner/sharing columns to the three unit tables — the feared
     "five duplicated policies" has **not** materialised yet. Sharing/locking added *separate* polymorphic
     tables, not per-unit columns.

### Cost / risk of consolidating now

- Touches the **most core tables** in the system (pages especially) mid-build, before P1/P3.
- Requires rewriting **every** unit query + a view-based compatibility shim, and re-testing the whole
  editor/render/listing path.
- High blast radius for a benefit that is, today, two missing FKs and a not-yet-tripled RLS surface.

## Decision

**Keep the three tables split for now.** The pain consolidation would solve is currently modest and the
two mitigations (app-layer unification + site-inherited ownership) hold. Consolidating the most core
tables mid-build, ahead of P1/P3, is not justified by two polymorphic refs that work correctly today.

### Consolidation trigger (re-open this gate when ANY holds)

Consolidate into `design_units` when the split's cost actually spikes — i.e. the first time we would
otherwise:

1. **Add per-unit `owner_id` + sharing/visibility columns to all three tables** (when owner-gating goes
   row-level rather than site-inherited — the deferred S1/S2 flip). One table + one policy set then
   clearly beats three.
2. **Need referential integrity on the polymorphic refs** — e.g. orphaned `unit_shares`/`edit_locks`
   rows after unit deletion become a correctness problem rather than a harmless sweep.
3. **Add unit versioning/snapshots (E4 thumbnails, history)** that would duplicate snapshot logic across
   three tables.

Until a trigger fires, the **polymorphic `(unit_kind, unit_id)` pattern + U1 app-layer facade** is the
sanctioned approach. New cross-unit features should follow it (a separate polymorphic table keyed by
`(unit_kind, unit_id)`), not add per-unit columns to the three tables.

### Interim guardrails (no migration)

- Keep all unit access behind the U1 facade (`listDesignUnits` / `DesignUnitListItem`); do not let the
  three-table split leak into new UI.
- New polymorphic unit-ref tables reuse the exact `unit_kind ∈ (page|component|pattern)` vocabulary
  already used by `unit_shares` and `edit_locks` (consistency makes the eventual consolidation a
  mechanical FK swap).
- Add a periodic/just-in-time sweep for orphaned `unit_shares`/`edit_locks` rows (cheap; covers the
  missing-FK gap until trigger #2).

## Consequences

- **No migration, no code, no package** in this phase.
- The eventual consolidation, when triggered, is a single additive migration (`design_units` + data copy
  + compatibility views) plus the FK swap on the polymorphic tables — easier *because* the app layer and
  the unit-ref vocabulary are already unified.
- This is a **reversible recommendation**: the owner can elect to consolidate immediately instead; this
  doc records the rationale either way.
