import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";
import { SectionRenderer } from "./SectionRenderer";

export function GridPageRenderer({ layout }: { layout: unknown }) {
  const normalizedLayout = normalizeGridPageLayout(layout);

  if (normalizedLayout.sections.length === 0) {
    return null;
  }

  return (
    <div className="grid-cms-page">
      {normalizedLayout.sections.map((section) => (
        <SectionRenderer key={section.id} section={section} />
      ))}
    </div>
  );
}
