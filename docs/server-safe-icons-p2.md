# Phase P2 — Server-renderable icons (the biggest D1 leak, closed)

**Date:** 2026-06-14
**Status:** ✅ Shipped & verified live. Public render tree is now **lucide-free**; real pages export framework-free.
**No migration. No package.**

---

## The problem

The static export (P2) requires the public render tree to be **fully server-renderable**.
`renderToStaticMarkup` cannot cross client-component boundaries, and the **icon-registry** rendered
`lucide-react` **components** — used by SIX public widget renderers (`icon`, `button`, `featureList`,
`timeline`, `nav`, `socialLinks`). Because buttons/icons appear on nearly every page, this blocked the
static export of almost everything (it threw: *"Attempted to call lucide-react Icon from the server,
but it's on the client"*).

## The fix

Render the curated icons as **plain inline `<svg>` from baked markup** — no React icon component, no
lucide in the public output.

- **`scripts/gen-icon-svg.ts`** (codegen) imports the lucide components from `icon-registry`, renders each
  with `renderToStaticMarkup` (works fine outside the Next RSC graph), extracts the inner SVG markup, and
  writes **`src/lib/grid-cms/icon-svg-nodes.ts`** — `ICON_SVG_NODES` (24 icons) + `SOCIAL_ICON_SVG_NODES`
  (10 platforms). lucide is touched **only** at codegen, never at runtime. Regenerate:
  `npx tsx scripts/gen-icon-svg.ts`.
- **`src/lib/grid-cms/renderer/icon-svg.tsx`** — `getIconSvgChildren(id)` / `getSocialIconSvgChildren(platform)`
  (allowlist-safe fallbacks) + the server-safe `IconSvg` component: a `<svg viewBox="0 0 24 24"
  stroke="currentColor" …>` with the baked markup via `dangerouslySetInnerHTML` (trusted — our allowlist,
  not user input).
- **The 6 public renderers switched** from `getIconEntry(...).Icon` / `getSocialPlatformIcon(...)` to
  `<IconSvg markup={getIconSvgChildren(...)}>`. `icon-registry` (lucide) now serves the **admin editor
  only** (its picker is a client component — lucide is fine there).

## Verification

- `icon-svg.assertions.ts` (28): every allowlisted icon + social platform has markup; safe fallbacks;
  `IconSvg` renders an `<svg>` (currentColor, viewBox, decorative→aria-hidden, non-decorative→role=img +
  label), no `lucide` class; `IconWidget`/`ButtonWidget`/`SocialLinksWidget` render inline svg with no
  lucide; **per-renderer source guards** that the 6 files import neither `lucide-react` nor `icon-registry`.
- **Renderer-tree scan**: `src/lib/grid-cms/renderer/**` is **lucide-free**.
- **Live static export** (`/debug/export/home`, fresh build): HTTP 200, `text/html`, strict CSP applied;
  body is **fully framework-free** — `__next_f`, `/_next/`, `data-reactroot`, `lucide` all **absent**;
  the button's icon present as inline `<svg>`; real CMS content (`grid-cms-*`); ~20.8 KB of plain HTML.
- Full sweep (**109 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · no migration.

## What remains for full D1

- **`TabsClient`** (`'use client'`) — the **last** client-component leak in public content. Convert to a
  zero-JS (CSS `:target`/`<details>`) or `runtime/tabs.js`-driven tabs, then the entire public tree is
  server-renderable and any page exports framework-free.
- **Pipeline/infra:** publish-time export → storage (migration/bucket), per-project serving-mode swap,
  and CSS bundling (link the compiled Tailwind stylesheet into the export — today's export is structural
  HTML without the stylesheet).
