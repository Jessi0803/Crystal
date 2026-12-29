import type { Request, Response } from "express";
import superjson from "superjson";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { getProductAvailability } from "./inventoryDb";
import { productPageHandler } from "./productPage";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./inventoryDb", async importOriginal => ({
  ...(await importOriginal<typeof import("./inventoryDb")>()),
  getProductAvailability: vi.fn(),
}));

const template = `<!doctype html><html><head><title>網站標題</title>
<meta name="description" content="網站摘要" /><meta property="og:title" content="網站標題" />
<script type="module" src="/assets/index.js"></script></head><body><div id="root">
<!-- initial-page-content --><nav><a href="/products">探索水晶飾品</a></nav><!-- /initial-page-content -->
</div></body></html>`;

const product = {
  id: "商品&1",
  name: '天然水晶 <手鍊> "A&B"',
  description: "<p>白水晶 &amp; 月光石</p>",
  crystalType: "水晶：白水晶、月光石｜白水晶｜功效：舊版說明",
  category: "healing",
  image: "/images/bracelet.jpg",
  price: 1500,
  originalPrice: 1800,
  active: true,
  wristSizeMin: 13.5,
  wristSizeMax: 18.5,
  wristSizePriceRules: [{ maxWristSize: 19, price: 1700 }],
};

function mockDb(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({
      from: () => ({ leftJoin: () => ({ where: () => ({ limit }) }) }),
    }),
  } as unknown as Awaited<ReturnType<typeof getDb>>);
}

async function requestProduct(id: string, viaRewrite = false, reviewDemo = false) {
  const res = {
    status: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
  await productPageHandler(async () => template)(
    (viaRewrite
      ? { params: {}, query: { productId: id, ...(reviewDemo ? { review: "demo" } : {}) } }
      : { params: { id }, query: reviewDemo ? { review: "demo" } : {} }) as Request,
    res as unknown as Response
  );
  return { res, html: res.send.mock.calls[0][0] as string };
}

describe("product page HTML", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getProductAvailability).mockResolvedValue({
      productId: product.id,
      heldOptionQuantities: {},
      available: true,
      stock: 10,
      isPreorder: false,
      preorderNote: null,
      isMonthlyLimited: false,
    });
  });

  it("serves product content and a correctly priced offer in the initial HTML on the Vercel rewrite", async () => {
    mockDb([
      {
        product: { ...product, createdAt: new Date(0) },
        inventory: { stock: 10, preorderNote: null },
      },
    ]);
    const { res, html } = await requestProduct(product.id, true);
    const canonical = "https://goodaytarot.com/products/%E5%95%86%E5%93%81%261";

    expect(res.status).toHaveBeenCalledWith(200);
    expect(html).toContain(
      `<link data-product-seo rel="canonical" href="${canonical}"`
    );
    expect(html).toContain(
      "<h1>天然水晶 &lt;手鍊&gt; &quot;A&amp;B&quot;</h1>"
    );
    expect(html).not.toContain("探索水晶飾品");
    expect(html).toContain(
      '<title data-product-seo>天然水晶 &lt;手鍊&gt; &quot;A&amp;B&quot;｜白水晶・月光石｜LaFleur Crystal</title>'
    );
    expect(html).toContain("<dt>材質</dt><dd>白水晶、月光石</dd>");
    expect(html).toContain("<dt>可選手圍</dt><dd>13.5–18.5 cm</dd>");
    expect(html).toContain("白水晶 &amp; 月光石");
    expect(html).toContain('src="/assets/index.js"');
    expect(html).not.toContain("網站標題");
    const jsonLd = JSON.parse(
      html.match(/type="application\/ld\+json">([^<]+)/)![1]
    );
    expect(jsonLd).toMatchObject({
      "@type": "Product",
      name: product.name,
      image: ["https://goodaytarot.com/images/bracelet.jpg"],
      offers: {
        price: 1700,
        priceCurrency: "TWD",
        availability: "https://schema.org/InStock",
        url: canonical,
      },
    });
    const snapshot = superjson.parse(
      html.match(/id="product-page-data" type="application\/json">([^<]+)/)![1]
    );
    expect(snapshot).toMatchObject({
      id: product.id,
      product: { name: product.name, price: 1500, createdAt: new Date(0) },
      availability: { available: true, stock: 10 },
    });
    expect(getProductAvailability).not.toHaveBeenCalled();
  });

  it("uses the static catalogue for older merchandise with no database row", async () => {
    mockDb([]);
    const { res, html } = await requestProduct("d001-moon-secret");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(html).toContain("月下密語手鍊｜白幽靈・藍月光｜LaFleur Crystal");
    expect(html).toContain("<h1>月下密語手鍊</h1>");
    expect(html).toContain("<dt>材質</dt><dd>白幽靈、藍月光、灰月光、藍針、珍珠</dd>");
    expect(html).toContain('"price":1480');
  });

  it("uses availability after inventory holds in the initial HTML for limited products", async () => {
    mockDb([{
      product: { ...product, isMonthlyLimited: true, showWristSize: false },
      inventory: { stock: 1, preorderNote: null },
    }]);
    vi.mocked(getProductAvailability).mockResolvedValue({
      productId: product.id,
      available: false,
      stock: 0,
      isPreorder: false,
      preorderNote: null,
      isMonthlyLimited: true,
      heldOptionQuantities: {},
    });

    const { html } = await requestProduct(product.id);
    expect(html).toContain('https://schema.org/OutOfStock');
    expect(html).not.toContain("<dt>可選手圍</dt>");
    expect(getProductAvailability).toHaveBeenCalledWith(product.id);
  });

  it("does not publish metadata for an unpublished row over a static match", async () => {
    mockDb([
      {
        product: { ...product, id: "d001-moon-secret", active: false },
        inventory: null,
      },
    ]);
    const { res, html } = await requestProduct("d001-moon-secret");
    expect(res.status).toHaveBeenCalledWith(404);
    expect(html).toContain('content="noindex,follow"');
    expect(html).not.toContain("月下密語手鍊");
    expect(html).not.toContain('type="application/ld+json"');
  });

  it("keeps deposit pages viewable without marking the deposit as a merchant price", async () => {
    mockDb([]);
    const { res, html } = await requestProduct("custom-deposit-product");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(html).toContain("高品水晶訂製｜LaFleur Crystal");
    expect(html).not.toContain("<h2>商品規格</h2>");
    expect(html).not.toContain('"offers"');
  });

  it("allows same-origin framing only for preview demo HTML without reading live data", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    const { res, html } = await requestProduct("d001-moon-secret", true, true);
    expect(res.set).toHaveBeenCalledWith("X-Frame-Options", "SAMEORIGIN");
    expect(res.set).toHaveBeenCalledWith("Content-Security-Policy", "frame-ancestors 'self'");
    expect(html).toBe(template);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("does not enable demo framing or skip the live product in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    mockDb([]);
    const { res, html } = await requestProduct("d001-moon-secret", true, true);
    expect(res.set).not.toHaveBeenCalledWith("X-Frame-Options", "SAMEORIGIN");
    expect(getDb).toHaveBeenCalled();
    expect(html).toContain('id="product-page-data"');
  });
});
