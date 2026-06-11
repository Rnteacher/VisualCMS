import type { HeroWidgetProps } from "@/lib/grid-cms/schema";

export function HeroWidget({ props }: { props: HeroWidgetProps }) {
  const hasBackground = Boolean(props.backgroundImageUrl);
  const overlayOpacity = Math.max(0, Math.min(1, props.overlayOpacity));
  const hasPrimaryLink = Boolean(props.ctaLabel && props.ctaHref);
  const cardStyle = {
    backgroundColor: "var(--cms-color-surface, #ffffff)",
    borderColor: "var(--cms-color-border, #e5e5e5)",
    color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  };
  const headingStyle = {
    color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
    fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
  };
  const subheadingStyle = {
    color: hasBackground
      ? "var(--cms-widget-text-color, currentColor)"
      : "var(--cms-widget-text-color, var(--cms-color-muted-text, var(--cms-color-muted, #64748b)))",
  };

  return (
    <div
      className="relative overflow-hidden rounded-lg border shadow-sm"
      style={cardStyle}
    >
      {hasBackground ? (
        <img
          src={props.backgroundImageUrl ?? undefined}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {hasBackground ? (
        <div
          className="absolute inset-0 bg-black"
          style={{ opacity: overlayOpacity }}
        />
      ) : null}
      <div
        className={`relative p-8 sm:p-10 ${hasBackground ? "text-white" : ""}`}
      >
        <h2
          className="max-w-3xl text-3xl font-bold tracking-normal sm:text-5xl"
          style={headingStyle}
        >
          {props.heading}
        </h2>
        {props.subheading ? (
          <p
            className="mt-4 max-w-2xl text-lg leading-8 opacity-85"
            style={subheadingStyle}
          >
            {props.subheading}
          </p>
        ) : null}
        {hasPrimaryLink ? (
          <a
            href={props.ctaHref}
            className="cms-themed-button mt-8 inline-flex px-5 py-3 text-sm font-semibold"
          >
            {props.ctaLabel}
          </a>
        ) : null}
      </div>
    </div>
  );
}
