import type { CSSProperties, ReactNode } from "react";
import { buildCssVars } from "@/lib/theme";
import type { SiteTheme } from "@/lib/theme";

export function ThemeVariables({
  children,
  theme,
}: {
  children: ReactNode;
  theme: SiteTheme;
}) {
  const style = {
    ...buildCssVars(theme),
    color: "var(--cms-color-text, #0f172a)",
    fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)",
  } as CSSProperties;

  return (
    <div data-cms-button-style={theme.buttons.style} style={style}>
      {children}
    </div>
  );
}
