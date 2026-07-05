-- Phase E4 — live unit thumbnails (#12).
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- Caches a rendered HTML thumbnail per design unit so the library can show a LIVE
-- preview (renderToStaticMarkup → <iframe>) without re-rendering on every view.
-- Polymorphic by (unit_kind, unit_id) — units live in different tables (pages,
-- reusable_components, …), so there is no single FK target. `content_hash` lets
-- the generator skip re-rendering when the unit's layout is unchanged.
--
-- RLS: enabled with NO permissive policy ⇒ service-role only. The admin app uses
-- the service-role key (bypasses RLS); the thumbnail route reads/writes there.

create table if not exists public.unit_snapshots (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,
  unit_kind text not null,
  unit_id uuid not null,

  -- Hash of the unit's layout; a mismatch means the cached html is stale.
  content_hash text not null,
  -- The rendered thumbnail document (a full, self-contained HTML string).
  html text not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One cached snapshot per unit, per site.
create unique index if not exists uq_unit_snapshots
  on public.unit_snapshots(site_id, unit_kind, unit_id);

alter table public.unit_snapshots enable row level security;

drop trigger if exists trg_unit_snapshots_updated_at on public.unit_snapshots;
create trigger trg_unit_snapshots_updated_at
before update on public.unit_snapshots
for each row
execute function public.set_updated_at();
