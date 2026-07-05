import { requireAdmin } from "@/lib/cms/account";
import { getRegistrationPolicy } from "@/lib/cms/app-settings";
import { listUsers } from "@/lib/cms/users-admin";
import { canAssignRole } from "@/lib/cms/roles";
import { he } from "@/lib/i18n/he";

export const dynamic = "force-dynamic";

const t = he.admin.access;

const roleLabel: Record<string, string> = {
  owner: t.users.roleOwner,
  admin: t.users.roleAdmin,
  user: t.users.roleUser,
};

export default async function AdminAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  // Admin-realm guard: redirects non-admins back to the app.
  const account = await requireAdmin();
  const sp = await searchParams;
  const saved = sp?.saved === "1";
  const errored = sp?.error === "1";

  const [policy, users] = await Promise.all([getRegistrationPolicy(), listUsers()]);

  return (
    <div className="mx-auto max-w-3xl px-6 py-8" dir="rtl">
      <p className="text-sm font-semibold text-zinc-500">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold text-zinc-950">{t.title}</h1>
      <p className="mt-3 text-sm leading-7 text-zinc-600">{t.description}</p>

      {saved && (
        <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {t.saved}
        </div>
      )}
      {errored && (
        <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t.saveFailed}
        </div>
      )}

      {/* Registration policy */}
      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-zinc-950">{t.registration.title}</h2>
        <p className="mt-1 text-sm text-zinc-600">{t.registration.description}</p>

        <form method="post" action="/admin/access/registration" className="mt-5 space-y-5">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-zinc-800">{t.registration.modeLabel}</legend>
            <label className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3">
              <input type="radio" name="mode" value="open" defaultChecked={policy.mode === "open"} className="mt-1" />
              <span>
                <span className="block text-sm font-medium text-zinc-900">{t.registration.modeOpen}</span>
                <span className="block text-xs text-zinc-500">{t.registration.modeOpenHint}</span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3">
              <input type="radio" name="mode" value="allowlist" defaultChecked={policy.mode === "allowlist"} className="mt-1" />
              <span>
                <span className="block text-sm font-medium text-zinc-900">{t.registration.modeAllowlist}</span>
                <span className="block text-xs text-zinc-500">{t.registration.modeAllowlistHint}</span>
              </span>
            </label>
          </fieldset>

          <label className="block">
            <span className="block text-sm font-semibold text-zinc-800">{t.registration.domainsLabel}</span>
            <span className="block text-xs text-zinc-500">{t.registration.domainsHint}</span>
            <textarea
              name="domains"
              rows={3}
              dir="ltr"
              defaultValue={policy.domains.join("\n")}
              className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-semibold text-zinc-800">{t.registration.emailsLabel}</span>
            <span className="block text-xs text-zinc-500">{t.registration.emailsHint}</span>
            <textarea
              name="emails"
              rows={4}
              dir="ltr"
              defaultValue={policy.emails.join("\n")}
              className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
            />
          </label>

          <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800">
            {t.registration.save}
          </button>
        </form>
      </section>

      {/* Users + roles */}
      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-zinc-950">{t.users.title}</h2>
        <p className="mt-1 text-sm text-zinc-600">{t.users.description}</p>

        {users.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500">{t.users.empty}</p>
        ) : (
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-right text-xs font-semibold text-zinc-500">
                <th className="px-2 py-2">{t.users.colEmail}</th>
                <th className="px-2 py-2">{t.users.colName}</th>
                <th className="px-2 py-2">{t.users.colRole}</th>
                <th className="px-2 py-2">{t.users.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const canEdit = canAssignRole(account.role, u.role, u.role === "user" ? "admin" : "user");
                const isOwnerRow = u.role === "owner";
                return (
                  <tr key={u.id} className="border-b border-zinc-100">
                    <td className="px-2 py-3" dir="ltr">{u.email ?? "—"}</td>
                    <td className="px-2 py-3">{u.fullName ?? "—"}</td>
                    <td className="px-2 py-3">
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                        {roleLabel[u.role]}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      {isOwnerRow ? (
                        <span className="text-xs text-zinc-400">{t.users.ownerLocked}</span>
                      ) : canEdit ? (
                        <form method="post" action="/admin/access/role" className="flex items-center gap-2">
                          <input type="hidden" name="user_id" value={u.id} />
                          <select name="role" defaultValue={u.role} className="rounded-md border border-zinc-300 px-2 py-1 text-xs">
                            <option value="user">{t.users.roleUser}</option>
                            <option value="admin">{t.users.roleAdmin}</option>
                          </select>
                          <button type="submit" className="rounded-md bg-zinc-900 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-800">
                            {t.users.save}
                          </button>
                        </form>
                      ) : (
                        <span className="text-xs text-zinc-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
