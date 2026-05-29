import type { CSSProperties } from "react";
import type { ButtonWidgetProps } from "@/lib/grid-cms/schema";

const variantColor: Record<NonNullable<ButtonWidgetProps["variant"]>, string> = {
  primary: "var(--cms-color-primary, #2563eb)",
  secondary: "var(--cms-color-secondary, #0f766e)",
  accent: "var(--cms-color-accent, #f97316)",
};

function getButtonStyle(variant: ButtonWidgetProps["variant"]): CSSProperties {
  return {
    "--cms-color-primary": variantColor[variant ?? "primary"],
  } as CSSProperties;
}

export function ButtonWidget({ props }: { props: ButtonWidgetProps }) {
  const label = props.label?.trim();
  if (!label) return null;

  return (
    <a
      href={props.href || "#"}
      className="cms-themed-button inline-flex px-4 py-2 text-sm font-semibold"
      style={getButtonStyle(props.variant)}
    >
      {label}
    </a>
  );
}
