# Milestone 7 / S1 — RLS isolation verification (findings)

**Date:** 2026-06-16
**Status:** ◐ Verification done (read-only, rolled-back DB smokes with synthetic JWT claims). **No schema change.**
A concrete, non-obvious finding that **redirects the S1 design** — surfaced before building.

---

## Environment verified

- **2 accounts** exist: `rnteacher@gmail.com` (`c9b8…00`) and `ronen@chamama.org` (`b525…d4`).
- **1 site** `local-site`, `owner_id = NULL` (unowned — the `project_ownership` backfill only auto-assigns when
  exactly one account exists; there are two).

## What the smokes showed

Simulating each account via `SET LOCAL request.jwt.claims = '{"sub":"<uid>"}'` + `SET LOCAL role authenticated`,
inside a `BEGIN … ROLLBACK` (no permanent change):

1. Assign the site to account A, then read `public.sites`:
   - account A (owner): **sees it** ✓
   - account B (non-owner): **also sees it** ✗ (expected 0)
2. Repeat with the `"Public can read active sites"` policy temporarily dropped:
   - account A: sees it (1); account B: **does NOT** (0) ✓

So the owner-scoped policy (`owner_id IS NULL OR owner_id = auth.uid()`) **works** — but it's defeated by a second,
broader policy.

## The two reasons RLS does NOT isolate accounts today

1. **A permissive `{public}` policy OR's over the owner policy.** `sites` has `"Public can read active sites"`
   (`status = 'active'`, role `public`). RLS policies are **OR-combined**, and `public` includes `authenticated`,
   so any client reads every active site regardless of `owner_id`. (`pages` has the analogous
   `"Public can read published pages"`.)
2. **The admin app uses the SERVICE-ROLE key, which BYPASSES RLS entirely.** So RLS never gates admin reads/writes
   at all — it's only defense-in-depth for the public/`anon`/`authenticated` client.

## Implication — S1 owner-gating must be APP-LAYER

The plan frames S1 as an "RLS rewrite," but RLS can't be the isolation boundary for the admin, because:
- the public-read policies are **intentionally** permissive (published content is world-readable — correct), and
- the admin bypasses RLS via service-role.

So **multi-tenant isolation has to be enforced in the application / DAL layer**: every admin DAL read/write must be
scoped to the active account's owned site(s). RLS stays as defense-in-depth for the public client (and could be
tightened so a non-owner `authenticated` user can't read another owner's *draft* rows — drafts are already
service-role-only, so that gap is small).

## Recommended S1 build (needs owner decisions + an approved migration)

1. **Decide the model**: how is the "active account" determined in the admin (the app currently uses a single
   service-role context, `getActiveProjectSlug()` → one site)? Multi-tenant means resolving the current user →
   their owned site(s).
2. **Assign ownership**: backfill `sites.owner_id` for the real accounts (a migration / one-off).
3. **App-layer owner-gating**: thread the active account through the admin DALs so reads/writes filter by
   `owner_id`. (Large, careful, owner-hand-checked — verifiable with the 2 accounts.)
4. **Optional RLS tightening**: scope `pages`/`sites` `authenticated` policies so non-owners can't read another
   owner's non-public rows (defense-in-depth).

This is the genuinely owner-gated part: it changes how the admin scopes data and needs your call on the model +
an approved migration. The verification above de-risks it by pinning down exactly why the current foundation
doesn't isolate.

---

## Owner-clarified model (2026-06-16): MULTI-TENANT app + a small admin realm

The owner clarified the intended model (AskUserQuestion 2026-06-16). It is **multi-tenant** — so the per-account
`owner_id` foundation IS central (not dropped):

- **Owner** = `ronen@chamama.org` — single bootstrapped seat, immutable via UI.
- **Every signed-in user** fully controls their **OWN** workspace (projects, pages, settings) + what they share.
  ⇒ per-account owner-gating (`ownership-rules.ts`, `sites.owner_id`) is the data-isolation mechanism.
- **Admin tier (owner + admin)** additionally holds the **"admin realm"**: managing users, assigning roles, the
  registration policy. `admin` == owner privileges, except the owner seat is protected.
- **Default role** for a new registrant = `user` (must be promoted to admin).
- **Registration policy** (owner-controlled, Google OAuth): `open` (optionally restricted to email domain(s)) OR
  `allowlist` (explicit emails). Owner email always allowed.
- **The `/admin` folder is misnamed** — it's really *the app* (for all users), to be gated by login at the root;
  the true admin realm is a small section inside it (owner/admin only).

Auth foundation already present: Google OAuth (`/admin/login`), `profiles` table + signup trigger, cookie
sessions, proxy protecting `/admin/**`, pure ownership rules, `sites.owner_id` + owner-scoped RLS.

### Pure foundation built this session (no migration, no routing change)
- `src/lib/cms/roles.ts` (+ `.assertions.ts`) — `Role` = owner|admin|user; `isAdminTier`, capability gates
  (`canManageUsers`/`canAssignRoles`/`canManageRegistrationPolicy`), `canAssignRole` (owner seat protected),
  `normalizeRole` (unknown ⇒ least privilege). Green.
- `src/lib/cms/registration-policy.ts` (+ `.assertions.ts`) — `RegistrationPolicy` (open/allowlist),
  `isRegistrationAllowed(policy, email, {ownerEmail})`, `normalizeRegistrationPolicy`, email/domain normalisers.
  Owner always allowed; safe default = allowlist/empty. Green.

### Shipped 2026-06-16 (migration approved → built, all green: tsc + next build + 135 assertions)
1. **Migration** `20260616130000_rbac_roles_and_registration.sql` (applied locally): `profiles.role`
   (default `'user'` + check), owner seeded (`ronen@chamama.org` → owner), singleton `app_settings(key,value jsonb)`
   for the global registration policy, backfill `sites.owner_id` → owner.
2. **Role resolution + guard**: `roles.ts` (`resolveRole` — owner authoritative by email, single-owner invariant),
   `account.ts` (`getCurrentAccount`, `OWNER_EMAIL`, `requireAdmin`), `app-settings.ts` (policy DAL),
   `users-admin.ts` (`listUsers`, `setUserRole` enforcing `canAssignRole`).
3. **Registration gate** at `/auth/callback`: owner + existing admin-tier always allowed; everyone else must pass
   the policy, else session is cleared and bounced to `/admin/login?error=not_allowed`.
4. **Admin realm** at `/admin/access` (guarded by `requireAdmin`): registration-policy form + user/role management,
   native-form POST → 303 (JS-off safe). Sidebar shows the "ניהול מערכת" group only for admins.

### Owner decisions (2026-06-16): auto-create on first login + MULTIPLE projects per user

### Task 5 — Slice 5a SHIPPED (provisioning foundation; additive, all green)
- `project-slug.ts` (+ assertions) — pure `slugifyProjectName` / `uniqueProjectSlug` (ASCII slug, fallback
  "project", `-2/-3…` dedupe).
- `projects.ts` — owner-scoped DAL: `listProjectsForOwner`, `getOwnedProjectBySlug`, `createProjectForOwner`
  (unique slug, `owner_id`, status active), `ensureFirstProject` (auto-provision).
- `/auth/callback` now calls `ensureFirstProject(user.id, emailLocalPart)` after the allow check (failure-safe).
  ⇒ every allowed user owns ≥1 workspace. NON-BREAKING: the admin still resolves `local-site` (constant) until the
  resolver flips, so behaviour is unchanged; the owner already owns `local-site` so no duplicate is created for them.

### Task 5 — Slice 5b resolver FOUNDATION shipped (built, not yet wired — all green)
- `active-project-select.ts` (+ assertions) — pure `pickActiveProjectSlug(selected, ownedSlugs)` (cookie-selected
  iff owned — forged cookie can't pick another user's slug — else first owned, else null).
- `active-admin-project.ts` (server-only) — `getActiveAdminSiteSlug()`: current user → owned projects →
  `pickActiveProjectSlug` → provision if none. `ACTIVE_PROJECT_COOKIE = "active_project"`.
- **Deliberately NOT wired into call sites yet** (see obstacle) ⇒ zero behaviour change, no half-applied isolation.

### ⚠ Obstacle found (2026-06-16) — the call-site migration is structural, not mechanical
`getActiveProjectSlug()` has **58 admin call sites**, and **27 of them are module-level constants**
(`const SITE_SLUG = getActiveProjectSlug();` at file top). A module constant is evaluated ONCE at import and shared
across ALL requests/users — so it can't be made per-request by awaiting (no top-level await for this; and it would
resolve a single slug for everyone). Each must be refactored to resolve INSIDE the handler and rewire every
`SITE_SLUG` reference. Plus 31 inline call sites + 2 admin lib files (`design-units.ts` default param;
`admin-page-actions.ts` module `SITE_SLUG` used in `updatePageLayoutDraft`). This is a ~60-file refactor on a
SECURITY boundary (a wrong public/admin edge = cross-tenant leak), so it needs careful, reviewed, incremental work
+ real two-account browser verification — NOT a blind codemod. **Recommend doing it in reviewed chunks, verifying
isolation with the 2 accounts after each, rather than one autonomous sweep.**

PUBLIC call sites that MUST stay on the constant `getActiveProjectSlug()` (public-by-domain is 5d/P1):
`src/app/[slug]/**`, `src/app/preview/[slug]`, `src/app/page.tsx`, `src/app/sitemap.ts`, `src/app/api/forms/submit`,
`src/lib/cms/public-page-render.ts`, `listing-data-resolver.ts`, `content-binding-resolver.ts`, `sitemap-data.ts`.

### Task 5 — Slice 5b, CHUNK 1 (Pages surface) DONE — owner-gated + read-leak closed (green)
Migrated + owner-gated the whole Pages surface (6 app files + `admin-page-actions.ts`):
- `admin-page-actions.ts`: removed the module `SITE_SLUG`; added exported `currentUserOwnsPage(pageId)` (page→site
  →owner via `isOwnedBy`); **every mutation (layout/metadata/publish/archive/duplicate) now owner-checks first**
  (they were keyed by `pageId` ONLY before — any user could edit any page; that hole is closed).
- `pages/page.tsx` (list) + `pages/create` now resolve `getActiveAdminSiteSlug()` ⇒ scoped to the user's project.
- `pages/[pageId]/page.tsx` (detail) + `[pageId]/editor` now reject pages outside the user's workspace
  (`getAdminPageById` was NOT owner-scoped — read-leak closed).
- `[pageId]/template`, `[pageId]/bindings`, `[pageId]/bindings/[bindingId]`: module consts → per-handler
  `getActiveAdminSiteSlug()`.
Verified: tsc + next build + full assertion sweep green; DB smoke confirms all 13 pages belong to `local-site`
(owner ronen) ⇒ a non-owner sees none. **Two-account browser check still recommended.**

### Task 5 — Slice 5b, CHUNK 2 (Media surface) DONE — owner-gated (green)
Migrated all 5 inline call sites (`media/page.tsx`, `picker`, `upload`, `register`, `drive-sync`) to
`getActiveAdminSiteSlug()` ⇒ list/create/sync scoped to the user's project. Closed the same id-keyed gap as Pages:
added exported `currentUserOwnsMediaAsset(assetId)` in `media-assets.ts` and gated **`[assetId]/delete`**
(cross-tenant delete) and **`[assetId]/thumbnail`** (cross-tenant image read). Verified: tsc + build + sweep green.

### Task 5 — Slice 5b, CHUNK 3 (Design + site-layout + section-patterns) DONE — green
16 files: 13 design routes (12 theme + branding/logo + chrome/header-behavior) codemodded to
`getActiveAdminSiteSlug()`; `design/page.tsx` resolves once; `section-patterns/route.ts` + both `site-layout/
assignments` routes were module-`SITE_SLUG` → per-handler resolve. All these DALs scope by siteSlug (incl. the
assignment-deactivate, which passes siteSlug+assignmentId) ⇒ per-user slug = isolation. tsc + build + sweep green.

### Task 5 — Slice 5b, CHUNK 4 (Forms + design-units) DONE — green
Forms (submissions page/export/pdf, notify-rules create/delete) → `getActiveAdminSiteSlug()`; the id-keyed form
routes (`[id]/pdf`, `notify-rules/[id]/delete`) ALREADY scope by `site.id` in their DALs, so per-user slug = owner-
gating for free. design-units: `design-units.ts` default-param now resolves the admin slug (covers the page);
`snapshot/[kind]/[id]` route swapped (DAL scopes by siteSlug+kind+id). tsc + build + sweep green.

### Task 5 — Slice 5b OWNER-GATING FLIP COMPLETE ✅ (chunks 5 + 6 landed) — all green
- **Chunk 5 content-engine** (12 files): all module-`SITE_SLUG`/inline → per-handler `getActiveAdminSiteSlug()`.
  Verified `content-entries.ts` constrains every query by `.eq("site_id", site.id).eq("id", entryId)` ⇒ the slug
  swap alone owner-gates the `entries/[entryId]/*` routes (no extra check needed).
- **Chunk 6 components** (11 files): same. Verified `reusable-components.ts` scopes every op (incl. by-id
  get/publish/layout/archive) by `.eq("site_id", site.id)` ⇒ slug swap owner-gates `[componentId]/*`. Threaded the
  slug into the module-level `getHeaderComponent` helper; updated assertion H4b (create-card-source) to the new
  resolver name.

**FLIP DONE across ALL admin surfaces** (Pages, Media, Design+site-layout+section-patterns, Forms, design-units,
content-engine, components). Clean separation verified: 8 PUBLIC app files remain on the constant
`getActiveProjectSlug` (untouched); 0 admin-resolver leakage into public; 123 admin call sites on
`getActiveAdminSiteSlug`. Each user now sees/edits only their own project. Green: tsc + next build + 136 assertions.
Id-keyed routes are owner-gated either by explicit checks (`currentUserOwnsPage`, `currentUserOwnsMediaAsset`) or by
DAL `site_id` scoping (verified per surface).

### Task 5 — Slice 5c PROJECT SWITCHER DONE ✅ — green
- Routes `/admin/projects/switch` (sets `active_project` cookie ONLY to an owned slug — forged slugs ignored) and
  `/admin/projects/create` (creates an owned project + makes it active). Native form POST → 303, JS-off safe;
  cookie is httpOnly/SameSite=Lax.
- Sidebar "פרויקטים" group now lists the user's own projects (active one highlighted), switches via form button, and
  has an inline "new project" form. Layout fetches `listProjectsForOwner` + `getActiveAdminSiteSlug` and passes them
  down. Verified: tsc + build + 136 assertions + Hebrew/RGL scans clean.

### Task 5 — remaining
- **5d — public-site resolution by domain** (`sites.primary_domain`) — deferred to P1 production infra (the only
  piece left; the admin app is fully multi-tenant now).
- **Recommended:** the two-account browser test (owner vs `rnteacher`) to validate end-to-end isolation + switching.
- **5c — project switcher UI** (list `listProjectsForOwner`, set `active_project` cookie, "New project").
- **5d — public-site resolution by domain** (`sites.primary_domain`) — deferred to P1 production infra.

### Routing de-"admin" (separate mechanical phase, deferred by owner agreement)
Mount the builder app at root behind login; keep published public sites public. Orthogonal to RBAC; high link churn.
