import { describe, expect, it, vi } from "vitest";

// 未連資料庫：沒有任何知識
vi.mock("./db", () => ({ getDb: vi.fn(async () => null) }));
import { buildProductKnowledgeChunk, searchKnowledge, type ScoredChunk } from "./crystalKnowledge";
import { CLEAR_QUARTZ_CHIPS_PRODUCT_ID } from "@shared/const";
import { selectChatbotContext, selectRelatedProductIds } from "./routers/chatbot";

/** 資料庫商品知識的最小形狀（固定問答已不含商品） */
function productChunk(productId: string) {
  return {
    id: `product-${productId}`,
    question: `${productId}適合什麼需求？`,
    answer: "",
    embedText: "",
    keywords: [],
    category: "商品推薦",
    relatedProductIds: [productId],
  };
}

describe("chatbot product recommendations", () => {
  it("does not attach unrelated products to warranty, size or delivery questions", () => {
    const chunks = [{ ...productChunk("d001-moon-secret"), score: .9 }];
    for (const question of ["手鍊有保固嗎？", "手圍怎麼量？", "配送需要多久？"]) {
      expect(selectChatbotContext(question, chunks).productIds).toEqual([]);
    }
  });
  it("limits a shopping answer to three candidates instead of forcing six", () => {
    const chunks = Array.from({ length: 6 }, (_, i) => ({ ...productChunk(`item-${i}`), score: .9 - i * .01 }));
    expect(selectChatbotContext("推薦招財手鍊", chunks).productIds).toEqual(["item-0", "item-1", "item-2"]);
  });
  it("limits bracelet cleansing instructions to the quartz chips even when bracelets score higher", () => {
    const faq = {
      ...productChunk("cleanse"),
      id: "faq-cleanse",
      category: "常見問題",
      relatedProductIds: [],
      score: 0.88,
    };
    const chunks = [
      faq,
      { ...productChunk("d001-moon-secret"), score: 0.73 },
      { ...productChunk("d005-moon-clear-heart"), score: 0.73 },
    ];

    expect(selectChatbotContext("手鍊怎麼淨化？", chunks)).toEqual({
      isCleansingCare: true,
      chunksForAnswer: [faq],
      productIds: [CLEAR_QUARTZ_CHIPS_PRODUCT_ID],
    });
  });

  it.each(["哪款手鍊主打淨化？", "想找主打淨化的手鍊，有推薦哪款嗎？"])(
    "keeps the original selection for bracelet shopping: %s",
    (question) => {
      const chunks = [{ ...productChunk("d001-moon-secret"), score: 0.73 }];
      expect(selectChatbotContext(question, chunks)).toEqual({
        isCleansingCare: false,
        chunksForAnswer: chunks,
        productIds: ["d001-moon-secret"],
      });
    }
  );

  it("merges two relevant recommendation matches without duplicate or excessive cards", () => {
    const chunks = [
      {
        id: "manual-confidence",
        question: "confidence",
        answer: "",
        embedText: "",
        keywords: [],
        category: "商品推薦",
        relatedProductIds: ["d003-venus", "d002-honey-realm", "d001-moon-secret"],
        score: 0.76,
      },
      {
        id: "manual-healing",
        question: "healing",
        answer: "",
        embedText: "",
        keywords: [],
        category: "商品推薦",
        relatedProductIds: ["d001-moon-secret", "d005-moon-clear-heart", "d004-morning-whisper"],
        score: 0.72,
      },
    ] as ScoredChunk[];

    expect(selectRelatedProductIds(chunks)).toEqual([
      "d003-venus",
      "d002-honey-realm",
      "d001-moon-secret",
      "d005-moon-clear-heart",
      "d004-morning-whisper",
    ]);
  });

  it("prefers standalone product matches over broad fixed recommendation groups", () => {
    const chunks = [
      {
        id: "manual-healing",
        question: "healing",
        answer: "",
        embedText: "",
        keywords: [],
        category: "商品推薦",
        relatedProductIds: ["d001-moon-secret", "d005-moon-clear-heart", "d004-morning-whisper"],
        score: 0.8,
      },
      { ...productChunk("prod-1780212635593"), score: 0.68 },
      { ...productChunk("prod-1780213098870"), score: 0.66 },
      {
        id: "manual-confidence",
        question: "confidence",
        answer: "",
        embedText: "",
        keywords: [],
        category: "商品推薦",
        relatedProductIds: ["d003-venus", "d002-honey-realm", "d001-moon-secret"],
        score: 0.64,
      },
    ] as ScoredChunk[];

    expect(selectRelatedProductIds(chunks)).toEqual([
      "prod-1780212635593",
      "prod-1780213098870",
    ]);
  });

  it("keeps the highest-scoring product first even when many products match", () => {
    const chunks = [
      { ...productChunk("d001-moon-secret"), score: 0.75 },
      ...["a", "b", "c", "d", "e", "f"].map((suffix, index) => ({
        ...productChunk(`prod-${suffix}`),
        score: 0.7 - index * 0.01,
      })),
    ] as ScoredChunk[];

    const ids = selectRelatedProductIds(chunks);
    expect(ids).toHaveLength(6);
    expect(ids[0]).toBe("d001-moon-secret");
  });

  it("does not recommend products from weak matches", () => {
    const chunks = [
      {
        id: "manual-confidence",
        question: "confidence",
        answer: "",
        embedText: "",
        keywords: [],
        category: "商品推薦",
        relatedProductIds: ["d003-venus"],
        score: 0.54,
      },
    ] as ScoredChunk[];

    expect(selectRelatedProductIds(chunks)).toEqual([]);
  });

  it("does not return any product when no product knowledge is loaded", async () => {
    const results = await searchKnowledge("限定款有哪些 每月限量手鍊 潛月之境 月下密語", Array(768).fill(1), 10, 0.3);

    expect(results.filter((chunk) => chunk.category === "商品推薦")).toEqual([]);
    expect(selectRelatedProductIds(results)).toEqual([]);
  });

  it("builds searchable recommendation knowledge from an admin product", () => {
    const chunk = buildProductKnowledgeChunk({
      id: "prod-dynamic-protection",
      name: "御光而行",
      subtitle: "每月限量防護手鍊",
      category: "protect",
      categoryLabel: "能量防護",
      categories: ["protect", "healing"],
      categoryLabels: ["能量防護", "療癒系列"],
      price: 1422,
      priceRange: null,
      tags: ["限定款", "防護"],
      description: "",
      story: "",
      benefits: [
        "強力驅除負能量與外界干擾",
        "建立深層保護結界",
        "淨化氣場與空間",
        "提升自信與意志力",
      ],
      suitableFor: [],
      crystalType: "銀曜石・黑碧璽・白水晶・白月光・黑曜石・白幽靈",
      active: true,
      isMonthlyLimited: true,
    });

    expect(chunk).toMatchObject({
      id: "product-prod-dynamic-protection",
      category: "商品推薦",
      relatedProductIds: ["prod-dynamic-protection"],
    });
    expect(chunk.keywords).toEqual(
      expect.arrayContaining(["銀曜石", "黑碧璽", "黑曜石", "強力驅除負能量與外界干擾", "提升自信與意志力"])
    );
    expect(chunk.embedText).toContain("建立深層保護結界");
    expect(chunk.answer).toContain("https://goodaytarot.com/products/prod-dynamic-protection");
  });
});
