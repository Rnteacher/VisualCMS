# Mobile Nav Collapse — Phase H1

**Phase:** H1 (Master Implementation Plan Track H / vision §20 — "mobile menu collapse for nav") ·
**Date:** 2026-06-13
**Status:** **Complete.** The rest of H1 (assignment-in-settings, locked editor previews, header
scroll behaviors) is not started — see the H1 marker for why (header behaviors need a settings home).

The `nav` widget rendered a flat horizontal link list that overflows on small screens. It now
collapses to a hamburger menu on mobile — with **zero JavaScript**.

## Shipped

- **Renderer (`NavWidget`)** — links now render in two CSS-toggled forms inside the nav bar:
  - **Desktop**: an inline `<ul class="hidden … md:flex">` (the original layout).
  - **Mobile**: a **native `<details data-nav-mobile class="md:hidden">` drawer** whose `<summary>`
    is a hamburger button (lucide `menu` icon, `aria-label` from `he.ts`) and whose `<ul>` is an
    absolutely-positioned dropdown of the same links.
  The default disclosure triangle is hidden (`[&::-webkit-details-marker]:hidden` + `list-none`).
- **Zero JS, accessible, progressive** — `<details>`/`<summary>` is the native disclosure widget:
  it toggles, is keyboard-focusable, and announces expanded/collapsed state without any script. With
  JavaScript disabled the menu still opens. This matches the project's "native semantics first"
  principle already used by the accordion widget.
- **No schema change** — the collapse is automatic responsive behavior; `NavWidgetProps` is
  unchanged. Hrefs still pass through the existing `safeHref` allowlist.
- **i18n** — `nav.menuLabel` ("תפריט") for the hamburger button.

### Validation
`nav-mobile-menu.assertions.ts` (19): `<nav>` landmark, desktop `hidden md:flex` list, native
`<details data-nav-mobile md:hidden>` drawer with a `<summary>` + icon + aria-label, links present in
**both** lists, **no `<script>`** (native disclosure), href safety (`javascript:`→`#`, relative
preserved), empty/blank-link/title-only cases, RGL-free. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL
scans clean. **No migration, no package.**

## Deferred (rest of H1)
- **Assignment-into-unit-settings UI** + making `/admin/site-layout` read-only then removing it.
- **Locked slot previews** of the assigned header/footer around the page editor canvas (X5.6B).
- **Header scroll behaviors** (fixed / sticky / auto-hide / restyle-on-scroll + `runtime/header.js`):
  these need a **config home** for the per-header behaviour. Header units currently store only
  `GridSection[]` (no settings slot), so this pairs with the settings-surface work (or a small
  justified migration) — deferred rather than hack storage.
- **Logo + slogan** widgets bound to branding tokens.
- **Mega menu / off-canvas drawer** with unit-panel references → **H2** (`runtime/menu.js`); the
  native `<details>` collapse here is the zero-JS baseline that H2 can progressively enhance.

## Next
H2 (menu/mega-menu) builds on this; or return to H1's assignment-in-settings + header behaviors once
a header-settings home is decided.
