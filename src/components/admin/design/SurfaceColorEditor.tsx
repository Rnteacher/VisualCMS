import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type SurfaceColorEditorProps = {
  initialSurfaceColor: string;
};

export function SurfaceColorEditor({
  initialSurfaceColor,
}: SurfaceColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.surfaceColorLabel}
      description={he.admin.design.editSurfaceColorDescription}
      hexLabel={he.admin.design.surfaceColorHexLabel}
      initialColor={initialSurfaceColor}
      invalidLabel={he.admin.design.invalidSurfaceColor}
      note={he.admin.design.surfaceColorAffectsPreview}
      pickerFallbackColor="#ffffff"
      placeholder="#ffffff"
      postUrl="/admin/design/theme/surface-color"
      requestKey="surfaceColor"
      saveFailedLabel={he.admin.design.surfaceColorSaveFailed}
      saveLabel={he.admin.design.saveSurfaceColor}
      savedLabel={he.admin.design.surfaceColorSaved}
      savingLabel={he.admin.design.savingSurfaceColor}
      title={he.admin.design.editSurfaceColorTitle}
    />
  );
}
