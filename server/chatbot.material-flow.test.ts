import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./crystalKnowledge", () => ({ searchKnowledge: vi.fn() }));
import { getDb } from "./db";
import { searchKnowledge, type ScoredChunk } from "./crystalKnowledge";
import { chatbotRouter } from "./routers/chatbot";
import { STOCK_STATUS_NOTICE } from "./chatbotAnswerPolicy";

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

function mockPublicAnswer(chunks: ScoredChunk[], reply: string) {
  vi.mocked(getDb).mockResolvedValue(null);
  vi.mocked(searchKnowledge).mockResolvedValue(chunks);
  const prompts: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.system_instruction) prompts.push(body.system_instruction.parts[0].text);
    return new Response(JSON.stringify(url.includes(":embedContent")
      ? { embedding: { values: [1, 0] } }
      : { candidates: [{ content: { parts: [{ text: reply }] }, finishReason: "STOP" }] }), { status: 200 });
  }));
  return { prompts, caller: chatbotRouter.createCaller({ user: null, req: {} as any, res: {} as any }) };
}

describe("material question chat flow", () => {
  it("answers a warranty question without candidates even if product matches rank higher", async () => {
    const { caller, prompts } = mockPublicAnswer([
      { id: "product-d001-moon-secret", question: "月下密語手鍊適合什麼需求？", answer: "月下密語商品說明。", embedText: "", keywords: [], category: "商品推薦", relatedProductIds: ["d001-moon-secret"], score: .9 },
      { id: "faq-warranty", question: "手鍊有保固嗎？", answer: "保固範圍請參閱購物說明，個別維修請與店家確認。", embedText: "", keywords: [], category: "常見問題", score: .85 },
    ], "保固範圍請參閱購物說明，個別維修請與店家確認。\nhttps://goodaytarot.com/shopping-guide");
    const result = await caller.chat({ message: "手鍊有保固嗎？" });
    expect(result.relatedProducts).toEqual([]);
    expect(prompts[0]).not.toContain("【可推薦的相關商品（以下");
    expect(result.retrievedChunks).toContain("手鍊有保固嗎？");
  });
  it("allows selecting one of several shopping candidates and only returns the cited card", async () => {
    const chunks: ScoredChunk[] = ["d001-moon-secret", "d002-honey-realm", "d004-morning-whisper"].map((id, i) => ({ id: `product-${id}`, question: "商品介紹", answer: "商品說明。", embedText: "", keywords: [], category: "商品推薦", relatedProductIds: [id], score: .9 - i * .01 }));
    const { caller, prompts } = mockPublicAnswer(chunks, "可以先看看月下密語手鍊。\nhttps://goodaytarot.com/products/d001-moon-secret");
    const result = await caller.chat({ message: "推薦適合送禮的手鍊" });
    expect(prompts[0]).toContain("供選擇，不必全部推薦");
    expect(prompts[0]).not.toContain("款數、品名、連結須與清單完全一致");
    expect(result.relatedProducts.map(p => p.id)).toEqual(["d001-moon-secret"]);
  });
  it("answers the named product without other cards and removes an unverified shortage claim before logging", async () => {
    const product: ScoredChunk = { id: "product-winter", question: "冬暮花語手鍊適合什麼需求？", category: "商品推薦", answer: "冬暮花語是每月限量商品。", keywords: [], embedText: "", relatedProductIds: ["winter"], score: .73 };
    vi.mocked(searchKnowledge).mockResolvedValue([
      { ...product, id: "product-honey", question: "蜜光之境手鍊適合什麼需求？", answer: "不相關的蜜光介紹", relatedProductIds: ["honey"], score: .78 },
      { ...product, id: "faq-metal-material", question: "金屬是什麼材質呢？", category: "常見問題", answer: "店內金飾為14K包金，銀飾為保色鍍銀。", relatedProductIds: [], score: .92 },
      product,
    ]);
    const save = vi.fn().mockResolvedValue(undefined);
    vi.mocked(getDb).mockResolvedValue({ insert: () => ({ values: save }) } as any);
    const requests: Array<{ url: string; body: any }> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      requests.push({ url, body });
      return new Response(JSON.stringify(url.includes(":embedContent")
        ? { embedding: { values: [1, 0] } }
        : { candidates: [{ content: { parts: [{ text: "目前現貨沒有冬暮花語手鍊。店內金飾為14K包金，銀飾為保色鍍銀。" }] }, finishReason: "STOP" }] }), { status: 200 });
    }));
    const caller = chatbotRouter.createCaller({ user: null, req: {} as any, res: {} as any });
    const question = "冬暮花語手鍊這款 金屬是什麼材質";
    const result = await caller.chat({ message: question, pagePath: "/products/winter", history: [{ role: "user", content: "是什麼材" }, { role: "assistant", content: "推薦蜜光之境手鍊等其他款。" }] });
    expect(requests).toHaveLength(2);
    expect(requests[0].body.content.parts[0].text).toBe(question);
    expect(searchKnowledge).toHaveBeenCalledWith(question, [1, 0], 10, .45, { message: question, pagePath: "/products/winter" });
    const prompt = requests[1].body.system_instruction.parts[0].text;
    expect(prompt).toContain("本次只回答指定商品的材質");
    expect(prompt).toContain("你沒有取得即時庫存");
    expect(prompt).toContain("冬暮花語是每月限量商品");
    expect(prompt).not.toContain("不相關的蜜光介紹");
    expect(prompt).not.toContain("【可推薦的相關商品（以下");
    expect(result.reply).not.toContain("現貨沒有");
    expect(result.reply).toContain("店內金飾為14K包金");
    expect(result.reply).toContain(STOCK_STATUS_NOTICE);
    expect(result.relatedProducts).toEqual([]);
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ answerStatus: "low_confidence", botReply: result.reply }));
  });
});
