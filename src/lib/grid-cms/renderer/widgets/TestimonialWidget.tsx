/**
 * TestimonialWidget — public renderer for the `testimonial` leaf widget (X7O-B).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a single static quote using
 * semantic <figure>/<blockquote>/<figcaption>. No carousel, no rating schema, no
 * raw HTML (React escapes all text), no external scripts. The optional avatar is
 * resolved in `WidgetRenderer` (this component receives an already-resolved URL).
 * A missing quote renders nothing (safe empty state).
 */

import type {
  TestimonialAlign,
  TestimonialVariant,
} from "@/lib/grid-cms/schema";
import { getTestimonialAlignClass } from "@/lib/grid-cms/testimonial-utils";

type Props = {
  quote: string;
  authorName?: string;
  authorRole?: string;
  avatarUrl: string | null;
  variant: TestimonialVariant;
  align: TestimonialAlign;
  showQuoteMark: boolean;
};

const quoteStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const nameStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
};
const roleStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-muted-text, #64748b))",
};
const markStyle = { color: "var(--cms-color-primary, #4f46e5)" };

export function TestimonialWidget({
  quote,
  authorName,
  authorRole,
  avatarUrl,
  variant,
  align,
  showQuoteMark,
}: Props) {
  if (!quote.trim()) return null;

  const alignClass = getTestimonialAlignClass(align);
  const isCard = variant === "card";
  const isSpotlight = variant === "spotlight";

  const figureClass = [
    "flex flex-col gap-4",
    alignClass,
    isCard
      ? "rounded-xl border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)] p-6 shadow-sm"
      : "",
    isSpotlight
      ? "rounded-xl bg-[var(--cms-color-muted,#f1f5f9)] p-8"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const quoteClass = isSpotlight
    ? "text-xl font-medium leading-relaxed sm:text-2xl"
    : "text-lg font-medium leading-relaxed";

  const hasAuthor = Boolean(authorName || authorRole || avatarUrl);

  return (
    <figure data-widget="testimonial" data-widget-type="testimonial" className={figureClass}>
      {showQuoteMark ? (
        <span aria-hidden className="text-4xl font-serif leading-none" style={markStyle}>
          &ldquo;
        </span>
      ) : null}

      <blockquote className={quoteClass} style={quoteStyle}>
        {quote}
      </blockquote>

      {hasAuthor ? (
        <figcaption
          className={`flex items-center gap-3 ${
            align === "center" ? "justify-center" : align === "end" ? "justify-end" : "justify-start"
          }`}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={authorName || ""}
              loading="lazy"
              className="h-12 w-12 shrink-0 rounded-full object-cover"
            />
          ) : null}
          {authorName || authorRole ? (
            <span className="flex flex-col">
              {authorName ? (
                <span className="text-sm font-semibold" style={nameStyle}>
                  {authorName}
                </span>
              ) : null}
              {authorRole ? (
                <span className="text-xs" style={roleStyle}>
                  {authorRole}
                </span>
              ) : null}
            </span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
