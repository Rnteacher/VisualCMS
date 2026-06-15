import { he } from "@/lib/i18n/he";
import type { NavWidgetProps } from "@/lib/grid-cms/schema";
import { IconSvg, getIconSvgChildren } from "../icon-svg";
import {
  navLinkHasChildren,
  sanitizeNavHref,
  type NavLink,
} from "@/lib/grid-cms/nav-utils";

const navStyle = {
  borderBottomColor: "var(--cms-color-border, #e2e8f0)",
  backgroundColor: "var(--cms-color-surface, #ffffff)",
};

const titleStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-primary, #2563eb))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

const linkStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-body, 'Heebo', sans-serif)",
};

const linkClass = "block text-sm font-medium transition-colors hover:underline";

function LeafLink({ link }: { link: { label: string; href: string } }) {
  return (
    <a href={sanitizeNavHref(link.href)} className={linkClass} style={linkStyle}>
      {link.label.trim()}
    </a>
  );
}

/**
 * A single dropdown panel's list of child links. Shared by desktop and mobile.
 * `mega` lays the children in a responsive multi-column grid.
 */
function DropdownPanel({ link }: { link: NavLink }) {
  const children = link.children ?? [];
  return (
    <ul
      role="list"
      className={
        "grid gap-1 " +
        (link.mega ? "grid-cols-2 sm:grid-cols-3 gap-x-6" : "grid-cols-1 min-w-44")
      }
    >
      {children.map((child, i) => (
        <li key={i}>
          <LeafLink link={child} />
        </li>
      ))}
    </ul>
  );
}

/**
 * NavWidget — public renderer for the `nav` atomic widget.
 *
 * Renders a semantic <nav> with an optional site title on one end and a list of
 * links on the other. RTL-aware via dir="rtl". Links may be one-level dropdown
 * parents (H2): both the mobile drawer and the desktop dropdowns use native
 * <details>/<summary> disclosures, so the whole widget ships **zero client JS**.
 */
export function NavWidget({ props }: { props: NavWidgetProps }) {
  const navT = he.admin.pages.detail.structuredEditor.widgetEditor.nav;
  const title = props.title?.trim();
  // Keep links with a non-blank label. Children are sanitised per-render.
  const links: NavLink[] = (props.links ?? []).filter((l) => l.label?.trim());

  const chevron = (
    <IconSvg
      markup={getIconSvgChildren("chevronDown")}
      size={16}
      strokeWidth={2}
      className="vc-nav-chevron shrink-0 transition-transform"
    />
  );

  /** Desktop item: a leaf <a>, or a native <details> dropdown. */
  function desktopItem(link: NavLink, idx: number) {
    if (!navLinkHasChildren(link)) {
      return (
        <li key={idx}>
          <LeafLink link={link} />
        </li>
      );
    }
    return (
      <li key={idx} className="relative">
        <details className="vc-nav-dropdown group [&::-webkit-details-marker]:hidden">
          <summary
            className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium"
            style={linkStyle}
          >
            {link.label.trim()}
            {chevron}
          </summary>
          <div
            className={
              "absolute end-0 z-20 mt-2 rounded-md border p-2 shadow-lg " +
              (link.mega ? "w-max max-w-[34rem]" : "")
            }
            style={navStyle}
          >
            <DropdownPanel link={link} />
          </div>
        </details>
      </li>
    );
  }

  /** Mobile item inside the drawer: a leaf <a>, or an indented nested group. */
  function mobileItem(link: NavLink, idx: number) {
    if (!navLinkHasChildren(link)) {
      return (
        <li key={idx}>
          <LeafLink link={link} />
        </li>
      );
    }
    return (
      <li key={idx}>
        <details className="vc-nav-dropdown [&::-webkit-details-marker]:hidden">
          <summary
            className="flex cursor-pointer list-none items-center justify-between gap-1 text-sm font-medium"
            style={linkStyle}
          >
            {link.label.trim()}
            {chevron}
          </summary>
          <ul role="list" className="mt-1 flex flex-col gap-1 ps-3">
            {(link.children ?? []).map((child, i) => (
              <li key={i}>
                <LeafLink link={child} />
              </li>
            ))}
          </ul>
        </details>
      </li>
    );
  }

  return (
    <nav
      dir="rtl"
      className="w-full border-b px-4 py-3"
      style={navStyle}
      aria-label={title ?? navT.ariaLabel}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        {/* Site title / logo text */}
        {title ? (
          <a
            href="/"
            className="shrink-0 text-base font-bold leading-none"
            style={titleStyle}
          >
            {title}
          </a>
        ) : null}

        {links.length > 0 ? (
          <>
            {/* Desktop: inline links + dropdowns. Hidden on mobile. */}
            <ul
              className="hidden flex-wrap items-center gap-x-5 gap-y-1.5 md:flex"
              role="list"
            >
              {links.map(desktopItem)}
            </ul>

            {/* Mobile: a native <details> drawer — zero JS, works with scripting
                off, accessible (the <summary> is natively focusable/toggleable). */}
            <details
              data-nav-mobile
              className="relative md:hidden [&::-webkit-details-marker]:hidden"
            >
              <summary
                aria-label={navT.menuLabel}
                className="flex cursor-pointer list-none items-center rounded-md p-1.5"
                style={linkStyle}
              >
                <IconSvg markup={getIconSvgChildren("menu")} size={24} strokeWidth={1.75} />
              </summary>
              <ul
                role="list"
                className="absolute end-0 z-10 mt-2 flex min-w-44 flex-col gap-1 rounded-md border p-2 shadow-lg"
                style={navStyle}
              >
                {links.map(mobileItem)}
              </ul>
            </details>
          </>
        ) : null}
      </div>
    </nav>
  );
}
