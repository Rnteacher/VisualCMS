/**
 * normalize-theme.assertions.ts
 *
 * Package-free regression assertions for theme boundary normalization.
 *
 * This file is not imported by runtime code. It exists so `tsc` compiles the
 * assertions and they can be run manually with a TypeScript runner, for example:
 * `npx tsx src/lib/theme/normalize-theme.assertions.ts`
 */

import { DEFAULT_THEME } from "./default-theme";
import { normalizeSiteTheme } from "./normalize-theme";

function assertEqual<T>(label: string, actual: T, expected: T): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(
      `FAIL [${label}]: expected ${expectedJson}, got ${actualJson}`,
    );
  }
}

function assertNotEqual<T>(label: string, actual: T, rejected: T): void {
  const actualJson = JSON.stringify(actual);
  const rejectedJson = JSON.stringify(rejected);

  if (actualJson === rejectedJson) {
    throw new Error(`FAIL [${label}]: rejected value was preserved`);
  }
}

{
  const theme = normalizeSiteTheme(null);
  assertEqual("null input returns default theme", theme, DEFAULT_THEME);
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    colors: {
      primary: "#ABC",
      secondary: "url(https://example.test/color)",
      accent: "#123456",
      background: "red",
      surface: "#ffffff",
      text: "#0f172a",
      mutedText: "var(--bad)",
      border: "#cbd5e1",
      danger: "#dc2626",
      success: "#16a34a",
    },
  });

  assertEqual("short hex color lowercases", theme.colors.primary, "#abc");
  assertEqual(
    "invalid secondary color falls back",
    theme.colors.secondary,
    DEFAULT_THEME.colors.secondary,
  );
  assertEqual("valid accent color preserved", theme.colors.accent, "#123456");
  assertEqual(
    "named background color falls back",
    theme.colors.background,
    DEFAULT_THEME.colors.background,
  );
  assertEqual(
    "CSS var muted text falls back",
    theme.colors.mutedText,
    DEFAULT_THEME.colors.mutedText,
  );
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    colors: {
      background: "var(--cms-color-background)",
      surface: "url(https://example.test/surface)",
      text: "red",
      mutedText: "#12",
      border: "#123456; color: red",
    },
  });

  assertEqual(
    "invalid background color falls back",
    theme.colors.background,
    DEFAULT_THEME.colors.background,
  );
  assertEqual(
    "invalid surface color falls back",
    theme.colors.surface,
    DEFAULT_THEME.colors.surface,
  );
  assertEqual(
    "invalid text color falls back",
    theme.colors.text,
    DEFAULT_THEME.colors.text,
  );
  assertEqual(
    "invalid muted text color falls back",
    theme.colors.mutedText,
    DEFAULT_THEME.colors.mutedText,
  );
  assertEqual(
    "invalid border color falls back",
    theme.colors.border,
    DEFAULT_THEME.colors.border,
  );
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    colors: {
      background: "#ABC",
      surface: "#DEFDEF",
      text: "#123",
      mutedText: "#456789",
      border: "#C0B",
    },
  });

  assertEqual("background color lowercases", theme.colors.background, "#abc");
  assertEqual("surface color lowercases", theme.colors.surface, "#defdef");
  assertEqual("text color lowercases", theme.colors.text, "#123");
  assertEqual("muted text color lowercases", theme.colors.mutedText, "#456789");
  assertEqual("border color lowercases", theme.colors.border, "#c0b");
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    typography: {
      headingFontFamily: "Comic Sans MS",
      bodyFontFamily: "'Rubik', sans-serif",
      baseFontSizeRem: 1,
      headingScale: 1.25,
    },
  });

  assertEqual(
    "unsupported heading font falls back",
    theme.typography.headingFontFamily,
    DEFAULT_THEME.typography.headingFontFamily,
  );
  assertEqual(
    "allowed body font preserved",
    theme.typography.bodyFontFamily,
    "'Rubik', sans-serif",
  );
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    spacing: {
      gridGap: "url(https://example.test/gap)",
    },
    buttons: {
      style: "neon",
      radius: "calc(100px)",
    },
  });

  assertEqual(
    "unsafe grid gap falls back",
    theme.spacing.gridGap,
    DEFAULT_THEME.spacing.gridGap,
  );
  assertEqual(
    "unsupported button style falls back",
    theme.buttons.style,
    DEFAULT_THEME.buttons.style,
  );
  assertEqual(
    "unsupported button radius falls back",
    theme.buttons.radius,
    DEFAULT_THEME.buttons.radius,
  );
}

{
  const theme = normalizeSiteTheme({
    version: 1,
    spacing: {
      gridGap: "2REM",
    },
    buttons: {
      style: "outline",
      radius: "9999px",
    },
  });

  assertEqual("valid grid gap normalized", theme.spacing.gridGap, "2rem");
  assertEqual("valid button style preserved", theme.buttons.style, "outline");
  assertEqual("valid button radius preserved", theme.buttons.radius, "9999px");
  assertNotEqual(
    "valid style did not fall back",
    theme.buttons.style,
    DEFAULT_THEME.buttons.style,
  );
}
