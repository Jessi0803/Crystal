export const CUSTOM_DESIGN_STYLE_OPTIONS = [
  { id: "understated", label: "低調耐看", image: "/images/form-styles/understated-7232409.jpg" },
  { id: "gentle", label: "溫柔", image: "/images/form-styles/gentle-16085366.jpg" },
  { id: "bold", label: "個性", image: "/images/form-styles/bold-7676886.jpg" },
  { id: "clear", label: "清透", image: "/images/form-styles/clear-3054292.jpg" },
  { id: "ornate", label: "華麗", image: "/images/form-styles/ornate-36299798.jpg" },
  { id: "designer", label: "沒有想法，交給設計師" },
] as const;

export type CustomDesignStyleId =
  (typeof CUSTOM_DESIGN_STYLE_OPTIONS)[number]["id"];
export type CustomDesignStyleChoice = "" | CustomDesignStyleId;

const DESIGN_STYLE_LABELS: Record<CustomDesignStyleId, string> =
  CUSTOM_DESIGN_STYLE_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.id] = opt.label;
      return acc;
    },
    {} as Record<CustomDesignStyleId, string>
  );

export function formatCustomDesignStyleNote(
  value: CustomDesignStyleChoice
): string {
  if (!value) return "（未填）";
  return DESIGN_STYLE_LABELS[value];
}

interface CustomFormDesignStyleFieldProps {
  value: CustomDesignStyleChoice;
  onChange: (value: CustomDesignStyleId) => void;
}

export default function CustomFormDesignStyleField({
  value,
  onChange,
}: CustomFormDesignStyleFieldProps) {
  return (
    <div className="custom-form-style-options grid grid-cols-2 sm:grid-cols-3 gap-3">
      {CUSTOM_DESIGN_STYLE_OPTIONS.map(opt => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
          className={`custom-form-style-option ${"image" in opt ? "has-image" : ""} px-4 py-3.5 text-sm font-body border transition-colors rounded-md ${
            opt.id === "designer" ? "col-span-2 sm:col-span-3" : ""
          } ${
            value === opt.id
              ? "border-sf-accent bg-sf-selected text-sf-ink font-medium"
              : "border-sf-line-strong text-sf-text hover:border-sf-accent/50"
          }`}
        >
          {"image" in opt && <img src={opt.image} alt="" aria-hidden="true" loading="lazy" />}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}
