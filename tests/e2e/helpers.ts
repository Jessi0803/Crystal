import { expect, type Locator, type Page } from "@playwright/test";
import { resolve } from "node:path";
const E2E_BASE_URL = `http://127.0.0.1:${process.env.E2E_PORT || 3100}`;

async function selectCustomFormChoice(button: Locator) {
  await button.click();
  // 前台改版後選中狀態改用品牌色。各元件一致的標記是「單獨的 border-sf-accent」，
  // 未選中則是 border-sf-line-strong + hover:border-sf-accent/50，
  // 所以要比對完整的 class token，避免把 hover: 的那個當成已選中。
  await expect(button).toHaveClass(/(?:^|\s)border-sf-accent(?:\s|$)/);
}

async function submitCustomOrderForm(page: Page, orderNo: string) {
  const responsePromise = page.waitForResponse(
    response => response.url().includes("submitCustomConsultation"),
    { timeout: 5_000 }
  ).then(response => ({ kind: "response" as const, response }));
  const toast = page.locator("[data-sonner-toast]").last();
  const toastPromise = toast
    .waitFor({ state: "visible", timeout: 5_000 })
    .then(() => ({ kind: "toast" as const }));
  await page.getByRole("button", { name: "送出客製需求" }).click();
  const outcome = await Promise.race([responsePromise, toastPromise]);
  if (outcome.kind === "response") {
    const { response } = outcome;
    expect(
      response.ok(),
      `submitCustomConsultation failed (${response.status()}): ${await response.text()}`
    ).toBeTruthy();
  } else {
    expect(await toast.textContent(), "custom form validation failed").toBeFalsy();
  }
  await expect(page).toHaveURL(new RegExp(`/order/${orderNo}$`));
}

export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("Test123456");
  await page.locator('button[type="submit"]').click();
}

async function setSessionCookie(page: Page, email: string) {
  const response = await page.request.post(`${E2E_BASE_URL}/api/trpc/member.login`, {
    data: { json: { email, password: "Test123456" } },
  });
  expect(response.ok(), `登入測試帳號失敗（${response.status()}）`).toBe(true);
}

export async function loginAsAdminByCookie(page: Page) {
  await setSessionCookie(page, "e2e-admin@example.com");
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/orders/);
}

export async function selectProductImage(page: Page, imageUrl: string, option?: number) {
  await page.route(/\/api\/trpc\/product\.uploadProductImage\?batch=1$/, async (route) => {
    const upload = route.request().postDataJSON()["0"].json;
    expect(upload.contentType).toBe("image/jpeg");
    expect(upload.dataBase64).toBeTruthy();
    await route.fulfill({ json: [{ result: { data: { json: { url: imageUrl } } } }] });
  }, { times: 1 });
  const file = resolve("client/public", "." + imageUrl);
  const dialog = page.getByRole("dialog");
  if (option == null) {
    await expect(dialog.getByRole("button", { name: "選擇圖片（可多選）", exact: true })).toBeEnabled();
    await dialog.locator('input[type="file"][multiple]').setInputFiles(file);
  } else {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 10_000 }),
      dialog.getByRole("button", { name: `選擇方案 ${option} 的圖片`, exact: true }).click(),
    ]);
    await chooser.setFiles(file);
  }
}

/** 一般會員身分；不導頁，呼叫端自行決定要去哪一頁 */
export async function loginAsUserByCookie(page: Page) {
  await setSessionCookie(page, "e2e-user@example.com");
}

// 手機版有固定購買列（StickyBuyBar，lg:hidden），頁面上會出現兩顆「加入購物袋」，
// 所以加入購物袋一律從商品選項區 #product-options 內點，避免 strict mode 失敗。
export async function addSeededBraceletToCart(page: Page) {
  await page.goto("/products/e2e-bracelet-in-stock");
  await expect(page.getByRole("heading", { name: "E2E 現貨手鍊" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /龍蝦扣/ }).click();
  await page.locator("#product-options").getByRole("button", { name: /加入購物袋/ }).click();
  await expect(page.locator("body")).toContainText("龍蝦扣");
}

// 結帳選擇頁（/checkout/start）：未登入顯示「以訪客身分結帳」；已登入會自動轉到 /checkout
export async function proceedThroughCheckoutGate(page: Page) {
  const guestButton = page.getByRole("button", { name: "以訪客身分結帳" });
  await Promise.race([
    guestButton.waitFor({ state: "visible" }),
    page.waitForURL(/\/checkout(\?|$)/),
  ]).catch(() => {});
  if (await guestButton.isVisible().catch(() => false)) {
    await guestButton.click();
  }
  await expect(page).toHaveURL(/\/checkout(\?|$)/);
}

export async function goToCheckoutWithSeededBracelet(page: Page) {
  await addSeededBraceletToCart(page);
  await page.getByRole("button", { name: "前往結帳" }).click();
  await proceedThroughCheckoutGate(page);
  await expect(page.getByRole("heading", { name: "訂單摘要" })).toBeVisible();
}

export async function fillDomesticHomeCheckout(page: Page, email: string) {
  await page.locator('input[placeholder="請輸入真實姓名"]').fill("E2E 測試收件人");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="tel"]').fill("0912345678");
  await page.locator('input[placeholder^="郵遞區號"]').fill("100");
  await page.locator('input[placeholder^="縣市"]').fill("台北市");
  await page.locator('input[placeholder^="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder^="路名"]').fill("測試路 1 號");
}

export const transferReceiptFixture = {
  name: "transfer-receipt.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lZn+7QAAAABJRU5ErkJggg==",
    "base64",
  ),
};

export async function uploadTransferReceipt(page: Page) {
  await page.locator('input[type="file"][accept="image/*"]').setInputFiles(transferReceiptFixture);
  await expect(page.locator("body")).toContainText("已選擇截圖");
}

export async function fillTransferCheckoutFields(page: Page, lastFive = "54321") {
  await page.getByPlaceholder("請輸入 5 位數字").fill(lastFive);
  await uploadTransferReceipt(page);
}

export async function proceedToCheckoutFromCart(page: Page) {
  await page.getByRole("link", { name: "前往結帳" }).click();
  await proceedThroughCheckoutGate(page);
  await expect(page.getByRole("heading", { name: "訂單摘要" })).toBeVisible();
}

export async function createAtmHomeDeliveryOrder(page: Page, email: string) {
  await goToCheckoutWithSeededBracelet(page);
  await fillDomesticHomeCheckout(page, email);
  await page.getByRole("button", { name: /^轉帳/ }).click();
  return placeAtmOrderAndSubmitProof(page);
}

export async function placeAtmOrderAndSubmitProof(page: Page) {
  await page.getByRole("button", { name: "確認下單" }).click();
  await expect(page).toHaveURL(/\/order\//);
  await page.getByRole("textbox", { name: "轉出帳號末五碼" }).fill("54321");
  await page.getByLabel(/轉帳成功截圖/).setInputFiles(transferReceiptFixture);
  await page.getByRole("button", { name: "送出轉帳資料" }).click();
  await expect(page.getByText("已收到您的匯款末五碼", { exact: false })).toBeVisible();
  return page.url().split("/order/")[1]?.split("?")[0] ?? "";
}

/**
 * 商品頁價目表的分類分頁。要選的主題不在預設分頁時得先切換。
 * key 去掉空白，因為商品頁寫「前世今生 2」、表單寫「前世今生2」。
 */
const TAROT_TOPIC_TAB: Record<string, string> = {
  戀愛指南: "感情關係", 感情復合: "感情關係", 緣來暗戀: "感情關係",
  旺桃花運: "感情關係", 友情可貴: "感情關係", 雙向之路: "感情關係",
  財富密碼: "財富職涯", 創業衝衝: "財富職涯", 職涯探索: "財富職涯", 面試勝經: "財富職涯",
  進化人生: "人生療癒", 心靈療癒: "人生療癒", 守護神: "人生療癒",
  前世今生3: "前世流年", 前世今生2: "前世流年", 前世今生1: "前世流年",
  流年運勢3: "前世流年", 流年運勢1: "前世流年", 流年運勢2: "前世流年",
};

export async function addCustomDepositToCart(
  page: Page,
  productId: string,
  productName: string,
  options: { proceedToCheckout?: boolean; tarotTopic?: string; spec?: "手鍊" | "項鍊" | "吊飾" } = {},
) {
  const { proceedToCheckout = true } = options;
  await page.goto(`/products/${productId}`);
  await expect(page.getByRole("heading", { name: productName })).toBeVisible({ timeout: 30_000 });
  if (options.spec) {
    // 規格按鈕的可及名稱是「品項 + 價格區間」，所以用開頭比對
    await page.getByRole("button", { name: new RegExp(`^${options.spec}`) }).click();
  }
  if (options.tarotTopic) {
    const tab = TAROT_TOPIC_TAB[options.tarotTopic.replace(/\s+/g, "")];
    if (!tab) throw new Error(`未知的塔羅主題：${options.tarotTopic}`);
    // 第一個分類是預設開啟的，不用點
    if (tab !== "感情關係") {
      await page.getByRole("button", { name: tab, exact: true }).click();
    }
    await page.getByRole("button", { name: new RegExp(options.tarotTopic) }).click();
  }
  await page.locator("#product-options").getByRole("button", { name: "加入購物袋" }).click();
  await expect(page.getByRole("heading", { name: /購物袋/ })).toBeVisible();
  await expect(page.locator("body")).toContainText(productName);
  if (proceedToCheckout) {
    await proceedToCheckoutFromCart(page);
  }
}

export async function addPureCustomDepositToCart(page: Page, options: { proceedToCheckout?: boolean } = {}) {
  await addCustomDepositToCart(page, "custom-deposit-product", "客製化商品", options);
}

export async function openPendingCustomOrderForm(
  page: Page,
  orderNo: string,
  productName: string,
  // 項鍊與吊飾規格沒有手圍欄位，改用第一個步驟標題確認表單已經開啟
  options: { hasWristSize?: boolean } = {},
) {
  const { hasWristSize = true } = options;
  await page.goto(`/order/${orderNo}`);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  await dialog.getByRole("button").filter({ hasText: productName }).first().click();
  if (hasWristSize) {
    const wristInput = page.locator('input[type="number"]').first();
    await expect(wristInput).toBeVisible({ timeout: 30_000 });
    await expect(wristInput).toHaveAttribute("min", "13");
    await expect(wristInput).toHaveAttribute("max", "19");
    await expect(wristInput).toHaveAttribute("step", "0.5");
  } else {
    await expect(
      page.getByRole("heading", { name: /這次最想為自己調整的是？/ })
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('input[type="number"]')).toHaveCount(0);
  }
  await expect(page.locator("body")).not.toContainText("想一併選擇其他客製化嗎？");
}

export async function fillPureCustomOrderForm(
  page: Page,
  orderNo: string,
  options: {
    wristSize?: string;
    expectedValidationError?: string;
    focusChoices?: string[];
  } = {},
) {
  await openPendingCustomOrderForm(page, orderNo, "客製化商品");
  await expect(page.getByRole("heading", { name: "這次最想為自己調整的是？" })).toBeVisible({ timeout: 30_000 });
  const focusSection = page
    .locator("section")
    .filter({ hasText: "這次最想為自己調整的是？" });
  for (const choice of options.focusChoices ?? ["沒有想法，交給設計師"]) {
    await selectCustomFormChoice(
      focusSection.getByRole("button", { name: choice, exact: true })
    );
  }
  await selectCustomFormChoice(page
    .locator("section")
    .filter({ hasText: "希望整體設計？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true })
  );
  await page.locator('input[type="number"]').fill(options.wristSize ?? "13");
  await selectCustomFormChoice(page.getByRole("button", { name: /剛好/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "都可以" }));
  await selectCustomFormChoice(
    page.getByText("銀管", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(
    page.getByText("珠框", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(page.getByRole("button", { name: /彈力繩/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "不要吊飾", exact: true }));
  await page.getByLabel("Instagram 帳號 / LINE ID").fill("e2e_line_id");
  if (options.expectedValidationError) {
    await page.getByRole("button", { name: "送出客製需求" }).click();
    await expect(page.locator("[data-sonner-toast]")).toContainText(options.expectedValidationError);
    await expect(page).toHaveURL(/\/custom\/form\?/);
    return;
  }
  await submitCustomOrderForm(page, orderNo);
}

/** 項鍊規格：沒有手圍／鬆緊／扣具／金銀飾，只問銀管與吊飾 */
export async function fillNecklaceSpecCustomOrderForm(
  page: Page,
  orderNo: string,
  productName: string,
  customerName = "E2E 項鍊客戶",
) {
  await openPendingCustomOrderForm(page, orderNo, productName, { hasWristSize: false });
  await expect(page.getByRole("heading", { name: "訂購流程與項鍊注意事項" })).toBeVisible();
  // 項鍊沒有扣具可換，開頭說明不該出現手鍊才有的加價規則
  await expect(page.locator("body")).not.toContainText("龍蝦扣款");

  // 脈輪／生命靈數方案還是要姓名與生日
  const nameInput = page.locator('input[placeholder="請填寫真實姓名"]');
  if (await nameInput.count()) {
    await nameInput.fill(customerName);
    await page.locator('input[placeholder="例如：1995/08/22"]').fill("1994/06/18");
  }
  await selectCustomFormChoice(page
    .locator("section").filter({ hasText: "這次最想為自己調整的是？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await selectCustomFormChoice(page
    .locator("section").filter({ hasText: "希望整體設計？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await selectCustomFormChoice(
    page.getByText("銀管", { exact: true }).locator("..").getByRole("button", { name: "要", exact: true })
  );
  await selectCustomFormChoice(page.getByRole("button", { name: "不要吊飾", exact: true }));
  await page.getByLabel("Instagram 帳號 / LINE ID").fill("e2e_spec_necklace");
  await submitCustomOrderForm(page, orderNo);
}

export async function createAtmCustomDepositOrder(page: Page, email: string) {
  await addPureCustomDepositToCart(page);
  return submitAtmCustomDepositCheckout(page, email);
}

export async function submitAtmCustomDepositCheckout(page: Page, email: string) {
  await page.locator('input[placeholder="請輸入真實姓名"]').fill("E2E 客製化測試");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="tel"]').fill("0912345678");
  await page.getByRole("button", { name: /^轉帳/ }).click();
  return placeAtmOrderAndSubmitProof(page);
}

export async function fillProfileCustomOrderForm(
  page: Page,
  orderNo: string,
  productName: string,
  customerName: string,
  wristSize = "15.5",
) {
  await openPendingCustomOrderForm(page, orderNo, productName);
  await page.locator('input[placeholder="請填寫真實姓名"]').fill(customerName);
  await page.locator('input[placeholder="例如：1995/08/22"]').fill("1994/06/18");
  await selectCustomFormChoice(page
    .locator("section")
    .filter({ hasText: "這次最想為自己調整的是？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await selectCustomFormChoice(page
    .locator("section")
    .filter({ hasText: "希望整體設計？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await page.locator('input[type="number"]').fill(wristSize);
  await selectCustomFormChoice(page.getByRole("button", { name: /剛好/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "都可以" }));
  await selectCustomFormChoice(
    page.getByText("銀管", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(
    page.getByText("珠框", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(page.getByRole("button", { name: /彈力繩/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "不要吊飾" }));
  await page.getByLabel("Instagram 帳號 / LINE ID").fill("e2e_profile_line");
  await submitCustomOrderForm(page, orderNo);
}

export async function fillTarotCustomOrderForm(page: Page, orderNo: string) {
  await openPendingCustomOrderForm(page, orderNo, "塔羅 × 水晶客製化商品");
  await page.locator('input[placeholder="請填寫真實姓名"]').fill("E2E 塔羅客戶");
  await page.locator('input[placeholder="例如：1995/08/22"]').fill("1993/03/15");
  await selectCustomFormChoice(page
    .locator("section")
    .filter({ hasText: "這次最想為自己調整的是？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await selectCustomFormChoice(page
    .locator("section")
    .filter({ hasText: "希望整體設計？" })
    .getByRole("button", { name: "沒有想法，交給設計師", exact: true }));
  await page.locator('input[type="number"]').fill("19");
  await selectCustomFormChoice(page.getByRole("button", { name: /微鬆/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "都可以" }));
  await selectCustomFormChoice(
    page.getByText("銀管", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(
    page.getByText("珠框", { exact: true }).locator("..").getByRole("button", { name: "不要", exact: true })
  );
  await selectCustomFormChoice(page.getByRole("button", { name: /彈力繩/ }));
  await selectCustomFormChoice(page.getByRole("button", { name: "不要吊飾" }));
  await page.getByLabel("Instagram 帳號 / LINE ID").fill("e2e_tarot_line");
  await submitCustomOrderForm(page, orderNo);
}
