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
import { findFormContainerPropsById } from "@/lib/grid-cms/form-enumeration-v2";
import { assembleFormV2Submission } from "@/lib/grid-cms/form-submit-v2";
import {
  isHoneypotTripped,
  validateSubmission,
  formHasEntryMapping,
  mapSubmissionToEntry,
} from "@/lib/grid-cms/form-entry-mapping";
import { getPublishedPageById } from "@/lib/cms/pages";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import {
  insertFormSubmission,
  insertFormV2Submission,
  attachMappedEntry,
} from "@/lib/cms/form-submissions";
import { createContentEntry, upsertContentFieldValue } from "@/lib/cms/content-entries";
import { getEmailConfig, sendEmail } from "@/lib/cms/email-send";
import { buildSubmissionNotificationEmail, resolveNotifyRecipient } from "@/lib/cms/email-notification";
import { listNotifyRulesForForm } from "@/lib/cms/form-notify-rules";
import { he } from "@/lib/i18n/he";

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

  // Scope to the active project (the owner's, when they submit while signed in;
  // the constant public project otherwise). page_id is globally unique, so this
  // is a scoping guard rather than the sole selector.
  const SITE_SLUG = await getActivePublicSiteSlug();

  // Authoritative schema: load the published page and find the form widget.
  const page = await getPublishedPageById(SITE_SLUG, pageId);
  if (!page) return redirectBack(request, false);

  const sections = documentToSections(normalizeGridDocument(page.layout));

  // ── Form v2 path — a `formContainer` submission (hidden form_id + the widget_id
  // of the container). Enumerate the AUTHORITATIVE schema from the published
  // layout, validate, and store keyed by (page_id, widget_id) + form_key. Legacy
  // leaf-form handling continues below when this is not a form container.
  const v2Props = findFormContainerPropsById(sections, widgetId);
  if (v2Props) {
    const result = assembleFormV2Submission(v2Props, payload);
    if (!result.ok) return redirectBack(request, false);

    const emailVal = result.data.email;
    const submitterEmail = typeof emailVal === "string" ? emailVal : null;
    const nameVal = result.data.name ?? result.data.full_name;
    const submitterName = typeof nameVal === "string" ? nameVal : null;

    const inserted = await insertFormV2Submission({
      siteId: page.site_id,
      pageId,
      widgetId,
      formKey: result.formId,
      data: result.data,
      submitterEmail,
      submitterName,
    });
    if (!inserted.ok) return redirectBack(request, false);

    // Best-effort email notification (never affects the visitor's result). The
    // notification builder + notify rules take a flat string map, so multi-value
    // fields are joined for display/matching.
    const emailConfig = getEmailConfig();
    if (emailConfig) {
      try {
        const flat: Record<string, string> = {};
        for (const [k, v] of Object.entries(result.data)) flat[k] = Array.isArray(v) ? v.join(", ") : v;
        let recipient = emailConfig.to;
        try {
          const rules = await listNotifyRulesForForm(page.site_id, pageId, widgetId);
          recipient = resolveNotifyRecipient(flat, rules, emailConfig.to);
        } catch {
          /* rules lookup failed → global recipient */
        }
        await sendEmail(
          buildSubmissionNotificationEmail({
            to: recipient,
            from: emailConfig.from,
            pageTitle: page.title,
            submitterName,
            submitterEmail,
            data: flat,
            labels: he.admin.formSubmissions.notify,
          }),
        );
      } catch {
        /* swallow — submission already succeeded */
      }
    }

    return redirectBack(request, true);
  }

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

  // F1 email notification (best-effort): only when the env is configured, and
  // never affecting the visitor's result — a notification problem must not lose
  // an already-stored submission.
  const emailConfig = getEmailConfig();
  if (emailConfig) {
    try {
      // F4: route to a per-answer recipient when a rule matches, else the global.
      let recipient = emailConfig.to;
      try {
        const rules = await listNotifyRulesForForm(page.site_id, pageId, widgetId);
        recipient = resolveNotifyRecipient(validation.cleaned, rules, emailConfig.to);
      } catch {
        // rules lookup failed → fall back to the global recipient
      }
      await sendEmail(
        buildSubmissionNotificationEmail({
          to: recipient,
          from: emailConfig.from,
          pageTitle: page.title,
          submitterName,
          submitterEmail,
          data: validation.cleaned,
          labels: he.admin.formSubmissions.notify,
        }),
      );
    } catch {
      // swallow — submission already succeeded
    }
  }

  return redirectBack(request, true);
}
