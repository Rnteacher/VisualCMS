/**
 * unit-shares.ts — server-only data access for Phase S2 unit sharing.
 *
 * `unit_shares` is RLS-enabled (recipients can read their own rows); all admin
 * operations here use the service-role server client. Pairs with the pure
 * `sharing-rules.ts` resolver.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import type { ShareGrant, SharePermission, EffectivePermission } from "./sharing-rules";
import { resolveEffectivePermission } from "./sharing-rules";

export type UnitKind = "page" | "component" | "pattern";

export type UnitShareRow = {
  id: string;
  unit_kind: UnitKind;
  unit_id: string;
  shared_with_user_id: string | null;
  shared_with_email: string | null;
  permission: SharePermission;
  created_by: string | null;
  created_at: string;
};

export type CreateShareInput = {
  unitKind: UnitKind;
  unitId: string;
  permission: SharePermission;
  createdBy?: string | null;
  /** Provide exactly one target. */
  userId?: string | null;
  email?: string | null;
};

export type CreateShareResult = { ok: true; id: string } | { ok: false; error: string };

/** Create (or upsert by target) a share for a unit. Service role only. */
export async function createUnitShare(input: CreateShareInput): Promise<CreateShareResult> {
  if (!input.userId && !input.email) return { ok: false, error: "missing_target" };
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("unit_shares")
    .insert({
      unit_kind: input.unitKind,
      unit_id: input.unitId,
      permission: input.permission,
      created_by: input.createdBy ?? null,
      shared_with_user_id: input.userId ?? null,
      shared_with_email: input.email ? input.email.toLowerCase() : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[createUnitShare]", error?.message);
    return { ok: false, error: "database_error" };
  }
  return { ok: true, id: data.id as string };
}

/** All resolved (account-targeted) share grants for a unit. Service role only. */
export async function listResolvedShareGrants(
  unitKind: UnitKind,
  unitId: string,
): Promise<ShareGrant[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("unit_shares")
    .select("shared_with_user_id, permission")
    .eq("unit_kind", unitKind)
    .eq("unit_id", unitId)
    .not("shared_with_user_id", "is", null);
  if (error || !data) {
    if (error) console.error("[listResolvedShareGrants]", error.message);
    return [];
  }
  return data.map((r) => ({
    userId: r.shared_with_user_id as string,
    permission: r.permission as SharePermission,
  }));
}

/**
 * Resolve a user's effective permission on a unit, given the unit's owner.
 * Combines ownership + direct shares (team shares are added when teams ship).
 */
export async function resolveUnitPermission(args: {
  unitKind: UnitKind;
  unitId: string;
  ownerId: string | null;
  userId: string | null;
}): Promise<EffectivePermission> {
  const directShares = args.userId ? await listResolvedShareGrants(args.unitKind, args.unitId) : [];
  return resolveEffectivePermission({
    ownerId: args.ownerId,
    userId: args.userId,
    directShares,
  });
}
