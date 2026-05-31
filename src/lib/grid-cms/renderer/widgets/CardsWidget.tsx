import { he } from "@/lib/i18n/he";
import type { CardsWidgetProps } from "@/lib/grid-cms/schema";

const defaults = he.admin.pages.detail.structuredEditor.widgetDefaults;

// ---------------------------------------------------------------------------
// Safe href
// ---------------------------------------------------------------------------

/**
 * Sanitises a raw href for use in a card link.
 *
 * Allows `/`, `#`, `http://`, `https://`, `mailto:`, `tel:`.
 * Returns `undefined` (instead of `"#"`) when the value is absent or unsafe
 * so callers can skip rendering the link entirely.
 */
function safeCardHref(raw: string | undefined): string | undefined {
  if (!raw?.trim()) return undefined;
  const s = raw.trim();
  if (
    s.startsWith("/") ||
    s.startsWith("#") ||
    s.startsWith("https://") ||
    s.startsWith("http://") ||
    s.startsWith("mailto:") ||
    s.startsWith("tel:")
  ) {
    return s;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Theme-bound styles
// ---------------------------------------------------------------------------

const sectionTitleStyle = {
  color: "var(--cms-color-text, #0f172a)",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

const introStyle = {
  color: "var(--cms-color-text, #0f172a)",
  opacity: 0.75,
  fontFamily: "var(--cms-font-body, 'Heebo', sans-serif)",
};

const cardStyle = {
  borderColor: "var(--cms-color-border, #e2e8f0)",
  backgroundColor: "var(--cms-color-surface, #ffffff)",
};

const cardTitleStyle = {
  color: "var(--cms-color-text, #0f172a)",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};

const cardTextStyle = {
  color: "var(--cms-color-text, #0f172a)",
  opacity: 0.8,
  fontFamily: "var(--cms-font-body, 'Heebo', sans-serif)",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Container-responsive grid helpers
// ---------------------------------------------------------------------------

/**
 * Returns the minimum card width (CSS value) for a given column count.
 *
 * Used with `repeat(auto-fill, minmax(min(W, 100%), 1fr))` to produce a grid
 * that reflows based on the **container width** rather than the viewport width.
 *
 * Why not use `md:grid-cols-2 lg:grid-cols-3`?
 * Tailwind responsive prefixes react to the *viewport* width.  In the visual
 * editor the viewport is always desktop-wide, so viewport-based classes always
 * show the maximum column count regardless of the selected breakpoint.
 * Container-responsive auto-fill solves both the editor preview and the public
 * renderer in one shot:
 *   - editor mobile frame (~390 px) → 1 column
 *   - editor tablet frame (~820 px) → 2–3 columns
 *   - public preview mobile copy   → 1 column ✅
 *   - public preview tablet copy   → 2 columns ✅
 *   - public preview desktop copy  → target column count ✅
 *
 * Derivation of widths (assumes 24 px gap, ~960 px desktop container):
 *   columns 2 → 340 px  (2 fit at ≥ 704 px; 1 below)
 *   columns 3 → 280 px  (3 fit at ≥ 888 px; 2 at 584–887 px; 1 below)
 *   columns 4 → 200 px  (4 fit at ≥ 872 px; 3 at 648–871 px; 1 below ~424 px)
 */
const MIN_CARD_WIDTH: Record<2 | 3 | 4, string> = {
  2: "340px",
  3: "280px",
  4: "200px",
};

/**
 * CardsWidget — public renderer for the `cards` atomic widget.
 *
 * Renders an optional section title + intro, followed by a responsive CSS Grid
 * of cards.  Each card can have an image, title, body text, and an optional
 * link button.
 *
 * Responsiveness is implemented via `repeat(auto-fill, minmax(W, 1fr))`
 * which reacts to the **container** width rather than the viewport width.
 * This means the cards reflow correctly in both the editor canvas at any
 * selected breakpoint and the public three-copy responsive renderer.
 *
 * - RTL-aware via `dir="rtl"` on the root element.
 * - No client-side JS.
 * - No RGL.
 * - No Content Engine connection (static/manual cards only).
 * - `imageUrl` is rendered directly; `mediaAssetId` is deferred to Phase 6AM+.
 */
export function CardsWidget({ props }: { props: CardsWidgetProps }) {
  const { title, intro, items = [] } = props;

  // Clamp columns to 2–4; default to 3.
  const cols =
    props.columns === 2 || props.columns === 3 || props.columns === 4
      ? props.columns
      : 3;

  const minCardWidth = MIN_CARD_WIDTH[cols];

  // Filter out items that have no title.
  const validItems = items.filter((item) => item.title?.trim());

  const hasHeader = title?.trim() || intro?.trim();

  return (
    <div dir="rtl" className="w-full">
      {/* Section title / intro */}
      {hasHeader ? (
        <div className="mb-8">
          {title?.trim() ? (
            <h2
              className="mb-2 text-2xl font-bold leading-tight"
              style={sectionTitleStyle}
            >
              {title.trim()}
            </h2>
          ) : null}
          {intro?.trim() ? (
            <p className="text-base leading-relaxed" style={introStyle}>
              {intro.trim()}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Cards grid — container-responsive via auto-fill */}
      {validItems.length > 0 ? (
        <div
          className="grid gap-6"
          style={{
            gridTemplateColumns: `repeat(auto-fill, minmax(min(${minCardWidth}, 100%), 1fr))`,
          }}
        >
          {validItems.map((item, idx) => {
            const href = safeCardHref(item.href);
            const imageSrc = item.imageUrl?.trim();

            return (
              <article
                key={idx}
                className="flex flex-col overflow-hidden rounded-xl border"
                style={cardStyle}
              >
                {/* Optional image */}
                {imageSrc ? (
                  <div className="aspect-video overflow-hidden bg-gray-100">
                    <img
                      src={imageSrc}
                      alt={item.title.trim()}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}

                <div className="flex flex-1 flex-col gap-2 p-4">
                  {/* Card title */}
                  <h3
                    className="text-base font-bold leading-snug"
                    style={cardTitleStyle}
                  >
                    {item.title.trim()}
                  </h3>

                  {/* Optional card body text */}
                  {item.text?.trim() ? (
                    <p className="text-sm leading-relaxed" style={cardTextStyle}>
                      {item.text.trim()}
                    </p>
                  ) : null}

                  {/* Optional CTA link */}
                  {href ? (
                    <div className="mt-auto pt-3">
                      <a
                        href={href}
                        className="cms-themed-button inline-block px-4 py-1.5 text-sm font-medium"
                      >
                        {item.linkLabel?.trim() || defaults.cardsItemLinkLabel}
                      </a>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
