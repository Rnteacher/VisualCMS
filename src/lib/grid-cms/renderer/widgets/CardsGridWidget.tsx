import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { CardsGridCard, CardsGridWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeCardsGridProps } from "@/lib/grid-cms/cardsgrid-widgets";
import { SectionRenderer } from "../SectionRenderer";

const GAP_CLASS: Record<NonNullable<CardsGridWidgetProps["gap"]>, string> = {
  sm: "gap-3",
  md: "gap-5",
  lg: "gap-8",
};

const DESKTOP_COL_CLASS: Record<
  NonNullable<CardsGridWidgetProps["columns"]>,
  string
> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

/**
 * Renders the inner content of a single card.
 *
 * - Local cards render their nested `sections` via `SectionRenderer` (X7N-C).
 * - Linked cards (X7N-E) resolve the referenced published `category: "card"`
 *   source from `reusableComponents` and render its layout sealed into the slot.
 *   Missing / unpublished / archived sources (absent from the resolved map)
 *   render nothing — a safe empty slot, never a throw and never an unbounded
 *   recursion. Nested sections render at `depth + 1` so a Card source can never
 *   recurse into another linked unit.
 */
function CardSlotContent({
  card,
  mediaAssets,
  reusableComponents,
  equal,
  depth,
}: {
  card: CardsGridCard;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  equal: boolean;
  depth: number;
}) {
  if (card.mode === "linkedCard") {
    const source = card.componentId
      ? reusableComponents?.[card.componentId]
      : undefined;
    if (!source) return null;
    return (
      <div className={equal ? "flex h-full flex-col" : undefined}>
        {source.layoutJson.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents ?? {}}
            depth={depth + 1}
          />
        ))}
      </div>
    );
  }

  if (card.sections.length === 0) return null;
  return (
    <div className={equal ? "flex h-full flex-col" : undefined}>
      {card.sections.map((section) => (
        <SectionRenderer
          key={section.id}
          section={section}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents ?? {}}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

export function CardsGridWidget({
  props,
  mediaAssets,
  reusableComponents,
  depth = 0,
}: {
  props: CardsGridWidgetProps;
  mediaAssets?: MediaAssetMap;
  /** Resolved reusable components (needed for linkedCard slots, X7N-E). */
  reusableComponents?: ReusableComponentMap;
  /** Structural recursion guard (0 at the host page level). */
  depth?: number;
}) {
  const normalized = normalizeCardsGridProps(props);
  const gapClass = GAP_CLASS[normalized.gap ?? "md"];
  const desktopCols = DESKTOP_COL_CLASS[normalized.columns ?? 3];
  const equal = normalized.cardAspect === "equal";

  return (
    <div data-widget="cardsGrid" dir="rtl" className="w-full">
      <div className={`grid grid-cols-1 md:grid-cols-2 ${desktopCols} ${gapClass}`}>
        {normalized.cards.map((card) => (
          <article
            key={card.id}
            data-card-mode={card.mode ?? "local"}
            className={`overflow-hidden rounded-lg border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)] shadow-sm ${
              equal ? "h-full" : ""
            }`}
          >
            <CardSlotContent
              card={card}
              mediaAssets={mediaAssets}
              reusableComponents={reusableComponents}
              equal={equal}
              depth={depth}
            />
          </article>
        ))}
      </div>
    </div>
  );
}
