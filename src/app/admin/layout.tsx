import Link from "next/link";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { he } from "@/lib/i18n/he";

const navItems = [
  { label: he.admin.nav.dashboard, href: "/admin" },
  { label: he.admin.nav.designUnits, href: "/admin/design-units" },
  { label: he.admin.nav.pages, href: "/admin/pages" },
  { label: he.admin.nav.media, href: "/admin/media" },
  { label: he.admin.nav.content, href: "/admin/content-engine" },
  { label: he.admin.nav.siteLayout, href: "/admin/site-layout" },
  { label: he.admin.nav.design, href: "/admin/design" },
  { label: he.admin.nav.settings, href: "/admin/settings" },
];

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div dir="rtl" className="min-h-screen bg-zinc-50 text-zinc-950">
      <div className="grid min-h-screen grid-cols-1 md:grid-cols-[240px_1fr]">
        <aside className="flex flex-col border-b border-zinc-200 bg-white md:border-b-0 md:border-l">
          <div className="p-6">
            <p className="text-sm font-semibold text-zinc-500">
              {he.common.appName}
            </p>
            <h1 className="mt-2 text-xl font-bold">{he.admin.shell.title}</h1>
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-900">
              {he.admin.shell.developmentLabel}
            </p>
          </div>

          <nav className="flex gap-2 overflow-x-auto px-4 pb-4 md:flex-col md:px-4">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto border-t border-zinc-100 p-4">
            <LogoutButton />
          </div>
        </aside>

        <main className="p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
