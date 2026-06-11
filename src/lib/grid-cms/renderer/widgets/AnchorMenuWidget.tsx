/**
 * AnchorMenuWidget - public renderer for the `anchorMenu` leaf widget (X7O-F).
 *
 * Manual same-page anchors only. The stored value is a normalized id without
 * "#"; public links are emitted as href="#id".
 */

import type {
  AnchorMenuLayout,
  AnchorMenuStyle,
  AnchorMenuWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  getRenderableAnchorMenuItems,
  normalizeAnchorMenuProps,
} from "@/lib/grid-cms/anchor-menu-utils";

const layoutClasses: Record<AnchorMenuLayout, string> = {
  vertical: "flex flex-col gap-2",
  horizontal: "flex flex-wrap items-center gap-2",
};

const styleClasses: Record<AnchorMenuStyle, string> = {
  plain:
    "text-[var(--cms-widget-text-color,var(--cms-color-muted-text,#475569))] hover:text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]",
  pills:
    "rounded-full bg-[var(--cms-color-surface,#ffffff)] px-3 py-1.5 text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))] ring-1 ring-inset ring-[var(--cms-color-border,#e5e7eb)] hover:bg-[var(--cms-color-primary,#4f46e5)] hover:text-white",
  boxed:
    "rounded-md border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-background,#ffffff)] px-3 py-2 text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))] hover:border-[var(--cms-color-primary,#4f46e5)]",
};

export function AnchorMenuWidget({ props }: { props: AnchorMenuWidgetProps }) {
  const normalized = normalizeAnchorMenuProps(props);
  const items = getRenderableAnchorMenuItems(normalized);
  if (items.length === 0) return null;

  const title = normalized.title?.trim();

  return (
    <nav
      data-widget="anchorMenu"
      data-widget-type="anchorMenu"
      aria-label={title || "Anchor menu"}
      className="w-full"
    >
      {title ? (
        <p className="mb-2 text-sm font-semibold text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]">
          {title}
        </p>
      ) : null}
      <ul className={layoutClasses[normalized.layout]}>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.anchorId}`}
              className={`inline-flex max-w-full items-center text-sm font-medium leading-5 transition-colors ${styleClasses[normalized.style]}`}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
