import { describe, expect, it, vi } from "vitest";
import { Flip } from "page-flip/src/Flip/Flip";
import type { PageFlip } from "page-flip/src/PageFlip";
import type { Render } from "page-flip/src/Render/Render";

describe("brand story page-flip boundaries", () => {
  it.each([
    ["portrait", 0, 10],
    ["portrait", 7, 790],
    ["landscape", 0, 10],
    ["landscape", 6, 790],
  ] as const)("keeps %s page %i readable after an out-of-range drag", (orientation, page, x) => {
    const updateState = vi.fn();
    const render = {
      getOrientation: () => orientation,
      getRect: () => ({ width: 800, height: 600, pageWidth: 400 }),
      convertToBook: (point: unknown) => point,
      convertToPage: (point: unknown) => point,
    } as unknown as Render;
    const app = {
      getCurrentPageIndex: () => page,
      getPageCount: () => 8,
      // The final landscape spread has no following spread.
      getPageCollection: () => ({ getFlippingPage: () => { throw new Error("No adjacent spread"); } }),
      updateState,
    } as unknown as PageFlip;
    const flip = new Flip(render, app);
    for (let attempt = 0; attempt < 3; attempt++) {
      flip.fold({ x, y: 300 });
      flip.stopMove();
      expect(flip.getState()).toBe("read");
      expect(flip.getCalculation()).toBeNull();
    }
    expect(updateState).not.toHaveBeenCalledWith("user_fold");
  });
});

import { PageFlip as PageFlipController } from "page-flip/src/PageFlip";
import { PageFlip as BundledPageFlip } from "page-flip/dist/js/page-flip.module.js";

describe.each([
  ["source", PageFlipController],
  ["browser bundle", BundledPageFlip as unknown as typeof PageFlipController],
])("%s single-page drag release", (_, Controller) => {
  it.each([
    ["left drag released inside page", 0, { x: 370, y: 300 }, { x: 290, y: 305 }, true],
    ["right drag released inside page", 1, { x: 30, y: 300 }, { x: 110, y: 305 }, true],
    ["short drag", 0, { x: 370, y: 300 }, { x: 355, y: 300 }, false],
    ["mostly vertical drag", 0, { x: 370, y: 300 }, { x: 330, y: 400 }, false],
    ["drag reversed before release", 0, { x: 370, y: 300 }, { x: 380, y: 300 }, false],
  ] as const)("handles %s", (_, direction, start, end, expected) => {
    const stopMove = vi.fn();
    const book = {
      isUserTouch: true, isUserMove: true, mousePosition: start,
      setting: { swipeDistance: 30 },
      getOrientation: () => "portrait",
      flipController: { getCalculation: () => ({ getDirection: () => direction }), stopMove },
    } as unknown as PageFlip;
    Controller.prototype.userStop.call(book, end);
    expect(stopMove).toHaveBeenCalledWith(expected);
  });

  it("keeps landscape geometry-based release unchanged", () => {
    const stopMove = vi.fn();
    const book = {
      isUserTouch: true, isUserMove: true,
      getOrientation: () => "landscape", flipController: { stopMove },
    } as unknown as PageFlip;
    Controller.prototype.userStop.call(book, { x: 300, y: 300 });
    expect(stopMove).toHaveBeenCalledWith();
  });

  it("preserves corner clicks and already handled quick swipes", () => {
    const flip = vi.fn(), stopMove = vi.fn();
    const book = {
      isUserTouch: true, isUserMove: false, flipController: { flip, stopMove },
    } as unknown as PageFlip;
    Controller.prototype.userStop.call(book, { x: 390, y: 590 });
    expect(flip).toHaveBeenCalledOnce();
    const swipingBook = { isUserTouch: true, isUserMove: true, flipController: { flip, stopMove } } as unknown as PageFlip;
    Controller.prototype.userStop.call(swipingBook, { x: 300, y: 300 }, true);
    expect(flip).toHaveBeenCalledOnce();
    expect(stopMove).not.toHaveBeenCalled();
  });
});
