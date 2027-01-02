import { z } from "zod";
import { productColorInput, secondaryProductColorInput } from "../productColorInput";
import { eq, inArray, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { dbProducts, productInventory } from "../../drizzle/schema";
import { storagePut } from "../storage";
import { removeProductKnowledge, syncProductKnowledge, syncProductKnowledgeById } from "../crystalKnowledge";
import { applyDueProductSchedules, trySyncChatbotKnowledge } from "../productPublishing";
import { isProductUnpublishDue, validateProductUnpublishTime } from "@shared/productSchedule";
import { getProductSalesTotals } from "../orderDb";
import { CUSTOM_PRODUCT_IDS } from "@shared/const";
import { getGiftBundle2027Plan, GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";
import { isEligibleForTopSellers } from "@shared/topSellers";
import { isGoogleDriveImageUrl } from "@shared/imageSources";
import { products as legacyProducts } from "../../client/src/lib/data";
import { RICH_TEXT_MAX_LENGTH } from "@shared/richText";
import { findLegacyProduct, normalizeProductCategories, toFrontendProduct } from "../productCatalog";
import { hasDriveRichTextImage, sanitizeBenefits } from "../richTextSanitize";
import { BlobUploadError, UPLOADABLE_IMAGE_TYPES, putPublicImage } from "../blobStorage";
import { authorizeProductVideoUpload, convertProductMov, PRODUCT_MOV_URL_PATTERN, PRODUCT_VIDEO_URL_PATTERN, verifyProductVideo } from "../productVideo";

const ImageUploadInputSchema = z.object({
  contentType: z.enum(Object.keys(UPLOADABLE_IMAGE_TYPES) as [keyof typeof UPLOADABLE_IMAGE_TYPES]),
  // base64 約為原始大小的 4/3，實際大小由 putPublicImage 檢查
  dataBase64: z.string().min(1).max(4_200_000, "圖片太大，請小於 3MB"),
});

async function uploadImageToBlob(folder: string, input: z.infer<typeof ImageUploadInputSchema>) {
  try {
    const { url } = await putPublicImage(folder, Buffer.from(input.dataBase64, "base64"), input.contentType);
    return { url };
  } catch (error) {
    if (error instanceof BlobUploadError) {
      throw new TRPCError({ code: error.code === "TOO_LARGE" ? "BAD_REQUEST" : "PRECONDITION_FAILED", message: error.message });
    }
    throw error;
  }
}

const scheduledPublishAtSchema = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.coerce.date().nullable()
);

const wristSizeSchema = z.number().min(0).max(99).refine((value) => Number.isInteger(value * 2), {
  message: "手圍尺寸需以 0.5 cm 為單位",
});

const WristSizePriceRuleSchema = z.object({
  maxWristSize: wristSizeSchema,
  price: z.number().int().min(0),
});

const DRIVE_IMAGE_MESSAGE = "請選擇圖片檔上傳，商品圖片不能使用 Google Drive 連結";
const isSupportedProductImage = (src: string) => !isGoogleDriveImageUrl(src);
const productImageSchema = z.string().min(1).refine(isSupportedProductImage, DRIVE_IMAGE_MESSAGE);

const PurchaseOptionSchema = z.object({
  id: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  label: z.string().trim().min(1).max(40),
  type: z.enum(["single", "combo"]).default("single"),
  price: z.number().int().min(0),
  originalPrice: z.number().int().min(0).nullable().optional(),
  description: z.string().trim().max(120).optional(),
  stock: z.number().int().min(-1).nullable().optional(),
  active: z.boolean().default(true),
  image: z.string().trim().refine(isSupportedProductImage, DRIVE_IMAGE_MESSAGE).nullable().optional(),
  wristSizePriceRules: z.array(WristSizePriceRuleSchema).default([]),
  wristSizeGroups: z.array(z.object({
    id: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    label: z.string().trim().min(1).max(40),
    wristSizePriceRules: z.array(WristSizePriceRuleSchema).min(1),
  })).default([]),
});

const ProductInputSchema = z.object({
  name: z.string().min(1),
  subtitle: z.string().default(""),
  category: z.string().min(1),
  categoryLabel: z.string().min(1),
  categories: z.array(z.string()).default([]),
  categoryLabels: z.array(z.string()).default([]),
  price: z.number().int().min(0),
  originalPrice: z.number().int().min(0).nullable().optional(),
  priceRange: z.string().nullable().optional(),
  depositRange: z.string().optional(),
  image: productImageSchema,
  images: z.array(productImageSchema).default([]),
  videoUrl: z.string().regex(PRODUCT_VIDEO_URL_PATTERN, "請使用後台上傳商品影片").nullable().optional(),
  tags: z.array(z.string()).default([]),
  description: z.string().default(""),
  story: z.string().default(""),
  // 水晶寓意可為富文字 HTML，存檔前一律清理
  benefits: z.array(
    z.string().max(RICH_TEXT_MAX_LENGTH, "水晶寓意內容過長")
      .refine((value) => !hasDriveRichTextImage(value), DRIVE_IMAGE_MESSAGE)
  ).default([]).transform(sanitizeBenefits),
  suitableFor: z.array(z.string()).default([]),
  howToUse: z.array(z.string()).default([]),
  disclaimer: z.string().default(""),
  crystalType: z.string().default(""),
  color: productColorInput.default(""),
  secondaryColor: secondaryProductColorInput,
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  isMonthlyLimited: z.boolean().default(false),
  twoItemFreeShippingEligible: z.boolean().default(true),
  claspOptions: z.array(z.enum(["elastic", "lobster", "magnetic"])).default([]),
  showWristSize: z.boolean().default(true),
  showFitPreference: z.boolean().default(true),
  wristSizeMin: wristSizeSchema.default(13),
  wristSizeMax: wristSizeSchema.default(19),
  wristSizePriceRules: z.array(WristSizePriceRuleSchema).default([]),
  purchaseOptions: z.array(PurchaseOptionSchema).default([]),
  scheduledPublishAt: scheduledPublishAtSchema.default(null),
  scheduledUnpublishAt: scheduledPublishAtSchema.optional(),
  sortOrder: z.number().int().default(0),
}).refine((value) => value.wristSizeMin <= value.wristSizeMax, {
  message: "手圍最小值不可大於最大值",
  path: ["wristSizeMax"],
}).refine((value) => new Set(value.purchaseOptions.map((option) => option.id)).size === value.purchaseOptions.length, {
  message: "方案代碼不可重複",
  path: ["purchaseOptions"],
}).refine((value) => !value.secondaryColor || value.secondaryColor !== value.color, {
  message: "次要色系不可與主要色系相同",
  path: ["secondaryColor"],
}).superRefine(({ active, scheduledPublishAt, scheduledUnpublishAt, wristSizeMin, wristSizeMax, wristSizePriceRules }, ctx) => {
  const message = validateProductUnpublishTime(scheduledUnpublishAt ?? null, scheduledPublishAt, active);
  if (message) ctx.addIssue({ code: "custom", path: ["scheduledUnpublishAt"], message });

  wristSizePriceRules.forEach(({ maxWristSize }, index) => {
    const previous = wristSizePriceRules[index - 1];
    const path = ["wristSizePriceRules", index, "maxWristSize"];
    if (maxWristSize < wristSizeMin || maxWristSize > wristSizeMax || (previous && maxWristSize <= previous.maxWristSize)) {
      ctx.addIssue({ code: "custom", path, message: "手圍區間結束值須依序遞增，且落在商品手圍範圍內" });
    }
    if (index === wristSizePriceRules.length - 1 && maxWristSize !== wristSizeMax) {
      ctx.addIssue({ code: "custom", path, message: "最後一筆價格區間須涵蓋商品最大手圍" });
    }
  });
});

const BulkDiscountInputSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
  discountRate: z.number().min(0.1).max(10),
});

const BulkClearDiscountInputSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
});

const BulkTwoItemFreeShippingInputSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
  eligible: z.boolean(),
});

/**
 * 首頁熱銷：依實際銷量排序，後台勾選「精選」的商品優先。
 * 排除其他分類、測試、訂製訂金與已下架商品；沒有銷售紀錄時以排序值遞補，避免首頁開天窗。
 */
export function rankTopSellers<T extends { id: string; featured?: boolean; sortOrder?: number; category?: string; categories?: string[] | null }>(
  products: T[],
  salesByProductId: Map<string, number>,
  limit: number
) {
  return products.filter(isEligibleForTopSellers)
    .sort((a, b) => {
      if (Boolean(b.featured) !== Boolean(a.featured)) return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      const sales = (salesByProductId.get(b.id) ?? 0) - (salesByProductId.get(a.id) ?? 0);
      if (sales !== 0) return sales;
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    })
    .slice(0, limit);
}

async function getPublicCatalog() {
  await applyDueProductSchedules();
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "商品資料暫時無法載入" });
  const rows = await db.select().from(dbProducts)
    .where(or(eq(dbProducts.active, true), inArray(dbProducts.id, legacyProducts.map(product => product.id))));
  const managedIds = new Set(rows.map(product => product.id));
  return [
    ...rows
      .filter(product => product.active && !isProductUnpublishDue(product.scheduledUnpublishAt) && product.category !== "test")
      .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.getTime() - a.createdAt.getTime())
      .map(toFrontendProduct),
    ...legacyProducts.filter(product => !managedIds.has(product.id) && product.category !== "test"),
  ];
}

export const productRouter = router({
  topSellers: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(12).default(6) }).default({ limit: 6 }))
    .query(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select().from(dbProducts).where(eq(dbProducts.active, true));
      const sellable = rows.filter(p =>
        !isProductUnpublishDue(p.scheduledUnpublishAt) && p.category !== "test" && !CUSTOM_PRODUCT_IDS.includes(p.id)
      );

      let salesByProductId = new Map<string, number>();
      try {
        const totals = await getProductSalesTotals();
        salesByProductId = new Map(totals.map((total) => [total.productId, total.totalQty]));
      } catch (error) {
        // 沒有銷量資料時仍以排序值顯示商品
        console.warn("[product.topSellers] failed to load sales totals:", error);
      }

      return rankTopSellers(sellable, salesByProductId, input.limit).map(toFrontendProduct);
    }),

  list: publicProcedure.query(getPublicCatalog),
  salesRanking: publicProcedure.query(async () => {
    const [catalog, totals] = await Promise.all([getPublicCatalog(), getProductSalesTotals()]);
    const visibleIds = new Set(catalog.map(product => product.id));
    return totals.filter(item => visibleIds.has(item.productId)).map(item => item.productId);
  }),

  getById: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "商品資料暫時無法載入" });
      const [row] = await db
        .select()
        .from(dbProducts)
        .where(eq(dbProducts.id, input.id))
        .limit(1);
      if (!row) return findLegacyProduct(input.id);
      return row.active && !isProductUnpublishDue(row.scheduledUnpublishAt) ? toFrontendProduct(row) : null;
    }),

  adminList: adminProcedure.query(async () => {
    await applyDueProductSchedules();
    const db = await getDb();
    if (!db) return [];
    const rows = await db.select().from(dbProducts);
    return rows
      .filter((p) => p.category !== "test")
      .sort((a, b) => (a.active ? 0 : 1) - (b.active ? 0 : 1) || a.sortOrder - b.sortOrder)
      .map((p) => ({ ...p, ...normalizeProductCategories(p) }));
  }),

  create: adminProcedure
    .input(ProductInputSchema)
    .mutation(async ({ input }) => {
      await verifyProductVideo(input.videoUrl);
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });
      const id = `prod-${Date.now()}`;
      await db.insert(dbProducts).values({ id, ...input });
      await trySyncChatbotKnowledge(() => syncProductKnowledge({ id, ...input }), [id]);
      return { id };
    }),

  update: adminProcedure
    .input(ProductInputSchema.safeExtend({ id: z.string() }))
    .mutation(async ({ input }) => {
      if (
        input.id === GIFT_BUNDLE_2027_PRODUCT_ID &&
        input.purchaseOptions.some(option => !getGiftBundle2027Plan(option.id))
      ) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "2027 大禮包的方案代碼不正確，請重新整理商品編輯頁再試。" });
      }
      await verifyProductVideo(input.videoUrl);
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });
      const { id, ...data } = input;
      await db.update(dbProducts).set(data).where(eq(dbProducts.id, id));
      await trySyncChatbotKnowledge(() => syncProductKnowledgeById(id), [id]);
      return { success: true };
    }),

  toggleActive: adminProcedure
    .input(z.object({ id: z.string(), active: z.boolean() }))
    .mutation(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });
      await db.update(dbProducts).set({
        active: input.active,
        scheduledPublishAt: null,
        ...(!input.active && { scheduledUnpublishAt: null }),
      }).where(eq(dbProducts.id, input.id));
      await trySyncChatbotKnowledge(() => syncProductKnowledgeById(input.id), [input.id]);
      return { success: true };
    }),

  bulkApplyDiscount: adminProcedure
    .input(BulkDiscountInputSchema)
    .mutation(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });

      const rows = await db
        .select()
        .from(dbProducts)
        .where(inArray(dbProducts.id, input.productIds));
      const products = rows.filter((product) => product.category !== "test");

      for (const product of products) {
        const basePrice =
          product.originalPrice && product.originalPrice > product.price
            ? product.originalPrice
            : product.price;
        const discountedPrice = Math.round(basePrice * (input.discountRate / 10));
        await db
          .update(dbProducts)
          .set({
            originalPrice: basePrice,
            price: discountedPrice,
          })
          .where(eq(dbProducts.id, product.id));
      }

      await trySyncChatbotKnowledge(async () => {
        await Promise.all(products.map((product) => syncProductKnowledgeById(product.id)));
      }, products.map((product) => product.id));

      return { count: products.length };
    }),

  bulkClearDiscount: adminProcedure
    .input(BulkClearDiscountInputSchema)
    .mutation(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });

      const rows = await db
        .select()
        .from(dbProducts)
        .where(inArray(dbProducts.id, input.productIds));
      const products = rows.filter((product) => product.category !== "test" && product.originalPrice);

      for (const product of products) {
        const originalPrice = product.originalPrice;
        if (!originalPrice) continue;
        await db
          .update(dbProducts)
          .set({
            price: originalPrice,
            originalPrice: sql`NULL`,
          })
          .where(eq(dbProducts.id, product.id));
      }

      await trySyncChatbotKnowledge(async () => {
        await Promise.all(products.map((product) => syncProductKnowledgeById(product.id)));
      }, products.map((product) => product.id));

      return { count: products.length };
    }),

  bulkSetTwoItemFreeShipping: adminProcedure
    .input(BulkTwoItemFreeShippingInputSchema)
    .mutation(async ({ input }) => {
      await applyDueProductSchedules();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });

      const rows = await db
        .select({ id: dbProducts.id, category: dbProducts.category })
        .from(dbProducts)
        .where(inArray(dbProducts.id, input.productIds));
      const productIds = rows
        .filter((product) => product.category !== "test")
        .map((product) => product.id);

      if (productIds.length > 0) {
        await db
          .update(dbProducts)
          .set({ twoItemFreeShippingEligible: input.eligible })
          .where(inArray(dbProducts.id, productIds));
      }

      return { count: productIds.length };
    }),

  remove: adminProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => {
        const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });
      await db.delete(dbProducts).where(eq(dbProducts.id, input.id));
      await db.delete(productInventory).where(eq(productInventory.productId, input.id));
      await trySyncChatbotKnowledge(() => removeProductKnowledge(input.id), [input.id]);
      return { success: true };
    }),

  uploadImage: adminProcedure
    .input(z.object({
      filename: z.string(),
      contentType: z.string(),
      dataBase64: z.string().max(6_000_000),
    }))
    .mutation(async ({ input }) => {
      const buf = Buffer.from(input.dataBase64, "base64");
      const ext = input.filename.split(".").pop() ?? "jpg";
      const key = `products/${Date.now()}.${ext}`;
      const result = await storagePut(key, buf, input.contentType);
      return { url: result.url };
    }),

  /** 水晶寓意富文字內的圖片，上傳到 Vercel Blob（product-benefits/） */
  uploadRichTextImage: adminProcedure
    .input(ImageUploadInputSchema)
    .mutation(({ input }) => uploadImageToBlob("product-benefits", input)),

  /** 商品主圖、相簿與購買方案圖，上傳到 Vercel Blob（products/） */
  uploadProductImage: adminProcedure
    .input(ImageUploadInputSchema)
    .mutation(({ input }) => uploadImageToBlob("products", input)),

  authorizeProductVideoUpload: adminProcedure
    .input(z.object({ format: z.enum(["mp4", "mov"]) }).optional())
    .mutation(({ input }) => authorizeProductVideoUpload(input?.format)),

  convertProductMov: adminProcedure
    .input(z.object({ url: z.string().regex(PRODUCT_MOV_URL_PATTERN, "請使用後台上傳 MOV 影片") }))
    .mutation(({ input }) => convertProductMov(input.url)),

  seed: adminProcedure
    .input(z.array(ProductInputSchema.safeExtend({ id: z.string() })))
    .mutation(async ({ input }) => {
        const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫無法連線" });
      let count = 0;
      for (const product of input) {
        const existing = await db
          .select({ id: dbProducts.id })
          .from(dbProducts)
          .where(eq(dbProducts.id, product.id))
          .limit(1);
        if (existing.length === 0) {
          await verifyProductVideo(product.videoUrl);
          await db.insert(dbProducts).values(product);
          count++;
        }
      }
      return { count };
    }),
});
