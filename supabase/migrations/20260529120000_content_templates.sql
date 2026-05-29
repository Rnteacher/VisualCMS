-- Content Engine Phase 6R: content_templates table.
--
-- Stores the assignment of a page layout as a single (or archive) template
-- for a content type, together with the public route_base segment.
--
-- Design decisions (from docs/content-template-single-model-plan.md §6):
--   - pages remain pure layout documents — no columns added to pages.
--   - template assignment is a separate concern in this table.
--   - one active single template per (site_id, content_type_id) enforced by
--     a partial unique index.
--   - route_base must be lowercase ASCII, start with a letter, and must not
--     be a reserved path segment.
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

create table public.content_templates (
  id               uuid        primary key default gen_random_uuid(),

  site_id          uuid        not null references public.sites(id) on delete cascade,
  content_type_id  uuid        not null references public.content_types(id) on delete cascade,

  -- The page whose layout serves as this template. The page stores the layout
  -- JSONB; this table stores the template assignment metadata.
  page_id          uuid        not null references public.pages(id) on delete cascade,

  -- Template mode: currently only 'single' is supported.
  -- 'archive' and 'listing' are reserved for future phases.
  mode             text        not null default 'single',

  -- URL prefix segment used to build public entry routes:
  --   /<route_base>/<entry_slug>
  -- Must be lowercase ASCII starting with a letter; no slashes.
  route_base       text        not null,

  -- When false this row is a historical / inactive assignment.
  -- Only one active single template per (site_id, content_type_id) is allowed.
  is_active        boolean     not null default true,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  -- Only supported mode at MVP.
  constraint content_templates_mode_valid
    check (mode in ('single', 'archive', 'listing')),

  -- route_base: lowercase ASCII, starts with a letter, allows letters/digits/hyphens.
  constraint content_templates_route_base_format
    check (route_base ~ '^[a-z][a-z0-9-]*$'),

  -- route_base must not be empty (redundant with the format check but explicit).
  constraint content_templates_route_base_nonempty
    check (trim(route_base) <> ''),

  -- Reserved path segments that must not be used as route bases.
  constraint content_templates_route_base_not_reserved
    check (route_base not in ('admin', 'preview', 'auth', 'media', 'debug', 'api'))
);

-- One active single template per content type per site.
-- Partial unique index: only active rows, only mode='single'.
create unique index idx_content_templates_active_single
  on public.content_templates (site_id, content_type_id, mode)
  where is_active = true and mode = 'single';

-- One active route_base per site across all modes.
-- Prevents two templates from claiming the same URL prefix simultaneously.
create unique index idx_content_templates_active_route_base
  on public.content_templates (site_id, route_base)
  where is_active = true;

-- Fast lookup by (site_id, route_base) — used by future public route handler.
create index idx_content_templates_site_route_base
  on public.content_templates (site_id, route_base);

-- Fast lookup by (site_id, content_type_id, mode) — used by admin listing.
create index idx_content_templates_site_content_type_mode
  on public.content_templates (site_id, content_type_id, mode);

-- Fast lookup by page_id — used when the page is edited/archived/deleted.
create index idx_content_templates_page_id
  on public.content_templates (page_id);

create trigger trg_content_templates_updated_at
before update on public.content_templates
for each row
execute function public.set_updated_at();

-- Server-only helpers use the Supabase service role key, which bypasses RLS.
-- No public policies are added; template assignment rows are admin/internal metadata.
alter table public.content_templates enable row level security;
