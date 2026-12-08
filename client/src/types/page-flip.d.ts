/** Small public contract for the ESM entry; upstream does not ship declarations. */
declare module "page-flip/dist/js/page-flip.module.js" {
  export class PageFlip {
    constructor(element: HTMLElement, settings: {
      width: number; height: number; size: "fixed" | "stretch";
      startPage?: number; autoSize?: boolean; usePortrait?: boolean;
      showCover?: boolean; drawShadow?: boolean; maxShadowOpacity?: number;
      flippingTime?: number; mobileScrollSupport?: boolean; useMouseEvents?: boolean;
      showPageCorners?: boolean; disableFlipByClick?: boolean;
    });
    loadFromHTML(pages: HTMLElement[]): void;
    on(event: string, callback: (event: { data: unknown }) => void): PageFlip;
    getCurrentPageIndex(): number;
    getOrientation(): "portrait" | "landscape";
    getState(): string;
    flipNext(corner?: "top" | "bottom"): void;
    flipPrev(corner?: "top" | "bottom"): void;
    turnToPage(page: number): void;
    destroy(): void;
  }
}
