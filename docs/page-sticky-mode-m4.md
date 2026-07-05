# Milestone 4 / #15 — `page` sticky mode

**Date:** 2026-06-15
**Status:** ● Shipped. **No package, no migration.** Completes the sticky family (section + until + page).

---

## What shipped

A new `advanced.sticky.mode = "page"`: the widget pins **for the whole page** once it would scroll off, and
**never releases** (stays fixed to the bottom of the page). It's the page-spanning sticky that CSS alone can't do
(native `position: sticky` is always bounded by its grid container ≈ the section).

## How — reuse the `until` runtime, no sentinel

`page` is mechanically `until` with **no release sentinel**:
- **Model** [`design-style.ts`]: `"page"` added to `DesignStickyMode` / `DESIGN_STICKY_MODES`. The existing
  normalizer (mode-gated; `until` is the only special case) and validator (`untilId` required for `until`, rejected
  for every other mode) accept `page` with zero new branching.
- **Renderer** [`sticky-position.ts` + `SectionRenderer`]: like `until`, `page` emits **NO inline sticky CSS** (so
  **JS-off ⇒ plain flow**, the accepted degradation). New `getStickyPageDataAttributes` emits
  `data-sticky-page="1"` + `data-sticky-offset`; new `hasPageSticky` / `hasRuntimeSticky` fold into the runtime
  gate (`sectionsNeedStickyRuntime`), so `runtime/sticky.js` still loads only when a page/until widget exists.
- **Runtime** [`public/runtime/sticky.js`]: the selector now also matches `[data-sticky-page]`; a page cell has no
  `untilId`, so the existing release check (`sentinel` lookup → `Infinity` → never "reached") keeps it pinned for
  the whole page. Reduced-motion guard + placeholder/fixed mechanics are unchanged.
- **Authoring** [`WidgetAdvancedControls`]: the mode `<select>` auto-gains the `page` option
  (`DESIGN_STICKY_MODES.map`); a small `buildSticky(mode, offset)` helper makes the mode/offset handlers
  `page`-aware (section + page carry mode+offset; until adds the sentinel id). he label `stickyModes.page`.

## Verification

- `sticky-position.assertions.ts` — repointed the two "invalid mode" cases (they used `"page"` as the invalid
  example while it was deferred) to a genuinely unknown mode, and added a **page block** (13 checks): no inline
  CSS, `isStickyWidget`/`hasPageSticky`/`hasRuntimeSticky`, data attrs (`data-sticky-page` + offset; mutually
  exclusive with until attrs), normalize keeps mode+offset without untilId, validate accepts page / rejects untilId
  on page, runtime gate true for a page widget, runtime reads `data-sticky-page`.
- Full sweep **124 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Owner hand-check (visual)

The pin *visual* (a page-spanning fixed widget across scroll, the placeholder holding its place, reduced-motion
falling back to plain flow) is the owner hand-check — needs a browser + scroll.

## Milestone 4 status

- #12 E4 live thumbnails — still **gated on the `unit_snapshots` migration** (approval pending).
- #13 W3 preset rollout — ✅
- #14 modal/off-canvas + H2 — pending.
- #15 `page` sticky mode — ✅ this slice.
