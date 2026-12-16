/**
 * 庫存與庫存鎖定資料庫函式
 */
import { eq, ne, lt, gt, and, inArray, sql, type SQL } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb } from "./db";
import {
  productInventory,
  inventoryLocks,
  orders,
  orderItems,
  orderBalancePayments,
  dbProducts,
  InsertInventoryLock,
  InsertProductInventory,
} from "../drizzle/schema";
import { CUSTOM_PRODUCT_IDS } from "../shared/const";
import { NON_PRODUCT_ORDER_ITEM_IDS } from "../shared/coupons";

const TRANSFER_HOLD_MS = 48 * 60 * 60 * 1000;
const NON_INVENTORY_PRODUCT_IDS = new Set([...NON_PRODUCT_ORDER_ITEM_IDS, ...CUSTOM_PRODUCT_IDS]);

function shouldSkipInventory(productId: string) {
  return NON_INVENTORY_PRODUCT_IDS.has(productId);
}

async function isMonthlyLimitedProduct(productId: string) {
  const db = await getDb();
  if (!db) return false;
  const [product] = await db
    .select({ isMonthlyLimited: dbProducts.isMonthlyLimited })
    .from(dbProducts)
    .where(eq(dbProducts.id, productId))
    .limit(1);
  return product?.isMonthlyLimited === true;
}

type InventoryTransaction = Parameters<Parameters<NonNullable<Awaited<ReturnType<typeof getDb>>>["transaction"]>[0]>[0];

export async function getDefaultAllowPreorder(productId: string) {
  if (shouldSkipInventory(productId)) return false;
  const monthlyLimited = await isMonthlyLimitedProduct(productId);
  return !monthlyLimited;
}

// ─── 庫存查詢 ─────────────────────────────────────────────────────────────────

export async function getProductInventory(productId: string) {
  const db = await getDb();
  if (!db) return null;

  const [inv] = await db
    .select()
    .from(productInventory)
    .where(eq(productInventory.productId, productId))
    .limit(1);

  return inv ?? null;
}

export async function upsertProductInventory(data: InsertProductInventory) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await getProductInventory(data.productId);
  if (existing) {
    await db
      .update(productInventory)
      .set({ stock: data.stock, allowPreorder: data.allowPreorder, preorderNote: data.preorderNote })
      .where(eq(productInventory.productId, data.productId));
  } else {
    await db.insert(productInventory).values(data);
  }
}

// 所有庫存變更先鎖訂單，再依商品 ID 鎖定庫存來源。
async function getStockPlan(tx: InventoryTransaction, orderId: number, itemFilter?: SQL) {
  const items = await tx.select({
    productId: orderItems.productId,
    optionId: orderItems.purchaseOptionId,
    quantity: orderItems.quantity,
  }).from(orderItems).where(and(eq(orderItems.orderId, orderId), itemFilter));

  const productIds = Array.from(new Set(items.map(item => item.productId)))
    .filter(id => !shouldSkipInventory(id))
    .sort();
  const plans = [];
  for (const productId of productIds) {
    const [product] = await tx.select({
      isMonthlyLimited: dbProducts.isMonthlyLimited,
      options: dbProducts.purchaseOptions,
    }).from(dbProducts).where(eq(dbProducts.id, productId)).limit(1).for("update");
    const [inventory] = await tx.select({ stock: productInventory.stock })
      .from(productInventory).where(eq(productInventory.productId, productId)).limit(1).for("update");
    const options = product?.options ?? [];
    const quantities = new Map<string | null, number>();
    for (const item of items) {
      if (item.productId !== productId) continue;
      const option = options.find(option => option.id === item.optionId);
      const key = option?.stock != null ? option.id : null;
      quantities.set(key, (quantities.get(key) ?? 0) + item.quantity);
    }
    plans.push({ productId, monthly: product?.isMonthlyLimited === true, inventory, options, quantities });
  }
  return plans;
}

type StockPlan = Awaited<ReturnType<typeof getStockPlan>>[number];

async function checkLimitedStock(tx: InventoryTransaction, plan: StockPlan, orderId: number, now: Date) {
  const limited = Array.from(plan.quantities).filter(([optionId]) => {
    const stock = optionId
      ? plan.options.find(option => option.id === optionId)?.stock
      : plan.monthly ? plan.inventory?.stock : null;
    return stock != null && stock >= 0;
  });
  if (!limited.length) return limited;

  const activeHolds = await tx.select({
    orderId: inventoryLocks.orderId,
    quantity: inventoryLocks.quantity,
    optionId: inventoryLocks.purchaseOptionId,
  }).from(inventoryLocks)
    .where(and(eq(inventoryLocks.productId, plan.productId), gt(inventoryLocks.expiresAt, now)))
    .for("update");

  for (const [optionId, quantity] of limited) {
    const stock = optionId
      ? plan.options.find(option => option.id === optionId)?.stock ?? 0
      : plan.inventory?.stock ?? 0;
    const heldByOthers = activeHolds.reduce((total, hold) =>
      hold.optionId === optionId && hold.orderId !== orderId ? total + hold.quantity : total, 0);
    if (stock - heldByOthers < quantity) {
      throw new TRPCError({ code: "CONFLICT", message: "訂單內的限量商品庫存不足，請聯繫客服確認" });
    }
  }
  return limited;
}

export async function reserveInventoryForTransfer(
  tx: InventoryTransaction,
  order: { id: number; merchantTradeNo: string; inventoryDeducted: boolean },
  itemFilter?: SQL,
) {
  if (order.inventoryDeducted && !itemFilter) return;
  const plans = await getStockPlan(tx, order.id, itemFilter);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TRANSFER_HOLD_MS);
  const holds: InsertInventoryLock[] = [];
  for (const plan of plans) {
    const quantities = await checkLimitedStock(tx, plan, order.id, now);
    for (const [purchaseOptionId, quantity] of quantities) {
      holds.push({ productId: plan.productId, purchaseOptionId, quantity, expiresAt, orderId: order.id, sessionToken: order.merchantTradeNo });
    }
  }
  await tx.delete(inventoryLocks).where(eq(inventoryLocks.orderId, order.id));
  if (holds.length) await tx.insert(inventoryLocks).values(holds);
}

export async function releaseExpiredLocks() {
  const db = await getDb();
  if (!db) return;
  await db.delete(inventoryLocks).where(lt(inventoryLocks.expiresAt, new Date()));
}

async function applyStockChange(tx: InventoryTransaction, plan: StockPlan, direction: -1 | 1) {
  const baseQty = plan.quantities.get(null);
  if (baseQty && plan.inventory && plan.inventory.stock !== -1) {
    await tx.update(productInventory)
      .set({ stock: Math.max(0, plan.inventory.stock + direction * baseQty) })
      .where(eq(productInventory.productId, plan.productId));
  }
  let changed = false;
  const options = plan.options.map(option => {
    const quantity = plan.quantities.get(option.id);
    if (!quantity || option.stock == null || option.stock === -1) return option;
    changed = true;
    return { ...option, stock: Math.max(0, option.stock + direction * quantity) };
  });
  if (changed) await tx.update(dbProducts).set({ purchaseOptions: options }).where(eq(dbProducts.id, plan.productId));
}

/** 呼叫端需先鎖住訂單並確認尚未扣庫存。 */
export async function deductOrderInventory(orderId: number, tx: InventoryTransaction, requireAvailableStock = false, itemFilter?: SQL) {
  const plans = await getStockPlan(tx, orderId, itemFilter);
  if (requireAvailableStock) {
    const now = new Date();
    for (const plan of plans) await checkLimitedStock(tx, plan, orderId, now);
  }
  for (const plan of plans) await applyStockChange(tx, plan, -1);
  await tx.update(orders).set({ inventoryDeducted: true }).where(eq(orders.id, orderId));
  await tx.delete(inventoryLocks).where(eq(inventoryLocks.orderId, orderId));
}

export function getBalanceTransferInventoryItemId(notifyData: unknown) {
  const metadata = notifyData as { source?: string; inventoryItemId?: number } | null;
  return metadata?.source === "balance_atm_checkout" || metadata?.source === "admin_manual_balance_confirmation"
    ? metadata.inventoryItemId : undefined;
}

export async function deductInventoryAfterPayment(merchantTradeNo: string) {
  const db = await getDb();
  if (!db) return;
  await db.transaction(async tx => {
    const [order] = await tx.select({ id: orders.id, inventoryDeducted: orders.inventoryDeducted })
      .from(orders).where(eq(orders.merchantTradeNo, merchantTradeNo)).limit(1).for("update");
    if (order && !order.inventoryDeducted) await deductOrderInventory(order.id, tx);
  });
}

export async function deductInventoryAfterBalancePayment(balanceMerchantTradeNo: string) {
  const db = await getDb();
  if (!db) return;


  const [balance] = await db
    .select({ orderId: orderBalancePayments.orderId })
    .from(orderBalancePayments)
    .where(eq(orderBalancePayments.merchantTradeNo, balanceMerchantTradeNo))
    .limit(1);
  if (!balance) return;

  const [order] = await db
    .select({ merchantTradeNo: orders.merchantTradeNo })
    .from(orders)
    .where(eq(orders.id, balance.orderId))
    .limit(1);
  if (!order) return;

  await deductInventoryAfterPayment(order.merchantTradeNo);
}

/** 庫存還原與保留釋放需可重複呼叫。 */
export async function restoreInventoryOnCancel(merchantTradeNo: string) {
  const db = await getDb();
  if (!db) return;
  await db.transaction(async tx => {
    const [order] = await tx.select({ id: orders.id, inventoryDeducted: orders.inventoryDeducted, isCustomOrder: orders.isCustomOrder })
      .from(orders).where(eq(orders.merchantTradeNo, merchantTradeNo)).limit(1).for("update");
    if (!order) return;
    if (order.inventoryDeducted) {
      const [pendingBalance] = order.isCustomOrder ? await tx.select({ notifyData: orderBalancePayments.ecpayNotifyData })
        .from(orderBalancePayments).where(and(eq(orderBalancePayments.orderId, order.id),
          eq(orderBalancePayments.paymentMethod, "atm"),
          inArray(orderBalancePayments.paymentStatus, ["pending", "transfer_pending"]))).limit(1).for("update") : [];
      const pendingItemId = getBalanceTransferInventoryItemId(pendingBalance?.notifyData);
      const plans = await getStockPlan(tx, order.id, pendingItemId ? ne(orderItems.id, pendingItemId) : undefined);
      for (const plan of plans) await applyStockChange(tx, plan, 1);
      await tx.update(orders).set({ inventoryDeducted: false }).where(eq(orders.id, order.id));
    }
    await tx.delete(inventoryLocks).where(eq(inventoryLocks.orderId, order.id));
  });
}

export async function getProductBatchAvailability(productIds: string[]) {
  const ids = Array.from(new Set(productIds));
  if (!ids.length) return [];
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [inventoryRows, products, heldRows] = await Promise.all([
    db.select({
      productId: productInventory.productId,
      stock: productInventory.stock,
      preorderNote: productInventory.preorderNote,
    }).from(productInventory).where(inArray(productInventory.productId, ids)),
    db.select({
      id: dbProducts.id, isMonthlyLimited: dbProducts.isMonthlyLimited,
    }).from(dbProducts).where(inArray(dbProducts.id, ids)),
    db.select({
      productId: inventoryLocks.productId,
      purchaseOptionId: inventoryLocks.purchaseOptionId,
      quantity: sql<number>`SUM(${inventoryLocks.quantity})`.mapWith(Number),
    }).from(inventoryLocks)
      .where(and(inArray(inventoryLocks.productId, ids), gt(inventoryLocks.expiresAt, new Date())))
      .groupBy(inventoryLocks.productId, inventoryLocks.purchaseOptionId),
  ]);
  const stockById = new Map(inventoryRows.map(row => [row.productId, row]));
  const monthlyIds = new Set(products.filter(row => row.isMonthlyLimited).map(row => row.id));
  const heldByProduct = new Map<string, Map<string | null, number>>();
  for (const row of heldRows) {
    let held = heldByProduct.get(row.productId);
    if (!held) {
      held = new Map();
      heldByProduct.set(row.productId, held);
    }
    held.set(row.purchaseOptionId, row.quantity);
  }
  return ids.map(productId => {
    const inventory = stockById.get(productId);
    const held = heldByProduct.get(productId) ?? new Map<string | null, number>();
    const availableInventory = inventory && inventory.stock !== -1
      ? { ...inventory, stock: Math.max(0, inventory.stock - (held.get(null) ?? 0)) }
      : inventory;
    return {
      productId,
      ...productAvailability(availableInventory ?? null, monthlyIds.has(productId)),
      heldOptionQuantities: Object.fromEntries(Array.from(held).filter((entry): entry is [string, number] => entry[0] !== null)),
    };
  });
}

export async function getProductAvailability(productId: string) {
  const [availability] = await getProductBatchAvailability([productId]);
  return availability;
}

export function productAvailability(
  inv: { stock: number; preorderNote: string | null } | null,
  monthlyLimited: boolean
) {
  if (!inv || inv.stock === -1) {
    return { available: true, stock: -1, isPreorder: false, preorderNote: null, isMonthlyLimited: monthlyLimited };
  }

  if (monthlyLimited && inv.stock <= 0) {
    return {
      available: false,
      stock: inv.stock,
      isPreorder: false,
      preorderNote: null,
      isMonthlyLimited: true,
    };
  }

  return {
    available: true,
    stock: inv.stock,
    isPreorder: inv.stock <= 0,
    preorderNote: inv.preorderNote ?? null,
    isMonthlyLimited: monthlyLimited,
  };
}
