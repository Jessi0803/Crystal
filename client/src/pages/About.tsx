import { useRef, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useSearch } from "wouter";
import BrandStoryBook from "@/components/BrandStoryBook";
import StoryReadingMode from "@/components/StoryReadingMode";
import ResponsiveImage from "@/components/ResponsiveImage";
import { useHomeMotion } from "@/hooks/useHomeMotion";
import { brandStory } from "@shared/brandStory";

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
          <p className="brand-story-lead">{brandStory.slogan}<br />{brandStory.headline}</p>
          <p>{brandStory.opening}</p>
          <span className="brand-story-index">01 / OUR STORY</span>
        </div>
        <figure className="brand-story-light-photo">
          <ResponsiveImage src="/images/editorial/brand-light-v1.jpg" alt="晨光穿過晶體，在亞麻與石面上留下柔和光影" sizes="(min-width: 768px) 50vw, 100vw" width={1122} height={1402} fetchPriority="high" />
        </figure>
      </section>

      <section className="brand-story-chapter brand-story-name">
        <p className="editorial-kicker">02 / LAFLEUR</p>
        <h2>LaFleur</h2>
        <p>{brandStory.introduction}</p>
        <p>{brandStory.name}</p>
      </section>

      <section className="brand-story-chapter brand-story-design">
        <div className="brand-story-section-heading">
          <p className="editorial-kicker">LET THE STARS CHOOSE YOUR STONE</p>
          <h2>{brandStory.designHeading}</h2>
          <p>{brandStory.design}</p>
        </div>
        <div className="brand-story-pair">
          <figure className="brand-story-product-photo">
            <ResponsiveImage src="/hero-cover.jpg" alt="LaFleur 白水晶與銀色配件手鍊作品實拍" sizes="(min-width: 768px) 35vw, 100vw" loading="lazy" width={1280} height={1280} />
            <figcaption>03 / A STONE OF YOUR OWN</figcaption>
          </figure>
          <div className="brand-story-copy">
            <p>{brandStory.personal}</p>
            <p>{brandStory.meaning}</p>
          </div>
        </div>
      </section>

      <section className="brand-story-chapter brand-story-quality">
        <div className="brand-story-section-heading">
          <p className="editorial-kicker">04 / OUR MATERIALS</p>
          <h2>{brandStory.qualityHeading}</h2>
          <p>{brandStory.quality}</p>
          <p>{brandStory.selection}</p>
        </div>
        <figure className="brand-story-quality-photo">
          <ResponsiveImage src="/images/about-crystal.jpg" alt="透明晶珠的天然內含物、紋理與切磨細節實拍" sizes="(min-width: 768px) 65vw, 100vw" loading="lazy" width={2560} height={2105} />
          <figcaption>淨度 · 色澤 · 天然紋理 · 完整度 · 切磨質感</figcaption>
        </figure>
        <div className="brand-story-copy"><p>{brandStory.standard}</p></div>
      </section>

      <section className="brand-story-chapter brand-story-companionship">
        <div className="brand-story-copy">
          <p className="editorial-kicker">05 / EVERYDAY COMPANION</p>
          <h2>{brandStory.everydayHeading}</h2>
          <p>{brandStory.everyday}</p>
        </div>
        <figure className="brand-story-companion-photo">
          <ResponsiveImage src="/images/editorial/brand-companionship-v1.jpg" alt="窗邊自然光下，雙手輕放於衣袖上的日常陪伴情境" sizes="(min-width: 768px) 40vw, 100vw" loading="lazy" width={1122} height={1402} />
          <figcaption>日常配戴 / LaFleur</figcaption>
        </figure>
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
        <p className="editorial-kicker">LaFleur</p>
        <h2>{brandStory.closing}</h2>
        <p>{brandStory.slogan}</p>
        <Link href="/products" className="editorial-button">探索水晶飾品 <ArrowRight size={16} strokeWidth={1} /></Link>
      </section>
    </div>
  );
}
