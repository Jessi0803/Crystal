/**
 * Admin order procedure tests
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { orderECPayPayments } from "../drizzle/schema";
import { GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";

vi.mock("./ecpayOrderPayments", () => ({
  listECPayOrderReplacements: vi.fn().mockResolvedValue([]),
  createECPayOrderReplacement: vi.fn().mockResolvedValue("REPLACEMENT001"),
}));

vi.mock("./bankAccountSettings", () => ({ paymentBankAccount: vi.fn().mockResolvedValue({ bankName: "測試銀行", accountName: "測試戶名", accountNumber: "000000000000" }) }));

vi.mock("./promotionDb", () => ({ getActivePromotion: vi.fn().mockResolvedValue(null) }));

vi.mock("./orderDb", () => ({
  setCustomFinalPrice: vi.fn(),
  getCustomQuoteSummary: vi.fn().mockResolvedValue(null),
  markOrderPaidPayPal: vi.fn().mockResolvedValue(true),
  // 真實實作只是剝掉 adminNote / customFormToken，mock 直接原樣回傳即可
  toCustomerFacingOrder: (order: unknown) => order,
  getAdminOrderSummaries: vi.fn().mockResolvedValue({
    items: [
      {
        id: 1,
        merchantTradeNo: "TEST001",
        paymentStatus: "paid",
        paymentMethod: "credit",
        totalAmount: 1280,
        buyerName: "Test User",
        buyerEmail: "test@example.com",
        buyerPhone: "0912345678",
        shippingAddress: "台北市",
        tradeNo: "ECPay001",
        paidAt: new Date("2026-04-11T10:00:00Z"),
        createdAt: new Date("2026-04-11T09:00:00Z"),
        updatedAt: new Date("2026-04-11T10:00:00Z"),
        items: [],
      },
    ],
    total: 1,
  }),
  createOrder: vi.fn(),
  getOrderWithItems: vi.fn(),
  getAdminOrderDetail: vi.fn(),
  updateOrderTransferLastFive: vi.fn(),
  confirmTransferPayment: vi.fn(),
  markOrderPaidManually: vi.fn(),
  submitOrderTransferReceipt: vi.fn(),
  getOrderStats: vi.fn(),
  getMonthlyRevenue: vi.fn(),
  getTopProducts: vi.fn(),
  getProductSalesTotals: vi.fn(),
  updateOrderStatus: vi.fn(),
  createLogisticsOrder: vi.fn(),
  isCustomDepositProduct: vi.fn(),
  createOrReplaceBalancePayment: vi.fn(),
  createBalancePaymentAttempt: vi.fn(),
  getBalancePaymentDetail: vi.fn(),
  updateBalancePaymentTransferCode: vi.fn(),
  confirmBalanceTransfer: vi.fn(),
  settleZeroBalancePayment: vi.fn(),
  saveCustomConsultationNote: vi.fn(),
}));

vi.mock("./db", () => ({
  getDb: vi.fn(),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./ecpay", () => ({
  generateMerchantTradeNo: vi.fn().mockReturnValue("MOCK001"),
  buildCreditPaymentParams: vi.fn().mockReturnValue({}),
  queryECPayTradeStatus: vi.fn(),
  ECPAY_CONFIG: { PaymentURL: "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5" },
  usePaymentSandbox: false,
}));

vi.mock("./inventoryDb", () => ({
  deductInventoryAfterBalancePayment: vi.fn(),
  deductInventoryAfterPayment: vi.fn(),
  restoreInventoryOnCancel: vi.fn(),
  ensureOrdersColumns: vi.fn(),
  getProductAvailability: vi.fn(),
}));

vi.mock("./ecpayLogistics", async (importOriginal) => ({
  EcpayLogisticsError: (await importOriginal<typeof import("./ecpayLogistics")>()).EcpayLogisticsError,
  buildPrintTradeDocURL: vi.fn(),
  createCVSLogisticsOrder: vi.fn(),
  createHomeLogisticsOrder: vi.fn(),
  fetchPrintTradeDocument: vi.fn(),
  useLogisticsSandbox: true,
}));

vi.mock("./_core/paypal", async importOriginal => ({
  ...(await importOriginal<typeof import("./_core/paypal")>()),
  getPayPalOrderDetails: vi.fn(),
  createPayPalCheckoutOrder: vi.fn(),
  verifyPayPalOrderBelongsToMerchant: vi.fn(),
  capturePayPalOrder: vi.fn(),
}));

vi.mock("./customerOrderNotification", () => ({
  notifyCustomerOrderPlacedSafely: vi.fn(),
  notifyCustomerOrderShippedSafely: vi.fn(),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn(),
}));

vi.mock("./couponDb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./couponDb")>();
  return {
    ...actual,
    claimBalanceCoupon: vi.fn().mockResolvedValue(null),
    getBalanceCoupon: vi.fn().mockResolvedValue(null),
    getCouponForCheckout: vi.fn(),
    reserveCoupon: vi.fn(),
    attachReservedCouponToOrder: vi.fn(),
    cancelCouponReservation: vi.fn(),
    markCouponUsedForOrderSafely: vi.fn(),
    releaseCouponsForOrdersSafely: vi.fn(),
  };
});

import {
  createOrder,
  markOrderPaidPayPal,
  isCustomDepositProduct,
  getAdminOrderSummaries,
  getOrderWithItems,
  getBalancePaymentDetail,
  createBalancePaymentAttempt,
  confirmBalanceTransfer,
  settleZeroBalancePayment,
  saveCustomConsultationNote,
  createOrReplaceBalancePayment,
} from "./orderDb";
import { getDb } from "./db";
import { listECPayOrderReplacements, createECPayOrderReplacement } from "./ecpayOrderPayments";
import { appRouter } from "./appRouter";
import { deductInventoryAfterBalancePayment, deductInventoryAfterPayment, getProductAvailability } from "./inventoryDb";
import {
  capturePayPalOrder,
  getPayPalOrderDetails,
  verifyPayPalOrderBelongsToMerchant,
} from "./_core/paypal";
import { buildCreditPaymentParams, queryECPayTradeStatus } from "./ecpay";
import { createCVSLogisticsOrder, EcpayLogisticsError, fetchPrintTradeDocument } from "./ecpayLogistics";
import { isUnexpectedInternalError, PUBLIC_INTERNAL_ERROR_MESSAGE } from "./_core/trpc";
import { storagePut } from "./storage";
import {
  attachReservedCouponToOrder,
  cancelCouponReservation,
  CouponError,
  getCouponForCheckout,
  markCouponUsedForOrderSafely,
  releaseCouponsForOrdersSafely,
  reserveCoupon,
} from "./couponDb";
import { notifyCustomerOrderPlacedSafely, notifyCustomerOrderShippedSafely } from "./customerOrderNotification";

const getAdminOrderSummariesMock = vi.mocked(getAdminOrderSummaries);
const createOrderMock = vi.mocked(createOrder);
const getOrderWithItemsMock = vi.mocked(getOrderWithItems);
const getBalancePaymentDetailMock = vi.mocked(getBalancePaymentDetail);
const createBalancePaymentAttemptMock = vi.mocked(createBalancePaymentAttempt);
const buildCreditPaymentParamsMock = vi.mocked(buildCreditPaymentParams);
const confirmBalanceTransferMock = vi.mocked(confirmBalanceTransfer);
const settleZeroBalancePaymentMock = vi.mocked(settleZeroBalancePayment);
const createOrReplaceBalancePaymentMock = vi.mocked(createOrReplaceBalancePayment);
const getDbMock = vi.mocked(getDb);
const getProductAvailabilityMock = vi.mocked(getProductAvailability);
const verifyPayPalOrderBelongsToMerchantMock = vi.mocked(verifyPayPalOrderBelongsToMerchant);
const capturePayPalOrderMock = vi.mocked(capturePayPalOrder);
const storagePutMock = vi.mocked(storagePut);
const notifyCustomerOrderPlacedSafelyMock = vi.mocked(notifyCustomerOrderPlacedSafely);
const notifyCustomerOrderShippedSafelyMock = vi.mocked(notifyCustomerOrderShippedSafely);
const deductInventoryAfterBalancePaymentMock = vi.mocked(deductInventoryAfterBalancePayment);
const getCouponForCheckoutMock = vi.mocked(getCouponForCheckout);
const reserveCouponMock = vi.mocked(reserveCoupon);
const attachReservedCouponToOrderMock = vi.mocked(attachReservedCouponToOrder);
const cancelCouponReservationMock = vi.mocked(cancelCouponReservation);
const markCouponUsedForOrderMock = vi.mocked(markCouponUsedForOrderSafely);
const releaseCouponsForOrdersMock = vi.mocked(releaseCouponsForOrdersSafely);
const isCustomDepositProductMock = vi.mocked(isCustomDepositProduct);

function createCaller(user: { id: number; role: string } | null) {
  return appRouter.createCaller({
    user: user as any,
    req: {} as any,
    res: {} as any,
  });
}

function createQueryChain<T>(result: T) {
  const chain: any = {
    from: vi.fn(() => chain),
    leftJoin: vi.fn(() => chain),
    for: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    then: (resolve: (value: T) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
    catch: (reject: (reason: unknown) => unknown) => Promise.resolve(result).catch(reject),
    finally: (handler: () => unknown) => Promise.resolve(result).finally(handler),
  };
  return chain;
}

function createMockDb(selectResults: unknown[]) {
  const queue = [...selectResults];
  const deleteChain = {
    where: vi.fn().mockResolvedValue(undefined),
  };

  const db: any = {
    select: vi.fn(() => createQueryChain(queue.shift() ?? [])),
    delete: vi.fn(() => deleteChain),
  };
  db.transaction = vi.fn(async (callback: (tx: typeof db) => unknown) => callback(db));
  return db;
}

function createMutationMockDb(selectResults: unknown[]) {
  const queue = [...selectResults];
  const insertChain = {
    values: vi.fn().mockResolvedValue(undefined),
  };
  const updateChain = {
    set: vi.fn(() => updateChain),
    where: vi.fn().mockResolvedValue(undefined),
  };
  const deleteChain = {
    where: vi.fn().mockResolvedValue(undefined),
  };

  const db: any = {
    select: vi.fn(() => createQueryChain(queue.shift() ?? [])),
    insert: vi.fn(() => insertChain),
    update: vi.fn(() => updateChain),
    delete: vi.fn(() => deleteChain),
    execute: vi.fn().mockResolvedValue(undefined),
    insertChain,
    updateChain,
    deleteChain,
  };
  db.transaction = vi.fn(async (callback: (tx: typeof db) => unknown) => callback(db));
  return db;
}

function createPublicCaller() {
  return appRouter.createCaller({
    user: null,
    req: {
      get: (name: string) => (name === "host" ? "example.test" : undefined),
      protocol: "https",
    } as any,
    res: {} as any,
  });
}

const receiptBase64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lZn+7QAAAABJRU5ErkJggg==";

function checkoutInput(paymentMethod: "atm" | "credit" = "atm") {
  return {
    buyerName: "通知測試顧客",
    buyerEmail: "notify@example.com",
    buyerPhone: "0912345678",
    checkoutRegion: "domestic" as const,
    paymentMethod,
    shippingMethod: "home" as const,
    shippingAddress: "台北市中正區測試路 1 號",
    receiverZipCode: "100",
    ...(paymentMethod === "atm"
      ? {
          transferLastFive: "54321",
          transferReceiptImageBase64: receiptBase64,
          transferReceiptImageContentType: "image/png",
          transferReceiptImageFilename: "receipt.png",
        }
      : {}),
    items: [
      {
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1280,
        quantity: 1,
        image: "",
      },
    ],
    origin: "https://example.test",
  };
}

function mockAvailableProducts() {
  getProductAvailabilityMock.mockResolvedValue({
    available: true,
    stock: 10,
    isPreorder: false,
    preorderNote: null,
    isMonthlyLimited: false,
  });
}

describe("2027 gift bundle checkout and consultation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveCustomConsultationNote).mockResolvedValue(true);
    createOrderMock.mockResolvedValue(101);
    isCustomDepositProductMock.mockReturnValue(false);
    mockAvailableProducts();
    getDbMock.mockResolvedValue(createMutationMockDb([
      [{
        id: GIFT_BUNDLE_2027_PRODUCT_ID,
        name: "2027 大禮包",
        price: 2999,
        image: "/images/gift-bundle.jpg",
        active: true,
        category: "other",
        purchaseOptions: [
          { id: "gift-2027-standard", label: "組合 1", price: 2999 },
          { id: "gift-2027-ritual", label: "組合 2", price: 3599 },
        ],
      }],
      [{ id: GIFT_BUNDLE_2027_PRODUCT_ID, twoItemFreeShippingEligible: true }],
    ]) as any);
  });

  it.each([["gift-2027-standard", 2999], ["gift-2027-ritual", 3599]])(
    "charges the configured plan price and records delivery for %s",
    async (purchaseOptionId, unitPrice) => {
      const checkout = checkoutInput("credit");
      await createPublicCaller().order.createAndPay({
        ...checkout,
        items: [{ ...checkout.items[0], id: GIFT_BUNDLE_2027_PRODUCT_ID, price: 1, purchaseOptionId }],
      });

      expect(createOrderMock).toHaveBeenCalledWith(
        expect.objectContaining({ isCustomOrder: false, shippingAddress: checkout.shippingAddress }),
        expect.arrayContaining([expect.objectContaining({ productId: GIFT_BUNDLE_2027_PRODUCT_ID, purchaseOptionId, unitPrice })])
      );
    }
  );

  it("stores the current product image when the shopping bag still contains an old Drive link", async () => {
    const checkout = checkoutInput("credit");
    await createPublicCaller().order.createAndPay({
      ...checkout,
      items: [{
        ...checkout.items[0],
        id: GIFT_BUNDLE_2027_PRODUCT_ID,
        purchaseOptionId: "gift-2027-standard",
        image: "https://drive.google.com/thumbnail?id=old-image&sz=w1600",
      }],
    });

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining([expect.objectContaining({ productImage: "/images/gift-bundle.jpg" })])
    );
  });

  it("requires a bundle plan and rejects combining it with an existing deposit item", async () => {
    const caller = createPublicCaller();
    const checkout = checkoutInput("credit");
    const gift = { ...checkout.items[0], id: GIFT_BUNDLE_2027_PRODUCT_ID };
    await expect(caller.order.createAndPay({ ...checkout, items: [gift] })).rejects.toThrow("請選擇 2027 大禮包的購買組合");
    await expect(caller.order.createAndPay({
      ...checkout,
      items: [{ ...gift, purchaseOptionId: "gift-2027-standard" }, { ...gift, id: "custom-deposit-product" }],
    })).rejects.toThrow("請與訂製訂金商品分開結帳");
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it.each(["gift-2027-standard", "gift-2027-ritual"])(
    "rejects a stale cart for %s at the cutoff even if the product is still marked active",
    async purchaseOptionId => {
      getDbMock.mockResolvedValue(createMutationMockDb([[{
        id: GIFT_BUNDLE_2027_PRODUCT_ID,
        name: "2027 大禮包",
        active: true,
        scheduledUnpublishAt: new Date(),
      }]]) as any);
      const checkout = checkoutInput("credit");

      await expect(createPublicCaller().order.createAndPay({
        ...checkout,
        items: [{ ...checkout.items[0], id: GIFT_BUNDLE_2027_PRODUCT_ID, purchaseOptionId }],
      })).rejects.toThrow("「2027 大禮包」已下架，請從購物袋移除。");

      expect(createOrderMock).not.toHaveBeenCalled();
    },
  );

  it("opens both plans after transfer proof is submitted and enforces the wish for plan 2", async () => {
    const order = {
      merchantTradeNo: "GIFT2027",
      buyerEmail: "gift@example.com",
      paymentStatus: "pending",
      orderStatus: "pending_payment",
      isCustomOrder: false,
      customerNote: null,
      items: [
        { id: 11, productId: GIFT_BUNDLE_2027_PRODUCT_ID, purchaseOptionId: "gift-2027-standard", quantity: 1 },
        { id: 12, productId: GIFT_BUNDLE_2027_PRODUCT_ID, purchaseOptionId: "gift-2027-ritual", quantity: 2 },
      ],
    } as NonNullable<Awaited<ReturnType<typeof getOrderWithItems>>>;
    const submit = createPublicCaller().order.submitCustomConsultation;
    const request = {
      merchantTradeNo: order.merchantTradeNo,
      buyerEmail: order.buyerEmail,
      productId: GIFT_BUNDLE_2027_PRODUCT_ID,
      orderItemId: 12,
      itemIndex: 2,
      customerNote: "姓名：林小姐",
    };

    getOrderWithItemsMock.mockResolvedValue(order);
    await expect(submit({ ...request, wish: "一切順利" })).rejects.toThrow("請先完成付款");

    getOrderWithItemsMock.mockResolvedValue({ ...order, paymentStatus: "transfer_pending" });
    await expect(submit({ ...request, wish: "   " })).rejects.toThrow("請填寫一個魔法儀式願望");
    await expect(submit({ ...request, itemIndex: 3, wish: "一切順利" })).rejects.toThrow("件數與訂單商品不符");
    await expect(submit({ ...request, orderItemId: 11, itemIndex: 1 })).resolves.toEqual({ success: true });
    await expect(submit({ ...request, wish: "  一切順利  " })).resolves.toEqual({ success: true });
    expect(saveCustomConsultationNote).toHaveBeenCalledTimes(2);
    expect(saveCustomConsultationNote).toHaveBeenNthCalledWith(1, expect.objectContaining({ orderItemId: 11, customerNote: request.customerNote }));
    expect(saveCustomConsultationNote).toHaveBeenNthCalledWith(2, expect.objectContaining({ orderItemId: 12, itemIndex: 2, customerNote: `${request.customerNote}\n\n魔法儀式願望：一切順利` }));
  });
});

describe("order.listOrders (admin procedure)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("未登入時應拋出 FORBIDDEN（adminProcedure 統一以 FORBIDDEN 拒絕）", async () => {
    const caller = createCaller(null);
    await expect(caller.order.listOrders({ status: "all" })).rejects.toThrow(TRPCError);
    await expect(caller.order.listOrders({ status: "all" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("非 admin 角色應拋出 FORBIDDEN", async () => {
    const caller = createCaller({ id: 2, role: "user" });
    await expect(caller.order.listOrders({ status: "all" })).rejects.toThrow(TRPCError);
    await expect(caller.order.listOrders({ status: "all" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("admin 角色可正常取得訂單列表", async () => {
    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.listOrders({ status: "all" });

    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.items[0].merchantTradeNo).toBe("TEST001");
    expect(result.items[0].paymentStatus).toBe("paid");
  });

  it("admin 可依狀態篩選訂單", async () => {
    const caller = createCaller({ id: 1, role: "admin" });
    await caller.order.listOrders({ status: "paid" });

    expect(getAdminOrderSummariesMock).toHaveBeenCalledWith(100, 0, "paid");
  });

  it("admin 可指定 limit 數量", async () => {
    const caller = createCaller({ id: 1, role: "admin" });
    await caller.order.listOrders({ status: "all", limit: 50 });

    expect(getAdminOrderSummariesMock).toHaveBeenCalledWith(50, 0, "all");
  });
});

describe("order notification timing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDbMock.mockResolvedValue(createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1280,
        image: "",
        active: true,
        wristSizePriceRules: [],
        purchaseOptions: [],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]) as any);
    createOrderMock.mockResolvedValue(101);
    storagePutMock.mockResolvedValue({ url: "https://example.test/receipt.png", key: "receipt.png" });
    mockAvailableProducts();
  });

  it("ATM checkout creates a pending order without accepting pre-order transfer evidence", async () => {
    const caller = createPublicCaller();

    await caller.order.createAndPay(checkoutInput("atm"));

    expect(createOrderMock).toHaveBeenCalledWith(expect.objectContaining({ paymentStatus: "pending", transferLastFive: undefined, transferReceiptUrl: undefined }), expect.any(Array));
    expect(storagePutMock).not.toHaveBeenCalled();
    expect(notifyCustomerOrderPlacedSafelyMock).toHaveBeenCalledWith(101);
  });

  it("credit-card checkout creates the order without sending the placed notification immediately", async () => {
    const caller = createPublicCaller();

    await caller.order.createAndPay(checkoutInput("credit"));

    expect(createOrderMock).toHaveBeenCalled();
    expect(notifyCustomerOrderPlacedSafelyMock).not.toHaveBeenCalled();
  });

  it("PayPal checkout notifies only after capture succeeds", async () => {
    const caller = createPublicCaller();
    getOrderWithItemsMock.mockResolvedValue({
      id: 202,
      merchantTradeNo: "PAYPAL001",
      paymentMethod: "paypal",
      paymentStatus: "pending",
      buyerName: "PayPal 顧客",
      buyerEmail: "paypal@example.com",
      buyerPhone: "0912345678",
      shippingMethod: "home",
      deliveryRegion: "overseas",
      orderStatus: "pending_payment",
      totalAmount: 1880,
      items: [],
      logistics: null,
      balancePayment: null,
    } as Awaited<ReturnType<typeof getOrderWithItems>>);
    verifyPayPalOrderBelongsToMerchantMock.mockResolvedValue(undefined);
    capturePayPalOrderMock.mockResolvedValue({
      status: "completed",
      captureId: "CAPTURE001",
      raw: { id: "PAYPAL-ORDER-001" },
    });

    await caller.order.capturePayPal({
      merchantTradeNo: "PAYPAL001",
      paypalOrderId: "PAYPAL-ORDER-001",
    });

    expect(notifyCustomerOrderPlacedSafelyMock).toHaveBeenCalledWith(202);
  });
});

describe("order.createAndPay security regression coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createOrderMock.mockResolvedValue(101);
    mockAvailableProducts();
  });

  it("does not trust a client-supplied price for a normal product", async () => {
    const db = createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1280,
        image: "",
        active: true,
        wristSizePriceRules: [],
        purchaseOptions: [],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const input = checkoutInput("credit");
    input.items[0].price = 1;

    await createPublicCaller().order.createAndPay(input);

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 1410 }),
      expect.arrayContaining([
        expect.objectContaining({ productId: "bracelet-1", unitPrice: 1280, subtotal: 1280 }),
      ])
    );
  });

  it("recalculates wrist-size tiers and clasp surcharge from server product settings", async () => {
    const db = createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1580,
        image: "",
        active: true,
        category: "healing",
        claspOptions: ["elastic", "lobster", "magnetic"],
        wristSizeMin: 13,
        wristSizeMax: 19,
        wristSizePriceRules: [
          { maxWristSize: 13.5, price: 1480 },
          { maxWristSize: 17, price: 1580 },
          { maxWristSize: 19, price: 1680 },
        ],
        purchaseOptions: [],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const input = checkoutInput("credit");
    input.items = [
      {
        id: "bracelet-1-small",
        baseProductId: "bracelet-1",
        name: "偽造商品名稱（任意前端文字）",
        price: 1,
        quantity: 1,
        image: "",
        wristSize: "13",
        claspType: "elastic",
        fitPreference: "loose",
      },
      {
        id: "bracelet-1-medium-lobster",
        baseProductId: "bracelet-1",
        name: "通知測試手鍊（手圍 14cm）（龍蝦扣）",
        price: 999999,
        quantity: 1,
        image: "",
        wristSize: "14",
        claspType: "lobster",
        fitPreference: "just-right",
      },
      {
        id: "bracelet-1-large-magnetic",
        baseProductId: "bracelet-1",
        name: "通知測試手鍊（手圍 18cm）（磁扣）",
        price: 1,
        quantity: 1,
        image: "",
        wristSize: "18",
        claspType: "magnetic",
        fitPreference: "loose",
      },
    ] as typeof input.items;

    await createPublicCaller().order.createAndPay(input);

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 5140 }),
      expect.arrayContaining([
        expect.objectContaining({
          productId: "bracelet-1",
          productName: "通知測試手鍊（手圍 13cm）（微鬆）",
          unitPrice: 1480,
          subtotal: 1480,
          configurationSnapshot: {
            version: 1,
            baseProductName: "通知測試手鍊",
            spec: null,
            purchaseOption: null,
            wristSizes: [{ key: "wrist", label: "手圍", value: 13, unit: "cm" }],
            clasp: { code: "elastic", label: "彈力繩", surcharge: 0 },
            fitPreference: { code: "loose", label: "微鬆" },
            pricing: { basePrice: 1480, claspSurcharge: 0, unitPrice: 1480 },
          },
        }),
        expect.objectContaining({
          productId: "bracelet-1",
          productName: "通知測試手鍊（手圍 14cm）（龍蝦扣）（剛好）",
          unitPrice: 1780,
          subtotal: 1780,
        }),
        expect.objectContaining({
          productId: "bracelet-1",
          productName: "通知測試手鍊（手圍 18cm）（磁扣）（微鬆）",
          unitPrice: 1880,
          subtotal: 1880,
        }),
      ])
    );
    expect(buildCreditPaymentParamsMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 5140 })
    );
  });

  it("builds a purchase-option item name only from server labels and validated selections", async () => {
    const db = createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1000,
        image: "",
        active: true,
        category: "healing",
        claspOptions: ["elastic", "lobster", "magnetic"],
        wristSizeMin: 13,
        wristSizeMax: 19,
        showFitPreference: true,
        wristSizePriceRules: [],
        purchaseOptions: [{
          id: "single",
          label: "單條方案",
          price: 1200,
          active: true,
          wristSizePriceRules: [
            { maxWristSize: 13.5, price: 1100 },
            { maxWristSize: 19, price: 1300 },
          ],
        }],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const input = checkoutInput("credit");
    input.items = [{
      id: "forged-cart-id",
      baseProductId: "bracelet-1",
      purchaseOptionId: "single",
      purchaseOptionLabel: "偽造方案名稱",
      name: "偽造商品名稱（偽造規格）",
      price: 1,
      quantity: 1,
      image: "",
      wristSize: "13.5",
      claspType: "lobster",
      fitPreference: "loose",
    }] as typeof input.items;

    await createPublicCaller().order.createAndPay(input);

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.arrayContaining([
        expect.objectContaining({
          productId: "bracelet-1",
          productName: "通知測試手鍊（單條方案）（手圍 13.5cm）（龍蝦扣）（微鬆）",
          unitPrice: 1300,
        }),
      ])
    );
  });

  it("uses server group labels when building a combo item name", async () => {
    const db = createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1000,
        image: "",
        active: true,
        category: "healing",
        claspOptions: ["elastic", "lobster", "magnetic"],
        wristSizeMin: 13,
        wristSizeMax: 19,
        showFitPreference: true,
        wristSizePriceRules: [],
        purchaseOptions: [{
          id: "pair",
          label: "雙人方案",
          type: "combo",
          price: 2200,
          active: true,
          wristSizeGroups: [
            { id: "first", label: "第一條手圍", wristSizePriceRules: [{ maxWristSize: 19, price: 1100 }] },
            { id: "second", label: "第二條手圍", wristSizePriceRules: [{ maxWristSize: 19, price: 1200 }] },
          ],
        }],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const input = checkoutInput("credit");
    input.items = [{
      id: "forged-combo-id",
      baseProductId: "bracelet-1",
      purchaseOptionId: "pair",
      purchaseOptionLabel: "偽造雙人方案",
      name: "偽造商品名稱",
      price: 1,
      quantity: 1,
      image: "",
      wristSizeSelections: [
        { id: "first", label: "偽造欄位一", value: "13" },
        { id: "second", label: "偽造欄位二", value: "14.5" },
      ],
      claspType: "elastic",
      fitPreference: "just-right",
    }] as typeof input.items;

    await createPublicCaller().order.createAndPay(input);

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.any(Object),
      expect.arrayContaining([
        expect.objectContaining({
          productId: "bracelet-1",
          productName: "通知測試手鍊（雙人方案）（第一條手圍 13cm）（第二條手圍 14.5cm）（剛好）",
          unitPrice: 2300,
        }),
      ])
    );
  });

  it("rejects zero, negative, fractional, and unreasonably large quantities", async () => {
    getDbMock.mockResolvedValue(null as any);
    const caller = createPublicCaller();

    for (const quantity of [0, -1, 1.5, 10_001]) {
      const input = checkoutInput("credit");
      input.items[0].quantity = quantity;
      await expect(caller.order.createAndPay(input)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    }

    expect(createOrderMock).not.toHaveBeenCalled();
  });
});

describe("order public access security regression coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not expose an order to an anonymous caller holding only its order number", async () => {
    getOrderWithItemsMock.mockResolvedValue({
      id: 501,
      userId: 77,
      merchantTradeNo: "PRIVATE001",
      buyerName: "Private Customer",
      buyerEmail: "private@example.com",
      buyerPhone: "0912345678",
      shippingAddress: "台北市測試地址",
      customerNote: "private custom consultation",
      items: [],
      logistics: null,
      balancePayment: null,
    } as Awaited<ReturnType<typeof getOrderWithItems>>);

    await expect(
      createPublicCaller().order.getOrder({ merchantTradeNo: "PRIVATE001" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("keeps legacy guest orders accessible after the buyer verifies the order email", async () => {
    getOrderWithItemsMock.mockResolvedValue({
      id: 502,
      userId: null,
      merchantTradeNo: "GUEST001",
      buyerName: "Guest Customer",
      buyerEmail: "guest@example.com",
      buyerPhone: "0912345678",
      shippingAddress: "台北市測試地址",
      customerNote: null,
      items: [],
      logistics: null,
      balancePayment: null,
    } as Awaited<ReturnType<typeof getOrderWithItems>>);

    await expect(
      createPublicCaller().order.getOrder({
        merchantTradeNo: "GUEST001",
        buyerEmail: " Guest@Example.com ",
      })
    ).resolves.toMatchObject({ merchantTradeNo: "GUEST001" });
  });
});

describe("order.deleteCancelledOrders (admin procedure)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("批次刪除已取消訂單與相關資料，包含綠界付款紀錄", async () => {
    const db = createMockDb([
      [
        { id: 10, orderStatus: "cancelled", merchantTradeNo: "CANCEL001" },
        { id: 11, orderStatus: "cancelled", merchantTradeNo: "CANCEL002" },
      ],
      [{ id: 10 }, { id: 11 }],
      [{ groupId: 7 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.deleteCancelledOrders({ orderIds: [10, 11] });

    expect(result).toEqual({ success: true, deletedCount: 2 });
    expect(releaseCouponsForOrdersMock).toHaveBeenCalledWith([10, 11], expect.objectContaining({ includeUsed: true }));
    expect(db.select).toHaveBeenCalledTimes(3);
    expect(db.delete).toHaveBeenCalledTimes(7);
    expect(db.delete).toHaveBeenCalledWith(orderECPayPayments);
  });

  it("管理員可單筆刪除已取消訂單與相關綠界付款紀錄", async () => {
    const db = createMockDb([
      [{ id: 10, orderStatus: "cancelled" }],
      [{ id: 10 }],
      [],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await expect(createCaller({ id: 1, role: "admin" }).order.deleteCancelledOrder({ orderId: 10 }))
      .resolves.toEqual({ success: true });
    expect(db.delete).toHaveBeenCalledWith(orderECPayPayments);
    expect(releaseCouponsForOrdersMock).toHaveBeenCalledWith([10], expect.objectContaining({ includeUsed: true }));
  });

  it("混入非已取消訂單時不刪除", async () => {
    const db = createMockDb([
      [
        { id: 10, orderStatus: "cancelled", merchantTradeNo: "CANCEL001" },
        { id: 12, orderStatus: "paid", merchantTradeNo: "PAID001" },
      ],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });

    await expect(caller.order.deleteCancelledOrders({ orderIds: [10, 12] })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(db.delete).not.toHaveBeenCalled();
  });
});

describe("order fulfillment first-phase rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks logistics creation when a custom order has no explicit balance settlement", async () => {
    const db = createMutationMockDb([
      [{ id: 91, merchantTradeNo: "CUSTOM-NO-BALANCE", shippingMethod: "home" }],
      [],
      [{
        id: 91,
        merchantTradeNo: "CUSTOM-NO-BALANCE",
        paymentStatus: "paid",
        orderStatus: "deposit_paid",
        isCustomOrder: true,
      }],
      [],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await expect(
      createCaller({ id: 1, role: "admin" }).order.createLogistics({ orderId: 91 })
    ).rejects.toThrow("尚未設定尾款");
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("records an explicit zero-balance settlement with the acting admin", async () => {
    const db = createMutationMockDb([[]]);
    getDbMock.mockResolvedValue(db as any);
    settleZeroBalancePaymentMock.mockResolvedValue({ merchantTradeNo: "CZZERO001" });

    const result = await createCaller({ id: 7, role: "admin" }).order.settleZeroBalance({
      orderId: 91,
      note: "設計師確認無尾款",
    });

    expect(result).toEqual({ success: true, merchantTradeNo: "CZZERO001" });
    expect(settleZeroBalancePaymentMock).toHaveBeenCalledWith(91, {
      adminUserId: 7,
      note: "設計師確認無尾款",
    });
  });

  it("allows an admin to create a delivery link with a zero product balance", async () => {
    const db = createMutationMockDb([[]]);
    getDbMock.mockResolvedValue(db as any);
    createOrReplaceBalancePaymentMock.mockResolvedValue({
      merchantTradeNo: "CBZERODELIVERY001",
      amount: 0,
    } as any);
    const caller = appRouter.createCaller({
      user: { id: 7, role: "admin" } as any,
      req: {
        get: (name: string) => (name === "host" ? "example.test" : undefined),
        protocol: "https",
      } as any,
      res: {} as any,
    });

    const result = await caller.order.createBalancePaymentLink({ orderId: 91, amount: 0 });

    expect(createOrReplaceBalancePaymentMock).toHaveBeenCalledWith({ orderId: 91, amount: 0 });
    expect(result).toMatchObject({
      merchantTradeNo: "CBZERODELIVERY001",
      amount: 0,
      paymentLink: "https://example.test/balance/CBZERODELIVERY001",
    });
  });

  it("allows an admin to confirm a pending balance without a receipt or last-five code", async () => {
    confirmBalanceTransferMock.mockResolvedValue(undefined);

    await createCaller({ id: 8, role: "admin" }).order.confirmBalanceTransfer({
      merchantTradeNo: "CBLINE001",
      note: "LINE 管理員確認",
    });

    expect(confirmBalanceTransferMock).toHaveBeenCalledWith("CBLINE001", {
      adminUserId: 8,
      note: "LINE 管理員確認",
    });
    expect(deductInventoryAfterBalancePaymentMock).not.toHaveBeenCalled();
  });

  it("blocks a manual shipped status while a custom balance is still pending", async () => {
    const db = createMutationMockDb([
      [{ id: 92, merchantTradeNo: "CUSTOM-PENDING-BALANCE" }],
      [],
      [{
        id: 92,
        merchantTradeNo: "CUSTOM-PENDING-BALANCE",
        paymentStatus: "confirmed",
        orderStatus: "deposit_paid",
        isCustomOrder: true,
      }],
      [{ orderId: 92, paymentStatus: "pending" }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await expect(
      createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 92, status: "shipped" })
    ).rejects.toThrow("尾款尚未完成");
    expect(db.update).not.toHaveBeenCalled();
  });

  it("allows fulfillment after an explicit zero balance has been marked paid", async () => {
    const db = createMutationMockDb([
      [{ id: 93, merchantTradeNo: "CUSTOM-ZERO-BALANCE" }],
      [],
      [{
        id: 93,
        merchantTradeNo: "CUSTOM-ZERO-BALANCE",
        paymentStatus: "confirmed",
        orderStatus: "paid",
        isCustomOrder: true,
      }],
      [{ orderId: 93, paymentStatus: "paid" }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 93, status: "shipped" });

    expect(db.updateChain.set).toHaveBeenCalledWith({ orderStatus: "shipped" });
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledWith(93);
  });

  it("syncs a manually shipped merged order group after all payments are settled", async () => {
    const db = createMutationMockDb([
      [{ id: 1, merchantTradeNo: "MERGE-MAIN" }],
      [{ groupId: 50, mainOrderId: 1 }],
      [{ orderId: 1 }, { orderId: 2 }],
      [
        { id: 1, merchantTradeNo: "MERGE-MAIN", paymentStatus: "paid", orderStatus: "paid", isCustomOrder: true },
        { id: 2, merchantTradeNo: "MERGE-MEMBER", paymentStatus: "paid", orderStatus: "paid", isCustomOrder: false },
      ],
      [{ orderId: 1, paymentStatus: "paid" }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 1, status: "shipped" });

    expect(db.updateChain.set).toHaveBeenCalledWith({ orderStatus: "shipped" });
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledTimes(2);
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledWith(1);
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledWith(2);
  });

  it("uses only the merged main order balance when an old member balance is still pending", async () => {
    const db = createMutationMockDb([
      [{ id: 1, merchantTradeNo: "MERGE-MAIN" }],
      [{ groupId: 50, mainOrderId: 1 }],
      [{ orderId: 1 }, { orderId: 2 }],
      [
        { id: 1, merchantTradeNo: "MERGE-MAIN", paymentStatus: "paid", orderStatus: "paid", isCustomOrder: true },
        { id: 2, merchantTradeNo: "MERGE-MEMBER", paymentStatus: "paid", orderStatus: "paid", isCustomOrder: true },
      ],
      [
        { orderId: 1, paymentStatus: "paid" },
        { orderId: 2, paymentStatus: "pending" },
      ],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 1, status: "shipped" });

    expect(db.updateChain.set).toHaveBeenCalledWith({ orderStatus: "shipped" });
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledTimes(2);
  });

  it("allows a paid overseas order to be marked shipped without a logistics record", async () => {
    const db = createMutationMockDb([
      [{ id: 71, merchantTradeNo: "OVERSEAS001" }],
      [],
      [{
        id: 71,
        merchantTradeNo: "OVERSEAS001",
        paymentStatus: "paid",
        orderStatus: "paid",
        isCustomOrder: false,
      }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 71, status: "shipped" });

    expect(db.updateChain.set).toHaveBeenCalledWith({ orderStatus: "shipped" });
    expect(notifyCustomerOrderShippedSafelyMock).toHaveBeenCalledWith(71);
  });
});

describe("order.mergeOrders (admin procedure)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("合併訂單時以客製化訂單作為主訂單並套用免運覆寫", async () => {
    const db = createMutationMockDb([
      [
        {
          id: 20,
          merchantTradeNo: "CUSTOM001",
          buyerEmail: "same@example.com",
          orderStatus: "deposit_paid",
          isCustomOrder: true,
        },
        {
          id: 21,
          merchantTradeNo: "NORMAL001",
          buyerEmail: "same@example.com",
          orderStatus: "paid",
          isCustomOrder: false,
        },
      ],
      [],
      [],
      [{ id: 7, mergeCode: "OMTEST", mainOrderId: 20 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.mergeOrders({ orderIds: [20, 21] });

    expect(result.success).toBe(true);
    expect(result.mainOrderId).toBe(20);
    expect(result.mainOrderMerchantTradeNo).toBe("CUSTOM001");
    expect(db.insert).toHaveBeenCalledTimes(2);
    expect(db.update).toHaveBeenCalledTimes(1);
    expect(db.updateChain.set).toHaveBeenCalledWith({ freeShippingOverride: true });
  });

  it("多筆客製化訂單合併時以第一個選取的客製化訂單作為主訂單", async () => {
    const db = createMutationMockDb([
      [
        {
          id: 40,
          merchantTradeNo: "CUSTOM001",
          buyerEmail: "same@example.com",
          orderStatus: "deposit_paid",
          isCustomOrder: true,
        },
        {
          id: 41,
          merchantTradeNo: "CUSTOM002",
          buyerEmail: "same@example.com",
          orderStatus: "deposit_paid",
          isCustomOrder: true,
        },
      ],
      [],
      [],
      [{ id: 8, mergeCode: "OMTEST2", mainOrderId: 41 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.mergeOrders({ orderIds: [41, 40] });

    expect(result.success).toBe(true);
    expect(result.mainOrderId).toBe(41);
    expect(result.mainOrderMerchantTradeNo).toBe("CUSTOM002");
  });

  it("純一般商品合併時以最晚建立的訂單作為主訂單", async () => {
    const db = createMutationMockDb([
      [
        {
          id: 30,
          merchantTradeNo: "NORMAL001",
          buyerEmail: "same@example.com",
          orderStatus: "paid",
          isCustomOrder: false,
          createdAt: new Date("2026-07-01T10:00:00Z"),
        },
        {
          id: 31,
          merchantTradeNo: "NORMAL002",
          buyerEmail: "same@example.com",
          orderStatus: "paid",
          isCustomOrder: false,
          createdAt: new Date("2026-07-01T10:05:00Z"),
        },
      ],
      [],
      [],
      [{ id: 9, mergeCode: "OMNORMAL", mainOrderId: 31 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.mergeOrders({ orderIds: [30, 31] });

    expect(result.success).toBe(true);
    expect(result.mainOrderId).toBe(31);
    expect(result.mainOrderMerchantTradeNo).toBe("NORMAL002");
  });
});

describe("order.updateFreeShippingOverride (admin procedure)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("主訂單調整合併尾款運費時同步更新整組訂單", async () => {
    const db = createMutationMockDb([
      [{ id: 20 }],
      [{ groupId: 7, mainOrderId: 20 }],
      [{ orderId: 20 }, { orderId: 21 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });
    const result = await caller.order.updateFreeShippingOverride({
      orderId: 20,
      freeShippingOverride: false,
    });

    expect(result).toEqual({ success: true, freeShippingOverride: false });
    expect(db.update).toHaveBeenCalledTimes(1);
    expect(db.updateChain.set).toHaveBeenCalledWith({ freeShippingOverride: false });
  });

  it("被併入訂單不能直接調整免運設定", async () => {
    const db = createMutationMockDb([
      [{ id: 21 }],
      [{ groupId: 7, mainOrderId: 20 }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createCaller({ id: 1, role: "admin" });

    await expect(caller.order.updateFreeShippingOverride({
      orderId: 21,
      freeShippingOverride: false,
    })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(db.update).not.toHaveBeenCalled();
  });
});

describe("order.getBalancePaymentCheckout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createBalancePaymentAttemptMock.mockResolvedValue({ merchantTradeNo: "CBATTEMPT001" });
  });

  it("rejects a cancelled legacy member balance before changing checkout data", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({
      id: 2,
      orderId: 4170001,
      merchantTradeNo: "CANCELLED-BALANCE",
      paymentStatus: "cancelled",
      order: { id: 4170001, merchantTradeNo: "ORIGINAL", buyerEmail: "customer@example.com" },
    } as any);
    const db = createMutationMockDb([]);
    getDbMock.mockResolvedValue(db as any);

    await expect(createPublicCaller().order.getBalancePaymentCheckout({
      merchantTradeNo: "CANCELLED-BALANCE",
      buyerEmail: "customer@example.com",
      paymentMethod: "credit",
      checkoutRegion: "domestic",
      receiverPhone: "0912345678",
      shippingMethod: "home",
      shippingAddress: "台北市測試路 1 號",
      receiverZipCode: "100",
      origin: "https://example.test",
    })).rejects.toThrow("此尾款連結目前不可付款");

    expect(db.update).not.toHaveBeenCalled();
  });

  it("charges only domestic shipping when the product balance is zero", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({
      id: 5,
      orderId: 105,
      merchantTradeNo: "CBZEROSHIPPING001",
      amount: 0,
      shippingFee: 0,
      paymentFee: 0,
      totalAmount: 0,
      paymentStatus: "pending",
      quote: null,
      clearQuartzChipsItem: null,
      orderMergeInfo: null,
      order: {
        id: 105,
        merchantTradeNo: "CORDERZERO001",
        buyerEmail: "zero@example.com",
        freeShippingOverride: false,
        totalAmount: 500,
      },
    } as any);
    const db = createMutationMockDb([[]]);
    getDbMock.mockResolvedValue(db as any);

    const result = await createPublicCaller().order.getBalancePaymentCheckout({
      merchantTradeNo: "CBZEROSHIPPING001",
      buyerEmail: "zero@example.com",
      paymentMethod: "credit",
      checkoutRegion: "domestic",
      receiverPhone: "0912345678",
      shippingMethod: "home",
      shippingAddress: "台北市測試路 1 號",
      receiverZipCode: "100",
      origin: "https://example.test",
    });

    expect(result).toMatchObject({ kind: "credit", amount: 130, shippingFee: 130 });
    expect(createBalancePaymentAttemptMock).toHaveBeenCalledWith(expect.objectContaining({
      balancePaymentId: 5,
      amount: 0,
      shippingFee: 130,
      totalAmount: 130,
    }));
  });

  it("confirms delivery without creating a payment attempt when zero balance is free shipping", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({
      id: 6,
      orderId: 106,
      merchantTradeNo: "CBZEROFREE001",
      amount: 0,
      shippingFee: 0,
      paymentFee: 0,
      totalAmount: 0,
      paymentStatus: "pending",
      quote: null,
      clearQuartzChipsItem: null,
      orderMergeInfo: null,
      order: {
        id: 106,
        merchantTradeNo: "CORDERZERO002",
        buyerEmail: "free@example.com",
        freeShippingOverride: true,
        totalAmount: 500,
      },
    } as any);
    const db = createMutationMockDb([
      [],
      [{ paymentStatus: "pending" }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const result = await createPublicCaller().order.getBalancePaymentCheckout({
      merchantTradeNo: "CBZEROFREE001",
      buyerEmail: "free@example.com",
      paymentMethod: "credit",
      checkoutRegion: "domestic",
      receiverPhone: "0912345678",
      shippingMethod: "home",
      shippingAddress: "台北市測試路 2 號",
      receiverZipCode: "100",
      origin: "https://example.test",
    });

    expect(result).toEqual({ kind: "no_payment", amount: 0, shippingFee: 0, paymentFee: 0 });
    expect(createBalancePaymentAttemptMock).not.toHaveBeenCalled();
    expect(db.updateChain.set).toHaveBeenCalledWith(expect.objectContaining({
      paymentStatus: "confirmed",
      orderStatus: "paid",
      shippingMethod: "home",
      shippingAddress: "台北市測試路 2 號",
    }));
  });

  it("waives balance-payment shipping when the original order already qualifies for domestic free shipping", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({
      id: 1,
      orderId: 99,
      merchantTradeNo: "CBALANCE001",
      amount: 1300,
      shippingFee: 60,
      paymentFee: 0,
      totalAmount: 1360,
      paymentMethod: "credit",
      paymentStatus: "pending",
      transferLastFive: null,
      transferReceiptUrl: null,
      tradeNo: null,
      ecpayNotifyData: null,
      paidAt: null,
      createdAt: new Date("2026-08-01T00:00:00Z"),
      updatedAt: new Date("2026-08-01T00:00:00Z"),
      quote: null,
      clearQuartzChipsItem: null,
      orderMergeInfo: null,
      order: {
        id: 99,
        merchantTradeNo: "CORDER001",
        buyerEmail: "customer@example.com",
        freeShippingOverride: false,
        totalAmount: 4020,
      },
    } as any);
    const db = createMutationMockDb([
      [
        { id: "d002-honey-realm", name: "蜜光之境手鍊", price: 1580, quantity: 1 },
        { id: "chakra-crystal-deposit-product", name: "脈輪檢測 × 水晶手鍊客製化商品", price: 1000, quantity: 1 },
      ],
      [
        { id: "d002-honey-realm", twoItemFreeShippingEligible: true },
        { id: "chakra-crystal-deposit-product", twoItemFreeShippingEligible: true },
      ],
      [],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createPublicCaller();
    const result = await caller.order.getBalancePaymentCheckout({
      merchantTradeNo: "CBALANCE001",
      buyerEmail: "customer@example.com",
      paymentMethod: "credit",
      checkoutRegion: "domestic",
      receiverPhone: "0912345678",
      shippingMethod: "cvs_711",
      cvsStoreId: "123456",
      cvsStoreName: "測試門市",
      cvsType: "UNIMART",
      origin: "https://example.test",
    });

    expect(result).toMatchObject({
      kind: "credit",
      amount: 1300,
      shippingFee: 0,
      paymentFee: 0,
    });
    expect(createBalancePaymentAttemptMock).toHaveBeenCalledWith(expect.objectContaining({
      balancePaymentId: 1,
      amount: 1300,
      shippingFee: 0,
      paymentFee: 0,
      totalAmount: 1300,
    }));
    expect(buildCreditPaymentParamsMock).toHaveBeenCalledWith(expect.objectContaining({
      merchantTradeNo: "CBATTEMPT001",
      clientBackURL: expect.stringContaining("/balance/CBALANCE001"),
    }));
    expect(db.update).not.toHaveBeenCalled();
  });

  it("keeps an original clear-quartz chips item when balance checkout does not add another one", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({
      id: 1,
      orderId: 99,
      merchantTradeNo: "CBALANCE001",
      amount: 1300,
      shippingFee: 60,
      paymentFee: 0,
      totalAmount: 1360,
      paymentMethod: "credit",
      paymentStatus: "pending",
      transferLastFive: null,
      transferReceiptUrl: null,
      tradeNo: null,
      ecpayNotifyData: null,
      paidAt: null,
      createdAt: new Date("2026-08-01T00:00:00Z"),
      updatedAt: new Date("2026-08-01T00:00:00Z"),
      clearQuartzChipsItem: {
        id: 10,
        orderId: 99,
        productId: "prod-1781070485343",
        productName: "白水晶碎石｜淨化能量首選",
        quantity: 1,
        unitPrice: 80,
        subtotal: 80,
      },
      orderMergeInfo: null,
      order: {
        id: 99,
        merchantTradeNo: "CORDER001",
        buyerEmail: "customer@example.com",
        freeShippingOverride: false,
        totalAmount: 4020,
      },
    } as any);
    const db = createMutationMockDb([
      [
        { id: "d002-honey-realm", name: "蜜光之境手鍊", price: 1580, quantity: 1 },
        { id: "chakra-crystal-deposit-product", name: "脈輪檢測 × 水晶手鍊客製化商品", price: 1000, quantity: 1 },
        { id: "prod-1781070485343", name: "白水晶碎石｜淨化能量首選", price: 80, quantity: 1 },
      ],
      [
        { id: "d002-honey-realm", twoItemFreeShippingEligible: true },
        { id: "chakra-crystal-deposit-product", twoItemFreeShippingEligible: true },
        { id: "prod-1781070485343", twoItemFreeShippingEligible: true },
      ],
      [
        {
          id: 10,
          orderId: 99,
          productId: "prod-1781070485343",
          productName: "白水晶碎石｜淨化能量首選",
          quantity: 1,
          unitPrice: 80,
          subtotal: 80,
        },
      ],
    ]);
    getDbMock.mockResolvedValue(db as any);

    const caller = createPublicCaller();
    await caller.order.getBalancePaymentCheckout({
      merchantTradeNo: "CBALANCE001",
      buyerEmail: "customer@example.com",
      paymentMethod: "credit",
      checkoutRegion: "domestic",
      receiverPhone: "0912345678",
      shippingMethod: "cvs_711",
      cvsStoreId: "123456",
      cvsStoreName: "測試門市",
      cvsType: "UNIMART",
      includeClearQuartzChips: false,
      origin: "https://example.test",
    });

    expect(db.delete).not.toHaveBeenCalled();
  });
});

describe("order.createAndPay member coupons", () => {
  const RESERVED_AT = new Date("2026-09-17T02:00:00.000Z");

  function productDb() {
    return createMutationMockDb([
      [{
        id: "bracelet-1",
        name: "通知測試手鍊",
        price: 1280,
        image: "",
        active: true,
        wristSizePriceRules: [],
        purchaseOptions: [],
      }],
      [{ id: "bracelet-1", twoItemFreeShippingEligible: true }],
    ]);
  }

  let callerIp = 0;
  function memberCaller(userId = 55) {
    // 每個測試使用不同 IP，避免與其他結帳測試共用頻率限制
    callerIp += 1;
    return appRouter.createCaller({
      user: { id: userId, role: "user", openId: "email:member@example.com" } as any,
      req: {
        headers: { "x-forwarded-for": `198.51.100.${callerIp}` },
        get: (name: string) => (name === "host" ? "example.test" : undefined),
        protocol: "https",
      } as any,
      res: {} as any,
    });
  }

  function memberCoupon(overrides: Record<string, unknown> = {}) {
    return {
      id: 9,
      couponTemplateId: 1,
      userId: 55,
      name: "LINE 好友禮",
      discountAmount: 50,
      minOrderAmount: 0,
      status: "available",
      expiresAt: new Date("2099-01-01T00:00:00.000Z"),
      ...overrides,
    } as Awaited<ReturnType<typeof getCouponForCheckout>>;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    createOrderMock.mockResolvedValue(101);
    mockAvailableProducts();
    getDbMock.mockResolvedValue(productDb() as any);
    getCouponForCheckoutMock.mockResolvedValue(memberCoupon());
    reserveCouponMock.mockResolvedValue(RESERVED_AT);
    attachReservedCouponToOrderMock.mockResolvedValue(true);
    isCustomDepositProductMock.mockReturnValue(false);
  });

  it("applies the coupon discount calculated on the server", async () => {
    await memberCaller().order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 });

    expect(getCouponForCheckoutMock).toHaveBeenCalledWith(9, 55);
    // 商品 1280 - 折抵 50 + 宅配運費 130
    expect(createOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 1360, userId: 55 }),
      expect.arrayContaining([
        expect.objectContaining({ productId: "coupon-discount", unitPrice: -50, subtotal: -50, quantity: 1 }),
        expect.objectContaining({ productId: "shipping-fee", unitPrice: 130 }),
      ])
    );
    expect(reserveCouponMock).toHaveBeenCalledWith(9, 55);
    expect(attachReservedCouponToOrderMock).toHaveBeenCalledWith(9, RESERVED_AT, 101);
    expect(buildCreditPaymentParams).toHaveBeenCalledWith(expect.objectContaining({ totalAmount: 1360 }));
  });

  it("ignores client-supplied discount and final amount fields", async () => {
    const input = {
      ...checkoutInput("credit"),
      memberCouponId: 9,
      couponDiscount: 1279,
      discountAmount: 1279,
      finalPrice: 1,
      totalAmount: 1,
    };

    await memberCaller().order.createAndPay(input as any);

    expect(createOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 1360 }),
      expect.arrayContaining([expect.objectContaining({ productId: "coupon-discount", unitPrice: -50 })])
    );
  });

  it("requires a signed-in member to use a coupon", async () => {
    const guestCaller = appRouter.createCaller({
      user: null,
      req: { headers: { "x-forwarded-for": "198.51.100.200" }, get: () => undefined, protocol: "https" } as any,
      res: {} as any,
    });
    await expect(
      guestCaller.order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(getCouponForCheckoutMock).not.toHaveBeenCalled();
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it.each([
    ["another member's coupon", new CouponError("NOT_FOUND", "找不到這張優惠券")],
    ["an expired coupon", new CouponError("EXPIRED", "這張優惠券已過期")],
    ["a used coupon", new CouponError("UNAVAILABLE", "這張優惠券已使用")],
  ])("rejects %s without creating an order", async (_label, error) => {
    getCouponForCheckoutMock.mockRejectedValue(error);

    await expect(
      memberCaller().order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: error.message });
    expect(reserveCouponMock).not.toHaveBeenCalled();
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it("rejects a coupon when the product subtotal is below the minimum", async () => {
    getCouponForCheckoutMock.mockResolvedValue(memberCoupon({ minOrderAmount: 2000 }));

    await expect(
      memberCaller().order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("未達最低消費") });
    expect(reserveCouponMock).not.toHaveBeenCalled();
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it("rejects when a concurrent checkout already reserved the coupon", async () => {
    reserveCouponMock.mockResolvedValue(null);

    await expect(
      memberCaller().order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it("returns the reservation when the order cannot be created", async () => {
    createOrderMock.mockRejectedValue(new Error("insert failed"));

    await expect(
      memberCaller().order.createAndPay({ ...checkoutInput("credit"), memberCouponId: 9 })
    ).rejects.toThrow("insert failed");
    expect(cancelCouponReservationMock).toHaveBeenCalledWith(9, RESERVED_AT);
  });

  describe("custom deposit checkout", () => {
    beforeEach(() => {
      getDbMock.mockResolvedValue(createMutationMockDb([
        [{
          id: "custom-deposit-product",
          name: "客製化商品",
          price: 500,
          image: "",
          active: true,
          category: "custom",
          wristSizePriceRules: [],
          purchaseOptions: [],
        }],
        [{ id: "custom-deposit-product", twoItemFreeShippingEligible: true }],
      ]) as any);
      isCustomDepositProductMock.mockReturnValue(true);
    });

    const input = {
      ...checkoutInput("credit"),
      items: [{ id: "custom-deposit-product", name: "客製化商品", price: 500, quantity: 1, image: "" }],
    };

    it("rejects a coupon on the deposit and leaves it available for the balance", async () => {
      await expect(memberCaller().order.createAndPay({ ...input, memberCouponId: 9 }))
        .rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "客製優惠券請於最終報價後在尾款使用",
        });

      expect(getCouponForCheckoutMock).not.toHaveBeenCalled();
      expect(reserveCouponMock).not.toHaveBeenCalled();
      expect(createOrderMock).not.toHaveBeenCalled();
    });

    it("charges the full deposit without shipping", async () => {
      await memberCaller().order.createAndPay(input);

      expect(createOrderMock).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 500, isCustomOrder: true }),
        expect.not.arrayContaining([expect.objectContaining({ productId: "shipping-fee" })])
      );
      expect(reserveCouponMock).not.toHaveBeenCalled();
    });
  });

  it("does not touch coupons when no coupon is selected", async () => {
    await memberCaller().order.createAndPay(checkoutInput("credit"));

    expect(getCouponForCheckoutMock).not.toHaveBeenCalled();
    expect(reserveCouponMock).not.toHaveBeenCalled();
    expect(createOrderMock).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: 1410 }),
      expect.not.arrayContaining([expect.objectContaining({ productId: "coupon-discount" })])
    );
  });
});

describe("order coupon lifecycle (admin procedures)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns coupons when an order is cancelled", async () => {
    const db = createMutationMockDb([
      [{ id: 101, merchantTradeNo: "COUPON001" }],
      [],
      [{ merchantTradeNo: "COUPON001" }],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 101, status: "cancelled" });

    expect(releaseCouponsForOrdersMock).toHaveBeenCalledWith([101], expect.objectContaining({
      includeUsed: true,
      actorUserId: 1,
    }));
    expect(markCouponUsedForOrderMock).not.toHaveBeenCalled();
  });

  it("marks the coupon used when a bank transfer is confirmed", async () => {
    const db = createMutationMockDb([[{ merchantTradeNo: "COUPON002" }]]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.confirmTransfer({ orderId: 102 });

    expect(markCouponUsedForOrderMock).toHaveBeenCalledWith(102, { merchantTradeNo: "COUPON002" });
  });

  it("marks the coupon used when an admin sets an order to paid", async () => {
    const db = createMutationMockDb([
      [{ id: 103, merchantTradeNo: "COUPON003" }],
      [],
    ]);
    getDbMock.mockResolvedValue(db as any);

    await createCaller({ id: 1, role: "admin" }).order.updateOrderStatus({ orderId: 103, status: "paid" });

    expect(markCouponUsedForOrderMock).toHaveBeenCalledWith(103, { merchantTradeNo: "COUPON003" });
    expect(releaseCouponsForOrdersMock).not.toHaveBeenCalled();
  });

  it("marks the coupon used on PayPal capture", async () => {
    getOrderWithItemsMock.mockResolvedValue({
      id: 104,
      merchantTradeNo: "COUPON004",
      paymentMethod: "paypal",
      paymentStatus: "pending",
      orderStatus: "pending_payment",
    } as any);
    verifyPayPalOrderBelongsToMerchantMock.mockResolvedValue(undefined as any);
    capturePayPalOrderMock.mockResolvedValue({ status: "completed", captureId: "CAP", raw: {} } as any);
    getDbMock.mockResolvedValue(createMutationMockDb([]) as any);

    await createPublicCaller().order.capturePayPal({ merchantTradeNo: "COUPON004", paypalOrderId: "PP" });

    expect(markCouponUsedForOrderMock).toHaveBeenCalledWith(104, { merchantTradeNo: "COUPON004" });
  });
});

describe("logistics error messages for admins", () => {
  const paidCvsOrder = {
    id: 95,
    merchantTradeNo: "LOGI095",
    shippingMethod: "cvs_711",
    buyerName: "物流測試",
    buyerPhone: "0912345678",
    cvsStoreId: "123456",
    totalAmount: 1280,
  };

  function logisticsDb() {
    return createMutationMockDb([
      [paidCvsOrder],
      [],
      [{ id: 95, merchantTradeNo: "LOGI095", paymentStatus: "paid", orderStatus: "paid", isCustomOrder: false }],
    ]);
  }

  function adminCaller() {
    return appRouter.createCaller({
      user: { id: 1, role: "admin" } as any,
      req: { get: (name: string) => (name === "host" ? "example.test" : undefined), protocol: "https" } as any,
      res: {} as any,
    });
  }

  async function adminError(run: () => Promise<unknown>) {
    const error = await run().then(
      () => null,
      (err: unknown) => err
    );
    expect(error).toBeInstanceOf(TRPCError);
    return error as TRPCError;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("shows the ECPay rejection reason when a logistics order cannot be created", async () => {
    getDbMock.mockResolvedValue(logisticsDb() as any);
    vi.mocked(createCVSLogisticsOrder).mockResolvedValue({ success: false, rtnMsg: "收件人電話格式錯誤", raw: {} } as any);

    const error = await adminError(() =>
      adminCaller().order.createLogistics({ orderId: 95 })
    );

    expect(error.message).toBe("綠界物流建立失敗：收件人電話格式錯誤");
    expect(isUnexpectedInternalError(error)).toBe(false);
  });

  it("returns a readable message without raw details when the ECPay call fails", async () => {
    getDbMock.mockResolvedValue(logisticsDb() as any);
    vi.mocked(createCVSLogisticsOrder).mockRejectedValue(new Error("connect ETIMEDOUT 203.66.1.1:443"));

    const error = await adminError(() =>
      adminCaller().order.createLogistics({ orderId: 95 })
    );

    expect(error.message).toBe("呼叫綠界物流 API 失敗，請稍後再試");
    expect(error.message).not.toContain("ETIMEDOUT");
    expect(isUnexpectedInternalError(error)).toBe(false);
    expect(error.message).not.toBe(PUBLIC_INTERNAL_ERROR_MESSAGE);
  });

  it("shows the ECPay reason when a waybill cannot be generated", async () => {
    getDbMock.mockResolvedValue(createMutationMockDb([
      [{ orderId: 96, logisticsType: "HOME", logisticsSubType: "TCAT", allPayLogisticsId: "AP96" }],
    ]) as any);
    vi.mocked(fetchPrintTradeDocument).mockRejectedValue(new EcpayLogisticsError("綠界託運單產生失敗：查無此筆物流訂單"));

    const error = await adminError(() =>
      createCaller({ id: 1, role: "admin" }).order.getPrintDocument({ orderId: 96 })
    );

    expect(error.message).toBe("綠界託運單產生失敗：查無此筆物流訂單");
    expect(isUnexpectedInternalError(error)).toBe(false);
  });

  it("explains why a waybill is not available", async () => {
    getDbMock.mockResolvedValue(createMutationMockDb([
      [{ orderId: 97, logisticsType: "CVS", logisticsSubType: "UNIMARTC2C", allPayLogisticsId: "AP97" }],
    ]) as any);

    const error = await adminError(() =>
      createCaller({ id: 1, role: "admin" }).order.getPrintDocument({ orderId: 97 })
    );

    expect(error.message).toBe("只有宅配物流單可以列印託運單");
    expect(fetchPrintTradeDocument).not.toHaveBeenCalled();
  });
});

describe("member payment continuation", () => {
  const order = {
    id: 700,
    userId: 7,
    merchantTradeNo: "RESUME001",
    paymentMethod: "credit",
    paymentStatus: "pending",
    orderStatus: "pending_payment",
    totalAmount: 1800,
    items: [],
  } as NonNullable<Awaited<ReturnType<typeof getOrderWithItems>>>;

  function resume(confirmPreviousTradeNo?: string) {
    const caller = appRouter.createCaller({
      user: { id: 7, openId: "resume-member", role: "user" } as any,
      req: { get: (key: string) => key === "host" ? "example.test" : undefined, ip: crypto.randomUUID() } as any,
      res: {} as any,
    });
    return caller.order.resumePayment({ merchantTradeNo: order.merchantTradeNo, confirmPreviousTradeNo });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    getOrderWithItemsMock.mockResolvedValue(order);
  });

  it("asks for confirmation when the old transaction is unpaid", async () => {
    vi.mocked(queryECPayTradeStatus).mockResolvedValue("0");
    await expect(resume()).resolves.toEqual({ kind: "ecpay_confirm", previousTradeNo: "RESUME001" });
    expect(createECPayOrderReplacement).not.toHaveBeenCalled();
    expect(buildCreditPaymentParamsMock).not.toHaveBeenCalled();
  });

  it("checks the old trade again and blocks payment if it succeeded before confirmation", async () => {
    vi.mocked(queryECPayTradeStatus).mockResolvedValueOnce("0").mockResolvedValueOnce("1");
    await expect(resume()).resolves.toMatchObject({ kind: "ecpay_confirm" });
    await expect(resume("RESUME001")).rejects.toMatchObject({ code: "CONFLICT" });
    expect(createECPayOrderReplacement).not.toHaveBeenCalled();
  });

  it("opens the replacement using the original order and a new trade number after confirmation", async () => {
    vi.mocked(queryECPayTradeStatus).mockResolvedValue("0");
    await expect(resume("RESUME001")).resolves.toMatchObject({ kind: "ecpay_credit" });
    expect(createECPayOrderReplacement).toHaveBeenCalledWith({
      orderId: 700,
      totalAmount: 1800,
      previousTradeNo: "RESUME001",
      previousWasNeverSubmitted: false,
    });
    expect(buildCreditPaymentParamsMock).toHaveBeenCalledWith(expect.objectContaining({
      merchantTradeNo: "REPLACEMENT001",
      totalAmount: 1800,
    }));
  });

  it("rejects confirmation from a tab that checked an earlier payment", async () => {
    vi.mocked(listECPayOrderReplacements).mockResolvedValueOnce([{ merchantTradeNo: "REPLACEMENT001" }] as any);
    await expect(resume("RESUME001")).rejects.toMatchObject({ code: "CONFLICT" });
    expect(createECPayOrderReplacement).not.toHaveBeenCalled();
  });

  it("rejects a pending payment on an order that is no longer pending", async () => {
    getOrderWithItemsMock.mockResolvedValue({ ...order, orderStatus: "cancelled" });
    await expect(resume()).rejects.toMatchObject({ code: "CONFLICT" });
    expect(queryECPayTradeStatus).not.toHaveBeenCalled();
  });

  it("rejects an order belonging to another member", async () => {
    getOrderWithItemsMock.mockResolvedValue({ ...order, userId: 8 });
    await expect(resume()).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(queryECPayTradeStatus).not.toHaveBeenCalled();
  });

  it("resumes the saved PayPal order and does not create another one", async () => {
    getOrderWithItemsMock.mockResolvedValue({ ...order, paymentMethod: "paypal", paypalOrderId: "SAVED001" });
    vi.mocked(getPayPalOrderDetails).mockResolvedValue({
      status: "CREATED",
      links: [{ rel: "approve", href: "https://www.paypal.com/checkoutnow?token=SAVED001" }],
    });
    await expect(resume()).resolves.toMatchObject({
      kind: "paypal",
      approvalUrl: "https://www.paypal.com/checkoutnow?token=SAVED001",
    });
    expect(getPayPalOrderDetails).toHaveBeenCalledWith("SAVED001", "RESUME001", 1800);
    expect(capturePayPalOrderMock).not.toHaveBeenCalled();
  });

  it("records a completed PayPal capture without asking PayPal to charge again", async () => {
    getOrderWithItemsMock.mockResolvedValue({ ...order, paymentMethod: "paypal", paypalOrderId: "SAVED001" });
    vi.mocked(getPayPalOrderDetails).mockResolvedValue({
      status: "COMPLETED",
      purchase_units: [{ payments: { captures: [{ id: "CAPTURE001", status: "COMPLETED" }] } }],
    });
    await expect(createPublicCaller().order.capturePayPal({
      merchantTradeNo: order.merchantTradeNo,
      paypalOrderId: "SAVED001",
    })).resolves.toMatchObject({ success: true });
    expect(capturePayPalOrderMock).not.toHaveBeenCalled();
  });
  it("skips repeated settlement side effects when another request has already updated the order", async () => {
    getOrderWithItemsMock
      .mockResolvedValueOnce({ ...order, paymentMethod: "paypal", paypalOrderId: "SAVED001" })
      .mockResolvedValueOnce({ ...order, paymentMethod: "paypal", paymentStatus: "paid", orderStatus: "paid" });
    vi.mocked(getPayPalOrderDetails).mockResolvedValue({
      status: "COMPLETED",
      purchase_units: [{ payments: { captures: [{ id: "CAPTURE001", status: "COMPLETED" }] } }],
    });
    vi.mocked(markOrderPaidPayPal).mockResolvedValueOnce(false);

    await expect(createPublicCaller().order.capturePayPal({
      merchantTradeNo: order.merchantTradeNo,
      paypalOrderId: "SAVED001",
    })).resolves.toMatchObject({ success: true, alreadyPaid: true });
    expect(capturePayPalOrderMock).not.toHaveBeenCalled();
    expect(notifyCustomerOrderPlacedSafelyMock).not.toHaveBeenCalled();
  });

});


describe("transfer bank account access", () => {
  beforeEach(() => vi.clearAllMocks());
  const original = {
    id: 501, merchantTradeNo: "BANK-ORDER", userId: 9,
    buyerEmail: "owner@example.com", paymentMethod: "atm",
    paymentStatus: "pending", orderStatus: "pending_payment", items: [],
  };
  it("rejects anonymous and other member reads before retrieving the bank account", async () => {
    getOrderWithItemsMock.mockResolvedValue(original as any);
    const { paymentBankAccount } = await import("./bankAccountSettings");
    await expect(createPublicCaller().order.getOrder({ merchantTradeNo: original.merchantTradeNo })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(createCaller({ id: 10, role: "user" }).order.getOrder({ merchantTradeNo: original.merchantTradeNo })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(paymentBankAccount).not.toHaveBeenCalled();
  });
  it("returns bank information for the owner of an unpaid ATM order only", async () => {
    getOrderWithItemsMock.mockResolvedValue(original as any);
    expect((await createCaller({ id: 9, role: "user" }).order.getOrder({ merchantTradeNo: original.merchantTradeNo }))?.bankInfo).toMatchObject({ bankName: "測試銀行" });
    const { paymentBankAccount } = await import("./bankAccountSettings");
    vi.mocked(paymentBankAccount).mockClear();
    for (const patch of [{ paymentStatus: "paid" }, { paymentMethod: "credit" }, { orderStatus: "cancelled" }]) {
      getOrderWithItemsMock.mockResolvedValue({ ...original, ...patch } as any);
      expect((await createCaller({ id: 9, role: "user" }).order.getOrder({ merchantTradeNo: original.merchantTradeNo }))?.bankInfo).toBeNull();
    }
    expect(paymentBankAccount).not.toHaveBeenCalled();
  });
  it("requires parent order authorization for balance reads and transfer submissions", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({ merchantTradeNo: "BANK-BALANCE", paymentMethod: "atm", paymentStatus: "pending", order: original } as any);
    await expect(createPublicCaller().order.getBalancePayment({ merchantTradeNo: "BANK-BALANCE" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(createPublicCaller().order.submitBalanceTransferCode({ merchantTradeNo: "BANK-BALANCE", lastFive: "12345", transferReceiptImageBase64: receiptBase64, transferReceiptImageContentType: "image/png" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const { paymentBankAccount } = await import("./bankAccountSettings");
    expect(paymentBankAccount).not.toHaveBeenCalled();
    expect(storagePutMock).not.toHaveBeenCalled();
    expect((await createCaller({ id: 9, role: "user" }).order.getBalancePayment({ merchantTradeNo: "BANK-BALANCE" }))?.bankInfo).toMatchObject({ bankName: "測試銀行" });
  });
  it("rejects unauthorized balance checkout before updating payment or shipping", async () => {
    getBalancePaymentDetailMock.mockResolvedValue({ merchantTradeNo: "BANK-BALANCE", paymentStatus: "pending", order: original } as any);
    await expect(createPublicCaller().order.getBalancePaymentCheckout({ merchantTradeNo: "BANK-BALANCE", paymentMethod: "atm", checkoutRegion: "domestic", receiverPhone: "0912345678", shippingMethod: "home", shippingAddress: "測試路", receiverZipCode: "100", origin: "https://example.test" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(createBalancePaymentAttemptMock).not.toHaveBeenCalled();
    const { paymentBankAccount } = await import("./bankAccountSettings");
    expect(paymentBankAccount).not.toHaveBeenCalled();
  });
  it("does not accept transfer proof for paid, cancelled, or credit orders", async () => {
    for (const patch of [{ paymentStatus: "paid" }, { paymentMethod: "credit" }, { orderStatus: "cancelled" }]) {
      getOrderWithItemsMock.mockResolvedValue({ ...original, ...patch } as any);
      await expect(createCaller({ id: 9, role: "user" }).order.submitTransferCode({ merchantTradeNo: original.merchantTradeNo, lastFive: "12345", transferReceiptImageBase64: receiptBase64, transferReceiptImageContentType: "image/png" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(storagePutMock).not.toHaveBeenCalled();
  });
});

import { submitOrderTransferReceipt } from "./orderDb";

describe("authorized ATM proof submission", () => {
  const order = { id: 501, merchantTradeNo: "PROOF-ORDER", userId: 9, buyerEmail: "owner@example.com", paymentMethod: "atm", paymentStatus: "pending", orderStatus: "pending_payment", items: [] };
  const proof = { merchantTradeNo: order.merchantTradeNo, lastFive: "12345", transferReceiptImageBase64: receiptBase64, transferReceiptImageContentType: "image/png" as const };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(submitOrderTransferReceipt).mockResolvedValue(undefined);
    storagePutMock.mockResolvedValue({ url: "https://example.test/proof.png", key: "proof.png" });
    getOrderWithItemsMock.mockResolvedValue(order as any);
  });
  it("delegates proof to the transactional inventory service once and rejects later duplicates", async () => {
    const db = createMutationMockDb([]);
    db.updateChain.where.mockResolvedValue([{ affectedRows: 1 }]);
    getDbMock.mockResolvedValue(db);
    const customer = createCaller({ id: 9, role: "user" });
    expect(await customer.order.submitTransferCode(proof)).toEqual({ success: true });
    expect(submitOrderTransferReceipt).toHaveBeenCalledOnce();
    expect(submitOrderTransferReceipt).toHaveBeenCalledWith(order.id, "12345", "https://example.test/proof.png");
    expect(deductInventoryAfterPayment).not.toHaveBeenCalled();
    getOrderWithItemsMock.mockResolvedValue({ ...order, paymentStatus: "transfer_pending" } as any);
    await expect(customer.order.submitTransferCode(proof)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(storagePutMock).toHaveBeenCalledOnce();
    expect(submitOrderTransferReceipt).toHaveBeenCalledOnce();
  });
  it("does not deduct inventory when the conditional state update loses a race", async () => {
    const db = createMutationMockDb([]);
    vi.mocked(submitOrderTransferReceipt).mockRejectedValueOnce(new TRPCError({ code: "CONFLICT", message: "訂單狀態已更新，請重新整理" }));
    getDbMock.mockResolvedValue(db);
    await expect(createCaller({ id: 9, role: "user" }).order.submitTransferCode(proof)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(deductInventoryAfterPayment).not.toHaveBeenCalled();
  });
  it("preserves a still-reserved ATM coupon after the online-payment reservation window", async () => {
    const { COUPON_DISCOUNT_PRODUCT_ID } = await import("../shared/coupons");
    getOrderWithItemsMock.mockResolvedValue({ ...order, items: [{ productId: COUPON_DISCOUNT_PRODUCT_ID }] } as any);
    const db = createMutationMockDb([[{ reservedAt: new Date("2020-01-01"), expiresAt: new Date("2020-02-01") }]]);
    db.updateChain.where.mockResolvedValue([{ affectedRows: 1 }]);
    getDbMock.mockResolvedValue(db);
    expect(await createCaller({ id: 9, role: "user" }).order.submitTransferCode(proof)).toEqual({ success: true });
  });
  it("rejects a lost coupon reservation before accepting proof", async () => {
    const { COUPON_DISCOUNT_PRODUCT_ID } = await import("../shared/coupons");
    getOrderWithItemsMock.mockResolvedValue({ ...order, items: [{ productId: COUPON_DISCOUNT_PRODUCT_ID }] } as any);
    getDbMock.mockResolvedValue(createMutationMockDb([[]]));
    await expect(createCaller({ id: 9, role: "user" }).order.submitTransferCode(proof)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(storagePutMock).not.toHaveBeenCalled();
  });
});
