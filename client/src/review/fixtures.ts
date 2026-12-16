import { products as sourceProducts } from "@/lib/data";
import { CLEAR_QUARTZ_CHIPS_PRODUCT_ID } from "@shared/const";
import { CUSTOM_BRACELET_PRICE_DISPLAY } from "@/lib/customOrderingContent";
import { reviewQuizProducts } from "./quizProducts";
const reviewQuizIds = new Set(reviewQuizProducts.map(product => product.id));
const products = [
  ...reviewQuizProducts,
  ...sourceProducts.filter(product => !reviewQuizIds.has(product.id)).map(product => product.category === "custom"
    ? { ...product, priceRange: product.priceRange?.replace(/NT\$1,500 ± NT\$300/g, CUSTOM_BRACELET_PRICE_DISPLAY) }
    : product),
];
const addonProduct = {
  ...sourceProducts.find(product => product.category !== "custom")!,
  id: CLEAR_QUARTZ_CHIPS_PRODUCT_ID,
  name: "白水晶碎石｜淨化能量首選",
  price: 180,
  originalPrice: undefined,
  category: "other",
  categoryLabel: "淨化小物",
  image: "/images/about-crystal.jpg",
  images: ["/images/about-crystal.jpg"],
  inStock: true,
  twoItemFreeShippingEligible: true,
};
import { reviewBankInfo as bankInfo } from "./config";

const item = {
  id: 1,
  productId: "preview-bracelet",
  productName: "月光・天然水晶手鍊",
  productImage: "/images/best-sellers.jpg",
  quantity: 1,
  subtotal: 1680,
  price: 1680,
};
function orderFor(number: string, spec = "bracelet") {
  const state = number.split("-").at(-1) ?? "pending";
  const deposit = state === "deposit";
  return {
    id: 1,
    merchantTradeNo: number,
    paymentStatus: ["paid", "shipped", "deposit"].includes(state)
      ? "paid"
      : state === "atm"
        ? "transfer_pending"
        : state === "failed"
          ? "failed"
          : "pending",
    orderStatus: deposit
      ? "deposit_paid"
      : state === "shipped"
        ? "shipped"
        : state === "paid"
          ? "paid"
          : "pending_payment",
    paymentMethod: ["atm", "bank"].includes(state) ? "atm" : "credit",
    deliveryRegion: "domestic",
    shippingMethod: "home",
    totalAmount: deposit ? 2000 : 1680,
    buyerName: "林小姐（示範）",
    buyerEmail: "preview@example.com",
    buyerPhone: "0900000000",
    shippingAddress: "台北市・示範地址",
    paidAt: ["paid", "shipped", "deposit"].includes(state)
      ? "2026-12-08T04:00:00Z"
      : null,
    isCustomOrder: deposit,
    bankInfo,
    transferLastFive: state === "atm" ? "12345" : null,
    customerNote: null,
    promotion: null,
    customQuote: null,
    paymentSandbox: false,
    items: deposit
      ? products
          .filter(product => product.category === "custom")
          .map((product, index) => ({
            ...item,
            id: index + 1,
            productId: product.id,
            productName: product.name,
            subtotal: product.price,
            price: product.price,
            configurationSnapshot: { spec: { code: spec } },
          }))
      : [item],
  };
}
export function reviewFixture(name: string, input?: any, spec = "bracelet") {
  const number = input?.merchantTradeNo || "REVIEW-paid";
  if (name === "auth.me")
    return {
      id: 1,
      name: "林小姐",
      email: "preview@example.com",
      role: "user",
      emailVerified: true,
      lineConnected: false,
      birthYear: null,
      birthMonth: null,
      birthDay: null,
    };
  if (name === "member.myOrders")
    return ["deposit", "shipped", "pending", "paid"].map((state, index) => ({
      ...orderFor(`REVIEW-${state}`),
      id: index + 1,
      createdAt: `2026-12-0${8 - index}T04:00:00Z`,
      canResumePayment: state === "pending",
      logistics: null,
    }));
  if (name === "reviews.statusByOrder") return [];
  if (name === "reviews.summaryByProduct") return { count: 2, average: 4.5 };
  if (name === "reviews.listByProduct") return {
    items: input?.cursor ? [] : [
      { id: 1, rating: 5, content: "此為回饋版面示範，方便確認文字、評分與圖片的排列方式，並非真實顧客評價。", images: ["/images/d-design/d001.jpg"], displayName: "示範顧客 A", verifiedPurchase: false },
      { id: 2, rating: 4, content: "此為較短的回饋示範，用來比較不同文字長度的呈現。", images: [], displayName: "示範顧客 B", verifiedPurchase: false },
    ],
    nextCursor: null,
  };
  if (name === "coupons.lineRewardStatus")
    return { offer: { discountAmount: 100 }, lineBound: false, claimed: false };
  if (name === "coupons.mine")
    return ["available", "used", "expired"].map((displayStatus, index) => ({
      id: index + 1,
      name: ["日常陪伴・會員禮", "秋日選物優惠", "新會員迎新禮"][index],
      displayStatus,
      discountAmount: 100,
      minOrderAmount: 1000,
      expiresAt: "2027-01-31T15:59:00Z",
      usedAt: displayStatus === "used" ? "2026-12-01T04:00:00Z" : null,
    }));
  if (name === "order.getOrder") return orderFor(number, spec);
  if (name === "order.getBalancePayment") {
    const state = number.split("-").at(-1) ?? "pending";
    return {
      id: 1,
      merchantTradeNo: number,
      orderId: 1,
      amount: 1180,
      shippingFee: 130,
      paymentFee: 0,
      totalAmount: 1310,
      paymentMethod: ["atm", "transfer"].includes(state) ? "atm" : "credit",
      paymentStatus:
        state === "atm" ? "transfer_pending" : state === "transfer" ? "pending" : state,
      transferLastFive: state === "atm" ? "12345" : null,
      bankInfo,
      originalDomesticFreeShipping: false,
      latestAttempt: null,
      coupon: null,
      couponItem: null,
      clearQuartzChipsItem: null,
      promotionOrders: [],
      quote: null,
      order: orderFor("REVIEW-deposit"),
    };
  }

  if (name === "coupons.adminActiveTemplates") return [];
  if (name === "coupons.adminLineRewardSettings") return { enabled: false, templateId: null };
  if (name === "siteSettings.admin") return { announcementText: "示範公告", announcementEnabled: true };
  if (name === "siteSettings.bankAccount") return { bankName: "示範銀行（000）", accountName: "僅供預覽", accountNumber: "000000000000" };
  if (name === "siteSettings.public")
    return { announcementText: "", announcementEnabled: false };
  if (name === "product.list")
    return products.filter(product => product.category !== "test");
  if (name === "product.getById")
    return input?.id === CLEAR_QUARTZ_CHIPS_PRODUCT_ID ? addonProduct : products.find(product => product.id === input?.id) ?? null;
  if (name === "inventory.getAvailability")
    return {
      productId: input?.productId,
      available: true,
      isPreorder: false,
      isMonthlyLimited: false,
      inStock: true,
      canOrder: true,
      stock: 20,
      availableQty: 20,
    };
  if (name === "inventory.getBatchAvailability")
    return (input?.productIds ?? []).map((id: string) => ({
      productId: id,
      available: true,
      isPreorder: false,
      isMonthlyLimited: false,
      inStock: true,
      canOrder: true,
      stock: 20,
      availableQty: 20,
    }));
  if (name === "product.salesRanking") return [];
  if (name === "promotions.active") return null;
  return null;
}
