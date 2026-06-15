# Phase S2 — Unit sharing (foundation)

**Date:** 2026-06-14
**Status:** ◐ Foundation shipped (verifiable). Teams + invite/claim flow + admin wiring deferred to S2b.
**Migration:** `20260614140000_unit_sharing.sql` — **applied locally.**
**No package.**

---

## Scope rationale

S2 is fundamentally about **sharing between accounts**, so the invite/claim flow and the home "shared
with me"/teams UI genuinely need a real second account to build and verify. Following the S1 precedent,
this batch ships the **foundation** — the schema + the pure permission-resolution rule + the DAL — and
proves the cross-account logic with a **two-user DB smoke** (seeded accounts at the data layer, no browser
OAuth). The account-gated UI and the wiring into admin authorization are deferred to S2b.

## What shipped

### Migration — `unit_shares`

- Polymorphic unit reference: `unit_kind ∈ (page | component | pattern)` + `unit_id uuid` (units live in
  different tables, so no single FK).
- Target = **either** a resolved account (`shared_with_user_id` → auth.users) **or** a pending email
  invite (`shared_with_email`), enforced by `unit_shares_target_check`.
- `permission ∈ (view | edit)`.
- Unique per `(unit, account)` and per `(unit, lower(email))`; lookup indexes by unit and by recipient.
- RLS on: recipients may read shares addressed to their account (`shared_with_user_id = auth.uid()`);
  all admin create/list goes through the **service role** (bypasses RLS) ⇒ current flows unchanged.

### Pure resolver — `sharing-rules.ts` (no server imports)

- `resolveEffectivePermission({ ownerId, userId, directShares, teamShares })` → `"owner" | "edit" |
  "view" | null`. Owner always wins; otherwise the **strongest** matching share (direct or team) wins;
  signed-out or no match ⇒ `null`.
- `strongerPermission(a, b)`, `canView(p)`, `canEdit(p)`. The `teamShares` param is in place so teams
  (S2b) plug in without changing the rule.

### Service DAL — `unit-shares.ts` (server-only)

`createUnitShare`, `listResolvedShareGrants(unitKind, unitId)`, and `resolveUnitPermission({ unitKind,
unitId, ownerId, userId })` (combines ownership + direct shares; team shares added in S2b).

## Verification

- `sharing-rules.assertions.ts` (15): permission ranking, ownership precedence, direct shares
  (view/edit), strongest-wins (a team share upgrading a direct view), signed-out, `canView`/`canEdit`.
- **Two-user DB smoke** (service role, local Supabase): created two accounts, inserted a `unit_shares`
  row granting B `edit`, then resolved — **owner→`owner`, recipient→`edit`, stranger→`null`** — and
  confirmed the share **cascade-deletes** when the recipient account is deleted.
- Full sweep (**104 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · one intentional migration.

## Deferred (S2b — needs a real second account + UI)

- `teams` / `team_members` / `project_shares` tables (the resolver already accepts team grants).
- **Invite-by-email** → pending `shared_with_email` rows, **claimed on first login** (the claim trigger
  ties into S1's `handle_new_user`).
- Home "שותפו איתי" / teams sections; a share dialog in the unit UI.
- Wiring `resolveUnitPermission` into admin authorization — this rides on the **deferred S1 owner-gating
  flip** (today the admin sees everything via the service role).

## Hand-check

The end-user sharing experience (invite a second account → it sees the shared unit read-only/edit) is the
owner hand-check once the UI + owner-gating land. The **authorization logic** underneath is already
verified by the two-user smoke + the pure assertions.
