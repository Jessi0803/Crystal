import { eq, getTableColumns } from "drizzle-orm";
import type { Request, Response } from "express";
import superjson from "superjson";
import { productPath, productSeo } from "../client/src/lib/productSeo";
import { dbProducts, productInventory } from "../drizzle/schema";
import { SITE_ORIGIN } from "../shared/journal";
import { SITE_NAME } from "../shared/branding";
import { replaceInitialPageContent } from "../shared/initialPageContent";
import { isProductUnpublishDue } from "../shared/productSchedule";
import {
  PRODUCT_PAGE_DATA_ID,
  type ProductPageSnapshot,
} from "../shared/productPageSnapshot";
import { getDb } from "./db";
import { getProductAvailability, productAvailability } from "./inventoryDb";
import { findLegacyProduct, toFrontendProduct } from "./productCatalog";

const EMPTY_PRODUCT = {
  title: `找不到商品｜${SITE_NAME}`,
  description: "請返回商品列表查看目前上架的水晶飾品。",
  name: "找不到商品",
  noindex: true,
  image: undefined,
  jsonLd: [],
  price: undefined,
};

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    char =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]!
  );
}

function renderProductPage(
  template: string,
  seo: ReturnType<typeof productSeo>,
  snapshot: ProductPageSnapshot
) {
  const url = SITE_ORIGIN + seo.path;
  const markedMeta = (attr: "name" | "property", name: string, value: string) =>
    `<meta data-product-seo ${attr}="${name}" content="${escapeHtml(value)}" />`;
  const head = [
    `<title data-product-seo>${escapeHtml(seo.title)}</title>`,
    markedMeta("name", "description", seo.description),
    markedMeta(
      "name",
      "robots",
      seo.noindex ? "noindex,follow" : "index,follow"
    ),
    `<link data-product-seo rel="canonical" href="${escapeHtml(url)}" />`,
    markedMeta("property", "og:title", seo.title),
    markedMeta("property", "og:description", seo.description),
    markedMeta("property", "og:url", url),
    ...(seo.image ? [markedMeta("property", "og:image", seo.image)] : []),
    ...(seo.jsonLd.length
      ? [
          `<script data-product-seo type="application/ld+json">${JSON.stringify(seo.jsonLd[0]).replace(/</g, "\\u003c")}</script>`,
        ]
      : []),
  ].join("\n    ");
  const serializedPage = superjson.stringify(snapshot).replace(/</g, "\\u003c");
  const { materials = [], wristSize } = seo.specifications ?? {};
  const specifications = materials.length || wristSize
    ? `<section>
      <h2>商品規格</h2>
      <dl>
        ${materials.length ? `<dt>材質</dt><dd>${escapeHtml(materials.join("、"))}</dd>` : ""}
        ${wristSize ? `<dt>可選手圍</dt><dd>${escapeHtml(wristSize)}</dd>` : ""}
      </dl>
    </section>`
    : "";
  const content = `<main class="mx-auto max-w-5xl px-6 py-8">
    <p><a href="/products">所有商品</a></p>
    <h1>${escapeHtml(seo.name)}</h1>
    <p>${escapeHtml(seo.description)}</p>
    ${seo.price ? `<p>NT$ ${seo.price.toLocaleString("zh-TW")}</p>` : ""}
    ${specifications}
  </main>`;

  const html = template
    .replace(/<title>[^]*?<\/title>/, "")
    .replace(/<meta (?:name="description"|property="og:[^"]+")[^>]*>/g, "")
    .replace(
      "</head>",
      () =>
        `    ${head}\n    <script id="${PRODUCT_PAGE_DATA_ID}" type="application/json">${serializedPage}</script>\n  </head>`
    );
  return replaceInitialPageContent(html, content);
}

async function findProductPage(id: string): Promise<ProductPageSnapshot> {
  const db = await getDb();
  // 本機沒有設定資料庫時，仍可用內建商品驗證 HTML。
  if (!db && process.env.NODE_ENV === "production")
    throw new Error("Database unavailable");
  const [match] = db
    ? await db
        .select({
          product: getTableColumns(dbProducts),
          inventory: {
            stock: productInventory.stock,
            preorderNote: productInventory.preorderNote,
          },
        })
        .from(dbProducts)
        .leftJoin(
          productInventory,
          eq(productInventory.productId, dbProducts.id)
        )
        .where(eq(dbProducts.id, id))
        .limit(1)
    : [];
  if (!match) {
    const product = findLegacyProduct(id);
    const availability =
      product && product.category !== "custom" && product.category !== "test"
        ? await getProductAvailability(id).catch(error => {
            console.warn("[product page] failed to load availability", error);
            return undefined;
          })
        : undefined;
    return { id, product, availability };
  }

  const row = match.product;
  const now = Date.now();
  if (
    isProductUnpublishDue(row.scheduledUnpublishAt, now) ||
    (!row.active && (!row.scheduledPublishAt || row.scheduledPublishAt.getTime() > now))
  ) {
    return { id, product: null };
  }
  const product = toFrontendProduct(
    row.active ? row : { ...row, active: true, scheduledPublishAt: null }
  );
  if (product.category === "custom" || product.category === "test") return { id, product };
  const hasLimitedInventory = product.isMonthlyLimited ||
    product.purchaseOptions?.some(option => option.stock != null && option.stock >= 0);
  const availability = hasLimitedInventory
    ? await getProductAvailability(id)
    : productAvailability(match.inventory, false);
  return { id, product, availability };
}

export function productPageHandler(
  loadTemplate: (req: Request) => Promise<string>
) {
  return async (req: Request, res: Response) => {
    // 直接請求由 Express 取得路由參數，Vercel rewrite 則以 query 傳入。
    const id = req.params.id ?? req.query.productId;
    if (
      typeof id !== "string" ||
      !id.length ||
      Array.from(id).length > 64 ||
      id.includes("/")
    ) {
      res.status(404).type("text/plain").send("找不到商品");
      return;
    }

    res.set("Cache-Control", "no-store");
    let template: string;
    try {
      template = await loadTemplate(req);
    } catch (error) {
      console.error("[product page] failed to load HTML template", error);
      res.status(503).type("text/plain").send("商品頁暫時無法載入");
      return;
    }

    // The preview UI supplies its own fixture data in the browser.
    if (
      req.query.review === "demo" &&
      (process.env.NODE_ENV === "development" ||
        process.env.VERCEL_ENV === "preview")
    ) {
      // 商品 HTML 共用 API function 的 DENY 標頭；僅示範頁允許同站確認總覽內嵌。
      res.set("X-Frame-Options", "SAMEORIGIN");
      res.set("Content-Security-Policy", "frame-ancestors 'self'");
      res.type("html").send(template);
      return;
    }

    try {
      const snapshot = await findProductPage(id);
      const { product, availability } = snapshot;
      const seo = product
        ? productSeo(product, availability)
        : { ...EMPTY_PRODUCT, path: productPath(id) };
      const noindex = seo.noindex || process.env.VERCEL_ENV === "preview";
      res
        .status(product ? 200 : 404)
        .type("html")
        .send(renderProductPage(template, { ...seo, noindex }, snapshot));
    } catch (error) {
      console.error("[product page] failed to load product", error);
      res.status(503).type("html").send(template);
    }
  };
}
