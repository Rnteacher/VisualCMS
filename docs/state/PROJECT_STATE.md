# PROJECT_STATE — Grid CMS Platform

Updated: 2026-05-23 (session 44 / theme Phase 4G minimal accent-color editor)

## Current Phase

Foundation / visual page editor — page management supports creating draft pages, page metadata editing, draft layout save, protected publish, safe archive, and safe duplicate. Supabase Google OAuth admin auth is in place, admin page list and page detail views read CMS pages from local Supabase, fixed Hebrew UI strings are centralized, the library-agnostic internal grid layout schema and widget registry are defined, and a public read-only GridPageRenderer renders published layouts with normal React/CSS Grid/Tailwind. React Grid Layout is installed and used only inside the admin visual editor. The normal page detail route is now a page settings/metadata screen, not a technical editor/debug page. The protected `/admin/pages/[pageId]/editor` route provides an Elementor-like full-screen visual editor shell with click-to-add widget library, central RGL canvas, selected-section state, section management, and an inspector that edits selected widget props or selected section settings. The inspector also supports local duplicate/delete actions for selected widgets. The full-screen editor tracks dirty local changes, warns before leaving via the page-settings back button, and registers a browser `beforeunload` guard while changes are unsaved. The visual editor has a 3-button breakpoint switcher (desktop / tablet / mobile). Each breakpoint stores a separate canonical `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, or `layouts.mobile`. Drag or resize in any breakpoint writes only to that breakpoint. When a non-desktop breakpoint has no saved placements yet, the canvas falls back to displaying the desktop layout clamped to the breakpoint's column count (4 for mobile, 8 for tablet). The left sidebar now includes a "Responsive Tools" panel with three one-click copy actions: desktop → tablet, desktop → mobile, and tablet → mobile. Each copy action requires browser confirmation before overwriting, applies column clamping (colSpan capped to target column count; col shifted left if overflow), switches the active breakpoint to the target after copy, and marks the layout dirty. The copy helpers (`getBreakpointColumnCount`, `copyBreakpointLayout`) live in `editor-utils.ts` — pure, framework-free, no RGL dependency. The visual editor canvas now shows a device frame label bar above each section list (active breakpoint name · column count · max-width preset) and three zoom levels (100% / 75% / 50%) in the header. Zoom is applied via CSS `transform: scale()` with `transform-origin: top center` on the canvas content wrapper; it is purely visual and does not affect saved layout, RGL coordinates, or breakpoint placements. When zoom is below 100%, an amber note advises that drag/resize is best at 100%. Tablet and mobile canvases are wrapped in a visible device frame (rounded corners, ring, shadow, three-dot header bar) to visually distinguish the constrained canvas from the desktop full-width canvas. The public renderer reads the same canonical breakpoint placements with CSS-only responsive wrappers: mobile uses 4 columns by default, tablet uses 8 columns from `md`, and desktop uses 12 columns from `lg`. Visual editing still saves canonical `GridPageLayout` through the existing protected `/admin/pages/[pageId]/layout` route; no raw RGL layout is persisted. The canonical layout schema and public preview remain library-agnostic and RGL-free.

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

### Responsive breakpoint editor

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Log in and open any page in the full-screen visual editor
4. The editor header should show a segmented 3-button switcher: **מחשב / טאבלט / מובייל**
5. Switching to **טאבלט** with no saved tablet placements should show an amber note ("פריסה זו מבוססת על פריסת מחשב...") and display clamped desktop placements (max 8 cols)
6. Dragging or resizing a widget in tablet mode should dismiss the fallback note on next drag (tablet layout is now saved) and write only to `layouts.tablet`
7. Switching to **מובייל** should similarly fall back to desktop at 4 cols until a drag occurs
8. Saving via "שמירה כטיוטה" should persist all three breakpoint arrays independently in the canonical `GridPageLayout`
9. Canvas widths: desktop fills the panel, tablet is capped at 768 px, mobile at 390 px

### Breakpoint copy actions

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Log in and open any page in the full-screen visual editor
4. Add at least one widget in desktop mode so desktop placements exist
5. In the left sidebar, scroll to **"כלי פריסה רספונסיבית"**
6. Click **"העתק מחשב ← טאבלט"** — confirm the dialog
   - Expected: active breakpoint switches to **טאבלט**; canvas shows copied placements clamped to 8 columns; the amber fallback note is gone (placements now exist for tablet)
7. Adjust a widget position in tablet mode, then click **"העתק טאבלט ← מובייל"** — confirm the dialog
   - Expected: active breakpoint switches to **מובייל**; canvas shows clamped tablet placements (max 4 cols)
8. Switch back to **מחשב** — confirm desktop placements are unchanged
9. Save draft. Refresh the page. Reopen the editor. Confirm all three breakpoint placement arrays persisted.
10. Test that a widget at col 10, colSpan 3 on desktop copies to tablet as col 6, colSpan 2 (clamped to 8 cols) and mobile as col 1, colSpan 1 (clamped to 4 cols).
11. Test cancelling the confirmation dialog — confirm no layout change occurs and active breakpoint does not switch.

### Visual responsive preview polish

1. Ensure Supabase local is running: `supabase start`
2. Start Next: `npm run dev`
3. Log in and open any page in the full-screen visual editor
4. Confirm a device frame label bar appears above the sections list showing e.g. **"מחשב · 12 עמודות"**
5. Switch to **טאבלט** — label should read **"טאבלט · 8 עמודות · 768px"** and the canvas should be wrapped in a device frame (ring + shadow + three-dot bar)
6. Switch to **מובייל** — label should read **"מובייל · 4 עמודות · 390px"** with a narrower device frame (390 px max-width)
7. In the header, click **75%** — confirm canvas visually scales down to 75%; amber "editing best at 100%" note appears; zoom level chip highlights as active
8. Click **50%** — canvas scales further; note remains
9. Click **100%** — canvas returns to normal; note disappears
10. Drag/resize a widget at 100% zoom — confirm layout change saves correctly
11. Save draft at 75% zoom — confirm saved layout is identical to what was saved at 100%; layout is NOT scaled
12. Refresh and re-open editor — confirm zoom resets to 100% on load (zoom is local UI state, not persisted)
13. Open `/preview/[slug]` — confirm public preview renders normally with no RGL dependency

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

## Editor Mode Toggle — Session 22

### Status

The admin page detail view now shows one layout editor at a time. A new client
wrapper lets the user choose between the structured editor and the visual
editor without changing either editor's save behavior.

Scope:
- UX-only mode toggle.
- Structured editor remains the content/settings-oriented editor.
- Visual editor remains the desktop positioning editor.
- Both editors continue to receive the same normalized canonical
  `GridPageLayout`.
- Both editors continue to save drafts through the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No new save routes, schema changes, public renderer changes, preview changes,
  or raw RGL persistence were added.
- Unsaved changes are not autosynced between modes; the UI now tells users to
  save before switching.

### Files Created

- `src/components/admin/pages/PageLayoutEditorTabs.tsx` — client wrapper that
  owns `"structured" | "visual"` mode state, renders tab buttons and guidance
  copy, and mounts only the selected editor.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — replaces separate
  `StructuredLayoutEditor` and `GridVisualEditor` rendering with
  `PageLayoutEditorTabs`, while leaving metadata, publish/archive/duplicate,
  persisted visual preview, and JSON debug sections unchanged.
- `src/lib/i18n/he.ts` — adds fixed Hebrew labels and notes for the editor mode
  toggle.
- `docs/state/PROJECT_STATE.md` — documents the session, validation, scans,
  manual test notes, and next recommended step.

### Validation — Session 22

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open page detail.
2. Confirm only one editor is visible at a time.
3. Switch to structured editor.
4. Edit content, props, or section settings and save draft.
5. Switch to visual editor.
6. Drag or resize widgets and save draft.
7. Refresh and confirm both editors show the saved canonical layout.
8. Confirm public preview still renders through `GridPageRenderer`.

## Grid Direction and Width Parity Fix — Session 23

### Status

The visual editor and public/admin preview now interpret desktop grid
coordinates the same way. The canonical coordinate decision is explicit:
`col: 1` means the leftmost grid column and `col: 12` means the rightmost grid
column, even in the RTL admin/site context.

### Behavior

- `SectionRenderer` keeps section chrome/content inheritance compatible with
  RTL pages, but the CSS grid wrapper that interprets `col`, `row`, `colSpan`,
  and `rowSpan` is forced to `dir="ltr"`.
- Each widget wrapper inside the renderer grid restores `dir="rtl"` so Hebrew
  widget content remains readable and right-to-left.
- The visual editor already uses an LTR RGL canvas; it now also restores
  `dir="rtl"` on each widget item.
- Renderer and visual editor now share the same section max-width helper, so
  `narrow`, `normal`, `wide`, and `full` section settings constrain the visual
  canvas and preview with the same Tailwind width tokens.
- The visual editor canvas wrapper mirrors the renderer's `mx-auto w-full px-4
  sm:px-6 lg:px-8` inner section structure before measuring the RGL canvas.
- No raw RGL `x/y/w/h` values are persisted. Saves still post canonical
  `GridPageLayout` to the existing protected `/layout` route.

### Files Created

- `src/lib/grid-cms/section-style.ts` — shared pure section style helpers:
  `getSectionMaxWidthClass`, `getSectionPaddingYClass`, and
  `getSectionBackgroundClass`.

### Files Updated

- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — uses shared section style
  helpers, forces the placement grid to LTR, and restores RTL direction on
  widget wrappers.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  uses the shared max-width helper, wraps the RGL canvas with the same section
  width/padding structure as the renderer, and keeps widget content RTL.
- `src/lib/i18n/he.ts` — adds fixed Hebrew visual-editor guidance explaining
  LTR grid coordinates, section-width parity, and RTL widget content.
- `docs/state/PROJECT_STATE.md` — documents the parity fix, validation, scans,
  and manual test notes.

### Validation — Session 23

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Create a section with two widgets.
2. Set one widget to `col=1`, `colSpan=6`.
3. Set another widget to `col=7`, `colSpan=6`.
4. Confirm visual editor and preview show the same left/right placement.
5. Change section `maxWidth` to `narrow`, `normal`, `wide`, and `full`.
6. Confirm visual editor canvas width changes in the same way as preview.
7. Drag or resize in the visual editor, save, and refresh.
8. Confirm preview matches saved positions.
9. Confirm text inside widgets remains RTL/readable.

## Elementor-like Visual Editor Route — Session 24

### Product Direction Change

The normal admin page detail route is no longer the place for technical layout
editing, structured editor controls, admin preview panels, or JSON debugging.
The desired page editing flow is now closer to Elementor:

- `/admin/pages` for page listing.
- `/admin/pages/[pageId]` for page settings, metadata, status, and actions.
- `/admin/pages/[pageId]/editor` for the full-screen visual layout editor.
- Widget library sidebar, central visual canvas, and inspector sidebar in the
  editor route.
- No JSON display in the normal page detail UI.

### Status

The protected full-screen visual editor route exists and the normal page detail
route has been simplified to page settings/metadata. The full-screen editor
uses the existing canonical visual editor behavior and keeps saving through the
existing protected layout route.

### Files Created

- `src/app/admin/pages/[pageId]/editor/page.tsx` — protected server route that
  fetches the CMS page by id, normalizes `page.layout`, and renders the
  full-screen visual editor shell.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` —
  client shell with top bar, back-to-settings link, page title/status, save
  draft button, widget library placeholder, central canvas, and inspector
  placeholder.

### Files Updated

- `src/app/admin/pages/[pageId]/page.tsx` — now acts as a page
  settings/metadata screen. It keeps metadata editing, publish/archive/duplicate
  actions, the public preview link for published pages, and a link to open the
  visual editor. It no longer renders `PageLayoutEditorTabs`,
  `StructuredLayoutEditor`, `GridVisualEditor`, read-only admin preview, Layout
  JSON, or Settings JSON.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — can now be
  embedded as a canvas with controlled canonical `GridPageLayout` state, while
  preserving the original panel/default behavior for fallback use.
- `src/lib/i18n/he.ts` — adds fixed Hebrew strings for page settings,
  open-visual-editor action, full-screen editor top bar, widget library, and
  inspector placeholder.
- `docs/state/PROJECT_STATE.md` — documents the UX direction change,
  validation, scans, manual test notes, and next recommended step.

### Notes

- Structured editor code remains in the repository as an internal/fallback
  implementation, but it is no longer rendered in the normal page detail UI.
- The full-screen editor route remains under `/admin/**`, so it is protected by
  the existing admin proxy.
- The visual editor still stores canonical `GridPageLayout` and does not persist
  raw RGL `x/y/w/h`.
- No database schema, save route, public renderer, or preview route changes were
  made.

### Validation — Session 24

```
npx next typegen  -> success
npx tsc --noEmit  -> 0 errors
npm run build     -> success
  /admin/pages/[pageId]/editor -> dynamic protected admin route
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

1. Open `/admin/pages`.
2. Open a page detail route.
3. Confirm the page detail now shows page settings, not technical editor/debug
   UI.
4. Click open visual editor.
5. Confirm `/admin/pages/[pageId]/editor` opens.
6. Confirm the full-screen editor shell appears.
7. Confirm the widget sidebar appears.
8. Confirm the central grid canvas appears.
9. Confirm the inspector/sidebar placeholder appears.
10. Drag or resize widgets in the canvas.
11. Save draft.
12. Return to page settings.
13. Publish.
14. Confirm public preview renders.
15. Confirm no JSON debug is visible in normal UI.

## Visual Inspector Widget Prop Editing — Session 25

### Status

The full-screen visual editor now supports selecting widgets directly from the
canvas and editing their content/settings in the inspector panel. This makes the
visual editor usable for basic widget content editing without returning to the
structured fallback editor.

### Behavior

- `VisualPageEditorShell` owns local canonical `GridPageLayout` state, selected
  widget state, and top-bar draft save state.
- The top-bar save button still posts `{ layout }` to the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- `GridVisualEditor` accepts controlled layout props plus selected widget props
  and emits canonical layout changes upward.
- `GridVisualSectionEditor` accepts selected widget state and selection
  callbacks. Clicking a widget selects it and applies a visible selection ring.
- The inspector shows a no-selection prompt until a widget is selected.
- When a widget is selected, the inspector shows the widget type label and
  renders the existing `WidgetPropsEditor`.
- Inspector field changes call `updateWidgetProps`, update local canonical
  layout immediately, and mark the draft as changed.
- Placement remains visual via drag/resize; raw RGL `x/y/w/h` is still never
  stored.
- Widget insertion from the library sidebar remains a placeholder for the next
  task.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — owns
  selected widget state, looks up selected widgets, renders `WidgetPropsEditor`
  in the inspector, and applies prop edits through `updateWidgetProps`.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — passes
  selected widget state and selection callbacks down to section editors while
  keeping controlled canonical layout updates.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  makes widget frames selectable and visually highlights the selected widget.
- `src/lib/grid-cms/editor-utils.ts` — adds pure `findWidgetById(layout,
  widgetId)` helper for editor-side selection lookup.
- `src/lib/i18n/he.ts` — adds fixed Hebrew strings for selected widget state,
  no-selection prompt, and inspector widget settings title.
- `docs/state/PROJECT_STATE.md` — documents inspector editing, validation,
  scans, manual test notes, and next recommended step.

### Validation — Session 25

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open `/admin/pages/[pageId]/editor`.
2. Click a widget in the canvas.
3. Confirm inspector shows that widget's editable fields.
4. Edit hero heading/subheading or CTA text.
5. Confirm canvas updates immediately.
6. Drag or resize the selected widget.
7. Confirm selection outline remains or can be reselected.
8. Save draft from the top bar.
9. Refresh and confirm props persisted.
10. Confirm page settings route remains clean.
11. Confirm public preview renders edited content after publish.
12. Confirm no raw RGL is stored.

## Visual Widget Insertion — Session 26

### Status

The full-screen visual editor now supports click-to-add widget insertion from
the widget library sidebar. New widgets are inserted into the selected section,
or the first section when no section is selected. If a page has no sections, the
editor creates a default section first and inserts the widget there.

### Behavior

- `VisualPageEditorShell` now owns selected/current section state in addition to
  canonical layout state, selected widget state, and top-bar draft save state.
- Selecting a widget also selects its owning section via `findWidgetById`.
- Clicking a section selects that section and clears a selected widget from a
  different section.
- Widget library entries for `hero`, `richText`, `image`, and `cta` are active
  buttons.
- Adding a widget updates local canonical `GridPageLayout`, selects the newly
  inserted widget, selects the insertion section, and opens the inspector for
  the new widget immediately.
- Insertion uses canonical `WidgetPlacement` values only. It does not store raw
  RGL `x/y/w/h`.
- The sidebar remains click-to-add; drag-from-sidebar is not implemented.
- Draft saving still posts the full canonical layout to the existing protected
  `POST /admin/pages/[pageId]/layout` route.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — adds
  `addWidgetToTargetSection(layout, sectionIdOrNull, widgetType)`, which creates
  a default section when needed, falls back to the first section when no target
  is selected, stacks the widget below existing desktop placements, and returns
  the new layout plus inserted widget/section ids.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — tracks
  selected section state, activates the widget library buttons, inserts widgets
  into the current target section, and selects newly inserted widgets.
- `src/components/admin/pages/visual-editor/GridVisualEditor.tsx` — passes
  selected section state and selection callbacks to section editors.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  makes sections selectable, highlights the selected section, and keeps widget
  clicks tied to both widget and section selection.
- `src/lib/i18n/he.ts` — adds fixed Hebrew UI strings for add-widget and
  selected-section sidebar states.
- `docs/state/PROJECT_STATE.md` — documents visual widget insertion,
  validation, scans, manual test notes, and the next recommended step.

### Validation — Session 26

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open `/admin/pages/[pageId]/editor`.
2. If the page has no sections, click Hero in the widget library.
3. Confirm a section is created and Hero appears in the canvas.
4. Confirm Hero is selected and the inspector opens.
5. Edit Hero props.
6. Add CTA to the same section.
7. Select another section if available, then add Image.
8. Confirm widgets are inserted into the selected section.
9. Drag or resize newly added widgets.
10. Save draft.
11. Refresh and confirm all inserted widgets persisted.
12. Confirm no raw RGL is stored.
13. Confirm public preview renders after publish.

## Visual Section Management — Session 27

### Status

The full-screen visual editor now supports basic section management. Users can
add sections, select sections from the canvas, edit selected section settings in
the inspector, and remove a selected section when more than one section exists.

### Behavior

- `VisualPageEditorShell` reuses the existing pure section helpers:
  `addSection`, `removeSection`, and `updateSectionSettings`.
- The left sidebar now includes an Add Section action above the widget library.
- Adding a section appends a default section, selects it, clears selected widget
  state, and marks the local draft as changed.
- Clicking or focusing a section selects it and clears widget selection so the
  inspector can show section settings.
- Clicking a widget still selects both the widget and its owning section; widget
  selection takes priority in the inspector.
- The inspector shows widget props when a widget is selected, selected-section
  settings when only a section is selected, and the no-selection placeholder
  otherwise.
- The section inspector edits `maxWidth`, `background`, and `paddingY` using
  the canonical `GridSectionSettings` values and existing translated option
  labels.
- Section setting changes update local canonical `GridPageLayout` immediately.
- The visual section canvas now reflects `maxWidth`, `background`, and
  `paddingY` so section setting changes are visible before saving.
- Removing a section requires browser confirmation, is disabled for the last
  remaining section, clears widget selection, and selects the first remaining
  section when possible.
- Draft saving still posts the full canonical layout to the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No raw RGL `x/y/w/h` values are persisted.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — adds
  visual-editor section management controls, selected-section inspector mode,
  safe remove-section behavior, and section setting updates through canonical
  helpers.
- `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` —
  makes section padding/background settings visible in the canvas and preserves
  selected section highlighting.
- `src/lib/i18n/he.ts` — adds fixed Hebrew strings for Add Section, section
  inspector labels, remove-section confirmation, and last-section protection.
- `docs/state/PROJECT_STATE.md` — documents visual section management,
  validation, scans, manual test notes, and next recommended step.

### Validation — Session 27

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open `/admin/pages/[pageId]/editor`.
2. Add a section from the visual editor sidebar.
3. Confirm the new section appears and is selected.
4. Change maxWidth, background, and padding in the inspector.
5. Confirm the canvas updates immediately.
6. Add widgets into the selected section.
7. Select another section and add widgets there.
8. Remove a section when more than one exists.
9. Confirm the last section cannot be removed.
10. Save draft.
11. Refresh and confirm sections, settings, and widgets persisted.
12. Confirm public preview renders after publish.
13. Confirm no raw RGL is stored.

## Visual Widget Actions — Session 28

### Status

The full-screen visual editor inspector now supports duplicate and delete
actions for the selected widget. Users can manage widget instances directly in
the visual editor without returning to the structured fallback editor.

### Behavior

- `removeWidgetFromLayout(layout, widgetId)` remains the canonical delete
  helper and removes the widget plus all matching placements from every
  breakpoint in every section.
- `duplicateWidgetInLayout(layout, widgetId)` was added as a pure helper. It
  finds the source widget and section, creates a fresh widget id, copies the
  source widget type and props, inserts the duplicate into the same section, and
  creates a desktop placement below the existing occupied rows in that section.
- Duplicate keeps tablet/mobile untouched for now because the visual editor is
  still desktop-only.
- The selected-widget inspector now includes a small action area above the prop
  editor.
- Duplicate updates local canonical `GridPageLayout`, selects the duplicate,
  keeps the duplicate's section selected, and immediately shows the duplicate's
  props in the inspector.
- Delete requires browser confirmation, updates local canonical
  `GridPageLayout`, clears selected widget state, and keeps the previous section
  selected when possible.
- Actions are local until the user saves the draft from the top bar.
- Draft saving still posts the full canonical layout to the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No raw RGL `x/y/w/h` values are persisted.

### Files Updated

- `src/lib/grid-cms/editor-utils.ts` — adds
  `duplicateWidgetInLayout(layout, widgetId)` and reuses existing widget removal
  behavior.
- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — adds
  duplicate/delete actions to the selected-widget inspector and wires them to
  canonical layout helpers.
- `src/lib/i18n/he.ts` — adds fixed Hebrew strings for widget actions,
  duplicate/delete labels, confirmation, and status/error text.
- `docs/state/PROJECT_STATE.md` — documents widget actions, validation, scans,
  manual test notes, and next recommended step.

### Validation — Session 28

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open `/admin/pages/[pageId]/editor`.
2. Add a Hero widget.
3. Select the Hero.
4. Duplicate it from the inspector.
5. Confirm the duplicate appears in the same section below existing widgets.
6. Confirm the duplicate is selected.
7. Edit duplicate props.
8. Delete the duplicate.
9. Confirm the canvas updates immediately.
10. Delete another widget.
11. Save draft.
12. Refresh and confirm changes persisted.
13. Confirm no raw RGL is stored.
14. Confirm public preview renders after publish.

## Visual Editor Dirty-State Guard — Session 29

### Status

The full-screen visual editor now tracks local unsaved layout changes and warns
before the user leaves the editor through the page-settings back action or by
refreshing/closing the browser tab.

### Behavior

- `VisualPageEditorShell` owns an `isDirty` flag alongside canonical layout
  state, selected section state, selected widget state, and save state.
- `isDirty` starts as `false` and is reset to `false` whenever a fresh
  `initialLayout` is loaded.
- The shell marks dirty on every local canonical layout mutation:
  drag/resize layout changes, widget prop edits, widget add/delete/duplicate,
  section add/remove, and section settings changes.
- A successful draft save clears `isDirty`.
- A failed draft save keeps `isDirty` true and shows a dirty-aware failure
  message.
- The top bar shows clear saved/unsaved/saving/error state near the save button.
- The old back-to-settings `Link` is now a guarded client button. When dirty,
  it asks for browser confirmation before calling `router.push`.
- While dirty, the shell registers a `beforeunload` listener so browser refresh,
  tab close, or hard navigation receives the standard browser warning.
- The guard is intentionally narrow: it covers the explicit back button and
  browser unload. It does not add custom app-wide route interception.
- Draft saving still posts the full canonical layout to the existing protected
  `POST /admin/pages/[pageId]/layout` route.
- No raw RGL `x/y/w/h` values are persisted.

### Files Updated

- `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx` — adds
  dirty tracking, guarded back-to-settings navigation, top-bar state indicators,
  and a `beforeunload` guard while dirty.
- `src/lib/i18n/he.ts` — adds fixed Hebrew strings for unsaved changes,
  all-saved state, leave-without-saving confirmation, save-before-leaving note,
  and dirty save failure copy.
- `docs/state/PROJECT_STATE.md` — documents dirty-state behavior, validation,
  scans, manual test notes, and next recommended step.

### Validation — Session 29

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. Open `/admin/pages/[pageId]/editor`.
2. Add a widget.
3. Confirm dirty/unsaved indicator appears.
4. Try going back to page settings.
5. Confirm warning appears.
6. Cancel and confirm staying in editor.
7. Save draft.
8. Confirm dirty indicator clears.
9. Try going back again and confirm no warning.
10. Make another unsaved change.
11. Try browser refresh.
12. Confirm browser warns.
13. Confirm no warning after save.
14. Confirm save failure keeps dirty state if possible.

## Responsive Public Renderer — Session 31

### Status

The public `GridPageRenderer` / `SectionRenderer` now renders canonical
responsive breakpoint placements with normal React, CSS Grid, and Tailwind. The
renderer remains library-agnostic and does not import React Grid Layout.

### Behavior

- `SectionRenderer` reads `section.layouts.desktop`, `section.layouts.tablet`,
  and `section.layouts.mobile`.
- The placement grid keeps canonical LTR coordinates with `dir="ltr"`.
- Widget wrappers restore RTL content direction with `dir="rtl"`.
- Grid column counts are responsive:
  - mobile/default: 4 columns
  - tablet/`md`: 8 columns
  - desktop/`lg`: 12 columns
- Each widget renders three breakpoint-specific placement wrappers:
  mobile, tablet, and desktop.
- Tailwind visibility classes ensure only one wrapper is visible at a time:
  mobile below `md`, tablet from `md` to below `lg`, desktop from `lg` upward.
- Each wrapper uses inline CSS Grid placement for its own canonical breakpoint
  placement.
- Current widgets are server-compatible and stateless, so duplicate hidden
  wrappers are acceptable for now. A code comment notes that future interactive
  widgets may need a single-instance responsive placement strategy.
- Fallback behavior is display-only and does not mutate persisted layout:
  - mobile uses mobile placement if present, else tablet, else desktop, clamped
    to 4 columns.
  - tablet uses tablet placement if present, else desktop, clamped to 8 columns.
  - desktop uses desktop placement.
- No raw RGL `x/y/w/h` values are used or persisted.

### Files Created

- `src/lib/grid-cms/renderer/responsive-placement.ts` — pure renderer helper
  for resolving breakpoint placement fallback and clamping placements to the
  active public column count.

### Files Updated

- `src/lib/grid-cms/renderer/SectionRenderer.tsx` — renders responsive
  breakpoint wrappers and uses `grid-cols-4 md:grid-cols-8 lg:grid-cols-12`.
- `docs/state/PROJECT_STATE.md` — documents responsive public rendering,
  fallback behavior, validation, scans, manual test notes, and next recommended
  step.

### Validation — Session 31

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

Full RGL presence scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Result: matches only in
`src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual flow:

1. In the visual editor, create different placements for desktop, tablet, and
   mobile.
2. Save draft.
3. Publish the page.
4. Open `/preview/[slug]`.
5. Resize the browser and confirm desktop width shows desktop placement.
6. Confirm tablet width shows tablet placement.
7. Confirm mobile width shows mobile placement.
8. Confirm fallback works when tablet/mobile placement is empty.
9. Confirm Hebrew text remains RTL.
10. Confirm no RGL dependency exists in preview/renderer.

## Theme / Branding Architecture Plan — Session 34

### Status

A comprehensive planning document for the global branding / design token
architecture has been created. This is documentation only — no runtime changes,
no migrations, no new routes, no packages, no database schema changes were made.

### File Created

- `docs/theme-branding-plan.md` — 14-section architecture planning document
  covering:
  1. **Purpose** — global branding / design token system for the CMS platform
  2. **Non-goals** — no runtime implementation in this session
  3. **Guiding constraints** — Hebrew/RTL compatibility, no extra packages, CSS
     custom property strategy, server-component-first injection
  4. **`SiteTheme` TypeScript model** — `ColorPalette`, `TypographyTokens`,
     `RadiusTokens`, `SpacingTokens`, `ShadowTokens`, `ButtonTokens`; full
     TypeScript type definitions for all token groups
  5. **Storage recommendation** — `site_settings` table, Option A for MVP: one
     row per site with `theme jsonb` + `branding jsonb` columns; no migration
     created yet
  6. **CSS custom property naming** — `--cms-color-primary`,
     `--cms-font-heading`, `--cms-grid-gap`, etc.; all properties namespaced
     under `--cms-` to avoid conflicts
  7. **Future file structure** — `src/lib/theme/schema.ts`,
     `src/lib/theme/default-theme.ts`, `src/lib/theme/css-vars.ts`,
     `src/lib/cms/site-theme.ts`,
     `src/components/theme/ThemeVariables.tsx`
  8. **`buildCssVars(theme: SiteTheme): React.CSSProperties`** — pure mapping
     function for CSS variable injection via a Server Component
  9. **Hebrew-compatible Google Fonts** — Assistant, Heebo, Rubik, Varela
     Round, Secular One, Alef, Noto Sans Hebrew; `next/font/google` CSS
     variable mode
  10. **7 named theme presets** — `clean`, `pleasant`, `formal`, `playful`,
      `subversive`, `newspaper`, `high_tech`
  11. **Widget integration notes** — how widgets consume `--cms-color-primary`
      etc. without hard-coding values
  12. **5-phase implementation plan** — pure TS → Supabase migration → renderer
      → admin UI → deep widget integration
  13. **Safety boundaries table** — which files may/must not create CSS vars or
      import theme helpers
  14. **Validation checklist + next concrete coding task** — Phase 1 only:
      `schema.ts` + `default-theme.ts` + `css-vars.ts`, pure TypeScript, no DB

### Key Decisions Recorded

- **Storage model**: `site_settings` table (Option A) — one row per site, JSONB
  columns `theme` and `branding`; recommended for MVP.
- **CSS injection**: a `ThemeVariables` Server Component applies
  `<div style={buildCssVars(theme)}>` in the layout, so tokens are available
  as CSS custom properties everywhere without client JS.
- **Font strategy**: `next/font/google` with CSS variable mode; Hebrew fonts
  (Heebo, Assistant, Rubik, etc.) are first-class considerations.
- **Phase 1 boundary**: `schema.ts` + `default-theme.ts` + `css-vars.ts` are
  pure TypeScript, no Supabase, no migrations, no runtime changes.

### Validation — Session 34

```
npx next typegen  → ✓ Types generated successfully
npx tsc --noEmit  → 0 errors
npm run build     → ✓ success, 19 routes, all clean
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches (renderer/schema/preview clean)
RGL full scan     → matches only in GridVisualSectionEditor.tsx (expected)
```

## Theme Phase 1 Pure TypeScript Layer - Session 35

### Status

Phase 1 of the theme / branding architecture is implemented as a pure
TypeScript layer. This session created only framework-agnostic theme types,
default token values, and a CSS custom property mapping helper.

No database migrations were created. No Supabase schema changes were made. No
routes, public renderer behavior, widget renderers, admin UI, packages, React
components, RGL imports, or Supabase imports were added.

### Files Created

- `src/lib/theme/schema.ts` - exports `ThemeVersion`, `ColorPalette`,
  `TypographyTokens`, `RadiusTokens`, `SpacingTokens`, `ShadowTokens`,
  `ButtonStyle`, `ButtonTokens`, and `SiteTheme`.
- `src/lib/theme/default-theme.ts` - exports `DEFAULT_THEME: SiteTheme` with a
  conservative neutral blue-gray palette, Heebo headings, Assistant body text,
  valid CSS lengths/shadows, and filled button style.
- `src/lib/theme/css-vars.ts` - exports pure
  `buildCssVars(theme: SiteTheme): Record<string, string>`, mapping every
  `SiteTheme` token to the required `--cms-*` custom property.
- `src/lib/theme/index.ts` - pure barrel export for theme types,
  `DEFAULT_THEME`, and `buildCssVars`.

### Validation - Session 35

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 19 app routes)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/theme src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Next Recommended Step

Create the Supabase `site_settings` migration and seed default theme for
`local-site`, then add a server-only `getSiteTheme(siteSlug)` loader that
normalizes theme JSON against `DEFAULT_THEME`.

## Theme Phase 2 Storage + Loader - Session 36

### Status

Theme Phase 2 is implemented as local Supabase storage plus a server-only read
layer. The theme can now be stored in `public.site_settings.theme`, seeded for
`local-site`, read through a CMS helper, and normalized against
`DEFAULT_THEME` before use.

No public renderer integration was added. `/preview/[slug]` is not wrapped with
theme variables yet. No admin UI, routes, page save routes, packages, client
Supabase imports, RGL imports, or widget renderer changes were added.

### Migration

- `supabase/migrations/20260523144644_site_settings_theme.sql`
  - Creates `public.site_settings` if it does not exist.
  - Adds the Phase 2 `theme jsonb not null default '{}'::jsonb` column for
    existing local databases where the initial migration already created
    `site_settings`.
  - Keeps `branding jsonb`, `updated_at`, a unique site index, RLS enabled, and
    the existing `public.set_updated_at()` trigger helper when present.
  - Seeds the JSON equivalent of `DEFAULT_THEME` for `local-site`.
  - Uses `on conflict (site_id) do nothing` for insert safety and fills
    `theme` only when an existing local row still has `{}`.

### Files Created / Updated

- `src/lib/theme/normalize-theme.ts` - pure
  `normalizeSiteTheme(raw: unknown): SiteTheme` helper. It deep-merges valid
  partial JSON over `DEFAULT_THEME`, validates primitive field types, validates
  `buttons.style`, and always returns a complete `SiteTheme`.
- `src/lib/theme/index.ts` - exports `normalizeSiteTheme`.
- `src/lib/cms/site-theme.ts` - server-only `getSiteTheme(siteSlug)` helper
  using the secret-key CMS Supabase client. Missing sites/settings and
  Supabase read errors gracefully fall back to the normalized default theme.

### Validation - Session 36

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 19 app routes)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Next Recommended Step

Theme Phase 3 - create `ThemeVariables` Server Component and wrap
`/preview/[slug]` with `getSiteTheme("local-site")`, then migrate only a small
safe visual token first, such as `--cms-grid-gap`, without deep widget restyling
yet.

## Theme Phase 3 Minimal Preview Integration - Session 37

### Status

Theme Phase 3 minimal renderer integration is complete. Public preview now
loads the active normalized theme for `local-site`, injects the theme as CSS
custom properties through a server-compatible wrapper, and consumes only the
first safe visual token: `--cms-grid-gap`.

No database schema changes, migrations, save route changes, admin UI, packages,
deep widget restyling, color/font/background restyling, RGL imports, or client
Supabase usage were added.

### Files Created / Updated

- `src/components/theme/ThemeVariables.tsx` - server-compatible component that
  accepts `theme: SiteTheme` and `children`, calls `buildCssVars(theme)`, and
  renders a plain `<div>` with those CSS custom properties.
- `src/app/preview/[slug]/page.tsx` - keeps existing published page lookup and
  not-found behavior, then reads `getSiteTheme("local-site")` server-side and
  wraps the successful preview render in `ThemeVariables`.
- `src/lib/grid-cms/renderer/SectionRenderer.tsx` - removes the static
  placement-grid `gap-6` class and uses inline `gap:
  var(--cms-grid-gap, 1rem)` on the existing LTR placement grid. Widget
  wrappers still restore RTL content direction.

### Validation - Session 37

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 19 app routes)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Next Recommended Step

Theme Phase 4A - add an admin design/branding read-only view that displays the
active theme tokens for `local-site`, without editing yet.

## Theme Phase 4A Read-Only Admin Design View - Session 38

### Status

Theme Phase 4A is implemented as a read-only admin design / branding view at
`/admin/design`. The route remains a Server Component and loads the active
normalized theme for `local-site` through the server-only `getSiteTheme`
helper.

The page displays the active theme version plus all current token groups:
colors, typography, radii, spacing, shadows, and buttons. Color tokens include
small swatches. Typography, radii, spacing, shadows, and button tokens are
shown in simple read-only token/value tables.

### Files Updated

- `src/app/admin/design/page.tsx` - replaces the placeholder with a dynamic
  server-rendered read-only theme token dashboard. It uses `connection()` so
  theme loading happens at request time, not during static build.
- `src/lib/i18n/he.ts` - adds the fixed Hebrew labels for the admin design
  read-only view under `he.admin.design`.

### Preview Card

The admin page includes a small local preview card wrapped with
`ThemeVariables`. The preview card uses active CSS variables directly for text,
surface, border, heading/body fonts, button color, and button radius. This is
admin-only and does not restyle public widgets.

### Boundaries

No editing was added. No database schema changes, migrations, save route
changes, API routes, packages, RGL imports, client Supabase usage, or service
key exposure were added.

### Validation - Session 38

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, /admin/design dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Next Recommended Step

Theme Phase 4B - add a minimal admin theme editor for only one safe token
first: `spacing.gridGap`, saving into `site_settings.theme`, with server-side
normalization before update.

## Theme Phase 4B Minimal Grid-Gap Editor - Session 39

### Status

Theme Phase 4B is implemented as the first minimal admin theme edit path. The
only editable token is `spacing.gridGap`. The admin design page remains a
Server Component and now renders a small client editor island for this single
token while keeping the existing read-only token tables and local
`ThemeVariables` preview card.

No database schema changes, migrations, package changes, page layout save route
changes, public renderer changes beyond the existing `--cms-grid-gap`
consumption, full theme editor, RGL imports, client Supabase usage, or service
key exposure were added.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` - server-only
  `updateSiteGridGap({ siteSlug, gridGap })` helper. It validates the site slug,
  accepts only conservative CSS length values (`0`, `px`, `rem`, `em`), rejects
  empty/unsafe CSS such as semicolons, `url`, and `var(`, loads the existing
  `site_settings.theme`, normalizes it, updates only `spacing.gridGap`,
  normalizes again, and writes the next theme back without touching `branding`.
- `src/app/admin/design/theme/grid-gap/route.ts` - protected nested admin POST
  route. It accepts `{ gridGap }`, always targets `local-site`, calls the
  server-only helper, and returns the existing `{ ok, error }` JSON pattern.
- `src/components/admin/design/GridGapEditor.tsx` - focused Client Component
  for editing only the grid gap token. It posts to the protected admin route,
  shows saving/success/error states, and calls `router.refresh()` after a
  successful save.
- `src/app/admin/design/page.tsx` - renders `GridGapEditor` above the spacing
  token table with `initialGridGap={theme.spacing.gridGap}`.
- `src/lib/i18n/he.ts` - adds fixed Hebrew labels and messages for the grid-gap
  editor under `he.admin.design`.

### Validation - Session 39

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, /admin/design/theme/grid-gap dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm the current grid gap value appears in the editor and spacing token
   table.
3. Change the value to `0.5rem`.
4. Save.
5. Confirm the success state appears.
6. Confirm the page refreshes and the read-only spacing token display shows
   `0.5rem`.
7. Open `/preview/[slug]`.
8. Confirm grid spacing changes.
9. Try invalid values: empty string, `url(test)`, and `1rem; color:red`.
10. Confirm invalid values are rejected gracefully.
11. Confirm no other theme tokens changed.

### Next Recommended Step

Theme Phase 4C - expand the design editor to a small controlled color editor
for `colors.primary` only, reusing the same server-side normalization/update
pattern.

## Theme Phase 4C Minimal Primary-Color Editor - Session 40

### Status

Theme Phase 4C is implemented as the second minimal admin theme edit path. The
only color token editable in this session is `colors.primary`. The admin design
page remains a Server Component and renders a focused client editor island for
the primary brand color while keeping the existing grid-gap editor, read-only
token tables, color swatches, and local `ThemeVariables` preview card.

No database schema changes, migrations, package changes, page layout save route
changes, full theme editor, broad color editor, public widget restyling, RGL
imports, client Supabase usage, or service key exposure were added.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` - adds server-only
  `updateSitePrimaryColor({ siteSlug, primaryColor })`. It validates the site
  slug, accepts only conservative hex colors (`#RGB` and `#RRGGBB`), rejects
  named colors, `rgb()`/`hsl()`-style values, `var()`, `url()`, semicolons, and
  malformed hex values, normalizes accepted colors to lowercase, updates only
  `colors.primary`, normalizes again, and saves only `site_settings.theme`
  without touching `branding`.
- `src/app/admin/design/theme/primary-color/route.ts` - protected nested admin
  POST route. It accepts `{ primaryColor }`, always targets `local-site`, calls
  the server-only helper, and returns the existing `{ ok, error }` JSON pattern.
- `src/components/admin/design/PrimaryColorEditor.tsx` - focused Client
  Component for editing only the primary color token. It renders a color picker
  and synced hex text input, posts to the protected admin route, shows
  saving/success/error states, and calls `router.refresh()` after a successful
  save.
- `src/app/admin/design/page.tsx` - renders `PrimaryColorEditor` above the
  color swatches with `initialPrimaryColor={theme.colors.primary}` and keeps
  the preview card button using `--cms-color-primary`.
- `src/lib/i18n/he.ts` - adds fixed Hebrew labels and messages for the primary
  color editor under `he.admin.design`.

### Validation - Session 40

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, /admin/design/theme/primary-color dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm the current primary color appears in the editor and colors token
   table.
3. Change the color using the color picker.
4. Confirm the hex field updates.
5. Save.
6. Confirm the success state appears.
7. Confirm the page refreshes and the read-only color token display shows the
   new lowercase hex value.
8. Confirm the admin preview card button/accent updates.
9. Try invalid values: empty string, `red`, `rgb(255,0,0)`, `var(--x)`, `#12`,
   `#zzzzzz`, and `#123456; color:red`.
10. Confirm invalid values are rejected gracefully.
11. Confirm no other theme tokens changed.

### Next Recommended Step

Theme Phase 4D - refactor the duplicated single-token design editor pattern
into a reusable typed token update helper/server action pattern before adding
more tokens.

## Theme Phase 4D Single-Token Update Refactor - Session 41

### Status

Theme Phase 4D is complete as a refactor-only pass. No new editable tokens were
added, and the existing `spacing.gridGap` and `colors.primary` admin edit flows
keep the same route shape, response shape, validation behavior, and UI.

No database schema changes, migrations, package changes, page layout save route
changes, public renderer behavior changes, public widget restyling, RGL
imports, client Supabase usage, service key exposure, or Hebrew UI text changes
were added.

### Server Refactor

- `src/lib/cms/site-theme-actions.ts` now has one internal
  `updateSiteThemeToken({ siteSlug, update })` helper for the duplicated
  server-side persistence flow:
  - validates `siteSlug` is non-empty
  - finds the active site by slug
  - loads the existing `site_settings.theme`
  - normalizes the existing theme
  - applies one typed token update callback
  - normalizes the next theme
  - saves only `site_settings.theme`
  - does not touch `branding`
  - returns the existing stable `{ ok, error }` pattern
- `updateSiteGridGap(...)` remains exported and now validates the grid gap with
  an internal `normalizeGridGapInput(value: unknown)` helper before calling the
  shared persistence helper.
- `updateSitePrimaryColor(...)` remains exported and now validates the primary
  color with an internal `normalizePrimaryColorInput(value: unknown)` helper
  before calling the shared persistence helper.
- Validation behavior is preserved:
  - `spacing.gridGap` accepts only `0`, `px`, `rem`, and `em` values.
  - `spacing.gridGap` rejects empty values, semicolons, `url`, `var(`, and
    arbitrary unsafe CSS.
  - `colors.primary` accepts only `#RGB` and `#RRGGBB`.
  - `colors.primary` normalizes accepted values to lowercase.
  - `colors.primary` rejects named colors, `rgb()`/`hsl()`-style values,
    `var()`, `url()`, semicolons, and malformed hex values.

### Routes And UI

The existing protected admin routes remain stable:

- `src/app/admin/design/theme/grid-gap/route.ts`
- `src/app/admin/design/theme/primary-color/route.ts`

They still call the exported server-only action helpers, still target
`local-site`, and still do not accept arbitrary `siteSlug` from the client.

The existing client editor components were left unchanged because the priority
was server-side duplication removal and a client abstraction would not reduce
enough complexity yet:

- `src/components/admin/design/GridGapEditor.tsx`
- `src/components/admin/design/PrimaryColorEditor.tsx`

### Validation - Session 41

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, existing design token routes dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Save `spacing.gridGap` to `0.5rem`.
3. Confirm it still saves and updates the spacing token table.
4. Save `colors.primary` to a valid hex color.
5. Confirm it still saves and updates the color swatch and preview card.
6. Try invalid grid gap values and confirm rejection still works.
7. Try invalid primary color values and confirm rejection still works.
8. Confirm `branding` is not touched.
9. Confirm no other theme tokens changed.

### Next Recommended Step

Theme Phase 4E - add a minimal controlled editor for `colors.secondary` using
the refactored helper pattern, then consider grouping color token editors into
a small reusable component.

## Theme Phase 4E Minimal Secondary-Color Editor - Session 42

### Status

Theme Phase 4E is implemented as the third minimal admin theme edit path. The
only new editable token is `colors.secondary`. The admin design page remains a
Server Component and now renders a focused client editor island for the
secondary brand color alongside the existing primary-color and grid-gap
editors.

No database schema changes, migrations, package changes, page layout save route
changes, public renderer behavior changes, full theme editor, broad color
editor refactor, RGL imports, client Supabase usage, or service key exposure
were added.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` - adds server-only
  `updateSiteSecondaryColor({ siteSlug, secondaryColor })`. It reuses the
  existing shared internal `updateSiteThemeToken` persistence flow and the same
  conservative hex color validation pattern as the primary-color editor. It
  updates only `theme.colors.secondary`, normalizes before saving, saves only
  `site_settings.theme`, and does not touch `branding`.
- `src/app/admin/design/theme/secondary-color/route.ts` - protected nested
  admin POST route. It accepts `{ secondaryColor }`, always targets
  `local-site`, calls the server-only helper, and returns the existing
  `{ ok, error }` JSON pattern.
- `src/components/admin/design/SecondaryColorEditor.tsx` - focused Client
  Component for editing only the secondary color token. It renders a color
  picker and synced hex text input, posts to the protected admin route, shows
  saving/success/error states, and calls `router.refresh()` after a successful
  save.
- `src/app/admin/design/page.tsx` - renders
  `SecondaryColorEditor initialSecondaryColor={theme.colors.secondary}` near
  the primary-color editor and adds a small admin-only preview badge using
  `--cms-color-secondary`.
- `src/lib/i18n/he.ts` - adds fixed Hebrew labels and messages for the
  secondary color editor under `he.admin.design`.

### Validation - Session 42

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, /admin/design/theme/secondary-color dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm the current secondary color appears in the editor and colors token
   table.
3. Change the color using the color picker.
4. Confirm the hex field updates.
5. Save.
6. Confirm the success state appears.
7. Confirm the page refreshes and the read-only color token display shows the
   new lowercase hex value.
8. Confirm the admin preview card secondary accent updates.
9. Try invalid values: empty string, `red`, `rgb(255,0,0)`, `var(--x)`, `#12`,
   `#zzzzzz`, and `#123456; color:red`.
10. Confirm invalid values are rejected gracefully.
11. Confirm primary color and all other theme tokens did not change.

### Next Recommended Step

Theme Phase 4F - create a small reusable color-token editor component used by
PrimaryColorEditor and SecondaryColorEditor, then use that pattern before
adding more color tokens.

## Theme Phase 4F Reusable Color Token Editor - Session 43

### Status

Theme Phase 4F is complete as a UI refactor-only pass. No new editable theme
tokens were added. The existing `colors.primary` and `colors.secondary` admin
edit flows keep the same routes, request keys, server validation, save
behavior, success/error states, and `router.refresh()` behavior.

No database schema changes, migrations, package changes, page layout save route
changes, public renderer behavior changes, full theme editor, RGL imports,
client Supabase usage, service key exposure, or Hebrew UI text changes were
added.

### Files Created / Updated

- `src/components/admin/design/ColorTokenEditor.tsx` - new reusable Client
  Component for focused hex color token editing. It owns the shared color picker
  and synced hex text input, posts `{ [requestKey]: color }` to the configured
  protected admin route, shows saving/success/error states, keeps server
  validation authoritative, and calls `router.refresh()` after successful
  saves.
- `src/components/admin/design/PrimaryColorEditor.tsx` - now preserves the
  existing `initialPrimaryColor` prop and exported component name, but delegates
  UI behavior to `ColorTokenEditor` with the primary-color route, request key,
  fallback color, placeholder, and existing Hebrew labels.
- `src/components/admin/design/SecondaryColorEditor.tsx` - now preserves the
  existing `initialSecondaryColor` prop and exported component name, but
  delegates UI behavior to `ColorTokenEditor` with the secondary-color route,
  request key, fallback color, placeholder, and existing Hebrew labels.

### Validation - Session 43

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, existing design token routes dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm the primary color editor still renders.
3. Confirm the secondary color editor still renders.
4. Change the primary color using the color picker.
5. Confirm the hex field updates and save still works.
6. Change the secondary color using the text input.
7. Confirm the color picker updates and save still works.
8. Try invalid values for both editors and confirm server rejection still
   works.
9. Confirm the read-only token table and preview card update after refresh.
10. Confirm no other theme tokens changed.

### Next Recommended Step

Theme Phase 4G - add a minimal controlled editor for `colors.accent` using the
reusable ColorTokenEditor pattern, then consider applying
primary/secondary/accent tokens to selected public widget styles.

## Theme Phase 4G Minimal Accent-Color Editor - Session 44

### Status

Theme Phase 4G is implemented as the fourth minimal admin theme edit path. The
only new editable token is `colors.accent`, and it uses the reusable
`ColorTokenEditor` pattern introduced in Phase 4F.

No database schema changes, migrations, package changes, page layout save route
changes, public renderer behavior changes, full theme editor, public widget
restyling, RGL imports, client Supabase usage, or service key exposure were
added.

### Files Created / Updated

- `src/lib/cms/site-theme-actions.ts` - adds server-only
  `updateSiteAccentColor({ siteSlug, accentColor })`. It reuses the shared
  internal `updateSiteThemeToken` persistence flow and the existing conservative
  hex color validation pattern. It updates only `theme.colors.accent`,
  normalizes before saving, saves only `site_settings.theme`, and does not
  touch `branding`, `colors.primary`, `colors.secondary`, or any other theme
  token.
- `src/app/admin/design/theme/accent-color/route.ts` - protected nested admin
  POST route. It accepts `{ accentColor }`, always targets `local-site`, calls
  the server-only helper, and returns the existing `{ ok, error }` JSON pattern.
- `src/components/admin/design/AccentColorEditor.tsx` - focused wrapper around
  `ColorTokenEditor` for editing only the accent color token. It uses the
  accent-color route, `accentColor` request key, fallback color, placeholder,
  and fixed Hebrew labels from `he.admin.design`.
- `src/app/admin/design/page.tsx` - renders
  `AccentColorEditor initialAccentColor={theme.colors.accent}` near the primary
  and secondary color editors and adds a small admin-only accent rule using
  `--cms-color-accent` in the local preview card.
- `src/lib/i18n/he.ts` - adds fixed Hebrew labels and messages for the accent
  color editor under `he.admin.design`.

### Validation - Session 44

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, /admin/design/theme/accent-color dynamic)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm the current accent color appears in the editor and colors token
   table.
3. Change the color using the color picker.
4. Confirm the hex field updates.
5. Save.
6. Confirm the success state appears.
7. Confirm the page refreshes and the read-only color token display shows the
   new lowercase hex value.
8. Confirm the admin preview card accent updates.
9. Try invalid values: empty string, `red`, `rgb(255,0,0)`, `var(--x)`, `#12`,
   `#zzzzzz`, and `#123456; color:red`.
10. Confirm invalid values are rejected gracefully.
11. Confirm primary color, secondary color, and all other theme tokens did not
    change.

### Next Recommended Step

Theme Phase 5A - apply primary/secondary/accent theme tokens to selected public
widget styles conservatively, starting with CTA and Hero buttons only, without
changing layout or widget schema.

## Theme Settings Read/Save Bugfix and Colors UX Cleanup - Session 45

### Status

Session 45 fixes the theme settings read/save path before continuing to public
widget styling. No new editable theme tokens, database migrations, package
changes, public renderer behavior changes, page layout save route changes, RGL
imports, client Supabase usage, or service key exposure were added.

### Diagnosis

- `getSiteTheme("local-site")` already used `.maybeSingle()` for
  `site_settings`, so a genuinely missing settings row should not be treated as
  an error. The observed `[getSiteTheme:settings]` console error is therefore
  consistent with an unexpected Supabase read failure, most likely a local
  database that has not applied `20260523144644_site_settings_theme.sql` yet or
  local schema drift around `public.site_settings`.
- The migration file itself defines `public.site_settings`, adds `theme`,
  `branding`, and `updated_at` for older local tables, creates a unique
  `site_id` index, enables RLS, seeds `local-site`, and fills `{}` themes for
  the local site with the default theme JSON.
- The color save path previously depended on a separate insert/update branch.
  It now tolerates a missing seed row by normalizing from the default theme and
  using an upsert keyed by `site_id`.

### Files Updated

- `src/lib/cms/site-theme.ts` - keeps the server-only theme loader graceful for
  missing sites and missing settings rows. Expected no-row cases fall back to
  `normalizeSiteTheme(null)` without noisy logging; unexpected Supabase errors
  still log code, message, site slug, and site id context.
- `src/lib/cms/site-theme-actions.ts` - keeps the shared
  `updateSiteThemeToken` flow server-only, reads `theme`, starts from
  `normalizeSiteTheme(null)` when settings are absent, and upserts only the
  normalized theme by `site_id`. Existing `branding` is preserved by leaving it
  out of the update, and new rows use the table default `{}` branding value.
- `src/app/admin/design/page.tsx` - removes the confusing duplicated color UI.
  Primary, secondary, and accent are now shown only through their editable
  cards in the colors section. The read-only swatch grid now shows only
  `background`, `surface`, `text`, `mutedText`, `border`, `danger`, and
  `success`.
- `src/lib/i18n/he.ts` - adds fixed Hebrew labels for editable and read-only
  color groups.

### Validation - Session 45

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 15 static pages)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment. Recommended manual
flow:

1. Open `/admin/design`.
2. Confirm there is no confusing duplication: editable primary, secondary, and
   accent appear once in the colors section, and read-only colors still show
   background, surface, text, mutedText, border, danger, and success.
3. Confirm the console no longer shows noisy `[getSiteTheme:settings]` output
   for expected missing-row cases.
4. Change primary color to a valid hex and save.
5. Confirm success and refreshed value.
6. Change secondary color to a valid hex and save.
7. Confirm success and refreshed value.
8. Change accent color to a valid hex and save.
9. Confirm success and refreshed value.
10. Try invalid values and confirm graceful rejection.
11. Confirm `branding` is not touched.
12. Confirm no other theme tokens changed.
13. Confirm the preview card updates.
14. Confirm `/preview/[slug]` still renders.
15. If the local DB has not applied the theme settings migration, run the
    local-only command `supabase migration up` and retest. Do not run
    `supabase db push` for this task.

### Next Recommended Step

After confirming the color save flow manually, continue to Theme Phase 5A -
apply primary/secondary/accent theme tokens to selected public widget styles
conservatively, starting with CTA and Hero buttons only, without changing layout
or widget schema.

## Local Site Settings Schema Mismatch - Session 46

### Status

Session 46 diagnosed the runtime Supabase error:

```
code: "42703"
message: "column site_settings.theme does not exist"
```

No feature work was continued. No database schema file changes, new migrations,
runtime code changes, package changes, remote Supabase commands, or
`supabase db push` were performed.

### Diagnosis

The initial CMS migration `20260521181553_initial_cms_schema.sql` already
creates `public.site_settings`, but with the original legacy settings shape:

- `id uuid`
- `site_id uuid`
- `branding jsonb`
- `typography jsonb`
- `colors jsonb`
- `seo jsonb`
- `integrations jsonb`
- `created_at timestamptz`
- `updated_at timestamptz`
- unique constraint on `site_id`

The initial migration does not include a `theme` column.

The theme migration `20260523144644_site_settings_theme.sql` is already
idempotent for both relevant cases:

- If `public.site_settings` does not exist, it creates the table with `theme`,
  `branding`, and `updated_at`.
- If `public.site_settings` already exists, it runs
  `alter table public.site_settings add column if not exists theme jsonb not null default '{}'::jsonb;`
- It also ensures `branding jsonb not null default '{}'::jsonb`,
  `updated_at timestamptz not null default now()`, a unique index on
  `site_id`, RLS, the `local-site` seed, and a default-theme backfill for rows
  where `theme = '{}'::jsonb`.

Therefore the runtime error means the local database has the initial
`site_settings` table but has not applied the theme settings migration, or the
local migration state is otherwise out of sync.

### Recovery

Run the local-only migration command:

```powershell
supabase migration up
```

Then restart Next and manually retest `/admin/design` color saving.

If the local database is disposable and remains inconsistent, reset it:

```powershell
supabase db reset
```

Warning: `supabase db reset` deletes local data and recreates the local database
from migrations and seed data. Do not use it if local data must be preserved.

Do not run `supabase db push` for this task.

### Validation - Session 46

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 15 static pages)
```

### Next Step

Run `supabase migration up` locally, restart Next, then manually test
`/admin/design` color saving again. Do not proceed to Theme Phase 5A until this
manual save flow is confirmed.

## Theme Phase 5A Conservative Public Widget Token Usage - Session 47

### Status

Theme Phase 5A is implemented after manual confirmation that `/admin/design`
color saving works. This is a conservative public renderer styling pass:
only the CTA widget button and Hero widget CTA button now consume theme CSS
variables.

No database schema changes, migrations, package changes, save route changes,
admin design editor behavior changes, widget schema changes, layout behavior
changes, broad widget restyling, RGL imports, client Supabase usage, or service
key exposure were added.

### Files Updated

- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx` - the CTA button/link now
  uses `var(--cms-color-primary, #2563eb)` for background color,
  `var(--cms-btn-radius, 0.75rem)` for border radius, and white text. Existing
  props, alignment behavior, content rendering, and layout classes remain
  unchanged.
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx` - the Hero CTA button/link
  now uses `var(--cms-color-primary, #2563eb)` for background color,
  `var(--cms-btn-radius, 0.75rem)` for border radius, and white text. Existing
  hero layout, background image behavior, overlay behavior, and content
  rendering remain unchanged.

### CSS Variables Consumed

- `--cms-color-primary`
- `--cms-btn-radius`

Both usages include fallback values so widgets still render safely if
`ThemeVariables` is absent or CSS variables are missing.

### Intentionally Not Changed

- No widget props or schema changes.
- No page layout save route changes.
- No admin theme editor changes.
- No section restyling beyond the existing `--cms-grid-gap` usage.
- No public widget typography integration yet.
- No secondary/accent public widget styling was forced where the widgets did
  not already have a small matching visual target.

### Validation - Session 47

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 15 static pages)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment after the code change.
Recommended manual flow:

1. Open `/admin/design`.
2. Set primary color to a clearly visible color.
3. Save and confirm it persists.
4. Publish/open `/preview/[slug]`.
5. Confirm CTA widget button uses the primary color.
6. Confirm Hero CTA button uses the primary color.
7. Change primary color again.
8. Confirm preview reflects the new color after refresh.
9. Confirm layout positions did not change.
10. Confirm widget content did not change.
11. Confirm no raw RGL is used in the public renderer.
12. Confirm preview still renders if `ThemeVariables` fallback is absent or CSS
    variables are missing.

### Next Recommended Step

Theme Phase 5B - apply typography tokens conservatively to public preview
wrapper or widget headings/body text, starting with font-family only, without
changing widget schema.

## Theme Phase 5B Conservative Typography Token Usage - Session 48

### Status

Theme Phase 5B is implemented as a font-family-only public renderer pass.
Typography token usage is intentionally limited to the public preview/theme
wrapper and the Hero/CTA widget headings.

No database schema changes, migrations, package changes, save route changes,
admin design editor behavior changes, widget schema changes, layout behavior
changes, font editing UI, font imports, text size changes, heading scale usage,
RGL imports, client Supabase usage, or service key exposure were added.

### Files Updated

- `src/components/theme/ThemeVariables.tsx` - keeps the component
  server-compatible and still injects all theme CSS custom properties. It now
  also applies safe base typography styles to the wrapper:
  `fontFamily: var(--cms-font-body, 'Assistant', sans-serif)` and
  `color: var(--cms-color-text, #0f172a)`.
- `src/lib/grid-cms/renderer/widgets/HeroWidget.tsx` - the Hero heading now
  uses `fontFamily: var(--cms-font-heading, 'Heebo', sans-serif)`. Existing
  layout, background image behavior, overlay behavior, CTA styling, content,
  text sizes, and schema remain unchanged.
- `src/lib/grid-cms/renderer/widgets/CtaWidget.tsx` - the CTA heading now uses
  `fontFamily: var(--cms-font-heading, 'Heebo', sans-serif)`. Existing
  alignment, button styling, content, text sizes, and schema remain unchanged.

### CSS Variables Consumed

- `--cms-font-body`
- `--cms-font-heading`
- `--cms-color-text`

All usages include fallback values so preview rendering remains safe if CSS
variables are missing.

### Intentionally Not Changed

- No `baseFontSizeRem` usage yet.
- No `headingScale` usage yet.
- No parsing or rewriting of raw RichText HTML.
- No admin typography editor.
- No font loading changes or `next/font` integration.
- No public layout or widget schema changes.

### Validation - Session 48

```
npx next typegen  -> success (Types generated successfully)
npx tsc --noEmit  -> 0 errors
npm run build     -> success (Next.js 16.2.6, 15 static pages)
```

Hebrew scan:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Result: no matches.

RGL boundary scan:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Result: no matches.

Package diff:

```powershell
git diff -- package.json package-lock.json
```

Result: no package changes.

### Manual Test Notes

Manual browser testing was not run in this environment after the code change.
Recommended manual flow:

1. Open `/preview/[slug]`.
2. Confirm public preview uses the body font variable.
3. Confirm Hero heading uses the heading font variable.
4. Confirm CTA heading uses the heading font variable.
5. Confirm CTA/Hero buttons still use primary color and button radius.
6. Confirm layout positions did not change.
7. Confirm widget content did not change.
8. Confirm preview still renders if CSS variables are missing due to
   fallbacks.
9. Confirm public renderer remains RGL-free.

### Next Recommended Step

Theme Phase 5C - add minimal admin editing for typography font-family tokens
using controlled font choices only, starting with `typography.headingFontFamily`
and `typography.bodyFontFamily`, without arbitrary font URLs.

## Session 32 Validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success, 19 routes, all clean
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches (renderer/schema/preview clean)
RGL full scan     → matches only in GridVisualSectionEditor.tsx (expected)
```

## Session 33 Validation

```
npx next typegen  → success (✓ Types generated successfully)
npx tsc --noEmit  → 0 errors
npm run build     → success, 19 routes, all clean
Hebrew scan       → no matches outside src/lib/i18n/he.ts
RGL boundary scan → no matches (renderer/schema/preview clean)
RGL full scan     → matches only in GridVisualSectionEditor.tsx (expected)
```

## Next Recommended Step

**Theme Phase 5A - apply primary/secondary/accent theme tokens to selected
public widget styles conservatively, starting with CTA and Hero buttons only,
without changing layout or widget schema.**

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
