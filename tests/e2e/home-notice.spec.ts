import { expect, test, type BrowserContext, type Locator } from "@playwright/test";
import type { HomeNoticeSlide, HomeNoticeSlideInput } from "../../shared/homeNotice";

const tall = "/notice-fixtures/tall.svg";
const wide = "/notice-fixtures/wide.svg";
const square = "/notice-fixtures/square.svg";
const photo = "/images/editorial/workshop-still-life-v7.jpg";
const slide = (copy: Partial<HomeNoticeSlide> = {}): HomeNoticeSlide => ({
  imageUrl: null, title: "", content: "", buttonText: "", buttonHref: "", ...copy,
});

type Published = { version: number; slides: HomeNoticeSlide[] } | null;
type Settings = { enabled: boolean; version: number; revision: number; slides: (HomeNoticeSlide & { imagePath: string | null })[]; allowedHosts: string[] };

async function mockSite(context: BrowserContext, getPublished: () => Published, admin?: () => Settings) {
  await context.route("**/notice-fixtures/*.svg", async route => {
    const path = new URL(route.request().url()).pathname;
    const [width, height, color] = path === tall ? [160, 960, "#246365"] : path === wide ? [960, 160, "#74486c"] : [480, 480, "#82684b"];
    await route.fulfill({ contentType: "image/svg+xml", body:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${color}"/><rect x="4" y="4" width="${width - 8}" height="${height - 8}" fill="none" stroke="#fff" stroke-width="3"/></svg>`,
    });
  });
  await context.route("**/api/trpc/**", async route => {
    const url = new URL(route.request().url());
    const names = url.pathname.split("/").pop()!.split(",");
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : {};
    const response = names.map((name, i) => {
      const input = body?.[i]?.json;
      let json: unknown = null;
      switch (name) {
        case "auth.me": json = admin ? { id: 1, name: "測試管理員", role: "admin", email: "admin@example.test" } : null; break;
        case "siteSettings.homeNotice": json = getPublished(); break;
        case "siteSettings.admin":
        case "siteSettings.public": json = { announcementText: "網站公告", announcementEnabled: false }; break;
        case "siteSettings.adminHomeNotice": json = admin?.(); break;
        case "siteSettings.uploadHomeNoticeImage":
          if (!/^image\/(webp|png)$/.test(input.contentType) || !input.dataBase64) throw new Error("Expected an optimized image");
          json = { imagePath: "home-notices/1234-12345678.webp" };
          break;
        case "siteSettings.updateHomeNotice": {
          const state = admin!();
          if (state.revision !== input.revision) return { error: { json: {
            message: "另一位管理員已更新首頁通知。你的草稿已保留。",
            code: -32009,
            data: { code: "CONFLICT", httpStatus: 409 },
          } } };
          state.enabled = input.enabled;
          state.revision++;
          state.version++;
          state.slides = input.slides.map((row: HomeNoticeSlideInput) => ({ ...row, imageUrl: row.imagePath ? photo : null }));
          json = state;
          break;
        }
        case "coupons.adminLineRewardSettings": json = { enabled: false, templateId: null }; break;
        case "system.paymentMode": json = { sandbox: true }; break;
        default: json = [];
      }
      return { result: { data: { json } } };
    });
    await route.fulfill({ json: url.searchParams.has("batch") ? response : response[0] });
  });
}

async function expectContained(dialog: Locator, viewport: { width: number; height: number }, ratio?: number) {
  const image = dialog.locator(".home-notice-media-slide:not([inert]) img");
  await expect.poll(async () => {
    const box = await dialog.boundingBox();
    const control = await dialog.getByRole("button", { name: "關閉首頁通知" }).boundingBox();
    const fits = (rect: typeof box) => Boolean(rect && rect.width > 0 && rect.height > 0 &&
      rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= viewport.width + 0.1 && rect.y + rect.height <= viewport.height + 0.1);
    if (!fits(box) || !fits(control)) return false;
    if (ratio === undefined) return true;
    const img = await image.boundingBox();
    return fits(img) && Boolean(img && Math.abs(img.width / img.height - ratio) < 0.08);
  }).toBe(true);
}

test("homepage notice stays inside desktop, phone and landscape viewports through carousel changes", async ({ page, context }, info) => {
  const view = { width: 1280, height: 720 };
  await page.setViewportSize(view);
  await mockSite(context, () => ({ version: 10, slides: [
    slide({ imageUrl: photo, title: "椛 Crystal 首頁通知", content: "探索本月水晶飾品。\n認識每一顆水晶的自然紋理。", buttonText: "查看本月商品" }),
    slide({ imageUrl: tall, buttonHref: "/products?from=notice#tall" }),
    slide({ imageUrl: wide, title: "超寬圖片", content: "第二段說明" }),
    slide({ imageUrl: square, title: "正方形圖片" }),
    slide({ title: "純文字通知", content: "測試內容。".repeat(70) }),
  ] }));
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "首頁通知" });
  const dots = (index: number) => dialog.getByRole("button", { name: `顯示第 ${index} 組通知` });
  await expect(dialog.getByRole("heading", { name: "椛 Crystal 首頁通知" })).toBeVisible();
  await expect(dialog.getByRole("link")).toHaveCount(1);
  await expect(dialog.getByRole("link", { name: "查看本月商品" })).toHaveAttribute("href", "/products");
  await expectContained(dialog, view);
  const dotGroup = dialog.getByRole("group", { name: "切換通知" });
  await expect.poll(async () => {
    const dotsBox = await dotGroup.boundingBox();
    const contentBox = await dialog.locator(".home-notice-copy").boundingBox();
    return Boolean(dotsBox && contentBox && dotsBox.y + dotsBox.height <= contentBox.y);
  }).toBe(true);
  if (process.env.HOME_NOTICE_SCREENSHOTS) await page.screenshot({ path: info.outputPath("homepage-desktop.png") });

  await page.setViewportSize({ width: 390, height: 840 });
  await expectContained(dialog, { width: 390, height: 840 }, 1.5);
  if (process.env.HOME_NOTICE_SCREENSHOTS) await page.screenshot({ path: info.outputPath("homepage-mobile.png") });
  await dots(2).click();
  await expect(dots(2)).toHaveAttribute("aria-current", "true");
  await expectContained(dialog, { width: 390, height: 840 }, 1 / 6);
  await expect(dialog.getByRole("link")).toHaveAttribute("href", "/products?from=notice#tall");
  if (process.env.HOME_NOTICE_SCREENSHOTS) await page.screenshot({ path: info.outputPath("homepage-mobile-tall.png") });

  await dots(3).evaluate(button => (button as HTMLButtonElement).click());
  expect(await dots(2).getAttribute("aria-current")).toBe("true");
  await expect(dialog.getByRole("heading", { name: "超寬圖片" })).toBeVisible();
  await expect(dialog.getByRole("link")).toHaveAttribute("href", "/products");
  await page.setViewportSize({ width: 680, height: 320 });
  await expectContained(dialog, { width: 680, height: 320 }, 6);
  await expect(dialog).toHaveAttribute("data-side", "true");
  if (process.env.HOME_NOTICE_SCREENSHOTS) await page.screenshot({ path: info.outputPath("homepage-landscape.png") });
  await page.setViewportSize({ width: 320, height: 460 });
  await expectContained(dialog, { width: 320, height: 460 }, 6);

  await dots(4).click();
  await expect(dots(4)).toHaveAttribute("aria-current", "true");
  await expectContained(dialog, { width: 320, height: 460 }, 1);
  await dots(4).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("heading", { name: "純文字通知" })).toBeVisible();
  await expect(dialog.getByRole("link")).toHaveCount(0);
  await expectContained(dialog, { width: 320, height: 460 });
  await expect(dots(4)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("native horizontal scrolling and touch keep the copy stable until the next slide snaps", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await mockSite(context, () => ({ version: 20, slides: [
    slide({ imageUrl: square, title: "正方形通知", content: "滑動期間保留這段文字。" }),
    slide({ imageUrl: tall, title: "長圖通知", content: "停妥後顯示這段新文字。" }),
  ] }));
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "首頁通知" });
  await expectContained(dialog, { width: 390, height: 840 }, 1);
  const track = dialog.locator(".home-notice-track");
  const initial = await track.boundingBox();
  const initialPanel = await dialog.boundingBox();

  await track.evaluate(element => {
    element.addEventListener("scroll", () => {
      const panel = element.closest(".home-notice-dialog")!;
      const title = panel.querySelector(".home-notice-copy h2")?.textContent;
      element.setAttribute("data-during-scroll", `${panel.getBoundingClientRect().width}:${title}`);
    }, { once: true });
  });
  await page.mouse.move(initial!.x + initial!.width / 2, initial!.y + initial!.height / 2);
  await page.mouse.wheel(initial!.width * 0.83, 0);
  await expect(track).toHaveAttribute("data-during-scroll", `${initialPanel!.width}:正方形通知`);
  await expect(dialog.getByRole("heading", { name: "長圖通知" })).toBeVisible();
  await expectContained(dialog, { width: 390, height: 840 }, 1 / 6);

  const touch = await context.newCDPSession(page);
  const bounds = (await track.boundingBox())!;
  const x = bounds.x + 55;
  const y = bounds.y + bounds.height / 2;
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (const offset of [52, 108, 165, 222, 262]) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + offset, y }] });
  }
  await expect(dialog.getByRole("heading", { name: "長圖通知" })).toBeVisible();
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(dialog.getByRole("heading", { name: "正方形通知" })).toBeVisible();
  await touch.detach();
});

test("version is shown once per tab, updates can display again, and notice links navigate", async ({ context, page }) => {
  let published: Published = { version: 3, slides: [slide({ imageUrl: square, title: "活動通知", buttonHref: "/products?from=home#notice" })] };
  await mockSite(context, () => published);
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "首頁通知" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("group", { name: "切換通知" })).toHaveCount(0);
  await dialog.getByRole("link").click();
  await expect(page).toHaveURL(/\/products\?from=home#notice$/);
  await page.goto("/");
  await expect(dialog).toHaveCount(0);
  const newTab = await context.newPage();
  await newTab.goto("/");
  await expect(newTab.getByRole("dialog", { name: "首頁通知" })).toBeVisible();
  await newTab.close();
  published = { ...published, version: 4 };
  await page.reload();
  await expect(dialog).toBeVisible();
  published = null;
  await page.reload();
  await expect(dialog).toHaveCount(0);
});

test("website settings manage slides, preview a local upload, save, and preserve a conflicting draft", async ({ page, context }, info) => {
  const state: Settings = {
    enabled: false, version: 0, revision: 0, slides: [], allowedHosts: ["goodaytarot.com"],
  };
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockSite(context, () => null, () => state);
  const bankAccountRequests: string[] = [];
  page.on("request", request => {
    if (/\/api\/trpc\/[^?]*siteSettings\.(?:bankAccount|updateBankAccount)\b/.test(request.url())) {
      bankAccountRequests.push(request.url());
    }
  });
  await page.goto("/admin/settings");
  const card = page.getByRole("region", { name: "首頁通知彈窗" });
  await expect(card).toBeVisible();
  await expect(page.getByRole("heading", { name: "轉帳收款帳戶" })).toHaveCount(0);
  const lineRewardCard = page.locator("main > section").filter({
    has: page.getByText("LINE 好友綁定禮", { exact: true }),
  });
  const cardEdges = (section: Locator) => section.evaluate(element => {
    const { left, right } = element.getBoundingClientRect();
    return { left, right };
  });
  expect(await cardEdges(card)).toEqual(await cardEdges(lineRewardCard));
  await card.getByRole("button", { name: "新增一組通知" }).click();
  await card.getByLabel("標題（選填）").fill("新品上市");
  await card.getByLabel("內容（選填）").fill("每月限量水晶飾品\n瀏覽最新商品");
  await card.getByLabel("按鈕文字（選填）").fill("前往商品列表");
  await card.getByLabel("通知連結（選填）").fill("https://example.org/");
  await expect(card.getByText("請輸入有效的本站頁面連結。")).toBeVisible();
  await card.getByLabel("通知連結（選填）").fill("/products?from=notice#news");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 120;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#a58a71";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(",")[1];
  });
  await card.getByLabel("通知圖片（選填）").setInputFiles({
    name: "notice.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await expect(card.getByAltText("通知圖片縮圖")).toHaveAttribute("src", /^data:image/);
  await card.getByRole("button", { name: "複製選取組" }).click();
  await card.getByLabel("標題（選填）").fill("第二組");
  await card.getByRole("button", { name: "上移第 2 組" }).click();
  await expect(card.getByRole("button", { name: /第 1 組 · 第二組/ })).toBeVisible();
  const preview = card.getByRole("button", { name: "預覽首頁通知" });
  await preview.click();
  const dialog = page.getByRole("dialog", { name: "首頁通知預覽" });
  await expect(dialog.getByRole("heading", { name: "第二組" })).toBeVisible();
  await dialog.getByRole("link", { name: "前往商品列表" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toBeFocused();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await card.getByRole("button", { name: "刪除第 1 組" }).click();
  await card.getByRole("switch", { name: "啟用首頁通知彈窗" }).click();
  await card.getByRole("button", { name: "儲存首頁通知設定" }).click();
  await expect(card.getByRole("status")).toHaveText("首頁通知設定已儲存。");

  if (process.env.HOME_NOTICE_SCREENSHOTS) await card.screenshot({ path: info.outputPath("admin-desktop.png") });
  await page.setViewportSize({ width: 390, height: 840 });
  expect(await cardEdges(card)).toEqual(await cardEdges(lineRewardCard));
  if (process.env.HOME_NOTICE_SCREENSHOTS) {
    // Capture the whole settings card without the page's sticky navigation passing over it.
    await card.screenshot({ path: info.outputPath("admin-mobile.png"), style: ".sticky { position: static !important; }" });
  }
  await page.reload();
  await expect(card.getByLabel("標題（選填）")).toHaveValue("新品上市");
  state.revision++;
  state.slides[0].title = "另一位管理員的更新";
  await card.getByLabel("標題（選填）").fill("仍在編輯的草稿");
  await card.getByRole("button", { name: "儲存首頁通知設定" }).click();
  await expect(card.getByRole("alert")).toContainText("你的草稿已保留");
  await expect(card.getByLabel("標題（選填）")).toHaveValue("仍在編輯的草稿");
  await card.getByRole("button", { name: "捨棄草稿並載入最新設定" }).click();
  await expect(card.getByLabel("標題（選填）")).toHaveValue("另一位管理員的更新");
  expect(bankAccountRequests).toEqual([]);
});

test("an empty button link opens the product list after switching to a text-only notice", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 840 });
  await mockSite(context, () => ({ version: 30, slides: [
    slide({ imageUrl: photo }),
    slide({ imageUrl: photo, title: "圖片與按鈕", buttonText: "查看活動" }),
    slide({ buttonText: "查看商品列表" }),
  ] }));
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "首頁通知" });
  await dialog.getByRole("button", { name: "顯示第 3 組通知" }).click();
  const link = dialog.getByRole("link", { name: "查看商品列表" });
  await expect(link).toHaveAttribute("href", "/products");
  await link.click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByRole("heading", { name: "所有商品" })).toBeVisible();
});
