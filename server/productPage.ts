import { eq } from "drizzle-orm";
import type { Request, Response } from "express";
import { products } from "../client/src/lib/data";
import { productPath, productSeo } from "../client/src/lib/productSeo";
import { dbProducts } from "../drizzle/schema";
import { SITE_ORIGIN } from "../shared/site";
import { getDb } from "./db";
import { getProductAvailability } from "./inventoryDb";

const EMPTY_PRODUCT = {
  title: "找不到商品｜椛 LAFLEUR",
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
  seo: ReturnType<typeof productSeo>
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
  const content = `<main class="mx-auto max-w-5xl px-6 py-8">
    <p><a href="/products">所有商品</a></p>
    <h1>${escapeHtml(seo.name)}</h1>
    <p>${escapeHtml(seo.description)}</p>
    ${seo.price ? `<p>NT$ ${seo.price.toLocaleString("zh-TW")}</p>` : ""}
  </main>`;

  const defaultMetadata =
    /<title>[^]*?<\/title>|<meta (?:name="description"|property="og:[^"]+")[^>]*>/g;
  const defaultHead = (template.match(defaultMetadata) ?? []).join("\n");
  return template
    .replace(defaultMetadata, "")
    .replace(
      "</head>",
      () =>
        `    ${head}\n    <template data-product-default-head>${defaultHead}</template>\n  </head>`
    )
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}

async function findProduct(id: string) {
  const db = await getDb();
  // 本機沒有設定資料庫時，仍可用內建商品驗證 HTML。
  if (!db && process.env.NODE_ENV === "production")
    throw new Error("Database unavailable");
  const [row] = db
    ? await db.select().from(dbProducts).where(eq(dbProducts.id, id)).limit(1)
    : [];
  if (!row) return products.find(product => product.id === id);
  if (
    row.active ||
    (row.scheduledPublishAt && row.scheduledPublishAt <= new Date())
  )
    return row;
  return undefined;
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

    try {
      const product = await findProduct(id);
      const availability =
        product && product.category !== "custom" && product.category !== "test"
          ? await getProductAvailability(id).catch(error => {
              // Product content can still be served while inventory is unavailable.
              console.warn("[product page] failed to load availability", error);
              return undefined;
            })
          : undefined;
      const seo = product
        ? productSeo(product, availability)
        : { ...EMPTY_PRODUCT, path: productPath(id) };
      const noindex = seo.noindex || process.env.VERCEL_ENV === "preview";
      res
        .status(product ? 200 : 404)
        .type("html")
        .send(renderProductPage(template, { ...seo, noindex }));
    } catch (error) {
      console.error("[product page] failed to load product", error);
      res.status(503).type("html").send(template);
    }
  };
}
