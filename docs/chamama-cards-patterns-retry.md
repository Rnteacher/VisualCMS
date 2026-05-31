# Chamama Cards Patterns Retry

Date: 2026-05-31

## 1. Purpose

Safely retry Phase 6AN card-pattern authoring after the emergency recovery. The retry creates two reusable `cards` patterns and inserts validated copies into the Chamama home and about pages.

## 2. Recovery context

The previous Phase 6AN attempt crashed the editor because malformed persisted card sections were missing `section.layouts`. Recovery removed those inserted sections from `home-draft` and `about`, archived suspect patterns, and added an editor-only diagnostic guard. This retry used a validator-before-write workflow and a scratch page before touching real pages.

## 3. Validation rules before DB write

Temporary validators under `tmp/` checked:

- Section object shape, non-empty section IDs, `type: "gridSection"`, object settings, and widgets array.
- `layouts.desktop`, `layouts.tablet`, and `layouts.mobile` all exist and are arrays.
- Placements use only `widgetId`, `col`, `row`, `colSpan`, and `rowSpan`.
- Raw RGL keys `x`, `y`, `w`, and `h` are rejected.
- Every placement references a widget in the same section.
- Every widget has a placement in every breakpoint.
- Duplicate section IDs and duplicate widget IDs are rejected.
- `cards` widget props are JSON serializable.

## 4. Patterns created

Created or updated active valid rows in `section_patterns`:

- `תחומי עשייה — כרטיסיות`, category `cards`, ID `e16d682f-cb71-4c6f-8038-84ba1ce52533`.
- `צוות ומנטורינג — כרטיסיות`, category `cards`, ID `2793f361-35d0-4661-b65e-4f6791112065`.

Older archived invalid card patterns were left archived.

## 5. Scratch page result

Scratch page `Cards Retry Scratch` (`cards-retry-scratch`) was created/reused as published page ID `d686678b-2466-44b1-899b-310140dd0d4b`.

It contains two cloned card sections. The cloned sections and full scratch layout validated before write, validated again after readback, and `/preview/cards-retry-scratch` returned HTTP 200 with the expected card titles.

## 6. Real pages updated

- `home-draft` now has 7 sections. The learning areas card section was inserted after the projects/practice image+text section and before the CTA.
- `about` now has 8 sections. The team/mentoring card section was inserted after the existing team text section and before the CTA.

Both full layouts validated before write and after readback.

## 7. Browser QA result

Authenticated Chrome profile `chamama.org` opened the scratch, home, and about editors without redirecting to login.

- Scratch editor rendered 2 sections.
- Home editor rendered 7 sections.
- About editor rendered 8 sections.
- Desktop, tablet, and mobile breakpoint switches kept the cards visible.
- Cards widget selection opened the cards inspector.
- Save draft and publish succeeded.
- Browser console inspection found no `Cannot read properties of undefined` crash and no `Grid section is missing complete breakpoint layouts` diagnostics.

## 8. Programmatic QA result

Read-only DB QA after browser save/publish passed:

- `cards-retry-scratch`, `home-draft`, and `about` layouts validate.
- No duplicate section IDs.
- No duplicate widget IDs.
- No raw RGL fields.
- All breakpoint layouts exist.
- All placements reference existing widgets.
- Active `cards` patterns validate.

## 9. Public preview result

Public previews passed:

- `/preview/cards-retry-scratch`: HTTP 200, card titles present, no RGL/runtime markers.
- `/preview/home-draft`: HTTP 200, learning card titles present, nav/footer content present, no RGL/runtime markers.
- `/preview/about`: HTTP 200, team/mentoring card titles present, nav/footer content present, no RGL/runtime markers.

## 10. Gaps/observations

- Cards are text-only. No images or media assets were assigned in this retry.
- The cards widget renders correctly, but visual polish is still basic.
- The current editor canvas can clip dense card text inside a grid item until the widget is given enough row span; this retry used conservative row spans.

## 11. Recommendation

Proceed to Phase 6AO: cards visual polish and optional image/media assignment. Alternatives remain Phase 6AK third page assembly or Phase 6AP real media workflow.
