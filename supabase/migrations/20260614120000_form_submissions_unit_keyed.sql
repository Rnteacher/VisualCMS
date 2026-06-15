-- Phase F4 — first-party form submissions for the `form` LEAF WIDGET.
-- Local-first migration. Additive + idempotent. Do not run against remote.
--
-- The initial schema (20260521181553) created `form_submissions` keyed to a
-- `forms` row (the never-built "Forms as Design Unit" model). The shipped F1
-- contact form is instead a LEAF WIDGET living inside a page's layout, so a
-- submission is identified by (page_id, widget_id) — "form identity = unit id"
-- per the master plan. This migration teaches `form_submissions` that shape
-- without dropping the legacy `forms` linkage.
--
-- RLS is left as-is: `form_submissions` has RLS enabled and NO policies, so the
-- anon/publishable role can neither read nor write it. All access goes through
-- the server (service-role) submit endpoint + admin viewer.

-- form_id is no longer required (leaf-widget submissions have no `forms` row).
alter table public.form_submissions
  alter column form_id drop not null;

-- Unit identity + workspace scoping + optional F4 mapping result.
alter table public.form_submissions
  add column if not exists site_id uuid references public.sites(id) on delete cascade;
alter table public.form_submissions
  add column if not exists page_id uuid references public.pages(id) on delete cascade;
alter table public.form_submissions
  add column if not exists widget_id text;
alter table public.form_submissions
  add column if not exists mapped_entry_id uuid references public.content_entries(id) on delete set null;

-- A submission must be reachable EITHER by a legacy form_id OR by a unit ref.
alter table public.form_submissions
  drop constraint if exists form_submissions_identity_check;
alter table public.form_submissions
  add constraint form_submissions_identity_check
  check (form_id is not null or (page_id is not null and widget_id is not null));

create index if not exists idx_form_submissions_page_widget
  on public.form_submissions(page_id, widget_id, created_at desc);
create index if not exists idx_form_submissions_site_id
  on public.form_submissions(site_id);
