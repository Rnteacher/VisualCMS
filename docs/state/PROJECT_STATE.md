# PROJECT_STATE — Grid CMS Platform

> This document is intentionally concise. Historical session details live in [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md). Recovery procedures and OAuth setup live in [RECOVERY_NOTES.md](RECOVERY_NOTES.md). Reusable validation commands live in [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md).

Updated: 2026-05-28 (session 117 / Phase 6J: binding UI abstraction plan)

---

## Current Phase

Foundation / visual page editor. Page management supports creating draft pages, page metadata editing, draft layout save, protected publish, safe archive, and safe duplicate. Admin auth is Google OAuth only via Supabase. Admin page list and page detail views read CMS pages from local Supabase. Fixed Hebrew UI strings are centralized in `src/lib/i18n/he.ts`. The library-agnostic internal grid layout schema and widget registry are defined. A public read-only `GridPageRenderer` renders published layouts with normal React/CSS Grid/Tailwind.

The normal page detail route is a page settings/metadata screen. The protected `/admin/pages/[pageId]/editor` route provides an Elementor-like full-screen visual editor with click-to-add widget library, central RGL canvas, selected-section state, section management, and an inspector that edits selected widget props or section settings. The inspector also supports local duplicate/delete for selected widgets.

The full-screen editor tracks dirty local changes, warns before leaving via a guarded back button, and registers a `beforeunload` guard while changes are unsaved. The visual editor has a 3-button breakpoint switcher (מחשב / טאבלט / מובייל). Each breakpoint stores a separate `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, or `layouts.mobile`. A "Responsive Tools" panel provides three one-click copy actions with column clamping. Canvas shows device frame label bar and zoom levels (100% / 75% / 50%).

The public renderer reads canonical breakpoint placements with CSS-only responsive wrappers (4 cols mobile, 8 cols tablet `md`, 12 cols desktop `lg`). No raw RGL `x/y/w/h` is ever persisted. Theme is stored in `site_settings.theme`. `ThemeVariables` injects CSS custom properties server-side. Approved Hebrew Google Fonts are statically loaded through `next/font/google`; typography tokens resolve to loaded CSS variable font stacks. Public preview and widgets consume background, surface, text, muted text, border, secondary, accent, grid gap, heading/body font, and button style/radius/primary tokens conservatively without changing layout schema. Editable theme tokens have route-level validation and stored-value normalization fallbacks.

Image and Hero widgets now carry optional media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`). The preview page resolves referenced assets from `media_assets` in a single DB query and passes a `MediaAssetMap` to `GridPageRenderer`. The renderer prefers image-safe asset URLs (`thumbnail_url` → `download_url` → `preview_url`) over raw URL fields. Existing layouts with raw URLs are unchanged.

The Image and Hero inspector panels now include a "choose from library" button that opens a `MediaAssetPickerModal`. The modal fetches `/admin/media/picker` (GET, JSON, kind-filtered), displays a thumbnail grid, and writes `mediaAssetId` / `backgroundMediaAssetId` into widget props on selection. Inspector previews and the visual editor canvas use the protected admin thumbnail proxy (`/admin/media/[assetId]/thumbnail`) for selected assets; public preview uses the public same-origin media route (`/media/[assetId]`) for selected image assets. A "clear" button resets the reference. No Supabase client, no service-role key, and no Drive API is used in the client component.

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
| `/admin/content-engine` | Dynamic | Content types list — entry point for content authoring |
| `/admin/content-engine/smoke` | Dynamic POST | Protected server-only Content Engine helper smoke test |
| `/admin/content-engine/entries/smoke` | Dynamic POST | Phase 6F smoke test: create entry + upsert field value, returns entry + value |
| `/admin/content-engine/entries/[entryId]` | Dynamic | Entry field-value editor screen |
| `/admin/content-engine/entries/[entryId]/values` | Dynamic GET/POST | Protected: GET returns entry + fields + values; POST upserts field values (text fields only) |
| `/admin/content-engine/types/[key]/entries/list` | Dynamic GET | Protected JSON: list entries for a content type (used by HeadingBindingPanel) |
| `/admin/content-engine/types` | Dynamic GET/POST | Protected Content Engine picker API: list/create content types for `local-site` |
| `/admin/content-engine/types/[key]/entries` | Dynamic | Entry list + create form for a content type |
| `/admin/content-engine/types/[key]/entries/create` | Dynamic POST | Protected: create a new content entry (status always draft) |
| `/admin/content-engine/types/[key]/fields` | Dynamic GET/POST | Protected Content Engine picker API: list/create fields for a content type |
| `/admin/pages` | Dynamic | Page list + create form |
| `/admin/pages/[pageId]` | Dynamic | Page settings / metadata |
| `/admin/pages/[pageId]/bindings` | Dynamic GET/POST | Protected Content Engine page binding API: list/create page-scoped widget prop bindings |
| `/admin/pages/[pageId]/bindings/[bindingId]` | Dynamic DELETE | Protected Content Engine page binding API: delete a page-scoped binding |
| `/admin/pages/[pageId]/editor` | Dynamic | Full-screen visual editor |
| `/admin/pages/[pageId]/layout` | Dynamic POST | Draft layout save |
| `/admin/pages/[pageId]/publish` | Dynamic POST | Publish |
| `/admin/pages/[pageId]/archive` | Dynamic POST | Archive |
| `/admin/pages/[pageId]/duplicate` | Dynamic POST | Duplicate |
| `/admin/pages/[pageId]/metadata` | Dynamic POST | Metadata save |
| `/admin/pages/create` | Dynamic POST | Create page |
| `/admin/media` | Dynamic | Media asset list with kind filter, search, thumbnails, delete |
| `/admin/media/picker` | Dynamic GET | JSON list for media picker modal (kind + q filters) |
| `/admin/media/drive-status` | Dynamic GET | Server-only Drive config + OAuth smoke test |
| `/admin/media/drive-folder` | Dynamic GET | Read-only Drive folder listing (kind, URLs, pagination) |
| `/admin/media/drive-sync` | Dynamic POST | Sync one page of Drive files → `media_assets` (upsert, no delete) |
| `/admin/media/upload` | Dynamic POST | Upload a file to canonical Drive folder + register `media_assets` row (≤25MB, allowlisted MIME) |
| `/admin/media/register` | Dynamic POST | Register Drive file as media asset |
| `/admin/media/[assetId]/delete` | Dynamic POST | Metadata-only delete (Drive file untouched) |
| `/admin/media/[assetId]/thumbnail` | Dynamic GET | Server-side thumbnail proxy — fetches image bytes from Drive via OAuth, returns `Content-Type` + `Cache-Control: private, max-age=300`; image/* only |
| `/media/[assetId]` | Dynamic GET | Public image delivery route for published media assets; streams image bytes from Drive server-side with public cache headers |
| `/admin/design` | Dynamic | Theme/branding admin |
| `/admin/design/branding/logo` | Dynamic POST | Edit `site_settings.branding.logoMediaAssetId` |
| `/admin/design/theme/grid-gap` | Dynamic POST | Edit spacing.gridGap |
| `/admin/design/theme/primary-color` | Dynamic POST | Edit colors.primary |
| `/admin/design/theme/secondary-color` | Dynamic POST | Edit colors.secondary |
| `/admin/design/theme/accent-color` | Dynamic POST | Edit colors.accent |
| `/admin/design/theme/background-color` | Dynamic POST | Edit colors.background |
| `/admin/design/theme/surface-color` | Dynamic POST | Edit colors.surface |
| `/admin/design/theme/text-color` | Dynamic POST | Edit colors.text |
| `/admin/design/theme/muted-text-color` | Dynamic POST | Edit colors.mutedText |
| `/admin/design/theme/border-color` | Dynamic POST | Edit colors.border |
| `/admin/design/theme/typography-fonts` | Dynamic POST | Edit heading/body font-family |
| `/admin/design/theme/button-tokens` | Dynamic POST | Edit buttons.style and buttons.radius |
| `/preview/[slug]` | Dynamic | Public page preview (published only) |
| `/auth/callback` | Dynamic | OAuth code exchange |
| `/debug/cms` | Dynamic | Debug route (no auth required) |

### Theme / Branding Status

- Theme stored in `site_settings.theme` (JSONB) for `local-site`
- Branding stored separately in `site_settings.branding` (JSONB); `/admin/design` can select/clear a site logo via `logoMediaAssetId` using the existing media picker and `/media/[assetId]`
- `ThemeVariables` server component (`src/components/theme/ThemeVariables.tsx`) injects `--cms-*` CSS custom properties and `data-cms-button-style` attribute
- Editable tokens: `colors.primary`, `colors.secondary`, `colors.accent`, `colors.background`, `colors.surface`, `colors.text`, `colors.mutedText`, `colors.border`, `spacing.gridGap`, `typography.headingFontFamily`, `typography.bodyFontFamily`, `buttons.style`, `buttons.radius`
- Font-family allowlist: `'Heebo'`, `'Assistant'`, `'Rubik'`, `'Varela Round'`, `'Secular One'`, `'Alef'`, `'Noto Sans Hebrew'` — all Hebrew-compatible
- Approved font allowlist is statically loaded with `next/font/google`; `--cms-font-heading` and `--cms-font-body` map stored tokens to loaded font variable stacks with safe fallbacks
- Public preview and widgets consume theme background/surface/text/muted/border tokens where the existing UI already had equivalent hard-coded roles
- Stored theme normalization safely falls back for invalid editable colors, grid gap, font family, button style, and button radius values
- Button styles: `filled`, `outline`, `ghost` — applied via `.cms-themed-button` CSS class in `src/app/globals.css`
- Button radius options: `0rem`, `0.25rem`, `0.375rem`, `0.5rem`, `0.75rem`, `9999px`
- Public Hero/CTA buttons use `className="cms-themed-button ..."` — no inline button styles

### Visual Editor Status

- Full-screen editor at `/admin/pages/[pageId]/editor`
- Shell: `src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx`
- Canvas: `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` (imports RGL CSS here only)
- Click-to-add widget library sidebar: hero, richText, image, cta
- Selected-section state; section management (add, remove with confirmation, settings in inspector)
- Read-only navigator/layers prototype lists sections and widgets, syncs with existing section/widget selection state, and does not mutate layout
- Inspector: widget props (`WidgetPropsEditor` compatibility wrapper over modular content editors), section settings, duplicate/delete selected widget
- `HeadingBindingPanel` (Phase 6I): when a `hero.heading` binding exists, shows an entry selector (fetches `/admin/content-engine/types/[key]/entries/list`), resolves the bound field value for the selected entry (fetches `GET /admin/content-engine/entries/[entryId]/values`), and provides an "edit entry" link and an entry-scoped preview link (`/preview/[slug]?entryId=...`); `pageSlug` threaded from `VisualPageEditorShell` → `WidgetPropsEditor` → `HeroContentEditor` → `HeadingBindingPanel`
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

Drive Phase 4A–4B are complete. The server-only Drive config scaffold is in place:
- `src/lib/drive/config.ts` — `getGoogleDriveConfig()` reads and validates the 4 env vars
- `src/lib/drive/oauth.ts` — `exchangeGoogleDriveRefreshToken()` exchanges the refresh token for an access token (native `fetch`, no `googleapis`)
- `GET /admin/media/drive-status` — protected smoke-test route; returns config/token metadata only, never exposes credentials

Drive Phases 4A–4G are complete (Drive media MVP functionally done). Content Engine Phases 1–4A are complete — see [`../content-engine-plan.md`](../content-engine-plan.md). Core decision recorded: **the content engine should be editor-first, not admin-schema-first**. Type foundation in `src/lib/content-engine/`; DB foundation in `supabase/migrations/20260525120000_content_engine_foundation.sql`; CRUD helpers in `src/lib/cms/content-engine.ts`; protected smoke route at `POST /admin/content-engine/smoke`.

Design System Phase 7A (audit) is complete — see `docs/design-system-audit.md` for the full inventory, decision rule, and recommended roadmap for Phases 7B–7F. Design System Phase 7B cleanup is complete. Design System Phase 7C is complete: `/admin/design` now edits all consumed color tokens (`primary`, `secondary`, `accent`, `background`, `surface`, `text`, `mutedText`, `border`) through fixed token-specific routes. Design System Phase 7D is complete: radius/shadow strategy decided — see `docs/design-radius-shadow-decision.md`. Design System Phase 7E is complete: `site_settings.branding.logoMediaAssetId` can be selected/cleared from existing image media assets on `/admin/design`. Design System Phase 7F QA is complete: automated validation/scans passed, token save/reload and logo media route checks passed, and no implementation bugfixes were required.

Editor UX Architecture Plan (Phase 1) is complete — see `docs/editor-ux-architecture-plan.md`. The plan translates the Claude Design handoff archives into a 19-section implementation-agnostic architecture covering editor regions, canvas model, RGL strategy, nested layouts, overlay/layers, sticky/fixed, animations, inspector model, navigator, Content Engine integration, and a 7-phase implementation roadmap.

Editor UX Phase 2 is complete — see `docs/editor-component-boundary-map.md`. Every editor-related source file is classified as 🎨 UI-only/replaceable, 🔒 core logic/preserve, ⚠️ hybrid/must split, 🔌 adapter/isolate, or 🌐 server boundary. The three hybrid components requiring a split before any redesign are `VisualPageEditorShell.tsx` (9 mixed responsibilities), `GridVisualSectionEditor.tsx` (RGL+layout logic mixed with canvas chrome), and `WidgetPropsEditor.tsx` (media URL resolution and picker state mixed with form fields).

Editor UX Phase 3 is complete: `VisualPageEditorShell.tsx` now consumes `usePageEditorState`, which owns editor layout state, selection, breakpoint/zoom state, dirty guard, layout mutations, and the canonical draft save action. The duplicate panel save path in `GridVisualEditor.tsx` was removed.

Editor UX Phase 4 is complete: `EditorNavigatorPanel` adds a read-only section/widget tree to the existing editor sidebar and syncs with the existing hook selection state. No drag reorder, visibility/lock state, nested layouts, overlay/z-index, or schema changes were added.

Editor UX Phase 5 is complete: `WidgetPropsEditor` remains as the public compatibility entry, while the inspector implementation is split into widget-specific content editor components and shared helpers under `src/components/admin/pages/inspector/`. No tab UI, schema fields, or behavior changes were added.

Editor UX Phase 6A is complete: `InspectorTabs` component added at `src/components/admin/pages/inspector/InspectorTabs.tsx`. The `inspector/WidgetPropsEditor.tsx` now wraps the existing content editor in the tab shell. Content tab is active by default and renders all existing controls unchanged. Design and Advanced tabs show a concise placeholder message. No schema, widget, public renderer, media, theme, or content-engine changes.

Editor UX Phase 6B is complete: `docs/content-binding-ux-plan.md` created. The plan defines how widget-prop-to-content-field binding works inside the inspector, recommends the hybrid binding location (field-level bound-state indicator in the Content tab + Advanced tab binding management), identifies `hero.heading → text` as the first implementation target, and proposes a 4-step phased implementation (6C: storage decision, 6D: picker routes, 6E: one-prop inspector UI, 6F: runtime resolver). No code changes.

Editor UX Phase 6C is complete: binding storage uses the external `content_template_bindings` table, with pure row mappers/assertions in `src/lib/content-engine/` and server-only page binding helpers in `src/lib/cms/content-bindings.ts`. Bindings are not stored in layout JSON, widget props are unchanged, and no UI/routes/runtime resolver were added.

Editor UX Phase 6D is complete: protected Content Engine picker JSON routes expose existing type/field helpers at `GET/POST /admin/content-engine/types` and `GET/POST /admin/content-engine/types/[key]/fields`, hardcoded to `local-site`. No binding UI, binding routes, entries, field values, or runtime resolver were added.

Editor UX Phase 6E Option A is complete: protected page binding CRUD JSON routes expose the server-only binding helpers at `GET/POST /admin/pages/[pageId]/bindings` and `DELETE /admin/pages/[pageId]/bindings/[bindingId]`, hardcoded to `local-site`. No binding UI, runtime resolver, entries, field values, or layout/widget schema changes were added.

Editor UX Phase 6E Option B is complete: `HeadingBindingPanel` component added at `src/components/admin/pages/inspector/widget-editors/HeadingBindingPanel.tsx`. The panel appears below the heading input in `HeroContentEditor` when the full-screen editor provides `pageId` and `widgetId`. It fetches binding state via `GET /admin/pages/[pageId]/bindings`, shows a content type → text field picker, creates bindings via `POST`, and removes them via `DELETE`. The `GET` route now uses `listPageContentBindingsEnriched` (new helper in `content-bindings.ts`) to include `contentTypeKey`, `contentTypeLabel`, `fieldKey`, `fieldLabel` in the response. `WidgetPropsEditor` accepts an optional `pageId` prop and passes it plus `widget.id` through to `HeroContentEditor`. `VisualPageEditorShell` forwards `pageId`. The literal heading input remains fully editable as the fallback/preview value. Binding operations do not mark the layout dirty. No runtime resolver, entries, field values, schema, widget, renderer, media, theme, or package changes.

Editor UX Phase 6F is complete and manually QA'd: runtime binding resolution prototype for `hero.heading`. DB migration `20260527160000_content_entries_and_values.sql` adds `content_entries` + `content_field_values` (RLS enabled; migration fixed to drop old CPT-style tables before creating new schema). Resolver `resolvePageBindingsForEntry` uses `listPageContentBindingsEnriched` (not the raw helper) so `fieldKey` is populated from `content_fields` and the layout patch can match field values. All five preview scenarios verified: literal without params, resolved by slug, resolved by UUID, literal restored after binding removal, no crash on bad entry slug. All 193 assertions pass, TypeScript clean, production build clean.

Editor UX Phase 6G is complete: `docs/content-entry-editing-surface-plan.md` created. The plan compares three candidate UX models (inspector-inline, separate screen, hybrid) and recommends the **hybrid model** — binding in inspector, value editing on a dedicated entry screen, inspector shows resolved value + "Edit entry" link. Defines Phase 6H (protected entry CRUD routes + basic list/edit screens using existing `content-entries.ts` helpers, no new migrations or packages) and Phase 6I (inspector entry selector + resolved value preview).

Editor UX Phase 6H is complete and QA'd as far as the local auth state allowed. Automated validation passed. Local DB tables exist and the preview resolver was verified with `/preview/raw-url-qa-1779731383340`, `/preview/raw-url-qa-1779731383340?entryId=afabdb72-170e-410b-abf8-171adc12a785`, and `/preview/raw-url-qa-1779731383340?contentType=project&entry=demo-project`. Browser admin QA could not be completed because the in-app browser had no authenticated admin session and redirected to `/admin/login`. Two small bugs were fixed: entry timestamps now map through `ContentEntry` so the list updated-date column can render, and the missing-entry fallback link now points to `/admin/content-engine` instead of the JSON route path.

Editor UX Phase 6I QA is complete as far as the local auth state allowed. Automated validation/scans passed, DB-backed route prerequisites were verified, public preview resolved `hero.heading` by entry ID and by content type/entry slug, and one small inspector bug was fixed: the "preview with entry" link now points to `/preview/[slug]?entryId=...` instead of `/{slug}?entryId=...`. Browser inspector QA could not be completed because the in-app browser had no authenticated admin session and redirected to `/admin/login`.

A Content Engine checkpoint document has been written: see [`docs/content-engine-checkpoint.md`](../content-engine-checkpoint.md). It summarizes what works, what is missing, confirmed architectural decisions, risks of immediate expansion, and three strategic options (expand bindings / improve authoring flow / pause for editor UX). Phase 6J is complete as docs-only: see [`docs/content-binding-abstraction-plan.md`](../content-binding-abstraction-plan.md). The plan defines reusable `useFieldBinding` and `WidgetPropBindingPanel` contracts, page-level active entry context options, and a future resolver extension model. No code refactor was done because `HeadingBindingPanel` still combines many request/UI states and browser admin QA remains auth-limited. Recommended next step: **Phase 6K** — extract `useFieldBinding` from `HeadingBindingPanel` without behavior changes; then add `WidgetPropBindingPanel`; only after that consider `hero.subheading`.

UX redesign and full CPT/template builders remain explicitly deferred — see `content-engine-plan.md` §12.

---

## Content Engine

Architecture plan: see [`../content-engine-plan.md`](../content-engine-plan.md).

Core decision: **the content engine should be editor-first, not admin-schema-first.** Content types and fields are persisted as structured normalized records, but their UX origin is the visual editor flow — not a separate admin "Content Type Builder" screen. This supersedes the UX ordering in `ROADMAP.md` שלב 10 / `SYSTEM_SPEC.md` §4.5 while keeping the data-model destination compatible.

Status:
- Phase 1 — Architecture plan: **complete** (this document set)
- Phase 2 — Type-only foundation: **complete** — `src/lib/content-engine/` (`types.ts`, `helpers.ts`, `helpers.assertions.ts`, `index.ts`). 99 assertions pass. `tsc --noEmit` clean. Build clean.
- Phase 3 — DB foundation: **complete** — migration `20260525120000_content_engine_foundation.sql` (drops old placeholder `content_types`, adds Phase 3 `content_types` + new `content_fields`). Server-only CRUD helpers in `src/lib/cms/content-engine.ts`. Pure DB row mappers in `src/lib/content-engine/db-types.ts`. 57 mapper/alignment assertions pass.
- Phase 4A — protected server-only smoke route: **complete** — `POST /admin/content-engine/smoke` hardcodes `local-site`, upserts `smoke_test` plus `title`/`main_image` fields, lists/gets through existing helpers, and returns safe JSON. No UI, no entries, no values, no bindings.
- UX Phase 6C — binding storage foundation: **complete** — migration `20260527130000_content_template_bindings.sql` adds external page/template binding storage; pure mappers/assertions in `src/lib/content-engine/binding-db-types.ts`; server-only page binding helpers in `src/lib/cms/content-bindings.ts`. No UI, no routes, no entries/values, no runtime resolver.
- UX Phase 6D — picker JSON routes: **complete** — `GET/POST /admin/content-engine/types` and `GET/POST /admin/content-engine/types/[key]/fields` expose safe protected JSON APIs for future inspector pickers. No binding routes/UI.
- UX Phase 6E Option A — page binding CRUD routes: **complete** — `GET/POST /admin/pages/[pageId]/bindings` and `DELETE /admin/pages/[pageId]/bindings/[bindingId]` expose safe protected JSON APIs over `content_template_bindings`. No binding UI/runtime resolver.
- Phase 6H QA — **complete with auth limitation** — automated validation and public preview resolver checks passed; browser admin entry create/edit QA was blocked by missing authenticated admin session. Fixed entry timestamp mapping and missing-entry back-link path.
- Phase 6J — binding UI abstraction plan: **complete docs-only** — `docs/content-binding-abstraction-plan.md` defines the reusable hook/component contracts, active entry context options, and resolver extension model before adding any second binding target.
- Phases 4B–7 — owner review, editor binding prototype, single template, UX integration: deferred

---

## Media Strategy

Media architecture planning: see [../media-drive-plan.md](../media-drive-plan.md). Drive auth/ownership decision: see [../drive-auth-model.md](../drive-auth-model.md).

Key decision: **Google Drive is the canonical media store.** The CMS will hold metadata and Drive references only; Supabase Storage is not introduced unless Drive proves insufficient.

Key decision: **Identity model is a school-owned shared Google account with server-side OAuth refresh-token flow** (Option 1 in `drive-auth-model.md`). Files live in `cms@<school>`'s Drive, ownership survives staff turnover, no Workspace admin dependency required.

- Phase 1A: pure `parseDriveFileId` helper + assertions (`src/lib/media/drive-url.ts`)
- Phase 1B: Image/Hero inspector Drive detection + derived thumbnail previews
- Phase 2A: `media_assets` DB migration (Drive-backed, replaces old Supabase Storage schema) + server-only CRUD helpers + pure type/assertion helpers + read-only `/admin/media` list page
- Phase 2B: Drive file registration form on `/admin/media` — route handler at `/admin/media/register`, Client Component `RegisterMediaForm`, inline Drive-detected hint, upsert behavior
- Phase 2C: `/admin/media` list usability — kind filter + name search via GET form (searchParams-driven), thumbnail display from `thumbnail_url`, metadata-only delete action (`POST /admin/media/[assetId]/delete` + `DeleteMediaAssetButton` client component)
- Phase 3A: Additive media asset reference fields (`mediaAssetId`, `backgroundMediaAssetId`) on Image/Hero widget props; pure `collectMediaAssetIds` helper; server-only `resolveMediaAssets`; `GridPageRenderer` accepts `MediaAssetMap`; preview page resolves assets before render; `WidgetRenderer` resolves effective URLs (asset preferred, raw URL fallback); `WidgetPropsEditor` shows read-only linked-asset hint
- Phase 3B: `GET /admin/media/picker` route handler; `MediaAssetPickerModal` client component (fetch-only, no Supabase); Image/Hero inspector picker button + clear button that write `mediaAssetId` / `backgroundMediaAssetId`
- Phase 4A: Drive auth/ownership decision document (`docs/drive-auth-model.md`) — recommends school shared Google account + server-side OAuth (Option 1); defines folder structure, security constraints, public-access strategy ("anyone with link can view", no proxy in MVP), and Phases 4B–4F roadmap
- Phase 4B: Server-only Drive config scaffold — `src/lib/drive/config.ts` (`getGoogleDriveConfig()`, 4 env vars, `GoogleDriveConfigResult`), `src/lib/drive/oauth.ts` (`exchangeGoogleDriveRefreshToken()`, native `fetch`, `GoogleDriveTokenResult`), `GET /admin/media/drive-status` protected smoke-test route (returns only non-secret metadata); no `googleapis`, no upload, no folder sync
- Phase 4C: `googleapis` package installed; `src/lib/drive/types.ts` (`DriveFolderFile`, `DriveFileKind`, `deriveDriveFileKind`), `src/lib/drive/client.ts` (`createGoogleDriveClient()` — OAuth2 client with refresh token, returns `{ ok: true; drive }`), `src/lib/drive/folder.ts` (`listCanonicalDriveFolderFiles()` + `getDriveFileMetadata()`), `GET /admin/media/drive-folder` read-only listing route; no upload, no sync, no DB changes
- Phase 4D: `src/lib/drive/media-sync.ts` (`mapDriveFileToAssetInput()` — pure, 8 assertions); `src/lib/cms/drive-media-sync.ts` (`syncDriveFolderToMediaAssets()` — lists Drive page, maps, upserts via `createMediaAsset`, skips folders, returns scanned/upserted/skipped/failed summary); `POST /admin/media/drive-sync`; `DriveSyncButton` client component on `/admin/media`; thumbnail stored via stable derived URL (no tokenized Drive thumbnailLink); stale rows never deleted
- Phase 4E: `src/lib/drive/upload.ts` (`uploadBufferToCanonicalDriveFolder()` using `drive.files.create` + `Readable.from(buffer)`; `MAX_UPLOAD_BYTES = 25MB`; `isAllowedUploadMimeType()` covers image/video/audio + PDF/Office); `POST /admin/media/upload` accepts `multipart/form-data` (file + optional name), uploads then upserts via `createMediaAsset`, returns `drive_uploaded_db_failed` with `driveFileId` if DB step fails (never deletes Drive file); `DriveUploadForm` client component on `/admin/media`; requires write-capable OAuth scope (e.g. `drive.file`) — `drive.readonly` token returns HTTP 403 from Drive
- Phase 4F: `src/lib/drive/thumbnail.ts` (`fetchDriveImageBytes({ driveFileId, mimeType })` — server-only; uses `createGoogleDriveClient()`; `drive.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" })`; image/* only; returns `{ ok, buffer, contentType, cacheControl }`); `GET /admin/media/[assetId]/thumbnail` — loads asset row by id, checks image/* MIME, fetches bytes via helper, returns `Response` with `Content-Type` + `Cache-Control: private, max-age=300`; admin media list (`page.tsx`) and `MediaAssetPickerModal` updated to use `/admin/media/${id}/thumbnail` for image assets instead of raw `thumbnail_url`; `thumbnail_url` storage unchanged; no DB schema changes; Drive credentials never reach the browser

This supersedes the Supabase Storage bullet in ROADMAP שלב 9 for media binaries.

---

## Archive / Support Files

- [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md) — chronological session history (auth session through session 51)
- [RECOVERY_NOTES.md](RECOVERY_NOTES.md) — local environment recovery, Google OAuth setup, schema mismatch fix
- [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md) — reusable build and scan commands
