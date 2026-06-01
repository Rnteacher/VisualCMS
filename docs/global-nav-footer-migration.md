# Phase X5.5 — Global Nav and Footer Slots Migration

This document records the migration and QA details for Phase X5.5: moving the repeated manual navigation and footer sections on the four real Chamama pages into global, all-scoped layout slots.

## 1. Purpose

The Chamama website previously relied on copy-on-insert manual `nav` and `footer` sections on each individual page (`home-draft`, `about`, `projects`, `contact`). This duplication meant that any global change (e.g. updating navigation links, phone numbers, or social info) required editing the sections on every page manually.

Phase X5.5 resolves this by:
- Creating clean, validated, and published global `Header` and `Footer` reusable components.
- Creating active `scope="all"` assignments to render these components in the slot layout resolver.
- Stripping the duplicate manual nav and footer sections from the four target pages, decreasing their database section counts by exactly 2.
- Verifying end-to-end rendering correctness and precedence override rules.

## 2. Starting State

Before starting, the visual layout counts for the target pages were:
- **contact**: 6 sections (Section 0: manual nav, Section 5: manual footer)
- **home-draft**: 7 sections (Section 0: manual nav, Section 6: manual footer)
- **about**: 8 sections (Section 0: manual nav, Section 7: manual footer)
- **projects**: 7 sections (Section 0: manual nav, Section 6: manual footer)

All target pages rendered these manual sections within their page body alongside their layout-specific grids, cards, and text widgets.

## 3. Backup Path

A complete, raw layout backup was written before any database mutations:
- **Path**: `tmp/x5-5-before-global-slots-backup.json`
- **Contents**: Full JSON records containing `id`, `slug`, `title`, `status`, `layout`, and `updated_at` fields for all four target pages.

## 4. Global Components Created

Two new reusable components were registered, structurally validated via `validateReusableComponentLayoutJson`, and published:

1. **Header — החממה — Global**
   - **ID**: `0b73989b-ebbf-4e9d-b6ef-6939f80271af`
   - **Category**: `header`
   - **Slot**: `header`
   - **Status**: `published`
   - **Structure**: One responsive `gridSection` containing a single `nav` widget.
   - **Links**:
     - `בית` ➡️ `/preview/home-draft`
     - `מי אנחנו` ➡️ `/preview/about`
     - `פרויקטים` ➡️ `/preview/projects`
     - `צרו קשר` ➡️ `/preview/contact`
   - **RGL Status**: Clean, canonical grid placements (no raw `x/y/w/h`).

2. **Footer — החממה — Global**
   - **ID**: `30154f99-41b3-46ff-8765-ad1515e20c2d`
   - **Category**: `footer`
   - **Slot**: `footer`
   - **Status**: `published`
   - **Structure**: One responsive `gridSection` containing a `heading` ("החממה") and a `richText` widget.
   - **HTML Content**:
     ```html
     <p>תיכון יוטוגוגי בהוד השרון — מרחב ללמידה, יצירה ובעלות.</p>
     <p><a href="mailto:info@chamama.org">info@chamama.org</a> &nbsp;·&nbsp; <a href="tel:0978845490">09-7884549</a></p>
     <p><a href="/preview/home-draft">בית</a> &nbsp;·&nbsp; <a href="/preview/about">מי אנחנו</a> &nbsp;·&nbsp; <a href="/preview/projects">פרויקטים</a> &nbsp;·&nbsp; <a href="/preview/contact">צרו קשר</a></p>
     ```
   - **RGL Status**: Clean, canonical grid placements (no raw `x/y/w/h`).

## 5. Assignments Created

Two active, all-scoped layout assignments were established:
- **Header Assignment**: ID `914fdd6e-ab66-4345-8171-2c1a9f55a214` (Slot: `header`, Scope: `all`, Priority: `100`).
- **Footer Assignment**: ID `aeea8705-917f-4633-9f35-c966e7c3ca89` (Slot: `footer`, Scope: `all`, Priority: `100`).

## 6. Pages Migrated

The manual nav (first section) and manual footer (last section) were stripped from the database records of all four target pages. The layout structures and page metadata were successfully preserved:

| Page Slug | Before Section Count | After Section Count | Migrated State |
|---|---|---|---|
| `contact` | 6 | 4 | Published |
| `home-draft` | 7 | 5 | Published |
| `about` | 8 | 6 | Published |
| `projects` | 7 | 5 | Published |

All body sections (e.g. Manifesto, Process, CTA, Learning Areas, and Cards) were preserved completely without modification or layout alterations.

## 7. Preview QA

An automated public preview checker (`tmp/post-migration-qa.ts`) fetched the pages from the running Next.js server and confirmed:
- **HTTP Status**: `200 OK` for all four target pages.
- **Slot Composition**: Global slots (`data-site-layout-slot="header"`, `"page"`, `"footer"`) rendered in the exact correct order.
- **Duplication Removed**: Manual nav and footers were successfully eliminated from the page body.
- **Responsive Output**: Single global components rendered three times in HTML to serve mobile, tablet, and desktop breakpoints.
- **Clean Execution**: No raw `react-grid-layout` or runtime error markers were leaked.
- **Functional Integrity**: Body content, custom anchors (`#manifesto`, `#projects`), cards, and contact links remain intact and functional.

## 8. Scratch Precedence QA

The layout resolver was tested on the scratch page `/preview/component-instance-scratch`:
- **Precedence Verification**: The scratch page is assigned high-precedence page-scoped header and footer slots (Priority `100`).
- **Precedence Result**: As expected, the resolver correctly bypassed the all-scoped global Header/Footer components on the scratch page and rendered the specific X5 QA components.

## 9. Rollback Plan

If any post-migration QA fails or layout corruption is reported, a complete layout rollback can be executed with a single command:
```powershell
npx tsx -r ./tmp/mock-server-only.js tmp/x5-5-rollback.ts
```
The rollback procedure will automatically:
1. Deactivate both active global `scope="all"` assignments.
2. Read `tmp/x5-5-before-global-slots-backup.json` and restore the exact layout JSON and status for the four real pages, reinstating their manual nav and footer sections.

## 10. Validation Results

All programmatic quality assurance validations passed successfully:
- **Next.js Typegen**: Clean, route types generated successfully.
- **TypeScript Compiler**: `npx tsc --noEmit` completed with **0 errors**.
- **Next.js Production Build**: Completed successfully.
- **Sanity Checks**:
  - No database packages or external libraries added.
  - No database migrations written.
  - Hebrew strings centralized in `src/lib/i18n/he.ts`.
  - Canonical LTR layout grids remain fully RGL-free.

## 11. Limitations

Authenticated visual editor screen browser QA was bypassed because the OAuth flow redirects to the Google Sign-In panel. However, backend database records and compiled preview HTML validation are 100% verified.

## 12. Recommended Next Step

1. **Phase 6AT (Staff/Team Page)**: Implement the dedicated page to display school staff, team members, and mentors.
2. **Phase X7 (Component/Assignment UX Polish)**: Enhance layout assignments admin interface and visual component editor workflows.
3. **Owner Review**: Present the four-page unified site to the product owner for functional review.
