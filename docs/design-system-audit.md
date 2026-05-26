# Design System Audit — `/admin/design`

> **Purpose:** Define exactly what `/admin/design` should show and what should be
> editable before any new editors are added.  This document is the planning
> basis for Design System Phases 7B–7F.
>
> **Scope:** Audit only.  No code changes in this pass unless explicitly noted.

---

## 1. Purpose

`/admin/design` is the single surface for configuring the site's visual identity.
It currently mixes editable token editors, raw read-only token dumps, and
information-free stat cards in a way that confuses what is actionable.

Before adding more editors the surface needs to be cleaned up so that:

- Every value shown is either editable, or clearly explained as derived/technical.
- No raw internal data is shown just because it exists in the schema.
- The page reliably reflects what the owner can actually change.

---

## 2. Current `/admin/design` Inventory

Inspected: `src/app/admin/design/page.tsx`, `src/lib/theme/schema.ts`,
`src/lib/theme/css-vars.ts`, `src/lib/theme/default-theme.ts`.

### 2a. Header meta cards

| Label shown | Source | UI state | Keep? |
|---|---|---|---|
| "ערכת עיצוב פעילה" — value: `local-site` | hardcoded string | read-only | **No** — shows site slug, not a theme name; not actionable |
| "גרסה" — value: `theme.version` | `theme.version` (always `1`) | read-only | **No** — always `1`, never actionable |

The amber warning box at top says editing is not available yet (`readOnlyNote` +
`noEditingYet` in `he.ts`).  This is **stale** — multiple tokens are already
editable.  The box should be removed in Phase 7B.

### 2b. Preview card

| Element | Source | UI state | Keep? |
|---|---|---|---|
| `ThemePreview` live card | All active CSS vars | preview-only | **Yes** — valuable live preview of current theme |

The preview card correctly consumes live CSS variables and is the most valuable
non-editor element on the page.

### 2c. Colors section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `primary` | `theme.colors.primary` | **Editable** (`PrimaryColorEditor`) | Yes |
| `secondary` | `theme.colors.secondary` | **Editable** (`SecondaryColorEditor`) | Yes |
| `accent` | `theme.colors.accent` | **Editable** (`AccentColorEditor`) | Yes |
| `background` | `theme.colors.background` | Read-only swatch | → Should become editable (Phase 7C) |
| `surface` | `theme.colors.surface` | Read-only swatch | → Should become editable (Phase 7C) |
| `text` | `theme.colors.text` | Read-only swatch | → Should become editable (Phase 7C) |
| `mutedText` | `theme.colors.mutedText` | Read-only swatch | → Should become editable (Phase 7C) |
| `border` | `theme.colors.border` | Read-only swatch | → Should become editable (Phase 7C) |
| `danger` | `theme.colors.danger` | Read-only swatch | → Move to "system / derived" or hide (Phase 7B) |
| `success` | `theme.colors.success` | Read-only swatch | → Move to "system / derived" or hide (Phase 7B) |

**Notes:**
- `background`, `surface`, `text`, `mutedText`, `border` are consumed by
  `ThemeVariables` and public widgets.  They should be editable.
- `danger` and `success` are in the schema and emitted as CSS vars but are
  **not consumed by any current widget or renderer**.  They should be hidden
  or clearly marked as system colors until there is a use case.

### 2d. Typography section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `headingFontFamily` | `theme.typography.headingFontFamily` | **Editable** (`TypographyFontsEditor`) | Yes |
| `bodyFontFamily` | `theme.typography.bodyFontFamily` | **Editable** (`TypographyFontsEditor`) | Yes |
| `headingFontFamily` (duplicate) | same | TokenTable row (read-only) | **No** — duplicate of what the editor already shows |
| `bodyFontFamily` (duplicate) | same | TokenTable row (read-only) | **No** — duplicate of what the editor already shows |
| `baseFontSizeRem` | `theme.typography.baseFontSizeRem` | TokenTable row (read-only) | Marginal — keep only if labelled "derived" |
| `headingScale` | `theme.typography.headingScale` | TokenTable row (read-only) | Marginal — keep only if labelled "derived" |

**Notes:**
- `baseFontSizeRem` and `headingScale` are emitted as `--cms-font-size-base`
  and `--cms-heading-scale` but are **not consumed by any current widget**.
- The `TokenTable` below `TypographyFontsEditor` duplicates the two font values
  the editor already shows.  This table should be either removed or trimmed to
  only the non-editable tokens (`baseFontSizeRem`, `headingScale`) with a clear
  "technical / not editable" label.

### 2e. Radii section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `radii.none` | `theme.radii.none` | TokenTable (read-only) | No — internal scale value |
| `radii.sm` | `theme.radii.sm` | TokenTable (read-only) | No — internal scale value |
| `radii.md` | `theme.radii.md` | TokenTable (read-only) | No — internal scale value |
| `radii.lg` | `theme.radii.lg` | TokenTable (read-only) | No — internal scale value |
| `radii.xl` | `theme.radii.xl` | TokenTable (read-only) | No — internal scale value |
| `radii.full` | `theme.radii.full` | TokenTable (read-only) | No — internal scale value |

**Notes:**
- The entire radii section shows six scale values (`0`, `0.25rem` … `9999px`)
  that are not directly editable.
- In practice only `--cms-radius-lg` is consumed by the live preview card.
  The other values (`sm`, `md`, `xl`, `full`, `none`) are technically emitted
  but nothing in the current renderer uses them.
- The **button radius** is the user-facing radius control and it lives in the
  Buttons section already.
- Recommendation: **hide the Radii section** in Phase 7B.  A future card/surface
  radius token could be added when the renderer actually consumes it.

### 2f. Spacing section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `spacing.gridGap` | `theme.spacing.gridGap` | **Editable** (`GridGapEditor`) | Yes |
| `spacing.gridGap` (duplicate) | same | TokenTable row (read-only) | **No** — duplicate |
| `spacing.sectionPaddingDefault` | `theme.spacing.sectionPaddingDefault` | TokenTable (read-only) | No — emitted but not consumed by widgets |
| `spacing.cardPaddingDefault` | `theme.spacing.cardPaddingDefault` | TokenTable (read-only) | No — emitted but not consumed by widgets |

**Notes:**
- `sectionPaddingDefault` and `cardPaddingDefault` are emitted as
  `--cms-spacing-section` / `--cms-spacing-card` but are not consumed by any
  current widget (SectionRenderer uses `--cms-grid-gap` only).
- The TokenTable under `GridGapEditor` should be removed entirely in Phase 7B.
  A separate "spacing" sub-section could be added later when those tokens are
  live.

### 2g. Shadows section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `shadows.card` | `theme.shadows.card` | TokenTable (read-only) | See note |
| `shadows.floating` | `theme.shadows.floating` | TokenTable (read-only) | **No** — not consumed |

**Notes:**
- `--cms-shadow-card` is consumed by the `ThemePreview` card.  The shadow is
  therefore a "live" value, but it is currently only used in the admin design
  preview, not in any public widget.
- `--cms-shadow-floating` is emitted but nothing consumes it.
- Recommendation: **hide the Shadows section** in Phase 7B.  Shadows are
  complex to edit well (multi-value CSS strings) and there is no editor planned
  for them yet.  They can be revisited in Phase 7D.

### 2h. Buttons section

| Token | Source path | UI state | Keep? |
|---|---|---|---|
| `buttons.style` | `theme.buttons.style` | **Editable** (`ButtonTokensEditor`) | Yes |
| `buttons.radius` | `theme.buttons.radius` | **Editable** (`ButtonTokensEditor`) | Yes |
| `buttons.style` (duplicate) | same | TokenTable row (read-only) | **No** — duplicate |
| `buttons.radius` (duplicate) | same | TokenTable row (read-only) | **No** — duplicate |

**Note:** The `TokenTable` after `ButtonTokensEditor` duplicates both values the
editor already shows.  It should be removed in Phase 7B.

---

## 3. Decision Rule

Every value shown on `/admin/design` must be one of:

1. **Editable setting** — accompanied by an editor component that lets the admin
   save a new value.
2. **Derived/preview value with clear purpose** — shown only when it provides
   visible benefit and is labelled so the admin understands they cannot change it
   here (e.g. "technical values — not editable in this version").
3. **Hidden** — internal scale values, duplicates, unused tokens, and anything
   that would only confuse the admin.

> Do not show raw internal theme data just because it exists in the schema.

---

## 4. Recommended Visible / Editable Tokens

Target for Phase 7 (not all in one phase):

### Colors (all user-facing)

| Token | Status |
|---|---|
| `colors.primary` | Editable ✓ now |
| `colors.secondary` | Editable ✓ now |
| `colors.accent` | Editable ✓ now |
| `colors.background` | → Editable in Phase 7C |
| `colors.surface` | → Editable in Phase 7C |
| `colors.text` | → Editable in Phase 7C |
| `colors.mutedText` | → Editable in Phase 7C |
| `colors.border` | → Editable in Phase 7C |
| `colors.danger` | → Hide for now (not widget-consumed); revisit when needed |
| `colors.success` | → Hide for now (not widget-consumed); revisit when needed |

### Typography

| Token | Status |
|---|---|
| `typography.headingFontFamily` | Editable ✓ now |
| `typography.bodyFontFamily` | Editable ✓ now |
| `typography.baseFontSizeRem` | → Keep as "technical / derived" small note only; not a priority editor |
| `typography.headingScale` | → Keep as "technical / derived" small note only; not a priority editor |
| Heading weight, body weight | → Deferred; not in schema |
| Base size, heading scale (full editor) | → Deferred; not consumed by widgets |

### Spacing

| Token | Status |
|---|---|
| `spacing.gridGap` | Editable ✓ now |
| `spacing.sectionPaddingDefault` | → Hide for now; not consumed by widgets |
| `spacing.cardPaddingDefault` | → Hide for now; not consumed by widgets |

### Radii

| Token | Status |
|---|---|
| `buttons.radius` | Editable ✓ now (in Buttons section) |
| `radii.*` scale tokens | → Hide; only button radius matters to users right now |
| Card/surface radius | → Deferred; not in `buttons` schema; add when renderer consumes it |

### Shadows

| Token | Status |
|---|---|
| `shadows.card` | → Hide for now; consumed only in design preview, not public widgets |
| `shadows.floating` | → Hide; not consumed at all |
| Shadow editor | → Deferred to Phase 7D decision point |

### Buttons

| Token | Status |
|---|---|
| `buttons.style` | Editable ✓ now |
| `buttons.radius` | Editable ✓ now |

### Branding assets (not in theme schema — Phase 7E)

| Asset | Status |
|---|---|
| Logo | → Phase 7E; stored in `site_settings.branding` |
| Favicon | → Phase 7E |
| Social / OG image | → Phase 7E |

---

## 5. Hidden / Read-Only Recommendations

The following are currently **displayed** but should be **removed** from the
main settings view in Phase 7B:

| Item | Why to remove |
|---|---|
| Amber warning box ("editing not available") | Stale — editing IS available. Remove entirely. |
| "Active theme" stat card (shows `local-site`) | Shows site slug, not a theme name; not actionable. Remove. |
| "Version" stat card (always `1`) | Always `1`; never actionable. Remove. |
| Radii `TokenTable` (entire section) | All values are internal scale; only button radius matters. Hide section. |
| Shadows `TokenTable` (entire section) | Not widget-consumed; no editor planned immediately. Hide section. |
| Typography `TokenTable` rows for `headingFontFamily` / `bodyFontFamily` | Duplicate of editor above. Remove these rows. |
| Spacing `TokenTable` rows for `sectionPaddingDefault` / `cardPaddingDefault` / `gridGap` | `gridGap` duplicates editor. Other two not consumed. Remove entire spacing TokenTable. |
| Buttons `TokenTable` (style + radius rows) | Duplicate of ButtonTokensEditor. Remove. |
| `colors.danger` swatch | Not consumed by any widget. Hide until there is a use case. |
| `colors.success` swatch | Not consumed by any widget. Hide until there is a use case. |

**What should remain after cleanup:**

1. Page header — title and description (updated, no amber box)
2. Live preview card
3. Colors — 3 editable (primary, secondary, accent) + 5 "upcoming editable" swatches (background, surface, text, mutedText, border)
4. Typography — font editors only (no duplicate table)
5. Spacing — grid gap editor only (no duplicate table)
6. Buttons — style + radius editor only (no duplicate table)

---

## 6. Branding Model Recommendation

### Current state

`site_settings` has a `branding` JSONB column seeded with:

```json
{ "siteName": "Grid CMS Platform", "logo": null }
```

This column is not currently read or written by any application code.  The
`getSiteTheme()` helper only reads the `theme` column.

### Recommendation

Keep branding assets in `site_settings.branding`, **not** in `site_settings.theme`.

Rationale:
- Theme tokens are CSS design variables.  Branding assets are identity data
  (logo, name, favicon).  They have different semantics and different editors.
- Mixing them would require normalising image references alongside color values.
- `site_settings.branding` already exists and can hold JSONB safely.

### Proposed future branding shape

```jsonc
{
  "siteName": "Grid CMS Platform",
  "tagline": null,
  "logoMediaAssetId": null,       // UUID → media_assets.id
  "faviconMediaAssetId": null,    // UUID → media_assets.id
  "socialImageMediaAssetId": null // UUID → media_assets.id
}
```

**Rules:**
- Logo, favicon, and social image reference `media_assets.id` (UUID).
- Files are uploaded via the existing Drive upload pipeline —
  `POST /admin/media/upload` and the `MediaAssetPickerModal`.
- Do not store binary file data in the DB.
- Do not use Supabase Storage for these assets.
- No DB migration is needed to store this shape — the `branding` JSONB column
  already exists and defaults to `{}`.

**Reading branding:** Add `getSiteBranding(siteSlug)` in `src/lib/cms/site-branding.ts`
(server-only, mirroring `getSiteTheme`).

**Writing branding:** Add `updateSiteBranding(input)` following the
`updateSiteThemeToken` pattern.

---

## 7. Future Logo Flow

Recommended UX flow (to be implemented in Phase 7E):

1. Admin opens `/admin/design`, scrolls to a new **Branding** section.
2. Admin sees the current logo (or a "no logo" placeholder).
3. Admin clicks **"Choose from media library"** → `MediaAssetPickerModal` opens
   filtered to `image` kind.
4. Optionally admin uploads a new file via the existing `DriveUploadForm` or
   `POST /admin/media/upload` route.
5. Admin selects an asset → `site_settings.branding.logoMediaAssetId` is saved
   via a `POST /admin/design/branding/logo` route handler.
6. Design preview updates to show the selected logo.
7. The public header/layout component resolves the logo by reading
   `site_settings.branding.logoMediaAssetId`, fetching the media asset, and
   routing the image through `/media/[assetId]` (the public media delivery proxy
   added in session 91).

**Implementation note:** This entire flow reuses already-built infrastructure —
`MediaAssetPickerModal`, `POST /admin/media/upload`, `getMediaAssetById`, and
`/media/[assetId]`.  No new file-handling code is needed; only branding
read/write helpers and a new section on the design page.

**Prerequisite:** Phase 7B (cleanup) and Phase 7C (remaining color editors)
should land first.  Do not build the logo flow until the design page is clean.

---

## 8. Implementation Roadmap

### Phase 7B — `/admin/design` cleanup  *(next)*

**Scope: remove clutter, fix stale strings. No new editors. No schema changes.**

Changes:
1. Remove the amber warning box (`readOnlyNote` + `noEditingYet`).
2. Update `design.description` in `he.ts` — remove "read-only view" wording.
3. Remove the two stat cards (active theme slug + version).
4. Remove the entire **Radii** section (`TokenTable rows`).
5. Remove the entire **Shadows** section (`TokenTable rows`).
6. In **Typography**: remove the `TokenTable` entirely (both rows duplicate the editor or show unconsumed values).  Optionally add a small collapsed "technical values" note for `baseFontSizeRem` and `headingScale`.
7. In **Spacing**: remove the `TokenTable` entirely (`gridGap` duplicates the editor; `sectionPadding` and `cardPadding` are unconsumed).
8. In **Buttons**: remove the `TokenTable` (`style` and `radius` duplicate the editor).
9. Move `danger` and `success` color swatches out of the main read-only color grid (hide for now or add a collapsed "system colors" sub-section).

Validation: `tsc --noEmit`, `npm run build`, Hebrew scan, RGL scan.

---

### Phase 7C — Complete editable color tokens

**Scope: add editors for background, surface, text, mutedText, border.**

Changes:
1. Add `POST /admin/design/theme/background-color` route handler.
2. Add `POST /admin/design/theme/surface-color` route handler.
3. Add `POST /admin/design/theme/text-color` route handler.
4. Add `POST /admin/design/theme/muted-text-color` route handler.
5. Add `POST /admin/design/theme/border-color` route handler.
6. Add `updateSiteBackgroundColor`, `updateSiteSurfaceColor`, `updateSiteTextColor`,
   `updateSiteMutedTextColor`, `updateSiteBorderColor` to `site-theme-actions.ts`
   (follow exact pattern of `updateSitePrimaryColor`).
7. Create `BackgroundColorEditor`, `SurfaceColorEditor`, `TextColorEditor`,
   `MutedTextColorEditor`, `BorderColorEditor` components wrapping `ColorTokenEditor`
   (follow exact pattern of `PrimaryColorEditor`).
8. Add Hebrew strings to `he.ts` for each editor.
9. Add normalise-theme assertions for new tokens.
10. Remove the "read-only color swatches" block — all 5 tokens now have editors.

Reuses: `ColorTokenEditor` (generic, already parametric), `updateSiteThemeToken`
internal helper (already handles the upsert pattern).

---

### Phase 7D — Radius / shadow decision

**Scope: decide whether to add a constrained editor or hide shadows entirely.**

Options:
- **Option A (recommended):** Keep shadows hidden.  Add a `borderRadius` token
  for cards/surfaces if the renderer starts consuming `--cms-radius-md` or
  `--cms-radius-lg`.
- **Option B:** Add a constrained shadow editor with a fixed allowlist of
  named shadow presets (e.g. "none", "subtle", "card", "elevated") stored as
  named tokens rather than raw CSS strings.

Decision needed from owner before implementing.

---

### Phase 7E — Branding assets

**Scope: logo media selector on `/admin/design`.**

Changes:
1. Add `getSiteBranding(siteSlug)` server-only helper (reads `site_settings.branding`).
2. Add `updateSiteBranding(input)` server-only helper (upserts `site_settings.branding`).
3. Add `POST /admin/design/branding/logo` route handler.
4. Add a **Branding** section to `/admin/design/page.tsx` above or below Colors.
5. Add `LogoBrandingEditor` component that opens `MediaAssetPickerModal` filtered
   to `image` kind and saves the selected `mediaAssetId`.
6. Design preview section optionally renders the selected logo.
7. Add Hebrew strings for branding section.

No new file upload infrastructure needed — uses existing `MediaAssetPickerModal`
and `POST /admin/media/upload`.

---

### Phase 7F — Design QA pass

**Scope: verify the full design round-trip.**

Checklist:
- All editable color tokens persist and survive a page reload.
- Public preview at `/preview/[slug]` renders with the stored token values.
- Logo (if 7E is done) appears in the public preview header/layout.
- Hebrew RTL layout on `/admin/design` is intact.
- `normalizeSiteTheme` falls back safely for any missing token.
- No credentials in any response.
- `tsc --noEmit` clean, build clean, all scans pass.

---

## 9. Risks / Cautions

- **Do not over-polish the current UI.** `/admin/design` is functional scaffolding.
  A major UX redesign is expected later; do not couple cleanup decisions to
  final visual design.
- **Do not redesign `/admin/design` visually** in Phases 7B–7F.  Move or remove
  elements; do not restyle them.
- **Avoid adding token editors if the renderer does not consume them.**
  `baseFontSizeRem`, `headingScale`, `sectionPaddingDefault`, `cardPaddingDefault`,
  and all radii tokens (except `buttons.radius`) are currently emitted but not
  consumed by any widget.  Adding editors for them creates a false impression
  of live control.
- **Keep `theme` and `branding` concerns separate.** CSS design variables belong
  in `site_settings.theme`; identity assets belong in `site_settings.branding`.
  Do not add a `logoUrl` field to `SiteTheme`.
- **Avoid public renderer changes** unless a new token is actually consumed.
  Do not add a token editor and then patch the renderer just to justify the editor.
- **Preserve stored theme normalisation.** `normalizeSiteTheme` must continue to
  safely fall back for any stored value that does not pass validation.  Every new
  editable token must have a corresponding `safeColorToken` / `safeCssLengthToken`
  normaliser with a DEFAULT_THEME fallback.
- **Do not touch Content Engine, widgets, Drive, or media in Phase 7 work.**

---

## 10. Open Questions for Owner

1. **Should all 5 remaining color tokens** (`background`, `surface`, `text`,
   `mutedText`, `border`) become user-editable in Phase 7C, or should some remain
   fixed at the default?  (The schema already normalises them; adding editors is
   straightforward.)

2. **Should shadows be editable or hidden** for now?  A constrained preset-based
   shadow editor is feasible but requires design decisions about the allowlist.

3. **Should `danger` and `success` colors be editable**?  They are in the schema
   and emitted as CSS vars, but no widget currently consumes them.

4. **Should logo belong to `site_settings.branding`** (recommended) rather than
   `site_settings.theme`?

5. **Do we need separate light/dark logos** (e.g. for dark backgrounds)?

6. **Do we need favicon and social/OG image now or later?**  They reuse the same
   infrastructure as logo.

7. **Should site name and tagline live on `/admin/design`**, or should they be on
   a separate `/admin/settings` page?

8. **Is the scope of `/admin/design` "theme tokens only"** (colors, typography,
   spacing, buttons) **or "theme + branding"** (also logo, favicon, social image)?

9. **Should card/surface radius become editable?**  Currently only button radius
   is user-facing.  `--cms-radius-lg` is consumed by the design preview card but
   is not yet consumed by any public widget.

10. **Should `baseFontSizeRem` and `headingScale` become editable**, or should
    they remain fixed system values?  Adding editors would require corresponding
    renderer changes to actually apply them.
