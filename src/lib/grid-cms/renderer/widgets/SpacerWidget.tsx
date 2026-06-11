/**
 * Public Spacer renderer (X7K-Fix).
 *
 * The Spacer is frame-size-driven: it renders a neutral, non-focusable block
 * that fills the height of its grid cell. The vertical space comes from the
 * placement rowSpan applied to the surrounding grid cell (see SectionRenderer /
 * ComponentSectionRenderer), NOT from any stored size token. There is no label
 * and no size text in public output, and the public path does not depend on RGL.
 *
 * No props are read here — a legacy saved size token (from older spacers) is
 * ignored entirely and does not influence the rendered height. The component
 * deliberately takes no parameters.
 */
export function SpacerWidget() {
  return <div aria-hidden="true" className="h-full w-full" />;
}
