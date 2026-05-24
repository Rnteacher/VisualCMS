# PROJECT_STATE — Grid CMS Platform

> This document is intentionally concise. Historical session details live in [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md). Recovery procedures and OAuth setup live in [RECOVERY_NOTES.md](RECOVERY_NOTES.md). Reusable validation commands live in [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md).

Updated: 2026-05-24 (session 73 / media Phase 3A: media asset references added to Image/Hero widgets; resolution layer + renderer integration)

---

## Current Phase

Foundation / visual page editor. Page management supports creating draft pages, page metadata editing, draft layout save, protected publish, safe archive, and safe duplicate. Admin auth is Google OAuth only via Supabase. Admin page list and page detail views read CMS pages from local Supabase. Fixed Hebrew UI strings are centralized in `src/lib/i18n/he.ts`. The library-agnostic internal grid layout schema and widget registry are defined. A public read-only `GridPageRenderer` renders published layouts with normal React/CSS Grid/Tailwind.

The normal page detail route is a page settings/metadata screen. The protected `/admin/pages/[pageId]/editor` route provides an Elementor-like full-screen visual editor with click-to-add widget library, central RGL canvas, selected-section state, section management, and an inspector that edits selected widget props or section settings. The inspector also supports local duplicate/delete for selected widgets.

The full-screen editor tracks dirty local changes, warns before leaving via a guarded back button, and registers a `beforeunload` guard while changes are unsaved. The visual editor has a 3-button breakpoint switcher (מחשב / טאבלט / מובייל). Each breakpoint stores a separate `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, or `layouts.mobile`. A "Responsive Tools" panel provides three one-click copy actions with column clamping. Canvas shows device frame label bar and zoom levels (100% / 75% / 50%).

The public renderer reads canonical breakpoint placements with CSS-only responsive wrappers (4 cols mobile, 8 cols tablet `md`, 12 cols desktop `lg`). No raw RGL `x/y/w/h` is ever persisted. Theme is stored in `site_settings.theme`. `ThemeVariables` injects CSS custom properties server-side. Public Hero/CTA buttons consume theme button style variants (`filled`, `outline`, `ghost`) via `.cms-themed-button` CSS class and `[data-cms-button-style]` attribute scoping.

Image and Hero widgets now carry optional media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`). The preview page resolves referenced assets from `media_assets` in a single DB query and passes a `MediaAssetMap` to `GridPageRenderer`. The renderer prefers asset URLs (preview → thumbnail → download) over raw URL fields. Existing layouts with raw URLs are unchanged.

---

## Product Goal

Build a modern visual CMS platform based on:

- Next.js App Router
- TypeScript strict
- Tailwind CSS
- Supabase DB/Auth/Storage
- Visual grid-based page editor
- Widget registry
- Dynamic content model similar to CPT
- Templates for single/listing/archive views
- Theme and branding system
- School-specific modules over time

**Not in MVP:** Full CPT builder, Forms/PDF, Timetable, Gantt, Google Calendar, Equipment loans, Room booking, Meeting booking, Newsletter automation, Social publishing, Advanced scroll scenes.

---

## Core Architectural Decisions

1. **Library-agnostic internal layout schema.** Canonical widget placements use `col / row / colSpan / rowSpan` (not `x / y / w / h`). The DB schema and public renderer always use this form. Adapters convert when using RGL.

2. **RGL is editor-only.** React Grid Layout is used only inside admin visual editor components. It must never be imported by the public renderer, schema files, or preview routes.

3. **No raw RGL persistence.** RGL output is transient editor state. Only canonical `GridPageLayout` is saved to `pages.layout`.

4. **Public renderer must be RGL-free.** Uses normal React / CSS Grid / Tailwind only.

5. **Theme stored in `site_settings.theme`.** `ThemeVariables` server component injects `--cms-*` CSS custom properties. Widgets consume variables with fallback values.

6. **Hebrew strings centralized.** All fixed Hebrew UI strings live in `src/lib/i18n/he.ts`. No Hebrew hard-coded in any other `.ts/.tsx` file.

7. **Google OAuth only.** No email/password login, no sign-up UI, no password reset.

---

## Current Repo Status

### Auth

- Route protection: `src/proxy.ts` (Next.js 16 proxy, matcher `["/admin/:path*"]`)
- Supabase SSR clients: `src/lib/supabase/client.ts` (browser), `src/lib/supabase/server-auth.ts` (auth), `src/lib/supabase/server.ts` (CMS data, secret key)
- Auth callback: `src/app/auth/callback/route.ts`
- Login page: `src/app/admin/login/page.tsx` — Hebrew RTL, Google OAuth only
- Logout: `src/components/admin/LogoutButton.tsx`
- Google OAuth `redirectTo` → `http://localhost:3000/auth/callback?next=/admin`

For Google OAuth local setup details, see [RECOVERY_NOTES.md](RECOVERY_NOTES.md).

### Active Routes

| Route | Type | Purpose |
|-------|------|---------|
| `/admin` | Static/protected | Admin dashboard |
| `/admin/login` | Dynamic | Google OAuth login |
| `/admin/pages` | Dynamic | Page list + create form |
| `/admin/pages/[pageId]` | Dynamic | Page settings / metadata |
| `/admin/pages/[pageId]/editor` | Dynamic | Full-screen visual editor |
| `/admin/pages/[pageId]/layout` | Dynamic POST | Draft layout save |
| `/admin/pages/[pageId]/publish` | Dynamic POST | Publish |
| `/admin/pages/[pageId]/archive` | Dynamic POST | Archive |
| `/admin/pages/[pageId]/duplicate` | Dynamic POST | Duplicate |
| `/admin/pages/[pageId]/metadata` | Dynamic POST | Metadata save |
| `/admin/pages/create` | Dynamic POST | Create page |
| `/admin/media` | Dynamic | Media asset list with kind filter, search, thumbnails, delete |
| `/admin/media/register` | Dynamic POST | Register Drive file as media asset |
| `/admin/media/[assetId]/delete` | Dynamic POST | Metadata-only delete (Drive file untouched) |
| `/admin/design` | Dynamic | Theme/branding admin |
| `/admin/design/theme/grid-gap` | Dynamic POST | Edit spacing.gridGap |
| `/admin/design/theme/primary-color` | Dynamic POST | Edit colors.primary |
| `/admin/design/theme/secondary-color` | Dynamic POST | Edit colors.secondary |
| `/admin/design/theme/accent-color` | Dynamic POST | Edit colors.accent |
| `/admin/design/theme/typography-fonts` | Dynamic POST | Edit heading/body font-family |
| `/admin/design/theme/button-tokens` | Dynamic POST | Edit buttons.style and buttons.radius |
| `/preview/[slug]` | Dynamic | Public page preview (published only) |
| `/auth/callback` | Dynamic | OAuth code exchange |
| `/debug/cms` | Dynamic | Debug route (no auth required) |

### Theme / Branding Status

- Theme stored in `site_settings.theme` (JSONB) for `local-site`
- `ThemeVariables` server component (`src/components/theme/ThemeVariables.tsx`) injects `--cms-*` CSS custom properties and `data-cms-button-style` attribute
- Editable tokens: `colors.primary`, `colors.secondary`, `colors.accent`, `spacing.gridGap`, `typography.headingFontFamily`, `typography.bodyFontFamily`, `buttons.style`, `buttons.radius`
- Font-family allowlist: `'Heebo'`, `'Assistant'`, `'Rubik'`, `'Varela Round'`, `'Secular One'`, `'Alef'`, `'Noto Sans Hebrew'` — all Hebrew-compatible
- Button styles: `filled`, `outline`, `ghost` — applied via `.cms-themed-button` CSS class in `src/app/globals.css`
- Button radius options: `0rem`, `0.25rem`, `0.375rem`, `0.5rem`, `0.75rem`, `9999px`
- Public Hero/CTA buttons use `className="cms-themed-button ..."` — no inline button styles

### Visual Editor Status

- Full-screen editor at `/admin/pages/[pageId]/editor`
- Shell: `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`
- Canvas: `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` (imports RGL CSS here only)
- Click-to-add widget library sidebar: hero, richText, image, cta
- Selected-section state; section management (add, remove with confirmation, settings in inspector)
- Inspector: widget props (`WidgetPropsEditor`), section settings, duplicate/delete selected widget
- Editor-only empty-state placeholders keep cleared Hero/RichText/Image/CTA widgets visible and selectable without changing public rendering
- Dirty-state guard: guarded back button + `beforeunload` listener
- 3-button breakpoint switcher; per-breakpoint `WidgetPlacement[]` in `layouts.desktop/tablet/mobile`
- Responsive Tools panel: copy actions with column clamping and confirmation
- Device frame label bar; zoom levels 100% / 75% / 50% (local UI state, not persisted)
- Saves canonical `GridPageLayout` to `POST /admin/pages/[pageId]/layout`
- **Never persists raw RGL `x/y/w/h`**

### Public Renderer Status

- `GridPageRenderer` / `SectionRenderer`: React / CSS Grid / Tailwind — **no RGL**
- Canonical LTR grid coordinates; widget wrappers restore `dir="rtl"` for Hebrew content
- Responsive breakpoint placement: 4 cols mobile, 8 cols `md`, 12 cols `lg`
- Fallback: mobile → tablet → desktop (clamped), tablet → desktop (clamped)
- `ThemeVariables` wraps public preview at `/preview/[slug]`
- Widgets consume `--cms-color-primary`, `--cms-btn-radius`, `--cms-font-heading`, `--cms-font-body`, `--cms-color-text`, `--cms-grid-gap`

### Translation Architecture

- `src/lib/i18n/he.ts` — single source of truth for all fixed Hebrew UI strings
- `src/lib/i18n/index.ts` — re-exports `he` and `type HebrewMessages = typeof he`
- No i18n library installed; no runtime locale switching
- **Do not hard-code Hebrew in any `.ts/.tsx` file outside `he.ts`**
- Hebrew from CMS data / seed content is not part of the translation file

---

## Key Invariants

These must not be violated:

- **Google OAuth only** — no email/password login
- **Hebrew strings centralized** in `src/lib/i18n/he.ts`
- **Internal layout schema is library-agnostic** — `col/row/colSpan/rowSpan`, never `x/y/w/h`
- **RGL is editor-only** — never imported by public renderer, schema, or preview routes
- **Raw RGL `x/y/w/h` must never be persisted** to the database
- **Theme stored in `site_settings.theme`** JSONB
- **`ThemeVariables` injects CSS variables** server-side
- **Public Hero/CTA buttons consume theme button style variants** via CSS class
- `/admin/pages/[pageId]` is **page settings**, not the visual editor
- `/admin/pages/[pageId]/editor` is the **full-screen visual editor**

---

## UX/UI Direction Note

The current admin and editor UI is **temporary functional scaffolding**, not a final product design. Its purpose is to prove the data model, save/load paths, and rendering architecture — not to ship a polished user experience.

**A major UX/UI redesign is expected later and may be radically different.** Do not treat the current panels, sidebar, inspector, visual hierarchy, or interaction model as final.

The current priority is **functional stability of the CMS engine**:

- page management (create, draft, publish, archive, duplicate)
- visual editor capabilities (drag/resize, breakpoints, widget insertion, section management)
- canonical layout schema correctness
- save/publish/archive/duplicate flows
- public renderer accuracy
- theme system

What this means for agents:

- **Do not invest heavily in micro-polishing the current UI** unless it directly improves testing or functional usability.
- **Do not attempt a large UX redesign** without explicit direction from the project owner. Unsolicited redesigns waste effort and introduce churn.
- **Keep components modular and replaceable.** Avoid deep coupling between UI shell components and business logic. Data-fetching, schema, and save/load paths must remain stable even if the UI layer is swapped.

---

## Safety Rules

- Do not use the previous Chamama website repo as a codebase.
- Do not introduce WordPress, PHP, Payload, Sanity, Strapi, Prisma, or any external CMS unless explicitly approved.
- Do not make remote Supabase changes.
- Do not use service role keys in client code.
- Do not store editor-library-specific layout as the canonical DB model.
- Do not add features outside the current phase unless explicitly requested.
- Always preserve Hebrew as UTF-8.
- Keep RTL support from the beginning.
- Update this file after meaningful changes.

---

## Required Docs To Read Before Work

Every code agent must read:

- `docs/state/PROJECT_STATE.md` (this file)
- `docs/state/AGENT_RULES.md`
- `docs/state/COLLABORATION_MODEL.md`
- `docs/SYSTEM_SPEC.md` — when making architectural changes
- `docs/ROADMAP.md` — when planning phases

---

## Next Recommended Step

Media Phase 3B — add a lightweight media picker modal in the Image/Hero inspector that lists registered media assets and writes `mediaAssetId` / `backgroundMediaAssetId` into widget props.

---

## Media Strategy

Media architecture planning now exists: see [../media-drive-plan.md](../media-drive-plan.md).

Key decision: **Google Drive is the canonical media store.** The CMS will hold metadata and Drive references only; Supabase Storage is not introduced unless Drive proves insufficient.

- Phase 1A: pure `parseDriveFileId` helper + assertions (`src/lib/media/drive-url.ts`)
- Phase 1B: Image/Hero inspector Drive detection + derived thumbnail previews
- Phase 2A: `media_assets` DB migration (Drive-backed, replaces old Supabase Storage schema) + server-only CRUD helpers + pure type/assertion helpers + read-only `/admin/media` list page
- Phase 2B: Drive file registration form on `/admin/media` — route handler at `/admin/media/register`, Client Component `RegisterMediaForm`, inline Drive-detected hint, upsert behavior
- Phase 2C: `/admin/media` list usability — kind filter + name search via GET form (searchParams-driven), thumbnail display from `thumbnail_url`, metadata-only delete action (`POST /admin/media/[assetId]/delete` + `DeleteMediaAssetButton` client component)
- Phase 3A: Additive media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`) on Image/Hero widget props; pure `collectMediaAssetIds` helper; server-only `resolveMediaAssets`; `GridPageRenderer` accepts `MediaAssetMap`; preview page resolves assets before render; `WidgetRenderer` resolves effective URLs (asset preferred, raw URL fallback); `WidgetPropsEditor` shows read-only linked-asset hint

This supersedes the Supabase Storage bullet in ROADMAP שלב 9 for media binaries.

---

## Archive / Support Files

- [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) — chronological session history (auth session through session 51)
- [RECOVERY_NOTES.md](RECOVERY_NOTES.md) — local environment recovery, Google OAuth setup, schema mismatch fix
- [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md) — reusable build and scan commands
