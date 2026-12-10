import { describe, expect, it } from "vitest";
import { quizQuestions } from "../client/src/lib/data";
import { PRODUCT_COLOR_SCHEMES } from "../shared/productColors";
import { quizMatchExplanation, rankQuizRecommendations } from "../shared/quizRecommendations";

function bracelet(id: string, categories: string[], color = "", secondaryColor: string | null = null) {
  return { id, name: `${id}手鍊`, category: categories[0], categories, color, secondaryColor, inStock: true };
}

describe("需求與色系分開判斷的測驗推薦", () => {
  it("第三題與後台共用六種色系", () => {
    expect(quizQuestions[2].options.map(option => option.value)).toEqual(PRODUCT_COLOR_SCHEMES);
  });

  it("招財＋暗色推薦招財暗色款，不會改成防護黑色款", () => {
    const result = rankQuizRecommendations([
      bracelet("防護黑", ["protect"], "暗色系"),
      bracelet("招財暖", ["wealth"], "暖色系"),
      bracelet("暮光新序", ["wealth", "protect"], "暗色系", "暖色系"),
    ], ["wealth", "wealth", "暗色系"]);
    expect(result[0].product.id).toBe("暮光新序");
    expect(result.some(match => match.product.id === "防護黑")).toBe(false);
  });

  it("前兩題需求優先，沒有符合色系時明確說明", () => {
    const result = rankQuizRecommendations([
      bracelet("僅招財", ["wealth"], "暗色系"),
      bracelet("感情招財", ["love", "wealth"], "暖色系"),
    ], ["love", "wealth", "暗色系"]);
    expect(result[0].product.id).toBe("感情招財");
    expect(quizMatchExplanation(result[0])).toContain("配色與你偏好的暗色系不同");
    expect(quizMatchExplanation(result[1])).toContain("另一項期待尚未完全對應");
  });

  it("相同需求符合度時，主色系優於次色系、其次是未符合或未設定", () => {
    const result = rankQuizRecommendations([
      bracelet("未設定", ["healing"]),
      bracelet("次色", ["healing"], "淡色系", "藍色系"),
      bracelet("主色", ["healing"], "藍色系"),
    ], ["healing", "healing", "藍色系"]);
    expect(result.map(match => match.product.id)).toEqual(["主色", "次色", "未設定"]);
    expect(quizMatchExplanation(result[1])).toContain("作為點綴");
    expect(result[2].colorScore).toBe(0);
  });

  it("平手時先比較第二題期待，再沿用商品排序", () => {
    const source = [bracelet("第一題", ["love"]), bracelet("第二題甲", ["wealth"]), bracelet("第二題乙", ["wealth"])];
    expect(rankQuizRecommendations(source, ["love", "wealth", "淡色系"]).map(match => match.product.id)).toEqual(["第二題甲", "第二題乙", "第一題"]);
    expect(source[0].id).toBe("第一題");
  });

  it("相同需求及色系下優先分類較聚焦的款式，避免全分類商品總是排前面", () => {
    const result = rankQuizRecommendations([
      bracelet("全分類款", ["wealth", "love", "protect", "healing"], "暖色系"),
      bracelet("聚焦招財款", ["wealth"], "暖色系"),
    ], ["wealth", "wealth", "暖色系"]);
    expect(result[0].product.id).toBe("聚焦招財款");
    expect(result[1].product.id).toBe("全分類款");
  });

  it("排除下架、非手鍊、客製、售完與庫存未確認商品，保留可預購商品", () => {
    const products = [
      { ...bracelet("下架", ["healing"]), inStock: false },
      { ...bracelet("吊飾", ["healing"]), name: "水晶吊飾" },
      bracelet("客製", ["custom"]),
      bracelet("售完", ["healing"]),
      bracelet("未知庫存", ["healing"]),
      bracelet("預購", ["healing"]),
    ];
    const available = new Map([["售完", { available: false }], ["預購", { available: true }]]);
    expect(rankQuizRecommendations(products, ["healing", "healing", "淡色系"], available).map(match => match.product.id)).toEqual(["預購"]);
  });

  it("識別既有 protect 分類，無對應需求或答案不完整時回空結果", () => {
    const products = [bracelet("防護", ["protect"]), bracelet("療癒", ["healing"])];
    expect(rankQuizRecommendations(products, ["protection", "protection", "灰白黑色系"])[0].product.id).toBe("防護");
    expect(rankQuizRecommendations(products, ["love", "love", "暗色系"])).toEqual([]);
    expect(rankQuizRecommendations(products, ["love"])).toEqual([]);
  });
});
