// 日日好日 — 購物說明頁面
// Design: Vacanza-inspired minimal layout with anchor navigation
import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ChevronRight, CircleHelp, MessageCircle } from "lucide-react";
import { LINE_OFFICIAL_URL } from "@shared/branding";
import { OVERSEAS_SHIPPING_FEES } from "@shared/checkoutFees";
import { OVERSEAS_SHIP_COUNTRY_OPTIONS } from "@shared/overseasShipping";

const sections = [
  { id: "return", label: "退換貨說明" },
  { id: "shipping", label: "運送說明" },
  { id: "payment", label: "付款方式" },
  { id: "faq", label: "常見問題" },
];

export default function ShoppingGuide() {
  const [location] = useLocation();

  // 處理 hash 錨點滾動
  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (hash) {
      setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [location]);

  return (
    <div className="shopping-guide-page min-h-screen bg-white page-enter">

      {/* Page Header */}
      <div className="shopping-guide-heading border-b border-sf-line py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex items-center gap-2 mb-3">
            <Link href="/" className="text-[0.65rem] font-body text-sf-muted hover:text-sf-ink transition-colors">首頁</Link>
            <ChevronRight className="w-3 h-3 text-sf-muted" />
            <span className="text-[0.65rem] font-body text-sf-ink">購物說明</span>
          </div>
          <p className="eyebrow mb-2">SHOPPING GUIDE</p>
          <h1 className="heading-lg">購物說明</h1>
          <p className="shopping-guide-intro">從付款、配送到日常照顧，
            <br />你想了解的細節，都整理在這裡。</p>
        </div>
      </div>

      <div className="shopping-guide-content max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="shopping-guide-layout grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-12">

          {/* Left: Sticky Nav */}
          <aside className="shopping-guide-index">
            <nav aria-label="購物說明章節" className="sticky top-24 space-y-1">
              <p className="eyebrow mb-4">目錄</p>
              {sections.map((s, i) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="shopping-guide-index-link"
                >
                  <span aria-hidden="true">0{i + 1}</span>{s.label}
                </a>
              ))}
            </nav>
          </aside>

          {/* Right: Content */}
          <div className="shopping-guide-body space-y-16 max-w-2xl">

            {/* ── 退換貨說明 ── */}
            <section id="return" className="scroll-mt-24">
              <p className="eyebrow mb-3">RETURN POLICY</p>
              <h2 className="text-2xl font-light tracking-[0.06em] mb-6 pb-4 border-b border-sf-line" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>退換貨說明</h2>

              <div className="space-y-4 text-sm font-body font-light text-sf-text leading-relaxed">
                <p>
                  每一條手鍊出貨前皆經過細心檢查，收到商品後，如果發現瑕疵或有手圍尺寸問題，歡迎透過<a href={LINE_OFFICIAL_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">官方 LINE</a>{" "}聯繫我們，我們會協助處理。
                </p>
                <div className="space-y-2 text-xs font-normal leading-relaxed text-neutral-400">
                  <p>
                    依《消費者保護法》第 19 條，適用七日解除權的網路購物，可在收到商品後 7 日內退回商品或以書面通知解除契約。
                  </p>
                  <p>
                    依您的個別需求製作、且已在購買前明確告知排除七日解除權的客製商品，適用法定例外。
                  </p>
                </div>
              </div>
            </section>

            {/* ── 運送說明 ── */}
            <section id="shipping" className="scroll-mt-24">
              <p className="eyebrow mb-3">SHIPPING INFO</p>
              <h2 className="text-2xl font-light tracking-[0.06em] mb-6 pb-4 border-b border-sf-line" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>運送說明</h2>

              <div className="space-y-6 text-sm font-body font-light text-sf-text leading-relaxed">
                <p>• 台灣地區（含離島）：黑貓宅急便（$130）、7-11店到店（$60）單次任選 2 件即免運。</p>
                <div className="space-y-3">
                  <p>海外訂單採國際宅配，請於結帳時填寫英文收件地址。</p>
                  <table className="w-full border-collapse text-left" aria-label="海外運費">
                    <thead className="border-b border-sf-line">
                      <tr>
                        <th scope="col" className="py-2 font-medium">配送地區</th>
                        <th scope="col" className="py-2 text-right font-medium">運費</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sf-line">
                      {OVERSEAS_SHIP_COUNTRY_OPTIONS.map(({ code, label }) => (
                        <tr key={code}>
                          <th scope="row" className="py-2 font-normal">{label}</th>
                          <td className="py-2 text-right tabular-nums">NT${OVERSEAS_SHIPPING_FEES[code]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ── 付款方式 ── */}
            <section id="payment" className="scroll-mt-24">
              <p className="eyebrow mb-3">PAYMENT</p>
              <h2 className="text-2xl font-light tracking-[0.06em] mb-6 pb-4 border-b border-sf-line" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>付款方式</h2>

              <div className="space-y-2 text-sm font-body font-light text-sf-text leading-relaxed">
                <p>• 台灣地區（含離島）：轉帳、信用卡、Apple pay</p>
                <p>• 海外地區：Paypal</p>
              </div>
            </section>

            {/* ── 常見問題 ── */}
            <section id="faq" className="scroll-mt-24">
              <p className="eyebrow mb-3">FAQ</p>
              <h2 className="text-2xl font-light tracking-[0.06em] mb-6 pb-4 border-b border-sf-line" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>常見問題</h2>

              <div className="space-y-0 divide-y divide-sf-line">
                {[
                  {
                    q: "手鍊有保固嗎？",
                    a: "我們3個月內有免費1次的保固，項目有：換線、五金汰換、損壞維修；水晶不見要補差額；如需改尺寸、改設計屬於重新設計，不包含在免費保固的範圍內，如有需要，需酌收200$重新設計費"
                  },
                  {
                    q: "手鍊要怎麼照顧？",
                    a: "建議最少每月淨化與消磁1次、請勿以緊繃狀態拉扯水晶手鍊許久、飾品不適合佩戴洗澡，但如果非常想要24小時戴著，請選擇金飾"
                  },
                  {
                    q: "手鍊怎麼淨化？",
                    a: "• 水晶碎石或水晶洞的話，就是單純放在他們上面就可以了！\n• 鼠尾草精油的話就是用水氧機把精油蒸出來 那個煙去過手鍊\n• 月光的話就是可以放在照得到月光的地方放置一個晚上然後要注意白天太陽出來的時候不要曬太久\n• 天使音叉就是買來敲敲敲就可以了\n• 另外，水晶碎石我們也有販售 80$一包是一條手鍊的量"
                  },
                  {
                    q: "如何開啟水晶能量？",
                    a: "⁃ 雙手捧著手環，放在胸口\n⁃ 告訴水晶你的名字、你的願望\n⁃ 洗完澡後許願最佳\n⁃ 許願請使用正面訊息，不可詛咒\n⁃ 許願時不要三心二意\n⁃ 一條水晶手鍊只能附載一個願望"
                  },
                  {
                    q: "多久要淨化一次手鍊",
                    a: "當你覺得水晶看起來比較暗沉、霧霧的就代表需要進行淨化囉~平時若有想到也可以隨時淨化"
                  },
                  {
                    q: "淨化後要重新和水晶連結嗎",
                    a: "只要把你想說的話或願望寫在紙上壓在淨化的容器下面就可以了"
                  },
                  {
                    q: "預約訂製BCD，還可以許願特定功效嗎？",
                    a: "可以喔！可以跟我許願，這樣就是幫你搭配能量解析缺乏運勢＋你指定的運勢"
                  },
                  {
                    q: "預約訂製B方案，可以搭配多個題組嗎？",
                    a: "可以喔！需要搭配手鍊的題組都有9折優惠，也會用多題組的解析配置手鍊"
                  },
                  {
                    q: "手圍怎麼量",
                    a: "拿皮尺平貼在想戴手鍊的位置上，計算出「淨手圍」，請不要自行+0.5cm、+1cm，如果需要微鬆、很鬆，可以跟我們說！我們會幫你調整"
                  },
                ].map((item, i) => (
                  <article key={i} className="shopping-guide-question">
                    <span className="shopping-guide-question-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <div>
                    <h3 className="text-sm font-medium text-sf-ink mb-2">{item.q}</h3>
                    <p className="text-sm font-body font-light text-sf-text leading-relaxed whitespace-pre-line">
                      {item.a}
                    </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Contact CTA */}
            <div className="guide-contact">
              <p className="editorial-kicker">STILL HAVE QUESTIONS?</p>
              <h3>還有其他問題？</h3>
              <div className="guide-contact-actions">
                <Link href="/contact" className="guide-contact-button guide-contact-outline">
                  <MessageCircle size={16} strokeWidth={1.2} aria-hidden="true" />
                  聯絡我們
                </Link>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("open-chatbot"))}
                  className="guide-contact-button guide-contact-primary"
                >
                  <CircleHelp size={16} strokeWidth={1.2} aria-hidden="true" />
                  詢問椛小助
                </button>
              </div>
              <p className="guide-contact-note">24 小時 AI 水晶顧問</p>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
