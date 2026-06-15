import type { ButtonWidgetProps } from "@/lib/grid-cms/schema";
import {
  getButtonAppearanceStyle,
  getButtonIconSize,
  getButtonLayoutClassName,
  normalizeButtonProps,
} from "@/lib/grid-cms/button-utils";
import { IconSvg, getIconSvgChildren } from "../icon-svg";

export function ButtonWidget({ props }: { props: ButtonWidgetProps }) {
  const n = normalizeButtonProps(props);
  if (!n.label) return null;

  const iconSize = getButtonIconSize(n);
  const iconEl = n.icon ? (
    <IconSvg markup={getIconSvgChildren(n.icon)} size={iconSize} strokeWidth={2} />
  ) : null;

  return (
    <a
      href={n.href || "#"}
      className={`cms-themed-button ${getButtonLayoutClassName(n)}`}
      style={getButtonAppearanceStyle(n)}
    >
      {n.iconPosition === "start" ? iconEl : null}
      {n.label}
      {n.iconPosition === "end" ? iconEl : null}
    </a>
  );
}
