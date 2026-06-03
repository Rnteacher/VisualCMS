export type LinkedComponentPreviewVariant = {
  heading: "generic" | "hero" | "heading";
  block: "generic" | "image" | "cards";
  showButtonPill: boolean;
};

export function getLinkedComponentPreviewVariant(
  firstWidgetTypes?: readonly string[],
): LinkedComponentPreviewVariant {
  const types = new Set(firstWidgetTypes ?? []);

  return {
    heading: types.has("hero") ? "hero" : types.has("heading") ? "heading" : "generic",
    block: types.has("image") ? "image" : types.has("cards") ? "cards" : "generic",
    showButtonPill: types.has("button") || types.has("cta"),
  };
}
