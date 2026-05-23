# Theme & Branding Architecture Plan

Status: **planning only** — no implementation yet  
Created: 2026-05-22 (session 34)  
Related: `docs/SYSTEM_SPEC.md` §4.8, `docs/ROADMAP.md` §שלב 7–8  
Next coding task: create `src/lib/theme/schema.ts`, `src/lib/theme/default-theme.ts`, `src/lib/theme/css-vars.ts`

---

## 1. Purpose

The system needs a global design layer that acts as a single source of visual
truth for the entire site — analogous to:

- **WordPress/Elementor site settings** — the "global settings" panel where a
  site owner sets primary color, heading font, border radius, and spacing once,
  and every widget, section, and template inherits those values automatically.
- **Brand kit** — a company's defined palette, typography, and visual identity
  rules packaged in one place rather than scattered across individual pages.
- **Design token system** — named semantic values (`--color-primary`,
  `--font-heading`, `--radius-card`) that decouple a value's *role* from its
  *raw value* so changing the brand color in one place propagates everywhere.
- **Theme presets** — opinionated bundles of tokens that express a visual
  personality (clean / formal / playful / newspaper / high-tech) and can be
  switched instantly without editing every page.

### Problem being solved

Currently every widget, section, and renderer in this codebase uses
hard-coded Tailwind utility classes such as `bg-emerald-950`, `text-white`,
`rounded-md`, and `gap-6`. There is no way for a site owner to change the
primary brand color, heading font, or default border radius without editing
source code. The theme layer fixes this: tokens are defined once by the site
admin and consumed everywhere through CSS custom properties.

### Goal

Let a site define colors, typography, radius, spacing, and shadows once, then
have every widget and section automatically reflect those choices. Pages and
widgets must not need to be individually edited when the brand evolves.

---

## 2. Current Architecture Summary

### What exists today

| Layer | File | Current state |
|---|---|---|
| Canonical page layout | `src/lib/grid-cms/schema.ts` | `GridPageLayout → GridSection → WidgetInstance`, library-agnostic, no theme data |
| Widget registry | `src/lib/grid-cms/widgets.ts` | Static metadata, default props; no CSS variable references |
| Section style helpers | `src/lib/grid-cms/section-style.ts` | Returns hard-coded Tailwind classes for `background`, `paddingY`, `maxWidth` |
| Public renderer | `src/lib/grid-cms/renderer/GridPageRenderer.tsx` | No theme context; directly renders sections |
| Section renderer | `src/lib/grid-cms/renderer/SectionRenderer.tsx` | Hard-coded `gap-6`, `grid-cols-4/8/12`; CSS Grid with Tailwind |
| Widget renderer | `src/lib/grid-cms/renderer/WidgetRenderer.tsx` | Dispatches to widget components; no theme wiring |
| Hebrew strings | `src/lib/i18n/he.ts` | Single source of truth for all fixed Hebrew UI strings |
| Editor (RGL) | `src/components/admin/pages/visual-editor/` | Admin-only; no effect on public theme rendering |

### What does NOT exist yet

- A `SiteTheme` or `ThemeTokens` type.
- A theme schema file.
- A default theme.
- CSS custom property injection.
- A `ThemeProvider` or `ThemeVariables` component.
- A `site_settings` or `site_themes` Supabase table.
- An admin branding editor UI.
- Any mechanism for widget components to consume theme tokens.

### Key observations about the current renderer

The `SectionRenderer` gap (`gap-6`) and the background/brand classes in
`section-style.ts` (`bg-emerald-950 text-white` for "brand") are currently
hard-coded. These are exactly the values that will be replaced by CSS variables
once the theme layer exists. The migration path is therefore:

```
bg-emerald-950  →  bg-[var(--cms-color-brand-bg)]
text-white      →  text-[var(--cms-color-brand-text)]
gap-6           →  gap-[var(--cms-grid-gap)]
```

Tailwind's arbitrary value syntax (`bg-[...]`) makes this migration incremental
— widgets and sections can be migrated one at a time.

---

## 3. Core Decision: Theme as a Separate Canonical Layer

The theme system must be a **separate canonical layer** from page layout.
These two concerns must never be mixed:

```
GridPageLayout   — structure, placement, and widget content
     ↕  (no coupling)
SiteTheme        — global visual identity and design tokens
```

### Rules

- `GridPageLayout` never stores theme values. Widget props store only
  content-related data (text, image URLs, alignment, CTA links). They do not
  store brand colors, font names, or radius values.
- `SiteTheme` never stores layout. It knows nothing about sections, widgets,
  or page structure.
- Widgets **consume** tokens by referencing CSS custom properties. They do not
  hard-code brand values.
- Changing the site theme must not require touching any page or widget
  instance. It must propagate automatically through CSS variables.
- Widgets may optionally receive a *variant* override (e.g., a CTA widget set
  to "dark mode" variant), but the variant refers to a token set, not a raw
  value.

---

## 4. Proposed `SiteTheme` TypeScript Model

This is the MVP-conservative proposed type. It avoids over-engineering — it
covers the most impactful token categories while remaining maintainable.

```typescript
/** Schema version — increment if the shape changes in a breaking way. */
type ThemeVersion = 1;

type ColorPalette = {
  /** Primary brand action color — buttons, links, highlights. */
  primary: string;
  /** Secondary brand color — accents, badges, secondary buttons. */
  secondary: string;
  /** Accent/contrast pop color. */
  accent: string;
  /** Page/app background. */
  background: string;
  /** Card, panel, input surface color. */
  surface: string;
  /** Main body text color. */
  text: string;
  /** Subdued/caption text color. */
  mutedText: string;
  /** Default border color. */
  border: string;
  /** Semantic danger/error color. */
  danger: string;
  /** Semantic success/positive color. */
  success: string;
};

type TypographyTokens = {
  /**
   * CSS font-family string for headings.
   * Should be a Google Fonts value or a safe system stack.
   * Example: "'Heebo', sans-serif"
   */
  headingFontFamily: string;
  /**
   * CSS font-family string for body text.
   * Example: "'Assistant', sans-serif"
   */
  bodyFontFamily: string;
  /**
   * Base font size in rem.
   * Default: 1 (= 16px in most browsers).
   */
  baseFontSizeRem: number;
  /**
   * Heading scale multiplier applied to each heading level.
   * Default: 1.25 (major third scale).
   */
  headingScale: number;
};

type RadiusTokens = {
  none: string;   // "0"
  sm: string;     // "0.25rem"
  md: string;     // "0.375rem"
  lg: string;     // "0.5rem"
  xl: string;     // "0.75rem"
  full: string;   // "9999px"
};

type SpacingTokens = {
  /**
   * Default vertical padding for page sections.
   * Maps to the "md" paddingY token.
   * Default: "2.5rem"
   */
  sectionPaddingDefault: string;
  /**
   * Default padding inside cards/widget frames.
   * Default: "1.25rem"
   */
  cardPaddingDefault: string;
  /**
   * Default grid gap between widget cells.
   * Default: "1.5rem" (= gap-6 in Tailwind)
   */
  gridGap: string;
};

type ShadowTokens = {
  /** Shadow applied to card components. */
  card: string;
  /** Shadow applied to floating elements (modals, dropdowns). */
  floating: string;
};

type ButtonTokens = {
  /**
   * Border radius used on buttons.
   * Typically references a radius token value.
   * Default: "0.375rem"
   */
  radius: string;
  /**
   * Visual style variant.
   * - "filled"  — solid background.
   * - "outline" — transparent background, colored border.
   * - "ghost"   — no border or background, colored text only.
   */
  style: "filled" | "outline" | "ghost";
};

export type SiteTheme = {
  version: ThemeVersion;
  colors: ColorPalette;
  typography: TypographyTokens;
  radii: RadiusTokens;
  spacing: SpacingTokens;
  shadows: ShadowTokens;
  buttons: ButtonTokens;
};
```

### Design rationale

- All color values are plain CSS color strings (`"#2563eb"`, `"hsl(221 83% 53%)"`,
  `"oklch(0.6 0.24 260)"`). No Tailwind class names are stored — they are
  purely CSS values so they work regardless of which CSS framework is used.
- Font family values are complete CSS `font-family` strings so they can be
  dropped directly into `--cms-font-heading` without transformation.
- Radius values are CSS length strings so they map directly to CSS variables.
- Spacing values are CSS length strings for the same reason.
- The `SiteTheme` type is framework-agnostic — it contains no React, no
  Tailwind, and no RGL references.

---

## 5. Storage Options

### Option A — `site_settings` table (recommended for MVP)

```sql
create table public.site_settings (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references public.sites(id) on delete cascade,
  theme       jsonb not null default '{}',
  branding    jsonb not null default '{}',
  updated_at  timestamptz not null default now(),
  unique (site_id)
);
```

- One row per site.
- `theme` column stores the `SiteTheme` JSON (version + tokens).
- `branding` column stores separate branding assets: logo URL, favicon URL,
  social links — things that are not design tokens.
- The `unique (site_id)` constraint ensures exactly one settings row per site.

**Pros:**
- Simple. One row per site, one query to load all visual settings.
- Covers branding assets and theme tokens in one place.
- Easy to extend — add a new JSONB key without a migration.
- Aligns with the MVP constraint: one active theme per site.

**Cons:**
- No built-in support for named theme presets or theme history.
- Cannot easily let a user pick from multiple saved themes without additional
  columns or a related table.

### Option B — `site_themes` table

```sql
create table public.site_themes (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references public.sites(id) on delete cascade,
  name        text not null,
  theme       jsonb not null,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
```

- Multiple theme rows per site, with `is_active` flagging the current one.
- Enables named presets ("כחול", "ירוק כהה", "עיתון") saved as rows.
- Enables theme history and rollback.

**Pros:**
- Natural fit for a future theme picker / marketplace.
- Easy to add preset themes as seed rows.

**Cons:**
- More complex query (must filter `is_active = true`).
- Risk of multiple `is_active = true` rows without careful transaction logic.
- Premature for MVP where one active theme suffices.

### Recommendation: Option A for MVP, migrate to Option B in Phase 2

Use `site_settings` with a `theme` JSONB column for the first implementation.
When theme presets and a multi-theme picker become a real product requirement,
introduce `site_themes` via a migration. The `SiteTheme` TypeScript type
remains identical regardless of which table stores it — only the query layer
changes.

---

## 6. CSS Custom Properties Strategy

### The plan

The server reads the active `SiteTheme` object. A thin wrapper component
(or server function) converts token values to inline CSS custom properties and
injects them into the document root or a wrapping `div`.

### Proposed variable naming convention

```
--cms-color-primary
--cms-color-secondary
--cms-color-accent
--cms-color-bg
--cms-color-surface
--cms-color-text
--cms-color-muted
--cms-color-border
--cms-color-danger
--cms-color-success

--cms-font-heading
--cms-font-body
--cms-font-size-base
--cms-heading-scale

--cms-radius-none
--cms-radius-sm
--cms-radius-md
--cms-radius-lg
--cms-radius-xl
--cms-radius-full

--cms-spacing-section
--cms-spacing-card
--cms-grid-gap

--cms-shadow-card
--cms-shadow-floating

--cms-btn-radius
```

### Injection approach

```tsx
// ThemeVariables.tsx (server component — no "use client" needed)
export function ThemeVariables({ theme }: { theme: SiteTheme }) {
  const vars = buildCssVars(theme); // pure function, returns CSSProperties object
  return <div style={vars}>{/* children or portal */}</div>;
}
```

The `buildCssVars` helper maps `SiteTheme` fields to a flat `CSSProperties`
object. It is a pure function — no side effects, no browser APIs — so it is
fully server-compatible and testable.

### Consumption in widgets and sections

Widgets reference CSS variables in their styles:

```tsx
// Before theme tokens:
<button className="bg-emerald-700 rounded-md">

// After theme tokens:
<button
  className="rounded-[var(--cms-btn-radius)]"
  style={{ backgroundColor: "var(--cms-color-primary)" }}
>
```

Tailwind's arbitrary value syntax (`rounded-[...]`, `bg-[...]`) supports CSS
variable references, making the migration incremental. Structure and layout
classes (`flex`, `gap-4`, `px-6`) continue to use static Tailwind utilities —
only values that represent brand/design choices move to CSS variables.

### What does NOT use CSS variables

- Grid column counts (`grid-cols-4`, `grid-cols-8`, `grid-cols-12`) —
  these are structural, not stylistic.
- Section width constraints (`max-w-3xl`, `max-w-5xl`) — these are layout,
  not design.
- Tailwind utilities for spacing within the editor shell — editor UI is
  separate from the public theme.

### Tailwind and dynamic class names

**Do not** generate dynamic Tailwind class names like `bg-${primaryColor}`.
Tailwind's JIT compiler must see class names at build time; dynamically
constructed strings are purged. CSS variables avoid this problem entirely —
the variable reference string is static, only the variable's value is dynamic.

---

## 7. Renderer Integration Plan

### New files to create (not in priority order)

```
src/lib/theme/
  schema.ts          — SiteTheme type, ThemeVersion, all token types
  default-theme.ts   — the canonical default SiteTheme object
  css-vars.ts        — buildCssVars(theme: SiteTheme): CSSProperties

src/lib/cms/
  site-theme.ts      — server-side query: getActiveSiteTheme(siteSlug): Promise<SiteTheme>

src/components/theme/
  ThemeVariables.tsx — server-compatible component that injects CSS vars
```

### `src/lib/theme/schema.ts`

Exports: `SiteTheme`, `ColorPalette`, `TypographyTokens`, `RadiusTokens`,
`SpacingTokens`, `ShadowTokens`, `ButtonTokens`, `ThemeVersion`.

No React, no Supabase, no RGL. Framework-agnostic pure TypeScript.

### `src/lib/theme/default-theme.ts`

Exports: `defaultTheme: SiteTheme` — a conservative, clean default that works
well before any customization. Uses the Heebo/Assistant font stack and a
neutral blue-gray palette.

### `src/lib/theme/css-vars.ts`

Exports: `buildCssVars(theme: SiteTheme): React.CSSProperties`

Pure mapping function. No side effects. Converts every token to its CSS
variable name. Can be unit-tested without a browser.

### `src/lib/cms/site-theme.ts`

Exports: `getActiveSiteTheme(siteSlug: string): Promise<SiteTheme>`

Server-only. Uses the Supabase secret key client. Reads `site_settings.theme`
for the site and merges with `defaultTheme` so missing keys always resolve.
Falls back to `defaultTheme` if no row exists yet.

### `src/components/theme/ThemeVariables.tsx`

Exports: `ThemeVariables` — a React Server Component (no `"use client"`).
Accepts a `SiteTheme` prop, calls `buildCssVars`, and wraps children in a
`<div style={vars}>` (or injects into a `<style>` tag for `:root {}` if the
design calls for global scope). Because it is a Server Component, it adds zero
client JavaScript.

### Integration point in the public renderer

The preview route (`src/app/preview/[slug]/page.tsx`) fetches the page and the
site theme in parallel, then wraps `GridPageRenderer` with `ThemeVariables`:

```tsx
// Future preview/[slug]/page.tsx shape:
export default async function PreviewPage({ params }) {
  const [page, theme] = await Promise.all([
    getPublishedPage(params.slug),
    getActiveSiteTheme("local-site"),
  ]);

  return (
    <ThemeVariables theme={theme}>
      <GridPageRenderer layout={page.layout} />
    </ThemeVariables>
  );
}
```

This keeps `GridPageRenderer` itself theme-agnostic — it renders whatever
CSS variables happen to be set by the nearest ancestor. The renderer does not
import or know about `SiteTheme`.

---

## 8. Admin UI Plan

### Route

`/admin/design` — already exists as a placeholder route.

Future UI sections within this route:

| Section | Controls | Saves to |
|---|---|---|
| **Colors** | Color pickers for each `ColorPalette` key | `site_settings.theme.colors` |
| **Typography** | Font family dropdowns, base size slider | `site_settings.theme.typography` |
| **Radius** | Slider or preset buttons (none/sm/md/lg/xl/full) | `site_settings.theme.radii` |
| **Buttons** | Radius picker, style picker (filled/outline/ghost) | `site_settings.theme.buttons` |
| **Spacing** | Section padding, card padding, grid gap | `site_settings.theme.spacing` |
| **Shadows** | Preset shadow options | `site_settings.theme.shadows` |
| **Preview card** | Live preview card showing colors, fonts, button | Client-side preview using CSS vars |

### Important constraints

- Do **not** implement now.
- The branding editor saves theme tokens to `site_settings` separately from
  page layout. It never touches `pages.layout`.
- The save path for theme data will be a new protected route (e.g.,
  `POST /admin/settings/branding`) — separate from the existing
  `POST /admin/pages/[pageId]/layout` route.
- Theme changes take effect globally on the next page load without requiring
  re-publication of individual pages.

---

## 9. Font Strategy

### Initial Hebrew-compatible Google Fonts

The following fonts have strong Hebrew character support and are available
via Google Fonts. They should be the controlled initial set:

| Font name | Character | Best for |
|---|---|---|
| **Assistant** | Clean, balanced | Body text, general purpose |
| **Heebo** | Modern, approachable | Body text, UI |
| **Rubik** | Friendly, rounded | Headings, marketing |
| **Varela Round** | Soft, friendly | Playful headings |
| **Secular One** | Bold, condensed | Strong headings, newspaper |
| **Alef** | Minimal, classic | Formal body text |
| **Noto Sans Hebrew** | Comprehensive | Safe fallback, multilingual |

### Initial default

`headingFontFamily: "'Heebo', sans-serif"` and
`bodyFontFamily: "'Assistant', sans-serif"` — both are widely used in Israeli
web projects, render cleanly in RTL, and have broad weight coverage.

### Loading strategy

Google Fonts are loaded via a `<link>` tag in the page `<head>` — a Next.js
`next/font/google` import in the root layout. For MVP, load a fixed set of two
fonts (heading + body). The admin UI selects from the controlled list; it does
not inject arbitrary font URLs.

```tsx
// In src/app/layout.tsx (future):
import { Heebo, Assistant } from "next/font/google";
const heebo = Heebo({ subsets: ["hebrew", "latin"], variable: "--cms-font-heading" });
const assistant = Assistant({ subsets: ["hebrew", "latin"], variable: "--cms-font-body" });
```

Using `next/font/google` with CSS variable mode means the font is
self-hosted by Next.js (no Google DNS lookup at runtime), loaded with
`font-display: swap`, and mapped directly to the CSS custom property name.

### Future option: custom uploaded fonts

Allow site admins to upload a `.woff2` font file to Supabase Storage and
register it as a `@font-face` rule. This is explicitly **not** in MVP —
the font serving, validation, and RTL testing complexity is non-trivial.

---

## 10. Theme Presets

Theme presets are pre-built `SiteTheme` objects — not CSS-only hacks. They
are represented as named constants in `src/lib/theme/presets/` and can be
selected from the admin UI or seeded into the database.

### Proposed initial presets

| Preset name | Hebrew label | Character |
|---|---|---|
| `clean` | ניקי וסטנדרטי | Neutral blues, Heebo/Assistant, md radius |
| `pleasant` | נעים ומזמין | Warm teal/coral palette, Rubik, rounded |
| `formal` | פורמלי ומוסדי | Dark navy, light gray, Alef, no radius |
| `playful` | שובבי ויצירתי | Vibrant colors, Varela Round, full radius |
| `subversive` | חתרני ואמנותי | High contrast B&W with accent, Secular One |
| `newspaper` | עיתון ודפוס | Classic serif-adjacent, Secular One, no shadow |
| `high_tech` | הייטק ועתידני | Dark bg, cyan accent, monospace heading blend |

### Structure

```
src/lib/theme/presets/
  clean.ts
  pleasant.ts
  formal.ts
  playful.ts
  subversive.ts
  newspaper.ts
  high_tech.ts
  index.ts       — re-exports all presets as a Record<string, SiteTheme>
```

Each preset file exports a single `const theme: SiteTheme = { ... }` object.
They can be used as:

- The default starting point for new sites.
- Items in the admin "Choose preset" UI.
- Seed data in Supabase migrations.
- Reference implementations for testing the CSS variable pipeline.

---

## 11. Safety and Boundaries

These constraints are absolute and must be enforced in every code review.

| Rule | Rationale |
|---|---|
| Theme layer must not store layout | `SiteTheme` has no `sections`, no `widgets`, no `placements` |
| Layout layer must not store global theme values | `GridPageLayout` widget props contain only content |
| Public renderer must remain RGL-free | No `react-grid-layout` import in any renderer, schema, or theme file |
| Theme changes must not require editing pages | CSS variables propagate automatically |
| No user-generated content in translations | `src/lib/i18n/he.ts` is for fixed UI strings only |
| No remote Supabase changes in planning | This document describes future work; no `supabase db push` |
| No service role key in client code | Theme queries use secret key only in Server Components / Route Handlers |
| Theme JSON must be validated before save | A `normalizeSiteTheme` function (similar to `normalizeGridPageLayout`) must merge with `defaultTheme` and validate types before writing to DB |
| Arbitrary color/font injection must be sanitized | Colors must be valid CSS values; font names must be from the controlled list |

---

## 12. Implementation Phases

### Phase 1 — Pure TypeScript layer (no DB, no UI)

**Goal:** Define the data shape and helpers before touching anything runtime.

Files to create:
- `src/lib/theme/schema.ts` — `SiteTheme` type + all sub-types
- `src/lib/theme/default-theme.ts` — default token values
- `src/lib/theme/css-vars.ts` — `buildCssVars(theme): CSSProperties`
- `src/lib/theme/presets/` — optional: seed a few presets as TS objects

No database migration. No UI change. No renderer change.  
Run `npx tsc --noEmit` and `npm run build` — must be clean.

**Exit criteria:** `SiteTheme` type is exportable and usable in code;
`buildCssVars(defaultTheme)` returns a well-formed CSS properties object.

---

### Phase 2 — Supabase migration

**Goal:** Persist themes in the database.

Steps:
1. Create migration for `site_settings` table (`site_id`, `theme jsonb`,
   `branding jsonb`, `updated_at`).
2. Add seed: insert default theme JSON for `local-site`.
3. Create `src/lib/cms/site-theme.ts` with `getActiveSiteTheme(siteSlug)`.
4. Create `normalizeSiteTheme(raw: unknown): SiteTheme` — merges with
   `defaultTheme`, validates types.

No UI change. No renderer change.  
**Exit criteria:** `getActiveSiteTheme("local-site")` returns a valid
`SiteTheme` from the local Supabase instance.

---

### Phase 3 — Renderer integration (CSS variables in public preview)

**Goal:** Public preview route reads and applies theme tokens.

Steps:
1. Create `src/components/theme/ThemeVariables.tsx`.
2. Update `src/app/preview/[slug]/page.tsx` to fetch theme and wrap renderer.
3. Update `SectionRenderer` to use `var(--cms-grid-gap)` for the grid gap.
4. Update `section-style.ts` brand background to use CSS variable for color.
5. Run visual regression check on preview routes.

**Exit criteria:** Changing `colors.primary` in the DB updates the rendered
color in `/preview/[slug]` without any page save or code change.

---

### Phase 4 — Admin branding editor

**Goal:** Allow site admins to edit and save theme tokens from the UI.

Steps:
1. Replace the `/admin/design` placeholder with a real branding editor.
2. Add a new save route: `POST /admin/settings/branding`.
3. Build color pickers, font dropdowns, radius controls.
4. Show a live preview card that re-renders as controls change.
5. Save to `site_settings.theme`.

**Exit criteria:** A non-technical site admin can change the primary color
and heading font from the UI, save, and see the change on the public preview.

---

### Phase 5 — Widget and section deep integration

**Goal:** All widget components consume CSS variables for design-sensitive values.

Steps:
1. Audit every widget renderer (`HeroWidget`, `CtaWidget`, etc.) for
   hard-coded color and radius values.
2. Replace hard-coded brand values with `var(--cms-color-*)` references.
3. Migrate `section-style.ts` background and shadow mappings to CSS variables.
4. Add theme variant system so widgets can declare "dark variant" that maps to
   a different subset of tokens.

**Exit criteria:** Switching from the "clean" preset to the "newspaper" preset
visually transforms every widget on the site without any per-page or per-widget
edit.

---

## 13. Validation Checklist for Future Implementation

Run these after every meaningful change in the theme layer.

### Build checks

```powershell
npx next typegen
npx tsc --noEmit
npm run build
```

### Hebrew string scan

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Expected: no matches.

### RGL boundary scan (must stay clean)

```powershell
Get-ChildItem -Recurse src\lib\grid-cms\renderer,src\app\preview,src\lib\theme,src\lib\cms -Include *.ts,*.tsx |
  Select-String -Pattern 'react-grid-layout|ReactGridLayout|WidthProvider'
```

Expected: **no matches.** The theme layer must never import RGL.

### Security checks

- Ensure no `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) is
  referenced in any client component (`"use client"`), browser-side file, or
  `src/lib/supabase/client.ts`.
- Ensure `getActiveSiteTheme` is only called from Server Components or Route
  Handlers.

### Theme data integrity

- Ensure `normalizeSiteTheme(raw)` is called before any theme JSON is written
  to `site_settings.theme`.
- Ensure `normalizeSiteTheme` deep-merges with `defaultTheme` so any missing
  key always resolves to a known default (never `undefined`).
- Ensure color values are CSS-safe strings (basic regex: no `<`, `>`, `"`,
  `'`, or `;`).
- Ensure font family strings are from the controlled allowed list (checked at
  save time by the Route Handler).

---

## 14. Next Concrete Coding Task

**Do not implement this now.** The next coding task is:

> Create three files with pure TypeScript content only — no DB, no UI, no
> runtime changes:
>
> 1. **`src/lib/theme/schema.ts`** — export `SiteTheme` and all sub-types as
>    described in §4 of this document.
>
> 2. **`src/lib/theme/default-theme.ts`** — export `defaultTheme: SiteTheme`
>    with conservative defaults: Heebo/Assistant fonts, neutral blue-gray
>    palette, `md` radius, `filled` button style.
>
> 3. **`src/lib/theme/css-vars.ts`** — export
>    `buildCssVars(theme: SiteTheme): React.CSSProperties` as a pure function
>    that maps every token to its `--cms-*` CSS custom property name.
>
> After creating these files, run `npx next typegen`, `npx tsc --noEmit`, and
> `npm run build`. All three must pass with zero errors and zero new warnings.
> No database migrations. No renderer changes. No UI changes.

---

*End of theme-branding-plan.md*
