import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type BorderColorEditorProps = {
  initialBorderColor: string;
};

export function BorderColorEditor({
  initialBorderColor,
}: BorderColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.borderColorLabel}
      description={he.admin.design.editBorderColorDescription}
      hexLabel={he.admin.design.borderColorHexLabel}
      initialColor={initialBorderColor}
      invalidLabel={he.admin.design.invalidBorderColor}
      note={he.admin.design.borderColorAffectsPreview}
      pickerFallbackColor="#cbd5e1"
      placeholder="#cbd5e1"
      postUrl="/admin/design/theme/border-color"
      requestKey="borderColor"
      saveFailedLabel={he.admin.design.borderColorSaveFailed}
      saveLabel={he.admin.design.saveBorderColor}
      savedLabel={he.admin.design.borderColorSaved}
      savingLabel={he.admin.design.savingBorderColor}
      title={he.admin.design.editBorderColorTitle}
    />
  );
}
