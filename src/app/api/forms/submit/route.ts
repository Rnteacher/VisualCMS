/**
 * POST /api/forms/submit — first-party submission endpoint for the `form` LEAF
 * WIDGET (Phase F4).
 *
 * The public form (when the author enabled "store submissions") posts here with
 * hidden `page_id` + `widget_id` and the field values. This endpoint:
 *   1. drops spam silently (honeypot),
 *   2. best-effort rate-limits per IP,
 *   3. loads the page by id (PUBLISHED only) and reads the AUTHORITATIVE form
 *      field schema from the layout — never trusting the request shape,
 *   4. validates required+visible fields, strips unknown keys, stores the
 *      submission (service role; RLS-locked table),
 *   5. optionally maps the submission to a new draft content entry.
 *
 * Native HTML form post (urlencoded/multipart) ⇒ works with JS off. Responds
 * with a 303 redirect back to the page with `?submitted=1` (or `?form_error=1`).
 */

import { normalizeGridDocument, documentToSections } from "@/lib/grid-cms/document-model";
import { findFormWidgetProps, normalizeFormProps } from "@/lib/grid-cms/form-utils";
import {
  isHoneypotTripped,
  validateSubmission,
  formHasEntryMapping,
  mapSubmissionToEntry,
} from "@/lib/grid-cms/form-entry-mapping";
import { getPublishedPageById } from "@/lib/cms/pages";
import { getActiveProjectSlug } from "@/lib/cms/active-project";
import {
  insertFormSubmission,
  attachMappedEntry,
} from "@/lib/cms/form-submissions";
import { createContentEntry, upsertContentFieldValue } from "@/lib/cms/content-entries";

const SITE_SLUG = getActiveProjectSlug();

// Best-effort, per-instance rate limit: max submissions per IP per window.
const RATE_LIMIT = 8;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/** Redirect back to the submitting page (JS-off friendly), tagging the result. */
function redirectBack(request: Request, ok: boolean): Response {
  const referer = request.headers.get("referer");
  let target = "/";
  if (referer) {
    try {
      const url = new URL(referer);
      url.searchParams.delete("submitted");
      url.searchParams.delete("form_error");
      url.searchParams.set(ok ? "submitted" : "form_error", "1");
      target = url.toString();
    } catch {
      /* fall back to "/" */
    }
  }
  return new Response(null, { status: 303, headers: { Location: target } });
}

export async function POST(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirectBack(request, false);
  }

  // Collect string fields only (ignore file uploads — not supported yet).
  const payload: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") payload[key] = value;
  }

  // Spam: honeypot tripped ⇒ pretend success, store nothing.
  if (isHoneypotTripped(payload)) return redirectBack(request, true);

  if (rateLimited(clientIp(request))) return redirectBack(request, false);

  const pageId = (payload.page_id ?? "").trim();
  const widgetId = (payload.widget_id ?? "").trim();
  if (!pageId || !widgetId) return redirectBack(request, false);

  // Authoritative schema: load the published page and find the form widget.
  const page = await getPublishedPageById(SITE_SLUG, pageId);
  if (!page) return redirectBack(request, false);

  const sections = documentToSections(normalizeGridDocument(page.layout));
  const formProps = findFormWidgetProps(sections, widgetId);
  if (!formProps) return redirectBack(request, false);

  const normalized = normalizeFormProps(formProps);
  if (!normalized.store) return redirectBack(request, false); // storage not enabled

  const validation = validateSubmission(formProps, payload);
  if (!validation.ok) return redirectBack(request, false);

  // Best-effort submitter identity (common field names) for the viewer.
  const submitterEmail = validation.cleaned.email ?? null;
  const submitterName = validation.cleaned.name ?? validation.cleaned.full_name ?? null;

  const inserted = await insertFormSubmission({
    siteId: page.site_id,
    pageId,
    widgetId,
    data: validation.cleaned,
    submitterEmail,
    submitterName,
  });
  if (!inserted.ok) return redirectBack(request, false);

  // F4 mapping: optionally create a draft content entry from the submission.
  if (formHasEntryMapping(formProps)) {
    const mapped = mapSubmissionToEntry(formProps, validation.cleaned, page.title);
    const entry = await createContentEntry({
      siteSlug: SITE_SLUG,
      contentTypeKey: normalized.mapToContentType,
      title: mapped.title,
      status: "draft",
    });
    const entryId = entry.ok ? entry.entry.id : undefined;
    if (entryId) {
      for (const [fieldKey, value] of Object.entries(mapped.values)) {
        await upsertContentFieldValue({
          siteSlug: SITE_SLUG,
          entryId,
          fieldKey,
          value,
        });
      }
      await attachMappedEntry(inserted.id, entryId);
    }
    // A mapping failure (e.g. content type missing) must not lose the submission;
    // it is already stored. Swallow and report success to the visitor.
  }

  return redirectBack(request, true);
}
