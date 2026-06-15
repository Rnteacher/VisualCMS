-- Phase S2 — Unit sharing foundation.
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- Adds `unit_shares`: a design unit (page | component | pattern) can be shared
-- with another account at `view` or `edit`. Polymorphic by (unit_kind, unit_id)
-- — units live in different tables, so there is no single FK target.
--
-- A share can target a known account (`shared_with_user_id`) OR a pending email
-- invite (`shared_with_email`), claimed when that account first signs in (the
-- claim flow + invite UI are deferred to S2b — they need a real second account).
--
-- RLS: enabled. The recipient may read shares targeted at them; everything else
-- (create/list-for-unit) goes through the service-role admin. The admin app uses
-- the service-role key (bypasses RLS), so current flows are unchanged.

create table if not exists public.unit_shares (
  id uuid primary key default gen_random_uuid(),

  unit_kind text not null check (unit_kind in ('page', 'component', 'pattern')),
  unit_id uuid not null,

  -- Exactly one target: a resolved account, or a pending email invite.
  shared_with_user_id uuid references auth.users(id) on delete cascade,
  shared_with_email text,

  permission text not null default 'view' check (permission in ('view', 'edit')),

  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint unit_shares_target_check
    check (shared_with_user_id is not null or shared_with_email is not null)
);

-- One share row per (unit, target account) and per (unit, pending email).
create unique index if not exists uq_unit_shares_user
  on public.unit_shares(unit_kind, unit_id, shared_with_user_id)
  where shared_with_user_id is not null;
create unique index if not exists uq_unit_shares_email
  on public.unit_shares(unit_kind, unit_id, lower(shared_with_email))
  where shared_with_email is not null;

create index if not exists idx_unit_shares_unit on public.unit_shares(unit_kind, unit_id);
create index if not exists idx_unit_shares_user on public.unit_shares(shared_with_user_id);

drop trigger if exists trg_unit_shares_updated_at on public.unit_shares;
create trigger trg_unit_shares_updated_at
before update on public.unit_shares
for each row
execute function public.set_updated_at();

alter table public.unit_shares enable row level security;

-- Recipients may read shares addressed to their account (defense-in-depth;
-- admin reads go through the service role).
drop policy if exists "Recipients read own shares" on public.unit_shares;
create policy "Recipients read own shares"
on public.unit_shares
for select
to authenticated
using (shared_with_user_id = auth.uid());
