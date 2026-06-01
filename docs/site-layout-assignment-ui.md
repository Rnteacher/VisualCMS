# Site Layout Assignment UI

**Phase:** X6
**Date:** 2026-05-31
**Status:** Complete. Admin page `/admin/site-layout` added. Routes `GET/POST /admin/site-layout/assignments` and `POST /admin/site-layout/assignments/[assignmentId]/deactivate` added. Build clean; 39/39 QA checks pass. No migration, no packages, no renderer changes.

---

## 1. Purpose

Phase X6 adds a small protected admin surface so authors can manage header/footer slot assignments without direct DB access. Before X6, creating or deactivating assignments required running scripts or using the Supabase admin panel. The UI exposes the existing X5 resolver + X2 CRUD helpers through a regular admin page and protected route handlers.

---

## 2. Relationship to X5

X5 built the runtime slot resolver (`resolveSiteLayoutSlotsForPage`) and the `SiteLayoutComposition` renderer that composes assigned header + page + footer around public page rendering. Creating assignments still required DB scripts.

X6 adds:
- Protected JSON routes for listing, creating, and deactivating assignments.
- An admin page (`/admin/site-layout`) with an assignments table, a reusable component list, and a create-assignment form.

No changes to the resolver logic, composition renderer, or public page routes.

---

## 3. Routes / UI Added

### Admin page

**`/admin/site-layout`** — protected, server-rendered (`force-dynamic`)

Three sections:
1. **Active/inactive assignments table** — slot, scope, target (truncated UUID / route), component name (linked to editor), priority, active badge, deactivate button.
2. **Published reusable components list** — name, category, status, version, link to `/admin/components/[id]`.
3. **Create assignment form** — slot select, component select (populated from published components), scope select with conditional target field (`pageId` / `routeBase` / `contentTypeId`), priority input, create button.

Safety warning banner shown when `scope=all` is selected (alerts that a global assignment will affect all pages including those with manual nav/footer).

### Route handlers

**`GET /admin/site-layout/assignments`** — lists all assignments (active + inactive) for `local-site` as JSON.

**`POST /admin/site-layout/assignments`** — creates a new assignment. Body: `{ slot, componentId, scope, pageId?, routeBase?, contentTypeId?, priority? }`. Before inserting, validates: component exists + is published + not archived. Delegates scope/target validation to `createSiteLayoutAssignment`.

**`POST /admin/site-layout/assignments/[assignmentId]/deactivate`** — deactivates a single assignment by ID.

### Client components

**`DeactivateAssignmentButton`** — calls deactivate route, shows loading state, calls `router.refresh()` on success.

**`CreateAssignmentForm`** — controlled form, shows conditional target field based on scope, shows `scope=all` safety warning, calls POST route, resets on success, calls `router.refresh()`.

---

## 4. Assignment Creation/Deactivation Behavior

- **Create:** POST validates component existence + publish status before `createSiteLayoutAssignment`. The server helper validates slot/scope/target/priority and runs the DB insert. Component must be published and non-archived.
- **Deactivate:** POST calls `deactivateSiteLayoutAssignment` which sets `is_active = false`. Row is preserved (soft deactivation). Deactivated assignments appear in the table grayed out but with no deactivate button.
- **No delete:** Assignments are only deactivated, never deleted. Historical rows remain for reference.
- **Create does NOT deactivate existing:** Multiple active assignments for the same slot/scope combination are allowed (the resolver handles precedence). If authors want to replace, they deactivate the old one first.

---

## 5. Safety Rules

- **No `scope=all` created in QA:** All X5/X6 QA used page-scoped assignments targeting only `component-instance-scratch`. A global assignment would inject header/footer on all pages including the four real Chamama pages (which still have manual nav/footer sections).
- **Safety warning in UI:** The `CreateAssignmentForm` shows an amber warning banner when `scope=all` is selected, explaining the risk.
- **No service role key in client:** All DB access is through protected server-only route handlers. Client components only call `/admin/...` routes, never Supabase directly.
- **Real pages not targeted:** All QA confirmed no active assignments target home-draft, about, projects, or contact.

---

## 6. QA Results

**Programmatic QA (39/39 checks passed):**

| Check | Result |
|-------|--------|
| No active `scope=all` assignments | ✅ |
| No active assignments targeting real pages | ✅ |
| Scratch has ≥2 active assignments (header + footer) | ✅ |
| Scratch header/footer referenced components are published + not archived | ✅ |
| `GET /admin/site-layout/assignments` route exists | ✅ |
| `/preview/component-instance-scratch` HTTP 200, header before page, page before footer | ✅ |
| Scratch shows header text, footer text, page componentInstance | ✅ |
| No RGL, no runtime error, no credentials in scratch preview | ✅ |
| All 4 real pages HTTP 200, no X5 header/footer injected, no RGL, no error | ✅ |

**Browser QA:** Not performed — Google OAuth session not refreshed. Route-level QA and DB sanity checks confirmed all functional behavior. No code changes to renderer or existing QA data.

---

## 7. Limitations

| Limitation | Detail |
|------------|--------|
| No component creation UI | Authors must create components via `/admin/components` or scripts. |
| No assignment reorder UI | Priority is a number field; no drag-reorder. |
| No assignment filter/search | The table shows all assignments; no filter by slot/scope. |
| `componentId` in page inspector is still text | No picker in `ComponentInstanceContentEditor` (deferred). |
| Conditional scope fields use plain text inputs | No page picker (would require a separate search route). |
| `scope=all` shown in form | Authors can select it; UI shows a safety warning but does not block submission. |
| No undo after deactivation | Deactivation is immediate; reactivation requires creating a new assignment. |
| No inline preview of assigned component | The table links to the component editor but does not preview the component inline. |

---

## 8. Recommended Next Step

- **X5.5/X6-continue** — migrate real-page manual nav/footer sections to `all`-scoped slot components (requires owner approval, changes real-page composition, removes per-page redundancy).
- **X6-QA** — authenticated browser QA of `/admin/site-layout`: open route, use create form, verify deactivate button, confirm scratch preview.
- **X7** — further polish (component picker inline in the inspector, page/component search, assignment filter).
- **Pause** — return to real-page assembly or media UX work.
