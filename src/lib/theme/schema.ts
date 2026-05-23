export type ThemeVersion = 1;

export type ColorPalette = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  border: string;
  danger: string;
  success: string;
};

export type TypographyTokens = {
  headingFontFamily: string;
  bodyFontFamily: string;
  baseFontSizeRem: number;
  headingScale: number;
};

export type RadiusTokens = {
  none: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
  full: string;
};

export type SpacingTokens = {
  sectionPaddingDefault: string;
  cardPaddingDefault: string;
  gridGap: string;
};

export type ShadowTokens = {
  card: string;
  floating: string;
};

export type ButtonStyle = "filled" | "outline" | "ghost";

export type ButtonTokens = {
  radius: string;
  style: ButtonStyle;
};

export type SiteTheme = {
  version: ThemeVersion;
  colors: ColorPalette;
  typography: TypographyTokens;
  radii: RadiusTokens;
  spacing: SpacingTokens;
  shadows: ShadowTokens;
  buttons: ButtonTokens;
};
