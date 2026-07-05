/**
 * Admin shell (Phase E1) — the unified "Studio Soft" chrome for the whole admin
 * section: top bar (brand + global search + actions) and the RTL workspace
 * sidebar. `/admin` itself is the Creation Home; existing tool routes
 * (pages, media, content, etc.) render in the same shell via the sidebar's
 * management group, so nothing is orphaned.
 */

import { AdminTopBar } from "@/components/admin/home/AdminTopBar";
import { AdminSidebar } from "@/components/admin/home/AdminSidebar";
import { getCurrentAccount } from "@/lib/cms/account";
import { isAdminTier } from "@/lib/cms/roles";
import { listProjectsForOwner } from "@/lib/cms/projects";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Surface the signed-in account + gate the admin-realm nav to the admin tier.
  const account = await getCurrentAccount();
  const isAdmin = account !== null && isAdminTier(account.role);

  // Project switcher data (the user's own projects + the active one).
  const [projects, activeProjectSlug] = account
    ? await Promise.all([
        listProjectsForOwner(account.id),
        getActiveAdminSiteSlug(),
      ])
    : [[], ""];

  return (
    <div
      dir="rtl"
      className="flex h-screen flex-col"
      style={{ background: "var(--vc-bg)", color: "var(--vc-ink)" }}
    >
      <AdminTopBar />
      <div className="flex min-h-0 flex-1">
        <AdminSidebar
          userEmail={account?.email ?? null}
          isAdmin={isAdmin}
          projects={projects.map((p) => ({ slug: p.slug, name: p.name }))}
          activeProjectSlug={activeProjectSlug}
        />
        <main className="vc-scroll flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
