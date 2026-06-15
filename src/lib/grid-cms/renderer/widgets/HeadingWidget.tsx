import type { HeadingWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeHeadingProps } from "@/lib/grid-cms/heading-utils";

const headingClasses: Record<HeadingWidgetProps["level"], string> = {
  h1: "text-4xl font-bold leading-tight tracking-normal md:text-5xl",
  h2: "text-3xl font-bold leading-tight tracking-normal md:text-4xl",
  h3: "text-2xl font-bold leading-snug tracking-normal md:text-3xl",
  h4: "text-xl font-bold leading-snug tracking-normal md:text-2xl",
};

const headingStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

const accentStyle = { color: "var(--cms-color-accent, #6366f1)" };

export function HeadingWidget({ props }: { props: HeadingWidgetProps }) {
  const n = normalizeHeadingProps(props);
  // A heading with no main text but an eyebrow/subtitle is still worth showing;
  // only render nothing when there is truly no content at all.
  if (!n.text && !n.eyebrow && !n.subtitle && !n.highlight && !n.rotate) {
    return null;
  }

  const Tag = n.level;
  const rotate = n.rotate;

  return (
    <div>
      {n.eyebrow ? (
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--cms-color-accent,#6366f1)]">
          {n.eyebrow}
        </p>
      ) : null}

      <Tag className={headingClasses[n.level]} style={headingStyle}>
        {n.text}
        {n.highlight ? (
          <span style={accentStyle}>{n.text ? " " : ""}{n.highlight}</span>
        ) : null}
        {rotate ? (
          <>
            {n.text || n.highlight ? " " : null}
            <span
              data-textfx-rotate={rotate.mode ?? "fade"}
              data-textfx-words={JSON.stringify(rotate.words)}
              style={accentStyle}
            >
              {rotate.words[0]}
            </span>
          </>
        ) : null}
      </Tag>

      {n.subtitle ? (
        <p className="mt-2 text-base text-[var(--cms-color-muted-text,#64748b)] md:text-lg">
          {n.subtitle}
        </p>
      ) : null}
    </div>
  );
}
