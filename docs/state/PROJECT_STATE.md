# PROJECT_STATE — Grid CMS Platform

Updated: 2026-05-22 (session 21 fix / RGL Stage 2B all-section rendering)

## Current Phase

Foundation / structured layout editor — now supports creating draft pages, page metadata editing, multiple sections, section settings, `SectionEditorPanel` delegation, `WidgetEditorPanel` delegation, draft save, protected publish, safe archive, and safe duplicate. Supabase Google OAuth admin auth is in place, admin page list and page detail views read CMS pages from local Supabase, fixed Hebrew UI strings are centralized, the library-agnostic internal grid layout schema and widget registry are defined, and a public read-only GridPageRenderer renders published layouts with normal React/CSS Grid/Tailwind. The admin page list has an inline create form; the admin page detail view includes separate actions for saving metadata as draft, saving layout as draft, publishing the saved page, archiving without deletion, and duplicating into a new draft page. React Grid Layout is installed and used only inside the admin visual editor. Stage 2B enables desktop drag/resize across all sections, converts RGL layout changes back to canonical `WidgetPlacement` values per section, and saves drafts through the existing protected `/admin/pages/[pageId]/layout` route. The canonical layout schema and public preview remain library-agnostic.

## Product Goal

Build a modern visual CMS platform based on:

- Next.js App Router
- TypeScript strict
- Tailwind CSS
- Supabase DB/Auth/Storage
- Visual grid-based page editor
- Widget registry
- Dynamic content model similar to CPT
- Templates for single/listing/archive views
- Theme and branding system
- School-specific modules over time

## Core Architectural Decision

The system must use a library-agnostic internal layout schema.

React Grid Layout may be used only as an editor interaction layer. It must not become the database schema or the public renderer dependency.

Public rendering must use normal React/CSS Grid/Tailwind and must not import React Grid Layout.

## Planned MVP

The first MVP includes:

- New Next.js app
- Supabase local setup
- Basic Auth/admin shell
- pages table
- visual grid editor experiment
- internal layout schema
- widget registry with 4 widgets:
  - Hero
  - RichText
  - Image
  - CTA
- public preview renderer
- basic branding settings
- draft/published workflow

## Not in MVP

Do not implement yet:

- Full CPT builder
- Forms/PDF
- Timetable
- Gantt
- Google Calendar integration
- Equipment loans
- Room booking
- Meeting booking
- Newsletter automation
- Social publishing
- Advanced scroll scenes

These are future modules and should not be prematurely implemented before the core builder is stable.

## Required Docs To Read Before Work

Every code agent must read:

- `docs/state/PROJECT_STATE.md`
- `docs/state/AGENT_RULES.md`
- `docs/state/COLLABORATION_MODEL.md`
- `docs/SYSTEM_SPEC.md` when making architectural changes
- `docs/ROADMAP.md` when planning phases

## Current Repo Status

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
- `src/app/admin/pages/page.tsx` — Replaced the placeholder with a read-only Hebrew RTL table of CMS pages from local Supabase. Shows title, slug, status badge, page kind, updated time, and published time. Includes an empty state and a disabled “עמוד חדש” button. Page titles link to the read-only detail/debug view.
- `src/app/admin/pages/[pageId]/page.tsx` — New read-only page detail/debug route. Shows a back link, title, slug, status badge, page kind, created/updated/published dates, SEO fields, description, layout JSON, and settings JSON. It has no edit/create/delete/duplicate actions and does not include the visual editor. Published pages show a public preview link.
- `src/lib/i18n/he.ts` — Updated with fixed Hebrew UI strings for the page detail/debug view and public preview route.

#### Translation centralization

- `src/lib/i18n/he.ts` — Single Hebrew messages object: `export const he = { ... } as const`.
- `src/lib/i18n/index.ts` — Re-exports `he` and `type HebrewMessages = typeof he`.
- Refactored fixed Hebrew UI strings out of:
  - `src/app/admin/layout.tsx`
  - `src/app/admin/page.tsx`
  - `src/app/admin/pages/page.tsx`
  - `src/app/admin/content/page.tsx`
  - `src/app/admin/design/page.tsx`
  - `src/app/admin/settings/page.tsx`
  - `src/app/admin/login/page.tsx`
  - `src/components/admin/GoogleLoginButton.tsx`
  - `src/components/admin/LogoutButton.tsx`
  - `src/app/debug/cms/page.tsx`

#### Previously created files (unchanged)

- `src/lib/env.ts`
- `src/lib/supabase/browser.ts`
- `src/lib/cms/site.ts`
- `src/lib/cms/pages.ts`
- `src/app/debug/cms/page.tsx`
- `supabase/migrations/20260521181553_initial_cms_schema.sql`

### Current Admin Shell Status

- `/admin` and all `/admin/**` routes require authentication via the proxy.
- `/admin/login` shows a Google-only OAuth login page.
- `/auth/callback` handles the OAuth code exchange.
- Session is stored in cookies managed by `@supabase/ssr`.
- Logout clears the session and redirects to `/admin/login`.
- `/admin/pages` is now a real read-only Server Component view backed by Supabase local data. It does not implement create, edit, delete, duplicate, or visual editor actions.
- `/admin/pages/[pageId]` is now a real read-only Server Component detail/debug view backed by Supabase local data. It shows page metadata, SEO/content fields, a read-only visual preview powered by `GridPageRenderer`, and JSON payloads. Editing and visual grid behavior are intentionally not implemented.
- `/admin/pages/[pageId]/layout` is a protected POST route for the first limited draft save flow. It accepts only `{ layout }`, normalizes the layout, updates `pages.layout`, and sets page status to `draft`. It does not publish and does not update title, slug, content, settings, create/delete/duplicate data, or any schema.
- `/preview/[slug]` is a public read-only preview route for published pages from `local-site`. It renders the page title and normalized `pages.layout` through `GridPageRenderer`.
- Fixed Hebrew UI copy now lives in `src/lib/i18n/he.ts`. TS/TSX UI files should import `he` instead of embedding Hebrew strings directly.

### Translation Architecture Decision

- No i18n library is installed yet.
- No runtime locale switching exists yet.
- `src/lib/i18n/he.ts` is the source of truth for fixed Hebrew UI strings.
- Do not hard-code Hebrew UI text outside `src/lib/i18n/he.ts`.
- Do not move CMS data, user-generated content, or SQL seed content into the translation file.
- Preserve UTF-8 Hebrew directly. Do not transliterate or replace Hebrew with HTML entities unless explicitly required.

### Latest Auth Bug Fix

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

## How to Test

### Debug route (no auth required)

1. Ensure Supabase local is running: `supabase start`
2. `npm run dev`
3. Visit `http://localhost:3000/debug/cms`

### Admin login flow

**Prerequisite: Google OAuth must be configured first.** See setup notes below.

1. Ensure Supabase local is running
2. `npm run dev`
3. Visit `http://localhost:3000/admin` — should redirect to `/admin/login`
4. Click "כניסה עם Google"
5. Authenticate with Google
6. Should redirect back to `/admin`
7. Logout button in sidebar should end the session and redirect to `/admin/login`

### Admin pages list

1. Ensure Supabase local is running: `supabase start`
2. Ensure `.env.local` contains the local Supabase URL, publishable key, and `SUPABASE_SECRET_KEY`.
3. Start Next: `npm run dev`
4. Log in through `http://localhost:3000/admin/login`
5. Open `http://localhost:3000/admin/pages`
6. Expected: Hebrew RTL read-only table of pages for `local-site`, ordered by latest update first. The “עמוד חדש” button is disabled because creation is not implemented yet.

### Admin page detail/debug view

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Log in through `http://localhost:3000/admin/login`
4. Open `http://localhost:3000/admin/pages`
5. Click a page title
6. Expected: `http://localhost:3000/admin/pages/[pageId]` shows the page metadata, SEO fields, description, read-only visual preview, layout JSON, and settings JSON inside the admin shell. Invalid page IDs render a simple not-found state inside the admin shell.
7. The technical save panel can save the currently normalized layout back to the same page as a draft. This is only a protected save-path test; it is not an editor.

### Limited draft layout save flow

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Log in through `http://localhost:3000/admin/login`
4. Open `http://localhost:3000/admin/pages`
5. Open a page detail route
6. Click the technical save button
7. Expected: the current normalized `layout` is POSTed to `/admin/pages/[pageId]/layout`, validated/normalized server-side, saved to `pages.layout`, and the page status is set to `draft`.
8. Expected: no title, slug, content, settings, publish state, create/delete/duplicate, or schema changes occur.

### Public preview route

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Open `http://localhost:3000/preview/home` or another published page slug
4. Expected: the public route renders the published page title and the page layout through the read-only GridPageRenderer. If no published page exists for the slug, it renders a Hebrew not-found state.

### Hebrew UI string scan

Use this PowerShell check to find Hebrew characters in source files:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx | Select-String -Pattern '[א-ת]'
```

Expected: matches should be in `src/lib/i18n/he.ts`. Hebrew from CMS/database content is not part of this check.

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

## Required Google OAuth Setup (Local Development)

Before Google login will work:

### 1. Google Cloud Console

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create or open a project
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
4. Application type: **Web application**
5. Authorized JavaScript origins:
   ```
   http://localhost:3000
   ```
6. Authorized redirect URIs:
   ```
   http://127.0.0.1:54321/auth/v1/callback
   http://localhost:54321/auth/v1/callback
   ```
7. Save and copy the **Client ID** and **Client Secret**

### 2. Supabase local config

Edit `supabase/config.toml`. In the `[auth.external.google]` section:

```toml
[auth.external.google]
enabled = true
client_id = "542858138442-l3j4edqk124vj4vrt5g537ajo9g4refn.apps.googleusercontent.com"
secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET)"
redirect_uri = ""
```

Current local auth redirect requirements in `supabase/config.toml`:

```toml
[auth]
site_url = "http://localhost:3000"
additional_redirect_urls = ["http://localhost:3000/auth/callback", "http://127.0.0.1:3000/auth/callback"]
```

Then add to `.env.local` (not committed to git):

```
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET=your-google-client-secret
```

### 3. Restart Supabase

```powershell
supabase stop
supabase start
```

## Known Limitations

- No role-based authorization yet. Any authenticated Google user (with a valid Supabase session) can access `/admin/**`. Role-based restrictions are a future task.
- `/admin` static routes are prerendered at build time but protected at request time by the proxy. This is correct behavior for Next.js.
- Google OAuth login requires an internet connection (cannot work fully offline).
- The proxy calls `supabase.auth.getUser()` on every protected request, which makes a network call to the local Supabase instance. This is fast in local dev.

## Validation Status

Last run: 2026-05-21 (session 3)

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

Additional source check:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

### Session 3 validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId] → ƒ (Dynamic) — normalizeGridPageLayout wired in
  All other routes unchanged
```

Hebrew scan: no matches outside `src/lib/i18n/he.ts`.

### Session 4 validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId] → ƒ (Dynamic)
  /preview/[slug]       → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Renderer dependency check:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src\lib\grid-cms src\app\preview src\app\admin\pages
```

Result: no matches.

### Session 5 validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId] → ƒ (Dynamic)
  /preview/[slug]       → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Renderer dependency check:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src\lib\grid-cms src\app\preview src\app\admin\pages
```

Result: no matches.

### Session 6 validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Renderer dependency check:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src\lib\grid-cms src\app\preview src\app\admin\pages
```

Result: no matches.

Security check:

- Save route is under `/admin/**`: `src/app/admin/pages/[pageId]/layout/route.ts`.
- Existing `src/proxy.ts` matcher remains `["/admin/:path*"]`, so the route is protected by the Google OAuth admin session check.
- Client component `src/components/admin/pages/SaveCurrentLayoutButton.tsx` does not import the CMS secret-key Supabase client and does not reference `SUPABASE_SECRET_KEY`.
- Secret-key CMS data access is isolated to server-only helpers (`src/lib/cms/admin-page-actions.ts` imports `server-only` and `createServerClient` from `src/lib/supabase/server.ts`).
- Route handler accepts only `{ layout }`, then `updatePageLayoutDraft` normalizes with `normalizeGridPageLayout` before saving.
- Save flow sets `status = "draft"` and does not publish.

## Internal Layout Schema — Session 3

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
  - `WidgetConstraints` — min/max colSpan and rowSpan
  - `WidgetCapabilities` — `canHaveBackground`, `canAnimate`, `canLink`
  - `WidgetDefinition<TType>` — type + defaultPlacement + defaultProps + constraints + capabilities
  - `WidgetRegistry` — mapped type over all `WidgetType`s
  - `widgetRegistry` — concrete registry for hero, richText, image, cta (typed with `as const satisfies WidgetRegistry`)

- `src/lib/grid-cms/defaults.ts` — Factory functions:
  - `createDefaultWidget(type)` — new `WidgetInstance` with registry defaults and fresh ID
  - `createDefaultGridSection()` — empty section with default settings and empty responsive layouts
  - `createDefaultGridPageLayout()` — `{ version: 1, sections: [] }`

- `src/lib/grid-cms/validate.ts` — Lightweight runtime validation:
  - `isGridPageLayout(value)` — type guard: checks `version === 1` and `sections` is an array
  - `normalizeGridPageLayout(value)` — returns the value if valid, otherwise returns `createDefaultGridPageLayout()`

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — Imports `normalizeGridPageLayout` from `@/lib/grid-cms/validate` and wraps `page.layout` before passing to the layout `JsonBlock`. This ensures the debug view always shows a valid `GridPageLayout` regardless of what is stored.

## Public GridPageRenderer — Session 4

### Status

The public read-only renderer is implemented and uses only normal React,
CSS Grid, and Tailwind classes. It does not import React Grid Layout and has
no editing behavior, client state, create/delete/duplicate actions, or schema
changes.

### Files Created

- `src/lib/grid-cms/renderer/GridPageRenderer.tsx` — Top-level Server Component-compatible renderer. Calls `normalizeGridPageLayout(layout)` and renders sections.
- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — Renders one `GridSection` as a section with semantic width, padding, and background tokens mapped to Tailwind classes. Uses desktop widget placements with CSS Grid `gridColumn` / `gridRow` inline styles and falls back to automatic single-column rendering when placements are absent.
- `src/lib/grid-cms/renderer/WidgetRenderer.tsx` — Dispatches `hero`, `richText`, `image`, and `cta` widgets. Unknown widget types render `null`.
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx` — Renders hero heading, subheading, optional background image/overlay, and primary CTA link from props.
- `src/lib/grid-cms/renderer/widgets/RichTextWidget.tsx` — Renders the schema's sanitized `html` rich-text string.
- `src/lib/grid-cms/renderer/widgets/ImageWidget.tsx` — Renders an image using standard `img`, alt text, aspect ratio token, object fit token, and optional caption.
- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx` — Renders CTA heading, body, alignment token, and optional button link.
- `src/app/preview/[slug]/page.tsx` — Public read-only local preview route for published pages from `local-site`.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — Adds a public preview link for published pages only.
- `src/lib/cms/pages.ts` — Marked as `server-only` because it uses the secret-key CMS data client for server-side page reads.
- `src/lib/i18n/he.ts` — Adds fixed Hebrew labels for the preview link and public preview not-found state.

## Admin Read-Only Visual Preview — Session 5

### Status

The admin page detail/debug route now includes a read-only visual preview panel
that reuses `GridPageRenderer` and the normalized `pages.layout`. The preview is
visually separated from the admin chrome in a bordered panel and is explicitly
labelled as read-only. No editing, saving, create/delete/duplicate actions,
React Grid Layout, visual editor behavior, schema changes, or remote Supabase
operations were added.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — Imports `GridPageRenderer`, normalizes `page.layout` once, renders the visual preview panel before the JSON debug blocks, and reuses the same normalized layout for the Layout JSON block.
- `src/lib/i18n/he.ts` — Adds fixed Hebrew labels and notes for the admin visual preview panel.
- `docs/state/PROJECT_STATE.md` — Documents this session, validation results, scan results, and next step.

## Limited Draft Layout Save Flow — Session 6

### Status

The first protected save path exists for `pages.layout`. It is intentionally a
technical proof, not a visual editor: the admin detail page can send the current
normalized layout back to the server, the server normalizes it again, saves it to
`pages.layout`, and forces the page status to `draft`.

No drag/drop, free JSON editing, widget editing, publishing, create/delete/
duplicate actions, database schema changes, remote Supabase operations, or React
Grid Layout were added.

### Files Created

- `src/lib/cms/admin-page-actions.ts` — Server-only helper with `updatePageLayoutDraft({ pageId, layout })`. Validates page ID shape, normalizes layout with `normalizeGridPageLayout`, updates only `layout` and `status = "draft"`, and returns `{ ok: true }` or `{ ok: false; error }`.
- `src/app/admin/pages/[pageId]/layout/route.ts` — Protected nested admin POST route. Reads JSON body `{ layout }`, calls `updatePageLayoutDraft`, and returns JSON result.
- `src/components/admin/pages/SaveCurrentLayoutButton.tsx` — Client-side technical test button. Receives `pageId` and normalized layout, POSTs only `{ layout }` to the protected route, shows loading/success/error states from `he.ts`, and refreshes on success.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — Renders the technical save control after metadata and passes the normalized layout.
- `src/lib/i18n/he.ts` — Adds fixed Hebrew strings for the technical save UI.
- `docs/state/PROJECT_STATE.md` — Documents this session, validation results, scans, security notes, and next step.

## Structured Layout Editor — Session 7

### Status

The admin page detail route now includes `StructuredLayoutEditor`, a client
component that allows basic layout mutations through controlled UI actions.

Capabilities (session 7):
- Create a default section when the page has no sections.
- Add any of the four MVP widget types (hero, richText, image, cta) to section 0 using widget registry defaults.
- Widgets are stacked vertically: each new widget's desktop `row` is placed after the previous widget's last occupied row.
- Remove a widget by id from all sections and all breakpoints.
- Live preview of the current (unsaved) local layout state via `GridPageRenderer`.
- Save the local layout to Supabase as draft via POST `/admin/pages/[pageId]/layout`.

Not in scope (intentionally):
- No drag/drop or resize.
- Only section 0 is editable (section creation beyond the first section is not exposed).
- No widget prop editing (heading/text/image/etc. are still registry defaults).
- No free JSON editing.
- No publish action.

### Files Created

- `src/lib/grid-cms/editor-utils.ts` — Pure layout mutation helpers. No React, no side-effects:
  - `ensureAtLeastOneSection(layout)` — returns layout unchanged if already has sections, otherwise adds one default section
  - `addWidgetToFirstSection(layout, widgetType)` — creates a default widget, computes the next available desktop row (stacking), appends widget + placement, returns new layout
  - `removeWidgetFromLayout(layout, widgetId)` — filters widget and all placements (all breakpoints) from every section, returns new layout

- `src/components/admin/pages/StructuredLayoutEditor.tsx` — Client component:
  - Props: `pageId: string`, `initialLayout: GridPageLayout`
  - Local state: `layout` (mutations applied locally), `saveStatus`
  - RTL, all UI strings from `he.ts`
  - Renders "no sections" state with create button, or section panel with widget list and add buttons
  - Live preview rendered by `GridPageRenderer` (works on client because renderer uses only pure React/Tailwind)
  - Save button POSTs `{ layout }` to `/admin/pages/${pageId}/layout`, calls `router.refresh()` on success

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx`:
  - Replaces `SaveCurrentLayoutButton` import with `StructuredLayoutEditor`
  - Replaces the technical save row with `<StructuredLayoutEditor pageId={page.id} initialLayout={normalizedLayout} />`
  - Updates header notice from `readOnlyNotice` to `editorEarlyNote` (reflects that editing is now possible)
  - Removes the disabled `editDisabled` button (no longer accurate)
  - Keeps metadata, SEO, content, server-rendered visual preview (shows persisted DB state), and JSON debug blocks

- `src/lib/i18n/he.ts` — Adds:
  - `admin.pages.detail.editorEarlyNote` — header notice acknowledging the early structured editor
  - `admin.pages.detail.structuredEditor` — full sub-object with title, earlyNote, createSectionButton, noSections, noWidgets, addWidgetLabel, removeWidget, saveDraft, saving, saved, saveFailed, livePreview, sectionLabel, and `widgetLabels` (hero/richText/image/cta)
  - `admin.pages.detail.sections.structuredEditor` — section heading string

### Validation — Session 7

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
  All other routes unchanged
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Steps (Structured Editor)

1. `supabase start`
2. `npm run dev`
3. Log in at `http://localhost:3000/admin/login`
4. Open `http://localhost:3000/admin/pages`
5. Click a page title to open the detail page
6. The structured editor panel appears below the metadata section
7. If no sections: click "צור סעיף ראשון" — section panel appears
8. Click widget type buttons (Hero, טקסט עשיר, תמונה, קריאה לפעולה) — widgets appear in the list; the live preview updates immediately
9. Click "הסר" next to any widget — widget is removed; live preview updates
10. Click "שמירה כטיוטה" — layout POSTed to `/admin/pages/[pageId]/layout`, page refreshes, Layout JSON debug block shows the updated layout, page status becomes "draft"

## Widget Prop Editing — Session 8

### Status

Each widget in `StructuredLayoutEditor` now has an expand/collapse toggle that
reveals a `WidgetPropsEditor` panel. Editing any field immediately updates the
local layout state and the live preview. Save is triggered manually by "שמירה
כטיוטה" — there is no autosave.

### Editable fields per widget type

**Hero** — `heading` (text), `subheading` (text), `ctaLabel` (text),
`ctaHref` (URL), `backgroundImageUrl` (URL, nullable), `overlayOpacity` (0–1 number).

**RichText** — `html` (textarea, raw HTML with a note that visual editing comes
later). URL/HTML fields use `dir="ltr"`.

**Image** — `src` (URL), `alt` (text), `caption` (text, nullable),
`aspectRatio` (select: auto / 1:1 / 4:3 / 16:9 / 3:2),
`objectFit` (select: cover / contain).

**CTA** — `heading` (text), `body` (textarea), `buttonLabel` (text),
`buttonHref` (URL), `align` (select: start / center / end).

### Files Created

- `src/components/admin/pages/WidgetPropsEditor.tsx` — client-compatible component.
  Receives `widget: WidgetInstance` and `onChange: (nextProps: WidgetPartialProps) => void`.
  Switches on `widget.type` to render the appropriate form. Each type has its own
  inner form component (`HeroForm`, `RichTextForm`, `ImageForm`, `CtaForm`).
  All labels from `he.ts`. No Hebrew hard-coded.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts`:
  - Exports `WidgetPartialProps` type (`Partial<HeroWidgetProps> | Partial<RichTextWidgetProps> | ...`).
  - Adds `updateWidgetProps(layout, widgetId, nextProps)` — immutable helper that merges `nextProps` into the matching widget's props. Returns layout unchanged if widget not found. Uses `as` cast because TypeScript cannot infer the union correlation at compile time; runtime safety is guaranteed by schema defaults and controlled form inputs.

- `src/components/admin/pages/StructuredLayoutEditor.tsx`:
  - Imports `WidgetPropsEditor`, `updateWidgetProps`, `WidgetPartialProps`.
  - Adds `expandedWidgets: ReadonlySet<string>` state.
  - Adds `toggleExpanded(widgetId)` — toggle in/out of the expanded set.
  - Adds `handlePropsChange(widgetId, nextProps)` — calls `updateWidgetProps`.
  - Updates `handleRemoveWidget` to also delete the widget from `expandedWidgets`.
  - Widget rows now show "עריכה" / "סגור" toggle button alongside "הסר".
  - When expanded, renders `WidgetPropsEditor` in a panel below the row header.

- `src/lib/i18n/he.ts` — Adds `admin.pages.detail.structuredEditor.widgetEditor`
  sub-object with: `expandLabel`, `collapseLabel`, and per-type field labels
  (`hero.*`, `richText.*`, `image.*` including `aspectRatioOptions` and
  `objectFitOptions`, `cta.*` including `alignOptions`).

### Validation — Session 8

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
```

Hebrew scan: no matches outside `src/lib/i18n/he.ts`.
React Grid Layout scan: no matches in `src/`.

### Manual Test Steps

1. `supabase start` + `npm run dev`
2. Log in, open a page detail
3. In structured editor: add a Hero widget
4. Click "עריכה" → prop panel expands
5. Edit heading/subheading/ctaLabel → live preview updates immediately
6. Edit backgroundImageUrl with a valid URL → overlay and background appear in preview
7. Click "סגור" → panel collapses; local changes retained
8. Click "שמירה כטיוטה" → layout saved, page refreshes; JSON debug block shows edited props
9. Reload page → persisted props visible in editor and preview
10. Repeat for richText (edit html), image (change aspectRatio), cta (change align, body)

## Widget Placement Controls — Session 9

### Status

Each widget in `StructuredLayoutEditor` now exposes a "placement" sub-panel
below the props editor when the row is expanded. Four number inputs (`col`,
`row`, `colSpan`, `rowSpan`) edit the widget's desktop breakpoint placement.
Values are clamped by the registry constraints and by col+colSpan-1 ≤ 12. The
live preview updates immediately. Save is still manual via "שמירה כטיוטה".

Desktop only for now — tablet and mobile breakpoints are a future task.
No drag/drop, no React Grid Layout, no resize handles.

### Files Created

- `src/components/admin/pages/WidgetPlacementEditor.tsx` — client-compatible
  component. Receives `widgetId`, `placement: WidgetPlacement | null`,
  `widgetType`, and `onChange`. Renders four `<input type="number">` fields
  with `min`/`max` attributes derived from `widgetRegistry` constraints.
  Falls back to registry `defaultPlacement` values when no saved placement
  exists yet. All labels from `he.ts`. No Hebrew hard-coded.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts`:
  - Adds `BreakpointName` to the schema type imports.
  - Exports `updateWidgetPlacement(input)` — immutable helper. Accepts
    `{ layout, widgetId, breakpoint, nextPlacement }`. Finds the widget's
    type to look up registry constraints. Creates a new placement entry if
    none exists for that breakpoint. Merges `nextPlacement`, guards NaN,
    clamps all four axes (col 1–12, row ≥ 1, colSpan/rowSpan within
    registry min/max, col+colSpan-1 ≤ 12 with automatic col adjustment as
    last resort). Returns layout unchanged if widget is not found.

- `src/components/admin/pages/StructuredLayoutEditor.tsx`:
  - Adds `WidgetPlacement` to schema type imports.
  - Adds `updateWidgetPlacement` to editor-utils imports.
  - Imports `WidgetPlacementEditor`.
  - Adds `handlePlacementChange(widgetId, nextPlacement)` — calls
    `updateWidgetPlacement` with `breakpoint: "desktop"`.
  - In the widget map computes `desktopPlacement` for each widget from
    `firstSection.layouts.desktop`.
  - Expanded panel now shows `WidgetPropsEditor` followed by a divider and
    `WidgetPlacementEditor` with the placement editor section heading.

- `src/lib/i18n/he.ts`:
  - Adds `admin.pages.detail.structuredEditor.placementEditor` sub-object:
    `title`, `desktopOnlyNote`, `col`, `row`, `colSpan`, `rowSpan`.

### Clamping Rules (updateWidgetPlacement)

| field   | clamp rule |
|---------|-----------|
| col     | 1 ≤ col ≤ 12 |
| row     | row ≥ 1 |
| colSpan | max(minColSpan, min(maxColSpan, min(12, value))) |
| rowSpan | max(minRowSpan, min(maxRowSpan, value)) |
| overflow| if col+colSpan-1 > 12: reduce colSpan, then shift col if needed |

### Validation — Session 9

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan: no matches outside `src/lib/i18n/he.ts`.
React Grid Layout scan: no matches in `src/`.

### Manual Test Steps (Placement Controls)

1. `supabase start` + `npm run dev`
2. Log in, open a page detail
3. In structured editor: add two widgets (e.g. Hero + RichText)
4. Click "עריכה" on Hero — expanded panel shows props section + "מיקום ברשת" section
5. Change colSpan to 6 → live preview shows Hero at half-width
6. Change col to 7 → Hero moves to the right half of the grid
7. Try col=20 → clamped to 12, live preview stays valid
8. Try colSpan=50 → clamped to maxColSpan (12 for Hero), or further reduced if col+colSpan > 12
9. Click "שמירה כטיוטה" → saved; reload confirms placement persisted in JSON and preview
10. Expand RichText → shows its own placement inputs with minColSpan=2

## Editor UI Refactor + RGL Adapter Boundary — Session 10

### Status

`StructuredLayoutEditor` has been refactored to delegate per-widget row
rendering to a new `WidgetEditorPanel` component. Behavior is unchanged.
A types-only adapter boundary for React Grid Layout has been established in
`src/lib/grid-cms/adapters/`. No RGL package is installed.

### Files Created

- `src/components/admin/pages/WidgetEditorPanel.tsx` — client-compatible
  component. Renders the complete widget row: numbered header with
  expand/collapse and remove buttons, plus the expanded panel with
  `WidgetPropsEditor` and `WidgetPlacementEditor`.
  Props: `widget`, `index`, `isExpanded`, `desktopPlacement`, `widgetLabel`,
  `onToggleExpanded`, `onRemove`, `onPropsChange`, `onPlacementChange`.
  Imports `he` for all labels. No Hebrew hard-coded.

- `src/lib/grid-cms/adapters/rgl-types.ts` — **types only, no runtime code,
  no RGL package**. Defines:
  - `RglLayoutItem` — mirrors RGL's layout item shape (`i/x/y/w/h` plus
    optional constraint/flag fields)
  - `RglLayout` — array of `RglLayoutItem`
  - `RglResponsiveLayouts` — partial map of `lg/md/sm` → `RglLayout`,
    matching our `desktop/tablet/mobile` breakpoints
  - `RglAdapterContract` — interface describing `toRglItem`, `fromRglItem`,
    `toRglLayout`, `fromRglLayout` — the four functions a future
    `rgl-adapter.ts` must satisfy
  - Documents the 1-based ↔ 0-based conversion formulas for col/row

- `src/lib/grid-cms/adapters/index.ts` — public surface of the adapter layer.
  Re-exports all four types from `rgl-types.ts`. Documents that when the
  visual editor is added, `rgl-adapter.ts` goes here and must only be imported
  by editor-only components (not by the renderer or schema).

### Files Updated

- `src/components/admin/pages/StructuredLayoutEditor.tsx`:
  - Removes direct imports of `WidgetPropsEditor` and `WidgetPlacementEditor`
    (now used only inside `WidgetEditorPanel`).
  - Adds import of `WidgetEditorPanel`.
  - Replaces the 70-line `<li>` map body with a compact `<WidgetEditorPanel>`
    call passing all state and callbacks as props.
  - Updates JSDoc to reflect delegation pattern.
  - No behavior change — all state, handlers, and layout logic remain in
    `StructuredLayoutEditor`.

### Adapter Boundary Design Notes

The adapter boundary enforces that:
1. The canonical `GridPageLayout` schema never references RGL types.
2. The public `GridPageRenderer` never imports from the adapter layer.
3. When RGL is installed, only the editor interaction layer (client components
   under `src/components/admin/`) will import from `adapters/`.
4. The conversion is explicit: `col − 1 = x`, `row − 1 = y`, `colSpan = w`,
   `rowSpan = h`.

### Validation — Session 10

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan: no matches outside `src/lib/i18n/he.ts`.
React Grid Layout scan: no matches in `src/`.

## Multi-section Structured Editor — Session 11

### Status

`StructuredLayoutEditor` now supports editing all sections in a page layout.
This is still the structured editor only: no drag/drop, no resize handles, no
React Grid Layout runtime import, no database schema changes, and no remote
Supabase operations.

Capabilities added:
- Render every section with `layout.sections.map(...)`.
- Add a new section with default section settings.
- Remove a section when more than one section exists.
- Edit per-section `maxWidth`, `background`, and `paddingY` settings.
- Add widgets to a specific section, with desktop row stacking computed inside
  that section only.
- Edit widget props and desktop placement in any section.
- Save the full multi-section layout through the existing protected draft save
  route.
- Live preview continues to use `GridPageRenderer` and renders sections in
  layout order.

### Files Created

- `src/components/admin/pages/SectionEditorPanel.tsx` — client-compatible
  section panel. Renders the section header, settings controls, remove-section
  action, widget list, widget add buttons, and delegates each widget row to
  `WidgetEditorPanel`. All fixed labels come from `he.ts`.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — adds pure immutable section helpers:
  `addSection`, `removeSection`, `updateSectionSettings`, and
  `addWidgetToSection`. `addWidgetToFirstSection` remains as a compatibility
  helper and now delegates to `addWidgetToSection`.
- `src/components/admin/pages/StructuredLayoutEditor.tsx` — now owns
  section-aware handlers, renders all sections, adds the add-section button,
  and passes section-specific callbacks into `SectionEditorPanel`.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels for adding/removing sections,
  section settings, and all `maxWidth` / `background` / `paddingY` option
  labels.
- `docs/state/PROJECT_STATE.md` — documents the multi-section editor slice,
  validation, scans, manual test notes, and the next recommended step.

### Validation — Session 11

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]        → ƒ (Dynamic)
  /admin/pages/[pageId]/layout → ƒ (Dynamic)
  /preview/[slug]              → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open page detail.
3. Add section.
4. Change section background, padding, and maxWidth.
5. Add widgets to different sections.
6. Edit widget props in different sections.
7. Edit placement in different sections.
8. Remove a widget.
9. Remove a section when more than one exists.
10. Save draft.
11. Reload and confirm all sections persist.
12. Confirm preview renders all sections in order.

## Protected Publish Flow — Session 12

### Status

A protected publish flow now exists for CMS pages. It promotes the current page
record to published without changing layout, title, slug, settings, SEO fields,
or database schema.

Draft save and publish are intentionally separate:
- Draft save: `POST /admin/pages/[pageId]/layout` saves the submitted layout
  and sets `status = "draft"`.
- Publish: `POST /admin/pages/[pageId]/publish` sets `status = "published"`
  and `published_at = new Date().toISOString()`.

No versioning, scheduling, visual editor work, drag/drop, resize handles,
React Grid Layout installation/import, schema changes, remote Supabase access,
or external CMS integration were added.

### Files Created

- `src/app/admin/pages/[pageId]/publish/route.ts` — protected admin POST route
  under `/admin/**`. Reads only `pageId` from route params and calls
  `publishPage`.
- `src/components/admin/pages/PublishPageButton.tsx` — client component that
  posts to the publish route, shows loading/success/error/already-published
  states, and calls `router.refresh()` on success. All fixed labels come from
  `he.ts`.

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — adds `publishPage({ pageId })`.
  It validates UUID shape like `updatePageLayoutDraft`, uses the existing
  secret-key CMS Supabase client server-side only, updates only `status` and
  `published_at`, and returns `{ ok: true }` or `{ ok: false; error }`.
- `src/app/admin/pages/[pageId]/page.tsx` — renders `PublishPageButton`
  separately from `StructuredLayoutEditor`, so saving a draft does not
  auto-publish and publishing does not submit editor state.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels and explanatory copy for the
  publish action.
- `docs/state/PROJECT_STATE.md` — documents the publish flow, validation,
  scans, manual test notes, and the next recommended step.

### Validation — Session 12

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]         → ƒ (Dynamic)
  /admin/pages/[pageId]/layout  → ƒ (Dynamic)
  /admin/pages/[pageId]/publish → ƒ (Dynamic)
  /preview/[slug]               → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open page detail.
3. Make a layout change.
4. Save draft.
5. Confirm status becomes draft.
6. Click publish.
7. Confirm status becomes published.
8. Confirm `published_at` is set.
9. Open `/preview/[slug]` and confirm it renders.
10. Make another draft change.
11. Confirm status returns to draft after draft save.
12. Publish again.

## Page Metadata Editing — Session 13

### Status

Basic page metadata editing now exists on the admin page detail route. It is
separate from layout editing and separate from publishing.

The three page actions are intentionally distinct:
- Metadata save: `POST /admin/pages/[pageId]/metadata` updates `title`, `slug`,
  `description`, `seo_title`, `seo_description`, and sets `status = "draft"`.
- Layout save: `POST /admin/pages/[pageId]/layout` updates only `layout` and
  sets `status = "draft"`.
- Publish: `POST /admin/pages/[pageId]/publish` updates only `status` and
  `published_at`.

No database schema changes, React Grid Layout installation/import, drag/drop,
resize handles, remote Supabase access, or external CMS integration were added.

### Slug Handling

`updatePageMetadata` normalizes slugs server-side:
- trims whitespace
- lowercases
- replaces whitespace with hyphens
- allows English letters, numbers, Hebrew letters, and hyphens
- removes unsupported characters
- collapses repeated hyphens
- rejects an empty normalized slug

Unique slug conflicts are returned as `{ ok: false, error: "slug_conflict" }`.

### Files Created

- `src/app/admin/pages/[pageId]/metadata/route.ts` — protected admin POST route
  under `/admin/**`. Reads only the expected metadata JSON fields and calls
  `updatePageMetadata`.
- `src/components/admin/pages/PageMetadataEditor.tsx` — client component with
  local form state for title, slug, description, SEO title, and SEO
  description. Posts to the metadata route, shows loading/success/error states,
  and calls `router.refresh()` on success. All fixed labels come from `he.ts`.

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — adds `updatePageMetadata(input)`.
  It validates page ID, title, and slug; normalizes optional text fields;
  updates only metadata fields plus `status = "draft"`; does not update layout
  or `published_at`; and returns `{ ok: true }` or `{ ok: false; error }`.
- `src/app/admin/pages/[pageId]/page.tsx` — renders `PageMetadataEditor` near
  the metadata section while keeping `StructuredLayoutEditor` and
  `PublishPageButton` as separate actions.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels, notes, states, and validation
  messages for the metadata editor.
- `docs/state/PROJECT_STATE.md` — documents the metadata editing slice,
  validation, scans, manual test notes, and next recommended step.

### Validation — Session 13

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]          → ƒ (Dynamic)
  /admin/pages/[pageId]/layout   → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata → ƒ (Dynamic)
  /admin/pages/[pageId]/publish  → ƒ (Dynamic)
  /preview/[slug]                → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open page detail.
3. Change title.
4. Change slug.
5. Save metadata.
6. Confirm status becomes draft.
7. Confirm page list shows updated title and slug.
8. Publish.
9. Confirm `/preview/[new-slug]` renders.
10. Confirm old slug no longer renders unless another page uses it.
11. Confirm layout did not change during metadata save.

## Create Page Flow — Session 14

### Status

`/admin/pages` now includes a basic inline create-page form. It creates a new
draft page for `local-site`, redirects to the new page detail route on success,
and leaves editing, publishing, duplicate, archive, and delete flows separate.

New pages are created with:
- `site_id` from active site slug `local-site`
- `title` from the form
- normalized `slug` from the form
- `status = "draft"`
- `page_kind = "standard"`
- `layout = createDefaultGridPageLayout()`
- `settings = {}`
- `description = null`
- `seo_title = null`
- `seo_description = null`
- `published_at = null`

Note: the requested normal page kind maps to the existing schema value
`standard`. The current database constraint does not allow `page`, and this task
explicitly did not change the schema.

No React Grid Layout installation/import, drag/drop, resize handles, schema
changes, remote Supabase access, or external CMS integration were added.

### Files Created

- `src/app/admin/pages/create/route.ts` — protected admin POST route under
  `/admin/**`. Reads only `title` and `slug`, uses `siteSlug = "local-site"`,
  calls `createPage`, and returns `{ ok: true; pageId }` or
  `{ ok: false; error }`.
- `src/components/admin/pages/CreatePageForm.tsx` — client component with title
  and slug inputs, loading/success/error states, and redirect to
  `/admin/pages/[pageId]` on success. All fixed labels come from `he.ts`.

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — adds `createPage(input)` and exports
  shared `normalizePageSlug(slug)`. `updatePageMetadata` now uses the shared
  slug normalizer. `createPage` validates title and slug, looks up the active
  site, inserts a draft page with default empty layout, and handles unique slug
  conflicts as `slug_conflict`.
- `src/app/admin/pages/page.tsx` — replaces the disabled new-page button with
  `CreatePageForm` while keeping the existing pages table and read-only row
  behavior for existing pages.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels, notes, states, and validation
  messages for the create-page form.
- `docs/state/PROJECT_STATE.md` — documents the create-page flow, validation,
  scans, manual test notes, and next recommended step.

### Validation — Session 14

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages                    → ƒ (Dynamic)
  /admin/pages/create             → ƒ (Dynamic)
  /admin/pages/[pageId]           → ƒ (Dynamic)
  /admin/pages/[pageId]/layout    → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata  → ƒ (Dynamic)
  /admin/pages/[pageId]/publish   → ƒ (Dynamic)
  /preview/[slug]                 → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open `/admin/pages`.
3. Create a page with title and slug.
4. Confirm redirect to `/admin/pages/[newPageId]`.
5. Confirm status is draft.
6. Confirm default layout exists.
7. Add section/widget.
8. Save draft.
9. Publish.
10. Confirm `/preview/[slug]` renders after publish.
11. Try duplicate slug and confirm graceful error.

## Safe Archive Page Flow — Session 15

### Status

Page detail now includes a safe archive action. Archiving is not deletion and
does not duplicate any content. It keeps the database record and changes only
the page status to `archived`.

Archive behavior:
- `POST /admin/pages/[pageId]/archive` updates only `status = "archived"`.
- It does not update layout, title, slug, description, settings, SEO fields, or
  `published_at`.
- Because public preview fetches only published pages, archived pages stop
  rendering at `/preview/[slug]`.
- Admin page list still includes archived pages with the existing archived
  status badge.
- Publishing an archived page again remains possible through the existing
  publish action.

No hard delete, duplicate flow, React Grid Layout installation/import, drag/drop,
resize handles, schema changes, remote Supabase access, or external CMS
integration were added.

### Files Created

- `src/app/admin/pages/[pageId]/archive/route.ts` — protected admin POST route
  under `/admin/**`. Reads only `pageId` from route params and calls
  `archivePage`.
- `src/components/admin/pages/ArchivePageButton.tsx` — client component that
  asks for browser confirmation, posts to the archive route, shows
  loading/success/error/already-archived states, and calls `router.refresh()` on
  success. All fixed labels come from `he.ts`.

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — adds `archivePage({ pageId })`.
  It validates UUID shape, uses the existing secret-key CMS Supabase client
  server-side only, updates only `status`, and returns `{ ok: true }` or
  `{ ok: false; error }`.
- `src/app/admin/pages/[pageId]/page.tsx` — renders `ArchivePageButton` next to
  `PublishPageButton` as a separate secondary/danger action while keeping
  metadata save, layout save, and publish behavior unchanged.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels, confirmation copy, status
  text, and explanatory copy for archiving.
- `docs/state/PROJECT_STATE.md` — documents the archive flow, validation,
  scans, manual test notes, and next recommended step.

### Validation — Session 15

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]          → ƒ (Dynamic)
  /admin/pages/[pageId]/archive  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout   → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata → ƒ (Dynamic)
  /admin/pages/[pageId]/publish  → ƒ (Dynamic)
  /preview/[slug]                → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open `/admin/pages`.
3. Open a published page detail.
4. Archive it.
5. Confirm status becomes archived.
6. Confirm page remains visible in admin list with archived status.
7. Confirm `/preview/[slug]` no longer renders.
8. Publish it again.
9. Confirm status becomes published and preview renders again.
10. Confirm no data, layout, or metadata was deleted.

## Safe Duplicate Page Flow — Session 16

### Status

Page detail now includes a safe duplicate action. Duplicating creates a new
draft page from an existing source page and never overwrites, publishes, or
modifies the source page.

Duplicate behavior:
- `POST /admin/pages/[pageId]/duplicate` fetches the source page and inserts a
  new draft page.
- The duplicate copies `site_id`, `page_kind`, `layout`, `settings`,
  `description`, `seo_title`, and `seo_description`.
- The duplicate gets a title based on the source title plus `Copy`, a unique
  slug such as `source-slug-copy`, and `published_at = null`.
- The duplicate is always created with `status = "draft"`.
- The source page is not updated.

No hard delete, React Grid Layout installation/import, drag/drop, resize
handles, schema changes, remote Supabase access, or external CMS integration
were added.

### Files Created

- `src/app/admin/pages/[pageId]/duplicate/route.ts` — protected admin POST route
  under `/admin/**`. Reads only `pageId` from route params and calls
  `duplicatePage`.
- `src/components/admin/pages/DuplicatePageButton.tsx` — client component that
  asks for browser confirmation, posts to the duplicate route, shows
  loading/success/error states, and redirects to the new page detail route on
  success. All fixed labels come from `he.ts`.

### Files Updated

- `src/lib/cms/admin-page-actions.ts` — adds `duplicatePage({ pageId })`.
  It validates UUID shape, fetches the source page with the existing secret-key
  CMS Supabase client server-side only, computes a unique copy slug for the same
  site, inserts a draft copy, and returns `{ ok: true; pageId }` or
  `{ ok: false; error }`.
- `src/app/admin/pages/[pageId]/page.tsx` — renders `DuplicatePageButton` next
  to publish and archive actions while keeping metadata save, layout save,
  publish, and archive behavior unchanged.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels, confirmation copy, status
  text, and explanatory copy for duplicating.
- `docs/state/PROJECT_STATE.md` — documents the duplicate flow, validation,
  scans, manual test notes, and next recommended step.

### Validation — Session 16

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]            → ƒ (Dynamic)
  /admin/pages/[pageId]/archive    → ƒ (Dynamic)
  /admin/pages/[pageId]/duplicate  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout     → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata   → ƒ (Dynamic)
  /admin/pages/[pageId]/publish    → ƒ (Dynamic)
  /preview/[slug]                  → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open `/admin/pages`.
3. Open a page detail.
4. Duplicate it.
5. Confirm redirect to the new page detail.
6. Confirm duplicate is draft.
7. Confirm duplicate has copied layout, settings, and metadata.
8. Confirm `published_at` is null.
9. Confirm source page was not changed.
10. Confirm duplicate slug is unique.
11. Duplicate the same source multiple times and confirm suffix increments.

## Visual Editor RGL Plan — Session 17

### Status

A technical planning and architecture document for the React Grid Layout
integration has been created. No runtime code was written. No packages were
installed. No behavior was changed.

### File Created

- `docs/visual-editor-rgl-plan.md` — 10-section plan covering:
  1. **Purpose** — RGL as editor interaction layer only (drag/drop, resize,
     placement). Not DB schema, not public renderer dependency.
  2. **Current architecture** — `GridPageLayout` canonical, `col/row/colSpan/rowSpan`
     vs RGL's `x/y/w/h`, adapter boundary, CSS Grid renderer.
  3. **Package installation plan** — `react-grid-layout` package name, CSS import
     requirements (`styles.css` × 2), where CSS imports must and must not live.
  4. **Adapter implementation plan** — `rgl-adapter.ts` implementing
     `RglAdapterContract`; all four functions with exact conversion formulas
     (`x = col−1`, `y = row−1`, `w = colSpan`, `h = rowSpan`); registry
     constraint mapping for `minW/maxW/minH/maxH`; defensive clamping via
     `updateWidgetPlacement`.
  5. **Editor component plan** — `GridVisualEditor`, `GridVisualSectionEditor`,
     `GridVisualWidgetFrame` in `src/components/admin/pages/visual-editor/`;
     coexistence strategy with `StructuredLayoutEditor`.
  6. **Integration plan** — four stages: (1) install + adapter + read-only,
     (2) drag/resize on desktop, (3) responsive breakpoints, (4) UX polish.
  7. **Safety boundaries** — explicit table of which files may/must not import
     RGL; RGL output is transient editor state only.
  8. **Validation checklist** — build commands, Hebrew scan, renderer/schema
     boundary scan, full RGL presence scan.
  9. **Risks** — hydration, CSS leakage, coordinate mismatch, RTL canvas,
     breakpoint mapping, editor state sync; with mitigations for each.
  10. **Next concrete coding task** — implement `rgl-adapter.ts` conversion
      functions without installing RGL, with manual round-trip assertions.

### Decision

React Grid Layout remains **not installed**. The next coding task is to
implement and validate the adapter conversion functions in isolation.

### Validation — Session 17

No code files were changed. Validation confirmed unchanged from previous session:

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success (all routes unchanged)
```

## RGL Adapter Implementation — Session 18

### Status

The RGL adapter conversion functions are implemented in isolation without
installing or importing React Grid Layout. This is still not the visual editor:
no editor components, drag/drop, resize handles, runtime behavior changes,
database schema changes, package installs, or package manifest changes were
made.

Adapter behavior:
- `toRglItem` maps internal `WidgetPlacement` to the local RGL-like item shape:
  `i = widgetId`, `x = col - 1`, `y = row - 1`, `w = colSpan`, `h = rowSpan`.
- `fromRglItem` maps back to the internal shape:
  `widgetId = i`, `col = x + 1`, `row = y + 1`, `colSpan = w`, `rowSpan = h`.
- `toRglLayout` and `fromRglLayout` map arrays through the single-item helpers.
- Numeric values are defensively normalized to finite integers, with `x/y`
  clamped to zero or higher and internal `col/row/colSpan/rowSpan` clamped to
  one or higher.
- The current `RglAdapterContract` does not include widget type or registry
  context, so `minW/maxW/minH/maxH` enrichment is intentionally deferred until
  the visual editor can pass widget context.

React Grid Layout remains **not installed**. `package.json` and
`package-lock.json` were not modified.

### Files Created

- `src/lib/grid-cms/adapters/rgl-adapter.ts` — concrete adapter implementation
  satisfying `RglAdapterContract` using only local RGL-like types.
- `src/lib/grid-cms/adapters/rgl-adapter.assertions.ts` — manual TypeScript
  round-trip assertions for representative placements and array conversion.
  This file is not imported by runtime app code.

### Files Updated

- `src/lib/grid-cms/adapters/index.ts` — exports the adapter functions and
  `rglAdapter` object while keeping type exports available.
- `docs/state/PROJECT_STATE.md` — documents the adapter implementation,
  validation, scans, and next recommended step.

### Validation — Session 18

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]            → ƒ (Dynamic)
  /admin/pages/[pageId]/archive    → ƒ (Dynamic)
  /admin/pages/[pageId]/duplicate  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout     → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata   → ƒ (Dynamic)
  /admin/pages/[pageId]/publish    → ƒ (Dynamic)
  /preview/[slug]                  → ƒ (Dynamic)
```

React Grid Layout dependency scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: no matches.

Targeted renderer/schema boundary scan:

```powershell
rg "Rgl|rgl" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package manifest check:

```powershell
git diff -- package.json package-lock.json
```

Result: no diff.

## RGL Read-only Visual Canvas — Session 19

### Status

React Grid Layout is installed and the admin page detail route now renders an
experimental read-only visual editor canvas for the first section only. This is
Stage 1 of the visual editor plan.

Behavior:
- `StructuredLayoutEditor` remains unchanged and remains the only editor that
  saves layout drafts.
- The experimental visual editor receives the normalized `GridPageLayout` from
  the page detail Server Component.
- It renders only `layout.sections[0]`.
- It converts `section.layouts.desktop` through `toRglLayout(...)`.
- It renders the matching section widgets inside RGL items using
  `WidgetRenderer`.
- RGL is configured with 12 columns and `rowHeight = 56`.
- Dragging and resizing are disabled at grid level and item level.
- No `onLayoutChange` handler is wired.
- No save route is called.
- No layout state is mutated.
- The grid canvas is wrapped in `dir="ltr"` so RGL's left-based coordinates are
  not mirrored by the RTL admin shell.
- RGL compaction is disabled with `noCompactor` so Stage 1 preserves authored
  row positions exactly.

No database schema changes, remote Supabase access, external CMS integration,
drag/drop behavior, resize handles, or public renderer changes were added.

### Package Changes

- `react-grid-layout@2.2.3` was added as a runtime dependency.
- No `@types/react-grid-layout` package was added because the installed package
  includes TypeScript declarations.
- No unrelated packages were intentionally installed. The package lock includes
  transitive dependencies required by `react-grid-layout`.
- `npm install` reported 2 moderate vulnerabilities; no audit fix was run
  because that would change unrelated dependency versions.

### CSS Import Location

The RGL CSS imports live in:

- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`

Imports:

```ts
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
```

Next.js 16 build accepted the colocated component-level package CSS imports.
The CSS was not imported in `src/app/layout.tsx`, `src/app/preview/**`, or the
public renderer.

### Files Created

- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — client
  component that renders the Stage 1 experimental visual editor panel, first
  section only, read-only.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  client component that imports RGL CSS, uses `GridLayout`, measures container
  width with `useContainerWidth`, converts desktop placements with
  `toRglLayout`, and renders widgets in read-only RGL items.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — renders `GridVisualEditor` after
  `StructuredLayoutEditor`, while keeping the structured editor, persisted
  visual preview, and JSON debug panels unchanged.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels and explanatory copy for the
  experimental visual editor panel.
- `package.json` and `package-lock.json` — add `react-grid-layout`.
- `docs/state/PROJECT_STATE.md` — documents the RGL install, read-only canvas,
  CSS import location, validation, scans, manual test notes, and next step.

### Validation — Session 19

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]            → ƒ (Dynamic)
  /admin/pages/[pageId]/archive    → ƒ (Dynamic)
  /admin/pages/[pageId]/duplicate  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout     → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata   → ƒ (Dynamic)
  /admin/pages/[pageId]/publish    → ƒ (Dynamic)
  /preview/[slug]                  → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Forbidden RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

Package diff check:

```powershell
git diff -- package.json package-lock.json
```

Result: `react-grid-layout` added to `package.json`, with required transitive
dependencies in `package-lock.json`; no `@types/react-grid-layout` was needed.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open `/admin/pages`.
3. Open a page detail with widgets.
4. Confirm the structured editor still works.
5. Confirm the experimental visual editor canvas renders the first section.
6. Confirm widgets appear in their expected positions.
7. Confirm nothing can be dragged or resized.
8. Confirm save draft still uses `StructuredLayoutEditor`, not RGL.
9. Confirm `/preview/[slug]` still works.
10. Confirm public preview has no RGL dependency.

## RGL Stage 2A Desktop Drag/Resize — Session 20

### Status

The admin visual editor now supports desktop drag and resize for the first
section only. This remains an incremental visual-editor slice:

- First section only.
- Desktop breakpoint only.
- Local `GridPageLayout` state only.
- Draft save through the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No raw RGL `x/y/w/h` layout is persisted.
- `StructuredLayoutEditor` remains unchanged and still available.
- Public preview and public renderer remain RGL-free.

### Behavior

- `GridVisualEditor` now receives `pageId` and `initialLayout`, owns local
  `GridPageLayout` state, renders the first section from that state, and has
  its own visual-editor draft save button.
- `GridVisualSectionEditor` enables RGL drag and resize for desktop placements.
- RGL `onLayoutChange` is converted back to internal `WidgetPlacement[]` with
  `fromRglLayout` through `applyRglLayoutToSection`.
- Only `section.layouts.desktop` is updated.
- `section.widgets`, `section.settings`, and tablet/mobile layouts are
  preserved.
- RGL items are enriched with widget registry constraints:
  `minW/maxW/minH/maxH`.
- The grid canvas stays `dir="ltr"` to avoid RTL coordinate mirroring.
- RGL compaction remains disabled with `noCompactor`, preserving authored row
  positions.

### Files Updated

- `src/lib/grid-cms/adapters/rgl-adapter.ts` — adds
  `applyRglLayoutToSection(section, rglLayout)`, which converts RGL items back
  to internal placements and updates only `layouts.desktop` immutably.
- `src/lib/grid-cms/adapters/index.ts` — exports
  `applyRglLayoutToSection`.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — now owns
  local layout state, handles first-section updates, saves drafts through the
  existing layout route, shows saving/saved/error states, and calls
  `router.refresh()` on successful save.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  enables desktop drag/resize, wires `onLayoutChange`, converts RGL layout back
  to internal placements, and adds widget constraint enrichment.
- `src/app/admin/pages/[pageId]/page.tsx` — passes `pageId` and
  `initialLayout` into `GridVisualEditor`.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels and notes for visual-editor
  save state, drag/resize behavior, and first-section-only limitation.
- `docs/state/PROJECT_STATE.md` — documents Stage 2A, validation, scans,
  manual test notes, and next recommended step.

### Validation — Session 20

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]            → ƒ (Dynamic)
  /admin/pages/[pageId]/archive    → ƒ (Dynamic)
  /admin/pages/[pageId]/duplicate  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout     → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata   → ƒ (Dynamic)
  /admin/pages/[pageId]/publish    → ƒ (Dynamic)
  /preview/[slug]                  → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Forbidden RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open `/admin/pages`.
3. Open a page detail with at least two widgets in first section.
4. Drag a widget.
5. Resize a widget.
6. Confirm local visual canvas updates.
7. Click visual editor save draft.
8. Refresh.
9. Confirm placement persisted in JSON and visual editor.
10. Confirm `StructuredLayoutEditor` sees the updated placement.
11. Confirm public `/preview/[slug]` still renders through `GridPageRenderer`.
12. Confirm no raw RGL `x/y/w/h` is stored in `pages.layout`.

## RGL Stage 2B All-section Desktop Editing — Session 21

### Status

The admin visual editor now supports desktop drag and resize across all page
sections. This remains desktop-only visual editing over the canonical internal
layout model.

Scope:
- All sections are rendered with `layout.sections.map(...)`.
- Desktop breakpoint only.
- Local `GridPageLayout` state only.
- Draft save through the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No raw RGL `x/y/w/h` layout is persisted.
- Section creation/removal remains in `StructuredLayoutEditor` for now.
- `StructuredLayoutEditor` remains unchanged and available.
- Public preview and public renderer remain RGL-free.

### Behavior

- `GridVisualEditor` replaces only the matching section in local state via
  `handleSectionChange(sectionId, nextSection)`.
- `GridVisualSectionEditor` continues to edit one section at a time and emits a
  complete `GridSection` upward.
- Each visual section now renders a section header before its RGL canvas.
- Section settings, widgets, and tablet/mobile layouts are preserved when a
  desktop RGL layout changes.
- RGL item constraint enrichment remains active through `widgetRegistry`.
- The grid canvas remains `dir="ltr"` to avoid RTL coordinate mirroring.
- RGL compaction remains disabled with `noCompactor`, preserving authored row
  positions.

### Files Updated

- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — removes
  first-section-only logic, renders all sections, and replaces only the changed
  section in local canonical `GridPageLayout` state.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  accepts `sectionIndex`, renders a translated section label above each canvas,
  and keeps desktop-only drag/resize behavior.
- `src/lib/i18n/he.ts` — adds/updates fixed Hebrew labels for all-section
  visual editing and section labels.
- `docs/state/PROJECT_STATE.md` — documents Stage 2B, validation, scans,
  manual test notes, and next recommended step.

### Validation — Session 21

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success
  /admin/pages/[pageId]            → ƒ (Dynamic)
  /admin/pages/[pageId]/archive    → ƒ (Dynamic)
  /admin/pages/[pageId]/duplicate  → ƒ (Dynamic)
  /admin/pages/[pageId]/layout     → ƒ (Dynamic)
  /admin/pages/[pageId]/metadata   → ƒ (Dynamic)
  /admin/pages/[pageId]/publish    → ƒ (Dynamic)
  /preview/[slug]                  → ƒ (Dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Forbidden RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Log in.
2. Open page detail with multiple sections.
3. Drag a widget in section 1.
4. Resize a widget in section 2.
5. Save visual editor draft.
6. Refresh.
7. Confirm placements persist in JSON.
8. Confirm `StructuredLayoutEditor` shows updated placements per section.
9. Confirm public preview renders all sections through `GridPageRenderer`.
10. Confirm no raw RGL `x/y/w/h` is stored in `pages.layout`.
11. Confirm section settings and widgets are preserved.

## RGL Stage 2B All-section Rendering Fix — Session 21

### Status

The previous Stage 2B implementation was still reported as showing only section
1 in the UI. This follow-up makes the all-section rendering path explicit in
`GridVisualEditor` and adds visible diagnostics so the editor reports how many
sections and widgets are present in local canonical state.

### Fix

- `GridVisualEditor` now uses explicit `localLayout` state and renders with
  `localLayout.sections.map(...)`.
- `GridVisualEditor` syncs local state when `initialLayout` changes, so a
  refreshed page detail view does not keep an older one-section snapshot.
- There is no `localLayout.sections[0]`, `firstSection`, or one-item section
  slice in the visual editor code path.
- `handleSectionChange(sectionId, nextSection)` replaces only the matching
  section by id in local `GridPageLayout` state.
- The visual editor now displays total section and widget counts.
- `GridVisualSectionEditor` shows each section label and the widget count for
  that section.
- Empty sections remain visible with the translated empty state.
- Save still posts the full canonical `GridPageLayout` to
  `POST /admin/pages/[pageId]/layout`; raw RGL `x/y/w/h` values are not stored.

### Files Updated

- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx`
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`
- `src/lib/i18n/he.ts`
- `docs/state/PROJECT_STATE.md`

### Validation — Session 21 Fix

```
npx next typegen  -> success
npx tsc --noEmit  -> 0 errors
npm run build     -> success
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

Forbidden RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

First-section-only source scan:

```powershell
rg "sections\[0\]|firstSection|slice\(0,\s*1\)|slice" src/components/admin/pages/visual-editor
```

Result: no matches.

## Next Recommended Step

**Add a visual editor mode toggle / clearer UX so the user can choose between Structured Editor and Visual Editor, while both operate on the same canonical layout model**

Keep persistence routed through `POST /admin/pages/[pageId]/layout` and do not
persist raw RGL layout objects.

## Safety Rules

- Do not use the previous Chamama website repo as a codebase.
- Do not introduce WordPress, PHP, Payload, Sanity, Strapi, Prisma, or any external CMS unless explicitly approved.
- Do not make remote Supabase changes.
- Do not use service role keys in client code.
- Do not store editor-library-specific layout as the canonical DB model.
- Do not add features outside the current phase unless explicitly requested.
- Always preserve Hebrew as UTF-8.
- Keep RTL support from the beginning.
- Update this file after meaningful changes.
