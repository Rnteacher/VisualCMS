# Nav Dropdowns & Mega-Menu — Phase H2

**Phase:** H2 (Master Implementation Plan Track H / vision §20) · **Date:** 2026-06-13
**Status:** **Complete.** One-level dropdowns + mega-menu on the `nav` widget, **zero client JS**.

Top-level nav links can now open a **dropdown** of child links, and a parent can opt into a
multi-column **mega-menu** panel. Both the H1 mobile drawer and these H2 dropdowns are built on the
same native `<details>`/`<summary>` disclosure — so the entire `nav` widget still ships **no
JavaScript** and works with scripting off.

## Design

- **One level deep.** A link carries an optional flat `children` array of leaf sub-links (no further
  nesting). This keeps both the markup and the inspector flat and predictable.
- **Native disclosure, zero JS.** Desktop dropdowns are a `<details class="vc-nav-dropdown">` with a
  `<summary>` (label + chevron) and an absolutely-positioned panel. The mobile drawer nests the same
  `<details>` as an indented sub-list. No runtime gate is needed (unlike animation/conditions/header).
- **Mega flag.** `mega: true` on a parent lays its children in a responsive multi-column grid panel
  (`grid-cols-2 sm:grid-cols-3`) instead of a single column.
- **Href safety centralised.** `sanitizeNavHref` (in `nav-utils.ts`) is the single policy shared by
  every rendered link — top-level, dropdown child, desktop and mobile. It accepts relative/anchor/
  `http(s)`/`mailto`/`tel` and rejects `javascript:`, `data:`, protocol-relative `//`, backslashes,
  and control bytes, falling back to `#`.

## Shipped

- **Model (`src/lib/grid-cms/nav-utils.ts`, pure)** — `NavLink` / `NavSubLink` types;
  `MAX_NAV_LINKS = 6`, `MAX_NAV_CHILDREN = 8`; `sanitizeNavHref`; `normalizeNavLink` /
  `normalizeNavLinks` (trim, drop blank-label links/children, cap children, clear `mega`/`children`
  when empty); `navLinkHasChildren`; `navHasDropdowns`.
- **Schema** — `NavWidgetProps.links[]` extended additively with optional
  `children?: { label; href }[]` and `mega?: boolean`. Flat link lists remain valid (back-compat).
- **Render (`NavWidget.tsx`)** — desktop list renders each link as a plain `<a>` (leaf) or a
  `<details>` dropdown (parent); the mobile drawer mirrors this with an indented nested list. A
  shared `LeafLink` applies `sanitizeNavHref`. The chevron rotates on open via CSS.
- **CSS (`globals.css`)** — `.vc-nav-dropdown[open] > summary .vc-nav-chevron { rotate(180deg) }`,
  reduced-motion-safe.
- **Authoring (`NavContentEditor.tsx`)** — per top-level link: add/remove dropdown children
  (label + href), capped at 8, plus a **mega** checkbox shown only when children exist.
- **i18n (`he.ts`)** — `nav.childrenLabel / childLabel / childHrefLabel / addChild / removeChild /
  maxChildrenHint / megaLabel`; widget hint + keywords updated to mention dropdowns / mega.

### Validation
`nav-dropdown.assertions.ts` (29): href policy (8), normalize (8 — drop/trim/filter/cap/mega/links),
widget render (dropdown `<details>` + chevron + panel children, unsafe-href fallback, children in BOTH
desktop & mobile, **no `<script>`**, no raw RGL), mega multi-column vs single-column, and flat-nav
back-compat. The existing `nav-mobile-menu.assertions.ts` (14) still passes. tsc ✓, build ✓, full
sweep ✓, Hebrew/RGL scans clean. **No migration, no package.**

## Deferred
- Active-route highlighting (needs the current path at render — a renderer-context change).
- Logo/media-asset in the nav (vs. text title) — pairs with the H1 branding-widget work.
- Hover-open on desktop (currently click/tap via `<details>`) — would need JS; native disclosure is
  the accessible, JS-free default.

## Next
Continue H1 (assignment-into-unit-settings + per-header behaviour override + locked editor slot
previews) or H2 polish (logo asset in nav). The nav widget now covers the common header-menu cases
(collapse + dropdowns + mega) used by the chamama benchmark.
