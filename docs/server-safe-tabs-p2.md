# Phase P2 — Server-safe Tabs (last client-component leak removed)

**Date:** 2026-06-14
**Status:** ✅ Shipped & verified. The public render tree is now **fully server-renderable** — the D1 "no framework bytes" guarantee for content is complete.
**No migration. No package.**

---

## The problem

`tabs` was the **last** `'use client'` component in public content: `TabsWidget` delegated to a
`TabsClient` React island for selection + keyboard nav. That client boundary blocked `renderToStaticMarkup`
(the P2 static export) and shipped React for the widget.

## The fix (the established runtime pattern)

Converted `tabs` to exactly how `carousel`/`countdown`/`forms` already work — server HTML + a gated
vanilla runtime:

- **`TabsWidget`** is now a pure server component: it renders the `role="tablist"` of `role="tab"`
  buttons (`data-tabs-tab`) + the `role="tabpanel"` panels (`data-tabs-panel`), **all visible** (no
  `hidden` attr) so JS-off shows everything stacked. The default tab gets `aria-selected="true"`.
- **`public/runtime/tabs.js`** (framework-free IIFE): for each `[data-widget="tabs"]`, hides the inactive
  panels on load, wires click + arrow/Home/End keyboard nav (RTL-aware via the container `dir`), and
  maintains `aria-selected` / `tabIndex` / panel `hidden`.
- **Active-tab styling is CSS-driven** via `[role="tab"][aria-selected="true"]` (`.vc-tab` in
  `globals.css`), so the default tab is styled correctly even before/without JS.
- Gated in `computeRuntimeNeeds` via `edges.some((e) => e.widgetType === "tabs")` (container-aware) →
  pages without tabs ship zero tabs JS.
- **`TabsClient.tsx` deleted.** `CarouselWidget`'s stale "unlike Tabs (TabsClient island)" comment and the
  `/debug/export` readiness note updated.

## Verification

- `container-widgets.assertions.ts` (updated): tabs SSRs `role=tablist/tab/tabpanel` + `aria-*`, exposes
  `data-widget="tabs"`/`data-tabs-tab`/`data-tabs-panel`, **every panel visible** (no `hidden` → JS-off
  reachable), `.vc-tab` active styling; **source guards** — `TabsWidget` is NOT a client component and no
  longer imports `TabsClient`; `runtime/tabs.js` has no imports, targets `data-widget="tabs"`, handles
  ArrowRight/Home/End.
- **End-to-end render** (a tabs-containing document through `GridDocumentRenderer`): markup carries the
  tabs hooks, the **gated `/runtime/tabs.js` is injected**, all panels visible, and the wrapped document
  is **framework-free** (`__next_f` / `/_next/` / `lucide` all absent).
- **Scans:** `src/lib/grid-cms/renderer/**` is now **client-component-free** (no `'use client'`) **and
  lucide-free**.
- Full sweep (**109 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · no migration.

## Significance

With icons (server-safe inline SVG) **and** tabs (runtime-driven) converted, **every public widget
renderer is server-renderable**. The P2 static export now produces framework-free HTML for **any** page —
Decision D1's "React never required for content; behaviors via a small vanilla runtime" is satisfied for
content.

## Remaining for full P2 (infrastructure only)

- Publish-time export → storage (migration/bucket).
- Per-project serving-mode swap (SSR default vs. served static export).
- CSS bundling — link the compiled Tailwind/globals stylesheet into the exported document (today's export
  is structural HTML without the stylesheet).
