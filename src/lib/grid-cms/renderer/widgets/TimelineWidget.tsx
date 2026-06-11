/**
 * TimelineWidget — public renderer for the `timeline` leaf widget (X7O-D).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a semantic ordered list (<ol>) of
 * steps/milestones (marker + optional meta + title + optional text). Markers come
 * from a fixed set: a number badge, a dot, or a curated allowlist icon. No media,
 * no nested widgets, no raw HTML, no arbitrary SVG, no scripts.
 */

import type {
  TimelineAlign,
  TimelineLayout,
  TimelineMarkerStyle,
} from "@/lib/grid-cms/schema";
import { getIconEntry } from "@/lib/grid-cms/icon-registry";

type Props = {
  props: {
    items: { id: string; title: string; text?: string; meta?: string; icon?: string }[];
    layout: TimelineLayout;
    markerStyle: TimelineMarkerStyle;
    align: TimelineAlign;
  };
};

const markerWrapClass =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cms-color-primary,#4f46e5)] text-sm font-bold text-white";

const titleStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const textStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-muted-text, #64748b))",
};
const metaStyle = { color: "var(--cms-color-primary, #4f46e5)" };

export function TimelineWidget({ props }: Props) {
  const { items, layout, markerStyle, align } = props;
  if (!items.length) return null;

  const isHorizontal = layout === "horizontal";
  const containerClass = isHorizontal
    ? "flex flex-row gap-6 overflow-x-auto"
    : "flex flex-col gap-6";

  const itemClass = isHorizontal
    ? `flex min-w-[12rem] flex-1 flex-col gap-2 ${align === "center" ? "items-center text-center" : "items-start text-start"}`
    : `flex gap-3 ${align === "center" ? "items-center text-center" : "items-start text-start"}`;

  return (
    <ol data-widget="timeline" data-widget-type="timeline" className={containerClass}>
      {items.map((item, index) => {
        let marker: React.ReactNode;
        if (markerStyle === "dot") {
          marker = (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center">
              <span className="h-3 w-3 rounded-full bg-[var(--cms-color-primary,#4f46e5)]" />
            </span>
          );
        } else if (markerStyle === "icon" && item.icon) {
          const Icon = getIconEntry(item.icon).Icon;
          marker = (
            <span className={markerWrapClass}>
              <Icon width={18} height={18} aria-hidden />
            </span>
          );
        } else {
          // "number" (and "icon" without an icon) → numeric badge.
          marker = <span className={markerWrapClass}>{index + 1}</span>;
        }

        return (
          <li key={item.id} className={itemClass}>
            {marker}
            <span className="flex min-w-0 flex-col gap-1">
              {item.meta ? (
                <span className="text-xs font-semibold uppercase tracking-wide" style={metaStyle}>
                  {item.meta}
                </span>
              ) : null}
              {item.title ? (
                <span className="text-base font-semibold leading-snug" style={titleStyle}>
                  {item.title}
                </span>
              ) : null}
              {item.text ? (
                <span className="text-sm leading-6" style={textStyle}>
                  {item.text}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
