# Phase 6AN Recovery Notes

Date: 2026-05-31

## Root Cause

The editor crash was caused by malformed persisted layout JSON from an attempted Phase 6AN card-pattern insertion. Two inserted page sections were missing the required `layouts` object, so `GridVisualSectionEditor` crashed while reading `section.layouts[activeBreakpoint]`.

Malformed page sections found:

- `home-draft` (`297536a9-8411-4e67-9227-4e11965c3efb`): section index 7, id `nulcxe46`, cards widget `a0gujlst`, missing `layouts`.
- `about` (`908ce6a5-1a65-4a52-8676-3ac08ba83e4a`): section index 1, id `7uyhksgb`, cards widget `28lh3y3i`, missing `layouts`.

The attempted Phase 6AN also left duplicate active card patterns, several with missing `layouts`. Two older QA patterns were also active and did not satisfy the current all-breakpoints layout invariant.

## Backup

Before repair, the target page rows and active section patterns were exported to:

- `tmp/layout-backup-before-6an-repair.json`

This file is intentionally temporary and should not be committed.

## Repair Applied

The safest recovery path was rollback of inserted Phase 6AN card sections, not repair of the attempted cards work.

Removed from `pages.layout.sections`:

- `home-draft`: `ef2wtxii` (valid cards section) and `nulcxe46` (malformed cards section). Section count restored from 8 to 6.
- `about`: `7uyhksgb` (malformed cards section) and `apxh8nlc` (valid cards section). Section count restored from 9 to 7.

Archived, not deleted, from `section_patterns`:

- `4b192c20-180f-4c7b-bfc1-07f9d8ba61dd` - QA Hero Pattern
- `71e66b32-7a4d-4eab-8e04-5c33530deb26` - QA Button Pattern
- `c5e4e531-f3ba-418a-897c-de7592000b9b` - cards pattern
- `9c08618d-59df-46aa-8fc4-cdc7508357ef` - cards pattern
- `540754f7-8c85-4134-811c-fd4026025cca` - cards pattern
- `01419159-97a4-475e-863b-af78a2a052d9` - malformed cards pattern
- `b9466b4c-5834-47a1-9ca1-2cefa6ce5584` - malformed cards pattern
- `7bf506dd-6172-4ceb-9c3b-64d28f02edc2` - malformed cards pattern
- `dfc3ce0d-3ee6-443a-9a1c-ad1a668071c4` - malformed cards pattern

After repair, a validator over `home-draft`, `about`, and all active section patterns reported no malformed sections.

## Code Guard

`GridVisualSectionEditor` now has a narrow editor-boundary guard for missing or incomplete breakpoint layouts. It logs a console diagnostic and renders empty placement arrays instead of crashing. This is not a data normalizer and does not make malformed persisted JSON valid.

## Avoiding Repeat

Future DB scripts that write page sections or section patterns must validate every section before update:

- `id` is a string.
- `type` is `gridSection`.
- `settings` is an object.
- `widgets` is an array.
- `layouts.desktop`, `layouts.tablet`, and `layouts.mobile` are arrays.
- Placements use only `{ widgetId, col, row, colSpan, rowSpan }`.
- No persisted placement contains raw RGL fields `{ x, y, w, h }`.
- Every placement `widgetId` points to a widget in the same section.
