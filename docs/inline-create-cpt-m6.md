# Milestone 6 / #21 — Inline create-CPT (L1)

**Date:** 2026-06-15
**Status:** ● Shipped (inline create-CPT). **No package, no migration.**

---

## What shipped

Authors can now **create a content type without leaving the editor**. The listing widget's content-type binding
(a free-text `contentTypeKey`) gains a **"+ new content type"** inline form: enter a name (and optionally a key),
create, and the listing immediately binds to the new type's key.

## Design — asserted core + existing endpoint, zero new infra

- **Pure core** [`content-engine/helpers.ts` → `prepareNewContentType(key, label)`]: trims/validates the label,
  derives the key from an explicit key or falls back to the label, normalises it (`normalizeContentKey`) and
  validates it (`isValidContentKey`) — returning a ready `{ key, label }` payload or a stable error
  (`invalid_key` / `invalid_label`). An explicit-but-invalid key is rejected (not silently changed). This is the
  SAME normalisation/validation the server applies, so the client check matches the server outcome.
- **Reuses the existing endpoint**: POSTs to `/admin/content-engine/types` (the existing `createContentType` DAL,
  which **upserts on `(site_id, key)`** — so re-creating a key updates rather than duplicates). No new route, DAL,
  table, or migration.
- **Thin shell** [`InlineCreateContentType.tsx`]: a compact toggle → inline form (label + key + errors), POSTs,
  and reports the created key via `onCreated`. Wired into `ListingContentEditor` to set `contentTypeKey` on
  success. Owner-verified UI.

## Verification

- `content-engine/helpers.assertions.ts` extended (7 cases): explicit key+label; key derived from label when
  blank; messy input normalised; blank label → `invalid_label`; explicit invalid key (leading digit) → `invalid_key`
  (not silently changed); unusable key after normalisation → `invalid_key`; trim/lowercase. (Switched the new
  checks to a deep-equality `assert` since the file's `assertEquals` is reference-equality.)
- Full sweep **126 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Owner hand-check

Creating a type from the listing editor and seeing it bind needs the editor + DB in a browser.

## Note on #21's "nested-instance hosting"

The other half of #21 — hosting an editable LOCAL COPY of a component as a nested instance — already exists via
the Alt-drop path (`onDropComponentCopy`, shipped earlier). So #21 is functionally complete; the inline
create-CPT was the missing piece.

## Milestone 6 status
- #20 split-mode editor — ✅
- #21 inline create-CPT (+ nested-instance hosting already present) — ✅ this slice.
- #22 M3 keyframe timeline — pending (carries renderer-injection design risk; worth a word before starting).
