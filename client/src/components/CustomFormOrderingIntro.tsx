import { CUSTOM_LINE_URL } from "@/lib/customOrderingContent";
import CustomRevisionNotice from "@/components/CustomRevisionNotice";
import { CircleAlert } from "lucide-react";

/**
 * 客製報名表單頂部：訂購流程 + 品項注意事項（與官網 /custom、商品詳情文案一致）
 *
 * 文案預設是手鍊；項鍊與吊飾沒有手圍與扣具，要用 itemLabel 與 formStepDescription 覆寫。
 */
interface CustomFormOrderingIntroProps {
  itemLabel?: string;
  /** 這個規格的固定條件（例如項鍊的 45 公分、僅金飾），商品頁與表單都要顯示 */
  fixedNotes?: string[];
  /** 訂購流程第 2 步要客人提供什麼 */
  formStepDescription?: string;
  showClaspRules?: boolean;
  fullPayment?: boolean;
}

export default function CustomFormOrderingIntro({
  itemLabel = "手鍊",
  fixedNotes = [],
  formStepDescription = "提供手圍、喜歡金飾或銀飾，並確認設計需求",
  showClaspRules = true,
  fullPayment = false,
}: CustomFormOrderingIntroProps) {
  return (
    <>
    <section className="custom-form-reading bg-gradient-to-b from-sf-cream to-white border border-sf-line rounded-md p-6 sm:p-8 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]">
      <p className="text-[0.62rem] tracking-[0.22em] font-body text-brand-blush uppercase mb-1">
        開始填寫前請先閱讀
      </p>
      <h2
        className="text-lg sm:text-xl font-medium text-sf-ink mb-6 leading-snug"
        style={{ fontFamily: "'Noto Sans TC', sans-serif" }}
      >
        訂購流程與{itemLabel}注意事項
      </h2>

      {fixedNotes.length > 0 && (
        <div className="border-b border-sf-line pb-6 mb-6">
          <p className="text-[0.7rem] tracking-[0.14em] font-body text-sf-text mb-3 font-medium">
            本款的固定規格
          </p>
          <ul className="space-y-1.5 text-sm font-body font-light text-sf-text leading-relaxed">
            {fixedNotes.map(note => (
              <li key={note}>・{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="custom-form-reading-layout">
      <div className="custom-form-ordering-steps border-b border-sf-line pb-6 mb-6">
        <p className="text-[0.7rem] tracking-[0.14em] font-body text-sf-text mb-3 font-medium">
          訂購流程
        </p>
        <ol className="ml-0.5 list-outside list-decimal space-y-2.5 pl-5 text-sm font-body font-light text-sf-text leading-[1.75] marker:font-medium marker:text-brand-blush">
          <li>{fullPayment ? "結帳時支付禮包全額。" : "支付訂金。"}</li>
          <li>填寫報名表單，{formStepDescription}。</li>
          <li>
            加入
            <a
              href={CUSTOM_LINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[oklch(0.48_0.12_155)] underline decoration-[oklch(0.48_0.12_155)]/35 underline-offset-[3px] hover:opacity-85 mx-0.5"
            >
              官方 LINE
            </a>
            ，等待設計師傳送水晶搭配圖。
          </li>
          {fullPayment ? (
            <li>{itemLabel}與設計確認完成後，將依訂單配送方式準備出貨。</li>
          ) : (
            <>
              <li>{itemLabel}與設計確認完成後，將提供尾款報價。</li>
              <li>尾款支付完畢，準備出貨。</li>
            </>
          )}
        </ol>
        <p className="mt-4 border-l-2 border-brand-peach pl-3 text-xs font-body leading-relaxed text-sf-text">
          客製商品將於資料填寫完成後開始計算製作工作天；若尚未完成資料填寫，訂單會先保留，暫不進入設計階段。
        </p>
      </div>

      <div className="custom-form-reading-rules rounded-md border border-sf-line bg-sf-cream px-4 py-4 sm:px-5 sm:py-5">
        <p className="text-sm font-body text-sf-text mb-3 flex items-center gap-2 tracking-wide font-medium">
          <CircleAlert className="h-4 w-4 text-brand-blush" strokeWidth={1.6} aria-hidden="true" />
          {itemLabel}注意事項
        </p>
        <CustomRevisionNotice showClaspRules={showClaspRules} />
      </div>
      </div>
    </section>
    <div className="custom-form-question-intro">
      <p className="editorial-kicker">LET’S BEGIN</p>
      <h2>接下來，聊聊你的設計</h2>
      <p>依照你的喜好填寫，還沒有想法的部分，也可以交給設計師。</p>
    </div>
    </>
  );
}
