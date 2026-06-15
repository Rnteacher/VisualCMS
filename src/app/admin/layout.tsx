/**
 * Admin shell (Phase E1) — the unified "Studio Soft" chrome for the whole admin
 * section: top bar (brand + global search + actions) and the RTL workspace
 * sidebar. `/admin` itself is the Creation Home; existing tool routes
 * (pages, media, content, etc.) render in the same shell via the sidebar's
 * management group, so nothing is orphaned.
 */

import { AdminTopBar } from "@/components/admin/home/AdminTopBar";
import { AdminSidebar } from "@/components/admin/home/AdminSidebar";
import { getCurrentUserProfile } from "@/lib/cms/ownership";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // S1: surface the signed-in account identity in the workspace chrome.
  const profile = await getCurrentUserProfile();

  return (
    <div
      dir="rtl"
      className="flex h-screen flex-col"
      style={{ background: "var(--vc-bg)", color: "var(--vc-ink)" }}
    >
      <AdminTopBar />
      <div className="flex min-h-0 flex-1">
        <AdminSidebar userEmail={profile?.email ?? null} />
        <main className="vc-scroll flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
