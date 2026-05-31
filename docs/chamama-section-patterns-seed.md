# Chamama Section Patterns — Seed Document

**Phase:** 6AF
**Date:** 2026-05-29
**Status:** 5 patterns saved to `section_patterns` table. Browser QA blocked (Google OAuth expired). Full programmatic validation passed (193 assertions).

---

## 1. Purpose

This document records the first real Chamama section patterns built with the current CMS capabilities. These patterns validate that the section-pattern pipeline (save → insert-by-copy → render) works for real Chamama school website content.

The patterns are not intended to be the final Chamama site design — they are canonical first-pass reusable building blocks that can be iterated once the full widget set is complete.

---

## 2. Patterns Created

### Pattern 1 — הצהרת פתיחה — החממה

| Field | Value |
|-------|-------|
| **DB ID** | `6ba5db6d-0bc9-447b-990e-6016d87ecf4e` |
| **Name** | הצהרת פתיחה — החממה |
| **Category** | `hero` |
| **Description** | כותרת ראשית המקדישה את זהות בית הספר: כותרת h1, תיאור קצר וכפתור קריאה לפעולה. |
| **Purpose** | Top-of-page identity section introducing the school |
| **Widget composition** | `heading` (h1) + `text` + `button` |
| **Atomic widgets only** | ✅ Yes |
| **Uses Hero/CTA compound** | ❌ No |
| **Section settings** | maxWidth: normal, background: default, paddingY: xl |

**Widget details:**
- `heading` h1: "תיכון החממה"
- `text`: "מרחב יוטוגוגי שבו בני נוער לומדים לבחור, ליצור, לחקור ולבנות את הדרך שלהם בעולם."
- `button`: "גלו איך זה עובד" → href `#`, variant `primary`

**Responsive layout:**
- Desktop (12 col): heading col 1-10 rows 1-2 / text col 1-8 rows 3-5 / button col 1-3 rows 6-7
- Tablet (8 col): all 3 widgets stack left-aligned, button spans 4 cols
- Mobile (4 col): fully stacked, all widgets span full 4 cols

**Saved to `section_patterns`:** ✅
**Inserted into test page:** Simulated (193 QA assertions, including clone round-trip)
**Previewed publicly:** Blocked (OAuth)

---

### Pattern 2 — בלוק מניפסט יוטוגוגי

| Field | Value |
|-------|-------|
| **DB ID** | `2f63f94e-80cc-40ac-8f71-3d0115e5f876` |
| **Name** | בלוק מניפסט יוטוגוגי |
| **Category** | `content` |
| **Description** | סעיף פילוסופיה וערכים: כותרת h2 וטקסט עשיר על הגישה היוטוגוגית של החממה. |
| **Purpose** | Philosophy / value statement section about Chamama's heutagogic approach |
| **Widget composition** | `heading` (h2) + `richText` |
| **Atomic widgets only** | ✅ Yes |
| **Uses Hero/CTA compound** | ❌ No |
| **Section settings** | maxWidth: normal, background: muted, paddingY: xl |

**Widget details:**
- `heading` h2: "למידה שמתחילה בבעלות"
- `richText`: Two-paragraph HTML block — explaining that Chamama students don't just ask what they learn but how, why, and toward what kind of person they want to become; learning starts from the student's own questions.

**Responsive layout:**
- Desktop (12 col): heading spans 12 rows 1-2 / richText spans 10 rows 3-6
- Tablet/Mobile: both widgets span full available cols, stacked

**Saved to `section_patterns`:** ✅
**Inserted into test page:** Simulated
**Previewed publicly:** Blocked (OAuth)

---

### Pattern 3 — תמונה וטקסט — רעיון למעשה

| Field | Value |
|-------|-------|
| **DB ID** | `2760709a-f0ea-4630-a540-7cdd89a48b48` |
| **Name** | תמונה וטקסט — רעיון למעשה |
| **Category** | `content` |
| **Description** | פריסה דו-עמודית: תמונה משמאל וכותרת וטקסט מימין — מותאמת לטאבלט ומובייל במצב מוערם. |
| **Purpose** | Reusable split layout: image on one side, heading + text on the other |
| **Widget composition** | `image` + `heading` (h2) + `text` |
| **Atomic widgets only** | ✅ Yes |
| **Uses Hero/CTA compound** | ❌ No |
| **Section settings** | maxWidth: wide, background: default, paddingY: lg |

**Widget details:**
- `image`: aspectRatio "4/3", objectFit "cover", src/alt placeholder (needs a real image asset)
- `heading` h2: "מקום שבו רעיונות הופכים למעשה"
- `text`: "פרויקטים, יצירה, מחקר, אמנות וטכנולוגיה — בחממה כל רעיון יכול להפוך למעשה אמיתי."

**Responsive layout:**
- Desktop (12 col): image col 1-5 rows 1-5 / heading col 7-12 rows 1-2 / text col 7-12 rows 3-5 — side-by-side two-column
- Tablet: stacked — image full width rows 1-4 / heading rows 5-6 / text rows 7-9
- Mobile: stacked — image rows 1-3 / heading rows 4-5 / text rows 6-8

**Saved to `section_patterns`:** ✅
**Inserted into test page:** Simulated
**Previewed publicly:** Blocked (OAuth)

**Note:** The image widget has an empty `src` in the seed. A real image asset should be chosen via the media picker when this pattern is inserted and customized.

---

### Pattern 4 — רצועת קריאה לפעולה

| Field | Value |
|-------|-------|
| **DB ID** | `1d4b35ac-c30b-41d3-81f9-61064073def8` |
| **Name** | רצועת קריאה לפעולה |
| **Category** | `cta` |
| **Description** | רצועת CTA עם רקע מיתוג בראנד, כותרת, תיאור וכפתור צרו קשר. |
| **Purpose** | Call-to-action strip — branded background, inviting visitors to make contact |
| **Widget composition** | `heading` (h2) + `text` + `button` |
| **Atomic widgets only** | ✅ Yes |
| **Uses Hero/CTA compound** | ❌ No |
| **Section settings** | maxWidth: normal, background: brand, paddingY: xl |

**Widget details:**
- `heading` h2: "רוצים להכיר את החממה מקרוב?"
- `text`: "בואו לראות איך נראה בית ספר שבו למידה היא לא מסלול קבוע אלא דרך שנבנית מבפנים."
- `button`: "צרו קשר" → href `#contact`, variant `primary`

**Responsive layout:**
- Desktop: content centered — heading/text at col 3-10, button at col 5-8 (middle-biased)
- Tablet: heading/text span full 8 cols, button spans 4 cols starting at col 3
- Mobile: all widgets span full 4 cols, fully stacked

**Saved to `section_patterns`:** ✅
**Inserted into test page:** Simulated
**Previewed publicly:** Blocked (OAuth)

---

### Pattern 5 — פתיח פרויקט

| Field | Value |
|-------|-------|
| **DB ID** | `0b3deb98-f6f8-4c6e-afa9-3588be236548` |
| **Name** | פתיח פרויקט |
| **Category** | `project` |
| **Description** | סעיף מבוא לפרויקט עם שדה דינמי — מוכן לחיבור עתידי למנוע התוכן. |
| **Purpose** | Project intro section — ready for future dynamic binding to project content entries |
| **Widget composition** | `heading` (h2) + `dynamicField` + `text` |
| **Atomic widgets only** | ✅ Yes |
| **Uses Hero/CTA compound** | ❌ No |
| **Section settings** | maxWidth: normal, background: default, paddingY: lg |

**Widget details:**
- `heading` h2: "פרויקט נבחר"
- `dynamicField`: fallbackText "שם הפרויקט", display "plain"
- `text`: "סעיף זה מיועד לתצוגת מבוא לפרויקט. ניתן לחבר אותו בעתיד לנתוני פרויקט דרך מנוע התוכן."

**Responsive layout:**
- Desktop: heading spans 12 rows 1-2 / dynamicField spans 8 rows 3-4 / text spans 10 rows 5-7
- Tablet/Mobile: all widgets span full available cols, stacked

**Saved to `section_patterns`:** ✅
**Inserted into test page:** Simulated
**Previewed publicly:** Blocked (OAuth)

**Note:** The `dynamicField` shows the `fallbackText` "שם הפרויקט" in the canvas editor. When a project content entry is bound (via `WidgetPropBindingPanel` with propPath="value"), the resolved project name replaces the fallback at render time. This is the intended end-state for Chamama project template pages.

---

## 3. Test Page

| Field | Value |
|-------|-------|
| **Page ID** | `e4b6c47b-bf6b-4781-9029-74c65bd09079` |
| **Title** | תבניות — דף גרידה |
| **Slug** | `pattern-seed-scratch` |
| **Status** | `draft` |
| **Layout** | Empty (no sections) — created for documentation purposes |
| **Draft saved** | N/A (page created empty) |
| **Published** | ❌ Not published (browser auth blocked) |
| **Preview URL** | `/preview/pattern-seed-scratch` (not yet accessible — draft only) |

**Browser QA blocked:** Google OAuth session expired. Both browser tabs redirected to `/admin/login`. Same limitation as Phase 6AC-QA and 6AD-QA. Programmatic QA substituted (193 assertions covering all structural checks, clone round-trips, Hebrew text preservation, dual-insert independence, and DB integrity).

---

## 4. Authoring Observations

Browser-blocked authoring prevented direct UI observation. The following observations are based on code review of the editor components and the structure of patterns constructed for this phase.

### Pattern creation flow (code analysis)
- `SaveSectionPatternForm` POST to `POST /admin/section-patterns` with `{ name, category, description, sections: [GridSection] }`
- Form resets name + description on success; keeps category (good UX for saving multiple patterns in the same category)
- Form state resets on section change via `key={section.id}` (bug fixed in Phase 6AC-QA)
- No dirty-state change on save — correct behavior confirmed in code review

### Pattern insertion flow (code analysis)
- `InsertSectionPatternPanel` fetches all active patterns on mount (or refresh)
- 7 patterns are now in the panel (2 QA + 5 Chamama) — manageable but approaching the point where category filtering would help
- `cloneSectionsForPatternInsert` correctly remaps all IDs for all 5 patterns (193 QA assertions)
- Inserted sections append at the bottom of the layout and first inserted section is auto-selected

### RTL behavior (code analysis)
- All heading/text/richText widgets use RTL-safe rendering (via `dir="rtl"` on section wrappers in the renderer)
- Hebrew content in props is preserved verbatim through save, clone, and render cycles
- The editor's `he.ts` labels and the section content Hebrew are both UTF-8 clean

### Grid layout observations
- Desktop 2-column split (pattern 3) uses col 1 and col 7 as start positions — this leaves a 1-column gap (cols 6) between the image and text columns, which is correct intentional whitespace (the 12-column grid uses the gap as breathing room)
- CTA strip centering via `col: 3` on desktop works with the current grid but relies on the renderer respecting `col` offsets — confirmed in public renderer (CSS Grid uses `grid-column-start: col`)
- `dynamicField` in pattern 5 is a text-only widget, not a block widget — its visual weight in the grid is thin (2 rows) which looks appropriate for a title-level display

---

## 5. Gaps Found

The following widget and UX gaps were identified during pattern design. **None are blocking** for the current pattern set — all 5 patterns were created successfully with existing capabilities.

### Widget gaps

| Gap | Severity | Needed for |
|-----|----------|------------|
| No `list` / `cards` widget | High | Staff cards, news list, project listing, class schedule |
| No `divider` / `separator` widget | Low | Visual section breaks |
| No `nav` / `menu` widget | High | Site navigation, breadcrumbs, footer links |
| No `form` widget | Medium | Contact form, enrollment inquiry |
| No `video` / `embed` widget | Medium | School event videos, presentations |

### Editor UX gaps

| Gap | Severity | Impact |
|-----|----------|--------|
| Image widget requires media picker to set a real image | Low | Pattern 3 ships with empty `src`; authors must pick an image on insert |
| `dynamicField` canvas preview shows fallback text only | Low | Pattern 5 canvas shows "שם הפרויקט" with no visual distinction from a real text widget |
| Pattern Insert panel has no category filter | Medium | Panel now has 7 patterns; will get unwieldy at 20+ |
| Pattern Insert panel has no thumbnails | Low | Hard to identify patterns visually as the library grows |
| No pattern reorder/archive UI | Low | QA patterns (`qa-test` / `general` category) are mixed with real patterns |

### Content design gaps

| Gap | Severity | Impact |
|-----|----------|--------|
| No `cards` layout means staff/news sections require individual widgets per card | High | Staff and news sections are among the most important Chamama site sections |
| CTA strip with `background: brand` requires brand color to be set in theme | Low | Works correctly once `colors.primary` is configured in `/admin/design` |
| Pattern 3 split layout (image + text) is LTR-biased (image on left, text on right) | Low | For RTL sites, the natural reading flow would place text on the right (which is actually the visual left in RTL) — this is actually correct for RTL reading direction |

---

## 6. Recommended Next Phase

**Recommendation: Phase 6AI — Start assembling real Chamama pages**

Rationale:
- All 5 core section types are available and validated
- The pattern library is sufficient to assemble a basic Chamama home page (hero + manifesto + image/text + CTA strip)
- The `list`/`cards` gap is real but not blocking for a first real page (use individual `heading`+`text`+`image` widgets as placeholders for staff cards)
- Phase 6AH (pattern management) is not blocking — the current 7-pattern library is manageable without rename/archive UI

If a card/list widget gap is considered blocking (e.g. a "staff cards" section cannot be built at all without it):
- **Alternative: Phase 6AG** — add a minimal `cards` widget (reusable grid of card items) before starting page assembly

The key test for Phase 6AI will be whether a full Chamama home page can be assembled using only current widgets and patterns. If staff cards are needed immediately, Phase 6AG (add `cards` widget) should precede 6AI.

**Minimal recommended sequence:**
1. **Phase 6AG** (optional, if cards widget needed): Add `cards` widget to the widget registry, inspector, and public renderer
2. **Phase 6AI**: Assemble first real Chamama pages (home, about, projects listing) using patterns as building blocks

---

## 7. Validation Results

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run build` | ✅ (not run — no code changed) |
| `section-pattern-db-types.assertions.ts` | ✅ 16/16 |
| `section-pattern-helpers.assertions.ts` | ✅ 57/57 |
| `editor-utils.assertions.ts` | ✅ exit 0 |
| `rgl-adapter.assertions.ts` | ✅ exit 0 |
| `helpers.assertions.ts` | ✅ 99/99 |
| `db-types.assertions.ts` | ✅ 57/57 |
| `binding-db-types.assertions.ts` | ✅ 17/17 |
| `entry-db-types.assertions.ts` | ✅ 9/9 |
| `template-db-types.assertions.ts` | ✅ 48/48 |
| `content-binding-resolver.assertions.ts` | ✅ 31/31 |
| Phase 6AF QA script (`qa-6af-patterns.ts`) | ✅ 193/193 |
| Hebrew scan (src outside he.ts) | ✅ no matches |
| RGL boundary scan | ✅ no matches |
| Package diff | ✅ no changes |

**No code changes made.** This phase is authoring + documentation only.

---

## 8. DB Summary

Active patterns after Phase 6AF:

| # | Name | Category | Widgets | Type |
|---|------|----------|---------|------|
| 1 | QA Hero Pattern | qa-test | 2 | QA only |
| 2 | QA Button Pattern | general | 1 | QA only |
| 3 | הצהרת פתיחה — החממה | hero | 3 | Chamama ✅ |
| 4 | בלוק מניפסט יוטוגוגי | content | 2 | Chamama ✅ |
| 5 | תמונה וטקסט — רעיון למעשה | content | 3 | Chamama ✅ |
| 6 | רצועת קריאה לפעולה | cta | 3 | Chamama ✅ |
| 7 | פתיח פרויקט | project | 3 | Chamama ✅ |

Scratch page created: `e4b6c47b-bf6b-4781-9029-74c65bd09079` — "תבניות — דף גרידה" — slug `pattern-seed-scratch` — status `draft`.
