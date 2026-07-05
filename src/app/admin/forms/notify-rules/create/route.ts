/**
 * POST /admin/forms/notify-rules/create — add a dynamic notification recipient
 * rule (F4). Native urlencoded form post → 303 back (works with JS off).
 *
 * Protected by the admin auth proxy (`src/proxy.ts`, matcher `/admin/:path*`).
 * Validates the proposed rule against the AUTHORITATIVE enumerated forms (the
 * `(page_id, widget_id)` must be a real stored form and `match_field` one of its
 * fields, or empty for the form-level catch-all), then writes via the service-
 * role DAL (the table is RLS-locked).
 */

import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { listEnumeratedFormsForSite } from "@/lib/cms/form-directory";
import { isValidRuleTarget } from "@/lib/grid-cms/form-enumeration";
import { isLikelyEmail } from "@/lib/cms/email-notification";
import { createNotifyRule } from "@/lib/cms/form-notify-rules";

const ADMIN_PATH = "/admin/forms/notify-rules";

function back(ok: boolean): Response {
  const target = ok ? ADMIN_PATH : `${ADMIN_PATH}?error=1`;
  return new Response(null, { status: 303, headers: { Location: target } });
}

export async function POST(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return back(false);
  }

  const str = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : "").trim();
  const pageId = str("page_id");
  const widgetId = str("widget_id");
  const matchField = str("match_field");
  const matchValue = str("match_value");
  const recipientEmail = str("recipient_email");

  if (!pageId || !widgetId || !isLikelyEmail(recipientEmail)) return back(false);

  const site = await getActiveSiteBySlug(await getActiveAdminSiteSlug());
  if (!site) return back(false);

  // Authoritative validation: the target must be a real stored form, and the
  // match field must be one of its fields (or empty = catch-all).
  const forms = await listEnumeratedFormsForSite(site.id);
  if (!isValidRuleTarget(forms, pageId, widgetId, matchField)) return back(false);

  const id = await createNotifyRule({
    siteId: site.id,
    pageId,
    widgetId,
    matchField,
    // A catch-all rule (no matchField) carries no matchValue.
    matchValue: matchField ? matchValue : "",
    recipientEmail,
  });

  return back(Boolean(id));
}
