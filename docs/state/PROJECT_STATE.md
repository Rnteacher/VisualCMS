# PROJECT_STATE — Grid CMS Platform

> This document is intentionally concise. Historical session details live in [SESSION_ARCHIVE.md](SESSION_ARCHIVE.md). Recovery procedures and OAuth setup live in [RECOVERY_NOTES.md](RECOVERY_NOTES.md). Reusable validation commands live in [VALIDATION_COMMANDS.md](VALIDATION_COMMANDS.md).

Updated: 2026-05-31 (session 163 / Phase 6AN-Recovery-QA)

---

## Current Phase

Foundation / visual page editor. Page management supports creating draft pages, page metadata editing, draft layout save, protected publish, safe archive, and safe duplicate. Admin auth is Google OAuth only via Supabase. Admin page list and page detail views read CMS pages from local Supabase. Fixed Hebrew UI strings are centralized in `src/lib/i18n/he.ts`. The library-agnostic internal grid layout schema and widget registry are defined. A public read-only `GridPageRenderer` renders published layouts with normal React/CSS Grid/Tailwind.

Emergency Phase 6AN recovery is complete. Root cause: the attempted card-pattern insertion persisted malformed card sections missing `section.layouts`, which crashed the visual editor when reading the active breakpoint. Local DB backup was written to `tmp/layout-backup-before-6an-repair.json`. Repaired data: `home-draft` removed inserted card sections `ef2wtxii` and malformed `nulcxe46`, restoring 6 sections; `about` removed malformed `7uyhksgb` and inserted card section `apxh8nlc`, restoring 7 sections. Suspect Phase 6AN card patterns and two older invalid QA patterns were archived, not deleted. A post-repair validator reports no malformed sections in `home-draft`, `about`, or active section patterns. `GridVisualSectionEditor` also has a narrow diagnostic guard for missing breakpoint layouts so malformed data logs and renders empty placements instead of crashing. Public previews for `/preview/home-draft` and `/preview/about` return 200 with nav/footer content and no RGL markers. Admin editor browser QA was limited by auth redirect to `/admin/login`.

Phase 6AN-Recovery-QA is complete. Authenticated Chrome QA confirmed both repaired editors open without the previous `Cannot read properties of undefined (reading 'desktop')` crash: `home-draft` renders 6 editor sections and `about` renders 7 editor sections. Existing nav and footer sections render, section/widget inspectors open, desktop/tablet/mobile switches do not crash, save draft works, publish works, and preview links are present. Browser console inspection found no `Grid section is missing complete breakpoint layouts` diagnostics for either page. Public preview regression remains clean for `/preview/home-draft` and `/preview/about`: HTTP 200, nav/footer present, `manifesto`/`projects`/`contact` anchors present, and no RGL/runtime error markers. Active section-pattern DB inspection reports 6 active patterns, no suspect Phase 6AN/QA card patterns returned, and no active pattern missing `layouts.desktop/tablet/mobile`.

The normal page detail route is a page settings/metadata screen. The protected `/admin/pages/[pageId]/editor` route provides an Elementor-like full-screen visual editor with drag-to-add widget library, central RGL canvas, selected-section state, section management, and an inspector that edits selected widget props or section settings. The inspector also supports local duplicate/delete for selected widgets.

The full-screen editor tracks dirty local changes, warns before leaving via a guarded back button, and registers a `beforeunload` guard while changes are unsaved. The visual editor has an icon-based device switcher (desktop/tablet/mobile SVG icons). Each breakpoint stores a separate `WidgetPlacement[]` under `layouts.desktop`, `layouts.tablet`, or `layouts.mobile`. A "Responsive Tools" collapsible provides three one-click copy actions with column clamping. Canvas shows device frame label bar and zoom −/n/+ step controls (100% / 75% / 50%).

Phase 6X completed the first atomic widgets foundation. Permanent primitive widgets `heading`, `text`, and `button` are now in the schema, registry, drag palette, inspector, editor canvas, and public renderer. Hero/CTA remain visible temporary compound scaffolding for compatibility.

Phase 6Y completed the `dynamicField` atomic widget. The widget uses the existing external `content_template_bindings` binding model (propPath="value") — no new DB migrations, no second binding system. Widget props: `fallbackText?: string; display?: "plain"; value?: string` where `value` is resolver-injected only. New files: `DynamicFieldWidget.tsx` (renderer), `DynamicFieldContentEditor.tsx` (inspector editor showing fallbackText field + binding panel), `DynamicFieldBindingPanel.tsx` (thin wrapper over `WidgetPropBindingPanel` with propPath="value"). `applyHeroSinglePropBindings` private helper in `content-binding-resolver-pure.ts` generalized into `applySingleStringPropBinding(layout, bindings, fieldValues, widgetType, propPath)` — hero helper now delegates to it; `applyDynamicFieldBindingsToLayout` export added. Server resolver calls both hero and dynamicField patchers. `DynamicFieldContentEditor` receives `pageId`/`widgetId`/`pageSlug`/`activeEntryContext` and shows the binding panel when they are present. 7 new dynamicField resolver assertions and dynamicField placement/constraint assertions added to both suites. TypeScript clean, build clean, all 31 resolver assertions and all editor-utils assertions pass.

Phase 7H completed an RGL behavior and grid usability pass. Seven issues addressed: (A) all 8 resize handle axes now enabled (`se/sw/ne/nw/s/n/e/w` via `resizeConfig.handles`) instead of `["se"]` only; (B) compaction switched from `noCompactor` to `noOverlapCompactor` (imported from `react-grid-layout/core` subpath export) to prevent collision chaos when dragging widgets above others; (C) grid density now adapts to canvas width via a new `getEditorGridMetrics(breakpoint, canvasWidth)` helper returning `{rowHeight, margin}` pairs — mobile `36/6`, tablet `44/8`, desktop ≥600px `56/12`, desktop <600px `44/8`; (D) widget default sizes updated for all four types — hero `colSpan:12 rowSpan:4`, richText `6/3`, image `4/4`, cta `6/3`; (E) widget constraints relaxed — hero `minColSpan:4 maxRowSpan:12`, richText `minColSpan:2 maxRowSpan:20`, image `minColSpan:2 maxRowSpan:12`, cta `minColSpan:2 maxRowSpan:8`; (F) widget item inner divs changed from `overflow-auto` to `overflow-hidden` to eliminate scrollbars inside grid items; (G) grid dot pattern moved inside each section card (white `#ffffff` background + `rgba(0,0,0,0.07)/24px` dots) while the outer workspace dots became less prominent (`rgba(0,0,0,0.06)/28px`). Widget registry default-placement regression guards added to `editor-utils.assertions.ts` (Section 7). Browser QA confirmed all items via JavaScript DOM inspection (grid dots, 8 resize handles per widget, overflow-hidden on all grid items, correct rowHeight/margin for desktop and tablet breakpoints).

Phase 7G completed browser QA for the corrected canvas. All checklist items passed: section max-width fidelity (narrow/normal/wide/full each change the card width immediately), drag-to-add widget from palette, RGL drag and resize, publish+preview round-trip, page settings panel, Hero and Rich Text inspector fields, tablet and mobile breakpoint device frames. No bugs found.

Phase 7F fixed editor canvas section-card width fidelity. Phase 7E introduced a shared `PAGE_FRAME_MAX_WIDTH_PX` wrapper (desktop:1200, tablet:820, mobile:420) that ignored the per-section `maxWidth` setting — changing "narrow/normal/wide/full" in the inspector had no effect on the visible card width. Fix: (1) `section-style.ts` exports a new shared helper `resolveEditableSurfaceMaxWidthPx(maxWidth, breakpointFramePx)` — the single source of truth used by both `GridVisualSectionEditor` (inner editable surface) and `GridVisualEditor` (section-card centering); (2) each section card in the canvas is now independently centered with `maxWidth = resolveEditableSurfaceMaxWidthPx + DEVICE_FRAME_CARD_BREATHING_PX[breakpoint]` (breathing room: desktop 0px, tablet 52px, mobile 30px); (3) the shared `PAGE_FRAME_MAX_WIDTH_PX` constant was removed. Desktop sections set to "narrow" now show at 768px, "normal" at 1024px, "wide" at 1280px, "full" unconstrained. Tablet/mobile keep their 820px/420px cards (device frame + breathing room). Public renderer unchanged.

Phase 7E fixed the editor canvas horizontal width. The white section cards previously stretched to fill the entire central panel width (no constraint on the desktop breakpoint). Fix: added a centered page-frame wrapper (`mx-auto` + `maxWidth`) inside the zoom-transform div in `GridVisualEditor.tsx`. Frame widths: desktop 1200px, tablet 820px, mobile 420px. The dot-grid workspace background is now visible on both sides of the section column. The `editableSurfaceRef` / RGL width-measurement path inside `GridVisualSectionEditor.tsx` is unaffected — it measures the inner editable surface which is a child of the bounded section card. No layout schema, canonical placements, RGL adapter, public renderer, or persisted data was changed.

Phase 7D applied a targeted bugfix pass to the full-screen editor. Three bugs from Phase 7C were fixed: (1) Publish flow stuck state — `saveDraft()` was calling `router.refresh()` after every draft save, which triggered the `[initialLayout]` useEffect and reset `saveStatus` to "idle" mid-publish; fix: removed `router.refresh()` from `saveDraft()` (called only by `publishPage()` after a successful publish), and added `saveStatus === "saving"` to the Publish button's disabled condition to block double-clicks during save-before-publish. (2) Preview loading — assessed as a Next.js dev-mode route-compilation delay on first visit; the preview page code already correctly handles draft pages (returns Hebrew not-found UI when `getPublishedPageBySlug` returns null). (3) Canvas section white area — `getSectionPaddingYClass("md")` = `py-10` was applied to the editor canvas section inner wrapper, making empty sections ~200px tall; fix: removed the public design-token padding from the editor canvas wrapper (now uses fixed `py-3`), reduced the empty-section placeholder from `py-8` to `py-4`; public renderer unchanged.

Phase 7C applied a functional polish pass to the full-screen editor. Widgets are now added via drag-and-drop from the palette to a section card (click-to-add removed). The top bar has a publish button that saves draft first if dirty then calls `POST /admin/pages/[pageId]/publish` with live status feedback (publishing/published/failed). A gear icon toggles a page settings panel in the right inspector that edits title/slug/seoTitle/seoDescription via `POST /admin/pages/[pageId]/metadata`. The duplicate content/design/advanced tab bars were fixed by removing the inner `InspectorTabs` wrapper from `WidgetPropsEditor` (the outer `EditorRightInspector` owns the only tab bar). Each section is now its own distinct card on the dot-grid canvas background (removed the outer shared white card). Section cards accept drag-over events with a highlighted border and drop indicator. Section helper text (widget count label, grid parity note) was removed; a compact header bar shows section number and widget count badge. `publishStatus: PublishStatus` and `publishPage()` were added to `usePageEditorState`. The editor page passes `seoTitle`/`seoDescription` to the shell.

Phase 7B applied a Claude Design "Studio Light" visual parity pass to the full-screen editor shell. The top toolbar is now a light `bg-white` bar with an indigo logo mark, status chip, auto-save dot indicator, SVG undo/redo (disabled), icon-based device switcher, zoom −/n/+ buttons, preview link, and save-draft button. The widget library sidebar has a search field and a 2-column grid of SVG-icon tiles. The right inspector has a selected-element chip (indigo for widgets, sky for sections), content/design/advanced tabs (design+advanced are placeholders), and a section danger-zone card. A new `EditorSectionsDock` bottom strip shows horizontally scrollable section thumbnail cards with abstract mini-previews and an add-section button. The canvas wraps sections in a white page card with a shadow frame (`0 8px 28px rgba(0,0,0,0.08)`). Canvas background updated to `#e9eaee` dot-grid. Layout changed from CSS grid to flex-row for the 3-pane body + full-width dock.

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
| `/admin/content-engine/entries/[entryId]` | Dynamic | Entry field-value editor screen with status badge, publish/archive buttons |
| `/admin/content-engine/entries/[entryId]/publish` | Dynamic POST | Protected: set entry status = "published" |
| `/admin/content-engine/entries/[entryId]/archive` | Dynamic POST | Protected: set entry status = "archived" |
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
| `/admin/section-patterns` | Dynamic GET/POST | Protected: list patterns (GET, optional `?category=`); create pattern from selected section (POST, one section per Phase 6AC) |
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
| `/[routeBase]/[entrySlug]` | Dynamic | Public single content entry route — resolves active template by routeBase, loads published page layout, loads entry by slug+contentTypeId, applies bindings, renders with GridPageRenderer |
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
- Shell (Phase 7C): `VisualPageEditorShell.tsx` is a thin orchestrator. Four focused shell sub-components live under `src/components/admin/pages/visual-editor/shell/`:
  - `EditorTopBar.tsx` — light `bg-white` toolbar: back, title+status+auto-save, undo/redo (disabled), icon device switcher, zoom −/n/+, page-settings gear, preview link, save draft, publish button
  - `EditorLeftSidebar.tsx` — draggable widget palette tiles (SVG icons, no click-to-add), collapsible navigator, collapsible responsive tools, collapsible section patterns panel (Phase 6AD)
  - `EditorRightInspector.tsx` — widget/section inspector with content/design/advanced tabs; page settings panel (title, slug, seoTitle, seoDescription) toggled from top bar gear button
  - `EditorSectionsDock.tsx` — horizontal scrollable section thumbnails at the bottom
- Canvas (Phase 7C): each section is its own white card on the `#e9eaee` dot-grid. Sections accept drag-over with highlighted border. No outer shared white wrapper.
- Drag-to-add: palette tiles are `draggable`; drop onto a section calls `onAddWidget(widgetType, sectionId)` → `addWidgetToTargetSection`. Tablet/mobile placements created automatically.
- `InspectorTabs` (Phase 6A) no longer wraps `WidgetPropsEditor` — the outer inspector owns the only tab bar.
- Canvas: `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx` (imports RGL CSS here only)
- Drag-to-add widget library sidebar: hero, richText, image, cta, heading, text, button
- Selected-section state; section management (add, remove with confirmation, settings in inspector)
- Read-only navigator/layers prototype lists sections and widgets, syncs with existing section/widget selection state, and does not mutate layout
- Inspector: widget props (`WidgetPropsEditor` compatibility wrapper over modular content editors), section settings, duplicate/delete selected widget
- `HeadingBindingPanel` (Phase 6L): thin compatibility wrapper over `WidgetPropBindingPanel` (`src/components/admin/pages/inspector/bindings/WidgetPropBindingPanel.tsx`). Passes `propPath="heading"`, `fieldType="text"`, and all Hebrew labels. `WidgetPropBindingPanel` is the reusable component that owns `isPicking` state and calls `useFieldBinding`. When bound, shows entry selector, resolved value, edit-entry and entry-scoped preview links (`/preview/[slug]?entryId=...`). `pageSlug` threaded from `VisualPageEditorShell` → `WidgetPropsEditor` → `HeroContentEditor` → `HeadingBindingPanel` → `WidgetPropBindingPanel`
- `ActiveEntryContext` (Phase 6M): page-level shared "currently selected entry" per content type key. State lives in `VisualPageEditorShell` (`activeEntryByContentType: Record<string, string | null>`) and is passed as a memoized `ActiveEntryContext` object to `EditorRightInspector` → `WidgetInspector` → `WidgetPropsEditor` → `HeroContentEditor` → binding panels → `WidgetPropBindingPanel`. `WidgetPropBindingPanel` syncs the context to the local entry selection via a `useEffect` and broadcasts selection changes back via the context's `setActiveEntryForContentType`. The context does NOT affect layout dirty state, trigger save, mutate widget props, mutate page metadata, or persist any data. `ActiveEntryContext` type is exported from `WidgetPropBindingPanel` as the canonical source.
- `SubheadingBindingPanel` (Phase 6N): thin wrapper over `WidgetPropBindingPanel` with `propPath="subheading"` and `fieldType="text"`. Rendered in `HeroContentEditor` below the subheading input field, mirroring `HeadingBindingPanel`. Receives the same `activeEntryContext` so selecting an entry in either heading or subheading panel syncs both when bound to the same content type. Runtime resolver (`content-binding-resolver-pure.ts`) updated: `applyHeroSinglePropBindings` private helper now handles any hero text prop; `applyHeroSubheadingBindingsToLayout` added as a dedicated export; `applyHeroBindingsToLayout` (combined) replaces the heading-only call in the server resolver. `applyHeroHeadingBindingsToLayout` preserved for backward compat. 24 resolver assertions pass (11 original heading + 6 subheading + 7 combined).
- Phase 6T template preview entry selector (Session 135): when a page is assigned as a single template, `VisualPageEditorShell` fetches the template assignment and entries on mount. A compact `TemplatePreviewEntrySelector` appears in `EditorTopBar` near the Preview button. Selecting an entry calls `setActiveEntryForContentType` (existing `ActiveEntryContext`) — all binding panels immediately reflect the selection (bidirectional via shared context). Preview URL becomes `/preview/[slug]?entryId=<selectedEntryId>` when an entry is selected; falls back to `/preview/[slug]` otherwise. Selector disappears for normal (non-template) pages. Selecting an entry does not mark layout dirty or trigger draft save. No public single route added.
- Phase 6S template assignment UI (Session 134): protected route `GET/POST/DELETE /admin/pages/[pageId]/template` returns/assigns/deactivates single template. New server helpers: `getActiveSingleTemplateForPage` and `createOrUpdatePageSingleTemplate` (deactivates existing assignment before creating new one). Editor page settings panel now has a "Template" section — fetches on mount, shows assignment status badge, content type select, routeBase input, save button, deactivate button; template save is fully independent from layout dirty state and draft save. Hebrew labels in `he.ts` under `templateSettings`. No public single route added.
- Phase 6R DB foundation (Session 133): `content_templates` table created. Migration at `supabase/migrations/20260529120000_content_templates.sql` — columns: `id, site_id, content_type_id, page_id, mode, route_base, is_active, created_at, updated_at`; CHECK constraints: mode_valid, route_base_format (`^[a-z][a-z0-9-]*$`), route_base_nonempty, route_base_not_reserved; partial unique indexes: `idx_content_templates_active_single` (one active single per content type per site) and `idx_content_templates_active_route_base` (one active route_base per site); lookup indexes; `set_updated_at` trigger; RLS enabled (no public policies). Pure types/mappers in `src/lib/content-engine/template-db-types.ts` — `ContentTemplateMode | ContentTemplateRow | ContentTemplate | mapContentTemplateRow | RESERVED_ROUTE_BASES | isValidRouteBase | isReservedRouteBase | normalizeRouteBase`. Assertions in `template-db-types.assertions.ts` (48 assertions, all pass). `src/lib/content-engine/index.ts` updated to export all new types and helpers. Server-only CRUD helpers in `src/lib/cms/content-templates.ts` — 5 functions: `createContentTemplate | listContentTemplates | getActiveSingleTemplateByRouteBase | getActiveSingleTemplateForContentType | deactivateContentTemplate`. No public routes, no admin UI, no binding migration.
- Phase 6P architecture plan (Session 132): `docs/content-template-single-model-plan.md` created. Explicitly separates three levels: (1) **atomic widgets** (text, heading, image, button, dynamicField — the permanent primitives); (2) **reusable section patterns** (saved compositions of atomic widgets, inserted by copy into pages/templates — where Hero/CTA should live eventually); (3) **content single templates** (a page layout assigned to a content type, rendering entries at stable public URLs like `/projects/demo-project`). Recommended data models: separate `content_templates` table (not overloading `pages`); separate `section_patterns` table (copy-on-insert, no global linking in MVP). URL strategy: configurable `routeBase` per content type. 18 open questions for owner documented. No application code changed.
- Phase 6O browser QA pass (Session 131): all dual-binding scenarios verified end-to-end via DOM inspection. (A) Inspector shows both heading and subheading binding panels for Hero widget ✅. (B) Heading already bound to `project/title`; subheading bound to `project/description` via picker (content types API, fields API, POST /bindings all 200) ✅. (C) Active entry context sync: selecting Demo Project in heading panel instantly syncs subheading panel to same entry; clearing from subheading panel clears heading panel (bidirectional) ✅. (D) Preview resolver: `GET /preview/[slug]?entryId=<uuid>` shows resolved heading + subheading; without entryId shows literal fallbacks; `?contentType=project&entry=demo-project` slug-based lookup resolves both fields ✅. (E) Mixed fallback: with subheading binding removed, preview shows heading resolved + subheading literal ✅. (F) No layout dirty state affected by binding operations ✅. (G) RGL grid (5 items), media picker button, edit-entry links all intact (regression check) ✅. One transient issue observed: first request to `GET /admin/content-engine/types` hung due to exhausted Supabase connection pool from a previous hung request; resolved by restarting the Next.js dev server — no code change needed (server-side connection pool is reset on restart). No bugs in Phase 6N code found.
- Editor-only empty-state placeholders keep cleared Hero/RichText/Image/CTA/Heading/Text/Button widgets visible and selectable without changing public rendering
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

**Phase 7A** (visual editor shell prototype) is complete. Drive Phases 4A–4G are complete (Drive media MVP functionally done). Content Engine Phases 1–4A are complete — see [`../content-engine-plan.md`](../content-engine-plan.md). Core decision recorded: **the content engine should be editor-first, not admin-schema-first**. Type foundation in `src/lib/content-engine/`; DB foundation in `supabase/migrations/20260525120000_content_engine_foundation.sql`; CRUD helpers in `src/lib/cms/content-engine.ts`; protected smoke route at `POST /admin/content-engine/smoke`.

**Phase 7C** (functional polish) is complete. **Phase 7D** (editor bugfix — publish stuck state, preview, canvas padding) is complete. **Phase 7E** (canvas width — section cards bounded, not full workspace) is complete. **Phase 7F** (canvas max-width fidelity — section cards now derive width from configured `maxWidth` setting) is complete. **Phase 7G** (browser QA — all checklist items passed, no bugs) is complete. **Phase 7H** (RGL behavior and grid usability pass — resize handles, collision/compaction, width-aware grid density, default widget sizes, constraints, overflow clipping, grid-dot placement) is complete. **Phase 7I** (browser QA and bugfix pass for Phase 7H) is complete — all 13 Phase 7H feature checks and all 10 regression checks passed; no bugs found. **Phase 6M** (page-level active entry context) is complete. **Phase 6N** (hero.subheading binding target) is complete — `SubheadingBindingPanel` created; `HeroContentEditor` renders it below the subheading input; runtime resolver updated to apply both heading and subheading bindings via `applyHeroBindingsToLayout`; 24 resolver assertions pass; full build clean. **Phase 6O** (browser QA for dual Hero bindings) is complete — all dual-binding scenarios verified. **Phase 6P** (architecture plan) is complete — see `docs/content-template-single-model-plan.md`. **Phase 6R** (DB foundation for `content_templates`) is complete — migration, pure types, assertions, server-only helpers. **Phase 6S** (admin template assignment UI) is complete — protected route `GET/POST/DELETE /admin/pages/[pageId]/template`; editor page settings panel shows template section; no public single route. **Phase 6T** (template preview entry selector) is complete — compact selector in top bar; uses existing `ActiveEntryContext`; Preview URL appends `?entryId=` when entry selected; no public single route. **Phase 6U** (public single route handler) is complete — `src/app/[routeBase]/[entrySlug]/page.tsx` resolves active `content_templates` by routeBase, loads the published template page layout, loads the content entry by slug + contentTypeId, applies existing binding resolver pipeline, resolves media assets, and renders with `GridPageRenderer` wrapped in `ThemeVariables`. Archived entries return 404; draft entries render (entry publish UI deferred). Two server-only helpers added: `getPublishedPageById` in `src/lib/cms/pages.ts` and `getContentEntryBySlugAndContentTypeId` in `src/lib/cms/content-entries.ts`. No widget schema, public renderer architecture, RGL, media/Drive/theme, or package changes.

**Phase 6W** (next product direction decision) is complete — see [`../content-next-product-direction-decision.md`](../content-next-product-direction-decision.md). **Phase 6X** (first atomic widgets foundation) is complete: `heading`, `text`, and `button` were added; Hero/CTA remain temporary scaffolding; `dynamicField` was not implemented. **Phase 6X-QA** (browser QA pass for atomic widgets) is complete — all 13 QA checklist items passed; zero bugs found; no code changes were required. **Phase 6Y** (dynamicField atomic widget) is complete — see Current Phase for details. **Phase 6Y-QA** (browser QA for dynamicField) is complete — zero bugs found; no code changes required. All QA items passed: palette tile visible and searchable ("שדה דינמי"), drag-to-add works, canvas shows fallbackText, inspector shows description + fallbackText field + binding panel (no media picker), binding picker shows content types + fields, binding create/delete works via existing routes, resolved value shown in inspector ("Runtime Bound Heading QA" from project/title), ActiveEntryContext bidirectional sync with top-bar template selector, binding does not dirty layout, fallback text edits DO dirty layout and update canvas live, save/refresh/publish all work, binding persists after refresh, preview without entryId shows fallback, preview with entryId resolves value, public single route `/projects/demo-project` returns 200 with resolved value, no RGL on public route, theme vars applied, Hero heading + subheading bindings unaffected.

**Phase 6Z** (direction decision) is complete — see [`docs/phase-6z-direction-decision.md`](../phase-6z-direction-decision.md). Three candidate paths compared: (1) reusable section pattern foundation, (2) entry publish/status workflow, (3) migration-aware temporary site workflow. Decision: **Path 2 — entry publish/status workflow first** (Phase 6AA). Rationale: the public single route is already built but non-functional for real visitors because no entry can be published (entries are always `draft`). Path 2 is the smallest fix that makes the feature genuinely usable end-to-end — no new migration, no new packages, adds only publish/archive route handlers and a status UI. Path 1 (section patterns) follows as Phase 6AB once content lifecycle is complete. Path 3 (migration tooling) is an opportunistic cleanup task.

**Phase 6AA** (entry publish/status workflow) is complete. New files: `src/app/admin/content-engine/entries/[entryId]/publish/route.ts` (`POST`) and `src/app/admin/content-engine/entries/[entryId]/archive/route.ts` (`POST`) — both call new server helpers and return safe JSON. New client components: `PublishEntryButton` and `ArchiveEntryButton` under `src/components/admin/content-engine/`. The entry edit page (`/admin/content-engine/entries/[entryId]`) now includes a status action card with Publish (disabled when already published) and Archive (disabled when already archived) buttons — both call the new routes and call `router.refresh()` on success. New server helpers added to `src/lib/cms/content-entries.ts`: `updateContentEntryStatus` (private), `publishContentEntry` (public export), `archiveContentEntry` (public export). `getContentEntryBySlugAndContentTypeId` accepts a new `publishedOnly?: boolean` option. Public single route (`src/app/[routeBase]/[entrySlug]/page.tsx`) updated to pass `publishedOnly: true` — draft and archived entries now return 404 at public URLs. The query-param preview route (`/preview/[slug]?entryId=...`) continues to work for draft entries. Status badges on entry list and edit screens were already present from Phase 6H. Hebrew labels added: `publishAction`, `archiveAction`, `publishing`, `archiving`, `publishSuccess`, `archiveSuccess`, `publishFailed`, `archiveFailed`, `entryStatus`. No DB migration, no new packages, no renderer/schema/editor/RGL changes.

**Phase 6AA-QA** (entry publish/status QA) is complete — zero bugs found. All lifecycle behaviors verified: draft → public 404, publish → public 200, archive → public 404, preview still works for draft `entryId` (no `publishedOnly` filter on preview route), Hero and DynamicField bindings resolve correctly on the public single route. Publish button correctly disabled when status is `published`; Archive button correctly disabled when status is `archived`. RGL isolation clean (no leakage outside `GridVisualSectionEditor`). Hebrew scan clean (no raw Hebrew in `.tsx` files). `tsc --noEmit` clean, `next build` clean.

**Phase 6AB** (reusable section pattern foundation — DB/types/helpers only) is complete. New migration: `supabase/migrations/20260529130000_section_patterns.sql` — creates `public.section_patterns` table with `site_id`, `name`, `description`, `category`, `section_json` (jsonb array), `thumbnail_media_asset_id`, `is_archived`, `sort_order`, `created_at`, `updated_at`; CHECK constraints on name/category non-empty, sort_order ≥ 0, section_json must be array; 4 indexes; `set_updated_at` trigger; RLS enabled (no public policies). New pure files: `src/lib/content-engine/section-pattern-db-types.ts` (`SectionPatternRow`, `SectionPattern`, `mapSectionPatternRow`); `src/lib/content-engine/section-pattern-helpers.ts` (`normalizePatternName`, `normalizePatternCategory`, `isValidPatternName`, `isValidPatternCategory`, `cloneSectionsForPatternInsert`). Server-only helpers: `src/lib/cms/section-patterns.ts` (`createSectionPattern`, `listSectionPatterns`, `getSectionPatternById`, `archiveSectionPattern`). All types/helpers exported from `src/lib/content-engine/index.ts`. Copy-on-insert model: `cloneSectionsForPatternInsert` generates new section and widget IDs, remaps all placement `widgetId` references, deep-clones props, does not mutate source. No editor UI, no pattern library panel, no insertion UI in this phase. 16 DB-type assertions + 57 helper/clone assertions = 73 new assertions, all pass. `tsc --noEmit` clean, `next build` clean. Note: migration not yet applied to local DB — Supabase containers were offline at time of implementation (postgres image `17.6.1.131` not cached); migration will apply on next `supabase start`.

**Phase 6AC** (save selected section as reusable pattern — first editor UI) is complete. New protected route `POST /admin/section-patterns` accepts `{ name, description?, category?, sections: [GridSection] }`, validates with existing Phase 6AB helpers, calls `createSectionPattern`, returns `{ ok: true, pattern }`. `GET /admin/section-patterns` lists active patterns with optional `?category=` filter. New client component `SaveSectionPatternForm` (`src/components/admin/pages/visual-editor/section-patterns/SaveSectionPatternForm.tsx`) — local state for name/category/description/status, POSTs a JSON-safe clone of the section (no ID remapping), shows success/error feedback, does not mutate layout, does not mark dirty, does not insert anything. `EditorRightInspector.tsx` updated: `SectionInspector` now imports and renders `SaveSectionPatternForm` below section settings and above the danger zone (content tab only). Hebrew labels added under `he.admin.pages.detail.fullScreenEditor.sectionPattern`. No insertion UI, no pattern library panel, no widget schema change, no RGL change, no public renderer change, no new packages. `tsc --noEmit` clean, `next build` clean, all 9 assertion suites pass, all scans clean. Browser QA deferred to Phase 6AC-QA (migration must be applied first).

**Phase 6AC-QA** (save-as-pattern QA) is complete. Migration `20260529130000_section_patterns.sql` confirmed applied — `public.section_patterns` table exists. DB constraints verified via direct SQL: name-empty check rejects correctly, non-array `section_json` rejects correctly, valid insert succeeds with auto UUID and `is_archived=false`. One bug fixed: `SaveSectionPatternForm` state (name/status/error) was not resetting when switching between sections — fixed by adding `key={section.id}` on the component in `EditorRightInspector.tsx`, causing React to remount and clear state on section change. Route/form code-review QA: no layout mutation, no dirty-state mutation, no page save triggered confirmed by code inspection. Browser QA blocked by session expiry (Google OAuth required; both browser tabs redirected to login). Automated validation: `tsc --noEmit` clean, `npm run build` clean, all 10 assertion suites pass, all scans clean.

**Phase 6AD** (pattern insertion UI) is complete. New client component `InsertSectionPatternPanel` (`src/components/admin/pages/visual-editor/section-patterns/InsertSectionPatternPanel.tsx`) — fetches `GET /admin/section-patterns` on mount using a cancellation-guarded inline async effect, lists all active patterns with name/category/optional description, per-pattern Insert button calls `cloneSectionsForPatternInsert` (fresh IDs for all sections and widgets) then `onInsertSections`. Refresh link increments a `refreshKey` state to re-trigger the effect without violating the `react-hooks/set-state-in-effect` lint rule. `insertSectionsFromPattern(sections: GridSection[])` added to `usePageEditorState` — appends cloned sections to layout, marks dirty, selects the first inserted section, clears widget selection. The function is threaded: hook return → `VisualPageEditorShell` destructs `insertSectionsFromPattern` as `handleInsertSectionsFromPattern` → passed as `onInsertSections` prop to `EditorLeftSidebar` → rendered in a new collapsible "תבניות סעיפים" panel at the bottom of the sidebar (same toggle-button + chevron pattern as navigator and responsive tools). Hebrew labels added to `he.ts` under `sectionPattern`: `patternsPanelTitle`, `patternsPanelDescription`, `loadingPatterns`, `failedToLoadPatterns`, `noPatterns`, `insertPattern`, `insertingPattern`, `insertedPattern`, `patternCategory`, `refreshPatterns`, `patternInsertHint`. No pattern editing/deletion UI, no global linked symbols, no widget schema changes, no public renderer changes, no new packages, no DB migrations. `tsc --noEmit` clean, `next build` clean, `InsertSectionPatternPanel` lint-clean.

**Phase 6AD-QA** (pattern insertion QA) is complete. Zero bugs found. Automated validation: `tsc --noEmit` clean, `next build` clean, all 10 assertion suites pass (16+57 pattern, 99 helpers, 57 db-types, 17 binding-db-types, 9 entry-db-types, 48 template-db-types, 31 resolver, editor-utils and rgl-adapter exit 0). 42 programmatic insertion assertions written and run against actual DB data — verified: ID remapping (section IDs, widget IDs, placement widgetId references all differ from source), duplicate insertion independence (two insertions from same pattern produce independent copies with different IDs, all unique), props/settings/layouts preservation, multi-breakpoint remapping (desktop + tablet placement widgetId references both updated to cloned IDs), source pattern JSON not mutated by any operation, layout append appends at end without touching existing sections, all section IDs remain unique after double insert, browsing-only behavior (panel open/refresh does not mutate layout or trigger dirty state). Browser QA blocked by expired Google OAuth session (same limitation as 6AC-QA). One cosmetic note: `insertingId` never visually renders "מכניס..." because `cloneSectionsForPatternInsert` and `onInsertSections` are both synchronous, so set/clear batch in the same React render — functional behavior (insert, dirty, selection) correct. Two QA test patterns inserted in local DB for future browser session use (IDs: `4b192c20-…` "QA Hero Pattern" category=qa-test, `71e66b32-…` "QA Button Pattern" category=general). Hebrew scan clean. RGL boundary scan clean. No new packages. No DB migrations. No widget schema changes. No public renderer changes.

**Phase 6AE** (next-direction decision — docs-only) is complete — see [`docs/phase-6ae-patterns-next-direction.md`](../phase-6ae-patterns-next-direction.md). Three options compared: (A) pattern management polish (rename/archive/reorder), (B) build first real Chamama section patterns, (C) pause CMS engine and use current capabilities on real Chamama site pages. **Recommendation: Option B first.** Rationale: real content value before tooling polish; populates pattern library; validates widget registry and editor UX against real content requirements; Option A follows once library is populated; Option C follows once representative patterns exist. Proposed sequence: 6AF (build patterns) → 6AG (capability gap fixes) → 6AH (management UI) → 6AI (assemble real pages).

**Phase 6AF** (build first real Chamama section patterns) is complete — see [`docs/chamama-section-patterns-seed.md`](../chamama-section-patterns-seed.md). Five real Chamama section patterns inserted into the local `section_patterns` table via DB fallback (browser Google OAuth expired again): (1) הצהרת פתיחה — החממה (`hero`, heading+text+button), (2) בלוק מניפסט יוטוגוגי (`content`, heading+richText), (3) תמונה וטקסט — רעיון למעשה (`content`, image+heading+text), (4) רצועת קריאה לפעולה (`cta`, heading+text+button, background:brand), (5) פתיח פרויקט (`project`, heading+dynamicField+text). All patterns: atomic widgets only, no Hero/CTA compound, desktop+tablet+mobile layouts. Scratch page "תבניות — דף גרידה" (slug `pattern-seed-scratch`) created. Clone round-trip verified: 193 QA assertions (structural checks, ID remapping, Hebrew text preservation, dual-insert independence, DB widget counts). Capability gaps documented: no cards/list widget (high priority), no nav widget, no form widget, no divider. No code changes. `tsc --noEmit` clean, build clean, all 10 assertion suites pass.

**Phase 6AI** (assemble first real Chamama homepage) is complete — see [`docs/chamama-homepage-assembly.md`](../chamama-homepage-assembly.md). Homepage "בית — החממה — טיוטה" assembled via DB script (browser Google OAuth expired again): page ID `297536a9-8411-4e67-9227-4e11965c3efb`, slug `home-draft`. Four patterns inserted in order: (1) הצהרת פתיחה — החממה (hero — customized: h1 "תיכון החממה", subtext, button href `#manifesto`), (2) בלוק מניפסט יוטוגוגי (content — customized: h2 "למידה שמתחילה בבעלות", richText body updated), (3) תמונה וטקסט — רעיון למעשה (content — customized: h2 "מקום שבו רעיונות הופכים למעשה", body updated), (4) רצועת קריאה לפעולה (cta — customized: h2 "רוצים לדעת יותר?", body updated, button "צרו קשר" href `#contact`). Each section cloned with fresh IDs via `cloneSectionsForPatternInsert`. Page published via DB `status='published'`. Public preview `GET /preview/home-draft` returns HTTP 200 with all four sections' Hebrew content confirmed in HTML. 81 QA assertions passed (page metadata, section structure, content strings, ID uniqueness, public preview). `tsc --noEmit` clean, `npm run build` clean. Key gaps: no nav widget (high — header/footer nav impossible), image section needs real media asset (medium). No application code changed.

**Phase 6AG** (nav atomic widget) is complete. New `nav` widget type added across the full stack: schema (`NavWidgetProps` — title, links array, layout:"horizontal"); widget registry (colSpan 12 rowSpan 2, constraints minColSpan:4 maxColSpan:12 minRowSpan:1 maxRowSpan:4, default links: בית/מי אנחנו/פרויקטים/צרו קשר); public renderer (`NavWidget.tsx` — semantic `<nav>`, RTL-aware, `safeHref` sanitisation, theme CSS variables, no client JS, no RGL); inspector (`NavContentEditor.tsx` — title input + up to 6 link slots, add/remove buttons); palette tile (SVG icon, searchable as "ניווט"); `SectionEditorPanel` label map updated; `WidgetPartialProps` union in `editor-utils.ts` updated. All Hebrew centralized in `he.ts`. `tsc --noEmit` clean, `npm run build` clean, all 10 assertion suites pass, Hebrew scan clean, RGL boundary scan clean, package diff clean. Browser QA blocked (Google OAuth expired). Limitations: horizontal layout only, no dropdowns, no hamburger/mobile-collapse, no logo/media asset, no active-route detection, no DB-backed menus — nav is a plain widget in the page grid, not a global navigation system.

**Phase 6AG-QA** (nav widget QA) is complete — full browser QA performed (user provided authenticated session). Programmatic: 81/81 assertions (safeHref 13, structural, round-trip, public preview, regression). Browser: palette tile visible and searchable as "ניווט" ✅; drag-to-add from palette to canvas works ✅; nav widget appears in canvas with correct full-width default placement ✅; 8-direction RGL resize handles present (104 total on 13 widgets) ✅; inspector shows title field + 4 link slots with label/href + remove buttons ✅; live title edit updates canvas immediately ✅; add link creates new slot ✅; remove link removes slot ✅; max-6 cap: "הגעתם לרשימה המרבית (6 קישורים)" hint appears and add button hides ✅; no media picker / no binding panel ✅; save draft succeeds ✅; refresh persists nav ✅; publish turns button green ✅; public preview renders nav bar RTL (החממה right, links left), all 4 links as anchors, all existing homepage sections still render ✅; `<nav dir="rtl">` confirmed in DOM with 3 CSS-only responsive copies ✅; no RGL / no dangerous hrefs in public HTML ✅; dirty guard (beforeunload) blocked navigation attempts ✅. No bugs found. No code changes required.

**Phase 6AH** (static site reference — docs-only) is complete — see [`docs/chamama-static-site-reference.md`](../chamama-static-site-reference.md). The static Chamama site at `https://chamama.netlify.app/` is recorded as the long-term visual and product reference target. It defines the capability gaps the CMS must close (cards/list widget, footer, forms, anchor IDs, scroll behavior, richer responsive controls) and the migration principle: translate each static section into atomic widgets, section patterns, content entries, media assets, and theme tokens — without hard-coding anything Chamama-specific into the engine. No application code changed.

**Phase 6AM-QA** (cards responsiveness bugfix) is complete. **Root cause:** `CardsWidget.tsx` used Tailwind viewport-based media queries (`md:grid-cols-2 lg:grid-cols-3`) that react to the browser *viewport* width, not the widget container width. In the visual editor, the viewport is always full-width (desktop), so mobile/tablet breakpoints in the editor always showed 3 columns regardless of the device frame. **Fix:** Replaced the media query grid with `repeat(auto-fill, minmax(min(W, 100%), 1fr))` inline style — container-responsive grid that reflows based on actual container width. `W` maps `columns` prop → 340px (2 cols), 280px (3 cols), 200px (4 cols). Results: editor mobile frame (390px) → 1 column; editor tablet frame (820px) → 2–3 columns; public preview desktop → 3 columns (at 960px container). CSS classes (`md:grid-cols-2`, `lg:grid-cols-3`) confirmed to be generated by Tailwind v4 — the renderer's 3-copy CSS approach in the public renderer remains correct and unchanged. One file changed: `CardsWidget.tsx`. All 10 assertion suites pass, `tsc --noEmit` clean, `npm run build` clean, RGL boundary clean, Hebrew scan clean.

**Phase 6AM** (cards atomic widget) is complete. New `cards` widget added across the full stack. Schema: `CardsWidgetItem { title, text?, href?, linkLabel?, imageUrl? }` and `CardsWidgetProps { title?, intro?, columns?: 2|3|4, items?: CardsWidgetItem[] }`. Registry: default colSpan 12, rowSpan 6, 3 default items, columns:3; constraints minColSpan:4 maxColSpan:12 minRowSpan:3 maxRowSpan:20. Public renderer: `CardsWidget.tsx` — RTL-aware, responsive CSS Grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-{2|3|4}`), theme CSS variables, optional image/link per card, `safeCardHref` allows `/`, `#`, `https://`, `http://`, `mailto:`, `tel:`, no client JS, no RGL. Inspector: `CardsContentEditor.tsx` — section title, intro, columns select, up to 6 cards (title/text/href/linkLabel/imageUrl per card), add/remove buttons. Palette tile: 2×2 grid SVG icon, searchable as "כרטיסיות". All Hebrew in `he.ts`. `WidgetPartialProps` union updated. `SectionEditorPanel` label map updated. 26 new `cards` assertions pass; all 10 suites pass. `tsc --noEmit` clean, `npm run build` clean, RGL boundary clean, Hebrew scan clean, package diff clean. Full browser QA on About page: palette visible ✅, drag-to-add works ✅, inspector fields show (title/intro/columns/cards/add/remove) ✅, live canvas update ✅, save/refresh/publish pass ✅, public preview renders 9 `<article>` elements (3 cards × 3 responsive copies) ✅, no RGL ✅, home-draft regression clean ✅. `imageUrl` only in Phase 6AM; `mediaAssetId` deferred.

**Phase 6AL** (footer section pattern) is complete — see [`docs/chamama-footer-pattern.md`](../chamama-footer-pattern.md). Pattern "פוטר בסיסי — החממה" (category: `footer`, ID: `ee17f0f8`) created in `section_patterns` using existing `heading` + `richText` widgets — no new code, no new widget type. Settings: background muted, paddingY xl, maxWidth normal. richText contains school description, `mailto:info@chamama.org`, `tel:` phone number, and quick nav links. Inserted as final section in both home-draft (6 sections total) and about (7 sections total). Both pages re-published. Public preview HTTP checks: footer content, `mailto:`/`tel:` links, existing section anchor IDs (`manifesto`/`projects`/`contact`), and no-RGL all pass on both pages. 37/37 script assertions pass. `tsc --noEmit` clean, `npm run build` clean. No code changes. Browser QA blocked by Next.js extension hang-over from Phase 6AG2. Pattern library now has 8 active patterns. Key gap: footer links use dev preview URLs; richText can't easily match a multi-column footer layout without cards/list widget.

**Phase 6AG2** (section anchor IDs) is complete. `GridSectionSettings` now includes an optional `anchorId?: string` field. A pure `normalizeSectionAnchorId` helper in `section-style.ts` strips `#`, lowercases, converts spaces to hyphens, removes unsafe chars (`[^a-z0-9_-]`), collapses consecutive hyphens, strips leading/trailing hyphens/underscores, and truncates to 80 chars — returning `undefined` for empty/invalid input. The public `SectionRenderer` emits `id={anchorId}` when the normalized value is present; existing sections without `anchorId` render unchanged. The section inspector in `EditorRightInspector` (`SectionInspector`) gains an anchor ID text input with local state, blur-time normalization, and a Hebrew hint label. All strings in `he.ts` (`anchorIdLabel`, `anchorIdPlaceholder`, `anchorIdHint`). Anchor IDs set on both real pages: home-draft (`manifesto`/`projects`/`contact`) and about (`manifesto`/`projects`/`contact`). Public HTML confirmed: `id="manifesto"`, `id="projects"`, `id="contact"` present in both `/preview/home-draft` and `/preview/about`. 29 new `normalizeSectionAnchorId` assertions added; all 10 suites pass. `tsc --noEmit` clean, `npm run build` clean. Browser inspector QA partially blocked by Next.js hot-reload; all programmatic checks complete.

**Phase 6AJ** (About page — second real Chamama page) is complete — see [`docs/chamama-about-page-assembly.md`](../chamama-about-page-assembly.md). Page "מי אנחנו — החממה" (slug `about`, ID `908ce6a5-1a65-4a52-8676-3ac08ba83e4a`) created via admin UI, assembled from 4 existing section patterns + 2 manual sections, saved/published via editor. 6 sections: nav → opening ("מי אנחנו" h1) → philosophy muted ("מה הופך אותנו לבית ספר אחר?") → daily-life image+text ("איך נראים החיים בחממה?") → team ("צוות שמחזיק חופש") → CTA brand ("רוצים להבין אם החממה מתאימה לכם?"). Full browser QA: save/refresh/publish/preview all pass, 3 breakpoints confirmed, 0 RGL elements, 0 dangerous hrefs, home-draft regression clean. `tsc --noEmit` clean. No code changes. Key gaps: image section needs real asset, `#contact`/`#projects` anchor links non-functional, no staff cards, no footer.

**Next recommended step: Phase 6AN-cautious retry** — recreate card patterns using a validated script or the authenticated browser editor, validate every section JSON before any DB write, write first to a scratch page, and only then update `home-draft` / `about`.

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

A Content Engine checkpoint document has been written: see [`docs/content-engine-checkpoint.md`](../content-engine-checkpoint.md). It summarizes what works, what is missing, confirmed architectural decisions, risks of immediate expansion, and three strategic options (expand bindings / improve authoring flow / pause for editor UX). Phase 6J is complete as docs-only: see [`docs/content-binding-abstraction-plan.md`](../content-binding-abstraction-plan.md). The plan defines reusable `useFieldBinding` and `WidgetPropBindingPanel` contracts, page-level active entry context options, and a future resolver extension model. Phase 6K is complete: `useFieldBinding` extracted from `HeadingBindingPanel` with no behavior changes; all validation and scans pass. Phase 6L is complete: `WidgetPropBindingPanel` created as the reusable UI wrapper; `HeadingBindingPanel` refactored to a zero-logic compatibility wrapper; all validation and scans pass. Recommended next step: **Phase 6M** — decide whether to add the second binding target (`hero.subheading`) or first add page-level active entry context. Recommended: plan page-level active entry context before adding a second bound prop so multi-field binding UX stays coherent.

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
- Phase 6K — `useFieldBinding` extraction: **complete** — `src/components/admin/pages/inspector/bindings/useFieldBinding.ts` created; `HeadingBindingPanel` refactored to thin UI wrapper; all validation and scans pass.
- Phase 6L — `WidgetPropBindingPanel` wrapper: **complete** — `src/components/admin/pages/inspector/bindings/WidgetPropBindingPanel.tsx` created; `HeadingBindingPanel` refactored to compatibility wrapper (no state, no hook call); all validation and scans pass.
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
