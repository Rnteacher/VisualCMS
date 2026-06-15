# Phase S3 — Edit locking & presence (foundation)

**Date:** 2026-06-14
**Status:** ◐ Foundation shipped (verifiable). Realtime transport + read-only editor UI deferred to S3b.
**Migration:** `20260614150000_edit_locks.sql` — **applied locally.**
**No package.**

---

## Scope rationale

S3 prevents two people from clobbering each other's edits. The live experience (the editor going
read-only with an "X is editing now" chip, driven by Realtime presence) needs a real second account and
the editor shell, so it's deferred to S3b. Following the S1/S2 precedent, this batch ships the **data +
decision substrate** and proves the full lock lifecycle with a **two-user DB smoke**.

## What shipped

### Migration — `edit_locks`

- **One lock per unit**: unique `(unit_kind ∈ page|component|pattern, unit_id)`.
- `locked_by` (FK → auth.users, cascade) + denormalised `locked_by_email` (so the editing-chip renders
  without a profiles join) + `heartbeat_at` (liveness) + `created_at`.
- Heartbeat indexes for stale sweeps.
- RLS on: **any authenticated account may read** locks (presence is non-secret); acquire/refresh/release
  go through the **service role** (bypasses RLS) ⇒ current single-user flows unchanged.

### Pure rules — `edit-lock-rules.ts` (no server imports)

- `LOCK_TTL_MS = 60_000` — a lock whose heartbeat is older than this is **stale** and may be taken over.
- `isLockStale(heartbeatAt, nowMs, ttlMs?)`.
- `lockStatusFor({ lock, userId, nowMs })` → `free` (none/stale) · `self` (you hold it, live) · `locked`
  (another holds it, live).
- `canAcquireLock(...)` — true when free, stale (takeover), or you already hold it; signed-out ⇒ never.
- `isReadOnlyFor(...)` — true iff someone else holds a live lock.

### Service DAL — `edit-locks.ts` (server-only)

`getEditLock`, `acquireEditLock` (upsert when `canAcquireLock`), `refreshEditLock` (heartbeat, only the
holder), `releaseEditLock` (only the holder), `getLockStatusFor`.

## Verification

- `edit-lock-rules.assertions.ts` (17): staleness boundary (heartbeat exactly at TTL is stale), all
  `lockStatusFor` cases, `canAcquireLock` (free / stale-takeover / self / blocked / signed-out),
  `isReadOnlyFor`.
- **Two-user DB smoke** (service role, local Supabase): A acquires a free lock → B's acquire returns
  `locked` (no write) and B *sees* `locked` → A's heartbeat is aged past the TTL → B **takes over** the
  stale lock → holder is now B → release removes the row.
- Full sweep (**105 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · one intentional migration.

## Deferred (S3b — needs a real second account + the editor shell)

- **Realtime presence transport** (Supabase Realtime, already in supabase-js — no new package) with a
  polling fallback when Realtime is off locally.
- Editor **read-only mode** + the **"X עורך עכשיו"** avatar chip (the mockup's collaborator avatars).
- Lifecycle wiring: **acquire on editor open**, a **heartbeat loop** while editing, **release on leave**,
  and a stale-lock sweep.
- An **atomic** take-over (a Postgres RPC). Today's `acquireEditLock` is read-then-write; the unique
  `(unit_kind, unit_id)` constraint prevents duplicate rows, but a truly simultaneous take-over race is
  deferred with the RPC.

## Hand-check

The live two-editor experience (open the same unit in two accounts → second is read-only with the chip →
first closes → second can take over) is the owner hand-check once S3b's UI + transport land. The
**locking decision logic** underneath is already verified by the two-user smoke + the pure assertions.
