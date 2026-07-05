-- Phase #19 — per-page Open Graph image.
-- Local-first migration. Additive + idempotent + NON-BREAKING. Do not run remote.
--
-- Adds `pages.og_image`: a per-page OG image (a relative `/media/…` path or an
-- http(s) URL), parallel to the existing `seo_title` / `seo_description` columns.
-- Sanitised in the app (relative-or-http(s) allowlist) before write + emit.

alter table public.pages
  add column if not exists og_image text;
