/**
 * FeatureListWidget — public renderer for the `featureList` leaf widget (X7O-C).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a semantic <ul> list or grid of
 * features (marker + title + optional text). Markers come from a fixed allowlist:
 * a curated icon (`iconStyle: "icon"`), a number badge (`"number"`), a check icon
 * (`"check"`), or none. No raw HTML, no arbitrary SVG, no media, no scripts.
 */

import type {
  FeatureListColumns,
  FeatureListIconStyle,
  FeatureListLayout,
} from "@/lib/grid-cms/schema";
import {
  getFeatureListColumnsClass,
  normalizeFeatureListProps,
  type FeatureListAlign,
} from "@/lib/grid-cms/feature-list-utils";
import { getIconEntry } from "@/lib/grid-cms/icon-registry";

type Props = {
  props: { items: { id: string; title: string; text?: string; icon?: string }[]; layout: FeatureListLayout; columns: FeatureListColumns; iconStyle: FeatureListIconStyle; align: FeatureListAlign };
};

const markerWrapClass =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cms-color-muted,#eef2ff)] text-[var(--cms-color-primary,#4f46e5)]";

const titleStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const textStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-muted-text, #64748b))",
};

export function FeatureListWidget({ props }: Props) {
  const { items, layout, columns, iconStyle, align } = props;
  if (!items.length) return null;

  const containerClass =
    layout === "grid"
      ? `grid ${getFeatureListColumnsClass(columns)} gap-6`
      : "flex flex-col gap-4";

  const itemClass =
    align === "center"
      ? "flex flex-col items-center gap-2 text-center"
      : "flex items-start gap-3 text-start";

  const CheckIcon = getIconEntry("check").Icon;

  return (
    <ul data-widget="featureList" data-widget-type="featureList" className={containerClass}>
      {items.map((item, index) => {
        let marker: React.ReactNode = null;
        if (iconStyle === "number") {
          marker = (
            <span className={`${markerWrapClass} text-sm font-bold`}>{index + 1}</span>
          );
        } else if (iconStyle === "check") {
          marker = (
            <span className={markerWrapClass}>
              <CheckIcon width={18} height={18} aria-hidden />
            </span>
          );
        } else if (iconStyle === "icon" && item.icon) {
          const Icon = getIconEntry(item.icon).Icon;
          marker = (
            <span className={markerWrapClass}>
              <Icon width={18} height={18} aria-hidden />
            </span>
          );
        }

        return (
          <li key={item.id} className={itemClass}>
            {marker}
            <span className="flex min-w-0 flex-col gap-1">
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
    </ul>
  );
}
