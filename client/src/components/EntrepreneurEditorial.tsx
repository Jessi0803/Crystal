import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { entrepreneurModules } from "@shared/workshopContent";

const details = [
  "品牌定位、銷售渠道與曝光方法；也涵蓋副業起步的成本評估、商品拍攝與場景佈置。",
  "從色彩與光澤的形成，到材質搭配、基礎美學與日常保養，建立介紹作品的知識基礎。",
  "認識進貨方式、品質辨識與庫存管理，在品質與成本之間，找到符合經營規模的選擇。",
  "練習彈力繩、磁扣、龍蝦扣、調節繩、項鍊與吊飾製作，並學習保護線材的 U 型扣技法。",
];

const imagery = [
  {
    src: "/images/editorial/course-arch-33947745.jpg",
    alt: "石色拱廊與深淺光影的建築形象照",
  },
  {
    src: "/images/editorial/course-knowledge-v1.jpg",
    alt: "白水晶與月光石材質細節示意",
  },
  {
    src: "/images/editorial/course-dunes-313563.jpg",
    alt: "奶白沙紋與自然光線的材質形象照",
  },
  {
    src: "/images/editorial/course-book-11858793.jpg",
    alt: "雙手翻閱書頁的學習形象照",
  },
];

export default function EntrepreneurEditorial() {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const updateActive = () => {
    const scroller = viewport.current;
    const pages = track.current?.querySelectorAll<HTMLElement>(".course-spread");
    if (!scroller || !pages?.length) return;
    if (scroller.scrollWidth > scroller.clientWidth && scroller.scrollLeft >= scroller.scrollWidth - scroller.clientWidth - 2) {
      setActive(pages.length - 1);
      return;
    }
    const first = pages[0].offsetLeft;
    let nearest = 0;
    let distance = Infinity;
    pages.forEach((page, index) => {
      const delta = Math.abs(page.offsetLeft - first - scroller.scrollLeft);
      if (delta < distance) { distance = delta; nearest = index; }
    });
    setActive(nearest);
  };

  useEffect(() => {
    const scroller = viewport.current;
    if (!scroller) return;
    const observer = new ResizeObserver(updateActive);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const goTo = (index: number, smooth = true) => {
    const pages = track.current?.querySelectorAll<HTMLElement>(".course-spread");
    if (!viewport.current || !pages?.[index]) return;
    viewport.current.scrollTo({
      left: pages[index].offsetLeft - pages[0].offsetLeft,
      behavior: smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
    });
  };

  return (
    <section
      className="course-editorial course-manual"
      aria-labelledby="entrepreneur-heading"
    >
      <div className="course-sticky">
        <header className="course-heading">
          <div>
            <p className="editorial-kicker">04 / ENTREPRENEUR COURSE</p>
            <h2 id="entrepreneur-heading">水晶創業全能班</h2>
          </div>
          <p className="course-scroll-hint">
            四個章節，認識課程
            <span className="course-scroll-direction">
              <ArrowLeft size={16} strokeWidth={1} aria-hidden="true" />
              向左滑動，或選擇章節
            </span>
          </p>
        </header>
        <div className="course-window" ref={viewport} onScroll={updateActive} tabIndex={0} role="region" aria-label="創業班四個章節，可橫向滑動">
          <div className="course-track" ref={track}>
            {entrepreneurModules.map((module, index) => (
              <article
                className={`course-spread course-layout-${index + 1}`}
                key={module.title}
                aria-label={`第 ${index + 1} 章：${module.title}`}
                onFocusCapture={() => goTo(index, false)}
              >
                <div className="course-image">
                  <img
                    src={imagery[index].src}
                    alt={imagery[index].alt}
                    loading="lazy"
                  />
                  {index === 0 && (
                    <img
                      className="course-inset"
                      src="/images/editorial/course-vase-8987439.jpg"
                      alt="奶白牆面與簡潔陶器的靜物形象照"
                      loading="lazy"
                    />
                  )}
                  {index === 3 && (
                    <img
                      className="course-inset"
                      src="/images/editorial/course-flowers-9566058.jpg"
                      alt="窗邊柔光下的陶瓶與乾燥花形象照"
                      loading="lazy"
                    />
                  )}
                  {index === 2 && (
                    <ul className="course-notes">
                      <li>品質辨識</li>
                      <li>採購渠道</li>
                      <li>成本與庫存</li>
                    </ul>
                  )}
                </div>
                <div className="course-copy">
                  <div className="course-title-group">
                    <p className="course-chapter">CHAPTER / 0{index + 1}</p>
                    <h3>{module.title}</h3>
                  </div>
                  <p className="course-summary">{module.summary}</p>
                  <p className="course-detail">{details[index]}</p>
                  {index === 3 && (
                    <Link
                      href="/crystal-workshop?tab=entrepreneur"
                      className="editorial-button"
                    >
                      <span>探索水晶創業班</span>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
        <nav className="course-pagination" aria-label="創業班章節">
          <span className="course-page-number">
            0{active + 1} <span>/ 04</span>
          </span>
          <div className="course-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${(active + 1) / entrepreneurModules.length})` }} />
          </div>
          <div className="course-page-links">
            {entrepreneurModules.map((module, index) => (
              <button
                key={module.title}
                type="button"
                aria-label={`前往第 ${index + 1} 章：${module.title}`}
                aria-current={active === index ? "step" : undefined}
                onClick={() => goTo(index)}
              >
                0{index + 1}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </section>
  );
}
