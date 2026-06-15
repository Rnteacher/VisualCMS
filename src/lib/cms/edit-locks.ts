/**
 * edit-locks.ts — server-only data access for Phase S3 edit locking.
 *
 * `edit_locks` is RLS-enabled (any authenticated account may read); acquire /
 * refresh / release use the service-role server client. Pairs with the pure
 * `edit-lock-rules.ts`.
 *
 * NOTE (foundation): acquire is read-then-write, so a true simultaneous race is
 * possible. The unique `(unit_kind, unit_id)` constraint prevents duplicate
 * rows, and a fully atomic take-over (a Postgres RPC) is deferred to S3b along
 * with the realtime presence transport.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import type { UnitKind } from "./unit-shares";
import { type EditLock, type LockStatus, canAcquireLock, lockStatusFor } from "./edit-lock-rules";

export type AcquireLockResult =
  | { ok: true; status: Extract<LockStatus, "free" | "self">; lock: EditLock }
  | { ok: false; status: "locked"; lock: EditLock }
  | { ok: false; status: "error" };

function rowToLock(row: { locked_by: string; locked_by_email: string | null; heartbeat_at: string }): EditLock {
  return { lockedBy: row.locked_by, lockedByEmail: row.locked_by_email, heartbeatAt: new Date(row.heartbeat_at).getTime() };
}

/** Read the current lock for a unit, or null. */
export async function getEditLock(unitKind: UnitKind, unitId: string): Promise<EditLock | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("edit_locks")
    .select("locked_by, locked_by_email, heartbeat_at")
    .eq("unit_kind", unitKind)
    .eq("unit_id", unitId)
    .maybeSingle();
  if (error || !data) return null;
  return rowToLock(data);
}

/**
 * Acquire or refresh the lock for `userId`. Succeeds when the unit is free, the
 * existing lock is stale, or the caller already holds it. Returns `locked` (no
 * write) when another account holds a live lock.
 */
export async function acquireEditLock(args: {
  unitKind: UnitKind;
  unitId: string;
  userId: string;
  userEmail?: string | null;
}): Promise<AcquireLockResult> {
  const supabase = createServerClient();
  const nowMs = Date.now();
  const current = await getEditLock(args.unitKind, args.unitId);

  if (!canAcquireLock({ lock: current, userId: args.userId, nowMs })) {
    return { ok: false, status: "locked", lock: current! };
  }

  const status = current && current.lockedBy === args.userId ? "self" : "free";
  const { data, error } = await supabase
    .from("edit_locks")
    .upsert(
      {
        unit_kind: args.unitKind,
        unit_id: args.unitId,
        locked_by: args.userId,
        locked_by_email: args.userEmail ?? null,
        heartbeat_at: new Date(nowMs).toISOString(),
      },
      { onConflict: "unit_kind,unit_id" },
    )
    .select("locked_by, locked_by_email, heartbeat_at")
    .single();

  if (error || !data) {
    console.error("[acquireEditLock]", error?.message);
    return { ok: false, status: "error" };
  }
  return { ok: true, status, lock: rowToLock(data) };
}

/** Refresh the heartbeat (only if the caller still holds the lock). */
export async function refreshEditLock(args: { unitKind: UnitKind; unitId: string; userId: string }): Promise<boolean> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("edit_locks")
    .update({ heartbeat_at: new Date().toISOString() })
    .eq("unit_kind", args.unitKind)
    .eq("unit_id", args.unitId)
    .eq("locked_by", args.userId)
    .select("id")
    .maybeSingle();
  if (error) console.error("[refreshEditLock]", error.message);
  return Boolean(data);
}

/** Release the lock (only the holder can). */
export async function releaseEditLock(args: { unitKind: UnitKind; unitId: string; userId: string }): Promise<void> {
  const supabase = createServerClient();
  const { error } = await supabase
    .from("edit_locks")
    .delete()
    .eq("unit_kind", args.unitKind)
    .eq("unit_id", args.unitId)
    .eq("locked_by", args.userId);
  if (error) console.error("[releaseEditLock]", error.message);
}

/** Convenience: the lock status for a user (used by read-only gating). */
export async function getLockStatusFor(args: {
  unitKind: UnitKind;
  unitId: string;
  userId: string | null;
}): Promise<{ status: LockStatus; lock: EditLock | null }> {
  const lock = await getEditLock(args.unitKind, args.unitId);
  return { status: lockStatusFor({ lock, userId: args.userId, nowMs: Date.now() }), lock };
}
