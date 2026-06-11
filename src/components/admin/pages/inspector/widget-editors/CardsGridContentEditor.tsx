"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  CardsGridCard,
  CardsGridCardAspect,
  CardsGridColumns,
  CardsGridGap,
  CardsGridWidgetProps,
  GridSection,
} from "@/lib/grid-cms/schema";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  CARDS_GRID_CARD_ASPECTS,
  CARDS_GRID_COLUMNS,
  CARDS_GRID_GAPS,
  MAX_CARDS_GRID_CARDS,
  addCardsGridCard,
  duplicateCardsGridCard,
  normalizeCardsGridProps,
  removeCardsGridCard,
  renameCardsGridCard,
  reorderCardsGridCards,
  linkCardsGridCardToSource,
  setCardsGridCardAspect,
  setCardsGridCardComponent,
  setCardsGridColumns,
  setCardsGridGap,
} from "@/lib/grid-cms/cardsgrid-widgets";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const cardsGridT = he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid;
const linkedT = cardsGridT.linkedCard;

type InsertableCard = {
  id: string;
  name: string;
  status: string;
  category: string;
  version: number;
};

type Props = {
  props: CardsGridWidgetProps;
  onChange: (next: Partial<CardsGridWidgetProps>) => void;
  widgetId: string;
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
  /** Resolved reusable components, for showing linked-card source names. */
  reusableComponents?: ReusableComponentMap;
  /** Host reusable-component id (excluded from the picker; cycle-check root). */
  hostComponentId?: string;
  /**
   * Live-resolves a linked Card source into the editor preview map (X7N-F), so a
   * newly-picked source renders immediately without a save + reload.
   */
  onResolveSource?: (componentId: string) => void;
  /**
   * X7N-H: creates a Card source for a slot and returns its id. Called with no
   * `layout` for an empty slot (Part F) and with the local card's `layout` for
   * legacy-local → source conversion (Part G).
   */
  onCreateSource?: (input?: {
    layout?: GridSection[];
    name?: string;
  }) => Promise<{ ok: true; componentId: string } | { ok: false }>;
};

export function CardsGridContentEditor({
  props,
  onChange,
  widgetId,
  onEnterNestedPanelEdit,
  reusableComponents,
  hostComponentId,
  onResolveSource,
  onCreateSource,
}: Props) {
  const normalized = normalizeCardsGridProps(props);
  const cards = normalized.cards;
  const atMax = cards.length >= MAX_CARDS_GRID_CARDS;
  const onlyOne = cards.length <= 1;

  // X7N-H: in-flight create-source per card + last-failed card id.
  const [creatingCardId, setCreatingCardId] = useState<string | null>(null);
  const [createErrorCardId, setCreateErrorCardId] = useState<string | null>(null);

  // Creates a Card source for `card`, then links the slot to it. For a legacy
  // local card the local sections are sent as the source layout; the slot is only
  // switched to linkedCard AFTER the source exists (non-destructive — on failure
  // the local card is left untouched).
  async function handleCreateSource(card: CardsGridCard) {
    if (!onCreateSource || creatingCardId) return;
    setCreatingCardId(card.id);
    setCreateErrorCardId(null);
    const isLocal = card.mode === "local";
    const result = await onCreateSource(
      isLocal
        ? { layout: card.sections, name: card.title }
        : { name: card.title },
    );
    setCreatingCardId(null);
    if (result.ok) {
      onChange(linkCardsGridCardToSource(normalized, card.id, result.componentId));
      onResolveSource?.(result.componentId);
    } else {
      setCreateErrorCardId(card.id);
    }
  }

  // Lazily-loaded insertable Card sources (shared across cards in this widget).
  const [insertable, setInsertable] = useState<InsertableCard[] | null>(null);
  const [loadState, setLoadState] = useState<"idle" | "loading" | "error">("idle");
  const [pickerCardId, setPickerCardId] = useState<string | null>(null);

  const loadInsertable = useCallback(async () => {
    setLoadState("loading");
    try {
      const url = hostComponentId
        ? `/admin/components/insertable-cards?hostComponentId=${encodeURIComponent(hostComponentId)}`
        : "/admin/components/insertable-cards";
      const response = await fetch(url);
      const result = (await response.json()) as {
        ok?: boolean;
        cards?: InsertableCard[];
      };
      if (!response.ok || !result.ok || !Array.isArray(result.cards)) {
        setLoadState("error");
        return;
      }
      setInsertable(result.cards);
      setLoadState("idle");
    } catch {
      setLoadState("error");
    }
  }, [hostComponentId]);

  const openPicker = useCallback(
    (cardId: string) => {
      setPickerCardId(cardId);
      if (insertable === null) void loadInsertable();
    },
    [insertable, loadInsertable],
  );

  // X7N-F: resolve any linked card whose source is not yet in the editor preview
  // map (newly-picked or not-yet-seeded). The resolver is a no-op once a source
  // is present, so this is safe to re-run as the map grows.
  const unresolvedLinkedIds = cards
    .filter((c) => c.mode === "linkedCard" && c.componentId && !reusableComponents?.[c.componentId])
    .map((c) => c.componentId as string)
    .join(",");
  useEffect(() => {
    if (!onResolveSource || !unresolvedLinkedIds) return;
    for (const id of unresolvedLinkedIds.split(",")) onResolveSource(id);
  }, [onResolveSource, unresolvedLinkedIds]);

  const returnTo =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "";

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{cardsGridT.description}</p>

      <div className="grid grid-cols-1 gap-2">
        <Field label={cardsGridT.columnsLabel}>
          <select
            value={normalized.columns ?? 3}
            onChange={(e) =>
              onChange(
                setCardsGridColumns(
                  normalized,
                  Number(e.target.value) as CardsGridColumns,
                ),
              )
            }
            className={inputClass}
          >
            {CARDS_GRID_COLUMNS.map((columns) => (
              <option key={columns} value={columns}>
                {columns}
              </option>
            ))}
          </select>
        </Field>

        <Field label={cardsGridT.gapLabel}>
          <select
            value={normalized.gap ?? "md"}
            onChange={(e) =>
              onChange(setCardsGridGap(normalized, e.target.value as CardsGridGap))
            }
            className={inputClass}
          >
            {CARDS_GRID_GAPS.map((gap) => (
              <option key={gap} value={gap}>
                {cardsGridT.gapOptions[gap]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={cardsGridT.cardAspectLabel}>
          <select
            value={normalized.cardAspect ?? "auto"}
            onChange={(e) =>
              onChange(
                setCardsGridCardAspect(
                  normalized,
                  e.target.value as CardsGridCardAspect,
                ),
              )
            }
            className={inputClass}
          >
            {CARDS_GRID_CARD_ASPECTS.map((aspect) => (
              <option key={aspect} value={aspect}>
                {cardsGridT.cardAspectOptions[aspect]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">
          {cardsGridT.cardsLabel}
        </p>
        <p className="rounded-md border border-indigo-100 bg-indigo-50/60 px-2 py-1.5 text-[11px] leading-4 text-indigo-700">
          {linkedT.sourceIntro}
        </p>
        {cards.map((card, index) => {
          const isLinked = card.mode === "linkedCard";
          const linkedSource = card.componentId
            ? reusableComponents?.[card.componentId]
            : undefined;
          return (
            <div
              key={card.id}
              className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
            >
              <Field label={`${cardsGridT.cardTitleLabel} ${index + 1}`}>
                <input
                  type="text"
                  value={card.title ?? ""}
                  onChange={(e) =>
                    onChange(renameCardsGridCard(normalized, card.id, e.target.value))
                  }
                  className={inputClass}
                />
              </Field>

              {isLinked ? (
                <div className="grid gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {linkedT.sourceBadge}
                    </span>
                  </div>
                  <p className="text-[10.5px] leading-4 text-zinc-400">
                    {linkedT.sealedNote}
                  </p>
                  {card.componentId ? (
                    <>
                      <p className="text-[11px] text-zinc-700">
                        {linkedT.selectedSourcePrefix}{" "}
                        <span className="font-semibold">
                          {linkedSource?.name ?? card.componentId}
                        </span>
                        {linkedSource ? (
                          <span className="text-zinc-400">
                            {" "}
                            ({linkedT.statusLabel}: {linkedSource.status})
                          </span>
                        ) : null}
                      </p>
                      {!linkedSource ? (
                        <p className="text-[10.5px] leading-4 text-amber-600">
                          {linkedT.unresolvedSource}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] text-amber-600">
                        {linkedT.noSourceSelected}
                      </p>
                      <p className="text-[10.5px] leading-4 text-zinc-400">
                        {linkedT.createSourceHint}
                      </p>
                    </>
                  )}

                  {pickerCardId === card.id ? (
                    <div className="grid gap-1">
                      {loadState === "loading" ? (
                        <p className="text-[11px] text-zinc-400">{linkedT.loading}</p>
                      ) : loadState === "error" ? (
                        <p className="text-[11px] text-red-600">{linkedT.loadError}</p>
                      ) : insertable && insertable.length === 0 ? (
                        <div className="grid gap-0.5">
                          <p className="text-[11px] text-zinc-400">
                            {linkedT.noInsertable}
                          </p>
                          <p className="text-[10.5px] leading-4 text-zinc-400">
                            {linkedT.noInsertableHint}
                          </p>
                        </div>
                      ) : (
                        <select
                          value={card.componentId ?? ""}
                          onChange={(e) => {
                            const value = e.target.value || null;
                            onChange(
                              setCardsGridCardComponent(normalized, card.id, value),
                            );
                            // X7N-F: resolve immediately so the host preview
                            // renders the linked source without save + reload.
                            if (value) onResolveSource?.(value);
                            setPickerCardId(null);
                          }}
                          className={inputClass}
                        >
                          <option value="">{linkedT.chooseSource}</option>
                          {(insertable ?? []).map((source) => (
                            <option key={source.id} value={source.id}>
                              {source.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => openPicker(card.id)}
                      className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      {card.componentId ? linkedT.changeSource : linkedT.chooseSource}
                    </button>
                    {!card.componentId && onCreateSource ? (
                      <button
                        type="button"
                        onClick={() => void handleCreateSource(card)}
                        disabled={creatingCardId === card.id}
                        className="rounded border border-indigo-300 bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {creatingCardId === card.id
                          ? linkedT.creatingSource
                          : linkedT.createSourceAction}
                      </button>
                    ) : null}
                    {card.componentId ? (
                      <a
                        href={`/admin/components/${encodeURIComponent(card.componentId)}?returnTo=${encodeURIComponent(returnTo)}`}
                        className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                      >
                        {linkedT.openSource}
                      </a>
                    ) : null}
                  </div>
                  {createErrorCardId === card.id ? (
                    <p className="text-[10.5px] leading-4 text-red-600">
                      {linkedT.createSourceError}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="grid gap-1.5 rounded-md border border-amber-200 bg-amber-50/70 px-2 py-1.5">
                  <span className="inline-flex w-fit items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    {linkedT.legacyLocalBadge}
                  </span>
                  <p className="text-[11px] leading-4 text-amber-800">
                    {linkedT.legacyLocalNote}
                  </p>
                  {onCreateSource ? (
                    <>
                      <p className="text-[10.5px] leading-4 text-amber-700">
                        {linkedT.createFromLocalNote}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCreateSource(card)}
                        disabled={creatingCardId === card.id}
                        className="w-fit rounded border border-amber-400 bg-white px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {creatingCardId === card.id
                          ? linkedT.creatingSource
                          : linkedT.createFromLocalAction}
                      </button>
                      {createErrorCardId === card.id ? (
                        <p className="text-[10.5px] leading-4 text-red-600">
                          {linkedT.createSourceError}
                        </p>
                      ) : null}
                    </>
                  ) : null}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {!isLinked ? (
                  <button
                    type="button"
                    onClick={() => onEnterNestedPanelEdit?.(widgetId, card.id)}
                    className="rounded border border-indigo-300 bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                  >
                    {cardsGridT.editContent}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onChange(duplicateCardsGridCard(normalized, card.id))}
                  disabled={atMax}
                  className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cardsGridT.duplicateCard}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange(reorderCardsGridCards(normalized, index, index - 1))
                  }
                  disabled={index === 0}
                  title={cardsGridT.moveUp}
                  aria-label={cardsGridT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  &uarr;
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange(reorderCardsGridCards(normalized, index, index + 1))
                  }
                  disabled={index === cards.length - 1}
                  title={cardsGridT.moveDown}
                  aria-label={cardsGridT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  &darr;
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeCardsGridCard(normalized, card.id))}
                  disabled={onlyOne}
                  className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cardsGridT.deleteCard}
                </button>
              </div>
            </div>
          );
        })}
        {onlyOne ? (
          <p className="text-[11px] text-zinc-400">
            {cardsGridT.cannotDeleteLast}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onChange(addCardsGridCard(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {cardsGridT.addCard}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">
          {cardsGridT.maxCardsReached}
        </p>
      ) : null}
    </div>
  );
}
