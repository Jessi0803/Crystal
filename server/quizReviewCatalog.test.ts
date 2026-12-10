import { describe, expect, it } from "vitest";
import { reviewFixture } from "../client/src/review/fixtures";
import { isQuizBracelet, rankQuizRecommendations } from "../shared/quizRecommendations";
import { PRODUCT_COLOR_SCHEMES } from "../shared/productColors";

describe("測驗 review 商品目錄", () => {
  it("包含現有 31 款手鍊且不重複，新增推薦也能開啟對應商品", () => {
    const products = reviewFixture("product.list");
    expect(products.filter(isQuizBracelet)).toHaveLength(31);
    expect(new Set(products.map((p: any) => p.id)).size).toBe(products.length);
    const product = products.find((p: any) => p.name === "暮光新序手鍊");
    expect(reviewFixture("product.getById", { id: product.id })).toMatchObject({ name: product.name, image: product.image });
  });

  it("招財的六種配色都有對應，暗色能推薦暮光新序而非固定蜜光之境", () => {
    const products = reviewFixture("product.list");
    const stock = reviewFixture("inventory.getBatchAvailability", { productIds: products.map((p: any) => p.id) });
    const availability = new Map<string, { available: boolean }>(stock.map((p: any) => [p.productId, p]));
    for (const color of PRODUCT_COLOR_SCHEMES) {
      const result = rankQuizRecommendations(products, ["wealth", "wealth", color], availability);
      expect(result[0].needScore).toBe(2);
      expect(result[0].colorScore).toBeGreaterThan(0);
    }
    expect(rankQuizRecommendations(products, ["wealth", "wealth", "暗色系"], availability)[0].product.name).toBe("暮光新序手鍊");
  });
});
