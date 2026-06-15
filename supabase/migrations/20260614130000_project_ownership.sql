-- Phase S1 — Projects & ownership foundation.
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- Establishes the ownership substrate every later sharing/teams/locking feature
-- (S2/S3) needs, WITHOUT changing current single-user behaviour:
--   * `profiles` mirrors auth.users (one row per account).
--   * a signup trigger keeps it in sync (exception-safe — can never block login).
--   * `sites` gains a nullable `owner_id` (the workspace owner). Null = legacy /
--     unowned, still visible to the single admin.
--   * RLS gains owner-scoped policies for the AUTHENTICATED (publishable-key)
--     role as defense-in-depth. The admin app uses the SERVICE-ROLE key, which
--     bypasses RLS, so these policies add belt-and-suspenders for the public
--     client only and change nothing about existing admin/public flows.
--
-- Deliberately deferred (speculative until a real workspace/project split + a
-- second account to test against): the `project_id` sub-grouping column on the
-- unit tables, and flipping admin reads/writes to owner-gating.

-- ------------------------------------------------------------
-- profiles (auth.users mirror)
-- ------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;

-- A user can read + update only their own profile. Service role bypasses RLS.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- ------------------------------------------------------------
-- Keep profiles in sync with auth.users.
-- SECURITY DEFINER + exception-safe: a failure here must NEVER block signup.
-- ------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.profiles (id, email, full_name)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
    )
    on conflict (id) do nothing;
  exception when others then
    -- Swallow: never let profile creation break authentication.
    null;
  end;
  return new;
end;
$$;

drop trigger if exists trg_on_auth_user_created on auth.users;
create trigger trg_on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- Backfill profiles for accounts that already exist.
insert into public.profiles (id, email, full_name)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')
from auth.users u
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- sites.owner_id (workspace owner)
-- ------------------------------------------------------------

alter table public.sites
  add column if not exists owner_id uuid references auth.users(id) on delete set null;

create index if not exists idx_sites_owner_id on public.sites(owner_id);

-- Backfill: if EXACTLY ONE account exists locally, it owns all unowned sites.
do $$
declare
  sole_user uuid;
  user_count int;
begin
  select count(*) into user_count from auth.users;
  if user_count = 1 then
    select id into sole_user from auth.users limit 1;
    update public.sites set owner_id = sole_user where owner_id is null;
  end if;
end $$;

-- Owner-scoped defense-in-depth for the authenticated (publishable-key) role.
-- Additive (RLS policies are OR'd) ⇒ never restricts existing public access.
drop policy if exists "Owners manage own sites" on public.sites;
create policy "Owners manage own sites"
on public.sites
for all
to authenticated
using (owner_id is null or owner_id = auth.uid())
with check (owner_id is null or owner_id = auth.uid());
