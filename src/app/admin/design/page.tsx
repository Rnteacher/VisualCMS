import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { AccentColorEditor } from "@/components/admin/design/AccentColorEditor";
import { ButtonTokensEditor } from "@/components/admin/design/ButtonTokensEditor";
import { GridGapEditor } from "@/components/admin/design/GridGapEditor";
import { PrimaryColorEditor } from "@/components/admin/design/PrimaryColorEditor";
import { SecondaryColorEditor } from "@/components/admin/design/SecondaryColorEditor";
import { TypographyFontsEditor } from "@/components/admin/design/TypographyFontsEditor";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { he } from "@/lib/i18n/he";
import type { ButtonStyle, SiteTheme } from "@/lib/theme";

type TokenRow = {
  token: string;
  value: string | number;
};

function tokenRows(tokens: object): TokenRow[] {
  return Object.entries(tokens).map(([token, value]) => ({
    token,
    value: String(value),
  }));
}

function TokenTable({
  rows,
}: {
  rows: TokenRow[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
      <table className="w-full text-right text-sm">
        <thead className="bg-zinc-50 text-xs font-semibold text-zinc-500">
          <tr>
            <th className="px-4 py-3">{he.admin.design.token}</th>
            <th className="px-4 py-3">{he.admin.design.value}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((row) => (
            <tr key={row.token}>
              <td className="px-4 py-3 font-mono text-xs text-zinc-700">
                {row.token}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-950">
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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

const READ_ONLY_COLOR_TOKENS = [
  "background",
  "surface",
  "text",
  "mutedText",
  "border",
  "danger",
  "success",
] as const;

function ReadOnlyColorTokens({ colors }: { colors: SiteTheme["colors"] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {READ_ONLY_COLOR_TOKENS.map((token) => (
        <div
          className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 bg-white p-4"
          key={token}
        >
          <div className="min-w-0">
            <p className="font-mono text-xs text-zinc-500">{token}</p>
            <p className="mt-1 font-mono text-sm text-zinc-950">
              {colors[token]}
            </p>
          </div>
          <div
            className="h-10 w-10 shrink-0 rounded-md border border-zinc-200"
            style={{ backgroundColor: colors[token] }}
            title={colors[token]}
          />
        </div>
      ))}
    </div>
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

  const theme = await getSiteTheme("local-site");

  const typographyRows = [
    {
      token: he.admin.design.labels.headingFontFamily,
      value: theme.typography.headingFontFamily,
    },
    {
      token: he.admin.design.labels.bodyFontFamily,
      value: theme.typography.bodyFontFamily,
    },
    {
      token: he.admin.design.labels.baseFontSizeRem,
      value: theme.typography.baseFontSizeRem,
    },
    {
      token: he.admin.design.labels.headingScale,
      value: theme.typography.headingScale,
    },
  ];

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
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900">
          {he.admin.design.readOnlyNote} {he.admin.design.noEditingYet}
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="text-xs font-semibold text-zinc-500">
            {he.admin.design.activeTheme}
          </p>
          <p className="mt-2 text-lg font-semibold text-zinc-950">
            local-site
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="text-xs font-semibold text-zinc-500">
            {he.admin.design.version}
          </p>
          <p className="mt-2 text-lg font-semibold text-zinc-950">
            {theme.version}
          </p>
        </div>
      </section>

      <Section title={he.admin.design.preview}>
        <ThemePreview theme={theme} />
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
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-600">
            {he.admin.design.readOnlyColors}
          </h3>
          <ReadOnlyColorTokens colors={theme.colors} />
        </div>
      </Section>

      <Section title={he.admin.design.typography}>
        <TypographyFontsEditor
          initialHeadingFontFamily={theme.typography.headingFontFamily}
          initialBodyFontFamily={theme.typography.bodyFontFamily}
        />
        <TokenTable rows={typographyRows} />
      </Section>

      <Section title={he.admin.design.radii}>
        <TokenTable rows={tokenRows(theme.radii)} />
      </Section>

      <Section title={he.admin.design.spacing}>
        <GridGapEditor initialGridGap={theme.spacing.gridGap} />
        <TokenTable rows={tokenRows(theme.spacing)} />
      </Section>

      <Section title={he.admin.design.shadows}>
        <TokenTable rows={tokenRows(theme.shadows)} />
      </Section>

      <Section title={he.admin.design.buttons}>
        <ButtonTokensEditor
          initialButtonStyle={theme.buttons.style}
          initialButtonRadius={theme.buttons.radius}
        />
        <TokenTable rows={tokenRows(theme.buttons)} />
      </Section>
    </div>
  );
}
