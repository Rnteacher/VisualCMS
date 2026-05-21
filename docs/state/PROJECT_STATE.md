# PROJECT_STATE — Grid CMS Platform

Updated: 2026-05-21

## Current Phase

Foundation / data-backed admin views — Supabase Google OAuth admin auth is in place, read-only admin page list and page detail/debug views read CMS pages from local Supabase, and fixed Hebrew UI strings are centralized.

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
- `src/app/admin/pages/[pageId]/page.tsx` — New read-only page detail/debug route. Shows a back link, title, slug, status badge, page kind, created/updated/published dates, SEO fields, description, layout JSON, and settings JSON. It has no edit/create/delete/duplicate actions and does not include the visual editor.
- `src/lib/i18n/he.ts` — Updated with fixed Hebrew UI strings for the page detail/debug view.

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
- `/admin/pages/[pageId]` is now a real read-only Server Component detail/debug view backed by Supabase local data. It shows page metadata and JSON payloads only; editing and visual grid behavior are intentionally not implemented.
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
6. Expected: `http://localhost:3000/admin/pages/[pageId]` shows the page metadata, SEO fields, description, layout JSON, and settings JSON inside the admin shell. Invalid page IDs render a simple not-found state inside the admin shell.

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

Last run: 2026-05-21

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

## Next Recommended Step

**Roadmap: Phase 1 → Internal layout schema and widget registry types**

Define the internal grid layout TypeScript schema and widget registry types. Still avoid React Grid Layout, editing, create/delete actions, database schema changes, and the visual editor.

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
