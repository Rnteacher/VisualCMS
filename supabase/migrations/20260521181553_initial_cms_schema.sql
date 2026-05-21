-- Initial CMS schema for Grid CMS Platform
-- Local-first migration. Do not run against remote without explicit approval.

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Updated-at helper
-- ------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------
-- Sites
-- ------------------------------------------------------------

create table public.sites (
  id uuid primary key default gen_random_uuid(),

  name text not null,
  slug text not null unique,

  primary_domain text,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'archived')),

  locale text not null default 'he-IL',
  direction text not null default 'rtl'
    check (direction in ('rtl', 'ltr')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_sites_updated_at
before update on public.sites
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Site settings
-- Global branding and behavior settings per site
-- ------------------------------------------------------------

create table public.site_settings (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  branding jsonb not null default '{}'::jsonb,
  typography jsonb not null default '{}'::jsonb,
  colors jsonb not null default '{}'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  integrations jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint site_settings_site_unique unique (site_id)
);

create trigger trg_site_settings_updated_at
before update on public.site_settings
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Themes
-- Design presets that can be applied per site/page/template
-- ------------------------------------------------------------

create table public.themes (
  id uuid primary key default gen_random_uuid(),

  site_id uuid references public.sites(id) on delete cascade,

  name text not null,
  slug text not null,

  description text,
  tokens jsonb not null default '{}'::jsonb,
  components jsonb not null default '{}'::jsonb,
  motion jsonb not null default '{}'::jsonb,

  is_system boolean not null default false,
  is_default boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint themes_site_slug_unique unique (site_id, slug)
);

create trigger trg_themes_updated_at
before update on public.themes
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Pages
-- Static and dynamic pages.
-- layout stores our library-agnostic visual grid schema.
-- ------------------------------------------------------------

create table public.pages (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,
  theme_id uuid references public.themes(id) on delete set null,

  title text not null,
  slug text not null,

  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),

  page_kind text not null default 'standard'
    check (page_kind in ('standard', 'template_single', 'template_listing', 'template_archive', 'system')),

  description text,
  seo_title text,
  seo_description text,

  layout jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,

  published_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint pages_site_slug_unique unique (site_id, slug)
);

create index idx_pages_site_id on public.pages(site_id);
create index idx_pages_status on public.pages(status);
create index idx_pages_page_kind on public.pages(page_kind);

create trigger trg_pages_updated_at
before update on public.pages
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Content Types / CPT
-- Example: projects, posts, staff_members, rooms, equipment
-- ------------------------------------------------------------

create table public.content_types (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  name text not null,
  singular_name text not null,
  slug text not null,

  description text,

  icon text,

  has_archive boolean not null default true,
  archive_slug text,

  schema jsonb not null default '{}'::jsonb,
  editor_schema jsonb not null default '{}'::jsonb,

  settings jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint content_types_site_slug_unique unique (site_id, slug)
);

create index idx_content_types_site_id on public.content_types(site_id);

create trigger trg_content_types_updated_at
before update on public.content_types
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Content Entries
-- Entries for custom post types.
-- data stores structured field values according to content_types.schema.
-- ------------------------------------------------------------

create table public.content_entries (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,
  content_type_id uuid not null references public.content_types(id) on delete cascade,
  theme_id uuid references public.themes(id) on delete set null,

  title text not null,
  slug text not null,

  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),

  excerpt text,

  data jsonb not null default '{}'::jsonb,
  layout jsonb,

  seo_title text,
  seo_description text,

  published_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint content_entries_type_slug_unique unique (content_type_id, slug)
);

create index idx_content_entries_site_id on public.content_entries(site_id);
create index idx_content_entries_content_type_id on public.content_entries(content_type_id);
create index idx_content_entries_status on public.content_entries(status);
create index idx_content_entries_published_at on public.content_entries(published_at desc);

create trigger trg_content_entries_updated_at
before update on public.content_entries
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Taxonomies
-- Categories, tags, years, tracks, audiences, etc.
-- ------------------------------------------------------------

create table public.taxonomies (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  name text not null,
  slug text not null,

  description text,

  settings jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint taxonomies_site_slug_unique unique (site_id, slug)
);

create trigger trg_taxonomies_updated_at
before update on public.taxonomies
for each row
execute function public.set_updated_at();

create table public.terms (
  id uuid primary key default gen_random_uuid(),

  taxonomy_id uuid not null references public.taxonomies(id) on delete cascade,
  parent_id uuid references public.terms(id) on delete set null,

  name text not null,
  slug text not null,

  description text,
  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint terms_taxonomy_slug_unique unique (taxonomy_id, slug)
);

create index idx_terms_taxonomy_id on public.terms(taxonomy_id);
create index idx_terms_parent_id on public.terms(parent_id);

create trigger trg_terms_updated_at
before update on public.terms
for each row
execute function public.set_updated_at();

create table public.content_entry_terms (
  entry_id uuid not null references public.content_entries(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete cascade,

  created_at timestamptz not null default now(),

  primary key (entry_id, term_id)
);

create index idx_content_entry_terms_term_id on public.content_entry_terms(term_id);

-- ------------------------------------------------------------
-- Media assets
-- Supabase Storage metadata wrapper
-- ------------------------------------------------------------

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  bucket text not null default 'media',
  path text not null,

  title text,
  alt_text text,
  caption text,

  mime_type text,
  size_bytes bigint,

  width integer,
  height integer,
  duration_seconds numeric,

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint media_assets_site_path_unique unique (site_id, bucket, path)
);

create index idx_media_assets_site_id on public.media_assets(site_id);
create index idx_media_assets_mime_type on public.media_assets(mime_type);

create trigger trg_media_assets_updated_at
before update on public.media_assets
for each row
execute function public.set_updated_at();

-- ------------------------------------------------------------
-- School-specific module placeholders
-- These are intentionally minimal and can evolve later.
-- ------------------------------------------------------------

create table public.school_people (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  full_name text not null,
  slug text not null,

  role_title text,
  bio text,
  email text,
  phone text,

  photo_media_id uuid references public.media_assets(id) on delete set null,

  data jsonb not null default '{}'::jsonb,

  status text not null default 'active'
    check (status in ('active', 'inactive', 'archived')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint school_people_site_slug_unique unique (site_id, slug)
);

create trigger trg_school_people_updated_at
before update on public.school_people
for each row
execute function public.set_updated_at();

create table public.forms (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  title text not null,
  slug text not null,

  description text,

  schema jsonb not null default '{}'::jsonb,
  pdf_template jsonb not null default '{}'::jsonb,
  notification_settings jsonb not null default '{}'::jsonb,

  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint forms_site_slug_unique unique (site_id, slug)
);

create trigger trg_forms_updated_at
before update on public.forms
for each row
execute function public.set_updated_at();

create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),

  form_id uuid not null references public.forms(id) on delete cascade,

  submitter_name text,
  submitter_email text,

  data jsonb not null default '{}'::jsonb,
  signature_data jsonb,
  generated_pdf_media_id uuid references public.media_assets(id) on delete set null,

  status text not null default 'submitted'
    check (status in ('submitted', 'processed', 'archived')),

  created_at timestamptz not null default now()
);

create index idx_form_submissions_form_id on public.form_submissions(form_id);
create index idx_form_submissions_created_at on public.form_submissions(created_at desc);

-- ------------------------------------------------------------
-- Seed initial local site
-- ------------------------------------------------------------

insert into public.sites (name, slug, status, locale, direction)
values ('Grid CMS Platform Local Site', 'local-site', 'active', 'he-IL', 'rtl');

insert into public.site_settings (site_id, branding, typography, colors, seo)
select
  id,
  jsonb_build_object(
    'siteName', 'Grid CMS Platform',
    'logo', null
  ),
  jsonb_build_object(
    'bodyFont', 'Heebo',
    'headingFont', 'Frank Ruhl Libre'
  ),
  jsonb_build_object(
    'primary', '#2c5f50',
    'accent', '#64ff00',
    'background', '#f8f7f4',
    'text', '#111111'
  ),
  jsonb_build_object(
    'defaultTitle', 'Grid CMS Platform',
    'defaultDescription', 'Visual grid-based CMS built with Next.js and Supabase'
  )
from public.sites
where slug = 'local-site';

insert into public.themes (site_id, name, slug, description, tokens, is_system, is_default)
select
  id,
  'Default',
  'default',
  'Default system theme',
  jsonb_build_object(
    'colors', jsonb_build_object(
      'primary', '#2c5f50',
      'accent', '#64ff00',
      'background', '#f8f7f4',
      'text', '#111111'
    ),
    'fonts', jsonb_build_object(
      'body', 'Heebo',
      'heading', 'Frank Ruhl Libre'
    ),
    'radius', jsonb_build_object(
      'sm', '0.5rem',
      'md', '1rem',
      'lg', '1.5rem'
    )
  ),
  true,
  true
from public.sites
where slug = 'local-site';

insert into public.pages (site_id, theme_id, title, slug, status, page_kind, description, layout)
select
  s.id,
  t.id,
  'עמוד בית',
  'home',
  'published',
  'standard',
  'עמוד בית ראשוני לבדיקת מערכת ה-CMS',
  jsonb_build_object(
    'version', 1,
    'sections', jsonb_build_array(
      jsonb_build_object(
        'id', 'section_home_hero',
        'type', 'gridSection',
        'settings', jsonb_build_object(
          'maxWidth', 'wide',
          'background', 'default',
          'paddingY', 'xl'
        ),
        'layouts', jsonb_build_object(
          'desktop', jsonb_build_array(
            jsonb_build_object(
              'widgetId', 'widget_home_hero',
              'col', 1,
              'row', 1,
              'colSpan', 12,
              'rowSpan', 8
            )
          ),
          'tablet', jsonb_build_array(),
          'mobile', jsonb_build_array()
        ),
        'widgets', jsonb_build_array(
          jsonb_build_object(
            'id', 'widget_home_hero',
            'type', 'hero',
            'props', jsonb_build_object(
              'eyebrow', 'Grid CMS Platform',
              'title', 'מערכת CMS ויזואלית מבוססת גריד',
              'subtitle', 'בסיס ראשוני לעורך דפים דינמי עם ווידג׳טים, ערכות עיצוב ותוכן מובנה.',
              'primaryActionLabel', 'כניסה לניהול',
              'primaryActionHref', '/admin'
            )
          )
        )
      )
    )
  )
from public.sites s
join public.themes t on t.site_id = s.id and t.slug = 'default'
where s.slug = 'local-site';

-- ------------------------------------------------------------
-- RLS
-- For now: enable RLS, but keep policies minimal.
-- Public published content can be read anonymously.
-- Writes will later require admin auth and roles.
-- ------------------------------------------------------------

alter table public.sites enable row level security;
alter table public.site_settings enable row level security;
alter table public.themes enable row level security;
alter table public.pages enable row level security;
alter table public.content_types enable row level security;
alter table public.content_entries enable row level security;
alter table public.taxonomies enable row level security;
alter table public.terms enable row level security;
alter table public.content_entry_terms enable row level security;
alter table public.media_assets enable row level security;
alter table public.school_people enable row level security;
alter table public.forms enable row level security;
alter table public.form_submissions enable row level security;

create policy "Public can read active sites"
on public.sites
for select
using (status = 'active');

create policy "Public can read settings for active sites"
on public.site_settings
for select
using (
  exists (
    select 1
    from public.sites
    where sites.id = site_settings.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read themes for active sites"
on public.themes
for select
using (
  exists (
    select 1
    from public.sites
    where sites.id = themes.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read published pages"
on public.pages
for select
using (
  status = 'published'
  and exists (
    select 1
    from public.sites
    where sites.id = pages.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read content types for active sites"
on public.content_types
for select
using (
  exists (
    select 1
    from public.sites
    where sites.id = content_types.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read published content entries"
on public.content_entries
for select
using (
  status = 'published'
  and exists (
    select 1
    from public.sites
    where sites.id = content_entries.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read taxonomies for active sites"
on public.taxonomies
for select
using (
  exists (
    select 1
    from public.sites
    where sites.id = taxonomies.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read terms"
on public.terms
for select
using (
  exists (
    select 1
    from public.taxonomies
    join public.sites on sites.id = taxonomies.site_id
    where taxonomies.id = terms.taxonomy_id
      and sites.status = 'active'
  )
);

create policy "Public can read term links"
on public.content_entry_terms
for select
using (
  exists (
    select 1
    from public.content_entries
    join public.sites on sites.id = content_entries.site_id
    where content_entries.id = content_entry_terms.entry_id
      and content_entries.status = 'published'
      and sites.status = 'active'
  )
);

create policy "Public can read media metadata for active sites"
on public.media_assets
for select
using (
  exists (
    select 1
    from public.sites
    where sites.id = media_assets.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read active school people"
on public.school_people
for select
using (
  status = 'active'
  and exists (
    select 1
    from public.sites
    where sites.id = school_people.site_id
      and sites.status = 'active'
  )
);

create policy "Public can read published forms"
on public.forms
for select
using (
  status = 'published'
  and exists (
    select 1
    from public.sites
    where sites.id = forms.site_id
      and sites.status = 'active'
  )
);