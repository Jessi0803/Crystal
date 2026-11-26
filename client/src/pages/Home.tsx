import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { products as staticProducts, type Product } from "@/lib/data";
import { trpc } from "@/lib/trpc";
import ResponsiveImage from "@/components/ResponsiveImage";
import ProductCardTags from "@/components/ProductCardTags";
import JournalSection from "@/components/JournalSection";
import EntrepreneurEditorial from "@/components/EntrepreneurEditorial";
import { useHomeMotion } from "@/hooks/useHomeMotion";
import { experienceFeatures } from "@shared/workshopContent";

const dailyQuotes = [
  "愛自己，是一切美好的起點。",
  "每一天都是嶄新的開始，讓水晶的能量陪伴你前行。",
  "你所散發的能量，決定你所吸引的一切。",
  "靜下心來，感受水晶傳遞給你的訊息。",
  "相信自己的直覺，它會引導你找到最適合的能量。",
  "放下過去的重量，讓能量自由流動，迎接新的豐盛。",
  "每一顆水晶都在等待與你共鳴的那一刻。",
];
function HomeProduct({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  return (
    <Link href={`/products/${product.id}`} className="editorial-product">
      <div className="editorial-product-image">
        <ResponsiveImage
          src={product.image}
          alt={product.name}
          sizes="(min-width: 1024px) 45vw, 90vw"
          loading={priority ? "eager" : "lazy"}
        />
      </div>
      <ProductCardTags product={product} className="editorial-product-tags" />
      <div className="editorial-product-label">
        <h3>{product.name}</h3>
        <p>{product.priceRange ?? `NT$ ${product.price.toLocaleString()}`}</p>
      </div>
    </Link>
  );
}
export default function Home() {
  const homeRoot = useRef<HTMLDivElement>(null);
  useHomeMotion(homeRoot);
  const { data: dbProducts } = trpc.product.list.useQuery();
  const { data: topSellers } = trpc.product.topSellers.useQuery({ limit: 4 });
  const products = useMemo(() => {
    if (!dbProducts?.length)
      return staticProducts.filter(
        p => p.category !== "test" && p.category !== "custom"
      );
    const ids = new Set(dbProducts.map(p => p.id));
    return [
      ...dbProducts,
      ...staticProducts.filter(
        p => !ids.has(p.id) && p.category !== "test" && p.category !== "custom"
      ),
    ];
  }, [dbProducts]);
  const monthly = products.filter(p => p.isMonthlyLimited);
  const best = topSellers?.length ? topSellers : products.slice(0, 4);
  const carousel = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [carouselHovered, setCarouselHovered] = useState(false);
  const [carouselFocused, setCarouselFocused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const quote = dailyQuotes[new Date().getDay()];
  const move = useCallback((next: number) => {
    const track = carousel.current;
    if (!track?.children.length) return;
    const index = (next + track.children.length) % track.children.length;
    const child = track.children[index] as HTMLElement;
    track.scrollTo({
      left: child.offsetLeft,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (
      monthly.length < 2 ||
      !autoEnabled ||
      carouselHovered ||
      carouselFocused ||
      reduceMotion
    )
      return;
    const timer = window.setInterval(() => {
      const track = carousel.current;
      if (!track || document.hidden) return;
      const bounds = track.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      const current = Math.round(track.scrollLeft / track.clientWidth);
      move(current + 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [
    monthly.length,
    autoEnabled,
    carouselHovered,
    carouselFocused,
    reduceMotion,
    slide,
    move,
  ]);

  return (
    <div ref={homeRoot} className="editorial-page home-editorial">
      <section className="editorial-hero" aria-label="找到屬於你的能量水晶">
        <img
          className="editorial-hero-image"
          src="/images/editorial/cover.jpg"
          alt="柔和自然光下的飾品配戴情境"
          fetchPriority="high"
        />
        <div className="editorial-hero-copy">
          <p className="editorial-kicker">Find Your Energy</p>
          <h1>
            找到屬於你的
            <br />
            能量水晶
          </h1>
          <p className="editorial-hero-slogan">
            每一顆水晶，都是大自然的溫柔回應，
            <br />
            讓能量陪你走過生活的每一段旅程。
          </p>
          <div className="editorial-hero-actions">
            <Link href="/products?category=monthly">
              每月限量 <span>↗</span>
            </Link>
            <Link href="/custom">
              客製款 <span>↗</span>
            </Link>
          </div>
          <Link href="/products" className="editorial-hero-explore">
            探索水晶飾品 <ArrowRight size={15} />
          </Link>
        </div>
        <span className="editorial-hero-caption">
          LAFLEUR CRYSTAL — A LITTLE LIGHT, EVERY DAY.
        </span>
      </section>

      <section
        className="editorial-section monthly-section"
        aria-labelledby="monthly-heading"
      >
        <div className="monthly-intro">
          <p className="editorial-kicker">01 / ONLY THIS MONTH</p>
          <h2 id="monthly-heading">本月限定款</h2>
          <p className="editorial-description">
            把季節的光，收進一條手鍊裡。
            <br />
            每月限量設計，獻給剛好遇見的你。
          </p>
          <Link
            href="/products?category=monthly"
            className="editorial-text-link"
          >
            查看每月限量 →
          </Link>
        </div>
        <div
          className="monthly-gallery"
          onMouseEnter={() => setCarouselHovered(true)}
          onMouseLeave={() => setCarouselHovered(false)}
          onFocusCapture={() => setCarouselFocused(true)}
          onBlurCapture={event => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setCarouselFocused(false);
          }}
        >
          {monthly.length ? (
            <>
              <div
                ref={carousel}
                className="monthly-track"
                onPointerDown={() => setAutoEnabled(false)}
                onWheel={() => setAutoEnabled(false)}
                onScroll={() => {
                  const track = carousel.current;
                  if (track)
                    setSlide(Math.round(track.scrollLeft / track.clientWidth));
                }}
                aria-label="本月限定商品輪播"
                role="region"
                aria-roledescription="carousel"
              >
                {monthly.map(p => (
                  <div className="monthly-slide" key={p.id}>
                    <HomeProduct product={p} />
                  </div>
                ))}
              </div>
              <div className="monthly-controls">
                <p>每一份喜歡，都有自己的時節。</p>
                <div>
                  <button
                    aria-label="上一件限定商品"
                    onClick={() => {
                      setAutoEnabled(false);
                      move(slide - 1);
                    }}
                  >
                    <ArrowLeft size={17} />
                  </button>
                  <span
                    aria-live={autoEnabled && !reduceMotion ? "off" : "polite"}
                  >
                    {String(slide + 1).padStart(2, "0")} /{" "}
                    {String(monthly.length).padStart(2, "0")}
                  </span>
                  <button
                    aria-label="下一件限定商品"
                    onClick={() => {
                      setAutoEnabled(false);
                      move(slide + 1);
                    }}
                  >
                    <ArrowRight size={17} />
                  </button>
                  {monthly.length > 1 && !reduceMotion && (
                    <button
                      aria-label={autoEnabled ? "暫停自動輪播" : "開始自動輪播"}
                      onClick={() => {
                        setAutoEnabled(enabled => !enabled);
                        setCarouselFocused(false);
                      }}
                    >
                      {autoEnabled ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="monthly-empty">
              <img
                src="/images/d-design/d004.jpg"
                alt="水晶設計手鍊靈感"
                loading="lazy"
              />
              <p>下一份限定心意，正在醞釀中。</p>
            </div>
          )}
        </div>
      </section>

      <section
        className="editorial-section energy-editorial"
        aria-label="今日能量語錄"
      >
        <blockquote>“{quote}”</blockquote>
        <p className="energy-attribution">- Lafleur</p>
      </section>

      <section
        className="editorial-section best-section"
        aria-labelledby="best-heading"
      >
        <div className="editorial-section-head">
          <div>
            <p className="editorial-kicker">02 / EVERYDAY FAVOURITES</p>
            <h2 id="best-heading">熱銷水晶飾品</h2>
          </div>
        </div>
        <div className="best-editorial-grid">
          {best.slice(0, 4).map((p, i) => (
            <Fragment key={p.id}>
              <div className={`best-item best-item-${i}`}>
                <HomeProduct product={p} />
              </div>
              {i === 0 && (
                <p className="best-manifesto">
                  我們在意的，是光穿過水晶的那一刻，
                  <br />
                  也是你戴上它時，剛剛好的模樣。
                  <br />
                  <span>細選天然材質，讓設計回到日常。</span>
                </p>
              )}
            </Fragment>
          ))}
        </div>
        <div className="editorial-center">
          <Link href="/products" className="editorial-text-link">
            查看更多水晶飾品 →
          </Link>
        </div>
      </section>

      <section className="custom-editorial" aria-labelledby="custom-heading">
        <div className="custom-editorial-image">
          <img
            src="/images/editorial/light.jpg"
            alt="光線輕柔穿過亞麻窗簾"
            loading="lazy"
          />
        </div>
        <div className="custom-editorial-content">
          <div className="custom-editorial-heading">
            <p className="editorial-kicker">
              <span className="custom-kicker-left">MADE</span>{" "}
              <span className="custom-kicker-right">FOR YOU</span>
            </p>
            <h2 id="custom-heading">
              <span className="custom-title-left">客製化</span>
              <span className="custom-title-right">水晶手鍊</span>
            </h2>
          </div>
          <ol className="custom-editorial-process" aria-label="客製化流程">
            {[
              {
                title: "選擇客製化方案",
                description:
                  "從喜歡的色系、款式與預算開始，選擇適合的客製化方案。",
              },
              {
                title: "提供需求與配戴資訊",
                description:
                  "填寫需求與配戴資訊，讓我們依照你的故事，整理水晶與配色提案。",
              },
              {
                title: "確認設計細節",
                description:
                  "討論設計細節與配戴偏好，依方案確認修改與製作安排。",
              },
              {
                title: "製作與交付",
                description: "完成製作，把屬於你的心意，慢慢戴進生活。",
              },
            ].map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div className="custom-process-copy">
                  <h3>{step.title}</h3>
                  <p className="custom-process-detail">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/custom" className="editorial-text-link">
            了解客製化方案 →
          </Link>
        </div>
      </section>

      <section
        className="editorial-section experience-editorial"
        aria-labelledby="experience-heading"
      >
        <header className="experience-header">
          <div>
            <p className="editorial-kicker">03 / CRYSTAL WORKSHOP</p>
            <h2 id="experience-heading">
              <span className="experience-title-lead">生命靈數</span>{" "}
              <span>水晶手鍊體驗課</span>
            </h2>
          </div>
          <p className="editorial-description">桃園 · 小班教學</p>
        </header>
        <figure className="experience-photo">
          <ResponsiveImage
            src="/images/editorial/workshop-still-life-v7.jpg"
            alt="白水晶手鍊、石材珠盤、散珠與銀色配件的課程情境示意圖"
            sizes="(min-width: 1440px) 1320px, 100vw"
            width={1536}
            height={1024}
            loading="lazy"
          />
        </figure>
        <div className="experience-features">
          {experienceFeatures.map((feature, index) => (
            <article key={feature.title}>
              <span className="experience-feature-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3>{feature.shortTitle}</h3>
              <p>{feature.summary}</p>
            </article>
          ))}
        </div>
        <div className="experience-footer">
          <p className="experience-location">
            主要於桃園開課。其他縣市若有 8
            位以上，並能提供場地，歡迎洽談到點授課。
          </p>
          <div className="editorial-actions">
            <Link
              href="/crystal-workshop?tab=experience#enrollment"
              className="editorial-button"
            >
              <span>我要報名</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <Link
              href="/crystal-workshop?tab=experience#cooperation"
              className="editorial-text-link"
            >
              其他縣市合作 →
            </Link>
          </div>
        </div>
      </section>

      <JournalSection />

      <EntrepreneurEditorial />
    </div>
  );
}
