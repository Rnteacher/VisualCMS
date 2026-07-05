import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { AccentColorEditor } from "@/components/admin/design/AccentColorEditor";
import { BackgroundColorEditor } from "@/components/admin/design/BackgroundColorEditor";
import { BorderColorEditor } from "@/components/admin/design/BorderColorEditor";
import { ButtonTokensEditor } from "@/components/admin/design/ButtonTokensEditor";
import { GridGapEditor } from "@/components/admin/design/GridGapEditor";
import { HeaderBehaviorEditor } from "@/components/admin/design/HeaderBehaviorEditor";
import { LogoBrandingEditor } from "@/components/admin/design/LogoBrandingEditor";
import { MutedTextColorEditor } from "@/components/admin/design/MutedTextColorEditor";
import { PrimaryColorEditor } from "@/components/admin/design/PrimaryColorEditor";
import { SecondaryColorEditor } from "@/components/admin/design/SecondaryColorEditor";
import { SurfaceColorEditor } from "@/components/admin/design/SurfaceColorEditor";
import { TextColorEditor } from "@/components/admin/design/TextColorEditor";
import { TypographyFontsEditor } from "@/components/admin/design/TypographyFontsEditor";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getSiteBranding } from "@/lib/cms/site-branding";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { he } from "@/lib/i18n/he";
import type { ButtonStyle, SiteTheme } from "@/lib/theme";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

function Section({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold text-zinc-950">{title}</h2>
      {children}
    </section>
  );
}

const BUTTON_PREVIEW_STYLES: Record<ButtonStyle, CSSProperties> = {
  filled: {
    background: "var(--cms-color-primary)",
    borderRadius: "var(--cms-btn-radius)",
    color: "var(--cms-color-surface)",
  },
  outline: {
    background: "transparent",
    borderRadius: "var(--cms-btn-radius)",
    color: "var(--cms-color-primary)",
    border: "2px solid var(--cms-color-primary)",
  },
  ghost: {
    background: "transparent",
    borderRadius: "var(--cms-btn-radius)",
    color: "var(--cms-color-primary)",
  },
};

function ThemePreview({ theme }: { theme: SiteTheme }) {
  const cardStyle: CSSProperties = {
    background: "var(--cms-color-surface)",
    borderColor: "var(--cms-color-border)",
    borderRadius: "var(--cms-radius-lg)",
    boxShadow: "var(--cms-shadow-card)",
    color: "var(--cms-color-text)",
    fontFamily: "var(--cms-font-body)",
  };
  const headingStyle: CSSProperties = {
    color: "var(--cms-color-text)",
    fontFamily: "var(--cms-font-heading)",
  };
  const bodyStyle: CSSProperties = {
    color: "var(--cms-color-muted-text, var(--cms-color-muted))",
  };
  const buttonStyle: CSSProperties =
    BUTTON_PREVIEW_STYLES[theme.buttons.style] ?? BUTTON_PREVIEW_STYLES.filled;
  const secondaryBadgeStyle: CSSProperties = {
    background: "color-mix(in srgb, var(--cms-color-secondary) 12%, transparent)",
    borderColor: "var(--cms-color-secondary)",
    color: "var(--cms-color-secondary)",
  };
  const accentRuleStyle: CSSProperties = {
    background: "var(--cms-color-accent)",
  };
  const previewSurfaceStyle: CSSProperties = {
    background: "var(--cms-color-background, var(--cms-color-bg))",
  };

  return (
    <ThemeVariables theme={theme}>
      <div className="p-4" style={previewSurfaceStyle}>
        <div className="border p-6" style={cardStyle}>
          <div className="mb-4 h-1 w-16 rounded-full" style={accentRuleStyle} />
          <span
            className="mb-4 inline-flex rounded-full border px-3 py-1 text-xs font-semibold"
            style={secondaryBadgeStyle}
          >
            {he.admin.design.previewSecondaryBadge}
          </span>
          <h3
            className="text-2xl font-bold tracking-normal"
            style={headingStyle}
          >
            {he.admin.design.previewHeading}
          </h3>
          <p className="mt-3 max-w-xl text-sm leading-7" style={bodyStyle}>
            {he.admin.design.previewBody}
          </p>
          <span
            className="mt-5 inline-flex px-4 py-2 text-sm font-semibold"
            style={buttonStyle}
          >
            {he.admin.design.previewButton}
          </span>
        </div>
      </div>
    </ThemeVariables>
  );
}

export default async function AdminDesignPage() {
  await connection();

  const siteSlug = await getActiveAdminSiteSlug();
  const [theme, branding] = await Promise.all([
    getSiteTheme(siteSlug),
    getSiteBranding(siteSlug),
  ]);

  return (
    <div className="space-y-10" dir="rtl">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold text-zinc-500">
          {he.admin.design.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-zinc-950">
          {he.admin.design.title}
        </h1>
        <p className="mt-4 text-sm leading-7 text-zinc-600">
          {he.admin.design.description}
        </p>
      </div>

      <Section title={he.admin.design.preview}>
        <ThemePreview theme={theme} />
      </Section>

      <Section title={he.admin.design.branding}>
        <LogoBrandingEditor
          initialLogoMediaAssetId={branding.logoMediaAssetId}
        />
      </Section>

      <Section title={he.admin.design.colors}>
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-600">
            {he.admin.design.editableColors}
          </h3>
          <PrimaryColorEditor initialPrimaryColor={theme.colors.primary} />
          <SecondaryColorEditor
            initialSecondaryColor={theme.colors.secondary}
          />
          <AccentColorEditor initialAccentColor={theme.colors.accent} />
          <BackgroundColorEditor
            initialBackgroundColor={theme.colors.background}
          />
          <SurfaceColorEditor initialSurfaceColor={theme.colors.surface} />
          <TextColorEditor initialTextColor={theme.colors.text} />
          <MutedTextColorEditor
            initialMutedTextColor={theme.colors.mutedText}
          />
          <BorderColorEditor initialBorderColor={theme.colors.border} />
        </div>
      </Section>

      <Section title={he.admin.design.typography}>
        <TypographyFontsEditor
          initialHeadingFontFamily={theme.typography.headingFontFamily}
          initialBodyFontFamily={theme.typography.bodyFontFamily}
        />
      </Section>

      <Section title={he.admin.design.spacing}>
        <GridGapEditor initialGridGap={theme.spacing.gridGap} />
      </Section>

      <Section title={he.admin.design.buttons}>
        <ButtonTokensEditor
          initialButtonStyle={theme.buttons.style}
          initialButtonRadius={theme.buttons.radius}
        />
      </Section>

      <Section title={he.admin.design.chrome}>
        <HeaderBehaviorEditor
          initialHeaderBehavior={theme.chrome.headerBehavior}
        />
      </Section>
    </div>
  );
}
