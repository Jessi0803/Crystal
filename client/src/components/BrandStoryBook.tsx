import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PageFlip } from "page-flip/dist/js/page-flip.module.js";
import StoryReadingMode from "./StoryReadingMode";
import { brandStory } from "@shared/brandStory";
import { BrandImageMark } from "./BrandMark";

const TOTAL_PAGES = 8;
const pad = (n: number) => String(n).padStart(2, "0");

function Sheet({ index, kind, title, children }: { index: number; kind: string; title: string; children: ReactNode }) {
  return (
    <article className={`story-sheet story-sheet-${kind}`} data-sheet-index={index} aria-label={`第 ${index + 1} 頁：${title}`}>
      <div className="story-sheet-content">{children}</div>
      <footer className="story-sheet-footer"><span>LAFLEUR / OUR STORY</span><span>{pad(index + 1)}</span></footer>
    </article>
  );
}

export default function BrandStoryBook() {
  const host = useRef<HTMLDivElement>(null);
  const templates = useRef<HTMLDivElement>(null);
  const engine = useRef<PageFlip | null>(null);
  const current = useRef(0);
  const reduced = useRef(false);
  const [page, setPage] = useState(0);
  const [portrait, setPortrait] = useState(true);
  const [height, setHeight] = useState(600);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const target = host.current;
    const source = templates.current;
    if (!target || !source) return;
    let disposed = false;
    let resizeFrame = 0;
    let signature = "";
    let Constructor: typeof PageFlip | undefined;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rebuild = () => {
      resizeFrame = 0;
      if (disposed || !Constructor || !target.clientWidth) return;
      const desktop = window.matchMedia("(min-width: 900px)").matches;
      const sidebar = window.matchMedia("(min-width: 1100px)").matches;
      const bookTop = target.getBoundingClientRect().top + window.scrollY;
      const availableHeight = Math.max(520, window.innerHeight - bookTop - (sidebar ? 64 : 100));
      const width = Math.floor(Math.min(target.clientWidth / (desktop ? 2 : 1), desktop ? Math.min(sidebar ? 680 : 500, availableHeight * .7) : 460));
      const pageHeight = Math.max(desktop ? 520 : 540, Math.round(width / .7));
      target.style.setProperty("--story-paper-width", `${width * (desktop ? 2 : 1)}px`);
      const nextSignature = `${width}:${pageHeight}:${desktop}:${preference.matches}`;
      if (nextSignature === signature) return;
      signature = nextSignature;
      reduced.current = preference.matches;
      const start = desktop ? Math.floor(current.current / 2) * 2 : current.current;
      engine.current?.destroy();
      target.replaceChildren();
      const mount = document.createElement("div");
      mount.className = "story-book-engine";
      mount.style.height = `${pageHeight}px`;
      const paperStack = document.createElement("div");
      paperStack.className = "story-paper-stack";
      paperStack.setAttribute("aria-hidden", "true");
      target.append(paperStack, mount);
      const sheets = Array.from(source.children, child => child.cloneNode(true) as HTMLElement);
      const book = new Constructor(mount, {
        width, height: pageHeight, size: "fixed", startPage: start,
        autoSize: false, usePortrait: true, showCover: false,
        flippingTime: preference.matches ? 1 : 950,
        drawShadow: !preference.matches, maxShadowOpacity: .18,
        mobileScrollSupport: false, useMouseEvents: !preference.matches,
        showPageCorners: !preference.matches, disableFlipByClick: true,
      });
      engine.current = book;
      const sync = () => {
        if (disposed || engine.current !== book) return;
        const single = book.getOrientation() === "portrait";
        const index = book.getCurrentPageIndex();
        const first = single ? index : Math.floor(index / 2) * 2;
        current.current = first;
        setPage(first);
        setPortrait(single);
        // 八頁內容中未顯示的頁，依閱讀位置分配到左右紙疊；手機只露出剩餘頁。
        const remaining = TOTAL_PAGES - first - (single ? 1 : 2);
        paperStack.dataset.previous = String(first);
        paperStack.dataset.remaining = String(remaining);
        const stacks: [string, number][] = single
          ? [["single", remaining]]
          : [["left", first], ["right", remaining]];
        const edges = stacks.flatMap(([side, count]) => Array.from({ length: count }, (_, i) => {
          const edge = document.createElement("span");
          edge.className = "story-paper-edge";
          edge.dataset.side = side;
          edge.style.setProperty("--paper-offset", `${(i + 1) * 1.5}px`);
          edge.style.setProperty("--paper-inset", `${(i + 1) * .45}px`);
          edge.style.zIndex = String(TOTAL_PAGES - i);
          return edge;
        }));
        paperStack.replaceChildren(...edges);
        // 翻頁套件管理視覺位置；閱讀器只暴露目前可見頁及其連結。
        sheets.forEach((sheet, i) => {
          const hidden = i < first || i > first + (single ? 0 : 1);
          sheet.setAttribute("aria-hidden", String(hidden));
          sheet.inert = hidden;
        });
      };
      book.on("init", sync).on("flip", sync).on("changeOrientation", sync);
      book.on("changeState", event => {
        if (!disposed && engine.current === book) setBusy(event.data !== "read");
      });
      book.loadFromHTML(sheets);
      sync();
      setHeight(pageHeight);
      setBusy(false);
      setReady(true);
    };
    const schedule = () => {
      if (!resizeFrame) resizeFrame = requestAnimationFrame(rebuild);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", schedule);
    import("page-flip/dist/js/page-flip.module.js").then(module => {
      if (disposed) return;
      Constructor = module.PageFlip;
      rebuild();
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      cancelAnimationFrame(resizeFrame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", schedule);
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);

  const turn = useCallback((direction: -1 | 1) => {
    const book = engine.current;
    if (!book || book.getState() !== "read") return;
    const step = book.getOrientation() === "portrait" ? 1 : 2;
    const next = current.current + direction * step;
    if (next < 0 || next >= TOTAL_PAGES) return;
    if (reduced.current) book.turnToPage(next);
    else if (direction === 1) book.flipNext("bottom");
    else book.flipPrev("bottom");
  }, []);

  const handleKey = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    turn(event.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <div className="story-magazine">
      <header className="story-magazine-heading">
        <StoryReadingMode magazine />
        <div><p className="editorial-kicker">LAFLEUR / VOLUME 01</p><h1>品牌故事</h1></div>
        <p>{brandStory.slogan}</p>
      </header>
      <section className={`story-book-region${ready ? " is-ready" : ""}`} aria-label="品牌故事雜誌" tabIndex={0} onKeyDown={handleKey}>
        {!ready && !failed && <p className="story-book-loading" role="status">正在展開品牌故事…</p>}
        {failed && <p className="story-book-loading" role="status">翻頁暫時無法載入，以下提供完整內容，也可切換至長頁閱讀。</p>}
        <div className="story-book-host" ref={host} style={{ height }} hidden={failed} />
      </section>
      {!failed && <nav className="story-book-controls" aria-label="雜誌翻頁">
        <p>{portrait ? "左右滑動，或使用箭頭翻閱" : "拖曳頁角，或使用箭頭翻閱"}</p>
        <div>
          <button type="button" aria-label="上一頁" disabled={!ready || busy || page === 0} onClick={() => turn(-1)}><ArrowLeft size={18} strokeWidth={1} /></button>
          <span role="status" aria-live="polite" aria-atomic="true">{pad(page + 1)}{!portrait && `–${pad(page + 2)}`} <small>/ {pad(TOTAL_PAGES)}</small></span>
          <button type="button" aria-label="下一頁" disabled={!ready || busy || page >= TOTAL_PAGES - (portrait ? 1 : 2)} onClick={() => turn(1)}><ArrowRight size={18} strokeWidth={1} /></button>
        </div>
      </nav>}
      {/* React 持有原始內容；套件只操作複製的 DOM，避免卸載及切換尺寸時互相干擾。 */}
      <div ref={templates} className={failed ? "story-book-fallback" : undefined} hidden={!failed}>
        <Sheet index={0} kind="cover" title="讓星星，為妳選一顆屬於妳的石頭">
          <img className="story-cover-photo" src="/images/editorial/brand-light-v1.jpg" alt="晨光穿過水晶，在石面留下柔和光影" />
          <div className="story-cover-top"><BrandImageMark /><span className="story-cover-subtitle">CRYSTAL JOURNAL</span></div>
          <div className="story-cover-title"><p>讓星星，為妳選一顆<br />屬於妳的石頭</p><span>{brandStory.slogan}</span></div>
        </Sheet>
        <Sheet index={1} kind="opening" title="挑選手鍊的心意">
          <img className="story-opening-photo" src="/images/editorial/course-knowledge-v1.jpg" alt="自然光下，白水晶與月光石的光澤細節" />
          <div className="story-opening-copy">
            <p className="story-eyebrow">01 / A LITTLE WISH</p>
            <p>{brandStory.opening}</p>
          </div>
        </Sheet>
        <Sheet index={2} kind="name" title="LaFleur 與花期">
          <img className="story-name-photo" src="/images/editorial/course-flowers-9566058.jpg" alt="窗邊柔光下的陶瓶與乾燥花" />
          <div className="story-name-copy">
            <p className="story-eyebrow">02 / LAFLEUR</p>
            <h2 className="story-name-logo"><BrandImageMark /></h2>
            <p>{brandStory.introduction}</p>
            <p>{brandStory.name}</p>
          </div>
        </Sheet>
        <Sheet index={3} kind="design" title="怎麼為妳挑選">
          <p className="story-eyebrow">03 / LET THE STARS CHOOSE YOUR STONE</p>
          <span className="story-margin-note">MADE FOR YOU</span>
          <h2>{brandStory.designHeading}</h2>
          <p>{brandStory.design}</p>
          <div className="story-design-swatch"><span /><span /><span /><span /></div>
          <a href="/custom">認識客製化方案 <span aria-hidden="true">↗</span></a>
        </Sheet>
        <Sheet index={4} kind="work" title="專屬的晶石寓意">
          <p className="story-eyebrow">A STONE OF YOUR OWN</p>
          <img src="/hero-cover.jpg" alt="LaFleur 白水晶與銀色配件手鍊作品實拍" />
          <span className="story-work-note" aria-hidden="true">COLOUR · TEXTURE · YOU</span>
          <div className="story-work-copy">
            <p className="story-personal-lead">{brandStory.personal}</p>
            <p>{brandStory.meaning}</p>
          </div>
        </Sheet>
        <Sheet index={5} kind="materials" title="為什麼堅持高品水晶">
          <div className="story-material-heading">
            <p className="story-eyebrow">04 / OUR MATERIALS</p>
            <h2>為什麼堅持<br />高品水晶</h2>
            <div className="story-material-grade"><span>7A–9A</span><small>選品標準</small></div>
          </div>
          <figure className="story-material-image">
            <img src="/images/about-crystal.jpg" alt="晶珠的天然內含物、紋理與切磨細節實拍" />
          </figure>
          <div className="story-material-copy">
            <p>{brandStory.quality}</p>
            <p>{brandStory.selection}</p>
            <p>{brandStory.standard}</p>
          </div>
        </Sheet>
        <Sheet index={6} kind="companion" title="天天戴得出去的日常飾品">
          <img src="/images/editorial/brand-companionship-v1.jpg" alt="窗邊自然光下，雙手輕放於衣袖的日常情境" />
          <div><p className="story-eyebrow">05 / EVERYDAY COMPANION</p><h2>{brandStory.everydayHeading}</h2><p>{brandStory.everyday}</p></div>
        </Sheet>
        <Sheet index={7} kind="closing" title="讓每一天，都成為好日子">
          <p className="story-eyebrow">LaFleur</p>
          <h2>讓每一天，<br />都成為好日子。</h2>
          <p>{brandStory.slogan}</p>
          <a href="/products">探索水晶飾品 <span aria-hidden="true">↗</span></a>
          <span className="story-signature"><BrandImageMark variant="light" /></span>
        </Sheet>
      </div>
    </div>
  );
}
