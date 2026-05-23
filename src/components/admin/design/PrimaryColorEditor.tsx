import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type PrimaryColorEditorProps = {
  initialPrimaryColor: string;
};

export function PrimaryColorEditor({
  initialPrimaryColor,
}: PrimaryColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.primaryColorLabel}
      description={he.admin.design.editPrimaryColorDescription}
      hexLabel={he.admin.design.primaryColorHexLabel}
      initialColor={initialPrimaryColor}
      invalidLabel={he.admin.design.invalidPrimaryColor}
      note={he.admin.design.primaryColorAffectsPreview}
      pickerFallbackColor="#2563eb"
      placeholder="#2563eb"
      postUrl="/admin/design/theme/primary-color"
      requestKey="primaryColor"
      saveFailedLabel={he.admin.design.primaryColorSaveFailed}
      saveLabel={he.admin.design.savePrimaryColor}
      savedLabel={he.admin.design.primaryColorSaved}
      savingLabel={he.admin.design.savingPrimaryColor}
      title={he.admin.design.editPrimaryColorTitle}
    />
  );
}
