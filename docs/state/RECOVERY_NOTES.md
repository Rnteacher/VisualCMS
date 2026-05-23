# RECOVERY_NOTES — Grid CMS Platform

Local environment recovery procedures, OAuth setup, and known schema issues.
Current state lives in [PROJECT_STATE.md](PROJECT_STATE.md).

---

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

### 3. Add secret to `.env.local` (not committed to git)

```
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET=your-google-client-secret
```

Note: `supabase status` will report `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET` as unset if this env var is not set. Set it in `.env.local` and restart Supabase before testing Google OAuth end to end.

### 4. Restart Supabase

```powershell
supabase stop
supabase start
```

---

## Supabase Local Start / Reset / Migration

### Normal start

```powershell
supabase start
```

### Apply pending migrations (without resetting data)

```powershell
supabase migration up
```

Use this when the local database has the `site_settings` table but is missing the `theme` column (see schema mismatch section below).

### Reset local database (DESTRUCTIVE — deletes all local data)

```powershell
supabase db reset
```

Warning: this deletes local data and recreates the database from migrations and seed data. Do not use it if local data must be preserved.

### Do NOT run

```powershell
# DO NOT RUN:
supabase db push
```

`supabase db push` affects remote Supabase. Never use it in local development for this project. All changes must go through local migrations only.

---

## site_settings.theme Schema Mismatch (Session 46)

### Symptom

Runtime Supabase error:
```
code: "42703"
message: "column site_settings.theme does not exist"
```

### Cause

The initial CMS migration `20260521181553_initial_cms_schema.sql` creates `public.site_settings` with the original legacy shape:

```
id uuid
site_id uuid
branding jsonb
typography jsonb
colors jsonb
seo jsonb
integrations jsonb
created_at timestamptz
updated_at timestamptz
unique constraint on site_id
```

This migration does **not** include a `theme` column.

The theme migration `20260523144644_site_settings_theme.sql` adds the `theme` column idempotently. If this migration has not been applied to the local database, the `theme` column is missing.

### Fix

```powershell
supabase migration up
```

Then restart Next.js and manually retest `/admin/design` color saving.

If the local database is disposable and remains inconsistent:

```powershell
supabase db reset
```

### What the theme migration does

- If `public.site_settings` does not exist: creates the table with `theme`, `branding`, `updated_at`.
- If `public.site_settings` already exists: runs `alter table public.site_settings add column if not exists theme jsonb not null default '{}'::jsonb`.
- Ensures `branding`, `updated_at`, unique index on `site_id`, RLS.
- Seeds `local-site` row.
- Backfills `theme` with `DEFAULT_THEME` JSON for rows where `theme = '{}'::jsonb`.

---

## SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET Issue

If `supabase status` reports `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET` as unset:

1. Obtain the Google OAuth client secret from Google Cloud Console.
2. Add to `.env.local`:
   ```
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET=your-secret-here
   ```
3. Run:
   ```powershell
   supabase stop
   supabase start
   ```

This env var must be present before Supabase starts for Google OAuth to work end to end.

---

## How to Test Auth (Quick Reference)

### Debug route (no auth required)

1. `supabase start`
2. `npm run dev`
3. Visit `http://localhost:3000/debug/cms`

### Admin login flow

**Prerequisite: Google OAuth must be configured first (see section above).**

1. `supabase start`
2. `npm run dev`
3. Visit `http://localhost:3000/admin` — should redirect to `/admin/login`
4. Click "כניסה עם Google"
5. Authenticate with Google
6. Should redirect back to `/admin`
7. Logout button in sidebar should end the session and redirect to `/admin/login`

---

## Known Limitations

- No role-based authorization yet. Any authenticated Google user (with a valid Supabase session) can access `/admin/**`. Role-based restrictions are a future task.
- `/admin` static routes are prerendered at build time but protected at request time by the proxy. This is correct behavior for Next.js.
- Google OAuth login requires an internet connection (cannot work fully offline).
- The proxy calls `supabase.auth.getUser()` on every protected request, which makes a network call to the local Supabase instance. This is fast in local dev.
