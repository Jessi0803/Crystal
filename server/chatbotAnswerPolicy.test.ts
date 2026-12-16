import { describe, expect, it } from "vitest";
import { chatbotConversationPolicy, chatbotIntentMessage, guardChatbotStockClaims, isShoppingQuestion, preferredChatProductIds, productMaterialContext, STOCK_STATUS_NOTICE } from "./chatbotAnswerPolicy";
import type { ScoredChunk } from "./crystalKnowledge";

const winter: ScoredChunk = { id: "product-winter", question: "冬暮花語手鍊適合什麼需求？", answer: "每月限量商品", category: "商品推薦", keywords: ["冬暮花語手鍊"], embedText: "", relatedProductIds: ["winter"], score: .73 };
const honey: ScoredChunk = { ...winter, id: "product-honey", question: "蜜光之境手鍊適合什麼需求？", relatedProductIds: ["honey"], score: .78 };
const metal: ScoredChunk = { ...winter, id: "faq-metal-material", category: "常見問題", question: "金屬是什麼材質呢？", answer: "店內銀飾為保色鍍銀，金飾為14K包金。", relatedProductIds: [], score: .92 };
const unrelated: ScoredChunk = { ...metal, id: "faq-natural-crystal", question: "手鍊是天然水晶嗎？" };

describe("chatbot answer policy", () => {
  it("keeps shopping intent for a budget follow-up but not for a new care question", () => {
    const history = [{ role: "user" as const, content: "推薦適合送禮的手鍊" }, { role: "assistant" as const, content: "預算大約是多少呢？" }];
    expect(isShoppingQuestion(chatbotIntentMessage("2000 以內，淡色系", history))).toBe(true);
    expect(productMaterialContext(chatbotIntentMessage("喜歡銀飾", history), undefined, [honey, metal])).toBeNull();
    expect(chatbotIntentMessage("手鍊有保固嗎？", history)).toBe("手鍊有保固嗎？");
    expect(chatbotIntentMessage("2000 以內", [])).toBe("2000 以內");
  });
  it.each(["手鍊有保固嗎？", "手圍怎麼量？", "你剛推薦的這款金屬是什麼材質？", "不用推薦其他款，我只想問金屬材質", "配送需要多久？"])("does not treat a service follow-up as shopping: %s", question => {
    expect(isShoppingQuestion(question)).toBe(false);
  });
  it.each(["推薦金飾手鍊", "想找不容易過敏的手鍊", "有項鍊嗎？", "我想招財，推薦哪款？"])("recognizes shopping with material preferences: %s", question => {
    expect(isShoppingQuestion(question)).toBe(true);
  });
  it("does not suppress shopping just because a material preference is mentioned", () => {
    expect(productMaterialContext("推薦金飾手鍊", undefined, [honey, metal])).toBeNull();
  });
  it("allows detailed comparisons and concise facts without forcing every product", () => {
    expect(chatbotConversationPolicy("兩種方案有什麼差別？")).toContain("180–350");
    expect(chatbotConversationPolicy("銀飾是什麼材質？")).toContain("60–180");
    expect(chatbotConversationPolicy("推薦手鍊")).toContain("不必把清單全列出");
  });
  it("keeps only the named product and material FAQ despite stronger unrelated recommendations", () => {
    expect(productMaterialContext("冬暮花語手鍊這款 金屬是什麼材質", "/products/winter", [honey, metal, unrelated, winter])).toEqual([metal, winter]);
  });
  it("resolves shortened names and hand-chain spelling before the current page", () => {
    expect(preferredChatProductIds("冬暮花語手鏈的材質？", "/products/honey", [honey, winter])).toEqual(["winter"]);
    expect(preferredChatProductIds("冬暮花語的材質？", "/products/honey", [honey, winter])).toEqual(["winter"]);
  });
  it("uses the product page for an ambiguous material follow-up", () => {
    expect(productMaterialContext("這款金屬是什麼材質？", "/products/winter?review=demo", [honey, winter, metal])).toEqual([winter, metal]);
  });
  it("does not fill an unknown material question with unrelated products", () => {
    expect(productMaterialContext("未知款金屬是什麼材質？", undefined, [honey, metal])).toEqual([metal]);
    expect(productMaterialContext("推薦招財手鍊", undefined, [honey])).toBeNull();
  });
  it.each(["目前現貨沒有冬暮花語手鍊。", "冬暮花語有現貨。", "這款沒有現貨。", "冬暮花語目前是現貨。", "冬暮花語目前沒貨。", "這款目前缺貨。", "已售完。", "庫存還有3件。", "庫存充足。", "推薦現貨手鍊供參考："])("blocks an unverified stock claim: %s", text => {
    expect(guardChatbotStockClaims(text)).toEqual({ reply: STOCK_STATUS_NOTICE, corrected: true });
  });
  it("preserves the material explanation when removing the incident's false stock sentence", () => {
    expect(guardChatbotStockClaims("目前現貨沒有冬暮花語手鍊。店內金飾為14K包金。銀飾為保色鍍銀。")).toEqual({ reply: `店內金飾為14K包金。\n銀飾為保色鍍銀。\n\n${STOCK_STATUS_NOTICE}`, corrected: true });
  });
  it("preserves neutral status guidance, material text and product links", () => {
    const text = `店內銀飾為保色鍍銀。\n${STOCK_STATUS_NOTICE}\nhttps://goodaytarot.com/products/winter`;
    expect(guardChatbotStockClaims(text)).toEqual({ reply: text, corrected: false });
  });
});
