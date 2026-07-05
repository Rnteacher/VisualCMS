/**
 * form-notify-rules — service-role DAL for dynamic notification recipients (F4).
 * Recipient emails live here (server-side), never in the public page layout.
 * Service role only (RLS-locked table); callers are the submit endpoint + admin.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import type { NotifyRule } from "./email-notification";

export type FormNotifyRuleRow = {
  id: string;
  site_id: string;
  page_id: string;
  widget_id: string;
  match_field: string;
  match_value: string;
  recipient_email: string;
  created_at: string;
};

/** Map a DB row to the pure resolver's `NotifyRule` shape. */
export function toNotifyRule(row: FormNotifyRuleRow): NotifyRule {
  return {
    matchField: row.match_field ?? "",
    matchValue: row.match_value ?? "",
    recipientEmail: row.recipient_email,
  };
}

/** List a form's notification rules (oldest first). */
export async function listNotifyRulesForForm(
  siteId: string,
  pageId: string,
  widgetId: string,
): Promise<NotifyRule[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_notify_rules")
    .select("id, site_id, page_id, widget_id, match_field, match_value, recipient_email, created_at")
    .eq("site_id", siteId)
    .eq("page_id", pageId)
    .eq("widget_id", widgetId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[listNotifyRulesForForm]", error.message);
    return [];
  }
  return (data ?? []).map((r) => toNotifyRule(r as FormNotifyRuleRow));
}

/**
 * List ALL rule rows for a site (newest first), keeping the row `id` so the
 * admin UI can render + delete them. Grouped by `(page_id, widget_id)` caller-
 * side. Service role only.
 */
export async function listNotifyRuleRowsForSite(siteId: string): Promise<FormNotifyRuleRow[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_notify_rules")
    .select("id, site_id, page_id, widget_id, match_field, match_value, recipient_email, created_at")
    .eq("site_id", siteId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[listNotifyRuleRowsForSite]", error.message);
    return [];
  }
  return (data ?? []) as FormNotifyRuleRow[];
}

export type CreateNotifyRuleInput = {
  siteId: string;
  pageId: string;
  widgetId: string;
  matchField: string;
  matchValue: string;
  recipientEmail: string;
};

/** Insert a notification rule. Returns the new id, or null on error. */
export async function createNotifyRule(input: CreateNotifyRuleInput): Promise<string | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_notify_rules")
    .insert({
      site_id: input.siteId,
      page_id: input.pageId,
      widget_id: input.widgetId,
      match_field: input.matchField,
      match_value: input.matchValue,
      recipient_email: input.recipientEmail,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createNotifyRule]", error?.message);
    return null;
  }
  return data.id as string;
}

/** Delete a rule by id (scoped to the site). */
export async function deleteNotifyRule(siteId: string, id: string): Promise<boolean> {
  const supabase = createServerClient();
  const { error } = await supabase
    .from("form_notify_rules")
    .delete()
    .eq("site_id", siteId)
    .eq("id", id);
  if (error) {
    console.error("[deleteNotifyRule]", error.message);
    return false;
  }
  return true;
}
