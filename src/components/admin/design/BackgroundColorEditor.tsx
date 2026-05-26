import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type BackgroundColorEditorProps = {
  initialBackgroundColor: string;
};

export function BackgroundColorEditor({
  initialBackgroundColor,
}: BackgroundColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.backgroundColorLabel}
      description={he.admin.design.editBackgroundColorDescription}
      hexLabel={he.admin.design.backgroundColorHexLabel}
      initialColor={initialBackgroundColor}
      invalidLabel={he.admin.design.invalidBackgroundColor}
      note={he.admin.design.backgroundColorAffectsPreview}
      pickerFallbackColor="#f8fafc"
      placeholder="#f8fafc"
      postUrl="/admin/design/theme/background-color"
      requestKey="backgroundColor"
      saveFailedLabel={he.admin.design.backgroundColorSaveFailed}
      saveLabel={he.admin.design.saveBackgroundColor}
      savedLabel={he.admin.design.backgroundColorSaved}
      savingLabel={he.admin.design.savingBackgroundColor}
      title={he.admin.design.editBackgroundColorTitle}
    />
  );
}
