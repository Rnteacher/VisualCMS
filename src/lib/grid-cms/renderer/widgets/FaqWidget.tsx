/**
 * FaqWidget — public renderer for the `faq` leaf widget (X7O-C).
 *
 * RGL-free, SSR-safe, ZERO client JS. Each Q/A is a native <details>/<summary>
 * (accessible + keyboard-friendly with no client island), mirroring the
 * Accordion public renderer — but the answer is PLAIN TEXT stored directly in
 * props (line breaks preserved via `whitespace-pre-line`; no raw HTML, no nested
 * widgets). `behavior: "single"` uses the native `details name` one-open grouping;
 * `"multiple"` leaves items independent. All questions/answers are SSR-visible.
 */

import type { FaqWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeFaqProps } from "@/lib/grid-cms/faq-utils";

export function FaqWidget({ props }: { props: FaqWidgetProps }) {
  const normalized = normalizeFaqProps(props);
  // Drop entirely-empty items (no question and no answer) from the public output.
  const items = normalized.items.filter(
    (i) => i.question.trim() || i.answer.trim(),
  );
  if (items.length === 0) return null;

  const baseId = `faq-${items[0]?.id ?? "x"}`;
  const groupName = normalized.behavior === "single" ? baseId : undefined;
  const isCards = normalized.style === "cards";

  const detailsClass = isCards
    ? "overflow-hidden rounded-md border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)]"
    : "border-b border-[var(--cms-color-border,#e5e7eb)]";

  return (
    <div data-widget="faq" data-widget-type="faq" dir="rtl" className="flex flex-col gap-2">
      {items.map((item) => (
        <details
          key={item.id}
          id={`${baseId}-item-${item.id}`}
          name={groupName}
          open={item.initiallyOpen === true}
          className={detailsClass}
        >
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[var(--cms-widget-text-color,var(--cms-color-text,#0f172a))]">
            {item.question}
          </summary>
          {item.answer.trim() ? (
            <div className="border-t border-[var(--cms-color-border,#e5e7eb)] px-4 py-3 text-sm leading-6 whitespace-pre-line text-[var(--cms-widget-text-color,var(--cms-color-muted-text,#475569))]">
              {item.answer}
            </div>
          ) : null}
        </details>
      ))}
    </div>
  );
}
