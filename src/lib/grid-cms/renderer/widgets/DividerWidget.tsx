import type { CSSProperties } from "react";
import type { DividerWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeDividerProps } from "@/lib/grid-cms/foundation-widgets";
import { he } from "@/lib/i18n/he";

const toneColor: Record<string, string> = {
  muted: "var(--cms-color-border, #e5e7eb)",
  primary: "var(--cms-color-primary, #2563eb)",
  accent: "var(--cms-color-accent, #f97316)",
  text: "var(--cms-color-text, #0f172a)",
};

const thicknessPx: Record<string, number> = {
  thin: 1,
  medium: 2,
  thick: 4,
};

export function DividerWidget({ props }: { props: DividerWidgetProps }) {
  const normalized = normalizeDividerProps(props);
  const color = toneColor[normalized.tone];
  const size = thicknessPx[normalized.thickness];
  const accessibleLabel =
    normalized.label ||
    he.admin.pages.detail.structuredEditor.widgetEditor.divider.genericAriaLabel;

  if (
    normalized.orientation === "horizontal" &&
    !normalized.label &&
    normalized.decorative
  ) {
    return (
      <hr
        aria-hidden="true"
        className="m-0 w-full border-0"
        style={{
          borderTopWidth: size,
          borderTopStyle: normalized.style,
          borderTopColor: color,
        }}
      />
    );
  }

  if (normalized.orientation === "vertical") {
    return (
      <div
        aria-hidden={normalized.decorative ? "true" : undefined}
        role={normalized.decorative ? undefined : "separator"}
        aria-orientation={normalized.decorative ? undefined : "vertical"}
        aria-label={
          !normalized.decorative
            ? accessibleLabel
            : undefined
        }
        className="mx-auto h-full min-h-10"
        style={{
          borderInlineStartWidth: size,
          borderInlineStartStyle: normalized.style,
          borderInlineStartColor: color,
        }}
      />
    );
  }

  const lineStyle: CSSProperties = {
    borderTopWidth: size,
    borderTopStyle: normalized.style,
    borderTopColor: color,
  };

  return (
    <div
      role={normalized.decorative ? undefined : "separator"}
      aria-hidden={normalized.decorative ? "true" : undefined}
      aria-orientation={normalized.decorative ? undefined : "horizontal"}
      aria-label={!normalized.decorative ? accessibleLabel : undefined}
      className="flex w-full items-center gap-3"
    >
      <span className="h-0 min-w-4 flex-1 border-0" style={lineStyle} />
      {normalized.label ? (
        <span
          className="shrink-0 text-sm font-medium"
          style={{ color: "var(--cms-color-muted-text, #64748b)" }}
        >
          {normalized.label}
        </span>
      ) : null}
      <span className="h-0 min-w-4 flex-1 border-0" style={lineStyle} />
    </div>
  );
}
