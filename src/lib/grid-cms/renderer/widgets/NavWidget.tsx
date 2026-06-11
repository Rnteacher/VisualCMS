import { he } from "@/lib/i18n/he";
import type { NavWidgetProps } from "@/lib/grid-cms/schema";

/** Sanitise a link href — fall back to "#" for empty or clearly invalid values. */
function safeHref(raw: string | undefined): string {
  if (!raw || !raw.trim()) return "#";
  const trimmed = raw.trim();
  // Accept relative paths, anchors, and absolute http/https/mailto.
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  return "#";
}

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

/**
 * NavWidget — public renderer for the `nav` atomic widget.
 *
 * Renders a semantic <nav> with an optional site title on one end and a flat
 * list of links on the other.  RTL-aware via dir="rtl" on the root element.
 * No client-side JS, no global navigation system.
 */
export function NavWidget({ props }: { props: NavWidgetProps }) {
  const title = props.title?.trim();
  const links = (props.links ?? []).filter((l) => l.label?.trim());

  return (
    <nav
      dir="rtl"
      className="w-full border-b px-4 py-3"
      style={navStyle}
      aria-label={title ?? he.admin.pages.detail.structuredEditor.widgetEditor.nav.ariaLabel}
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

        {/* Link list */}
        {links.length > 0 ? (
          <ul
            className="flex flex-wrap items-center gap-x-5 gap-y-1.5"
            role="list"
          >
            {links.map((link, idx) => (
              <li key={idx}>
                <a
                  href={safeHref(link.href)}
                  className="text-sm font-medium transition-colors hover:underline"
                  style={linkStyle}
                >
                  {link.label.trim()}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </nav>
  );
}
