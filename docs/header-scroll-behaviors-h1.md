# Header Scroll Behaviors — Phase H1

**Phase:** H1 (Master Implementation Plan Track H / vision §20) · **Date:** 2026-06-13
**Status:** **Complete (site-level).** The assignment-into-unit-settings UI, `/admin/site-layout`
removal, and locked editor slot previews remain in H1.

The assigned site header can now be **sticky** or **auto-hide** on scroll — the chamama-style header
behaviour — configured from the Design page, with **zero migration**.

## Config home (no migration)
Header behaviour is a **site-level** setting stored in the existing `site_settings.theme` jsonb under
a new additive `SiteTheme.chrome.headerBehavior`. This avoids the per-header-unit storage problem
(header units store only `GridSection[]`, no settings slot) and needs **no DB migration** — the theme
jsonb already accepts new keys, and the well-tested `normalizeSiteTheme` + `DEFAULT_THEME` were
extended additively (the `null → DEFAULT_THEME` parity assertion still holds because `DEFAULT_THEME`
gained the same `chrome` default). A per-header override is deferred to the assignment-in-settings
work.

## Shipped

- **Model (`src/lib/theme/header-behavior.ts`, pure)** — `HeaderBehavior = static | sticky |
  autoHide`; `normalizeHeaderBehavior` (default `static`); `resolveHeaderSlotStyle`
  (sticky/autoHide → `position: sticky; top: 0; z-index: 40`); `getHeaderSlotClassName`
  (autoHide → `vc-header-autohide`); `getHeaderSlotDataAttributes` (`data-header-behavior`);
  `headerBehaviorNeedsRuntime` (autoHide only).
- **Theme** — `SiteTheme.chrome: { headerBehavior }`; `DEFAULT_THEME.chrome.headerBehavior =
  "static"`; `normalizeSiteTheme` normalizes `chrome.headerBehavior`. Exported from `@/lib/theme`.
- **Render (`SiteLayoutComposition`)** — the header slot wrapper now carries the resolved
  `position:sticky` style, the `vc-header-autohide` class, and `data-header-behavior`. The composition
  injects `<script src="/runtime/header.js" defer>` **only** for `autoHide` (sticky is pure CSS,
  zero JS). Both public pages (`/preview/[slug]`, `/[routeBase]/[entrySlug]`) pass
  `theme.chrome.headerBehavior`. *(Imports `@/lib/theme/header-behavior` directly, not the theme
  index, so the renderer doesn't pull `next/font`.)*
- **Runtime (`public/runtime/header.js`, ~1KB dep-free IIFE)** — rAF-throttled scroll listener:
  hides the sticky header (`translateY(-100%)` via `vc-header-hidden`) when scrolling down past 80px,
  reveals it when scrolling up; always shows near the top. **Returns immediately under
  `prefers-reduced-motion`** (header stays static-sticky). JS-off ⇒ the header is still sticky (CSS).
- **Authoring** — `updateSiteHeaderBehavior` (reuses the `updateSiteThemeToken` jsonb-merge helper)
  + `POST /admin/design/chrome/header-behavior` + a `HeaderBehaviorEditor` `<select>` on the Design
  page (new "כותרת עליונה ותחתית" section).

### Validation
`header-behavior.assertions.ts` (25): model (normalize/style/class/data-attr/runtime-gate), theme
normalize integration (default static, accept valid, coerce invalid), and **SiteLayoutComposition
render** (sticky → position:sticky + data attr + NO runtime; autoHide → class + runtime; static →
none; no-header → no slot/runtime; undefined → static), runtime import-free, CSS present. tsc ✓,
build ✓, full sweep ✓ (theme `null→DEFAULT_THEME` parity still green), Hebrew/RGL scans clean. **No
migration, no package.**

## Deferred (rest of H1)
- **Per-header behaviour override** (vs. the site-level default) — pairs with the
  assignment-into-unit-settings storage work.
- **Restyle-on-scroll / shrink** header states (curated class swap) and **fixed** mode (needs a
  spacer to offset the pinned header) — `sticky`/`autoHide` cover the common cases first.
- Assignment-into-unit-settings UI + `/admin/site-layout` removal; locked editor slot previews.

## Next
Continue H1 (assignment-in-settings + locked previews) or H2 (menu/mega-menu, building on the H1
mobile-nav collapse + this runtime pattern).
