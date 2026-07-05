/**
 * app-settings.ts — server-only DAL for the singleton `app_settings` table.
 * Currently holds the GLOBAL registration policy. Service-role only (RLS denies
 * the public client); reads/writes are gated to the admin realm by callers.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import {
  normalizeRegistrationPolicy,
  DEFAULT_REGISTRATION_POLICY,
  type RegistrationPolicy,
} from "./registration-policy";

const REGISTRATION_POLICY_KEY = "registration_policy";

/** The current registration policy (defaults to allowlist/empty on any miss). */
export async function getRegistrationPolicy(): Promise<RegistrationPolicy> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", REGISTRATION_POLICY_KEY)
    .maybeSingle();
  if (error || !data) return DEFAULT_REGISTRATION_POLICY;
  return normalizeRegistrationPolicy(data.value);
}

/** Persist a registration policy (normalised before write). */
export async function setRegistrationPolicy(policy: RegistrationPolicy): Promise<void> {
  const supabase = createServerClient();
  const value = normalizeRegistrationPolicy(policy);
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key: REGISTRATION_POLICY_KEY, value }, { onConflict: "key" });
  if (error) throw new Error(`Failed to persist registration policy: ${error.message}`);
}
