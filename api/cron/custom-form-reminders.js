// server/customFormReminders.ts
import { sql as sql5 } from "drizzle-orm";

// shared/const.ts
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var CUSTOM_PRODUCT_ID = "custom-deposit-product";
var CUSTOM_TAROT_PRODUCT_ID = "tarot-crystal-deposit-product";
var CUSTOM_CHAKRA_PRODUCT_ID = "chakra-crystal-deposit-product";
var CUSTOM_NUMEROLOGY_PRODUCT_ID = "numerology-crystal-deposit-product";
var CUSTOM_PRODUCT_IDS = [CUSTOM_PRODUCT_ID, CUSTOM_TAROT_PRODUCT_ID, CUSTOM_CHAKRA_PRODUCT_ID, CUSTOM_NUMEROLOGY_PRODUCT_ID];

// server/db.ts
import { eq, and, gt, sql } from "drizzle-orm";

// server/_core/emailNormalize.ts
function normalizeOrderEmail(email) {
  return email.trim().toLowerCase();
}

// server/db.ts
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

// drizzle/schema.ts
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, boolean, index, uniqueIndex, longtext, decimal, smallint, tinyint } from "drizzle-orm/mysql-core";
var users = mysqlTable("users", {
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
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var productInventory = mysqlTable("productInventory", {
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var inventoryLocks = mysqlTable("inventoryLocks", {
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
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => [
  index("inventory_locks_product_expiry_idx").on(table.productId, table.expiresAt),
  index("inventory_locks_order_idx").on(table.orderId)
]);
var orders = mysqlTable("orders", {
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
    "pending",
    // 待付款
    "paid",
    // 已付款（刷卡/Apple Pay）
    "transfer_pending",
    // 銀行轉帳待確認
    "confirmed",
    // 老闆已確認收款
    "failed",
    // 付款失敗
    "cancelled"
    // 已取消
  ]).default("pending").notNull(),
  // 付款方式
  paymentMethod: mysqlEnum("paymentMethod", [
    "credit",
    // 信用卡 / Apple Pay
    "atm",
    // 銀行轉帳（私帳）
    "paypal"
    // PayPal（海外）
  ]).default("credit").notNull(),
  // 結帳配送地區（國內超商／綠界；海外僅國際宅配 + PayPal）
  deliveryRegion: varchar("deliveryRegion", { length: 16 }).default("domestic").notNull(),
  // 配送方式
  shippingMethod: mysqlEnum("shippingMethod", [
    "cvs_711",
    // 7-11 超商取貨
    "cvs_family",
    // 全家超商取貨
    "home"
    // 宅配
  ]).notNull().default("home"),
  // 訂單狀態
  orderStatus: mysqlEnum("orderStatus", [
    "pending_payment",
    // 待付款
    "deposit_paid",
    // 已付訂金（客製化）
    "paid",
    // 已付款（待出貨）
    "processing",
    // 處理中（備貨）
    "shipped",
    // 已出貨
    "arrived",
    // 已到店/已送達
    "picked_up",
    // 已取貨
    "not_picked",
    // 未取貨/退件
    "completed",
    // 已完成
    "cancelled"
    // 已取消
  ]).default("pending_payment").notNull(),
  // 是否為預購訂單
  isPreorder: boolean("isPreorder").default(false).notNull(),
  // 是否為客製化訂金訂單
  isCustomOrder: boolean("isCustomOrder").default(false).notNull(),
  // 單筆訂單免運覆寫（例如合併訂單後由後台處理免運）
  freeShippingOverride: boolean("freeShippingOverride").default(false).notNull(),
  // 僅新訂單明確設定版本；舊訂單維持 NULL，禁止回填升級。
  promotionFlowVersion: tinyint("promotionFlowVersion"),
  promotion: json("promotion").$type(),
  customQuote: json("customQuote").$type(),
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("orders_created_at_idx").on(table.createdAt),
  index("orders_order_status_created_at_idx").on(table.orderStatus, table.createdAt),
  index("orders_payment_status_created_at_idx").on(table.paymentStatus, table.createdAt),
  index("orders_paid_at_idx").on(table.paidAt)
]);
var orderMergeGroups = mysqlTable("orderMergeGroups", {
  id: int("id").autoincrement().primaryKey(),
  mergeCode: varchar("mergeCode", { length: 32 }).notNull().unique(),
  mainOrderId: int("mainOrderId").notNull().unique(),
  adminNote: text("adminNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("order_merge_groups_main_order_id_idx").on(table.mainOrderId)
]);
var orderMergeMembers = mysqlTable("orderMergeMembers", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  orderId: int("orderId").notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => [
  index("order_merge_members_group_id_idx").on(table.groupId),
  index("order_merge_members_order_id_idx").on(table.orderId)
]);
var orderItems = mysqlTable("orderItems", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  productId: varchar("productId", { length: 64 }).notNull(),
  productName: varchar("productName", { length: 200 }).notNull(),
  productImage: text("productImage"),
  quantity: int("quantity").notNull(),
  unitPrice: int("unitPrice").notNull(),
  subtotal: int("subtotal").notNull(),
  purchaseOptionId: varchar("purchaseOptionId", { length: 64 }),
  configurationSnapshot: json("configurationSnapshot").$type(),
  // 是否為預購商品
  isPreorder: boolean("isPreorder").default(false).notNull()
}, (table) => [
  index("order_items_order_id_idx").on(table.orderId)
]);
var orderBalancePayments = mysqlTable("orderBalancePayments", {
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
    "cancelled"
  ]).default("pending").notNull(),
  transferLastFive: varchar("transferLastFive", { length: 5 }),
  transferReceiptUrl: longtext("transferReceiptUrl"),
  tradeNo: varchar("tradeNo", { length: 64 }),
  ecpayNotifyData: json("ecpayNotifyData"),
  paidAt: timestamp("paidAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("order_balance_payments_merchant_trade_no_idx").on(table.merchantTradeNo)
]);
var orderBalancePaymentAttempts = mysqlTable("orderBalancePaymentAttempts", {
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
    "superseded"
  ]).default("pending").notNull(),
  checkoutData: json("checkoutData"),
  tradeNo: varchar("tradeNo", { length: 64 }),
  ecpayNotifyData: json("ecpayNotifyData"),
  paidAt: timestamp("paidAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("order_balance_payment_attempts_balance_id_idx").on(table.balancePaymentId)
]);
var orderECPayPayments = mysqlTable("orderECPayPayments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  merchantTradeNo: varchar("merchantTradeNo", { length: 32 }).notNull().unique(),
  totalAmount: int("totalAmount").notNull(),
  status: mysqlEnum("status", ["pending", "failed", "paid", "duplicate_paid", "review_paid"]).default("pending").notNull(),
  tradeNo: varchar("tradeNo", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => [
  index("order_ecpay_payments_order_id_idx").on(table.orderId)
]);
var logisticsOrders = mysqlTable("logisticsOrders", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().unique(),
  // 綠界物流訂單編號
  logisticsMerchantTradeNo: varchar("logisticsMerchantTradeNo", { length: 32 }).notNull().unique(),
  // 綠界回傳的物流交易序號
  allPayLogisticsId: varchar("allPayLogisticsId", { length: 64 }),
  // 物流類型
  logisticsType: mysqlEnum("logisticsType", [
    "CVS",
    // 超商取貨
    "HOME"
    // 宅配
  ]).notNull(),
  // 超商類型（UNIMART=7-11, FAMI=全家）
  logisticsSubType: varchar("logisticsSubType", { length: 20 }),
  // 物流狀態
  logisticsStatus: mysqlEnum("logisticsStatus", [
    "created",
    // 已建立物流訂單
    "in_transit",
    // 運送中
    "arrived",
    // 已到店/已送達
    "picked_up",
    // 已取貨
    "returned",
    // 已退回
    "failed"
    // 物流失敗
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var logisticsEvents = mysqlTable("logisticsEvents", {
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
    "failed"
  ]),
  rawCode: varchar("rawCode", { length: 20 }),
  message: varchar("message", { length: 255 }),
  occurredAt: timestamp("occurredAt").notNull(),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
  rawData: json("rawData")
}, (table) => [
  index("logistics_events_logistics_occurred_idx").on(table.logisticsOrderId, table.occurredAt),
  index("logistics_events_order_occurred_idx").on(table.orderId, table.occurredAt)
]);
var operationAuditEvents = mysqlTable("operationAuditEvents", {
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
  details: json("details").$type(),
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => [
  index("operation_audit_created_at_idx").on(table.createdAt),
  index("operation_audit_order_created_at_idx").on(table.orderId, table.createdAt),
  index("operation_audit_merchant_created_at_idx").on(table.merchantTradeNo, table.createdAt),
  index("operation_audit_outcome_created_at_idx").on(table.outcome, table.createdAt)
]);
var chatbotLogs = mysqlTable("chatbotLogs", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 64 }).notNull(),
  userId: int("userId"),
  customerName: varchar("customerName", { length: 100 }),
  customerEmail: varchar("customerEmail", { length: 320 }),
  customerQuestion: text("customerQuestion").notNull(),
  botReply: text("botReply").notNull(),
  relatedProducts: json("relatedProducts"),
  retrievedQuestions: json("retrievedQuestions"),
  retrievedKnowledge: json("retrievedKnowledge").$type(),
  answerStatus: mysqlEnum("answerStatus", ["complete", "low_confidence", "knowledge_gap", "handoff"]),
  answerStatusReason: varchar("answerStatusReason", { length: 255 }),
  topKnowledgeScore: decimal("topKnowledgeScore", { precision: 5, scale: 4, mode: "number" }),
  usedFallback: boolean("usedFallback"),
  pagePath: varchar("pagePath", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => [
  index("chatbot_logs_created_at_idx").on(table.createdAt),
  index("chatbot_logs_session_created_at_idx").on(table.sessionId, table.createdAt),
  index("chatbot_logs_user_created_at_idx").on(table.userId, table.createdAt),
  index("chatbot_logs_answer_status_created_at_idx").on(table.answerStatus, table.createdAt)
]);
var chatbotKnowledge = mysqlTable("chatbotKnowledge", {
  id: varchar("id", { length: 128 }).primaryKey(),
  sourceType: varchar("sourceType", { length: 32 }).notNull(),
  sourceId: varchar("sourceId", { length: 64 }).notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  embedText: text("embedText").notNull(),
  keywords: json("keywords").$type(),
  category: varchar("category", { length: 64 }).notNull(),
  relatedProductIds: json("relatedProductIds").$type(),
  vector: json("vector").$type(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("chatbot_knowledge_source_idx").on(table.sourceType, table.sourceId),
  index("chatbot_knowledge_active_idx").on(table.active)
]);
var siteSettings = mysqlTable("siteSettings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var dbProducts = mysqlTable("products", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  subtitle: varchar("subtitle", { length: 200 }).notNull().default(""),
  category: varchar("category", { length: 64 }).notNull(),
  categoryLabel: varchar("categoryLabel", { length: 64 }).notNull(),
  categories: json("categories").$type(),
  categoryLabels: json("categoryLabels").$type(),
  price: int("price").notNull(),
  originalPrice: int("originalPrice"),
  priceRange: varchar("priceRange", { length: 200 }),
  depositRange: varchar("depositRange", { length: 200 }),
  image: text("image").notNull(),
  images: json("images").$type(),
  videoUrl: text("videoUrl"),
  tags: json("tags").$type(),
  description: text("description"),
  story: text("story"),
  benefits: json("benefits").$type(),
  suitableFor: json("suitableFor").$type(),
  howToUse: json("howToUse").$type(),
  disclaimer: text("disclaimer"),
  crystalType: text("crystalType"),
  color: varchar("color", { length: 100 }),
  secondaryColor: varchar("secondaryColor", { length: 100 }),
  featured: boolean("featured").notNull().default(false),
  active: boolean("active").notNull().default(true),
  isMonthlyLimited: boolean("isMonthlyLimited").notNull().default(false),
  twoItemFreeShippingEligible: boolean("twoItemFreeShippingEligible").notNull().default(true),
  claspOptions: json("claspOptions").$type(),
  showWristSize: boolean("showWristSize").notNull().default(true),
  showFitPreference: boolean("showFitPreference").notNull().default(true),
  wristSizeMin: decimal("wristSizeMin", { precision: 4, scale: 1, mode: "number" }).notNull().default(13),
  wristSizeMax: decimal("wristSizeMax", { precision: 4, scale: 1, mode: "number" }).notNull().default(19),
  wristSizePriceRules: json("wristSizePriceRules").$type(),
  purchaseOptions: json("purchaseOptions").$type(),
  scheduledPublishAt: timestamp("scheduledPublishAt"),
  scheduledUnpublishAt: timestamp("scheduledUnpublishAt"),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var couponTemplates = mysqlTable("couponTemplates", {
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});
var memberCoupons = mysqlTable("memberCoupons", {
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("member_coupons_user_status_idx").on(table.userId, table.status),
  index("member_coupons_template_idx").on(table.couponTemplateId),
  index("member_coupons_order_idx").on(table.orderId),
  uniqueIndex("member_coupons_campaign_user_unique").on(table.source, table.campaignKey, table.userId)
]);
var lineFriendRewards = mysqlTable("lineFriendRewards", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  lineUserId: varchar("lineUserId", { length: 64 }).notNull().unique(),
  couponTemplateId: int("couponTemplateId").notNull(),
  memberCouponId: int("memberCouponId"),
  createdAt: timestamp("createdAt").defaultNow().notNull()
});
var productReviews = mysqlTable("productReviews", {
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
  images: json("images").$type(),
  // pending：待審核（第二階段用）；published：商品頁顯示；hidden：隱藏
  status: mysqlEnum("status", ["pending", "published", "hidden"]).notNull().default("published"),
  // 首頁「暖心回饋」精選；第一階段只存欄位，首頁尚未串接
  isFeatured: boolean("isFeatured").notNull().default(false),
  sortOrder: int("sortOrder").notNull().default(0),
  // 第一次切到 published 的時間；之後隱藏再上架不覆寫
  publishedAt: timestamp("publishedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => [
  index("product_reviews_product_status_idx").on(table.productId, table.status),
  index("product_reviews_featured_idx").on(table.isFeatured, table.status),
  // 一個 orderItem 只能留一則顧客評價。MySQL／TiDB 的 UNIQUE 允許多筆 NULL，
  // 後台建立的回饋 orderItemId 為 null，不受影響（已在 TiDB 8.5.3 實測）。
  uniqueIndex("product_reviews_order_item_unique").on(table.orderItemId)
]);
var promotions = mysqlTable("promotions", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  threshold: int("threshold").notNull(),
  discountAmount: int("discountAmount").notNull(),
  maxDiscount: int("maxDiscount"),
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt").notNull(),
  isActive: boolean("isActive").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
});

// server/_core/env.ts
var ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  // 綠界金流
  ecpayMerchantId: process.env.ECPAY_MERCHANT_ID ?? "",
  ecpayHashKey: process.env.ECPAY_HASH_KEY ?? "",
  ecpayHashIV: process.env.ECPAY_HASH_IV ?? "",
  // 綠界物流
  ecpayLogisticsMerchantId: process.env.ECPAY_LOGISTICS_MERCHANT_ID ?? "",
  ecpayLogisticsHashKey: process.env.ECPAY_LOGISTICS_HASH_KEY ?? "",
  ecpayLogisticsHashIV: process.env.ECPAY_LOGISTICS_HASH_IV ?? ""
};

// server/db.ts
var ADMIN_EMAIL_ALLOWLIST = new Set(
  [
    "goodaytarot@gmail.com",
    "baby90522@gmail.com",
    "k0919933386@gmail.com",
    ...process.env.ADMIN_EMAILS?.split(",") ?? []
  ].map((email) => email.trim()).filter(Boolean).map(normalizeOrderEmail)
);
var _pool = null;
function shouldUseTls(databaseUrl) {
  if (process.env.DATABASE_SSL === "true") return true;
  try {
    const url = new URL(databaseUrl);
    return url.hostname.includes("tidbcloud.com");
  } catch {
    return false;
  }
}
function createDb(databaseUrl) {
  if (!shouldUseTls(databaseUrl)) {
    return drizzle(databaseUrl);
  }
  const url = new URL(databaseUrl);
  _pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, "")),
    waitForConnections: true,
    connectionLimit: Number(process.env.DATABASE_CONNECTION_LIMIT || 10),
    ssl: {
      minVersion: "TLSv1.2",
      rejectUnauthorized: true
    }
  });
  return drizzle(_pool);
}
var _db = null;
async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// shared/branding.ts
var BRAND_LOGO_PATH = "/lafleur-brand-logo-v9.png";

// server/email.ts
import { Resend } from "resend";
var FROM_ADDRESS = "service@goodaytarot.com";
var BRAND_NAME = "LaFleur";
var ADMIN_ORDER_NOTIFICATION_EMAIL = process.env.ADMIN_ORDER_NOTIFICATION_EMAIL ?? "goodaytarot@gmail.com";
var OPS_ALERT_EMAIL = process.env.CERT_ALERT_EMAIL?.trim() || ADMIN_ORDER_NOTIFICATION_EMAIL;
function getSiteUrl() {
  return process.env.SITE_URL?.trim().replace(/\/$/, "") || "https://goodaytarot.com";
}
function renderCustomerEmailBrand() {
  const src = escapeHtml(`${getSiteUrl()}${BRAND_LOGO_PATH}`);
  return `<img src="${src}" alt="LaFleur" width="210" height="70" style="display:block;width:210px;max-width:100%;height:auto;margin:0 auto;border:0;" />`;
}
function getResend() {
  if (!ENV.resendApiKey) throw new Error("RESEND_API_KEY \u672A\u8A2D\u5B9A");
  return new Resend(ENV.resendApiKey);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
async function sendCustomFormReminderEmail(payload) {
  const resend = getResend();
  const { to, buyerName, merchantTradeNo, reminderStage, formUrl } = payload;
  const secondReminder = reminderStage === "72h";
  const html = `
<!DOCTYPE html>
<html lang="zh-TW">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9f7f4;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f7f4;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:520px;table-layout:fixed;overflow-wrap:anywhere;background:#ffffff;border:1px solid #e8e4df;">
        <tr>
          <td style="padding:32px 40px 24px;border-bottom:1px solid #f0ece7;text-align:center;">
            ${renderCustomerEmailBrand()}
          </td>
        </tr>
        <tr>
          <td style="padding:36px 40px;">
            <p style="margin:0 0 8px;font-size:13px;color:#555;">\u89AA\u611B\u7684 ${escapeHtml(buyerName)}\uFF0C</p>
            <h2 style="margin:0 0 16px;font-size:18px;font-weight:500;color:#1a1a1a;">\u4F60\u7684 LAFLEUR \u5BA2\u88FD\u8A2D\u8A08\u9084\u5728\u7B49\u4F60\u{1F90D}</h2>
            <p style="margin:0 0 24px;font-size:13px;color:#666;line-height:1.8;">
              \u6211\u5011\u9084\u6C92\u6709\u6536\u5230\u4F60\u7684\u5BA2\u88FD\u8CC7\u6599\uFF0C\u586B\u5BEB\u5B8C\u6210\u5F8C\u8A2D\u8A08\u5E2B\u624D\u80FD\u958B\u59CB\u70BA\u4F60\u9032\u884C\u8A2D\u8A08\u3002
              ${secondReminder ? "<br>\u9019\u662F\u6211\u5011\u518D\u4E00\u6B21\u6EAB\u67D4\u63D0\u9192\u4F60\u5B8C\u6210\u8868\u55AE\u3002" : ""}
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f7f4;padding:16px 20px;margin-bottom:24px;">
              <tr>
                <td style="font-size:13px;color:#555;padding:2px 0;">\u8A02\u55AE\u7DE8\u865F\uFF1A<strong style="color:#1a1a1a;">${escapeHtml(merchantTradeNo)}</strong></td>
              </tr>
            </table>
            <table cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
              <tr>
                <td style="background:#1a1a1a;">
                  <a href="${escapeHtml(formUrl)}" style="display:inline-block;padding:14px 32px;color:#ffffff;text-decoration:none;font-size:12px;letter-spacing:0.15em;">
                    \u586B\u5BEB\u5BA2\u88FD\u8CC7\u6599
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0;font-size:11px;color:#999;line-height:1.7;">
              \u82E5\u6309\u9215\u7121\u6CD5\u9EDE\u64CA\uFF0C\u8ACB\u8907\u88FD\u4EE5\u4E0B\u9023\u7D50\u8CBC\u5230\u700F\u89BD\u5668\uFF1A<br>
              <a href="${escapeHtml(formUrl)}" style="color:#b8936a;word-break:break-all;">${escapeHtml(formUrl)}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;border-top:1px solid #f0ece7;text-align:center;">
            <p style="margin:0;font-size:10px;color:#bbb;letter-spacing:0.1em;">
              \xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} ${BRAND_NAME} \xB7 \u5929\u7136\u6C34\u6676\u80FD\u91CF\u98FE\u54C1
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return resend.emails.send({
    from: `${BRAND_NAME} <${FROM_ADDRESS}>`,
    to,
    subject: secondReminder ? "\u3010LAFLEUR\u3011\u518D\u6B21\u63D0\u9192\u4F60\u5B8C\u6210\u5BA2\u88FD\u8CC7\u6599" : "\u3010LAFLEUR\u3011\u4F60\u7684\u5BA2\u88FD\u8A2D\u8A08\u9084\u5728\u7B49\u4F60",
    html
  });
}

// server/lineMessage.ts
import { eq as eq2 } from "drizzle-orm";

// shared/coupons.ts
var COUPON_DISCOUNT_PRODUCT_ID = "coupon-discount";
var NON_PRODUCT_ORDER_ITEM_IDS = ["shipping", "shipping-fee", "payment-fee", COUPON_DISCOUNT_PRODUCT_ID, "promotion-discount"];
var COUPON_RESERVATION_TTL_MS = 30 * 6e4;

// server/lineMessage.ts
function getLineAccessToken() {
  return process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() || process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN?.trim();
}
function getSiteUrl2() {
  return process.env.SITE_URL?.trim().replace(/\/$/, "") || "https://goodaytarot.com";
}
function extractLineUserId(openId) {
  if (!openId?.startsWith("line:")) return null;
  return openId.slice("line:".length);
}
async function pushLineTextMessage(to, text2) {
  const token = getLineAccessToken();
  if (!token) {
    console.warn("[LINE Message] LINE_CHANNEL_ACCESS_TOKEN is not configured");
    return { sent: false, reason: "missing_token" };
  }
  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      to,
      messages: [{ type: "text", text: text2 }]
    })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[LINE Message] push failed", { status: res.status, body });
    return { sent: false, reason: "line_api_error" };
  }
  return { sent: true };
}
async function getLineUserIdForOrder(orderId) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [order] = await db.select({ userId: orders.userId }).from(orders).where(eq2(orders.id, orderId)).limit(1);
  if (!order?.userId) return null;
  const [user] = await db.select({ openId: users.openId }).from(users).where(eq2(users.id, order.userId)).limit(1);
  return extractLineUserId(user?.openId);
}
async function notifyLineCustomFormReminder(orderId, reminderStage) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const lineUserId = await getLineUserIdForOrder(orderId);
  if (!lineUserId) return { sent: false, reason: "missing_line_user" };
  const [order] = await db.select().from(orders).where(eq2(orders.id, orderId)).limit(1);
  if (!order) return { sent: false, reason: "missing_order" };
  const text2 = [
    "\u4F60\u7684 LAFLEUR \u5BA2\u88FD\u8A2D\u8A08\u9084\u5728\u7B49\u4F60\u{1F90D} \u6211\u5011\u9084\u6C92\u6709\u6536\u5230\u4F60\u7684\u5BA2\u88FD\u8CC7\u6599\uFF0C\u586B\u5BEB\u5B8C\u6210\u5F8C\u8A2D\u8A08\u5E2B\u624D\u80FD\u958B\u59CB\u70BA\u4F60\u9032\u884C\u8A2D\u8A08\u3002",
    "",
    `\u8A02\u55AE\u7DE8\u865F\uFF1A${order.merchantTradeNo}`,
    reminderStage === "72h" ? "\u9019\u662F\u6211\u5011\u518D\u4E00\u6B21\u6EAB\u67D4\u63D0\u9192\u4F60\u5B8C\u6210\u8868\u55AE\u3002" : "",
    "",
    `\u586B\u5BEB\u5BA2\u88FD\u8CC7\u6599\uFF1A${getSiteUrl2()}/order/${encodeURIComponent(order.merchantTradeNo)}`
  ].filter(Boolean).join("\n");
  return pushLineTextMessage(lineUserId, text2);
}

// server/orderDb.ts
import { TRPCError as TRPCError2 } from "@trpc/server";

// server/inventoryDb.ts
import { eq as eq3, ne, lt, gt as gt2, and as and2, inArray, sql as sql2 } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
var TRANSFER_HOLD_MS = 48 * 60 * 60 * 1e3;
var NON_INVENTORY_PRODUCT_IDS = /* @__PURE__ */ new Set([...NON_PRODUCT_ORDER_ITEM_IDS, ...CUSTOM_PRODUCT_IDS]);
async function releaseExpiredLocks() {
  const db = await getDb();
  if (!db) return;
  await db.delete(inventoryLocks).where(lt(inventoryLocks.expiresAt, /* @__PURE__ */ new Date()));
}

// server/orderDb.ts
import { eq as eq5, desc, asc, and as and3, gte, sql as sql4, inArray as inArray2, notInArray } from "drizzle-orm";

// server/memberOrderAccess.ts
import { eq as eq4, or, sql as sql3 } from "drizzle-orm";

// server/orderDb.ts
function toPublicLogistics(logistics, events) {
  const { ecpayLogisticsData: _privateCallbackData, ...publicLogistics } = logistics;
  return { ...publicLogistics, events };
}
var balancePaymentLegacySelect = {
  id: orderBalancePayments.id,
  orderId: orderBalancePayments.orderId,
  merchantTradeNo: orderBalancePayments.merchantTradeNo,
  amount: orderBalancePayments.amount,
  shippingFee: orderBalancePayments.shippingFee,
  paymentFee: orderBalancePayments.paymentFee,
  totalAmount: orderBalancePayments.totalAmount,
  paymentMethod: orderBalancePayments.paymentMethod,
  paymentStatus: orderBalancePayments.paymentStatus,
  transferLastFive: orderBalancePayments.transferLastFive,
  transferReceiptUrl: orderBalancePayments.transferReceiptUrl,
  tradeNo: orderBalancePayments.tradeNo,
  ecpayNotifyData: orderBalancePayments.ecpayNotifyData,
  paidAt: orderBalancePayments.paidAt,
  createdAt: orderBalancePayments.createdAt,
  updatedAt: orderBalancePayments.updatedAt
};
function hydrateBalancePayment(row) {
  if (!row) return null;
  return {
    ...row,
    shippingFee: row.shippingFee ?? 0,
    paymentFee: row.paymentFee ?? 0,
    totalAmount: row.totalAmount ?? row.amount
  };
}
async function getOrderWithItems(merchantTradeNo) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [order] = await db.select().from(orders).where(eq5(orders.merchantTradeNo, merchantTradeNo)).limit(1);
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq5(orderItems.orderId, order.id));
  const [logistics] = await db.select().from(logisticsOrders).where(eq5(logisticsOrders.orderId, order.id)).limit(1);
  const logisticsEventRows = logistics ? await db.select({
    id: logisticsEvents.id,
    eventKind: logisticsEvents.eventKind,
    normalizedStatus: logisticsEvents.normalizedStatus,
    rawCode: logisticsEvents.rawCode,
    message: logisticsEvents.message,
    occurredAt: logisticsEvents.occurredAt,
    receivedAt: logisticsEvents.receivedAt
  }).from(logisticsEvents).where(eq5(logisticsEvents.logisticsOrderId, logistics.id)).orderBy(asc(logisticsEvents.occurredAt), asc(logisticsEvents.id)) : [];
  const [balancePayment] = await db.select(balancePaymentLegacySelect).from(orderBalancePayments).where(eq5(orderBalancePayments.orderId, order.id)).limit(1);
  return {
    ...order,
    items,
    logistics: logistics ? toPublicLogistics(logistics, logisticsEventRows) : null,
    balancePayment: hydrateBalancePayment(balancePayment)
  };
}

// server/customFormReminders.ts
function getSiteUrl3() {
  return process.env.SITE_URL?.trim().replace(/\/$/, "") || "https://goodaytarot.com";
}
function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1e3);
}
function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1e3);
}
function getReminderStage(candidate) {
  if (!candidate.reminderBaseAt) return null;
  const reminderBaseAt = candidate.reminderBaseAt instanceof Date ? candidate.reminderBaseAt : new Date(candidate.reminderBaseAt);
  if (!candidate.customFormReminder24hSentAt && reminderBaseAt <= hoursAgo(24)) {
    return "24h";
  }
  if (!candidate.customFormReminder72hSentAt && reminderBaseAt <= hoursAgo(72)) {
    return "72h";
  }
  if (!candidate.customFormReminder3mSentAt && reminderBaseAt <= minutesAgo(3)) {
    return "3m";
  }
  return null;
}
function getReminderColumn(reminderStage) {
  if (reminderStage === "3m") return "customFormReminder3mSentAt";
  if (reminderStage === "24h") return "customFormReminder24hSentAt";
  return "customFormReminder72hSentAt";
}
function rowsFromExecuteResult(result) {
  if (Array.isArray(result)) {
    const first = result[0];
    if (Array.isArray(first)) return first;
    return result;
  }
  if (result && typeof result === "object" && "rows" in result) {
    return result.rows;
  }
  return [];
}
async function executeRows(query) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return rowsFromExecuteResult(await db.execute(query));
}
async function hasReminderColumns() {
  const rows = await executeRows(sql5`
    SELECT COLUMN_NAME AS columnName
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'orders'
      AND COLUMN_NAME IN (
        'customFormReminder3mSentAt',
        'customFormReminder24hSentAt',
        'customFormReminder72hSentAt'
      )
  `);
  return rows.length === 3;
}
function getCustomConsultationStartMarker(productId, orderItemId, itemIndex) {
  return `\u3010\u5BA2\u88FD\u9700\u6C42\u958B\u59CB\uFF1A${productId}:${orderItemId}:${itemIndex}\u3011`;
}
function hasCustomConsultationNote(customerNote, productId, orderItemId, itemIndex) {
  if (customerNote?.includes(getCustomConsultationStartMarker(productId, orderItemId, itemIndex))) return true;
  return itemIndex === 1 && Boolean(customerNote?.includes(`\u3010\u5BA2\u88FD\u9700\u6C42\u958B\u59CB\uFF1A${productId}\u3011`));
}
async function hasPendingCustomConsultation(merchantTradeNo) {
  const order = await getOrderWithItems(merchantTradeNo);
  if (!order) return false;
  for (const item of order.items) {
    if (!CUSTOM_PRODUCT_IDS.includes(item.productId)) continue;
    for (let itemIndex = 1; itemIndex <= item.quantity; itemIndex += 1) {
      if (!hasCustomConsultationNote(order.customerNote, item.productId, item.id, itemIndex)) {
        return true;
      }
    }
  }
  return false;
}
async function markReminderSent(orderId, reminderStage) {
  const column = getReminderColumn(reminderStage);
  await executeRows(sql5`
    UPDATE \`orders\`
    SET ${sql5.raw(`\`${column}\``)} = NOW()
    WHERE \`id\` = ${orderId}
  `);
}
async function sendReminder(candidate, reminderStage) {
  const lineResult = await notifyLineCustomFormReminder(candidate.id, reminderStage);
  if (lineResult.sent) {
    await markReminderSent(candidate.id, reminderStage);
    return true;
  }
  if (lineResult.reason !== "missing_order") {
    await sendCustomFormReminderEmail({
      to: candidate.buyerEmail,
      buyerName: candidate.buyerName,
      merchantTradeNo: candidate.merchantTradeNo,
      reminderStage,
      formUrl: `${getSiteUrl3()}/order/${encodeURIComponent(candidate.merchantTradeNo)}`
    });
  }
  if (lineResult.reason === "missing_order") return false;
  await markReminderSent(candidate.id, reminderStage);
  return true;
}
async function runCustomFormReminderJob() {
  if (!await hasReminderColumns()) {
    return { scanned: 0, sent3m: 0, sent24h: 0, sent72h: 0, skipped: 0, failed: 0 };
  }
  const candidates = await executeRows(sql5`
    SELECT
      \`id\`,
      \`merchantTradeNo\`,
      \`buyerName\`,
      \`buyerEmail\`,
      COALESCE(\`paidAt\`, \`createdAt\`) AS \`reminderBaseAt\`,
      \`customFormReminder3mSentAt\`,
      \`customFormReminder24hSentAt\`,
      \`customFormReminder72hSentAt\`
    FROM \`orders\`
    WHERE \`isCustomOrder\` = TRUE
      AND (
        (\`orderStatus\` = 'deposit_paid' AND \`paymentStatus\` IN ('paid', 'confirmed'))
        OR \`paymentStatus\` = 'transfer_pending'
      )
      AND COALESCE(\`paidAt\`, \`createdAt\`) <= ${minutesAgo(3)}
      AND (
        \`customFormReminder3mSentAt\` IS NULL
        OR \`customFormReminder24hSentAt\` IS NULL
        OR (COALESCE(\`paidAt\`, \`createdAt\`) <= ${hoursAgo(72)} AND \`customFormReminder72hSentAt\` IS NULL)
      )
    LIMIT 100
  `);
  const result = {
    scanned: candidates.length,
    sent3m: 0,
    sent24h: 0,
    sent72h: 0,
    skipped: 0,
    failed: 0
  };
  for (const candidate of candidates) {
    if (!await hasPendingCustomConsultation(candidate.merchantTradeNo)) {
      result.skipped += 1;
      continue;
    }
    const reminderStage = getReminderStage(candidate);
    if (!reminderStage) {
      result.skipped += 1;
      continue;
    }
    try {
      const sent = await sendReminder(candidate, reminderStage);
      if (!sent) {
        result.skipped += 1;
      } else if (reminderStage === "3m") {
        result.sent3m += 1;
      } else if (reminderStage === "24h") {
        result.sent24h += 1;
      } else {
        result.sent72h += 1;
      }
    } catch (error) {
      result.failed += 1;
      console.error("[CustomFormReminders] reminder failed", {
        orderId: candidate.id,
        merchantTradeNo: candidate.merchantTradeNo,
        reminderStage,
        error
      });
    }
  }
  return result;
}

// server/productPublishing.ts
import { and as and5, inArray as inArray3, sql as sql7 } from "drizzle-orm";

// server/auditDb.ts
import { and as and4, desc as desc2, eq as eq6, gte as gte2, sql as sql6 } from "drizzle-orm";
var SENSITIVE_KEY = /(password|secret|hash|token|receipt|image|base64|checkmac|authorization|cookie)/i;
function sanitizeValue(value, depth) {
  if (depth > 3) return "[truncated]";
  if (value === null || value === void 0 || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return value.length > 300 ? `${value.slice(0, 300)}\u2026` : value;
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => sanitizeValue(item, depth + 1));
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).slice(0, 50).map(([key, nested]) => [key, SENSITIVE_KEY.test(key) ? "[redacted]" : sanitizeValue(nested, depth + 1)])
    );
  }
  return String(value);
}
function sanitizeAuditDetails(value) {
  const sanitized = sanitizeValue(value, 0);
  return sanitized && typeof sanitized === "object" && !Array.isArray(sanitized) ? sanitized : null;
}
async function recordAuditEvent(event) {
  const db = await getDb();
  if (!db) return false;
  await db.insert(operationAuditEvents).values({
    source: event.source,
    category: event.category.slice(0, 32),
    action: event.action.slice(0, 96),
    outcome: event.outcome,
    severity: event.severity ?? (event.outcome === "failed" ? "error" : event.outcome === "rejected" ? "warning" : "info"),
    orderId: event.orderId ?? null,
    merchantTradeNo: event.merchantTradeNo?.slice(0, 32) ?? null,
    actorUserId: event.actorUserId ?? null,
    summary: event.summary.slice(0, 255),
    details: sanitizeAuditDetails(event.details)
  });
  return true;
}
async function recordAuditEventSafely(event) {
  if (process.env.NODE_ENV === "test" && process.env.ENABLE_AUDIT_IN_TESTS !== "true") return false;
  try {
    return await recordAuditEvent(event);
  } catch (error) {
    console.error("[Audit] Failed to persist event", {
      action: event.action,
      outcome: event.outcome,
      error: error instanceof Error ? error.message : String(error)
    });
    return false;
  }
}

// server/crystalKnowledge.ts
import { eq as eq7 } from "drizzle-orm";

// shared/richText.ts
var RICH_TEXT_FONT_SIZES = [14, 16, 18, 20, 24, 28];
var RICH_TEXT_COLORS = [
  { id: "umber", label: "Deep Umber \u6DF1\u68D5" },
  { id: "taupe", label: "Rose Taupe \u73AB\u7470\u68D5" },
  { id: "blush", label: "Rosy Blush \u73AB\u7470\u7C89" },
  { id: "greige", label: "\u7070\u68D5\u8272" }
];
var RICH_TEXT_ALIGNMENTS = ["left", "center", "right"];
var RICH_TEXT_IMAGE_SIZES = [
  { id: "sm", label: "\u5C0F" },
  { id: "md", label: "\u4E2D" },
  { id: "lg", label: "\u5927" },
  { id: "full", label: "100%" }
];
var alignClasses = RICH_TEXT_ALIGNMENTS.map((align) => `rt-align-${align}`);
var RICH_TEXT_ALLOWED_CLASSES = {
  p: alignClasses,
  h2: alignClasses,
  h3: alignClasses,
  span: [
    ...RICH_TEXT_FONT_SIZES.map((size) => `rt-size-${size}`),
    ...RICH_TEXT_COLORS.map((color) => `rt-color-${color.id}`)
  ],
  img: [
    ...RICH_TEXT_ALIGNMENTS.map((align) => `rt-img-${align}`),
    ...RICH_TEXT_IMAGE_SIZES.map((size) => `rt-img-${size.id}`)
  ]
};
function isRichTextHtml(value) {
  return /^\s*<(p|h2|h3|ul|ol|img)[\s>/]/i.test(value);
}
var ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
function richTextToPlainText(value) {
  if (!isRichTextHtml(value)) return value.trim();
  return value.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h2|h3|li)>/gi, "\n").replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => ENTITIES[name]).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// server/chatbotAnswerPolicy.ts
var STOCK_STATUS_NOTICE = "\u5BE6\u969B\u4F9B\u61C9\u72C0\u614B\u8ACB\u4EE5\u5546\u54C1\u9801\u986F\u793A\u70BA\u6E96\u3002";
var CHATBOT_STOCK_POLICY = `
\u3010\u4F9B\u61C9\u72C0\u614B\u9650\u5236\uFF1A\u512A\u5148\u65BC\u53C3\u8003\u554F\u7B54\u8207\u6B77\u53F2\u5C0D\u8A71\u3011
\u4F60\u6C92\u6709\u53D6\u5F97\u5373\u6642\u5EAB\u5B58\u3002\u4E0A\u67B6\u3001\u6BCF\u6708\u9650\u91CF\u3001\u63A8\u85A6\u6E05\u55AE\u8207\u6AA2\u7D22\u7D50\u679C\uFF0C\u90FD\u4E0D\u80FD\u8B49\u660E\u6709\u73FE\u8CA8\u6216\u7F3A\u8CA8\u3002
\u7981\u6B62\u81EA\u884C\u65B7\u8A00\u4EFB\u4F55\u5546\u54C1\u6709\u73FE\u8CA8\u3001\u7121\u73FE\u8CA8\u3001\u7F3A\u8CA8\u3001\u552E\u5B8C\u3001\u5EAB\u5B58\u5145\u8DB3\u6216\u5269\u9918\u6578\u91CF\uFF1B\u4E5F\u4E0D\u8981\u628A\u63A8\u85A6\u5546\u54C1\u7A31\u70BA\u73FE\u8CA8\u3002
\u5373\u4F7F\u53C3\u8003\u554F\u7B54\u6216\u4E0A\u4E00\u8F2A\u5C0D\u8A71\u5BEB\u4E86\u7F3A\u8CA8\u6216\u6709\u73FE\u8CA8\uFF0C\u4E5F\u4E0D\u53EF\u6CBF\u7528\u70BA\u73FE\u5728\u7684\u4F9B\u61C9\u72C0\u614B\u3002
\u9867\u5BA2\u672A\u554F\u5EAB\u5B58\u6642\uFF0C\u4E0D\u4E3B\u52D5\u8A55\u8AD6\u4F9B\u61C9\u72C0\u614B\uFF1B\u82E5\u9867\u5BA2\u554F\u5EAB\u5B58\uFF0C\u8ACB\u8AAA\u300C${STOCK_STATUS_NOTICE}\u300D\u3002
\u627E\u4E0D\u5230\u6307\u5B9A\u5546\u54C1\u6642\uFF0C\u53EA\u80FD\u5F15\u5C0E\u67E5\u770B\u5546\u54C1\u9801\u6216\u806F\u7E6B\u5E97\u5BB6\uFF0C\u4E0D\u80FD\u628A\u6C92\u6AA2\u7D22\u5230\u7576\u6210\u7F3A\u8CA8\u3002`;

// server/crystalKnowledge.ts
var PUBLIC_SITE = "https://goodaytarot.com";
function asStringArray(value) {
  return Array.isArray(value) ? value.filter((item) => item.trim().length > 0) : [];
}
function splitTerms(text2) {
  if (!text2) return [];
  return text2.split(/[・、，,／/｜|;；\n\r\t]+/g).map((part) => part.trim()).filter(Boolean);
}
function uniqueTerms(values, max = 36) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const value of values) {
    const term = value?.trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(term);
    if (result.length >= max) break;
  }
  return result;
}
function productPriceText(product) {
  return product.priceRange?.trim() || `NT$${product.price.toLocaleString("zh-TW")}`;
}
function buildProductKnowledgeChunk(product) {
  const crystalTerms = splitTerms(product.crystalType);
  const benefits = asStringArray(product.benefits).map(richTextToPlainText).filter(Boolean);
  const tags = asStringArray(product.tags);
  const suitableFor = asStringArray(product.suitableFor);
  const categoryLabels = asStringArray(product.categoryLabels);
  const categoryTerms = categoryLabels.length > 0 ? categoryLabels : [product.categoryLabel, product.category];
  const limitedTerms = product.isMonthlyLimited ? ["\u9650\u5B9A\u6B3E", "\u6BCF\u6708\u9650\u91CF", "\u9650\u91CF\u624B\u934A"] : [];
  const keywords = uniqueTerms([
    product.name,
    product.id,
    ...limitedTerms,
    ...crystalTerms,
    ...benefits,
    ...suitableFor,
    ...tags,
    ...categoryTerms
  ]);
  const crystalText = crystalTerms.length > 0 ? `\u6C34\u6676\u5305\u542B${crystalTerms.join("\u3001")}\u3002` : "";
  const benefitText = benefits.length > 0 ? `\u9069\u5408${benefits.join("\u3001")}\u7684\u4EBA\u3002` : product.description?.trim() || product.subtitle?.trim() || "\u9069\u5408\u60F3\u4F9D\u7167\u5546\u54C1\u80FD\u91CF\u65B9\u5411\u6311\u9078\u6C34\u6676\u98FE\u54C1\u7684\u4EBA\u3002";
  const answer = `\u300C${product.name}\u300D${product.isMonthlyLimited ? "\u662F\u6BCF\u6708\u9650\u91CF\u5546\u54C1\uFF0C" : ""}${crystalText}${benefitText}\u50F9\u683C ${productPriceText(product)}\uFF0C\u5546\u54C1\u9023\u7D50\uFF1A${PUBLIC_SITE}/products/${product.id}`;
  const embedText = uniqueTerms([
    product.name,
    product.id,
    product.subtitle,
    product.description,
    product.story,
    ...limitedTerms,
    ...crystalTerms,
    ...benefits,
    ...suitableFor,
    ...tags,
    ...categoryTerms
  ], 80).join(" ");
  return {
    id: `product-${product.id}`,
    question: `${product.name}\u9069\u5408\u4EC0\u9EBC\u9700\u6C42\uFF1F`,
    answer,
    embedText,
    keywords,
    category: "\u5546\u54C1\u63A8\u85A6",
    relatedProductIds: [product.id]
  };
}
async function embedKnowledgeText(text2) {
  if (!ENV.geminiApiKey) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${ENV.geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "models/gemini-embedding-001",
          content: { parts: [{ text: text2 }] }
        })
      }
    );
    if (!res.ok) {
      console.warn("[chatbotKnowledge] embedding failed:", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    return data.embedding?.values ?? null;
  } catch (error) {
    console.warn("[chatbotKnowledge] embedding request failed:", error);
    return null;
  }
}
async function syncProductKnowledge(product) {
  const db = await getDb();
  if (!db) return;
  if (product.category === "test") {
    await removeProductKnowledge(product.id);
    return;
  }
  const chunk = buildProductKnowledgeChunk(product);
  const vector = await embedKnowledgeText(chunk.embedText);
  const existing = vector ? [] : await db.select({ embedText: chatbotKnowledge.embedText, vector: chatbotKnowledge.vector }).from(chatbotKnowledge).where(eq7(chatbotKnowledge.id, chunk.id)).limit(1);
  const vectorToStore = vector ?? (existing[0]?.embedText === chunk.embedText ? existing[0]?.vector : null);
  await db.insert(chatbotKnowledge).values({
    id: chunk.id,
    sourceType: "product",
    sourceId: product.id,
    question: chunk.question,
    answer: chunk.answer,
    embedText: chunk.embedText,
    keywords: chunk.keywords,
    category: chunk.category,
    relatedProductIds: chunk.relatedProductIds,
    vector: vectorToStore,
    active: product.active
  }).onDuplicateKeyUpdate({
    set: {
      question: chunk.question,
      answer: chunk.answer,
      embedText: chunk.embedText,
      keywords: chunk.keywords,
      category: chunk.category,
      relatedProductIds: chunk.relatedProductIds,
      vector: vectorToStore,
      active: product.active
    }
  });
}
async function syncProductKnowledgeById(productId) {
  const db = await getDb();
  if (!db) return;
  const rows = await db.select().from(dbProducts).where(eq7(dbProducts.id, productId)).limit(1);
  if (rows[0]) await syncProductKnowledge(rows[0]);
}
async function removeProductKnowledge(productId) {
  const db = await getDb();
  if (!db) return;
  await db.delete(chatbotKnowledge).where(eq7(chatbotKnowledge.id, `product-${productId}`));
}

// server/productPublishing.ts
async function trySyncChatbotKnowledge(action, productIds = []) {
  try {
    await action();
  } catch (error) {
    console.warn("[products] failed to sync chatbot product knowledge:", error);
    await recordAuditEventSafely({
      source: "system",
      category: "chatbot",
      action: "chatbot.knowledge.sync",
      outcome: "failed",
      severity: "warning",
      summary: "\u5546\u54C1\u7684 AI \u5BA2\u670D\u77E5\u8B58\u540C\u6B65\u5931\u6557\uFF0CAI \u53EF\u80FD\u67E5\u4E0D\u5230\u6700\u65B0\u7684\u5546\u54C1\u8CC7\u8A0A",
      details: { productIds, error: error instanceof Error ? error.message : String(error) }
    });
  }
}
var unpublishDue = sql7`${dbProducts.scheduledUnpublishAt} <= NOW()`;
var productHasNotReachedUnpublishTime = sql7`(${dbProducts.scheduledUnpublishAt} IS NULL OR ${dbProducts.scheduledUnpublishAt} > NOW())`;
var publishDue = sql7`${dbProducts.active} = FALSE AND ${dbProducts.scheduledPublishAt} <= NOW() AND ${productHasNotReachedUnpublishTime}`;
async function applyDueSchedule(dueWhere, changes) {
  const db = await getDb();
  if (!db) return;
  const due = await db.select({ id: dbProducts.id }).from(dbProducts).where(dueWhere);
  if (due.length === 0) return;
  const ids = due.map((product) => product.id);
  const [result] = await db.update(dbProducts).set(changes).where(and5(inArray3(dbProducts.id, ids), dueWhere));
  if (result.affectedRows === 0) return;
  for (const id of ids) {
    await trySyncChatbotKnowledge(() => syncProductKnowledgeById(id), [id]);
  }
}
function publishDueProducts() {
  return applyDueSchedule(publishDue, { active: true, scheduledPublishAt: null });
}
function unpublishDueProducts() {
  return applyDueSchedule(unpublishDue, {
    active: false,
    scheduledPublishAt: null,
    scheduledUnpublishAt: null
  });
}
async function applyDueProductSchedules() {
  await Promise.all([unpublishDueProducts(), publishDueProducts()]);
}

// server/_entry/customFormRemindersCronHandler.ts
function writeJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}
function isAuthorized(req) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return true;
  const auth = req.headers.authorization;
  const headerSecret = req.headers["x-cron-secret"];
  return auth === `Bearer ${secret}` || headerSecret === secret;
}
async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    writeJson(res, 405, { error: "method_not_allowed" });
    return;
  }
  if (!isAuthorized(req)) {
    writeJson(res, 401, { error: "unauthorized" });
    return;
  }
  try {
    const [reminders] = await Promise.allSettled([
      releaseExpiredLocks().catch((error) => console.error("[inventory] expired holds cleanup failed", error)).then(() => runCustomFormReminderJob()),
      applyDueProductSchedules().catch((error) => console.error("[products] schedule update failed", error))
    ]);
    if (reminders.status === "rejected") throw reminders.reason;
    writeJson(res, 200, { ok: true, result: reminders.value });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[custom-form-reminders cron] failed", error);
    writeJson(res, 500, { ok: false, error: message });
  }
}
export {
  handler as default
};
