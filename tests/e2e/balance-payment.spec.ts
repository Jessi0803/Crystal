import { expect, test, type Page } from "@playwright/test";
import type { RowDataPacket } from "mysql2/promise";
import { connectToTestDatabase } from "../../scripts/test-db-helpers.mjs";
import { createAtmCustomDepositOrder, fillPureCustomOrderForm, loginAsAdminByCookie, uploadTransferReceipt } from "./helpers";
import { generateCheckMacValue } from "../../server/ecpay";

const CLEAR_QUARTZ_CHIPS_PRODUCT_ID = "prod-1781070485343";

async function connectTestDb(write = false) {
  const { connection } = await connectToTestDatabase({ write });
  return connection;
}

async function createDirectBalancePayment(options: { amount?: number; freeShippingOverride?: boolean; withPaidLimitedItem?: boolean } = {}) {
  const connection = await connectTestDb(true);
  try {
    const suffix = Date.now().toString(36).toUpperCase();
    const orderNo = `E2EBAL${suffix}`.slice(0, 32);
    const balanceOrderNo = `CB${suffix}`.slice(0, 20);
    const buyerEmail = `${orderNo.toLowerCase()}@example.com`;

    await connection.execute(
      `INSERT INTO orders (
        merchantTradeNo, paymentStatus, paymentMethod, deliveryRegion, shippingMethod,
        orderStatus, isCustomOrder, totalAmount, buyerName, buyerEmail, buyerPhone,
        shippingAddress, receiverZipCode, freeShippingOverride, confirmedAt, createdAt, updatedAt
      ) VALUES (?, 'confirmed', 'atm', 'domestic', 'home', 'deposit_paid', true, 1200,
        'E2E 尾款測試', ?, '0912345678', '台北市中正區測試路 1 號', '100', ?, NOW(), NOW(), NOW())`,
      [orderNo, buyerEmail, options.freeShippingOverride === true]
    );
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM orders WHERE merchantTradeNo = ? LIMIT 1",
      [orderNo]
    );
    const orderId = rows[0]?.id;
    await connection.execute(
      `INSERT INTO orderItems (orderId, productId, productName, quantity, unitPrice, subtotal, isPreorder)
       VALUES (?, 'custom-product-deposit', '客製化商品訂金', 1, 500, 500, false)`,
      [orderId]
    );
    if (options.withPaidLimitedItem) {
      await connection.execute(
        `INSERT INTO orderItems (orderId, productId, productName, quantity, unitPrice, subtotal)
         VALUES (?, 'e2e-monthly-sold-out', 'E2E 限量已售完商品', 1, 1800, 1800)`,
        [orderId]
      );
      await connection.execute(
        `UPDATE orders SET inventoryDeducted = true, totalAmount = totalAmount + 1800 WHERE id = ?`,
        [orderId]
      );
    }
    await connection.execute(
      `INSERT INTO orderBalancePayments (
        orderId, merchantTradeNo, amount, shippingFee, paymentFee, totalAmount,
        paymentMethod, paymentStatus, createdAt, updatedAt
      ) VALUES (?, ?, ?, 0, 0, ?, 'credit', 'pending', NOW(), NOW())`,
      [orderId, balanceOrderNo, options.amount ?? 700, options.amount ?? 700]
    );

    return { orderNo, balanceOrderNo, buyerEmail };
  } finally {
    await connection.end();
  }
}

async function openGuestBalance(page: Page, balance: { balanceOrderNo: string; buyerEmail: string }) {
  await page.goto(`/balance/${balance.balanceOrderNo}`);
  await page.getByRole("textbox", { name: "訂購 Email" }).fill(balance.buyerEmail);
  await page.getByRole("button", { name: "驗證並查看" }).click();
}

async function getOrderDeliveryState(orderNo: string) {
  const connection = await connectTestDb();
  try {
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT paymentStatus, orderStatus, shippingMethod, shippingAddress, receiverZipCode
       FROM orders WHERE merchantTradeNo = ? LIMIT 1`,
      [orderNo]
    );
    return rows[0];
  } finally {
    await connection.end();
  }
}

async function setClearQuartzChipsStock(stock: number) {
  const connection = await connectTestDb(true);
  try {
    await connection.execute(
      `UPDATE productInventory SET stock = ?, allowPreorder = false WHERE productId = ?`,
      [stock, CLEAR_QUARTZ_CHIPS_PRODUCT_ID]
    );
  } finally {
    await connection.end();
  }
}

async function getClearQuartzChipsStock() {
  const connection = await connectTestDb();
  try {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT stock FROM productInventory WHERE productId = ? LIMIT 1",
      [CLEAR_QUARTZ_CHIPS_PRODUCT_ID]
    );
    return Number(rows[0]?.stock);
  } finally {
    await connection.end();
  }
}

async function getOrderInventoryDeducted(orderNo: string) {
  const connection = await connectTestDb();
  try {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT inventoryDeducted FROM orders WHERE merchantTradeNo = ? LIMIT 1",
      [orderNo]
    );
    return Boolean(rows[0]?.inventoryDeducted);
  } finally {
    await connection.end();
  }
}

async function getBalanceAttemptNumbers(balanceOrderNo: string) {
  const connection = await connectTestDb();
  try {
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT a.merchantTradeNo
       FROM orderBalancePaymentAttempts a
       JOIN orderBalancePayments b ON b.id = a.balancePaymentId
       WHERE b.merchantTradeNo = ?
       ORDER BY a.id`,
      [balanceOrderNo]
    );
    return rows.map((row) => String(row.merchantTradeNo));
  } finally {
    await connection.end();
  }
}

async function getBalanceState(balanceOrderNo: string) {
  const connection = await connectTestDb();
  try {
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT b.merchantTradeNo, b.paymentStatus, o.shippingAddress
       FROM orderBalancePayments b
       JOIN orders o ON o.id = b.orderId
       WHERE b.merchantTradeNo = ? LIMIT 1`,
      [balanceOrderNo]
    );
    return rows[0];
  } finally {
    await connection.end();
  }
}

async function fillBalanceHomeDelivery(page: Page) {
  await page.locator('input[placeholder="郵遞區號"]').fill("100");
  await page.locator('input[placeholder="縣市"]').fill("台北市");
  await page.locator('input[placeholder="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder="路名、門牌、樓層"]').fill("重試測試路 1 號");
}

test("failed credit balance payment keeps the original link and creates a new ECPay attempt on retry", async ({ page, request }) => {
  test.setTimeout(60_000);
  const balance = await createDirectBalancePayment();
  const { balanceOrderNo } = balance;
  const postedAttempts: string[] = [];

  await page.route("https://payment-stage.ecpay.com.tw/**", async (route) => {
    const body = new URLSearchParams(route.request().postData() ?? "");
    postedAttempts.push(body.get("MerchantTradeNo") ?? "");
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>Mock ECPay checkout</p>" });
  });

  await openGuestBalance(page, balance);
  await fillBalanceHomeDelivery(page);
  await page.getByRole("button", { name: "前往信用卡付款" }).click();
  await expect.poll(() => postedAttempts.length).toBe(1);
  expect(postedAttempts[0]).not.toBe(balanceOrderNo);

  const failedPayload: Record<string, string> = {
    MerchantID: "3002607",
    MerchantTradeNo: postedAttempts[0],
    RtnCode: "10100058",
    RtnMsg: "Payment failed",
    TradeNo: "E2EFAILED001",
    TradeAmt: "830",
    PaymentType: "Credit_CreditCard",
  };
  failedPayload.CheckMacValue = generateCheckMacValue(failedPayload);
  const callback = await request.post("/api/ecpay/notify", { form: failedPayload });
  expect(await callback.text()).toBe("1|OK");

  await page.goto(`/balance/${balanceOrderNo}`);
  await expect(page.getByRole("heading", { name: "本次信用卡付款未完成" })).toBeVisible();
  await fillBalanceHomeDelivery(page);
  await page.getByRole("button", { name: "重新使用信用卡付款" }).click();
  await expect.poll(() => postedAttempts.length).toBe(2);
  expect(postedAttempts[1]).not.toBe(postedAttempts[0]);

  await expect.poll(() => getBalanceAttemptNumbers(balanceOrderNo)).toEqual(postedAttempts);

  const paidPayload: Record<string, string> = {
    MerchantID: "3002607",
    MerchantTradeNo: postedAttempts[1],
    RtnCode: "1",
    RtnMsg: "Paid",
    TradeNo: "E2EPAID001",
    TradeAmt: "830",
    PaymentType: "Credit_CreditCard",
  };
  paidPayload.CheckMacValue = generateCheckMacValue(paidPayload);
  const paidCallback = await request.post("/api/ecpay/notify", { form: paidPayload });
  expect(await paidCallback.text()).toBe("1|OK");

  await page.goto(`/balance/${balanceOrderNo}`);
  await expect(page.getByRole("heading", { name: "尾款已完成付款" })).toBeVisible();
  await expect.poll(() => getBalanceState(balanceOrderNo)).toMatchObject({
    merchantTradeNo: balanceOrderNo,
    paymentStatus: "paid",
    shippingAddress: "台北市中正區重試測試路 1 號",
  });
});

test("zero product balance still charges the selected shipping fee", async ({ page }) => {
  const balance = await createDirectBalancePayment({ amount: 0 });
  await openGuestBalance(page, balance);
  await expect(page.getByRole("heading", { name: "請確認配送資料" })).toBeVisible();
  await expect(page.locator("body")).toContainText("運費");
  await expect(page.locator("body")).toContainText("應付總額");
  await expect(page.locator("body")).toContainText("NT$ 130");
  await expect(page.getByRole("button", { name: "前往信用卡付款" })).toBeVisible();
});

test("free-shipping zero balance confirms delivery without opening a payment flow", async ({ page }) => {
  const balance = await createDirectBalancePayment({
    amount: 0,
    freeShippingOverride: true,
  });

  await openGuestBalance(page, balance);
  await expect(page.getByRole("heading", { name: "請確認配送資料" })).toBeVisible();
  await expect(page.getByText("選擇付款方式")).toHaveCount(0);
  await page.locator('input[placeholder="郵遞區號"]').fill("100");
  await page.locator('input[placeholder="縣市"]').fill("台北市");
  await page.locator('input[placeholder="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder="路名、門牌、樓層"]').fill("零尾款測試路 3 號");
  await page.getByRole("button", { name: "確認配送資料" }).click();

  await expect(page.getByRole("heading", { name: "配送資料已確認" })).toBeVisible();
  await expect.poll(() => getOrderDeliveryState(balance.orderNo)).toMatchObject({
    paymentStatus: "confirmed",
    orderStatus: "paid",
    shippingMethod: "home",
    shippingAddress: "台北市中正區零尾款測試路 3 號",
    receiverZipCode: "100",
  });
});

test("custom deposit order can receive a balance payment link and submit ATM balance transfer code", async ({ page }) => {
  test.setTimeout(90_000);
  const depositOrderNo = await createAtmCustomDepositOrder(page, `e2e-balance-${Date.now()}@example.com`);

  await expect(page.getByRole("heading", { name: "接下來，告訴我們你的故事" })).toBeVisible();
  await expect(page.locator("body")).toContainText("客製化商品");

  await loginAsAdminByCookie(page);

  await page.locator("button").filter({ hasText: depositOrderNo }).click();
  await page.getByRole("button", { name: "確認收款" }).click();
  await expect(page.locator("body")).toContainText("產生尾款／配送連結");

  await page.goto(`/order/${depositOrderNo}`);
  await fillPureCustomOrderForm(page, depositOrderNo);

  await page.goto("/admin/orders");
  await page.locator("button").filter({ hasText: depositOrderNo }).click();
  await expect(page.locator("body")).toContainText("【純客製水晶飾品諮詢表單】");

  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toMatch(/客製商品尾款|商品尾款金額/);
    await dialog.accept("700");
  });
  await page.getByRole("button", { name: "產生尾款／配送連結" }).click();
  await expect(page.locator("body")).toContainText("尾款編號：");

  const pageText = await page.locator("body").innerText();
  const balanceOrderNo = pageText.match(/尾款編號：([A-Z0-9]+)/)?.[1];
  expect(balanceOrderNo).toBeTruthy();

  await page.goto(`/balance/${balanceOrderNo}`);

  await expect(page.getByRole("heading", { name: "請完成客製化尾款" })).toBeVisible();
  await expect(page.locator("body")).toContainText("尾款小計");
  await expect(page.locator("body")).toContainText("加購白水晶碎石");
  await page.getByLabel(/加購白水晶碎石/).check();
  await expect(page.locator("body")).toContainText("NT$ 180");

  await page.getByRole("button", { name: "前往信用卡付款" }).click();
  await expect(page.locator("body")).toContainText("請輸入有效郵遞區號");

  await page.locator('input[placeholder="郵遞區號"]').fill("100");
  await page.locator('input[placeholder="縣市"]').fill("台北市");
  await page.locator('input[placeholder="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder="路名、門牌、樓層"]').fill("測試路 2 號");
  await page.getByRole("button", { name: /^轉帳/ }).click();
  await page.getByRole("button", { name: /確認使用轉帳/ }).click();

  await expect(page.locator("body")).toContainText("轉帳資訊");
  await page.locator('input[placeholder="12345"]').fill("67890");
  await uploadTransferReceipt(page);
  await page.getByRole("button", { name: "確認送出" }).click();

  await expect(page.locator("body")).toContainText("已收到您的匯款末五碼");
  await expect(page.locator("body")).toContainText("67890");

  await page.goto("/admin/orders");
  await page.locator("button").filter({ hasText: depositOrderNo }).click();
  await expect(page.locator("body")).toContainText("67890");
  page.once("dialog", async dialog => {
    expect(dialog.message()).toContain("確認已收到尾款");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "人工確認尾款已收" }).click();
  await expect(page.locator("body")).toContainText("尾款已確認收款");
  await expect(page.locator("body")).toContainText("已付款");

  await page.goto(`/balance/${balanceOrderNo}`);
  await expect(page.locator("body")).toContainText("尾款已完成付款", { timeout: 30_000 });
});

test("ATM balance payment requires transfer last five digits and receipt before submission", async ({ page }) => {
  const balance = await createDirectBalancePayment();
  await openGuestBalance(page, balance);
  await expect(page.getByRole("heading", { name: "請完成客製化尾款" })).toBeVisible();

  await page.locator('input[placeholder="郵遞區號"]').fill("100");
  await page.locator('input[placeholder="縣市"]').fill("台北市");
  await page.locator('input[placeholder="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder="路名、門牌、樓層"]').fill("測試路 2 號");
  await page.getByRole("button", { name: /^轉帳/ }).click();
  await page.getByRole("button", { name: /確認使用轉帳/ }).click();
  await expect(page.locator("body")).toContainText("轉帳資訊");

  await page.getByRole("button", { name: "確認送出" }).click();
  await expect(page.locator("body")).toContainText("請輸入正確的 5 位數字");

  await page.locator('input[placeholder="12345"]').fill("67890");
  await page.getByRole("button", { name: "確認送出" }).click();
  await expect(page.locator("body")).toContainText("請上傳轉帳成功截圖");
  await expect(page.locator("body")).not.toContainText("已收到您的匯款末五碼");

  await uploadTransferReceipt(page);
  await page.getByRole("button", { name: "確認送出" }).click();
  await expect(page.locator("body")).toContainText("已收到您的匯款末五碼");
  await expect(page.locator("body")).toContainText("67890");
});

test("an ATM balance with a sold-out deposit item deducts only the new add-on on confirmation", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Balance payment database assertions only need one browser project.",
  );

  const balance = await createDirectBalancePayment({ withPaidLimitedItem: true });
  const { orderNo, balanceOrderNo } = balance;
  await setClearQuartzChipsStock(5);

  await openGuestBalance(page, balance);
  await expect(page.getByRole("heading", { name: "請完成客製化尾款" })).toBeVisible();
  await page.getByLabel(/加購白水晶碎石/).check();
  await expect(page.locator("body")).toContainText("加購白水晶碎石");

  await page.locator('input[placeholder="郵遞區號"]').fill("100");
  await page.locator('input[placeholder="縣市"]').fill("台北市");
  await page.locator('input[placeholder="鄉鎮市區"]').fill("中正區");
  await page.locator('input[placeholder="路名、門牌、樓層"]').fill("測試路 2 號");
  await page.getByRole("button", { name: /^轉帳/ }).click();
  await page.getByRole("button", { name: /確認使用轉帳/ }).click();
  await expect(page.locator("body")).toContainText("轉帳資訊");

  await expect.poll(getClearQuartzChipsStock).toBe(5);
  await expect.poll(() => getOrderInventoryDeducted(orderNo)).toBe(true);

  await page.locator('input[placeholder="12345"]').fill("67890");
  await uploadTransferReceipt(page);
  await page.getByRole("button", { name: "確認送出" }).click();

  await expect(page.locator("body")).toContainText("已收到您的匯款末五碼");
  await expect.poll(getClearQuartzChipsStock).toBe(5);
  await expect.poll(() => getOrderInventoryDeducted(orderNo)).toBe(true);

  await loginAsAdminByCookie(page);
  const response = await page.request.post("/api/trpc/order.confirmBalanceTransfer", {
    data: { json: { merchantTradeNo: balanceOrderNo } },
  });
  expect(response.ok()).toBe(true);
  await expect.poll(getClearQuartzChipsStock).toBe(4);
  await expect.poll(() => getOrderInventoryDeducted(orderNo)).toBe(true);
});
