import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowDown } from "lucide-react";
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
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const header = document.querySelector("header");
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = header?.getBoundingClientRect().height ?? 56;
      section.style.setProperty("--course-header", `${top}px`);
      // 矮視窗（例如手機橫向）改回直排，避免固定舞台裁掉內容。
      const enabled = !preference.matches && window.innerHeight - top >= 600;
      setAnimated(enabled);
      if (!enabled) {
        track.current?.style.removeProperty("transform");
        return;
      }
      const stage = section.querySelector<HTMLElement>(".course-sticky");
      const distance = section.offsetHeight - (stage?.offsetHeight ?? 0);
      const value = Math.min(
        1,
        Math.max(
          0,
          (top - section.getBoundingClientRect().top) / Math.max(1, distance)
        )
      );
      // 首尾各留一小段閱讀時間，再自然接回首頁後續內容。
      const position = Math.min(1, Math.max(0, (value - 0.06) / 0.88));
      if (track.current) {
        const pages =
          track.current.querySelectorAll<HTMLElement>(".course-spread");
        const first = pages[0];
        const last = pages[pages.length - 1];
        const viewport = track.current.parentElement;
        if (first && last && viewport) {
          const inset = (viewport.clientWidth - first.offsetWidth) / 2;
          const travel = last.offsetLeft - first.offsetLeft;
          track.current.style.transform = `translate3d(${inset - position * travel}px, 0, 0)`;
        }
      }
      if (progress.current)
        progress.current.style.transform = `scaleX(${(1 + position * 3) / 4})`;
      setActive(Math.round(position * 3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    if (header) observer.observe(header);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", schedule);
    };
  }, []);

  const goTo = (index: number, smooth = true) => {
    const section = root.current;
    const stage = section?.querySelector<HTMLElement>(".course-sticky");
    if (!animated || !section || !stage) return;
    const top =
      parseFloat(section.style.getPropertyValue("--course-header")) || 56;
    const fraction = 0.06 + (index / 3) * 0.88;
    window.scrollTo({
      top:
        window.scrollY +
        section.getBoundingClientRect().top -
        top +
        fraction * (section.offsetHeight - stage.offsetHeight),
      behavior: smooth ? "smooth" : "instant",
    });
  };

  return (
    <section
      ref={root}
      className={`course-editorial${animated ? " course-animated" : ""}`}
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
              <ArrowDown size={16} strokeWidth={1} aria-hidden="true" />
              向下捲動，橫向翻閱
            </span>
          </p>
        </header>
        <div className="course-window">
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
            <span ref={progress} />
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
