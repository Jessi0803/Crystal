// 椛 · LaFleur — 生命靈數 × 水晶飾品報名表單
import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import CustomFormBraceletPreferenceFields, {
  type CustomFormBraceletPreferences,
  formatCustomBraceletPreferenceLines,
  validateCustomBraceletPreferences,
} from "@/components/CustomFormBraceletPreferenceFields";
import CustomFormDesignStyleField, {
  type CustomDesignStyleChoice,
  formatCustomDesignStyleNote,
} from "@/components/CustomFormDesignStyleField";
import CustomFormFocusField, {
  type CustomFocusChoice,
  formatCustomFocusNote,
  validateCustomFocus,
} from "@/components/CustomFormFocusField";
import CustomFormOrderingIntro from "@/components/CustomFormOrderingIntro";
import {
  CUSTOM_WRIST_SIZE_MAX,
  CUSTOM_WRIST_SIZE_MIN,
  CUSTOM_WRIST_SIZE_STEP,
  isValidCustomWristSize,
} from "@/lib/customOrderingContent";
import {
  CustomFormAccessGate,
  useCustomFormSubmission,
} from "@/lib/customFormSubmission";
import { PENDANT_CENTERPIECE_COPY, type CustomSpec } from "@shared/customSpecs";

interface FormData {
  name: string;
  birthday: string;
  focus: CustomFocusChoice;
  focusStory: string;
  designStyle: CustomDesignStyleChoice;
  wristSize: string;
  fitPreference: CustomFormBraceletPreferences["fitPreference"];
  metalPreference: CustomFormBraceletPreferences["metalPreference"];
  silverTube: CustomFormBraceletPreferences["silverTube"];
  beadFrame: CustomFormBraceletPreferences["beadFrame"];
  claspType: CustomFormBraceletPreferences["claspType"];
  pendantCharm: CustomFormBraceletPreferences["pendantCharm"];
  colorPreference: string;
  specialRequests: string;
  igHandle: string;
}

const EMPTY_FORM: FormData = {
  name: "",
  birthday: "",
  focus: [],
  focusStory: "",
  designStyle: "",
  wristSize: "",
  fitPreference: "",
  metalPreference: "",
  silverTube: "",
  beadFrame: "",
  claspType: "",
  pendantCharm: "",
  colorPreference: "",
  specialRequests: "",
  igHandle: "",
};

function buildNote(form: FormData, spec: CustomSpec): string {
  return [
    "【生命靈數 × 水晶飾品諮詢表單】",
    `規格：${spec.label}`,
    "",
    `姓名：${form.name || "（未填）"}`,
    `西元生日：${form.birthday || "（未填）"}`,
    `這次最想為自己調整的是：${formatCustomFocusNote(form.focus, form.focusStory)}`,
    `喜歡 / 不喜歡的顏色：${form.colorPreference || "無特別指定"}`,
    `希望整體設計：${formatCustomDesignStyleNote(form.designStyle)}`,
    ...(spec.asksWristSize
      ? [`手圍：${form.wristSize ? `${form.wristSize} cm` : "（未填）"}`]
      : spec.fixedNotes.map(note => `規格說明：${note}`)),
    ...formatCustomBraceletPreferenceLines(form, {
      fields: spec.preferenceFields,
      copy: spec.code === "pendant" ? { pendantCharm: PENDANT_CENTERPIECE_COPY } : undefined,
    }),
    `最後想告訴設計師的內容：${form.specialRequests || "無"}`,
    `Instagram 帳號 / LINE ID：${form.igHandle || "（未填）"}`,
  ].join("\n");
}

const ACCENT = "var(--sf-accent)";

export default function CustomFormD() {
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const formSubmission = useCustomFormSubmission(
    "numerology-crystal-deposit-product"
  );
  const spec = formSubmission.spec;
  const asksClasp = spec.preferenceFields.includes("claspType");

  const steps = [
    {
      title: "您的姓名是？",
      subtitle: "請填寫真實姓名，老師將用於生命靈數能量解讀",
      required: true,
      field: (
        <input
          type="text"
          value={form.name}
          onChange={e => setForm({ ...form, name: e.target.value })}
          placeholder="請填寫真實姓名"
          className="w-full border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50"
        />
      ),
    },
    {
      title: "您的西元生日是？",
      subtitle:
        "老師將透過出生年月日計算天賦數、生命數、先天數、星座數，找出缺數並做能量搭配",
      required: true,
      field: (
        <input
          type="text"
          value={form.birthday}
          onChange={e => setForm({ ...form, birthday: e.target.value })}
          placeholder="例如：1995/08/22"
          className="w-full border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50"
        />
      ),
    },
    {
      title: "除了這次搭配的能量主題外，這次最想為自己調整的是？",
      subtitle: "可選擇多個想被照顧到的面向，設計師會綜合挑選適合的水晶",
      required: true,
      field: (
        <CustomFormFocusField
          value={form.focus}
          otherStory={form.focusStory}
          onChange={focus => setForm({ ...form, focus })}
          onOtherStoryChange={focusStory => setForm({ ...form, focusStory })}
          multiple
        />
      ),
    },
    {
      title: "有沒有特別喜歡／不喜歡的顏色？",
      subtitle:
        "例如：喜歡粉色、紫色、透明；不喜歡太深、太亮……沒有特別指定也可以留空",
      required: false,
      field: (
        <textarea
          value={form.colorPreference}
          onChange={e => setForm({ ...form, colorPreference: e.target.value })}
          placeholder="寫下喜歡或不喜歡的顏色，沒有指定可以留空"
          rows={5}
          className="w-full border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50 resize-none leading-relaxed"
        />
      ),
    },
    {
      title: "希望整體設計？",
      subtitle: "選一個最接近你想像的方向",
      required: true,
      field: (
        <CustomFormDesignStyleField
          value={form.designStyle}
          onChange={designStyle => setForm({ ...form, designStyle })}
        />
      ),
    },
    // 只有手鍊要問手圍；項鍊是固定長度、吊飾沒有尺寸
    ...(spec.asksWristSize
      ? [
        {
          title: "手圍",
          subtitle:
            "請用皮尺量淨手圍（cm），可選 13–19 cm，不需要自行加減，我們會幫您調整鬆緊",
          required: true,
          field: (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  value={form.wristSize}
                  onChange={e => setForm({ ...form, wristSize: e.target.value })}
                  placeholder="例如：15.5"
                  step={CUSTOM_WRIST_SIZE_STEP}
                  min={CUSTOM_WRIST_SIZE_MIN}
                  max={CUSTOM_WRIST_SIZE_MAX}
                  className="w-48 border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50"
                />
                <span className="text-sm font-body text-sf-muted">cm</span>
              </div>
              <p className="text-xs font-body text-sf-muted leading-relaxed">
                不知道怎麼量？拿皮尺平貼在想戴的位置，繞一圈的長度就是淨手圍。
              </p>
            </div>
          ),
        },
        ]
      : []),
    {
      title: "配件與佩戴偏好",
      subtitle: spec.preferenceStepSubtitle,
      required: true,
      field: (
        <CustomFormBraceletPreferenceFields
          value={form}
          onChange={updates => setForm({ ...form, ...updates })}
          fields={spec.preferenceFields}
          copy={spec.code === "pendant" ? { pendantCharm: PENDANT_CENTERPIECE_COPY } : undefined}
        />
      ),
    },
    {
      title: "最後，有沒有什麼想告訴設計師的？",
      subtitle:
        "自由填寫。可以補充喜歡／不喜歡的飾品、過敏材質、紀念意義，或其他想讓設計師知道的內容。",
      required: false,
      field: (
        <textarea
          value={form.specialRequests}
          onChange={e => setForm({ ...form, specialRequests: e.target.value })}
          placeholder="例如：不喜歡太華麗、容易過敏不要某種材質、想放入某個紀念意義……"
          rows={7}
          className="w-full border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50 resize-none leading-relaxed"
        />
      ),
    },
    {
      title: "完成！付完訂金後記得加入 LINE",
      subtitle: "",
      required: true,
      field: (
        <div className="space-y-6">
          <div
            className="p-5 rounded-md"
            style={{
              backgroundColor: "oklch(0.97 0.03 145)",
              border: "1px solid oklch(0.85 0.06 145)",
            }}
          >
            <p className="text-sm font-body text-sf-ink leading-relaxed mb-4">
              付完訂金後，請加入官方 LINE 並傳送
              <br />
              <strong>「訂單編號 ＋ 姓名」</strong>，<br />
              設計師才能將客製化水晶的<strong>初版及成品圖</strong>傳送給您！
            </p>
            <a
              href="https://line.me/R/ti/p/@011tymeh"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-body text-white rounded-full transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#06C755" }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.630 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.630 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
              </svg>
              加入官方 LINE
            </a>
          </div>
          <div>
            <label
              htmlFor="custom-contact-handle"
              className="block text-xs font-body text-sf-muted mb-1.5"
            >
              Instagram 帳號 / LINE ID <span className="text-red-400">*</span>
            </label>
            <input
              id="custom-contact-handle"
              type="text"
              required
              value={form.igHandle}
              onChange={e => setForm({ ...form, igHandle: e.target.value })}
              placeholder="例如：@your_ig_handle 或 LINE ID"
              className="w-full border border-sf-line-strong px-4 py-3 text-sm font-body focus:outline-none focus:border-sf-accent/50"
            />
            <p className="mt-1.5 text-xs font-body text-sf-muted">
              請填寫 IG 帳號；若沒有 IG，請填寫 LINE ID
            </p>
          </div>
        </div>
      ),
    },
  ];

  const validateForm = () => {
    if (!form.name.trim()) {
      toast.error("請填寫姓名");
      return false;
    }
    if (!form.birthday.trim()) {
      toast.error("請填寫西元生日");
      return false;
    }
    const focusError = validateCustomFocus(
      form.focus,
      form.focusStory,
      "除了這次搭配的能量主題外，這次最想為自己調整的面向"
    );
    if (focusError) {
      toast.error(focusError);
      return false;
    }
    if (!form.designStyle) {
      toast.error("請選擇希望整體設計");
      return false;
    }
    if (spec.asksWristSize) {
      if (!form.wristSize) {
        toast.error("請填寫手圍尺寸");
        return false;
      }
      if (!isValidCustomWristSize(form.wristSize)) {
        toast.error("手圍尺寸請輸入 13 至 19 cm（以 0.5 cm 為單位）");
        return false;
      }
    }
    const preferenceError = validateCustomBraceletPreferences(form, {
      fields: spec.preferenceFields,
      copy: spec.code === "pendant" ? { pendantCharm: PENDANT_CENTERPIECE_COPY } : undefined,
    });
    if (preferenceError) {
      toast.error(preferenceError);
      return false;
    }
    if (!form.igHandle.trim()) {
      toast.error("請填寫 IG 帳號；若沒有 IG，請填寫 LINE ID");
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    const customConsultationNote = buildNote(form, spec);
    try {
      await formSubmission.submitCustomNote(customConsultationNote);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "客製需求送出失敗，請稍後再試"
      );
    }
  };

  return (
    <div className="custom-form-page min-h-screen bg-sf-cream page-enter">
      {/* Header */}
      <div className="border-b border-sf-line bg-white">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/custom">
            <button className="flex items-center gap-1.5 text-sm font-body text-sf-muted hover:text-sf-ink transition-colors">
              <ArrowLeft className="w-4 h-4" />
              返回
            </button>
          </Link>
          <div>
            <p className="text-[0.6rem] tracking-[0.2em] text-sf-muted uppercase">
              生命靈數 × 水晶{spec.label}
            </p>
            <p className="text-sm font-body font-medium text-sf-ink">
              報名表單
            </p>
          </div>
        </div>
      </div>

      <CustomFormAccessGate
        merchantTradeNo={formSubmission.merchantTradeNo}
        isLoading={formSubmission.isLoading}
        isError={formSubmission.isError}
        canFillForm={formSubmission.canFillForm}
        hasExistingNote={formSubmission.hasExistingNote}
        existingNote={formSubmission.existingNote}
        allowRewrite={formSubmission.allowRewrite}
      >
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="space-y-5 mb-8">
            <CustomFormOrderingIntro
            itemLabel={spec.label}
            fixedNotes={spec.fixedNotes}
            formStepDescription={spec.formStepDescription}
            showClaspRules={asksClasp}
          />
            {steps.map((item, index) => (
              <section
                key={item.title}
                className="bg-white border border-sf-line rounded-md p-6 sm:p-8"
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <h2
                    className="text-lg font-medium text-sf-ink"
                    style={{ fontFamily: "'Noto Sans TC', sans-serif" }}
                  >
                    {index + 1}. {item.title}
                  </h2>
                  {!item.required &&
                    item.title !== "完成！付完訂金後記得加入 LINE" && (
                      <span className="shrink-0 text-xs font-body text-sf-muted">
                        選填
                      </span>
                    )}
                </div>
                {item.subtitle && (
                  <p className="text-sm text-sf-muted mb-6 font-body leading-relaxed">
                    {item.subtitle}
                  </p>
                )}
                {item.field}
              </section>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <Link href="/custom">
              <button
                type="button"
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-body text-sf-muted hover:text-sf-ink border border-sf-line-strong hover:border-sf-accent/50 transition-colors rounded-full"
              >
                <ArrowLeft className="w-4 h-4" />
                返回方案頁
              </button>
            </Link>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={formSubmission.isSubmitting}
              className="flex items-center gap-2 px-8 py-2.5 text-sm font-body text-white transition-opacity hover:opacity-90 rounded-full"
              style={{ backgroundColor: ACCENT }}
            >
              <Check className="w-4 h-4" />
              {formSubmission.isSubmitting ? "送出中..." : "送出客製需求"}
            </button>
          </div>
        </div>
      </CustomFormAccessGate>
    </div>
  );
}
