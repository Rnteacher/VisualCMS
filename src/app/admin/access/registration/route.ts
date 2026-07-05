/**
 * POST /admin/access/registration — update the global registration policy.
 * Native urlencoded form post → 303 back (works with JS off). Admin-realm only:
 * re-checks the admin tier server-side (the proxy only checks authentication).
 */

import { getCurrentAccount } from "@/lib/cms/account";
import { isAdminTier } from "@/lib/cms/roles";
import { setRegistrationPolicy } from "@/lib/cms/app-settings";
import { normalizeRegistrationPolicy, type RegistrationMode } from "@/lib/cms/registration-policy";

const ADMIN_PATH = "/admin/access";

function back(ok: boolean): Response {
  const target = ok ? `${ADMIN_PATH}?saved=1` : `${ADMIN_PATH}?error=1`;
  return new Response(null, { status: 303, headers: { Location: target } });
}

function parseLines(form: FormData, key: string): string[] {
  return String(form.get(key) ?? "")
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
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

  const mode: RegistrationMode = form.get("mode") === "open" ? "open" : "allowlist";
  const policy = normalizeRegistrationPolicy({
    mode,
    domains: parseLines(form, "domains"),
    emails: parseLines(form, "emails"),
  });

  try {
    await setRegistrationPolicy(policy);
  } catch {
    return back(false);
  }
  return back(true);
}
