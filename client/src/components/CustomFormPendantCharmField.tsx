import { CUSTOM_PENDANT_CHARM_SCHEMATIC_URL } from "@/lib/customOrderingContent";
import { Check } from "lucide-react";

export type PendantCharmChoice = "" | "yes" | "no";

interface CustomFormPendantCharmFieldProps {
  value: PendantCharmChoice;
  onChange: (value: "yes" | "no") => void;
  /** 按鈕文字用的品項名稱；吊飾商品問的是「中間主墜」而不是「吊飾」 */
  itemLabel?: string;
}

export default function CustomFormPendantCharmField({
  value,
  onChange,
  itemLabel = "吊飾",
}: CustomFormPendantCharmFieldProps) {
  return (
    <div className="custom-form-charm-layout">
      <figure className="custom-form-charm-visual">
        <img
          src={CUSTOM_PENDANT_CHARM_SCHEMATIC_URL}
          alt={`${itemLabel}示意`}
          className="w-full object-contain"
        />
      </figure>
      <div className="custom-form-charm-selection">
      <div className="custom-form-charm-options" role="group" aria-label={`${itemLabel}偏好`}>
        {[
          { id: "yes" as const, label: `要加${itemLabel}` },
          { id: "no" as const, label: `不要${itemLabel}` },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={`px-4 py-4 text-base font-body border transition-colors rounded-md ${
              value === opt.id
                ? "border-sf-accent bg-sf-selected text-sf-ink font-medium"
                : "border-sf-line-strong text-sf-text hover:border-sf-accent/50"
            }`}
          >
            {opt.label}
            {value === opt.id && <Check size={15} strokeWidth={1.4} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="custom-form-charm-note">此為示意圖，實際的款式由店家搭配。</p>
      </div>
    </div>
  );
}
