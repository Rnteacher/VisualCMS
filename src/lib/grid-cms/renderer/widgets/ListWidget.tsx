/**
 * ListWidget - public renderer for the `list` leaf widget (X7O-F).
 *
 * RGL-free, SSR-safe, ZERO client JS. Plain text only; no nested content,
 * links, markdown, icons, or raw HTML.
 */

import type {
  ListDensity,
  ListKind,
  ListMarkerTone,
  ListWidgetProps,
} from "@/lib/grid-cms/schema";
import { normalizeListProps } from "@/lib/grid-cms/list-utils";

const densityClasses: Record<ListDensity, string> = {
  compact: "space-y-1 text-sm",
  normal: "space-y-2 text-base",
  spacious: "space-y-3 text-base",
};

const listKindClasses: Record<Exclude<ListKind, "check">, string> = {
  unordered: "list-disc",
  ordered: "list-decimal",
};

const markerToneClasses: Record<ListMarkerTone, string> = {
  default: "marker:text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]",
  brand: "marker:text-[var(--cms-color-primary,#4f46e5)]",
  success: "marker:text-emerald-600",
  warning: "marker:text-amber-600",
  muted: "marker:text-[var(--cms-color-muted-text,#64748b)]",
};

const checkToneClasses: Record<ListMarkerTone, string> = {
  default: "text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]",
  brand: "text-[var(--cms-color-primary,#4f46e5)]",
  success: "text-emerald-600",
  warning: "text-amber-600",
  muted: "text-[var(--cms-color-muted-text,#64748b)]",
};

export function ListWidget({ props }: { props: ListWidgetProps }) {
  const normalized = normalizeListProps(props);
  const items = normalized.items
    .map((item) => ({ ...item, text: item.text.trim() }))
    .filter((item) => item.text.length > 0);

  if (items.length === 0) return null;

  const baseClass = `${densityClasses[normalized.density]} text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]`;

  if (normalized.kind === "ordered") {
    return (
      <ol
        data-widget="list"
        data-widget-type="list"
        className={`${baseClass} ${listKindClasses.ordered} ps-6 ${markerToneClasses[normalized.markerTone]}`}
      >
        {items.map((item) => (
          <li key={item.id} className="ps-1 leading-7">
            {item.text}
          </li>
        ))}
      </ol>
    );
  }

  if (normalized.kind === "check") {
    return (
      <ul
        data-widget="list"
        data-widget-type="list"
        className={`${baseClass} list-none ps-0`}
      >
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-2 leading-7">
            <span
              aria-hidden="true"
              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${checkToneClasses[normalized.markerTone]}`}
            >
              {"\u2713"}
            </span>
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul
      data-widget="list"
      data-widget-type="list"
      className={`${baseClass} ${listKindClasses.unordered} ps-6 ${markerToneClasses[normalized.markerTone]}`}
    >
      {items.map((item) => (
        <li key={item.id} className="ps-1 leading-7">
          {item.text}
        </li>
      ))}
    </ul>
  );
}
