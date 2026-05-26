import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type TextColorEditorProps = {
  initialTextColor: string;
};

export function TextColorEditor({ initialTextColor }: TextColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.textColorLabel}
      description={he.admin.design.editTextColorDescription}
      hexLabel={he.admin.design.textColorHexLabel}
      initialColor={initialTextColor}
      invalidLabel={he.admin.design.invalidTextColor}
      note={he.admin.design.textColorAffectsPreview}
      pickerFallbackColor="#0f172a"
      placeholder="#0f172a"
      postUrl="/admin/design/theme/text-color"
      requestKey="textColor"
      saveFailedLabel={he.admin.design.textColorSaveFailed}
      saveLabel={he.admin.design.saveTextColor}
      savedLabel={he.admin.design.textColorSaved}
      savingLabel={he.admin.design.savingTextColor}
      title={he.admin.design.editTextColorTitle}
    />
  );
}
