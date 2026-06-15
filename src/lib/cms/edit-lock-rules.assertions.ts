/**
 * edit-lock-rules.assertions — Phase S3 (edit locking, pure state logic)
 *
 * Run: npx tsx src/lib/cms/edit-lock-rules.assertions.ts
 *
 * Only the PURE rules are covered; the service-role DAL + cross-account
 * behaviour are verified by the two-user DB smoke + owner hand-check.
 */

import {
  LOCK_TTL_MS,
  isLockStale,
  lockStatusFor,
  canAcquireLock,
  isReadOnlyFor,
  type EditLock,
} from "./edit-lock-rules";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("edit-lock-rules (S3) pure-state assertions");

const ME = "me";
const OTHER = "other";
const NOW = 1_000_000_000_000;
const fresh = (by: string): EditLock => ({ lockedBy: by, heartbeatAt: NOW - 5_000 });
const stale = (by: string): EditLock => ({ lockedBy: by, heartbeatAt: NOW - LOCK_TTL_MS - 1 });

// --- isLockStale ------------------------------------------------------------
check("fresh heartbeat is not stale", !isLockStale(NOW - 5_000, NOW));
check("heartbeat exactly at TTL is stale", isLockStale(NOW - LOCK_TTL_MS, NOW));
check("heartbeat past TTL is stale", isLockStale(NOW - LOCK_TTL_MS - 1, NOW));

// --- lockStatusFor ----------------------------------------------------------
check("no lock → free", lockStatusFor({ lock: null, userId: ME, nowMs: NOW }) === "free");
check("stale lock → free", lockStatusFor({ lock: stale(OTHER), userId: ME, nowMs: NOW }) === "free");
check("my live lock → self", lockStatusFor({ lock: fresh(ME), userId: ME, nowMs: NOW }) === "self");
check("other's live lock → locked", lockStatusFor({ lock: fresh(OTHER), userId: ME, nowMs: NOW }) === "locked");
check("my stale lock → free (acquirable)", lockStatusFor({ lock: stale(ME), userId: ME, nowMs: NOW }) === "free");
check("signed-out with a free unit → free", lockStatusFor({ lock: null, userId: null, nowMs: NOW }) === "free");

// --- canAcquireLock ---------------------------------------------------------
check("can acquire when free", canAcquireLock({ lock: null, userId: ME, nowMs: NOW }));
check("can acquire when stale (takeover)", canAcquireLock({ lock: stale(OTHER), userId: ME, nowMs: NOW }));
check("can re-acquire my own live lock", canAcquireLock({ lock: fresh(ME), userId: ME, nowMs: NOW }));
check("cannot acquire another's live lock", !canAcquireLock({ lock: fresh(OTHER), userId: ME, nowMs: NOW }));
check("signed-out can never acquire", !canAcquireLock({ lock: null, userId: null, nowMs: NOW }));

// --- isReadOnlyFor ----------------------------------------------------------
check("read-only when another holds a live lock", isReadOnlyFor({ lock: fresh(OTHER), userId: ME, nowMs: NOW }));
check("not read-only for my own lock", !isReadOnlyFor({ lock: fresh(ME), userId: ME, nowMs: NOW }));
check("not read-only when the other's lock is stale", !isReadOnlyFor({ lock: stale(OTHER), userId: ME, nowMs: NOW }));

if (failures > 0) {
  console.error(`\n✗ ${failures} edit-lock-rules assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ edit-lock-rules (S3) pure-state assertions passed.");
