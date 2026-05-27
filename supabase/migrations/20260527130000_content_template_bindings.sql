-- Content Engine UX Phase 6C: storage foundation for widget-prop bindings.
--
-- Bindings live outside pages.layout and outside WidgetInstance.props.
-- Literal widget props remain the permanent fallback layer.
--
-- Local-only migration. Do not run against remote without explicit approval.
-- Never run `supabase db push` for this migration.

create table public.content_template_bindings (
  id uuid primary key default gen_random_uuid(),

  site_id uuid not null references public.sites(id) on delete cascade,

  -- Transitional page target. Page-based bindings are the only helper-supported
  -- runtime target in this phase.
  page_id uuid references public.pages(id) on delete cascade,

  -- Future template target placeholder. No FK yet because content_templates
  -- does not exist.
  template_id uuid,

  widget_id text not null,
  prop_path text not null,

  content_type_id uuid not null references public.content_types(id) on delete cascade,
  field_id uuid not null references public.content_fields(id) on delete cascade,

  fallback_policy text not null default 'literal',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint content_template_bindings_one_target
    check (
      (page_id is not null and template_id is null)
      or
      (page_id is null and template_id is not null)
    ),

  constraint content_template_bindings_widget_id_nonempty
    check (trim(widget_id) <> ''),

  constraint content_template_bindings_prop_path_nonempty
    check (trim(prop_path) <> ''),

  constraint content_template_bindings_fallback_policy_valid
    check (fallback_policy in ('literal', 'hide'))
);

-- One binding per prop on a widget for a page. Partial indexes keep the future
-- template placeholder independent from the current page target.
create unique index idx_content_template_bindings_page_unique
  on public.content_template_bindings (page_id, widget_id, prop_path)
  where page_id is not null;

create unique index idx_content_template_bindings_template_unique
  on public.content_template_bindings (template_id, widget_id, prop_path)
  where template_id is not null;

create index idx_content_template_bindings_site_page
  on public.content_template_bindings (site_id, page_id);

create index idx_content_template_bindings_site_content_type
  on public.content_template_bindings (site_id, content_type_id);

create index idx_content_template_bindings_site_field
  on public.content_template_bindings (site_id, field_id);

create index idx_content_template_bindings_page_widget
  on public.content_template_bindings (page_id, widget_id);

create trigger trg_content_template_bindings_updated_at
before update on public.content_template_bindings
for each row
execute function public.set_updated_at();

-- Server-only helpers use the Supabase service role key, which bypasses RLS.
-- No public policies are added; binding rows are admin/internal metadata.
alter table public.content_template_bindings enable row level security;
