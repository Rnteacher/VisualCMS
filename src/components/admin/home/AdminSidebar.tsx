"use client";

/**
 * AdminSidebar — Creation Home / admin shell sidebar (Phase E1).
 *
 * RTL start (right) side. Three zones:
 *   - workspace nav (home + mine/shared/starred/trash → /admin?tab=…)
 *   - management group (existing admin tool routes — kept reachable)
 *   - projects (single project today), storage card, logout
 *
 * Active state is pathname-based only (no useSearchParams → no Suspense/build
 * friction on static admin pages). The home's own tab bar reflects the active
 * tab; sidebar tab links are quick entry points.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { he } from "@/lib/i18n/he";
import {
  PlusIcon,
  HomeIcon,
  FolderIcon,
  LayersIcon,
  StarIcon,
  TrashIcon,
  FileIcon,
  ImageIcon,
  DatabaseIcon,
  PaletteIcon,
  GridIcon,
  InboxIcon,
  SettingsIcon,
} from "./icons";

const t = he.admin.home;

type NavLink = {
  label: string;
  href: string;
  icon: React.ReactNode;
  /** Exact pathname that marks this link active. */
  match?: string;
};

type ProjectSummary = { slug: string; name: string };

export function AdminSidebar({
  userEmail,
  isAdmin = false,
  projects = [],
  activeProjectSlug = "",
}: {
  userEmail?: string | null;
  isAdmin?: boolean;
  projects?: ProjectSummary[];
  activeProjectSlug?: string;
}) {
  const pathname = usePathname();
  const isHome = pathname === "/admin";

  const workspace: NavLink[] = [
    { label: t.navHome, href: "/admin", icon: <HomeIcon />, match: "/admin" },
    { label: t.navMine, href: "/admin?tab=mine", icon: <FolderIcon /> },
    { label: t.navShared, href: "/admin?tab=shared", icon: <LayersIcon /> },
    { label: t.navStarred, href: "/admin?tab=starred", icon: <StarIcon /> },
    { label: t.navTrash, href: "/admin?tab=trash", icon: <TrashIcon /> },
  ];

  const manage: NavLink[] = [
    { label: t.navLibrary, href: "/admin/design-units", icon: <GridIcon />, match: "/admin/design-units" },
    { label: t.navPagesList, href: "/admin/pages", icon: <FileIcon />, match: "/admin/pages" },
    { label: t.navMedia, href: "/admin/media", icon: <ImageIcon />, match: "/admin/media" },
    { label: t.navContent, href: "/admin/content-engine", icon: <DatabaseIcon />, match: "/admin/content-engine" },
    { label: t.navFormSubmissions, href: "/admin/forms/submissions", icon: <InboxIcon />, match: "/admin/forms/submissions" },
    { label: t.navFormNotify, href: "/admin/forms/notify-rules", icon: <InboxIcon />, match: "/admin/forms/notify-rules" },
    { label: t.navDesignSystem, href: "/admin/design", icon: <PaletteIcon />, match: "/admin/design" },
    { label: t.navSettings, href: "/admin/settings", icon: <SettingsIcon />, match: "/admin/settings" },
  ];

  function isActive(link: NavLink): boolean {
    if (!link.match) return false;
    if (link.match === "/admin") return isHome;
    return pathname === link.match || pathname.startsWith(`${link.match}/`);
  }

  return (
    <aside
      className="vc-scroll flex h-full w-[248px] flex-shrink-0 flex-col overflow-y-auto border-s px-3 py-4"
      style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)" }}
    >
      <Link
        href="/admin"
        className="flex h-10 items-center justify-center gap-2 rounded-[10px] text-sm font-semibold text-white"
        style={{ background: "var(--vc-accent)" }}
      >
        <PlusIcon size={16} />
        {t.newDesign}
      </Link>

      <nav className="mt-4 space-y-0.5">
        {workspace.map((link) => (
          <SidebarLink key={link.href} link={link} active={isActive(link)} />
        ))}
      </nav>

      <SideHeading>{t.manageGroup}</SideHeading>
      <nav className="space-y-0.5">
        {manage.map((link) => (
          <SidebarLink key={link.href} link={link} active={isActive(link)} />
        ))}
      </nav>

      {isAdmin && (
        <>
          <SideHeading>{t.adminGroup}</SideHeading>
          <nav className="space-y-0.5">
            <SidebarLink
              link={{ label: t.navAccess, href: "/admin/access", icon: <SettingsIcon />, match: "/admin/access" }}
              active={pathname === "/admin/access" || pathname.startsWith("/admin/access/")}
            />
          </nav>
        </>
      )}

      <SideHeading>{t.projectsGroup}</SideHeading>
      <div className="space-y-0.5">
        {projects.map((project) => {
          const active = project.slug === activeProjectSlug;
          return active ? (
            <div
              key={project.slug}
              className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-semibold"
              style={{ background: "var(--vc-accent-soft)", color: "var(--vc-accent-text)" }}
              aria-current="true"
              title={t.activeProjectLabel}
            >
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: "var(--vc-accent)" }} />
              <span className="flex-1 truncate">{project.name}</span>
            </div>
          ) : (
            <form key={project.slug} method="post" action="/admin/projects/switch">
              <input type="hidden" name="projectSlug" value={project.slug} />
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-start text-sm transition-colors"
                style={{ color: "var(--vc-ink)" }}
              >
                <span className="inline-block h-2 w-2 rounded-sm" style={{ background: "var(--vc-border)" }} />
                <span className="flex-1 truncate">{project.name}</span>
              </button>
            </form>
          );
        })}

        {/* Create a new project (becomes active on creation). */}
        <form method="post" action="/admin/projects/create" className="mt-1.5 flex items-center gap-1.5">
          <input
            type="text"
            name="name"
            placeholder={t.newProjectPlaceholder}
            className="min-w-0 flex-1 rounded-[8px] px-2 py-1.5 text-xs"
            style={{ background: "var(--vc-bg-alt)", color: "var(--vc-ink)", border: "1px solid var(--vc-border)" }}
          />
          <button
            type="submit"
            className="shrink-0 rounded-[8px] px-2.5 py-1.5 text-xs font-semibold text-white"
            style={{ background: "var(--vc-accent)" }}
          >
            {t.createProject}
          </button>
        </form>
      </div>

      {/* Storage card */}
      <div
        className="mt-5 rounded-[14px] border p-3"
        style={{ background: "var(--vc-bg-alt)", borderColor: "var(--vc-border)" }}
      >
        <div className="mb-1.5 text-xs font-bold" style={{ color: "var(--vc-ink)" }}>
          {t.storageTitle}
        </div>
        <div className="mb-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--vc-panel)" }}>
          <div className="h-full w-[8%] rounded-full" style={{ background: "var(--vc-accent)" }} />
        </div>
        <div className="text-[11px]" style={{ color: "var(--vc-mute)" }}>
          {t.storageUsage}
        </div>
      </div>

      <div className="mt-auto pt-4">
        {userEmail ? (
          <p
            className="mb-2 truncate px-3 text-[11px]"
            style={{ color: "var(--vc-ink-soft, #71717a)" }}
            dir="ltr"
            title={userEmail}
          >
            {userEmail}
          </p>
        ) : null}
        <LogoutButton />
      </div>
    </aside>
  );
}

function SidebarLink({ link, active }: { link: NavLink; active: boolean }) {
  return (
    <Link
      href={link.href}
      className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors"
      style={
        active
          ? { background: "var(--vc-accent-soft)", color: "var(--vc-accent-text)" }
          : { color: "var(--vc-ink)" }
      }
    >
      <span style={{ color: active ? "var(--vc-accent-text)" : "var(--vc-mute)" }}>
        {link.icon}
      </span>
      <span className="truncate">{link.label}</span>
    </Link>
  );
}

function SideHeading({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mt-5 px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wide"
      style={{ color: "var(--vc-dim)" }}
    >
      {children}
    </div>
  );
}
