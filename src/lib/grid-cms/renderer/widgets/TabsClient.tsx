"use client";

/**
 * TabsClient — public Tabs interactivity island (X7L-B).
 *
 * A small client component that adds the ARIA Tabs behavior (selection +
 * keyboard navigation) over server-rendered panel content. It receives the
 * already-rendered panel nodes as `panelContents` and renders the tablist +
 * tabpanels around them.
 *
 * Progressive enhancement: before hydration (and with JS disabled) ALL panels
 * are visible (stacked), so content is never unreachable. After mount, only the
 * active panel is shown via the `hidden` attribute. This component imports NO
 * editor internals and NO RGL.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";

type TabMeta = { id: string; title: string };

export function TabsClient({
  tabs,
  panelContents,
  defaultActiveId,
  baseId,
  ariaLabel,
  rtl = true,
}: {
  tabs: TabMeta[];
  panelContents: ReactNode[];
  defaultActiveId: string;
  baseId: string;
  ariaLabel: string;
  rtl?: boolean;
}) {
  const initial = tabs.some((t) => t.id === defaultActiveId)
    ? defaultActiveId
    : (tabs[0]?.id ?? "");
  const [activeId, setActiveId] = useState(initial);
  const [mounted, setMounted] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  function focusTab(id: string) {
    setActiveId(id);
    const el = tabRefs.current[id];
    if (el) el.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    // Logical next/prev; inverted for RTL so the arrows feel natural.
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let nextIndex: number | null = null;
    if (event.key === forward) nextIndex = index === last ? 0 : index + 1;
    else if (event.key === backward) nextIndex = index === 0 ? last : index - 1;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = last;
    if (nextIndex !== null) {
      event.preventDefault();
      const target = tabs[nextIndex];
      if (target) focusTab(target.id);
    }
  }

  return (
    <div data-widget="tabs" dir={rtl ? "rtl" : "ltr"}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap gap-1 border-b border-[var(--cms-color-border,#e5e7eb)]"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`-mb-px rounded-t-md border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                selected
                  ? "border-[var(--cms-color-primary,#2563eb)] text-[var(--cms-color-primary,#2563eb)]"
                  : "border-transparent text-[var(--cms-color-muted-text,#64748b)] hover:text-[var(--cms-color-text,#0f172a)]"
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>

      {tabs.map((tab, index) => {
        const selected = tab.id === activeId;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            id={`${baseId}-panel-${tab.id}`}
            aria-labelledby={`${baseId}-tab-${tab.id}`}
            hidden={mounted && !selected}
            tabIndex={0}
            className="pt-4"
          >
            {panelContents[index]}
          </div>
        );
      })}
    </div>
  );
}
