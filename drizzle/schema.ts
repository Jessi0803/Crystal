import type { OrderPromotion, PromotionQuote } from "../shared/promotions";
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, boolean, index, uniqueIndex, longtext, decimal, smallint, tinyint } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  // Email 會員密碼（bcrypt 雜湊）
  passwordHash: varchar("passwordHash", { length: 256 }),
  sessionVersion: int("sessionVersion").default(0).notNull(),
  // Email 驗證狀態
  emailVerified: boolean("emailVerified").default(false).notNull(),
  // Email 驗證 token（有效期 24 小時）
  verifyToken: varchar("verifyToken", { length: 128 }),
  verifyTokenExpiresAt: timestamp("verifyTokenExpiresAt"),
  // 密碼重設 token（有效期 1 小時）
  resetToken: varchar("resetToken", { length: 128 }),
  resetTokenExpiresAt: timestamp("resetTokenExpiresAt"),
  loginMethod: varchar("loginMethod", { length: 64 }),
  // LINE Login 提供的信箱（僅供後台參考，不參與登入與訂單比對）
  lineEmail: varchar("lineEmail", { length: 320 }),
  // LINE 名稱與大頭貼（僅供後台辨識會員，LINE 登入或綁定時更新）
  lineDisplayName: varchar("lineDisplayName", { length: 100 }),
  linePictureUrl: varchar("linePictureUrl", { length: 1024 }),
  // 生日（年份選填）；會員填寫後不可自行修改，需由管理員調整
  birthYear: smallint("birthYear"),
  birthMonth: tinyint("birthMonth"),
  birthDay: tinyint("birthDay"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── 商品庫存表 ───────────────────────────────────────────────────────────────
export const productInventory = mysqlTable("productInventory", {
  id: int("id").autoincrement().primaryKey(),
  productId: varchar("productId", { length: 64 }).notNull().unique(),
  productName: varchar("productName", { length: 200 }).notNull(),
  // 實際庫存數量（-1 = 無限庫存）
  stock: int("stock").default(-1).notNull(),
  // 是否允許預購（庫存為0時仍可下單）
  allowPreorder: boolean("allowPreorder").default(false).notNull(),
  // 預購說明文字（如：預計 7-14 天出貨）
  preorderNote: varchar("preorderNote", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductInventory = typeof productInventory.$inferSelect;
export type InsertProductInventory = typeof productInventory.$inferInsert;

// ─── 庫存鎖定表（結帳保留中，10分鐘後自動釋放）─────────────────────────────
export const inventoryLocks = mysqlTable("inventoryLocks", {
  id: int("id").autoincrement().primaryKey(),
  productId: varchar("productId", { length: 64 }).notNull(),
  purchaseOptionId: varchar("purchaseOptionId", { length: 64 }),
  quantity: int("quantity").default(1).notNull(),
  // 鎖定的 session token（匿名用戶用）
  sessionToken: varchar("sessionToken", { length: 128 }).notNull(),
  // 鎖定到期時間（預設 10 分鐘後）
  expiresAt: timestamp("expiresAt").notNull(),
  // 關聯的訂單（付款成功後填入）
  orderId: int("orderId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("inventory_locks_product_expiry_idx").on(table.productId, table.expiresAt),
  index("inventory_locks_order_idx").on(table.orderId),
]);

export type InventoryLock = typeof inventoryLocks.$inferSelect;
export type InsertInventoryLock = typeof inventoryLocks.$inferInsert;

// ─── 訂單主表 ─────────────────────────────────────────────────────────────────
export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  // 關聯會員（若為匿名購買則為 null）
  userId: int("userId"),
  // 綠界交易編號（MerchantTradeNo）
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }).notNull().unique(),
  // 綠界回傳的交易序號
  tradeNo: varchar("tradeNo", { length: 64 }),
  paypalOrderId: varchar("paypalOrderId", { length: 64 }),
  // 付款狀態
  paymentStatus: mysqlEnum("paymentStatus", [
    "pending",       // 待付款
    "paid",          // 已付款（刷卡/Apple Pay）
    "transfer_pending", // 銀行轉帳待確認
    "confirmed",     // 老闆已確認收款
    "failed",        // 付款失敗
    "cancelled",     // 已取消
  ]).default("pending").notNull(),
  // 付款方式
  paymentMethod: mysqlEnum("paymentMethod", [
    "credit",        // 信用卡 / Apple Pay
    "atm",           // 銀行轉帳（私帳）
    "paypal",        // PayPal（海外）
  ]).default("credit").notNull(),
  // 結帳配送地區（國內超商／綠界；海外僅國際宅配 + PayPal）
  deliveryRegion: varchar("deliveryRegion", { length: 16 }).default("domestic").notNull(),
  // 配送方式
  shippingMethod: mysqlEnum("shippingMethod", [
    "cvs_711",       // 7-11 超商取貨
    "cvs_family",    // 全家超商取貨
    "home",          // 宅配
  ]).notNull().default("home"),
  // 訂單狀態
  orderStatus: mysqlEnum("orderStatus", [
    "pending_payment",  // 待付款
    "deposit_paid",     // 已付訂金（客製化）
    "paid",             // 已付款（待出貨）
    "processing",       // 處理中（備貨）
    "shipped",          // 已出貨
    "arrived",          // 已到店/已送達
    "picked_up",        // 已取貨
    "not_picked",       // 未取貨/退件
    "completed",        // 已完成
    "cancelled",        // 已取消
  ]).default("pending_payment").notNull(),
  // 是否為預購訂單
  isPreorder: boolean("isPreorder").default(false).notNull(),
  // 是否為客製化訂金訂單
  isCustomOrder: boolean("isCustomOrder").default(false).notNull(),
  // 單筆訂單免運覆寫（例如合併訂單後由後台處理免運）
  freeShippingOverride: boolean("freeShippingOverride").default(false).notNull(),
  // 僅新訂單明確設定版本；舊訂單維持 NULL，禁止回填升級。
  promotionFlowVersion: tinyint("promotionFlowVersion"),
  promotion: json("promotion").$type<OrderPromotion | null>(),
  customQuote: json("customQuote").$type<PromotionQuote | null>(),
  // 訂單金額
  totalAmount: int("totalAmount").notNull(),
  // 購買人資訊
  buyerName: varchar("buyerName", { length: 64 }).notNull(),
  buyerEmail: varchar("buyerEmail", { length: 320 }).notNull(),
  buyerPhone: varchar("buyerPhone", { length: 20 }).notNull(),
  // 超商物流資訊
  cvsStoreId: varchar("cvsStoreId", { length: 20 }),
  cvsStoreName: varchar("cvsStoreName", { length: 100 }),
  cvsType: varchar("cvsType", { length: 20 }),
  // 宅配地址
  shippingAddress: text("shippingAddress"),
  receiverZipCode: varchar("receiverZipCode", { length: 10 }),
  // 銀行轉帳末五碼（客人填入）
  transferLastFive: varchar("transferLastFive", { length: 5 }),
  // 銀行轉帳成功截圖 URL 或 data URL（客人上傳）
  transferReceiptUrl: longtext("transferReceiptUrl"),
  // 顧客諮詢備註（客製化報名表單填寫內容）
  customerNote: text("customerNote"),
  // 老闆備註
  adminNote: text("adminNote"),
  // 綠界回傳的完整通知資料（JSON）
  ecpayNotifyData: json("ecpayNotifyData"),
  // 庫存是否已扣減（防止重複扣減）
  inventoryDeducted: boolean("inventoryDeducted").default(false).notNull(),
  // 付款時間
  paidAt: timestamp("paidAt"),
  // 老闆確認收款時間（銀行轉帳用）
  confirmedAt: timestamp("confirmedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("orders_created_at_idx").on(table.createdAt),
  index("orders_order_status_created_at_idx").on(table.orderStatus, table.createdAt),
  index("orders_payment_status_created_at_idx").on(table.paymentStatus, table.createdAt),
  index("orders_paid_at_idx").on(table.paidAt),
]);

export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;

// ─── 後台手動合併訂單 ───────────────────────────────────────────────────────
export const orderMergeGroups = mysqlTable("orderMergeGroups", {
  id: int("id").autoincrement().primaryKey(),
  mergeCode: varchar("mergeCode", { length: 32 }).notNull().unique(),
  mainOrderId: int("mainOrderId").notNull().unique(),
  adminNote: text("adminNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("order_merge_groups_main_order_id_idx").on(table.mainOrderId),
]);

export type OrderMergeGroup = typeof orderMergeGroups.$inferSelect;
export type InsertOrderMergeGroup = typeof orderMergeGroups.$inferInsert;

export const orderMergeMembers = mysqlTable("orderMergeMembers", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  orderId: int("orderId").notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("order_merge_members_group_id_idx").on(table.groupId),
  index("order_merge_members_order_id_idx").on(table.orderId),
]);

export type OrderMergeMember = typeof orderMergeMembers.$inferSelect;
export type InsertOrderMergeMember = typeof orderMergeMembers.$inferInsert;

export type OrderItemConfigurationSnapshot = {
  version: 1;
  baseProductName: string;
  purchaseOption: { id: string; label: string } | null;
  /**
   * 客製方案的規格（手鍊／項鍊／吊飾）。非客製商品與這之前的舊訂單為 null，
   * 讀取端一律視為手鍊，見 shared/customSpecs 的 DEFAULT_CUSTOM_SPEC_CODE。
   */
  spec?: { code: string; label: string } | null;
  wristSizes: {
    key: string;
    label: string;
    value: number;
    unit: "cm";
  }[];
  clasp: {
    code: "elastic" | "lobster" | "magnetic";
    label: "彈力繩" | "龍蝦扣" | "磁扣";
    surcharge: number;
  } | null;
  fitPreference: {
    code: "just-right" | "loose";
    label: "剛好" | "微鬆";
  } | null;
  pricing: {
    basePrice: number;
    claspSurcharge: number;
    unitPrice: number;
  };
};

// ─── 訂單商品明細表 ───────────────────────────────────────────────────────────
export const orderItems = mysqlTable("orderItems", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  productId: varchar("productId", { length: 64 }).notNull(),
  productName: varchar("productName", { length: 200 }).notNull(),
  productImage: text("productImage"),
  quantity: int("quantity").notNull(),
  unitPrice: int("unitPrice").notNull(),
  subtotal: int("subtotal").notNull(),
  purchaseOptionId: varchar("purchaseOptionId", { length: 64 }),
  configurationSnapshot: json("configurationSnapshot").$type<OrderItemConfigurationSnapshot>(),
  // 是否為預購商品
  isPreorder: boolean("isPreorder").default(false).notNull(),
}, (table) => [
  index("order_items_order_id_idx").on(table.orderId),
]);

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = typeof orderItems.$inferInsert;

export const orderBalancePayments = mysqlTable("orderBalancePayments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().unique(),
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }).notNull().unique(),
  amount: int("amount").notNull(),
  shippingFee: int("shippingFee").default(0).notNull(),
  paymentFee: int("paymentFee").default(0).notNull(),
  totalAmount: int("totalAmount").notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["credit", "atm"]).default("credit").notNull(),
  paymentStatus: mysqlEnum("paymentStatus", [
    "pending",
    "transfer_pending",
    "paid",
    "failed",
    "cancelled",
  ]).default("pending").notNull(),
  transferLastFive: varchar("transferLastFive", { length: 5 }),
  transferReceiptUrl: longtext("transferReceiptUrl"),
  tradeNo: varchar("tradeNo", { length: 64 }),
  ecpayNotifyData: json("ecpayNotifyData"),
  paidAt: timestamp("paidAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("order_balance_payments_merchant_trade_no_idx").on(table.merchantTradeNo),
]);

export type OrderBalancePayment = typeof orderBalancePayments.$inferSelect;
export type InsertOrderBalancePayment = typeof orderBalancePayments.$inferInsert;

// 每次送往綠界的尾款付款嘗試。orderBalancePayments.merchantTradeNo 保留作為
// 客戶固定連結，實際送給綠界的唯一 MerchantTradeNo 則存放於此表。
export const orderBalancePaymentAttempts = mysqlTable("orderBalancePaymentAttempts", {
  id: int("id").autoincrement().primaryKey(),
  balancePaymentId: int("balancePaymentId").notNull(),
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }).notNull().unique(),
  amount: int("amount").notNull(),
  shippingFee: int("shippingFee").default(0).notNull(),
  paymentFee: int("paymentFee").default(0).notNull(),
  totalAmount: int("totalAmount").notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["credit"]).default("credit").notNull(),
  paymentStatus: mysqlEnum("paymentStatus", [
    "pending",
    "paid",
    "failed",
    "superseded",
  ]).default("pending").notNull(),
  checkoutData: json("checkoutData"),
  tradeNo: varchar("tradeNo", { length: 64 }),
  ecpayNotifyData: json("ecpayNotifyData"),
  paidAt: timestamp("paidAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("order_balance_payment_attempts_balance_id_idx").on(table.balancePaymentId),
]);

export type OrderBalancePaymentAttempt = typeof orderBalancePaymentAttempts.$inferSelect;

export const orderECPayPayments = mysqlTable("orderECPayPayments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }).notNull().unique(),
  totalAmount: int("totalAmount").notNull(),
  status: mysqlEnum("status", ["pending", "failed", "paid", "duplicate_paid", "review_paid"]).default("pending").notNull(),
  tradeNo: varchar("tradeNo", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("order_ecpay_payments_order_id_idx").on(table.orderId),
]);

// ─── 物流訂單表 ───────────────────────────────────────────────────────────────
export const logisticsOrders = mysqlTable("logisticsOrders", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().unique(),
  // 綠界物流訂單編號
  logisticsMerchantTradeNo: varchar("logisticsMerchantTradeNo", { length: 32 }).notNull().unique(),
  // 綠界回傳的物流交易序號
  allPayLogisticsId: varchar("allPayLogisticsId", { length: 64 }),
  // 物流類型
  logisticsType: mysqlEnum("logisticsType", [
    "CVS",    // 超商取貨
    "HOME",   // 宅配
  ]).notNull(),
  // 超商類型（UNIMART=7-11, FAMI=全家）
  logisticsSubType: varchar("logisticsSubType", { length: 20 }),
  // 物流狀態
  logisticsStatus: mysqlEnum("logisticsStatus", [
    "created",      // 已建立物流訂單
    "in_transit",   // 運送中
    "arrived",      // 已到店/已送達
    "picked_up",    // 已取貨
    "returned",     // 已退回
    "failed",       // 物流失敗
  ]).default("created").notNull(),
  // 超商交貨便條碼（CVS 用）
  cvsPaymentNo: varchar("cvsPaymentNo", { length: 64 }),
  cvsValidationNo: varchar("cvsValidationNo", { length: 64 }),
  // 宅配追蹤號碼
  bookingNote: varchar("bookingNote", { length: 64 }),
  // 綠界物流回傳原始資料
  ecpayLogisticsData: json("ecpayLogisticsData"),
  // 到店時間
  arrivedAt: timestamp("arrivedAt"),
  // 取貨時間
  pickedUpAt: timestamp("pickedUpAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LogisticsOrder = typeof logisticsOrders.$inferSelect;
export type InsertLogisticsOrder = typeof logisticsOrders.$inferInsert;

// ─── 物流事件歷史 ────────────────────────────────────────────────────────────
// logisticsOrders 保存「目前狀態」；此表保存每次有效回呼，供顧客時間軸與後台反查。
export const logisticsEvents = mysqlTable("logisticsEvents", {
  id: int("id").autoincrement().primaryKey(),
  logisticsOrderId: int("logisticsOrderId").notNull(),
  orderId: int("orderId").notNull(),
  eventKey: varchar("eventKey", { length: 64 }).notNull().unique(),
  eventKind: mysqlEnum("eventKind", ["status", "record_only", "synthetic"]).notNull(),
  normalizedStatus: mysqlEnum("normalizedStatus", [
    "created",
    "in_transit",
    "arrived",
    "picked_up",
    "returned",
    "failed",
  ]),
  rawCode: varchar("rawCode", { length: 20 }),
  message: varchar("message", { length: 255 }),
  occurredAt: timestamp("occurredAt").notNull(),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
  rawData: json("rawData"),
}, (table) => [
  index("logistics_events_logistics_occurred_idx").on(table.logisticsOrderId, table.occurredAt),
  index("logistics_events_order_occurred_idx").on(table.orderId, table.occurredAt),
]);

export type LogisticsEvent = typeof logisticsEvents.$inferSelect;
export type InsertLogisticsEvent = typeof logisticsEvents.$inferInsert;

// ─── 金流監控與管理員操作稽核 ────────────────────────────────────────────────
// 不設外鍵，讓訂單或會員日後刪除時仍保留事件軌跡。
export const operationAuditEvents = mysqlTable("operationAuditEvents", {
  id: int("id").autoincrement().primaryKey(),
  source: varchar("source", { length: 32 }).notNull(),
  category: varchar("category", { length: 32 }).notNull(),
  action: varchar("action", { length: 96 }).notNull(),
  outcome: varchar("outcome", { length: 24 }).notNull(),
  severity: varchar("severity", { length: 16 }).notNull().default("info"),
  orderId: int("orderId"),
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }),
  actorUserId: int("actorUserId"),
  summary: varchar("summary", { length: 255 }).notNull(),
  details: json("details").$type<Record<string, unknown>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("operation_audit_created_at_idx").on(table.createdAt),
  index("operation_audit_order_created_at_idx").on(table.orderId, table.createdAt),
  index("operation_audit_merchant_created_at_idx").on(table.merchantTradeNo, table.createdAt),
  index("operation_audit_outcome_created_at_idx").on(table.outcome, table.createdAt),
]);

export type OperationAuditEvent = typeof operationAuditEvents.$inferSelect;
export type InsertOperationAuditEvent = typeof operationAuditEvents.$inferInsert;

// ─── AI 客服問答紀錄表 ────────────────────────────────────────────────────────
export const chatbotLogs = mysqlTable("chatbotLogs", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 64 }).notNull(),
  userId: int("userId"),
  customerName: varchar("customerName", { length: 100 }),
  customerEmail: varchar("customerEmail", { length: 320 }),
  customerQuestion: text("customerQuestion").notNull(),
  botReply: text("botReply").notNull(),
  relatedProducts: json("relatedProducts"),
  retrievedQuestions: json("retrievedQuestions"),
  retrievedKnowledge: json("retrievedKnowledge").$type<Array<{
    id: string;
    question: string;
    category: string;
    score: number;
  }>>(),
  answerStatus: mysqlEnum("answerStatus", ["complete", "low_confidence", "knowledge_gap", "handoff"]),
  answerStatusReason: varchar("answerStatusReason", { length: 255 }),
  topKnowledgeScore: decimal("topKnowledgeScore", { precision: 5, scale: 4, mode: "number" }),
  usedFallback: boolean("usedFallback"),
  pagePath: varchar("pagePath", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("chatbot_logs_created_at_idx").on(table.createdAt),
  index("chatbot_logs_session_created_at_idx").on(table.sessionId, table.createdAt),
  index("chatbot_logs_user_created_at_idx").on(table.userId, table.createdAt),
  index("chatbot_logs_answer_status_created_at_idx").on(table.answerStatus, table.createdAt),
]);

export type ChatbotLog = typeof chatbotLogs.$inferSelect;
export type InsertChatbotLog = typeof chatbotLogs.$inferInsert;

// ─── Chatbot 動態知識庫 ───────────────────────────────────────────────────────
export const chatbotKnowledge = mysqlTable("chatbotKnowledge", {
  id: varchar("id", { length: 128 }).primaryKey(),
  sourceType: varchar("sourceType", { length: 32 }).notNull(),
  sourceId: varchar("sourceId", { length: 64 }).notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  embedText: text("embedText").notNull(),
  keywords: json("keywords").$type<string[]>(),
  category: varchar("category", { length: 64 }).notNull(),
  relatedProductIds: json("relatedProductIds").$type<string[]>(),
  vector: json("vector").$type<number[]>(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("chatbot_knowledge_source_idx").on(table.sourceType, table.sourceId),
  index("chatbot_knowledge_active_idx").on(table.active),
]);

export type ChatbotKnowledge = typeof chatbotKnowledge.$inferSelect;
export type InsertChatbotKnowledge = typeof chatbotKnowledge.$inferInsert;

// ─── 網站設定表 ───────────────────────────────────────────────────────────────
export const siteSettings = mysqlTable("siteSettings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SiteSetting = typeof siteSettings.$inferSelect;
export type InsertSiteSetting = typeof siteSettings.$inferInsert;

export type WristSizePriceRule = {
  maxWristSize: number;
  price: number;
};

export type ProductPurchaseOption = {
  id: string;
  label: string;
  type?: "single" | "combo";
  price: number;
  originalPrice?: number | null;
  description?: string;
  stock?: number | null;
  active?: boolean;
  // 方案專屬圖片（data URL 或網址）；未設定時沿用商品主圖
  image?: string | null;
  wristSizePriceRules?: WristSizePriceRule[] | null;
  wristSizeGroups?: {
    id: string;
    label: string;
    wristSizePriceRules: WristSizePriceRule[];
  }[] | null;
};

// ─── 商品表 ───────────────────────────────────────────────────────────────────
export const dbProducts = mysqlTable("products", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  subtitle: varchar("subtitle", { length: 200 }).notNull().default(""),
  category: varchar("category", { length: 64 }).notNull(),
  categoryLabel: varchar("categoryLabel", { length: 64 }).notNull(),
  categories: json("categories").$type<string[]>(),
  categoryLabels: json("categoryLabels").$type<string[]>(),
  price: int("price").notNull(),
  originalPrice: int("originalPrice"),
  priceRange: varchar("priceRange", { length: 200 }),
  depositRange: varchar("depositRange", { length: 200 }),
  image: text("image").notNull(),
  images: json("images").$type<string[]>(),
  videoUrl: text("videoUrl"),
  tags: json("tags").$type<string[]>(),
  description: text("description"),
  story: text("story"),
  benefits: json("benefits").$type<string[]>(),
  suitableFor: json("suitableFor").$type<string[]>(),
  howToUse: json("howToUse").$type<string[]>(),
  disclaimer: text("disclaimer"),
  crystalType: text("crystalType"),
  color: varchar("color", { length: 100 }),
  secondaryColor: varchar("secondaryColor", { length: 100 }),
  featured: boolean("featured").notNull().default(false),
  active: boolean("active").notNull().default(true),
  isMonthlyLimited: boolean("isMonthlyLimited").notNull().default(false),
  twoItemFreeShippingEligible: boolean("twoItemFreeShippingEligible").notNull().default(true),
  claspOptions: json("claspOptions").$type<("elastic" | "lobster" | "magnetic")[]>(),
  showWristSize: boolean("showWristSize").notNull().default(true),
  showFitPreference: boolean("showFitPreference").notNull().default(true),
  wristSizeMin: decimal("wristSizeMin", { precision: 4, scale: 1, mode: "number" }).notNull().default(13),
  wristSizeMax: decimal("wristSizeMax", { precision: 4, scale: 1, mode: "number" }).notNull().default(19),
  wristSizePriceRules: json("wristSizePriceRules").$type<WristSizePriceRule[]>(),
  purchaseOptions: json("purchaseOptions").$type<ProductPurchaseOption[]>(),
  scheduledPublishAt: timestamp("scheduledPublishAt"),
  scheduledUnpublishAt: timestamp("scheduledUnpublishAt"),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DbProduct = typeof dbProducts.$inferSelect;
export type InsertDbProduct = typeof dbProducts.$inferInsert;

// ─── 會員專屬優惠券 ───────────────────────────────────────────────────────────
// 優惠券模板：管理員設定的規則，建立模板不代表任何會員已持有
export const couponTemplates = mysqlTable("couponTemplates", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  // 固定金額折抵（新台幣）
  discountAmount: int("discountAmount").notNull(),
  // 最低消費（以商品小計計算，不含運費）
  minOrderAmount: int("minOrderAmount").notNull().default(0),
  // 有效期限：發放後 N 天，或固定截止日期
  validityType: mysqlEnum("validityType", ["days_after_issue", "fixed_date"]).notNull().default("days_after_issue"),
  validDays: int("validDays"),
  fixedExpiresAt: timestamp("fixedExpiresAt"),
  maxPerUser: int("maxPerUser").notNull().default(1),
  isActive: boolean("isActive").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CouponTemplate = typeof couponTemplates.$inferSelect;
export type InsertCouponTemplate = typeof couponTemplates.$inferInsert;

// 會員持有的優惠券：發放當下 snapshot 名稱、金額、低消與到期日，模板之後修改不影響
export const memberCoupons = mysqlTable("memberCoupons", {
  id: int("id").autoincrement().primaryKey(),
  couponTemplateId: int("couponTemplateId").notNull(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  discountAmount: int("discountAmount").notNull(),
  minOrderAmount: int("minOrderAmount").notNull().default(0),
  issuedAt: timestamp("issuedAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  // available：可使用；reserved：已套用在待付款訂單；used：訂單已付款
  status: mysqlEnum("status", ["available", "reserved", "used"]).notNull().default("available"),
  orderId: int("orderId"),
  reservedAt: timestamp("reservedAt"),
  usedAt: timestamp("usedAt"),
  // LINE_FRIEND / BIRTHDAY / ADMIN_GIFT / CAMPAIGN
  source: varchar("source", { length: 32 }).notNull(),
  // 週期性活動的防重複鍵，例如 birthday:2026；一般人工發券維持 null
  campaignKey: varchar("campaignKey", { length: 64 }),
  issuedByUserId: int("issuedByUserId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("member_coupons_user_status_idx").on(table.userId, table.status),
  index("member_coupons_template_idx").on(table.couponTemplateId),
  index("member_coupons_order_idx").on(table.orderId),
  uniqueIndex("member_coupons_campaign_user_unique").on(table.source, table.campaignKey, table.userId),
]);

export type MemberCoupon = typeof memberCoupons.$inferSelect;
export type InsertMemberCoupon = typeof memberCoupons.$inferInsert;

// LINE 好友綁定禮領取紀錄：同一會員、同一 LINE 帳號都只能領一次（由 UNIQUE 保證）
export const lineFriendRewards = mysqlTable("lineFriendRewards", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  lineUserId: varchar("lineUserId", { length: 64 }).notNull().unique(),
  couponTemplateId: int("couponTemplateId").notNull(),
  memberCouponId: int("memberCouponId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type LineFriendReward = typeof lineFriendRewards.$inferSelect;

// ─── 商品顧客回饋 ─────────────────────────────────────────────────────────────
// 第一階段只有後台人工建立（source=admin）；第二階段顧客投稿沿用同一張表，
// 以 source=customer + userId + orderItemId 區分，並走 pending → 審核 → published。
//
// productName 是建立／改綁商品時寫入的快照（同 orderItems.productName 的做法）：
// 商品之後被刪除，後台仍看得出這則回饋原本屬於哪個商品。
export const productReviews = mysqlTable("productReviews", {
  id: int("id").autoincrement().primaryKey(),
  // 對應 products.id（varchar）；本專案不建 FK，商品是否存在由 API 驗證
  productId: varchar("productId", { length: 64 }).notNull(),
  productName: varchar("productName", { length: 200 }).notNull(),
  // admin：後台人工建立；customer：第二階段顧客投稿
  source: mysqlEnum("source", ["admin", "customer"]).notNull().default("admin"),
  // 以下兩欄第一階段恆為 null，保留給第二階段的已購買驗證
  userId: int("userId"),
  orderItemId: int("orderItemId"),
  displayName: varchar("displayName", { length: 50 }).notNull(),
  rating: tinyint("rating").notNull(),
  content: text("content").notNull(),
  // 回饋圖片網址（Vercel Blob），最多 3 張，陣列順序即顯示順序
  images: json("images").$type<string[]>(),
  // pending：待審核（第二階段用）；published：商品頁顯示；hidden：隱藏
  status: mysqlEnum("status", ["pending", "published", "hidden"]).notNull().default("published"),
  // 首頁「暖心回饋」精選；第一階段只存欄位，首頁尚未串接
  isFeatured: boolean("isFeatured").notNull().default(false),
  sortOrder: int("sortOrder").notNull().default(0),
  // 第一次切到 published 的時間；之後隱藏再上架不覆寫
  publishedAt: timestamp("publishedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("product_reviews_product_status_idx").on(table.productId, table.status),
  index("product_reviews_featured_idx").on(table.isFeatured, table.status),
  // 一個 orderItem 只能留一則顧客評價。MySQL／TiDB 的 UNIQUE 允許多筆 NULL，
  // 後台建立的回饋 orderItemId 為 null，不受影響（已在 TiDB 8.5.3 實測）。
  uniqueIndex("product_reviews_order_item_unique").on(table.orderItemId),
]);

export type ProductReview = typeof productReviews.$inferSelect;
export type InsertProductReview = typeof productReviews.$inferInsert;

// 全館自動滿額折抵；資格與規則另保存於訂單，不受之後編輯影響。
export const promotions = mysqlTable("promotions", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  threshold: int("threshold").notNull(),
  discountAmount: int("discountAmount").notNull(),
  maxDiscount: int("maxDiscount"),
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt").notNull(),
  isActive: boolean("isActive").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
