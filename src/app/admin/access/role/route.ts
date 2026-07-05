/**
 * POST /admin/access/role — set a user's role. Native urlencoded form post →
 * 303 back (works with JS off). Admin-realm only; the pure `canAssignRole` rule
 * (enforced inside `setUserRole`) protects the owner seat and the allowed values.
 */

import { getCurrentAccount } from "@/lib/cms/account";
import { isAdminTier, isRole } from "@/lib/cms/roles";
import { setUserRole } from "@/lib/cms/users-admin";

const ADMIN_PATH = "/admin/access";

function back(ok: boolean): Response {
  const target = ok ? `${ADMIN_PATH}?saved=1` : `${ADMIN_PATH}?error=1`;
  return new Response(null, { status: 303, headers: { Location: target } });
}

export async function POST(request: Request): Promise<Response> {
  const account = await getCurrentAccount();
  if (!account || !isAdminTier(account.role)) return back(false);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return back(false);
  }

  const userId = String(form.get("user_id") ?? "").trim();
  const nextRole = String(form.get("role") ?? "");
  if (!userId || !isRole(nextRole)) return back(false);

  const ok = await setUserRole(account.role, userId, nextRole);
  return back(ok);
}
