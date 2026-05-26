import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type MutedTextColorEditorProps = {
  initialMutedTextColor: string;
};

export function MutedTextColorEditor({
  initialMutedTextColor,
}: MutedTextColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.mutedTextColorLabel}
      description={he.admin.design.editMutedTextColorDescription}
      hexLabel={he.admin.design.mutedTextColorHexLabel}
      initialColor={initialMutedTextColor}
      invalidLabel={he.admin.design.invalidMutedTextColor}
      note={he.admin.design.mutedTextColorAffectsPreview}
      pickerFallbackColor="#64748b"
      placeholder="#64748b"
      postUrl="/admin/design/theme/muted-text-color"
      requestKey="mutedTextColor"
      saveFailedLabel={he.admin.design.mutedTextColorSaveFailed}
      saveLabel={he.admin.design.saveMutedTextColor}
      savedLabel={he.admin.design.mutedTextColorSaved}
      savingLabel={he.admin.design.savingMutedTextColor}
      title={he.admin.design.editMutedTextColorTitle}
    />
  );
}
