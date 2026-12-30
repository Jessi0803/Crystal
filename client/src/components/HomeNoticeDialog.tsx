import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  useEffect, useLayoutEffect, useRef, useState,
  type CSSProperties, type MouseEvent, type RefObject,
} from "react";
import {
  HOME_NOTICE_DEFAULT_LINK, normalizeHomeNoticeLink, type HomeNoticeSlide,
} from "@shared/homeNotice";

function viewport() {
  const screen = window.visualViewport;
  return { width: screen?.width ?? window.innerWidth, height: screen?.height ?? window.innerHeight };
}

function noticeHref(slide: HomeNoticeSlide) {
  return normalizeHomeNoticeLink(slide.buttonHref, []) || HOME_NOTICE_DEFAULT_LINK;
}

type Props = {
  slides: HomeNoticeSlide[];
  initialIndex?: number;
  preview?: boolean;
  returnFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
};

export function HomeNoticeDialog({ slides, initialIndex = 0, preview, returnFocus, onClose }: Props) {
  const [index, setIndex] = useState(initialIndex);
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [size, setSize] = useState(viewport);
  const [copyHeight, setCopyHeight] = useState(0);
  const [track, setTrack] = useState<HTMLDivElement | null>(null);
  const [copy, setCopy] = useState<HTMLDivElement | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const currentIndex = useRef(initialIndex);
  const settledTimer = useRef<number | undefined>(undefined);
  const moving = useRef(false);
  const dragging = useRef(false);
  const touchScrolling = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const wheelEnd = useRef(0);
  const slide = slides[index];
  const many = slides.length > 1;
  const hasCopy = Boolean(slide.title || slide.content || slide.buttonText);
  const sideBySide = hasCopy && Boolean(slide.imageUrl) && size.height <= 420 && size.width > size.height;
  const margin = size.width >= 768 ? 24 : 12;
  const maxWidth = Math.min(648, size.width - 2 * margin);
  const maxHeight = size.height - 2 * margin;
  const ratio = slide.imageUrl ? ratios[slide.imageUrl] ?? 1.5 : 1;
  const imageHeight = Math.max(0, maxHeight - (hasCopy && !sideBySide ? copyHeight : 0));
  const copyWidth = Math.min(maxWidth * 0.58, 300);
  const mediaWidth = sideBySide
    ? Math.min(maxWidth - copyWidth, Math.max(125, maxHeight * ratio))
    : Math.min(maxWidth, imageHeight * ratio);
  const minWidth = hasCopy ? 300 : 56;
  const width = !slide.imageUrl
    ? Math.min(maxWidth, 456)
    : sideBySide
      ? mediaWidth + copyWidth
      : Math.min(maxWidth, Math.max(minWidth, many ? slides.length * 24 + 12 : 0, mediaWidth));
  const mediaHeight = !slide.imageUrl ? 0 : Math.min(imageHeight, Math.max(56, width / ratio));

  useLayoutEffect(() => {
    const element = track;
    if (!element) return;
    let lastWidth = -1;
    const align = () => {
      const width = element.getBoundingClientRect().width;
      if (lastWidth === width || touchScrolling.current) return;
      lastWidth = width;
      window.clearTimeout(settledTimer.current);
      moving.current = false;
      element.scrollTo({ left: currentIndex.current * lastWidth, behavior: "instant" });
    };
    const observer = new ResizeObserver(align);
    observer.observe(element);
    align();
    return () => {
      observer.disconnect();
      window.clearTimeout(settledTimer.current);
    };
  }, [track]);

  useLayoutEffect(() => {
    const element = copy;
    if (!element) {
      setCopyHeight(0);
      return;
    }
    const measure = () => setCopyHeight(element.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [copy, sideBySide]);

  useEffect(() => {
    const updateSize = () => setSize(viewport());
    window.addEventListener("resize", updateSize);
    window.visualViewport?.addEventListener("resize", updateSize);
    return () => {
      window.removeEventListener("resize", updateSize);
      window.visualViewport?.removeEventListener("resize", updateSize);
    };
  }, []);

  function settle() {
    if (dragging.current) return;
    touchScrolling.current = false;
    const element = track;
    const width = element?.getBoundingClientRect().width;
    if (!element || !width) return;
    const next = Math.round(element.scrollLeft / width);
    if (Math.abs(element.scrollLeft - next * width) > 2) return;
    moving.current = false;
    if (next >= 0 && next < slides.length) {
      currentIndex.current = next;
      setIndex(next);
    }
  }

  function endTouch() {
    dragging.current = false;
    window.clearTimeout(settledTimer.current);
    settledTimer.current = window.setTimeout(settle, 140);
  }

  function onScroll() {
    const element = track;
    if (element && Math.abs(element.scrollLeft - currentIndex.current * element.getBoundingClientRect().width) <= 1 && !moving.current) return;
    moving.current = true;
    window.clearTimeout(settledTimer.current);
    settledTimer.current = window.setTimeout(settle, 140);
  }

  function goTo(next: number) {
    const element = track;
    if (!element) return;
    const target = Math.max(0, Math.min(next, slides.length - 1));
    if (target === currentIndex.current && !moving.current) return;
    if (
      !slide.imageUrl ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      element.scrollTo({ left: target * element.getBoundingClientRect().width, behavior: "instant" });
      settle();
    } else {
      moving.current = true;
      element.scrollTo({ left: target * element.getBoundingClientRect().width, behavior: "smooth" });
      window.clearTimeout(settledTimer.current);
      settledTimer.current = window.setTimeout(settle, 140);
    }
  }

  function activateLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 2) return;
    if (moving.current) {
      event.preventDefault();
      return;
    }
    if (preview) event.preventDefault();
    onClose();
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="home-notice-overlay" />
        <Dialog.Content
          className="home-notice-dialog"
          data-side={sideBySide}
          data-image={Boolean(slide.imageUrl)}
          data-many={many}
          aria-describedby={undefined}
          style={{
            "--notice-width": `${width}px`,
            "--notice-media-height": `${mediaHeight}px`,
            "--notice-media-width": `${mediaWidth}px`,
            "--notice-copy-height": `${copyHeight}px`,
          } as CSSProperties}
          onOpenAutoFocus={event => {
            previousFocus.current = document.activeElement as HTMLElement | null;
            event.preventDefault();
            close.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            const previous = previousFocus.current;
            if (previous?.isConnected && previous !== document.body) previous.focus({ preventScroll: true });
            else returnFocus?.current?.focus({ preventScroll: true });
          }}
          onKeyDown={event => {
            if (!many || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
            event.preventDefault();
            goTo(index + (event.key === "ArrowLeft" ? -1 : 1));
          }}
        >
          <Dialog.Title className="sr-only">{preview ? "首頁通知預覽" : "首頁通知"}</Dialog.Title>
          <Dialog.Close asChild>
            <button className="home-notice-close" type="button" ref={close} aria-label="關閉首頁通知"><X size={19} /></button>
          </Dialog.Close>
          <div className="home-notice-media">
            <div
              ref={setTrack}
              className="home-notice-track"
              onScroll={many ? onScroll : undefined}
              onTouchStart={many ? () => {
                dragging.current = true;
                touchScrolling.current = true;
              } : undefined}
              onTouchEnd={many ? endTouch : undefined}
              onTouchCancel={many ? endTouch : undefined}
            >
              {slides.map((item, i) => {
                const image = item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={!item.buttonText ? item.title || "通知圖片" : ""}
                    draggable={false}
                    onLoad={event => {
                      const { naturalWidth, naturalHeight } = event.currentTarget;
                      if (naturalHeight && item.imageUrl) {
                        const key = item.imageUrl;
                        const value = naturalWidth / naturalHeight;
                        setRatios(previous => previous[key] === value ? previous : { ...previous, [key]: value });
                      }
                    }}
                  />
                );
                return (
                  <div
                    key={i}
                    className="home-notice-media-slide"
                    inert={i !== index}
                    aria-hidden={i !== index}
                    style={{ "--notice-ratio": item.imageUrl ? ratios[item.imageUrl] ?? 1.5 : 1 } as CSSProperties}
                  >
                    {image && !item.buttonText ? (
                      <a href={preview ? "#" : noticeHref(item)} onClick={activateLink} onAuxClick={preview ? activateLink : undefined}>{image}</a>
                    ) : image}
                  </div>
                );
              })}
            </div>
          </div>
          {hasCopy && (
            <div
              className="home-notice-copy"
              ref={setCopy}
              onTouchStart={event => {
                const touch = event.touches[0];
                touchStart.current = touch && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
              }}
              onTouchEnd={event => {
                const start = touchStart.current;
                touchStart.current = null;
                const touch = event.changedTouches[0];
                if (!many || !start || !touch) return;
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) goTo(index + (dx < 0 ? 1 : -1));
              }}
              onTouchCancel={() => { touchStart.current = null; }}
              onWheel={event => {
                const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
                if (!many || !dx || Math.abs(dx) < Math.abs(event.deltaY) || performance.now() < wheelEnd.current) return;
                wheelEnd.current = performance.now() + 450;
                goTo(index + (dx > 0 ? 1 : -1));
              }}
            >
              <div className="home-notice-copy-scroll" aria-live="polite">
                {slide.title && <h2>{slide.title}</h2>}
                {slide.content && <p>{slide.content}</p>}
              </div>
              {slide.buttonText && <a className="home-notice-cta" href={preview ? "#" : noticeHref(slide)} onClick={activateLink} onAuxClick={preview ? activateLink : undefined}>{slide.buttonText}</a>}
            </div>
          )}
          {many && <NoticeDots count={slides.length} index={index} goTo={goTo} />}
          <span className="sr-only" aria-live="polite">第 {index + 1} 組，共 {slides.length} 組</span>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function NoticeDots({ count, index, goTo }: { count: number; index: number; goTo: (index: number) => void }) {
  return (
    <div className="home-notice-dots" role="group" aria-label="切換通知">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" aria-current={i === index} aria-label={`顯示第 ${i + 1} 組通知`} onClick={() => goTo(i)}>
          <span />
        </button>
      ))}
    </div>
  );
}
