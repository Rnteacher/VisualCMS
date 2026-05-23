# SESSION_ARCHIVE — Grid CMS Platform

Historical session details, archived from PROJECT_STATE.md.
Current state lives in [PROJECT_STATE.md](PROJECT_STATE.md).

---

## Auth Session (Sessions 1–2)

### Auth Decision: Google OAuth Only

Admin authentication uses Google OAuth only via Supabase Auth.

- No email/password login.
- No sign-up UI.
- No password reset.
- Only pre-approved Google accounts can log in.
- Access control is enforced at the Supabase project level (configure allowed emails or domains there).

### Files Created / Updated in Auth Session

#### Route protection

- `src/proxy.ts` — **Next.js 16 proxy** (replaces `middleware.ts`, which is deprecated in v16). Protects `/admin/**` with `matcher: ["/admin/:path*"]`. Unauthenticated users are redirected to `/admin/login`. Authenticated users on `/admin/login` are redirected to `/admin`. The proxy uses the publishable key + cookie session — it does NOT use the secret key.
- Note: this repository uses `src/app`, and Next.js 16.2.6 detects the proxy convention next to `src/app`, so the active proxy file is `src/proxy.ts`. A repo-root `proxy.ts` was compiled but did not register in the middleware/proxy manifest for this layout.

#### Supabase SSR clients

- `src/lib/supabase/client.ts` — Updated to use `createBrowserClient` from `@supabase/ssr`. Exports `createClientSideClient()` factory. Uses publishable key only. Safe for client components.
- `src/lib/supabase/server-auth.ts` — New. `createAuthServerClient()` — async factory that creates an SSR server client using `@supabase/ssr` `createServerClient` with Next.js `cookies()` from `next/headers`. Uses publishable key. For Server Components and Route Handlers doing auth checks. NOT for admin CMS data access.
- `src/lib/supabase/server.ts` — Unchanged. `createServerClient()` using secret key. For CMS data access only (bypasses RLS). Keep separate from auth client.

#### Auth callback

- `src/app/auth/callback/route.ts` — Route Handler that exchanges the OAuth code (PKCE) for a Supabase session and redirects to the `next` query param (default: `/admin`). Sets session cookies on the redirect response.

#### Login page

- `src/app/admin/login/page.tsx` — Hebrew RTL login page. Shows a single Google OAuth button and Hebrew error messages. No email/password inputs.

#### Components

- `src/components/admin/GoogleLoginButton.tsx` — Client component. Calls `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: origin + "/auth/callback?next=/admin" } })`. Shows spinner and Hebrew error message on failure.
- Latest fix: `GoogleLoginButton` now uses the canonical local callback URL `http://localhost:3000/auth/callback?next=/admin` instead of deriving the URL from `window.location.origin`. This prevents OAuth from returning to `http://127.0.0.1:3000/?code=...` or `/`.
- `src/components/admin/LogoutButton.tsx` — Client component. Calls `supabase.auth.signOut()` and redirects to `/admin/login` via `router.push()`.

#### Admin shell

- `src/app/admin/layout.tsx` — Updated to include `<LogoutButton />` at the bottom of the sidebar.

#### Admin pages list

- `src/lib/cms/admin-pages.ts` — Server-only admin data helper. `getAdminPagesForSite(siteSlug)` finds the active site, queries `public.pages`, orders by `updated_at` descending, and returns a minimal typed read-only list. `getAdminPageById(pageId)` returns one read-only CMS page detail record with metadata, SEO fields, layout JSON, and settings JSON.
- `src/lib/format/date.ts` — Hebrew `he-IL` date/time formatter using `Asia/Jerusalem`, with safe handling for null, undefined, and invalid dates.
- `src/app/admin/pages/page.tsx` — Replaced the placeholder with a read-only Hebrew RTL table of CMS pages from local Supabase. Shows title, slug, status badge, page kind, updated time, and published time. Includes an empty state and a disabled "עמוד חדש" button. Page titles link to the read-only detail/debug view.
- `src/app/admin/pages/[pageId]/page.tsx` — New read-only page detail/debug route. Shows a back link, title, slug, status badge, page kind, created/updated/published dates, SEO fields, description, layout JSON, and settings JSON. It has no edit/create/delete/duplicate actions and does not include the visual editor. Published pages show a public preview link.
- `src/lib/i18n/he.ts` — Updated with fixed Hebrew UI strings for the page detail/debug view and public preview route.

#### Translation centralization

- `src/lib/i18n/he.ts` — Single Hebrew messages object: `export const he = { ... } as const`.
- `src/lib/i18n/index.ts` — Re-exports `he` and `type HebrewMessages = typeof he`.
- Refactored fixed Hebrew UI strings out of all admin page and component files.

#### Previously created files (unchanged)

- `src/lib/env.ts`
- `src/lib/supabase/browser.ts`
- `src/lib/cms/site.ts`
- `src/lib/cms/pages.ts`
- `src/app/debug/cms/page.tsx`
- `supabase/migrations/20260521181553_initial_cms_schema.sql`

### Auth Bug Fix

Bug symptoms:

- `/admin` did not redirect directly to `/admin/login`.
- Google OAuth could return to `http://127.0.0.1:3000/?code=...` instead of `/auth/callback?next=/admin`.
- The default Next.js home page could appear after OAuth.

Fixes applied:

- Moved the active Next.js proxy convention to `src/proxy.ts`, which is the detected convention location for this `src/app` repository.
- Kept the exported function named `proxy`.
- Restricted proxy matching to `matcher: ["/admin/:path*"]`.
- Left `/auth/callback` unprotected.
- Kept `/admin/login` public for unauthenticated users and redirecting authenticated users to `/admin`.
- Changed Google OAuth `redirectTo` to `http://localhost:3000/auth/callback?next=/admin`.
- Updated `supabase/config.toml`:
  - `[auth] site_url = "http://localhost:3000"`
  - `additional_redirect_urls = ["http://localhost:3000/auth/callback", "http://127.0.0.1:3000/auth/callback"]`

### Manual Test Result: 2026-05-21

Confirmed locally:

- `supabase status` shows local Supabase is running.
- `curl -I --max-redirs 0 http://localhost:3000/admin` returns `307` with `location: /admin/login`.
- `curl -I --max-redirs 0 http://localhost:3000/admin/login` returns `200`.
- `curl -I --max-redirs 0 "http://localhost:3000/auth/callback?next=/admin"` returns `307` to `/admin/login?error=missing_code`, confirming `/auth/callback` is public and not protected by the proxy.
- `curl -I --max-redirs 0 "http://localhost:3000/auth/callback?code=test&next=/admin"` returns `307` to `/admin/login?error=auth_failed`, confirming the callback attempts code exchange and handles invalid codes.
- Source check confirms Google OAuth uses `http://localhost:3000/auth/callback?next=/admin`.
- Build output confirms `/admin/pages` renders as `ƒ` dynamic, so it reads Supabase at request time.
- Hebrew UI source scan confirms fixed Hebrew UI strings are centralized in `src/lib/i18n/he.ts`.

Not fully confirmed in this environment:

- Full Google consent flow, because `supabase status` reports `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET` is unset. Set that env var and restart Supabase before testing Google end to end.

### Validation — Auth Session

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/login    → ƒ (Dynamic)
  /admin/pages    → ƒ (Dynamic)
  /admin/pages/[pageId] → ƒ (Dynamic)
  /auth/callback  → ƒ (Dynamic)
  /debug/cms      → ƒ (Dynamic)
  /admin routes   → ○ (Static, protected at runtime by proxy)
  Proxy            → ƒ Proxy (Middleware)
```

---

## Session 3 — Internal Layout Schema

### Architecture Decision: Library-Agnostic Internal Schema

The canonical grid layout model is stored in `src/lib/grid-cms/` and must not
reference React Grid Layout or any other editor-only library.

Key naming decision: widget placements use `col / row / colSpan / rowSpan`
(NOT `x / y / w / h`). If a visual editor library is used, an adapter layer
converts between the two representations. The DB schema and public renderer
always use the internal form.

### Files Created

- `src/lib/grid-cms/schema.ts` — Core TypeScript types:
  - `BreakpointName` — `"desktop" | "tablet" | "mobile"`
  - `WidgetType` — `"hero" | "richText" | "image" | "cta"`
  - `GridSectionSettings` — `maxWidth`, `background`, `paddingY` tokens
  - `WidgetPlacement` — `widgetId`, `col`, `row`, `colSpan`, `rowSpan`
  - `ResponsiveGridLayouts` — breakpoint → `WidgetPlacement[]` map
  - `HeroWidgetProps`, `RichTextWidgetProps`, `ImageWidgetProps`, `CtaWidgetProps`
  - `WidgetPropsByType` — discriminated map from `WidgetType` to props shape
  - `WidgetInstance<TType>` — id + type + typed props
  - `GridSection` — id, type, settings, responsive layouts, widgets array
  - `GridPageLayout` — `{ version: 1; sections: GridSection[] }` — root type stored in `pages.layout` JSONB

- `src/lib/grid-cms/widgets.ts` — Widget registry metadata:
  - `WidgetConstraints`, `WidgetCapabilities`, `WidgetDefinition<TType>`, `WidgetRegistry`
  - `widgetRegistry` — concrete registry for hero, richText, image, cta

- `src/lib/grid-cms/defaults.ts` — Factory functions:
  - `createDefaultWidget(type)`, `createDefaultGridSection()`, `createDefaultGridPageLayout()`

- `src/lib/grid-cms/validate.ts` — Lightweight runtime validation:
  - `isGridPageLayout(value)`, `normalizeGridPageLayout(value)`

### Validation — Session 3

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId] → ƒ (Dynamic) — normalizeGridPageLayout wired in
  All other routes unchanged
```

Hebrew scan: no matches outside `src/lib/i18n/he.ts`.

---

## Session 4 — Public GridPageRenderer

### Status

The public read-only renderer uses only normal React, CSS Grid, and Tailwind classes. It does not import React Grid Layout.

### Files Created

- `src/lib/grid-cms/renderer/GridPageRenderer.tsx`
- `src/lib/grid-cms/renderer/SectionRenderer.tsx`
- `src/lib/grid-cms/renderer/WidgetRenderer.tsx`
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx`
- `src/lib/grid-cms/renderer/widgets/RichTextWidget.tsx`
- `src/lib/grid-cms/renderer/widgets/ImageWidget.tsx`
- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx`
- `src/app/preview/[slug]/page.tsx`

### Validation — Session 4

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId] → ƒ (Dynamic)
  /preview/[slug]       → ƒ (Dynamic)
```

Hebrew scan: no matches. RGL dependency check: no matches.

---

## Session 5 — Admin Read-Only Visual Preview

### Status

The admin page detail/debug route now includes a read-only visual preview panel
that reuses `GridPageRenderer` and the normalized `pages.layout`. No editing, saving,
React Grid Layout, or remote Supabase operations were added.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — Imports `GridPageRenderer`, renders visual preview panel.
- `src/lib/i18n/he.ts` — Adds fixed Hebrew labels for admin visual preview panel.

---

## Session 6 — Limited Draft Layout Save Flow

### Status

The first protected save path exists for `pages.layout`. It is intentionally a
technical proof, not a visual editor.

### Files Created

- `src/lib/cms/admin-page-actions.ts` — Server-only helper with `updatePageLayoutDraft`.
- `src/app/admin/pages/[pageId]/layout/route.ts` — Protected nested admin POST route.
- `src/components/admin/pages/SaveCurrentLayoutButton.tsx` — Client-side technical test button.

### Validation — Session 6

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan: no matches. RGL scan: no matches.

Security check:

- Save route is under `/admin/**`: `src/app/admin/pages/[pageId]/layout/route.ts`.
- Existing `src/proxy.ts` matcher remains `["/admin/:path*"]`.
- Client component does not import the CMS secret-key Supabase client.
- Secret-key CMS data access is isolated to server-only helpers.
- Route handler accepts only `{ layout }`, normalizes with `normalizeGridPageLayout` before saving.
- Save flow sets `status = "draft"` and does not publish.

---

## Session 7 — Structured Layout Editor

### Status

The admin page detail route now includes `StructuredLayoutEditor`, a client
component allowing basic layout mutations:
- Create a default section when page has no sections.
- Add any of the four MVP widget types to section 0 using registry defaults.
- Widgets stacked vertically.
- Remove a widget by id from all sections and all breakpoints.
- Live preview via `GridPageRenderer`.
- Save layout to Supabase as draft.

No drag/drop, widget prop editing, free JSON editing, or publish action.

### Files Created

- `src/lib/grid-cms/editor-utils.ts` — Pure layout mutation helpers.
- `src/components/admin/pages/StructuredLayoutEditor.tsx` — Client component.

### Validation — Session 7

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan: no matches. RGL scan: no matches.

---

## Session 8 — Widget Prop Editing

### Status

Each widget in `StructuredLayoutEditor` now has an expand/collapse toggle revealing `WidgetPropsEditor`.

### Editable fields per widget type

**Hero** — `heading`, `subheading`, `ctaLabel`, `ctaHref`, `backgroundImageUrl`, `overlayOpacity`.
**RichText** — `html` (textarea).
**Image** — `src`, `alt`, `caption`, `aspectRatio`, `objectFit`.
**CTA** — `heading`, `body`, `buttonLabel`, `buttonHref`, `align`.

### Files Created

- `src/components/admin/pages/WidgetPropsEditor.tsx`

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — Adds `WidgetPartialProps` type and `updateWidgetProps`.
- `src/components/admin/pages/StructuredLayoutEditor.tsx` — Wires expand/collapse and prop change handler.

### Validation — Session 8

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
```

Hebrew scan: no matches. RGL scan: no matches.

---

## Session 9 — Widget Placement Controls

### Status

Each widget now exposes a "placement" sub-panel with four number inputs (`col`, `row`, `colSpan`, `rowSpan`). Values are clamped by registry constraints. Desktop only.

### Files Created

- `src/components/admin/pages/WidgetPlacementEditor.tsx`

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — Adds `updateWidgetPlacement`.
- `src/components/admin/pages/StructuredLayoutEditor.tsx` — Wires placement change handler.

### Clamping Rules

| field   | clamp rule |
|---------|-----------|
| col     | 1 ≤ col ≤ 12 |
| row     | row ≥ 1 |
| colSpan | max(minColSpan, min(maxColSpan, min(12, value))) |
| rowSpan | max(minRowSpan, min(maxRowSpan, value)) |
| overflow| if col+colSpan-1 > 12: reduce colSpan, then shift col |

### Validation — Session 9

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 10 — Editor UI Refactor + RGL Adapter Boundary

### Status

`StructuredLayoutEditor` delegates per-widget row rendering to `WidgetEditorPanel`.
A types-only adapter boundary for React Grid Layout established in `src/lib/grid-cms/adapters/`. No RGL package installed.

### Files Created

- `src/components/admin/pages/WidgetEditorPanel.tsx`
- `src/lib/grid-cms/adapters/rgl-types.ts` — types only, no runtime code.
- `src/lib/grid-cms/adapters/index.ts` — public surface of the adapter layer.

### Adapter Boundary Design

1. Canonical `GridPageLayout` schema never references RGL types.
2. Public `GridPageRenderer` never imports from the adapter layer.
3. When RGL is installed, only editor interaction layer components import from `adapters/`.
4. Conversion: `col − 1 = x`, `row − 1 = y`, `colSpan = w`, `rowSpan = h`.

### Validation — Session 10

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
```

---

## Session 11 — Multi-section Structured Editor

### Status

`StructuredLayoutEditor` now supports editing all sections:
- Render every section.
- Add a new section with default settings.
- Remove a section when more than one exists.
- Edit per-section `maxWidth`, `background`, and `paddingY`.
- Add/edit/place widgets in any section.

### Files Created

- `src/components/admin/pages/SectionEditorPanel.tsx`

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — Adds `addSection`, `removeSection`, `updateSectionSettings`, `addWidgetToSection`.
- `src/components/admin/pages/StructuredLayoutEditor.tsx` — Section-aware handlers and rendering.

### Validation — Session 11

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

Hebrew scan: no matches. RGL scan: no matches.

---

## Session 12 — Protected Publish Flow

### Status

A protected publish flow now exists for CMS pages. Draft save and publish are intentionally separate.

- Draft save: `POST /admin/pages/[pageId]/layout` saves layout and sets `status = "draft"`.
- Publish: `POST /admin/pages/[pageId]/publish` sets `status = "published"` and `published_at`.

### Files Created

- `src/app/admin/pages/[pageId]/publish/route.ts`
- `src/components/admin/pages/PublishPageButton.tsx`

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — Adds `publishPage`.

### Validation — Session 12

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]/publish → ƒ (Dynamic)
```

---

## Session 13 — Page Metadata Editing

### Status

Metadata editing added as a separate action:
- `POST /admin/pages/[pageId]/metadata` updates `title`, `slug`, `description`, `seo_title`, `seo_description`, sets `status = "draft"`.
- Slug normalization: trim, lowercase, replace whitespace with hyphens, allow `[a-z0-9א-ת-]`, collapse repeated hyphens.
- Unique slug conflicts return `slug_conflict` error.

### Files Created

- `src/app/admin/pages/[pageId]/metadata/route.ts`
- `src/components/admin/pages/PageMetadataEditor.tsx`

### Validation — Session 13

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]/metadata → ƒ (Dynamic)
```

---

## Session 14 — Create Page Flow

### Status

`/admin/pages` now includes an inline create-page form. Creates a new draft page for `local-site` with default empty layout, redirects to the new page detail route.

### Files Created

- `src/app/admin/pages/create/route.ts`
- `src/components/admin/pages/CreatePageForm.tsx`

### Validation — Session 14

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages           → ƒ (Dynamic)
  /admin/pages/create    → ƒ (Dynamic)
```

---

## Session 15 — Safe Archive Page Flow

### Status

Archive action: `POST /admin/pages/[pageId]/archive` changes only `status = "archived"`. Does not delete. Published pages that are archived stop rendering at `/preview/[slug]`. Publishing an archived page through the existing publish action remains possible.

### Files Created

- `src/app/admin/pages/[pageId]/archive/route.ts`
- `src/components/admin/pages/ArchivePageButton.tsx`

### Validation — Session 15

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]/archive → ƒ (Dynamic)
```

---

## Session 16 — Safe Duplicate Page Flow

### Status

Duplicate action: `POST /admin/pages/[pageId]/duplicate` creates a new draft page copying layout, settings, metadata. Title gets "Copy" suffix. Slug gets unique `-copy` suffix. `published_at = null`. Source page unchanged.

### Files Created

- `src/app/admin/pages/[pageId]/duplicate/route.ts`
- `src/components/admin/pages/DuplicatePageButton.tsx`

### Validation — Session 16

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]/duplicate → ƒ (Dynamic)
```

---

## Session 17 — Visual Editor RGL Plan (Documentation Only)

### Status

Planning document created. No runtime code written. No packages installed.

### File Created

- `docs/visual-editor-rgl-plan.md` — 10-section architectural plan:
  1. Purpose — RGL as editor interaction layer only.
  2. Current architecture — canonical schema, adapter boundary, CSS Grid renderer.
  3. Package installation plan — CSS import requirements.
  4. Adapter implementation plan — `rgl-adapter.ts` with exact conversion formulas.
  5. Editor component plan — `GridVisualEditor`, `GridVisualSectionEditor`, `GridVisualWidgetFrame`.
  6. Integration plan — four stages.
  7. Safety boundaries — which files may/must not import RGL.
  8. Validation checklist.
  9. Risks and mitigations.
  10. Next concrete coding task.

React Grid Layout remains **not installed**. No code changed.

---

## Session 18 — RGL Adapter Implementation

### Status

RGL adapter functions implemented in isolation. No RGL package installed. No editor components added.

- `toRglItem`: `i = widgetId`, `x = col - 1`, `y = row - 1`, `w = colSpan`, `h = rowSpan`.
- `fromRglItem`: `col = x + 1`, `row = y + 1`, `colSpan = w`, `rowSpan = h`.
- Numeric values defensively normalized to finite integers.

### Files Created

- `src/lib/grid-cms/adapters/rgl-adapter.ts`
- `src/lib/grid-cms/adapters/rgl-adapter.assertions.ts` — round-trip assertions (not imported by runtime code).

### Validation — Session 18

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
```

RGL scan: no matches. Package diff: no changes.

---

## Session 19 — RGL Read-only Visual Canvas (Stage 1)

### Status

React Grid Layout installed. Admin page detail renders an experimental read-only visual editor canvas for the first section only. Dragging and resizing disabled. No `onLayoutChange` handler. No save route called.

### Package Changes

- `react-grid-layout@2.2.3` added as a runtime dependency.
- No `@types/react-grid-layout` needed (declarations included).

### CSS Import Location

CSS imports live in `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`:
```ts
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
```

Not imported in `src/app/layout.tsx`, `src/app/preview/**`, or the public renderer.

### Files Created

- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx`
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`

### Validation — Session 19

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

RGL boundary scan (renderer/schema/preview paths): no matches.
Full RGL presence scan: matches only in `GridVisualSectionEditor.tsx`.
Package diff: `react-grid-layout` added.

---

## Session 20 — RGL Stage 2A Desktop Drag/Resize

### Status

Admin visual editor supports desktop drag and resize for the first section only. Local `GridPageLayout` state. Draft save through existing route. No raw RGL `x/y/w/h` persisted. `StructuredLayoutEditor` remains unchanged.

### Files Updated

- `src/lib/grid-cms/adapters/rgl-adapter.ts` — Adds `applyRglLayoutToSection`.
- `src/lib/grid-cms/adapters/index.ts` — Exports `applyRglLayoutToSection`.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — Owns local layout state, saves drafts.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — Enables drag/resize, wires `onLayoutChange`.

### Validation — Session 20

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

RGL boundary scan: no matches. Full RGL scan: matches only in `GridVisualSectionEditor.tsx`.

---

## Session 21 — RGL Stage 2B All-section Desktop Editing

### Status

Admin visual editor supports desktop drag and resize across all page sections.

### Files Updated

- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — Removes first-section-only logic, renders all sections.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — Accepts `sectionIndex`, renders section label.

### Validation — Session 21

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

### Session 21 Fix (All-section Rendering)

A follow-up fix made the all-section rendering path explicit:
- `GridVisualEditor` uses explicit `localLayout` state and renders with `localLayout.sections.map(...)`.
- Syncs local state when `initialLayout` changes.
- No `firstSection` or one-item section slice in visual editor code path.
- Displays total section and widget counts.
- First-section-only source scan: no matches.

---

## Session 22 — Editor Mode Toggle

### Status

Admin page detail view shows one layout editor at a time. Client wrapper lets user choose between structured editor and visual editor without changing either editor's save behavior.

### Files Created

- `src/components/admin/pages/PageLayoutEditorTabs.tsx`

### Validation — Session 22

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 23 — Grid Direction and Width Parity Fix

### Status

Visual editor and public/admin preview now interpret desktop grid coordinates the same way. `col: 1` is leftmost, `col: 12` is rightmost.

- `SectionRenderer` forces the CSS grid wrapper to `dir="ltr"`. Widget wrappers restore `dir="rtl"`.
- Visual editor canvas mirrors the renderer's inner section structure.
- Shared section max-width helper: `getSectionMaxWidthClass`, `getSectionPaddingYClass`, `getSectionBackgroundClass`.

### Files Created

- `src/lib/grid-cms/section-style.ts`

### Files Updated

- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — Uses shared style helpers, forces LTR.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — Uses shared max-width helper, RTL widget content.

### Validation — Session 23

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 24 — Elementor-like Visual Editor Route

### Product Direction Change

- `/admin/pages/[pageId]` — page settings, metadata, status, actions.
- `/admin/pages/[pageId]/editor` — full-screen visual layout editor.
- No JSON display in normal page detail UI.

### Status

Protected full-screen visual editor route created. Normal page detail simplified to page settings/metadata.

### Files Created

- `src/app/admin/pages/[pageId]/editor/page.tsx`
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`

### Notes

- Structured editor code remains in repository as internal/fallback, no longer rendered in normal page detail UI.
- Full-screen editor route remains under `/admin/**`, protected by existing admin proxy.
- Visual editor still stores canonical `GridPageLayout`, does not persist raw RGL `x/y/w/h`.

### Validation — Session 24

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]/editor → dynamic protected admin route
```

---

## Session 25 — Visual Inspector Widget Prop Editing

### Status

Full-screen visual editor supports selecting widgets from the canvas and editing their props in the inspector panel.

- `VisualPageEditorShell` owns local canonical layout state, selected widget state, and top-bar draft save state.
- Inspector shows `WidgetPropsEditor` when a widget is selected.
- Inspector field changes call `updateWidgetProps`, update local layout immediately.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx`
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`
- `src/lib/grid-cms/editor-utils.ts` — Adds `findWidgetById`.

### Validation — Session 25

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 26 — Visual Widget Insertion

### Status

Full-screen visual editor supports click-to-add widget insertion from the widget library sidebar. New widgets inserted into the selected section, or the first section when no section is selected. Creates a default section when page has no sections.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — Adds `addWidgetToTargetSection`.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — Tracks selected section, activates widget library buttons.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — Passes selected section state.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` — Makes sections selectable.

### Validation — Session 26

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 27 — Visual Section Management

### Status

Full-screen visual editor supports: add sections, select sections from canvas, edit selected section settings in inspector, remove a selected section when more than one exists.

- Inspector shows widget props when widget is selected, section settings when only section is selected, no-selection placeholder otherwise.
- Section setting changes visible immediately in visual canvas.
- Removing a section requires browser confirmation, disabled for last remaining section.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`

### Validation — Session 27

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 28 — Visual Widget Actions

### Status

Inspector supports duplicate and delete for the selected widget.

- `duplicateWidgetInLayout(layout, widgetId)` — copies widget type and props, inserts below existing rows.
- Delete requires browser confirmation, clears selected widget state.
- Actions are local until user saves from top bar.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — Adds `duplicateWidgetInLayout`.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`

### Validation — Session 28

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 29 — Visual Editor Dirty-State Guard

### Status

Full-screen visual editor tracks local unsaved layout changes and warns before user leaves.

- `isDirty` flag owned by `VisualPageEditorShell`.
- Dirty on every local canonical layout mutation.
- Successful draft save clears `isDirty`.
- Back-to-settings is a guarded client button — confirms before `router.push` when dirty.
- `beforeunload` listener registered while dirty.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`

### Validation — Session 29

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Session 31 — Responsive Public Renderer

### Status

`GridPageRenderer` / `SectionRenderer` now renders canonical responsive breakpoint placements with normal React, CSS Grid, and Tailwind. No RGL.

### Behavior

- Grid column counts: mobile/default 4 cols, tablet/`md` 8 cols, desktop/`lg` 12 cols.
- Each widget renders three breakpoint-specific placement wrappers; Tailwind visibility classes show only one at a time.
- Fallback: mobile uses mobile → tablet → desktop clamped to 4; tablet uses tablet → desktop clamped to 8.
- No raw RGL values used or persisted.

### Files Created

- `src/lib/grid-cms/renderer/responsive-placement.ts`

### Files Updated

- `src/lib/grid-cms/renderer/SectionRenderer.tsx`

### Validation — Session 31

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
```

---

## Sessions 32–33 — Validation Only

```
Sessions 32 and 33:
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → success, 19 routes, all clean
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches (renderer/schema/preview clean)
RGL full scan     → matches only in GridVisualSectionEditor.tsx (expected)
```

No new code changes in these sessions.

---

## Session 34 — Theme / Branding Architecture Plan (Documentation Only)

### Status

Planning document created. No runtime changes, migrations, routes, packages, or DB schema changes.

### File Created

- `docs/theme-branding-plan.md` — 14-section architecture planning document.

### Key Decisions Recorded

- **Storage model**: `site_settings` table — one row per site, JSONB columns `theme` and `branding`.
- **CSS injection**: `ThemeVariables` Server Component applies `<div style={buildCssVars(theme)}>`.
- **Font strategy**: `next/font/google` with CSS variable mode; Hebrew fonts first-class.
- **Phase 1 boundary**: `schema.ts` + `default-theme.ts` + `css-vars.ts` — pure TypeScript, no Supabase.

### Validation — Session 34

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → success, 19 routes
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches
RGL full scan     → matches only in GridVisualSectionEditor.tsx (expected)
```

---

## Session 35 — Theme Phase 1 Pure TypeScript Layer

### Status

Pure TypeScript theme layer: types, default token values, CSS custom property mapping helper. No DB, no migration, no routes, no components.

### Files Created

- `src/lib/theme/schema.ts` — `ThemeVersion`, `ColorPalette`, `TypographyTokens`, `RadiusTokens`, `SpacingTokens`, `ShadowTokens`, `ButtonStyle`, `ButtonTokens`, `SiteTheme`.
- `src/lib/theme/default-theme.ts` — `DEFAULT_THEME: SiteTheme` with conservative neutral blue-gray palette, Heebo headings, Assistant body text.
- `src/lib/theme/css-vars.ts` — pure `buildCssVars(theme: SiteTheme): Record<string, string>`.
- `src/lib/theme/index.ts` — barrel export.

### Validation — Session 35

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (19 app routes)
```

---

## Session 36 — Theme Phase 2 Storage + Loader

### Status

Theme stored in `public.site_settings.theme`, seeded for `local-site`, read through a server-only CMS helper. No public renderer integration yet.

### Migration

- `supabase/migrations/20260523144644_site_settings_theme.sql`
  - Creates `public.site_settings` if not exists.
  - Adds `theme jsonb not null default '{}'::jsonb` column for existing local DBs.
  - Seeds `local-site` with DEFAULT_THEME JSON.

### Files Created / Updated

- `src/lib/theme/normalize-theme.ts` — pure `normalizeSiteTheme(raw: unknown): SiteTheme`.
- `src/lib/cms/site-theme.ts` — server-only `getSiteTheme(siteSlug)`.

### Validation — Session 36

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (19 app routes)
```

---

## Session 37 — Theme Phase 3 Minimal Preview Integration

### Status

Public preview wraps in `ThemeVariables`, loads active normalized theme, consumes first safe visual token: `--cms-grid-gap`.

### Files Created / Updated

- `src/components/theme/ThemeVariables.tsx` — server-compatible component injecting CSS custom properties.
- `src/app/preview/[slug]/page.tsx` — wrapped in `ThemeVariables`.
- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — removes static `gap-6`, uses `gap: var(--cms-grid-gap, 1rem)`.

### Validation — Session 37

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (19 app routes)
```

---

## Session 38 — Theme Phase 4A Read-Only Admin Design View

### Status

Read-only admin design / branding view at `/admin/design`. Displays active theme version and all token groups: colors (with swatches), typography, radii, spacing, shadows, buttons. Includes a local `ThemeVariables` preview card.

### Files Updated

- `src/app/admin/design/page.tsx` — dynamic server-rendered read-only theme token dashboard.
- `src/lib/i18n/he.ts` — adds `he.admin.design` labels.

### Validation — Session 38

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (/admin/design dynamic)
```

---

## Session 39 — Theme Phase 4B Minimal Grid-Gap Editor

### Status

First minimal admin theme edit path. Only editable token: `spacing.gridGap`.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` — `updateSiteGridGap`. Accepts only `0`, `px`, `rem`, `em` values. Rejects semicolons, `url`, `var(`.
- `src/app/admin/design/theme/grid-gap/route.ts`
- `src/components/admin/design/GridGapEditor.tsx`

### Validation — Session 39

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (/admin/design/theme/grid-gap dynamic)
```

---

## Session 40 — Theme Phase 4C Minimal Primary-Color Editor

### Status

Second minimal admin theme edit path. Only editable token: `colors.primary`. Accepts only `#RGB` and `#RRGGBB` hex formats. Normalizes to lowercase.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` — Adds `updateSitePrimaryColor`.
- `src/app/admin/design/theme/primary-color/route.ts`
- `src/components/admin/design/PrimaryColorEditor.tsx` — color picker + synced hex text input.

### Validation — Session 40

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (/admin/design/theme/primary-color dynamic)
```

---

## Session 41 — Theme Phase 4D Single-Token Update Refactor

### Status

Refactor-only pass. No new editable tokens added. Existing `spacing.gridGap` and `colors.primary` flows unchanged in behavior.

Internal `updateSiteThemeToken({ siteSlug, update })` helper consolidates the duplicated server-side persistence flow. Both exported actions now validate input independently then delegate to shared helper.

### Validation — Session 41

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success
```

---

## Session 42 — Theme Phase 4E Secondary-Color Editor

### Status

Third minimal admin theme edit path. Only new editable token: `colors.secondary`. Same hex validation pattern as primary.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` — Adds `updateSiteSecondaryColor`.
- `src/app/admin/design/theme/secondary-color/route.ts`
- `src/components/admin/design/SecondaryColorEditor.tsx`

### Validation — Session 42

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (/admin/design/theme/secondary-color dynamic)
```

---

## Session 43 — Theme Phase 4F Reusable Color Token Editor

### Status

UI refactor-only pass. Existing routes, validation, and behavior unchanged.

### Files Created / Updated

- `src/components/admin/design/ColorTokenEditor.tsx` — reusable Client Component for hex color token editing.
- `src/components/admin/design/PrimaryColorEditor.tsx` — delegates to `ColorTokenEditor`.
- `src/components/admin/design/SecondaryColorEditor.tsx` — delegates to `ColorTokenEditor`.

### Validation — Session 43

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success
```

---

## Session 44 — Theme Phase 4G Accent-Color Editor

### Status

Fourth minimal admin theme edit path. Only new editable token: `colors.accent`. Uses `ColorTokenEditor` pattern from Phase 4F.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` — Adds `updateSiteAccentColor`.
- `src/app/admin/design/theme/accent-color/route.ts`
- `src/components/admin/design/AccentColorEditor.tsx`

### Validation — Session 44

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (/admin/design/theme/accent-color dynamic)
```

---

## Session 45 — Theme Settings Read/Save Bugfix and Colors UX Cleanup

### Status

Fixed theme settings read/save path. No new editable tokens, migrations, or package changes.

### Diagnosis

`getSiteTheme("local-site")` already used `.maybeSingle()`, so a missing settings row should not be treated as an error. The observed `[getSiteTheme:settings]` console error was consistent with a local database that had not applied `20260523144644_site_settings_theme.sql` yet, or local schema drift.

### Files Updated

- `src/lib/cms/site-theme.ts` — Expected no-row cases fall back to `normalizeSiteTheme(null)` without noisy logging.
- `src/lib/cms/site-theme-actions.ts` — Starts from `normalizeSiteTheme(null)` when settings absent, upserts by `site_id`.
- `src/app/admin/design/page.tsx` — Removes confusing duplicated color UI.

### Validation — Session 45

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (15 static pages)
```

---

## Session 46 — Local Site Settings Schema Mismatch (Diagnosis Only)

### Status

Diagnosed runtime Supabase error:
```
code: "42703"
message: "column site_settings.theme does not exist"
```

No feature work. No code changes. No database changes.

### Diagnosis

The initial CMS migration `20260521181553_initial_cms_schema.sql` creates `public.site_settings` with the original legacy shape (no `theme` column). The theme migration `20260523144644_site_settings_theme.sql` adds the `theme` column idempotently. The error means the local database has the initial `site_settings` table but has not applied the theme migration.

Recovery details are in [RECOVERY_NOTES.md](RECOVERY_NOTES.md).

### Validation — Session 46

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (15 static pages)
```

---

## Session 47 — Theme Phase 5A Conservative Public Widget Token Usage

### Status

CTA widget button and Hero widget CTA button now consume theme CSS variables. Confirmed after manual verification of color save flow in session 45/46.

### CSS Variables Consumed

- `--cms-color-primary`
- `--cms-btn-radius`

Both usages include fallback values so widgets still render safely if `ThemeVariables` is absent.

### Files Updated

- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx`
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx`

### Validation — Session 47

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (15 static pages)
```

---

## Session 48 — Theme Phase 5B Conservative Typography Token Usage

### Status

Font-family-only public renderer pass. Typography token usage limited to public preview/theme wrapper and Hero/CTA widget headings.

### CSS Variables Consumed

- `--cms-font-body` (ThemeVariables wrapper base font-family)
- `--cms-font-heading` (Hero and CTA headings)
- `--cms-color-text` (ThemeVariables wrapper base color)

No font loading changes, no heading scale usage, no RichText HTML changes.

### Files Updated

- `src/components/theme/ThemeVariables.tsx` — applies safe base typography styles.
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx`
- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx`

### Validation — Session 48

```
npx next typegen  → success
npx tsc --noEmit  → 0 errors
npm run build     → success (15 static pages)
```

---

## Session 49 — Theme Phase 5C Controlled Typography Font-family Editor

### Status

`/admin/design` allows selecting heading and body font-family tokens from a controlled allowlist of 7 Hebrew-compatible Google Fonts. No arbitrary font strings accepted. No font loading added.

### Allowlist

```
"'Heebo', sans-serif"
"'Assistant', sans-serif"
"'Rubik', sans-serif"
"'Varela Round', sans-serif"
"'Secular One', sans-serif"
"'Alef', sans-serif"
"'Noto Sans Hebrew', sans-serif"
```

### Files Created

- `src/lib/theme/font-options.ts` — `ALLOWED_THEME_FONT_FAMILIES`, `ThemeFontFamily`, `isAllowedThemeFontFamily`, `normalizeThemeFontFamily`, `FONT_FAMILY_DISPLAY_NAMES`.
- `src/app/admin/design/theme/typography-fonts/route.ts`
- `src/components/admin/design/TypographyFontsEditor.tsx`

### Files Updated

- `src/lib/cms/site-theme-actions.ts` — Adds `updateSiteTypographyFonts`.
- `src/lib/theme/index.ts` — Re-exports font-options symbols.
- `src/app/admin/design/page.tsx`

### Validation — Session 49

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success, 24 routes
                    /admin/design/theme/typography-fonts → ƒ (Dynamic)
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches
package diff      → no changes
```

---

## Session 50 — Theme Phase 5D Controlled Button Token Editor

### Status

`/admin/design` allows selecting button style (`filled`, `outline`, `ghost`) and button radius from a controlled allowlist. Admin preview card reflects current style. Public widgets do not implement style variants yet — deferred to Phase 5E.

### Allowlists

**Button styles:** `filled`, `outline`, `ghost`

**Button radii:** `0rem` (None), `0.25rem` (Small), `0.375rem` (Medium), `0.5rem` (Large), `0.75rem` (X-Large), `9999px` (Pill)

### Files Created

- `src/lib/theme/button-options.ts` — allowlists for styles and radii.
- `src/app/admin/design/theme/button-tokens/route.ts`
- `src/components/admin/design/ButtonTokensEditor.tsx`

### Files Updated

- `src/lib/cms/site-theme-actions.ts` — Adds `updateSiteButtonTokens`.
- `src/lib/theme/index.ts` — Re-exports button-options symbols.
- `src/app/admin/design/page.tsx`

### Validation — Session 50

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success, 25 routes
                    /admin/design/theme/button-tokens → ƒ (Dynamic)
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches
package diff      → no changes
```

---

## Session 51 — Theme Phase 5E Public Button Style Variants

### Status

Public Hero and CTA widget buttons now respect `theme.buttons.style`. The `filled`, `outline`, and `ghost` variants applied via CSS rules scoped to `[data-cms-button-style]` on the `ThemeVariables` wrapper and `.cms-themed-button` class on widget button elements.

### How `data-cms-button-style` Is Used

`ThemeVariables` sets `data-cms-button-style={theme.buttons.style}` on the wrapper `<div>`. CSS in `globals.css` scopes button variant rules to `[data-cms-button-style="filled|outline|ghost"] .cms-themed-button`. Default `.cms-themed-button` rule (filled appearance) ensures correct rendering outside `ThemeVariables`.

### CSS Behavior

```css
/* Default (filled) — applies when ThemeVariables wrapper is absent */
.cms-themed-button {
  background-color: var(--cms-color-primary, #2563eb);
  border: 1px solid transparent;
  border-radius: var(--cms-btn-radius, 0.75rem);
  color: #ffffff;
  text-decoration: none;
  transition: opacity 150ms ease, background-color 150ms ease,
    color 150ms ease, border-color 150ms ease;
}

.cms-themed-button:hover { opacity: 0.9; }

[data-cms-button-style="filled"] .cms-themed-button {
  background-color: var(--cms-color-primary, #2563eb);
  border: 1px solid transparent;
  color: #ffffff;
}

[data-cms-button-style="outline"] .cms-themed-button {
  background-color: transparent;
  border: 1px solid var(--cms-color-primary, #2563eb);
  color: var(--cms-color-primary, #2563eb);
}

[data-cms-button-style="ghost"] .cms-themed-button {
  background-color: transparent;
  border: 1px solid transparent;
  color: var(--cms-color-primary, #2563eb);
}
```

### Files Updated

- `src/components/theme/ThemeVariables.tsx` — Adds `data-cms-button-style`.
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx` — Removes filled-only inline styles. CTA uses `className="cms-themed-button ..."`.
- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx` — Removes filled-only inline styles. Button uses `className="cms-themed-button ..."`.
- `src/app/globals.css` — Adds `.cms-themed-button` CSS section.

### Validation — Session 51

```
npx next typegen  → ✓ success
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success, 25 routes, all clean
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches in renderer/preview paths
package diff      → no changes
```

---

## Responsive Editor Features (Sessions 30–33 area)

These features were developed across sessions referenced in the main description but not separately numbered in the archive. Their content is described in the current state section of [PROJECT_STATE.md](PROJECT_STATE.md):

- **3-button breakpoint switcher** — desktop / tablet / mobile (מחשב / טאבלט / מובייל).
- **Per-breakpoint layouts** — each breakpoint stores separate `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, `layouts.mobile`.
- **Responsive Tools panel** — copy actions desktop→tablet, desktop→mobile, tablet→mobile, each with confirmation and column clamping.
- **Copy helpers** — `getBreakpointColumnCount`, `copyBreakpointLayout` in `editor-utils.ts`, pure and RGL-free.
- **Device frame label bar** — shows active breakpoint name, column count, and max-width preset.
- **Zoom controls** — 100% / 75% / 50% via CSS `transform: scale()`. Zoom is local UI state, not persisted.
- **Device frame wrappers** — tablet capped at 768px, mobile at 390px.
