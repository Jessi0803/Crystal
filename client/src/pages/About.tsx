import { useRef, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useSearch } from "wouter";
import BrandStoryBook from "@/components/BrandStoryBook";
import StoryReadingMode from "@/components/StoryReadingMode";
import ResponsiveImage from "@/components/ResponsiveImage";
import { useHomeMotion } from "@/hooks/useHomeMotion";

/** 顧客回饋區塊先隱藏；之後要恢復就改回 true */
const SHOW_CUSTOMER_REVIEWS = false;
const customerReviewImages = Array.from(
  { length: 15 },
  (_, index) => `/reviews/review-${String(index + 1).padStart(2, "0")}.jpg`
);

const reducedMobileQuery = "(max-width: 899px) and (prefers-reduced-motion: reduce)";
function subscribeReadingPreference(onChange: () => void) {
  const preference = window.matchMedia(reducedMobileQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}
const getReadingPreference = () => window.matchMedia(reducedMobileQuery).matches;

export default function About() {
  const reducedMobile = useSyncExternalStore(subscribeReadingPreference, getReadingPreference, () => false);
  const view = new URLSearchParams(useSearch()).get("view");
  // 手動選擇優先；未指定時，僅減少動態效果的手機預設使用長頁。
  const magazine = view === "magazine" || (view !== "long" && !reducedMobile);
  return magazine ? <BrandStoryBook /> : <AboutLongPage />;
}

function AboutLongPage() {
  const page = useRef<HTMLDivElement>(null);
  useHomeMotion(page);

  return (
    <div ref={page} className="brand-story-editorial">
      <div className="brand-story-ambient-light" aria-hidden="true" />
      <section className="brand-story-hero">
        <div className="brand-story-intro">
          <StoryReadingMode />
          <p className="editorial-kicker">LAFLEUR / OUR STORY</p>
          <h1>品牌故事</h1>
          <p className="brand-story-lead">光、材質，與日常的陪伴。</p>
          <p>我們在意光穿過水晶的樣子，也在意它戴在手上的感受。從挑選晶石到確認細節，希望每一件作品，都能自然地融入你的生活。</p>
          <span className="brand-story-index">01 / 光與材質</span>
        </div>
        <figure className="brand-story-light-photo">
          <ResponsiveImage src="/images/editorial/brand-light-v1.jpg" alt="晨光穿過晶體，在亞麻與石面上留下柔和光影" sizes="(min-width: 768px) 50vw, 100vw" width={1122} height={1402} fetchPriority="high" />
        </figure>
      </section>

      <section className="brand-story-chapter brand-story-design">
        <div className="brand-story-section-heading">
          <p className="editorial-kicker">THE WAY WE DESIGN</p>
          <h2>從材質開始，回到配戴本身。</h2>
          <p>晶體的透亮、色澤的深淺，與金屬相接的細節，都會影響一件飾品的樣子。我們慢慢調整比例與搭配，讓設計保有自己的表情，也留下日常配戴的餘裕。</p>
        </div>
        <div className="brand-story-pair">
          <figure className="brand-story-product-photo">
            <ResponsiveImage src="/hero-cover.jpg" alt="Lafleur 白水晶與銀色配件手鍊作品實拍" sizes="(min-width: 768px) 35vw, 100vw" loading="lazy" width={1280} height={1280} />
            <figcaption>02 / 作品與配戴</figcaption>
          </figure>
          <div className="brand-story-copy">
            <p className="editorial-kicker">A PERSONAL DETAIL</p>
            <h3>適合你，也適合每一天。</h3>
            <p>有時是一種喜歡的顏色，有時是一段想留下的心意。我們從這些小事出發，將你的偏好整理成能夠配戴的設計。</p>
            <p>一條手鍊可以很輕，卻在熟悉的日常裡，成為讓你安心的一個細節。</p>
          </div>
        </div>
      </section>

      <section className="brand-story-chapter brand-story-name">
        <p className="editorial-kicker">THE NAME / 椛</p>
        <h2>把自然的變化，留在細節裡。</h2>
        <p>「椛」是我們的名字，也是設計的起點。<br className="hidden sm:block" />從植物的色彩、季節的光線，到礦石各自不同的紋理，<br className="hidden sm:block" />我們喜歡那些安靜、細微，值得多看一眼的事物。</p>
      </section>

      <section className="brand-story-chapter brand-story-companionship">
        <div className="brand-story-copy">
          <p className="editorial-kicker">A LITTLE LIGHT, EVERY DAY</p>
          <h2>陪伴，藏在平常的時刻。</h2>
          <p>出門前戴上手鍊，忙碌時看見手腕上的光。那些不需要特別安排的片刻，也可以留一點注意力給自己。</p>
          <p>我們期待飾品成為這樣的存在：你喜歡它的樣子，也喜歡戴著它生活的感覺。</p>
        </div>
        <figure className="brand-story-companion-photo">
          <ResponsiveImage src="/images/editorial/brand-companionship-v1.jpg" alt="窗邊自然光下，雙手輕放於衣袖上的日常陪伴情境" sizes="(min-width: 768px) 40vw, 100vw" loading="lazy" width={1122} height={1402} />
          <figcaption>03 / 日常陪伴</figcaption>
        </figure>
      </section>

      <section className="brand-story-chapter brand-story-quality">
        <div className="brand-story-section-heading">
          <p className="editorial-kicker">OUR MATERIALS</p>
          <h2>晶石的質感，值得細看。</h2>
          <p>以 7A–9A 晶石作為主要選品方向，從晶體、色澤、天然紋理，到完整度與切磨質感，逐一挑選適合的材料。</p>
        </div>
        <figure className="brand-story-quality-photo">
          <ResponsiveImage src="/images/about-crystal.jpg" alt="透明晶珠的天然內含物、紋理與切磨細節實拍" sizes="(min-width: 768px) 65vw, 100vw" loading="lazy" width={2560} height={2105} />
          <figcaption>04 / 晶體、色澤與天然紋理</figcaption>
        </figure>
        <div className="brand-story-material-notes">
          <div><h3>天然的細節</h3><p>每顆晶石的色澤與紋理都略有不同。設計時保留這些差異，也留意整體搭配的協調。</p></div>
          <div><h3>配戴的質感</h3><p>選材與比例一起考量，讓晶石與配件彼此呼應，將細節落在每天看得到、摸得到的地方。</p></div>
        </div>
      </section>

      {SHOW_CUSTOMER_REVIEWS && (
        <section className="brand-story-chapter">
          <div className="brand-story-section-heading"><p className="editorial-kicker">CUSTOMER REVIEWS</p><h2>來自顧客的回饋</h2></div>
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
            {customerReviewImages.map((src,index) => <figure key={src} className="mb-4 break-inside-avoid"><img src={src} alt={`顧客好評截圖 ${index + 1}`} loading="lazy" /></figure>)}
          </div>
        </section>
      )}

      <section className="brand-story-closing">
        <p className="editorial-kicker">LAFLEUR CRYSTAL</p>
        <h2>選一件，想經常戴著的飾品。</h2>
        <p>從喜歡的色彩與細節開始，找到適合自己的作品。</p>
        <Link href="/products" className="editorial-button">探索水晶飾品 <ArrowRight size={16} strokeWidth={1} /></Link>
      </section>
    </div>
  );
}
