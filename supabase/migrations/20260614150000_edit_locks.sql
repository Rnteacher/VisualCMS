-- Phase S3 — Edit locking & presence foundation.
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- `edit_locks`: at most ONE active lock per design unit (page|component|pattern).
-- Opening the editor acquires/refreshes the lock; other accounts get read-only
-- + a "X is editing now" chip. Liveness is a heartbeat timestamp — a lock whose
-- `heartbeat_at` is older than the TTL (~60s) is STALE and may be taken over.
--
-- `locked_by_email` is denormalised so the editing-chip can render the holder
-- without a profiles join. Realtime presence transport + the read-only editor
-- UI are deferred to S3b; this is the data + decision substrate.
--
-- RLS: enabled. Any authenticated account may READ locks (to see who's editing);
-- acquire/refresh/release go through the service-role admin (bypasses RLS), so
-- current single-user flows are unchanged.

create table if not exists public.edit_locks (
  id uuid primary key default gen_random_uuid(),

  unit_kind text not null check (unit_kind in ('page', 'component', 'pattern')),
  unit_id uuid not null,

  locked_by uuid not null references auth.users(id) on delete cascade,
  locked_by_email text,

  heartbeat_at timestamptz not null default now(),
  created_at timestamptz not null default now(),

  constraint edit_locks_unit_unique unique (unit_kind, unit_id)
);

create index if not exists idx_edit_locks_heartbeat on public.edit_locks(heartbeat_at);
create index if not exists idx_edit_locks_locked_by on public.edit_locks(locked_by);

alter table public.edit_locks enable row level security;

-- Presence is non-secret: any signed-in account may see who holds a lock.
drop policy if exists "Authenticated read edit locks" on public.edit_locks;
create policy "Authenticated read edit locks"
on public.edit_locks
for select
to authenticated
using (true);
