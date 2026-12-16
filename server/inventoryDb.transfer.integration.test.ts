import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dbProducts, inventoryLocks, orderBalancePayments, orderItems, orders, productInventory } from "../drizzle/schema";
import { CLEAR_QUARTZ_CHIPS_PRODUCT_ID, CUSTOM_PRODUCT_IDS } from "../shared/const";
import { getDb } from "./db";
import { getProductAvailability, getProductInventory, restoreInventoryOnCancel } from "./inventoryDb";
import { confirmTransferPayment, submitOrderTransferReceipt, updateBalancePaymentTransferCode } from "./orderDb";

describe.skipIf(process.env.RUN_TRANSFER_INVENTORY_DB_TESTS !== "true")("transfer inventory in crystal-test", () => {
  let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
  const orderIds: number[] = [];
  const productIds: string[] = [];

  beforeAll(async () => {
    // @ts-expect-error -- plain ESM helper without type declarations
    const { connectToTestDatabase } = await import("../scripts/test-db-helpers.mjs");
    const { connection } = await connectToTestDatabase({ write: true });
    try {
      const [[identity]] = await connection.query("SELECT CURRENT_USER() AS account");
      if (!identity.account.startsWith("3DeLUzaGBUJsiKt.")) throw new Error("This suite requires crystal-test");
    } finally {
      await connection.end();
    }
    const instance = await getDb();
    if (!instance) throw new Error("Test database is unavailable");
    db = instance;
  }, 20_000);

  afterAll(async () => {
    if (!db) return;
    try {
      if (orderIds.length) {
        await db.delete(inventoryLocks).where(inArray(inventoryLocks.orderId, orderIds));
        await db.delete(orderBalancePayments).where(inArray(orderBalancePayments.orderId, orderIds));
        await db.delete(orderItems).where(inArray(orderItems.orderId, orderIds));
        await db.delete(orders).where(inArray(orders.id, orderIds));
      }
      if (productIds.length) {
        await db.delete(productInventory).where(inArray(productInventory.productId, productIds));
        await db.delete(dbProducts).where(inArray(dbProducts.id, productIds));
      }
    } finally {
      await db.$client.end();
    }
  }, 20_000);

  async function seedProduct() {
    const id = `transfer-hold-${randomBytes(8).toString("hex")}`;
    const name = "庫存保留測試";
    productIds.push(id);
    await db.insert(dbProducts).values({ id, name, category: "healing", categoryLabel: "療癒", price: 100, image: "", isMonthlyLimited: true });
    await db.insert(productInventory).values({ productId: id, productName: name, stock: 1 });
    return { id, name };
  }

  async function seedOrder(product: Awaited<ReturnType<typeof seedProduct>>) {
    const merchantTradeNo = `HOLD${randomBytes(8).toString("hex")}`;
    const [{ id }] = await db.insert(orders).values({
      merchantTradeNo,
      paymentMethod: "atm",
      totalAmount: 100,
      buyerName: "測試顧客",
      buyerEmail: "transfer-hold@example.test",
      buyerPhone: "0912345678",
    }).$returningId();
    orderIds.push(id);
    await db.insert(orderItems).values({
      orderId: id, productId: product.id, productName: product.name, quantity: 1, unitPrice: 100, subtotal: 100,
    });
    return { id, merchantTradeNo };
  }

  const submit = (order: { id: number }) => submitOrderTransferReceipt(order.id, "02345", "/test-receipt.png");

  it("reserves the last item for one order and deducts it only once on confirmation", async () => {
    const product = await seedProduct();
    const first = await seedOrder(product);
    const second = await seedOrder(product);
    const outcomes = await Promise.allSettled([submit(first), submit(second)]);
    const winner = outcomes[0].status === "fulfilled" ? first : second;
    expect(outcomes.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.find(result => result.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    expect(await getProductInventory(product.id)).toMatchObject({ stock: 1 });
    expect(await getProductAvailability(product.id)).toMatchObject({ stock: 0, available: false });

    await Promise.all([confirmTransferPayment(winner.merchantTradeNo), confirmTransferPayment(winner.merchantTradeNo)]);
    expect(await getProductInventory(product.id)).toMatchObject({ stock: 0 });
    expect(await db.select().from(inventoryLocks).where(eq(inventoryLocks.orderId, winner.id))).toEqual([]);
    expect(await db.select().from(orders).where(eq(orders.id, winner.id))).toMatchObject([
      { paymentStatus: "confirmed", inventoryDeducted: true },
    ]);
  }, 20_000);

  it("releases expired stock without allowing late confirmation to take a newer hold", async () => {
    const product = await seedProduct();
    const expired = await seedOrder(product);
    const later = await seedOrder(product);
    await submit(expired);
    await db.update(inventoryLocks).set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(inventoryLocks.orderId, expired.id));
    expect(await getProductAvailability(product.id)).toMatchObject({ stock: 1, available: true });

    await submit(later);
    await expect(confirmTransferPayment(expired.merchantTradeNo)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await db.select().from(orders).where(eq(orders.id, expired.id))).toMatchObject([
      { paymentStatus: "transfer_pending", inventoryDeducted: false },
    ]);
    await confirmTransferPayment(later.merchantTradeNo);
    expect(await getProductInventory(product.id)).toMatchObject({ stock: 0 });
  }, 20_000);

  it("confirms a pre-migration transfer without deducting its inventory twice", async () => {
    const product = await seedProduct();
    const order = await seedOrder(product);
    await db.update(productInventory).set({ stock: 0 }).where(eq(productInventory.productId, product.id));
    await db.update(orders).set({ paymentStatus: "transfer_pending", inventoryDeducted: true })
      .where(eq(orders.id, order.id));

    await confirmTransferPayment(order.merchantTradeNo);

    expect(await getProductInventory(product.id)).toMatchObject({ stock: 0 });
    expect(await db.select().from(orders).where(eq(orders.id, order.id))).toMatchObject([
      { paymentStatus: "confirmed", inventoryDeducted: true },
    ]);
  }, 20_000);

  it("accepts ATM balance proof after a mixed deposit order sold the last limited item", async () => {
    const product = await seedProduct();
    const order = await seedOrder(product);
    await db.update(productInventory).set({ stock: 0 }).where(eq(productInventory.productId, product.id));
    await db.update(orders).set({
      isCustomOrder: true, orderStatus: "deposit_paid", paymentStatus: "confirmed", inventoryDeducted: false,
    }).where(eq(orders.id, order.id));
    await db.insert(orderItems).values([
      { orderId: order.id, productId: CUSTOM_PRODUCT_IDS[0], productName: "客製訂金", quantity: 1, unitPrice: 500, subtotal: 500 },
      { orderId: order.id, productId: CLEAR_QUARTZ_CHIPS_PRODUCT_ID, productName: "白水晶碎石", quantity: 1, unitPrice: 180, subtotal: 180 },
    ]);
    const merchantTradeNo = `BAL${randomBytes(8).toString("hex")}`;
    await db.insert(orderBalancePayments).values({ orderId: order.id, merchantTradeNo, paymentMethod: "atm", amount: 100, totalAmount: 280 });

    await updateBalancePaymentTransferCode(merchantTradeNo, "02345", "/test-receipt.png");

    expect(await db.select().from(orderBalancePayments).where(eq(orderBalancePayments.orderId, order.id))).toMatchObject([
      { paymentStatus: "transfer_pending" },
    ]);
    expect(await getProductInventory(product.id)).toMatchObject({ stock: 0 });
  }, 20_000);

  it("returns only deposit stock when cancelling an unconfirmed ATM balance with an add-on", async () => {
    const product = await seedProduct();
    const addOn = await seedProduct();
    const order = await seedOrder(product);
    await db.update(productInventory).set({ stock: 0 }).where(eq(productInventory.productId, product.id));
    await db.update(orders).set({
      isCustomOrder: true, orderStatus: "deposit_paid", paymentStatus: "confirmed", inventoryDeducted: true,
    }).where(eq(orders.id, order.id));
    const [{ id: inventoryItemId }] = await db.insert(orderItems).values({
      orderId: order.id, productId: addOn.id, productName: addOn.name, quantity: 1, unitPrice: 100, subtotal: 100,
    }).$returningId();
    const merchantTradeNo = `BAL${randomBytes(8).toString("hex")}`;
    await db.insert(orderBalancePayments).values({
      orderId: order.id, merchantTradeNo, paymentMethod: "atm", amount: 100, totalAmount: 200,
      ecpayNotifyData: { source: "balance_atm_checkout", inventoryItemId },
    });

    await updateBalancePaymentTransferCode(merchantTradeNo, "02345", "/test-receipt.png");
    expect(await getProductAvailability(addOn.id)).toMatchObject({ stock: 0, available: false });
    await db.update(orders).set({ orderStatus: "cancelled" }).where(eq(orders.id, order.id));
    await restoreInventoryOnCancel(order.merchantTradeNo);
    await restoreInventoryOnCancel(order.merchantTradeNo);

    expect(await getProductInventory(product.id)).toMatchObject({ stock: 1 });
    expect(await getProductAvailability(addOn.id)).toMatchObject({ stock: 1, available: true });
  }, 20_000);
});
