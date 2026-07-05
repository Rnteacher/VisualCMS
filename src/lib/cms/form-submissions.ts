/**
 * form-submissions.ts — server-only data access for first-party form
 * submissions (Phase F4).
 *
 * `form_submissions` has RLS enabled with NO policies, so the anon/publishable
 * role cannot touch it. All access here goes through the service-role server
 * client (`createServerClient`) and every caller MUST be a protected admin
 * route or the server submit endpoint.
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";

export type FormSubmissionInsert = {
  siteId: string;
  pageId: string;
  widgetId: string;
  /** Cleaned, schema-validated values (field name → string). */
  data: Record<string, string>;
  submitterName?: string | null;
  submitterEmail?: string | null;
  /** F4 mapping: id of the content entry created from this submission, if any. */
  mappedEntryId?: string | null;
};

export type FormSubmissionRow = {
  id: string;
  page_id: string | null;
  widget_id: string | null;
  site_id: string | null;
  /** Form v2 identity (the `formContainer` formId). Null for legacy submissions. */
  form_key: string | null;
  data: Record<string, unknown>;
  submitter_name: string | null;
  submitter_email: string | null;
  mapped_entry_id: string | null;
  status: string;
  created_at: string;
};

/** Columns selected for the admin viewer (shared by list + get). */
const SUBMISSION_COLUMNS =
  "id, page_id, widget_id, site_id, form_key, data, submitter_name, submitter_email, mapped_entry_id, status, created_at";

export type FormV2SubmissionInsert = {
  siteId: string;
  pageId: string;
  /** The `formContainer` widget id (unit identity, satisfies the DB check). */
  widgetId: string;
  /** The v2 form identity (`formId`) — stored in `form_key`. */
  formKey: string;
  /** Cleaned, schema-validated values (may include multi-value arrays). */
  data: Record<string, string | string[]>;
  submitterName?: string | null;
  submitterEmail?: string | null;
};

/**
 * Insert a Form v2 (`formContainer`) submission. Keyed by (page_id, widget_id)
 * like the leaf form, PLUS the v2 `form_key`. Service role only.
 */
export async function insertFormV2Submission(
  input: FormV2SubmissionInsert,
): Promise<InsertFormSubmissionResult> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_submissions")
    .insert({
      site_id: input.siteId,
      page_id: input.pageId,
      widget_id: input.widgetId,
      form_key: input.formKey,
      data: input.data,
      submitter_name: input.submitterName ?? null,
      submitter_email: input.submitterEmail ?? null,
      status: "submitted",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[insertFormV2Submission]", error?.message);
    return { ok: false, error: "database_error" };
  }
  return { ok: true, id: data.id as string };
}

export type InsertFormSubmissionResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/** Insert a unit-keyed (leaf-widget) submission. Service role only. */
export async function insertFormSubmission(
  input: FormSubmissionInsert,
): Promise<InsertFormSubmissionResult> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_submissions")
    .insert({
      site_id: input.siteId,
      page_id: input.pageId,
      widget_id: input.widgetId,
      data: input.data,
      submitter_name: input.submitterName ?? null,
      submitter_email: input.submitterEmail ?? null,
      mapped_entry_id: input.mappedEntryId ?? null,
      status: "submitted",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[insertFormSubmission]", error?.message);
    return { ok: false, error: "database_error" };
  }
  return { ok: true, id: data.id as string };
}

/** Set the mapped content-entry id after a successful mapping write. */
export async function attachMappedEntry(submissionId: string, entryId: string): Promise<void> {
  const supabase = createServerClient();
  const { error } = await supabase
    .from("form_submissions")
    .update({ mapped_entry_id: entryId })
    .eq("id", submissionId);
  if (error) console.error("[attachMappedEntry]", error.message);
}

export type ListSubmissionsResult =
  | { ok: true; submissions: FormSubmissionRow[] }
  | { ok: false; error: string };

/** Fetch one submission by id, scoped to the site. Service role only. */
export async function getFormSubmissionById(
  siteId: string,
  id: string,
): Promise<{ ok: true; submission: FormSubmissionRow } | { ok: false; error: string }> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_submissions")
    .select(SUBMISSION_COLUMNS)
    .eq("site_id", siteId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("[getFormSubmissionById]", error.message);
    return { ok: false, error: "database_error" };
  }
  if (!data) return { ok: false, error: "not_found" };
  return { ok: true, submission: data as FormSubmissionRow };
}

/**
 * List unit-keyed submissions for a site, newest first. Service role only;
 * callers must be protected admin routes.
 */
export async function listFormSubmissionsForSite(
  siteId: string,
  limit = 200,
): Promise<ListSubmissionsResult> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("form_submissions")
    .select(SUBMISSION_COLUMNS)
    .eq("site_id", siteId)
    .not("page_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[listFormSubmissionsForSite]", error.message);
    return { ok: false, error: "database_error" };
  }
  return { ok: true, submissions: (data ?? []) as FormSubmissionRow[] };
}
