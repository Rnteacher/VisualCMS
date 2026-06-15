# Phase S1 — Projects & ownership (foundation)

**Date:** 2026-06-14
**Status:** ◐ Foundation shipped (non-breaking). Owner-gating + project sub-grouping deferred.
**Migration:** `20260614130000_project_ownership.sql` — **applied locally.**
**No package.**

---

## Design reality that shaped the scope

The admin app reads/writes data with the **service-role** key (`createServerClient`), which **bypasses
RLS**. So multi-tenant enforcement for the admin is fundamentally an **application-layer** concern; RLS
is defense-in-depth for the public/publishable-key client. There is also currently **one site**
(`local-site`) and **no multi-account UI**. Therefore S1 ships the **ownership substrate** every later
feature (S2 sharing, S3 locking) needs, **without changing current single-user behaviour** — and defers
the parts that are speculative or untestable until a real second account and a workspace/project split
exist.

## What shipped (migration — additive, idempotent, NON-BREAKING)

- **`profiles`** table mirroring `auth.users` (`id` FK → auth.users, `email`, `full_name`, timestamps).
  RLS on; a user may read/update only their own row (`auth.uid() = id`). Service role bypasses.
- **Signup trigger** `handle_new_user()` — `AFTER INSERT ON auth.users`, **SECURITY DEFINER**, and
  **exception-safe**: the insert is wrapped so a failure can **never block authentication**. Plus a
  one-time backfill for existing accounts.
- **`sites.owner_id`** (nullable FK → auth.users, `ON DELETE SET NULL`). Backfill: if **exactly one**
  local account exists it owns all unowned sites; otherwise `owner_id` stays `null` = legacy/shared
  (the safe choice — never guess an owner).
- **Additive owner-scoped RLS** on `sites` for the `authenticated` role
  (`owner_id is null or owner_id = auth.uid()`). RLS policies are OR'd, so this **never restricts** the
  existing public-read access and changes nothing for the service-role admin.

## What shipped (app layer)

- **`ownership-rules.ts`** (pure, no server imports): `isOwnedBy(ownerId, userId)` — unowned ⇒ any
  signed-in user, owned ⇒ only the owner, signed-out ⇒ nothing; `accessibleToUser(records, userId)`.
- **`ownership.ts`** (server-only): `getCurrentUser()` (cookie session via the publishable-key client),
  `getCurrentUserProfile()` (service-role profile read, falls back to the auth record), re-exports the
  pure rules.
- The **admin sidebar** now surfaces the signed-in identity (email above the logout button); the admin
  layout became `async` to read the session (so `/admin` is now a dynamic route — correct for an
  authenticated shell).

## Verification

- `ownership.assertions.ts` (10): the pure access rule across owned/unowned/null/undefined/signed-out and
  list filtering.
- **DB smoke** (service role, local Supabase): `profiles` queryable; `sites.owner_id` present;
  **creating an auth user via the admin API fired the trigger** and produced a matching profile;
  deleting the user **cascade-removed** the profile. Owner backfill correctly left `local-site` unowned
  because **two** local accounts exist (ambiguous → safe null).
- Full sweep (**103 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · one intentional migration.

## Deferred (the plan's full S1)

These need a **real second account** and a **workspace/project split** to build and test honestly:

- `project_id` sub-grouping column on the unit tables (`pages`, `reusable_components`). It is **redundant
  with `site_id`** until a separate workspace/project concept exists, so adding it now would be dead
  weight.
- Flipping admin reads/writes to **owner-gating** (authorize by ownership, not just login) and the full
  **"anon role gets nothing" RLS rewrite**. The substrate (`owner_id`, `isOwnedBy`) is in place to do
  this when there is a second account to verify against.
- Project switcher in the home sidebar + `/p/[projectSlug]/...` preview routing; `getActiveProjectId()`
  becoming real (still returns the single `DEFAULT_PROJECT_SLUG`).

## Hand-check (the acceptance gate)

The plan's S1 acceptance — **"a second Google account cannot see the first account's units"** — cannot be
exercised by the assertion harness (it needs two real OAuth logins). It is the explicit owner hand-check
once owner-gating is turned on. Today's deliverable is the verified, non-breaking foundation that makes
that step a small, safe change rather than a risky big-bang.
