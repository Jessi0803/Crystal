import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { dbProducts, inventoryLocks, orderItems, orders, productInventory } from "../drizzle/schema";
import { appRouter } from "./appRouter";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";

vi.mock("./customerOrderNotification", () => ({
  notifyCustomerOrderPlacedSafely: vi.fn(),
  notifyCustomerOrderShippedSafely: vi.fn(),
}));

const enabled = process.env.RUN_PAYPAL_CHECKOUT_DB_TESTS === "true";
const id = randomBytes(8).toString("hex");
const productId = `paypal-checkout-${id}`;
const buyerEmail = `paypal-checkout-${id}@example.test`;
const paypalOrderId = "STUB-PAYPAL-ORDER";
const approvalUrl = "https://example.test/checkout/approve";
const origin = "http://localhost";
const oldCookieSecret = ENV.cookieSecret;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;

beforeAll(async () => {
  if (!enabled) return;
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
  await db.insert(dbProducts).values({
    id: productId, name: "PayPal 測試商品", category: "pendant", categoryLabel: "吊飾", price: 1200, image: "",
  });
  await db.insert(productInventory).values({ productId, productName: "PayPal 測試商品", stock: 2 });
}, 20_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  ENV.cookieSecret = oldCookieSecret;
  if (!db) return;
  try {
    const rows = await db.select({ id: orders.id }).from(orders).where(eq(orders.buyerEmail, buyerEmail));
    const ids = rows.map(order => order.id);
    if (ids.length) {
      await db.delete(inventoryLocks).where(inArray(inventoryLocks.orderId, ids));
      await db.delete(orderItems).where(inArray(orderItems.orderId, ids));
      await db.delete(orders).where(inArray(orders.id, ids));
    }
    await db.delete(productInventory).where(eq(productInventory.productId, productId));
    await db.delete(dbProducts).where(eq(dbProducts.id, productId));
  } finally {
    await db.$client.end();
  }
}, 20_000);

test.skipIf(!enabled)("creates and captures an overseas checkout once with a simulated PayPal provider", async () => {
  vi.stubEnv("PAYPAL_SANDBOX", "1");
  vi.stubEnv("PAYPAL_CLIENT_ID", "test-client");
  vi.stubEnv("PAYPAL_CLIENT_SECRET", "test-secret");
  vi.stubEnv("SITE_URL", origin);
  ENV.cookieSecret = "test-only-checkout-session-secret";

  let purchaseUnit: { custom_id: string; amount: { currency_code: string; value: string } } | undefined;
  let captureCount = 0;
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    expect(url.origin).toBe("https://api-m.sandbox.paypal.com");
    if (url.pathname === "/v1/oauth2/token") return Response.json({ access_token: "provider-test-token" });
    if (url.pathname === "/v2/checkout/orders") {
      const body = JSON.parse(String(init?.body));
      purchaseUnit = body.purchase_units[0];
      expect(body.application_context.return_url).toContain("?paypal_return=1");
      return Response.json({ id: paypalOrderId, links: [{ rel: "approve", href: approvalUrl }] });
    }
    if (url.pathname === `/v2/checkout/orders/${paypalOrderId}`) {
      return Response.json({ status: "APPROVED", purchase_units: [purchaseUnit] });
    }
    if (url.pathname === `/v2/checkout/orders/${paypalOrderId}/capture`) {
      captureCount++;
      return Response.json({ purchase_units: [{ payments: { captures: [{ id: "STUB-CAPTURE", status: "COMPLETED" }] } }] });
    }
    throw new Error(`Unexpected provider request: ${url.pathname}`);
  });
  vi.stubGlobal("fetch", fetchStub);

  const caller = appRouter.createCaller({
    user: null,
    req: { headers: {}, get: () => undefined, ip: "127.0.0.1" },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
  const checkout = await caller.order.createAndPay({
    origin, buyerName: "PayPal Checkout Sample", buyerEmail, buyerPhone: "+1 212 555 0100",
    checkoutRegion: "overseas", paymentMethod: "credit", shippingMethod: "home",
    intlCountry: "US", intlAddrLine1: "123 Test Street", intlCity: "New York", intlState: "NY", intlPostalCode: "10001",
    items: [{ id: productId, name: "PayPal 測試商品", price: 1200, quantity: 1 }],
    expectedPromotion: { id: null, discount: 0, subtotal: 1200 },
  });
  expect(checkout).toMatchObject({ kind: "paypal", approvalUrl });

  const orderAccess = { merchantTradeNo: checkout.merchantTradeNo, accessToken: checkout.orderAccessToken };
  const pending = await caller.order.getOrder(orderAccess);
  expect(pending).toMatchObject({ paymentMethod: "paypal", paymentStatus: "pending" });
  expect(purchaseUnit).toMatchObject({
    custom_id: checkout.merchantTradeNo,
    amount: { currency_code: "TWD", value: String(pending?.totalAmount) },
  });
  const capture = { merchantTradeNo: checkout.merchantTradeNo, paypalOrderId };
  expect(await caller.order.capturePayPal(capture)).toMatchObject({ alreadyPaid: false });
  expect(await caller.order.capturePayPal(capture)).toMatchObject({ alreadyPaid: true });
  expect(captureCount).toBe(1);
  expect(await caller.order.getOrder(orderAccess)).toMatchObject({ paymentStatus: "paid", inventoryDeducted: true });
  expect(await db.select({ stock: productInventory.stock }).from(productInventory)
    .where(eq(productInventory.productId, productId))).toEqual([{ stock: 1 }]);
}, 20_000);
