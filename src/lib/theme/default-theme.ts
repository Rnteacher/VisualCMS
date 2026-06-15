import type { SiteTheme } from "./schema";

export const DEFAULT_THEME: SiteTheme = {
  version: 1,
  colors: {
    primary: "#2563eb",
    secondary: "#0f766e",
    accent: "#f97316",
    background: "#f8fafc",
    surface: "#ffffff",
    text: "#0f172a",
    mutedText: "#64748b",
    border: "#cbd5e1",
    danger: "#dc2626",
    success: "#16a34a",
  },
  typography: {
    headingFontFamily: "'Heebo', sans-serif",
    bodyFontFamily: "'Assistant', sans-serif",
    baseFontSizeRem: 1,
    headingScale: 1.25,
  },
  radii: {
    none: "0",
    sm: "0.25rem",
    md: "0.375rem",
    lg: "0.5rem",
    xl: "0.75rem",
    full: "9999px",
  },
  spacing: {
    sectionPaddingDefault: "2.5rem",
    cardPaddingDefault: "1.25rem",
    gridGap: "1.5rem",
  },
  shadows: {
    card: "0 1px 3px rgb(15 23 42 / 0.12), 0 1px 2px rgb(15 23 42 / 0.08)",
    floating:
      "0 20px 25px -5px rgb(15 23 42 / 0.12), 0 8px 10px -6px rgb(15 23 42 / 0.12)",
  },
  buttons: {
    radius: "0.375rem",
    style: "filled",
  },
  chrome: {
    headerBehavior: "static",
  },
};
