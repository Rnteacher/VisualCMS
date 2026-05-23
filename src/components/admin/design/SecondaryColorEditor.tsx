import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type SecondaryColorEditorProps = {
  initialSecondaryColor: string;
};

export function SecondaryColorEditor({
  initialSecondaryColor,
}: SecondaryColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.secondaryColorLabel}
      description={he.admin.design.editSecondaryColorDescription}
      hexLabel={he.admin.design.secondaryColorHexLabel}
      initialColor={initialSecondaryColor}
      invalidLabel={he.admin.design.invalidSecondaryColor}
      note={he.admin.design.secondaryColorAffectsPreview}
      pickerFallbackColor="#0f766e"
      placeholder="#0f766e"
      postUrl="/admin/design/theme/secondary-color"
      requestKey="secondaryColor"
      saveFailedLabel={he.admin.design.secondaryColorSaveFailed}
      saveLabel={he.admin.design.saveSecondaryColor}
      savedLabel={he.admin.design.secondaryColorSaved}
      savingLabel={he.admin.design.savingSecondaryColor}
      title={he.admin.design.editSecondaryColorTitle}
    />
  );
}
