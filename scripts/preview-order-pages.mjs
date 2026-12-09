/** Read-only, local visual fixtures. No database, payment provider or API proxy. */
import express from "express";
import { createServer as createHttpServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createServer as createViteServer } from "vite";
import superjson from "superjson";

const app = express();
const server = createHttpServer(app);
const bankInfo = { bankName: "示範銀行（非匯款帳戶）", accountName: "僅供樣式預覽", accountNumber: "000-000000000" };
const item = { id: 1, productId: "preview-bracelet", productName: "月光・天然水晶手鍊", productImage: "/images/best-sellers.jpg", quantity: 1, subtotal: 1680, price: 1680 };
function orderFor(number) {
  const state = number.split("-").at(-1);
  const deposit = state === "deposit";
  return {
    id: 1, merchantTradeNo: number, paymentStatus: ["paid","shipped","deposit"].includes(state) ? "paid" : state === "atm" ? "transfer_pending" : state === "failed" ? "failed" : "pending",
    orderStatus: deposit ? "deposit_paid" : state === "shipped" ? "shipped" : state === "paid" ? "paid" : "pending_payment",
    paymentMethod: state === "atm" ? "atm" : "credit", deliveryRegion: "domestic", shippingMethod: "home",
    totalAmount: deposit ? 500 : 1680, buyerName: "林小姐（示範）", buyerEmail: "preview@example.com", buyerPhone: "0900000000",
    shippingAddress: "台北市・示範地址", paidAt: ["paid","shipped","deposit"].includes(state) ? "2026-12-08T04:00:00Z" : null,
    isCustomOrder: deposit, bankInfo, transferLastFive: state === "atm" ? "12345" : null,
    customerNote: null, promotion: null, customQuote: null, paymentSandbox: false,
    items: [{ ...item, ...(deposit ? { productId: "custom-deposit-product", productName: "純客製水晶手鍊・訂金", subtotal: 500 } : {}) }],
  };
}
function fixture(name, input) {
  const number = input?.merchantTradeNo || "PREVIEW-paid";
  if (name === "auth.me") return { id: 1, name: "林小姐", email: "preview@example.com", role: "user", loginMethod: "email", emailVerified: true, openId: "preview-member", birthdayYear: null, birthdayMonth: null, birthdayDay: null };
  if (name === "member.myOrders") return ["deposit","shipped","pending","paid"].map((state,index) => ({ ...orderFor(`PREVIEW-${state}`), id: index + 1, createdAt: `2026-12-0${8-index}T04:00:00Z`, canResumePayment: state === "pending", logistics: null }));
  if (name === "reviews.statusByOrder") return [];
  if (name === "coupons.lineRewardStatus") return { offer: { discountAmount: 100 }, lineBound: false, claimed: false };
  if (name === "coupons.mine") return ["available","used","expired"].map((displayStatus,index)=>({ id:index+1, name: ["日常陪伴・會員禮","秋日選物優惠","新會員迎新禮"][index], displayStatus, discountAmount: 100, minOrderAmount: 1000, expiresAt:"2027-01-31T15:59:00Z", usedAt: displayStatus === "used" ? "2026-12-01T04:00:00Z" : null }));
  if (name === "order.getOrder") return orderFor(number);
  if (name === "order.getBalancePayment") {
    const state = number.split("-").at(-1);
    return {
      id: 1, merchantTradeNo: number, orderId: 1, amount: 1180, shippingFee: 130, paymentFee: 0, totalAmount: 1310,
      paymentMethod: ["atm","transfer"].includes(state) ? "atm" : "credit", paymentStatus: ["atm","transfer"].includes(state) ? "transfer_pending" : state,
      transferLastFive: state === "atm" ? "12345" : null, bankInfo, originalDomesticFreeShipping: false,
      latestAttempt: null, coupon: null, couponItem: null, clearQuartzChipsItem: null, promotionOrders: [], quote: null,
      order: orderFor("PREVIEW-deposit"),
    };
  }
  if (name === "product.getById") return { id: input.id, name: "白水晶碎石｜淨化能量首選", price: 180, image: "/images/about-crystal.jpg", inStock: true, twoItemFreeShippingEligible: true };
  if (name === "siteSettings.public") return { announcementText: "", announcementEnabled: false };
  if (name === "product.list") return [];
  return null;
}
app.use("/api", (req, res) => {
  if (req.method !== "GET") return res.status(403).json({ error: { json: { message: "樣式展示不提供付款或資料送出", code: -32003, data: { code: "FORBIDDEN", httpStatus: 403 } } } });
  const url = new URL(req.originalUrl, "http://localhost");
  const names = url.pathname.replace("/api/trpc/", "").split(",");
  let inputs = {};
  try { inputs = JSON.parse(url.searchParams.get("input") || "{}"); } catch { /* no input */ }
  const batch = url.searchParams.get("batch") === "1";
  const results = names.map((name, index) => {
    const serialized = batch ? inputs[index] : inputs;
    const input = serialized?.json === undefined ? undefined : superjson.deserialize(serialized);
    return { result: { data: superjson.serialize(fixture(name, input)) } };
  });
  res.json(batch ? results : results[0]);
});
app.get("/__preview", (_req, res) => {
  const links = [
    ...["paid","deposit","atm","pending","failed","shipped"].map(state => ["order", state]),
    ...["pending","paid","atm","transfer","failed","cancelled"].map(state => ["balance", state]),
  ].map(([page, state]) => `<li><a href="/${page}/PREVIEW-${state}">${page === "order" ? "訂單結果" : "尾款付款"} / ${{paid:"付款完成",deposit:"訂金完成",atm:"匯款資料已送出",transfer:"填寫匯款資料",pending:"待付款",failed:"付款未完成",shipped:"已出貨",cancelled:"連結已取消"}[state]}</a></li>`).join("") + '<li><a href="/member">會員中心</a></li><li><a href="/checkout">結帳頁</a></li>';
  res.send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>訂單頁樣式預覽</title><body style="background:#f8f4ee;color:#51493e;font:16px/2 sans-serif;max-width:640px;margin:40px auto;padding:20px"><h1>訂單與尾款頁樣式預覽</h1><p>僅使用虛構展示資料，未連線資料庫，付款及資料送出均停用。</p><ul>${links}</ul></body></html>`);
});
const vite = await createViteServer({
  server: { middlewareMode: true, hmr: { server } }, appType: "custom",
  plugins: [{
    name: "preview-only-bank-details", enforce: "pre",
    transform(_code, id) {
      if (id.split("?")[0].endsWith("/shared/bankAccount.ts")) return `export const STORE_BANK_INFO = ${JSON.stringify(bankInfo)};`;
    },
  }],
});
app.use(vite.middlewares);
app.use("*", async (req, res, next) => {
  try {
    const html = await readFile(new URL("../client/index.html", import.meta.url), "utf8");
    const previewCart = { id: 'preview-bracelet', product: { id: 'preview-bracelet', name: '月光・天然水晶手鍊', price: 1680, image: '/images/best-sellers.jpg', inStock: true, twoItemFreeShippingEligible: true }, quantity: 1, unitPrice: 1680, wristSize: '15', claspType: 'elastic', fitPreference: 'just-right' };
    const seed = req.originalUrl.split('?')[0] === '/checkout' ? `<script>sessionStorage.setItem('cart_items', ${JSON.stringify(JSON.stringify([previewCart]))});</script>` : '';
    const banner = '<a href="/__preview" style="position:fixed;bottom:8px;left:8px;z-index:9999;padding:6px 10px;background:#f8f4ee;border:1px solid #aa9e90;color:#51493e;font:11px sans-serif">樣式預覽・虛構資料・付款停用 ↗</a>';
    res.type("html").send(await vite.transformIndexHtml(req.originalUrl, html.replace("<head>", `<head>${seed}`).replace("</body>", `${banner}</body>`)));
  } catch (error) { next(error); }
});
server.listen(3203, "127.0.0.1", () => console.log("Read-only visual preview: http://localhost:3203/__preview"));
