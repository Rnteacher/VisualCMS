import type { DynamicFieldWidgetProps } from "@/lib/grid-cms/schema";

/**
 * DynamicFieldWidget — public renderer component for the `dynamicField` widget.
 *
 * Renders either the server-resolved `value` (injected by the binding resolver)
 * or the author-set `fallbackText` when no resolved value is available.
 *
 * The component is binding-unaware: it always receives a plain props object.
 * Resolution happens upstream in the server-side resolver before this component
 * is called.
 */
export function DynamicFieldWidget({
  props,
}: {
  props: DynamicFieldWidgetProps;
}) {
  const displayText = props.value?.trim() || props.fallbackText?.trim();
  if (!displayText) return null;

  return (
    <p
      className="text-base leading-7"
      style={{
        color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
        fontFamily: "var(--cms-font-body, 'Assistant', sans-serif)",
      }}
    >
      {displayText}
    </p>
  );
}
