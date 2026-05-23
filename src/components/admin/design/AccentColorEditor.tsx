import { ColorTokenEditor } from "@/components/admin/design/ColorTokenEditor";
import { he } from "@/lib/i18n/he";

type AccentColorEditorProps = {
  initialAccentColor: string;
};

export function AccentColorEditor({
  initialAccentColor,
}: AccentColorEditorProps) {
  return (
    <ColorTokenEditor
      colorLabel={he.admin.design.accentColorLabel}
      description={he.admin.design.editAccentColorDescription}
      hexLabel={he.admin.design.accentColorHexLabel}
      initialColor={initialAccentColor}
      invalidLabel={he.admin.design.invalidAccentColor}
      note={he.admin.design.accentColorAffectsPreview}
      pickerFallbackColor="#f97316"
      placeholder="#f97316"
      postUrl="/admin/design/theme/accent-color"
      requestKey="accentColor"
      saveFailedLabel={he.admin.design.accentColorSaveFailed}
      saveLabel={he.admin.design.saveAccentColor}
      savedLabel={he.admin.design.accentColorSaved}
      savingLabel={he.admin.design.savingAccentColor}
      title={he.admin.design.editAccentColorTitle}
    />
  );
}
