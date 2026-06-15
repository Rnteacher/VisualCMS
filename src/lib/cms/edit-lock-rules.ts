/**
 * edit-lock-rules.ts — Phase S3 PURE edit-lock state logic.
 *
 * No server/DB imports, so this is unit-testable and safe to import anywhere.
 * Decides, from a (possibly absent) lock row + the current user + the clock,
 * whether the editor is free, held by you, or held (live) by someone else — and
 * whether a stale lock may be taken over. The service-only DAL lives in
 * `edit-locks.ts`.
 */

/** A lock whose heartbeat is older than this is STALE and may be taken over. */
export const LOCK_TTL_MS = 60_000;

export type EditLock = {
  lockedBy: string;
  lockedByEmail?: string | null;
  /** Epoch ms of the last heartbeat. */
  heartbeatAt: number;
};

/**
 * - `free`      — no lock, or the current lock is stale (acquirable).
 * - `self`      — held by the current user (live).
 * - `locked`    — held (live) by another account (read-only for the current user).
 */
export type LockStatus = "free" | "self" | "locked";

/** True when a lock's heartbeat has aged past the TTL. */
export function isLockStale(heartbeatAt: number, nowMs: number, ttlMs = LOCK_TTL_MS): boolean {
  return nowMs - heartbeatAt >= ttlMs;
}

/** Resolve the lock status for `userId` given the current lock (or null). */
export function lockStatusFor(args: {
  lock: EditLock | null | undefined;
  userId: string | null | undefined;
  nowMs: number;
  ttlMs?: number;
}): LockStatus {
  const { lock, userId, nowMs } = args;
  const ttlMs = args.ttlMs ?? LOCK_TTL_MS;
  if (!lock || isLockStale(lock.heartbeatAt, nowMs, ttlMs)) return "free";
  if (userId && lock.lockedBy === userId) return "self";
  return "locked";
}

/**
 * Whether `userId` may ACQUIRE/refresh the lock: yes when free (no lock or
 * stale) or when they already hold it; no when a live lock is held by another.
 * Signed-out ⇒ never.
 */
export function canAcquireLock(args: {
  lock: EditLock | null | undefined;
  userId: string | null | undefined;
  nowMs: number;
  ttlMs?: number;
}): boolean {
  if (!args.userId) return false;
  return lockStatusFor(args) !== "locked";
}

/** Editor is read-only for the current user iff someone else holds a live lock. */
export function isReadOnlyFor(args: {
  lock: EditLock | null | undefined;
  userId: string | null | undefined;
  nowMs: number;
  ttlMs?: number;
}): boolean {
  return lockStatusFor(args) === "locked";
}
