# VALIDATION_COMMANDS — Grid CMS Platform

Reusable build and scan commands for validating project health.
Run these after any meaningful code change.

---

## TypeScript Type Generation

```powershell
npx next typegen
```

Expected output: `✓ Types generated successfully`

---

## TypeScript Strict Check

```powershell
npx tsc --noEmit
```

Expected: 0 errors.

---

## Production Build

```powershell
npm run build
```

Expected: Next.js build succeeds with no errors.

As of session 51, expected route types:

```
/admin                               ○ (Static, protected at runtime by proxy)
/admin/login                         ƒ (Dynamic)
/admin/pages                         ƒ (Dynamic)
/admin/pages/[pageId]                ƒ (Dynamic)
/admin/pages/[pageId]/archive        ƒ (Dynamic)
/admin/pages/[pageId]/duplicate      ƒ (Dynamic)
/admin/pages/[pageId]/editor         ƒ (Dynamic)
/admin/pages/[pageId]/layout         ƒ (Dynamic)
/admin/pages/[pageId]/metadata       ƒ (Dynamic)
/admin/pages/[pageId]/publish        ƒ (Dynamic)
/admin/pages/create                  ƒ (Dynamic)
/admin/design                        ƒ (Dynamic)
/admin/design/theme/accent-color     ƒ (Dynamic)
/admin/design/theme/button-tokens    ƒ (Dynamic)
/admin/design/theme/grid-gap         ƒ (Dynamic)
/admin/design/theme/primary-color    ƒ (Dynamic)
/admin/design/theme/secondary-color  ƒ (Dynamic)
/admin/design/theme/typography-fonts ƒ (Dynamic)
/auth/callback                       ƒ (Dynamic)
/debug/cms                           ƒ (Dynamic)
/preview/[slug]                      ƒ (Dynamic)
Proxy                                ƒ Proxy (Middleware)
```

---

## Hebrew String Scan

Find any Hebrew characters in source files outside the centralized translation file:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'
```

Expected: **no matches**. All fixed Hebrew UI strings must live in `src/lib/i18n/he.ts`.

Note: Hebrew content from the CMS database or seed data is not part of this check.

---

## RGL Boundary Scan

Verify React Grid Layout is not imported by the public renderer, schema, or preview routes:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Expected: **no matches**.

---

## RGL Full Presence Scan

Verify React Grid Layout is only present in the editor-only component:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src
```

Expected: matches only in `src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx`.

Any matches in renderer, preview, schema, or theme paths are a violation.

---

## Editor First-Section-Only Scan

Verify the visual editor renders all sections (not just section 0):

```powershell
rg "sections\[0\]|firstSection|slice\(0,\s*1\)|slice" src/components/admin/pages/visual-editor
```

Expected: **no matches**.

---

## Package Diff Check

Verify no unintended package changes:

```powershell
git diff -- package.json package-lock.json
```

Expected: no diff (or only the intentional changes for the current task).

---

## Theme / Design Boundary Scan

Verify no RGL imports in design and theme paths:

```powershell
rg "react-grid-layout|ReactGridLayout|WidthProvider" src/app/admin/design src/components/admin/design src/components/theme src/lib/theme src/lib/cms src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts
```

Expected: **no matches**.

---

## Combined Validation (Run All)

Run all checks in sequence after a meaningful change:

```powershell
npx next typegen
npx tsc --noEmit
npm run build
```

Then run the scans above manually or as a group:

```powershell
Get-ChildItem -Recurse src -Include *.ts,*.tsx |
  Where-Object { $_.FullName -notlike '*src\lib\i18n\he.ts' } |
  Select-String -Pattern '[א-ת]'

rg "react-grid-layout|ReactGridLayout|WidthProvider" src/lib/grid-cms/renderer src/app/preview src/lib/grid-cms/schema.ts src/lib/grid-cms/defaults.ts src/lib/grid-cms/validate.ts

git diff -- package.json package-lock.json
```
