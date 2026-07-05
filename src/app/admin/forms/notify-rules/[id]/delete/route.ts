/**
 * POST /admin/forms/notify-rules/[id]/delete — remove a notification rule (F4).
 * Native form post → 303 back (works with JS off). Protected by the admin auth
 * proxy; deletes via the service-role DAL, scoped to the active site.
 */

import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { deleteNotifyRule } from "@/lib/cms/form-notify-rules";

const ADMIN_PATH = "/admin/forms/notify-rules";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  const site = await getActiveSiteBySlug(await getActiveAdminSiteSlug());
  if (site && id) await deleteNotifyRule(site.id, id);
  return new Response(null, { status: 303, headers: { Location: ADMIN_PATH } });
}
