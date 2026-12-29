import { MessageCircle, ArrowRight } from "lucide-react";
import { Link, useLocation } from "wouter";
import { CUSTOM_BRACELET_DEPOSIT, CUSTOM_LINE_URL, type CustomDepositProductId } from "@/lib/customOrderingContent";
import { CUSTOM_SPEC_LIST, CUSTOM_SPEC_PRICE_SUMMARY } from "@shared/customSpecs";
import { useCart } from "@/contexts/CartContext";
import { products } from "@/lib/data";
import { toast } from "sonner";
import { useEffect, useRef } from "react";

const plans = [
  {
    id: "A",
    title: "訂製水晶飾品",
    image: "/images/editorial/custom-plan-pure.jpg",
    imageAlt: "雙手串製淡色水晶珠串，搭配珍珠與銀色配件",
    caption: "COLOUR & DETAILS",
    introduction: "已經有喜歡的色彩或款式，從你的想法開始，一起確認晶石、配色與細節。",
    features: [
      "依照喜歡的色系、款式與配戴習慣，討論適合的水晶搭配。",
      "可提供參考圖片，或讓設計師協助整理想法。",
      "初版設計提供 1 次免費修改。",
    ],
    productId: "custom-deposit-product" as CustomDepositProductId,
  },
  {
    id: "B",
    title: "塔羅 × 水晶飾品",
    image: "/images/editorial/custom-plan-tarot.jpg",
    imageAlt: "燭光下進行塔羅解析，桌上搭配水晶與手鍊",
    caption: "TAROT & INTENTION",
    introduction: "想先聊聊此刻在意的事，透過塔羅解析整理方向，再把想法帶進水晶設計。",
    features: [
      "選擇塔羅主題，透過解析討論當下在意的面向，再進行水晶搭配。",
      "解析以文字訊息提供，無需同時在線上，方便日後回看。",
      "可提出偏好的色系與款式；初版設計提供 1 次免費修改。",
    ],
    productId: "tarot-crystal-deposit-product" as CustomDepositProductId,
  },
  {
    id: "C",
    title: "脈輪檢測 × 水晶飾品",
    includedService: "脈輪檢測",
    image: "/images/editorial/custom-plan-chakra.jpg",
    imageAlt: "陶盤上的兩條淡色水晶手鍊與後方晶石材料",
    caption: "BALANCE & CONNECTION",
    introduction: "從七脈輪探索認識當下的自己，將解析與配戴偏好，一起作為設計的參考。",
    features: [
      "以塔羅與靈擺進行七脈輪探索，作為水晶搭配的參考。",
      "提供文字解析報告，無需同時在線上。",
      "可提出偏好的色系與款式；初版設計提供 1 次免費修改。",
    ],
    productId: "chakra-crystal-deposit-product" as CustomDepositProductId,
  },
  {
    id: "D",
    title: "生命靈數 × 水晶飾品",
    includedService: "生命靈數解析",
    image: "/images/editorial/custom-plan-numerology.jpg",
    imageAlt: "生命靈數分析畫面、水晶材料與陶盤上的手鍊",
    caption: "NUMBERS & NATURE",
    introduction: "從出生資訊與生命靈數出發，認識自己的特質，再找到喜歡的水晶搭配。",
    features: [
      "從出生資訊探索生命靈數與缺數，討論個人特質與水晶搭配。",
      "解析以文字訊息提供，方便保存與回看。",
      "可提出偏好的色系與款式；初版設計提供 1 次免費修改。",
    ],
    productId: "numerology-crystal-deposit-product" as CustomDepositProductId,
  },
];

export default function Custom() {
  const page = useRef<HTMLDivElement>(null);
  const { addToCart } = useCart();
  const [, setLocation] = useLocation();

  useEffect(() => {
    const root = page.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const elements = root.querySelectorAll<HTMLElement>(
      ".custom-service-intro-copy > *, .custom-service-intro-visual, .custom-service-section-heading, .custom-service-plan-visual, .custom-service-plan-body, .custom-service-process li, .custom-service-contact"
    );
    let observer: IntersectionObserver | undefined;
    const configure = () => {
      observer?.disconnect();
      elements.forEach(element => element.removeAttribute("data-custom-reveal"));
      if (preference.matches) return;
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).dataset.customReveal = "visible";
          observer?.unobserve(entry.target);
        });
      }, { threshold: 0.06 });
      elements.forEach(element => {
        element.dataset.customReveal = "pending";
        observer?.observe(element);
      });
    };
    configure();
    preference.addEventListener("change", configure);
    return () => {
      observer?.disconnect();
      preference.removeEventListener("change", configure);
      elements.forEach(element => element.removeAttribute("data-custom-reveal"));
    };
  }, []);

  const handleStartPayment = (productId: CustomDepositProductId) => {
    if (productId === "tarot-crystal-deposit-product") {
      setLocation(`/products/${productId}`);
      return;
    }
    const product = products.find((item) => item.id === productId);
    if (!product) {
      toast.error("找不到訂金商品，請聯繫客服");
      return;
    }
    addToCart(product);
  };

  return (
    <div ref={page} className="custom-service-page">
      <section className="custom-service-intro">
        <div className="custom-service-intro-copy">
        <p className="editorial-kicker">MADE FOR YOU / LAFLEUR</p>
        <h1>高品訂製水晶手鍊</h1>
        <p className="custom-service-lead">我們相信，水晶的能量感受，始於對品質的講究。<br className="hidden sm:block" />從晶體、光澤到細節，嚴選高品水晶，訂製屬於你的日常陪伴。</p>
        <Link className="custom-service-text-link" href="/journal/crystal-price-and-quality">認識高品水晶 <ArrowRight size={16} strokeWidth={1} /></Link>
        </div>
        <figure className="custom-service-intro-visual">
          <img src="/images/editorial/custom-hero-bracelet.jpg" alt="淺色陶盤上，天然水晶與金色配件的訂製手鍊細節" fetchPriority="high" />
          <figcaption><span>色彩・材質・你的日常</span><span>A PERSONAL PIECE</span></figcaption>
        </figure>
      </section>

      <section id="custom-plans" className="custom-service-plans" aria-labelledby="custom-plans-title">
        <div className="custom-service-section-heading">
          <div><p className="editorial-kicker">01 / THE COLLECTION</p><h2 id="custom-plans-title">選擇訂製方案</h2></div>
          <p>四種開始方式，依照你的需求選擇。<br />{CUSTOM_SPEC_PRICE_SUMMARY}，費用依規格與設計確認。</p>
        </div>
        <div className="custom-service-grid">
          {plans.map(plan => {
            const isTarot = plan.productId === "tarot-crystal-deposit-product";
            const deposit = isTarot
              ? CUSTOM_BRACELET_DEPOSIT
              : products.find(product => product.id === plan.productId)?.price;

            return (
              <article key={plan.id} className={`custom-service-plan custom-service-plan-${plan.id.toLowerCase()}`}>
                <figure className="custom-service-plan-visual">
                  <img src={plan.image} alt={plan.imageAlt} loading="lazy" />
                  <figcaption>{plan.caption}</figcaption>
                </figure>
                <div className="custom-service-plan-body">
                  <div className="custom-service-plan-index"><span>PLAN / {plan.id}</span></div>
                  <h3>{plan.title}</h3>
                  <p className="custom-service-plan-introduction">{plan.introduction}</p>
                  <div className="custom-service-price">
                    <span>訂製參考價</span>
                    <dl className="custom-service-price-list">
                      {CUSTOM_SPEC_LIST.map(spec => {
                        const [amount, variation] = spec.priceDisplay.split(" ± ");

                        return (
                          <div key={spec.code}>
                            <dt>{spec.label}</dt>
                            <dd>{amount}{variation && <small> ± {variation}</small>}</dd>
                          </div>
                        );
                      })}
                    </dl>
                    {deposit != null && (
                      <div className="custom-service-deposit">
                        <p>
                          <span>{isTarot ? "飾品訂金" : "訂金"}</span>
                          <strong>NT${deposit.toLocaleString("zh-TW")}</strong>
                        </p>
                        {isTarot ? (
                          <small>塔羅費另計，依價目表 9 折，請至商品頁選擇主題</small>
                        ) : plan.includedService && (
                          <small>含{plan.includedService}費 NT${(deposit - CUSTOM_BRACELET_DEPOSIT).toLocaleString("zh-TW")}</small>
                        )}
                      </div>
                    )}
                  </div>
                  <ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
                  <div className="custom-service-plan-actions">
                    <Link href={`/products/${plan.productId}`} className="custom-service-text-link">查看方案詳情 <ArrowRight size={16} strokeWidth={1} /></Link>
                    <button type="button" className="editorial-button" onClick={() => handleStartPayment(plan.productId)}>
                      <span>{isTarot ? "選擇占卜主題" : "支付訂金，開始訂製"}</span><ArrowRight size={16} strokeWidth={1} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="custom-process" className="custom-service-process" aria-labelledby="custom-process-title">
        <div className="custom-service-section-heading"><div><p className="editorial-kicker">02 / THE PROCESS</p><h2 id="custom-process-title">訂製流程</h2></div><p>從需求確認到完成交付，讓每一步都清楚。</p></div>
        <div className="custom-service-process-layout">
          <figure className="custom-service-process-visual">
            <img src="/images/editorial/custom-process-design-pexels-37401984.jpg" alt="暖灰棕色紙張上的飾品設計草稿情境" loading="lazy" />
            <figcaption>從一個想法，到每天想戴的飾品。</figcaption>
          </figure>
        <ol>
          {[
            { title: "選擇方案與支付訂金", text: "確認飾品規格與服務內容；塔羅方案請先選擇占卜主題，再完成付款。" },
            { title: "填寫需求與加入 LINE", text: "付款後由訂單頁開啟表單，提供配戴資訊、喜歡的色系與款式，並加入官方 LINE。" },
            { title: "確認設計與尾款報價", text: "設計師提供初版搭配圖供你確認，初版享 1 次免費修改；其他調整依方案說明計費。" },
            { title: "完成尾款與安排出貨", text: "設計與報價確認後支付尾款，完成製作並安排寄送。" },
          ].map((step, index) => <li key={step.title}><span>0{index + 1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}
        </ol>
        </div>
      </section>

      <section className="custom-service-contact">
        <p className="editorial-kicker">LET’S TALK</p>
        <h2>想先聊聊你的想法？</h2>
        <p>還不確定適合哪個方案，或有想參考的設計，歡迎與我們討論。</p>
        <a href={CUSTOM_LINE_URL} target="_blank" rel="noopener noreferrer" className="editorial-button">聯絡設計師 Lana <MessageCircle size={17} strokeWidth={1} /></a>
      </section>
    </div>
  );
}
