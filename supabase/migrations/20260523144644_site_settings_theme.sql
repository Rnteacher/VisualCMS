-- Theme settings storage for Grid CMS Platform.
-- Local-first migration. Do not run against remote without explicit approval.

create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  theme jsonb not null default '{}'::jsonb,
  branding jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings
  add column if not exists theme jsonb not null default '{}'::jsonb;

alter table public.site_settings
  add column if not exists branding jsonb not null default '{}'::jsonb;

alter table public.site_settings
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists idx_site_settings_site_id_unique
on public.site_settings(site_id);

alter table public.site_settings enable row level security;

do $$
begin
  if exists (
    select 1
    from pg_proc
    join pg_namespace on pg_namespace.oid = pg_proc.pronamespace
    where pg_namespace.nspname = 'public'
      and pg_proc.proname = 'set_updated_at'
  )
  and not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_site_settings_updated_at'
      and tgrelid = 'public.site_settings'::regclass
  ) then
    create trigger trg_site_settings_updated_at
    before update on public.site_settings
    for each row
    execute function public.set_updated_at();
  end if;
end;
$$;

insert into public.site_settings (site_id, theme, branding)
select
  id,
  $theme$
  {
    "version": 1,
    "colors": {
      "primary": "#2563eb",
      "secondary": "#0f766e",
      "accent": "#f97316",
      "background": "#f8fafc",
      "surface": "#ffffff",
      "text": "#0f172a",
      "mutedText": "#64748b",
      "border": "#cbd5e1",
      "danger": "#dc2626",
      "success": "#16a34a"
    },
    "typography": {
      "headingFontFamily": "'Heebo', sans-serif",
      "bodyFontFamily": "'Assistant', sans-serif",
      "baseFontSizeRem": 1,
      "headingScale": 1.25
    },
    "radii": {
      "none": "0",
      "sm": "0.25rem",
      "md": "0.375rem",
      "lg": "0.5rem",
      "xl": "0.75rem",
      "full": "9999px"
    },
    "spacing": {
      "sectionPaddingDefault": "2.5rem",
      "cardPaddingDefault": "1.25rem",
      "gridGap": "1.5rem"
    },
    "shadows": {
      "card": "0 1px 3px rgb(15 23 42 / 0.12), 0 1px 2px rgb(15 23 42 / 0.08)",
      "floating": "0 20px 25px -5px rgb(15 23 42 / 0.12), 0 8px 10px -6px rgb(15 23 42 / 0.12)"
    },
    "buttons": {
      "radius": "0.375rem",
      "style": "filled"
    }
  }
  $theme$::jsonb,
  '{}'::jsonb
from public.sites
where slug = 'local-site'
on conflict (site_id) do nothing;

update public.site_settings
set theme = $theme$
  {
    "version": 1,
    "colors": {
      "primary": "#2563eb",
      "secondary": "#0f766e",
      "accent": "#f97316",
      "background": "#f8fafc",
      "surface": "#ffffff",
      "text": "#0f172a",
      "mutedText": "#64748b",
      "border": "#cbd5e1",
      "danger": "#dc2626",
      "success": "#16a34a"
    },
    "typography": {
      "headingFontFamily": "'Heebo', sans-serif",
      "bodyFontFamily": "'Assistant', sans-serif",
      "baseFontSizeRem": 1,
      "headingScale": 1.25
    },
    "radii": {
      "none": "0",
      "sm": "0.25rem",
      "md": "0.375rem",
      "lg": "0.5rem",
      "xl": "0.75rem",
      "full": "9999px"
    },
    "spacing": {
      "sectionPaddingDefault": "2.5rem",
      "cardPaddingDefault": "1.25rem",
      "gridGap": "1.5rem"
    },
    "shadows": {
      "card": "0 1px 3px rgb(15 23 42 / 0.12), 0 1px 2px rgb(15 23 42 / 0.08)",
      "floating": "0 20px 25px -5px rgb(15 23 42 / 0.12), 0 8px 10px -6px rgb(15 23 42 / 0.12)"
    },
    "buttons": {
      "radius": "0.375rem",
      "style": "filled"
    }
  }
  $theme$::jsonb
where site_id in (
  select id
  from public.sites
  where slug = 'local-site'
)
and theme = '{}'::jsonb;
