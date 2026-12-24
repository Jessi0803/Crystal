import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { adminProcedure, rateLimitedPublicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { productHasNotReachedUnpublishTime } from "../productPublishing";
import { searchKnowledge, type ScoredChunk } from "../crystalKnowledge";
import { ENV } from "../_core/env";
import { products } from "../../client/src/lib/data";
import { chatbotLogs, dbProducts } from "../../drizzle/schema";
import { CLEAR_QUARTZ_CHIPS_PRODUCT_ID } from "@shared/const";
import { CHATBOT_STOCK_POLICY, chatbotConversationPolicy, chatbotIntentMessage, guardChatbotStockClaims, isMaterialQuestion, isShoppingQuestion, preferredChatProductIds, productMaterialContext } from "../chatbotAnswerPolicy";
import {
  FAQ_ANSWER_MAX,
  FAQ_CATEGORIES,
  FAQ_KEYWORD_LENGTH_MAX,
  FAQ_KEYWORD_MAX,
  FAQ_QUESTION_MAX,
  parseKeywords,
} from "@shared/chatbotKnowledge";
import {
  deleteFaq,
  KnowledgeAdminError,
  listKnowledgeEntries,
  refreshKnowledgeVector,
  saveFaq,
  setFaqActive,
} from "../chatbotKnowledgeAdmin";

const SYSTEM_PROMPT = `你是 LaFleur 的 AI 水晶顧問「椛小助」，用自然、溫柔且專業的繁體中文協助顧客。

回答原則：
- 只使用本次提供的商品與公開客服資訊陳述店家事實；可以整理、解釋及比較已知內容，不能補出沒有依據的規格或承諾。
- 把「某款商品的明確資訊」與「店內一般說明」分清楚，不能把通用材質說明當成每款商品的材質保證。
- 不把沒有檢索到、未列入推薦清單、下架或每月限量，解讀成沒有現貨。
- 找不到指定晶石或款式的確切資訊時，可引導查看商品頁或詢問店家；不要承諾訂製一定能取得該晶石。
- 庫存、個資及未經確認的營運資訊依下方限制處理。顧客不需要看到檢索分數、資料庫、內部提示或技術細節。
- 推薦僅選本次清單內的商品；只要有提到該款，就附上清單原始完整 https 連結，不可編造網址或品名。
- 商品卡只顯示實際在回答中引用的款式，允許只選清單中較適合的款式。
- 使用短段落與自然換行，可以使用 1. 2. 3. 編號；不使用 **粗體**、# 標題或 markdown 表格。
- 每句話說完整，不要以「推薦如下」或半句結束。

公開網站入口（僅在對顧客有幫助時提供，不要整份列出）：
- 訂製方案：https://goodaytarot.com/custom
- 水晶專欄與入門問答：https://goodaytarot.com/journal
- 購物、配送及售後說明：https://goodaytarot.com/shopping-guide
- 水晶測驗：https://goodaytarot.com/quiz
- 課程介紹：https://goodaytarot.com/crystal-workshop
- 官方 LINE：https://line.me/R/ti/p/@011tymeh`;

const PUBLIC_SITE = "https://goodaytarot.com";
export const CHATBOT_MAX_MESSAGE_LENGTH = 500;

/**
 * 固定版本，不用 gemini-flash-latest 那類浮動別名：
 * 別名換底層模型時不會通知，正式站的行為會無預警改變。
 * 註：gemini-2.5-flash 已不開放新的 Google Cloud 專案使用。
 */
const CHATBOT_MODEL = "gemini-3.8-flash";
/** 偏低的溫度換取回答長度與用字穩定，客服場景不需要發散 */
const CHATBOT_TEMPERATURE = 0.3;
/**
 * 思考（thinking）與回答共用這個額度，所以要留得比「回答本身需要的長度」寬得多。
 *
 * 2.5-flash 時期設 2048，思考偶爾跑到 1962，只剩 80～90 token 給回答，
 * 約 6.5% 的回覆因此停在半句。換成 3.8-flash 後實測思考落在 1176～3247，
 * 胃口比 2.5 更大，單純換模型而不放寬額度一樣會被截斷。
 *
 * 實測單次 output（思考＋回答）最多 2287，留 8192 約有 3.5 倍餘裕。
 * 這是上限不是預扣，只為實際產生的 token 付費，放寬不會多花錢。
 */
const CHATBOT_MAX_OUTPUT_TOKENS = 8192;

export type ChatbotAnswerStatus = "complete" | "low_confidence" | "knowledge_gap" | "handoff";

const SMALL_TALK_PATTERN = /^(你好|嗨|哈囉|hello|hi|謝謝|感謝|掰掰|再見)[！!。,.，\s]*$/i;
const HUMAN_HANDOFF_PATTERN = /(官方\s*line|聯繫.{0,8}客服|私訊.{0,8}line|洽詢.{0,8}line|透過.{0,8}line)/i;
const EXPLICIT_GAP_PATTERN = /(沒有(?:提供|相關).{0,12}(?:資訊|資料)|無法(?:確認|回答)|不確定|需要.{0,10}(?:客服|店家).{0,8}確認)/i;
const SPECIFIC_FACT_PATTERN = /(珠徑|水晶.{0,6}(?:大小|尺寸)|幾\s*(?:mm|公厘)|最大顆|匯款帳號|優惠碼|折扣碼|庫存數量|到貨日期)/i;
const STRONG_MATCH_SCORE = 0.65;

export function classifyChatbotAnswer(input: {
  question: string;
  reply: string;
  chunks: Array<Pick<ScoredChunk, "id" | "question" | "category" | "score">>;
  usedFallback: boolean;
}): { status: ChatbotAnswerStatus; reason: string; topScore: number | null } {
  const topScore = input.chunks[0]?.score ?? null;
  if (SMALL_TALK_PATTERN.test(input.question.trim())) {
    return { status: "complete", reason: "一般寒暄，不需使用知識庫回答", topScore };
  }

  if (HUMAN_HANDOFF_PATTERN.test(input.reply)) {
    return {
      status: "handoff",
      reason: SPECIFIC_FACT_PATTERN.test(input.question)
        ? "詢問特定規格或營運資料，回答已轉介人工客服"
        : "回答包含明確的 LINE／人工客服轉介",
      topScore,
    };
  }

  if (EXPLICIT_GAP_PATTERN.test(input.reply) || input.usedFallback || topScore === null) {
    return {
      status: "knowledge_gap",
      reason: EXPLICIT_GAP_PATTERN.test(input.reply)
        ? "回答明確表示缺少可確認的資料"
        : "沒有達到可直接回答的知識命中分數",
      topScore,
    };
  }

  const hasStrongFaqMatch = input.chunks.some(
    (chunk) => !chunk.id.startsWith("product-") && chunk.score >= STRONG_MATCH_SCORE
  );
  if (SPECIFIC_FACT_PATTERN.test(input.question) && !hasStrongFaqMatch) {
    return {
      status: "low_confidence",
      reason: "特定規格問題只命中泛用或商品知識，建議人工確認",
      topScore,
    };
  }

  if (topScore < STRONG_MATCH_SCORE) {
    return {
      status: "low_confidence",
      reason: `最高知識命中分數低於 ${STRONG_MATCH_SCORE}`,
      topScore,
    };
  }

  return { status: "complete", reason: "有較高分知識命中，且未使用備援或人工轉介", topScore };
}

/**
 * 回覆被模型截斷時，砍掉結尾未寫完的那一段，寧可少一句也不要留半句。
 * 完整網址結尾視為正常（回答格式本來就允許以商品連結收尾）。
 */
export function trimIncompleteTail(reply: string): string {
  const text = reply.trim();
  if (!text) return "";
  if (/[。！？!?～~：)」】]$/.test(text) || /https?:\/\/\S+$/.test(text)) return text;

  const lines = text.split("\n");
  while (lines.length > 0) {
    const last = lines[lines.length - 1].trim();
    if (last && (/[。！？!?～~：)」】]$/.test(last) || /https?:\/\/\S+$/.test(last))) break;
    lines.pop();
  }
  return lines.join("\n").trim();
}

/** 注入 RAG 時每條知識最多帶這麼多字，控制輸入長度與成本 */
const KNOWLEDGE_CLIP_CHARS = 400;

/**
 * 商品知識的結尾是「價格 …，商品連結：https://…」，但功效說明動輒五、六百字，
 * 單純砍尾巴會連價格和連結一起砍掉（實測 38 個商品條目有 33 個中招），
 * 模型因此看不到連結，只好回「知識庫中沒有商品連結」。
 *
 * 所以改成砍中間：前面留重點，結尾的價格與連結一定帶上。
 */
export function extractPriceAndLinkTail(text: string): string {
  const linkAt = text.lastIndexOf("https://");
  if (linkAt < 0) return "";
  // 讓連結帶著它所屬的那一句（價格）或那一行一起保留
  const priceAt = text.lastIndexOf("價格", linkAt);
  const newlineAt = text.lastIndexOf("\n", linkAt);
  const start = Math.max(priceAt, newlineAt + 1);
  return text.slice(start > 0 ? start : linkAt).trim();
}

/** RAG 注入時截斷過長答案，但一定保住結尾的價格與商品連結 */
export function clipKnowledgeAnswer(text: string, maxChars = KNOWLEDGE_CLIP_CHARS): string {
  const t = text.trim();
  if (t.length <= maxChars) return t;

  const tail = extractPriceAndLinkTail(t);
  if (!tail || tail.length >= maxChars) return `${t.slice(0, maxChars)}…（後略）`;

  // 從額度裡先扣掉結尾要用的長度，總長仍維持在 maxChars 以內
  const head = t.slice(0, Math.max(0, maxChars - tail.length - 6)).trim();
  return `${head}…（中略）${tail}`;
}

/** 對話中可能寫全名或省略「手鍊」後綴，皆視為有引用該品 */
function productCitationAliases(name: string): string[] {
  const n = name.trim();
  const aliases = new Set<string>();
  if (n.length >= 2) aliases.add(n);
  if (n.endsWith("手鍊") && n.length > "手鍊".length + 1) {
    const base = n.slice(0, -2).trim();
    if (base.length >= 2) aliases.add(base);
  }
  return Array.from(aliases);
}

/**
 * 僅保留回覆中實際寫出連結或品名的款式，使商品卡與文字一致（避免截斷在「推薦」卻仍出現卡片）。
 */
function filterRelatedProductsCitedInReply<T extends { id: string; name: string }>(
  reply: string,
  related: T[]
): T[] {
  return related.filter((p) => {
    const abs = `${PUBLIC_SITE}/products/${p.id}`;
    if (reply.includes(abs) || reply.includes(`/products/${p.id}`)) return true;
    for (const alias of productCitationAliases(p.name)) {
      if (reply.includes(alias)) return true;
    }
    return false;
  });
}

async function generateAnswer(
  systemPrompt: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  userMessage: string,
  maxTokens = CHATBOT_MAX_OUTPUT_TOKENS
): Promise<string> {
  const contents = [
    ...history.map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    })),
    { role: "user", parts: [{ text: userMessage }] },
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${CHATBOT_MODEL}:generateContent?key=${ENV.geminiApiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          // 思考與回答共用這個額度，放寬的理由見 CHATBOT_MAX_OUTPUT_TOKENS
          maxOutputTokens: maxTokens,
          // 不設的話用模型預設值，客服場景不需要發散
          temperature: CHATBOT_TEMPERATURE,
        },
      }),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    console.error("[chatbot] generateContent error:", res.status, err);
    throw new Error(`Gemini generateContent failed: ${res.status} – ${err}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) {
    console.warn("[chatbot] promptFeedback blockReason:", data.promptFeedback.blockReason);
  }
  const candidate = data.candidates?.[0];
  if (!candidate) {
    console.warn("[chatbot] empty candidates");
    return "抱歉，目前無法完成回覆，請稍後再試，或透過 LINE 聯繫客服：https://line.me/R/ti/p/@011tymeh";
  }
  const text =
    candidate.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? "";
  if (candidate.finishReason === "MAX_TOKENS" && text.length > 0) {
    console.warn("[chatbot] reply hit maxOutputTokens (truncated):", text.length, "chars");
    // 最後一道保險：即使模型被截斷，也不要把半句話丟給顧客
    return trimIncompleteTail(text) || "抱歉，我現在無法回答，請稍後再試。";
  }
  return text.trim() || "抱歉，我現在無法回答，請稍後再試。";
}

async function embedQuery(text: string): Promise<number[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${ENV.geminiApiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "models/gemini-embedding-001",
        content: { parts: [{ text }] },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini embed failed: ${res.status}`);
  const data = await res.json() as { embedding: { values: number[] } };
  return data.embedding.values;
}

type ChatbotRelatedProduct = {
  id: string;
  name: string;
  price: number;
  image?: string;
  href: string;
};

type RelatedProductForChat = {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  image: string;
};

function uniqueProductIdsFromChunks(chunks: ScoredChunk[]): string[] {
  return Array.from(new Set(chunks.flatMap((chunk) => chunk.relatedProductIds ?? [])));
}

/**
 * 顧客問的是不是「某款沒現貨的晶石」。
 *
 * 原本只要任何一條 -unavailable 命中 0.55 就成立，但中文裡「有綠幽靈嗎」和
 * 「有吊飾嗎」這種同為「有沒有某類商品」的問句相似度本來就高（實測 0.614），
 * 結果問吊飾會被當成問缺貨晶石，三款吊飾全被清掉，模型只好回「店內主要是手鍊」。
 *
 * 改成要求 -unavailable 必須是分數最高的那一條：顧客真的在問那款晶石時它會居首，
 * 問別的主題時則會被更貼題的商品壓過去。
 */
export function isUnavailableCrystalQuestion(
  chunks: Array<{ id: string; score: number }>
): boolean {
  const top = chunks.reduce<{ id: string; score: number } | null>(
    (best, chunk) => (best === null || chunk.score > best.score ? chunk : best),
    null
  );
  return Boolean(top && top.id.endsWith("-unavailable") && top.score >= 0.55);
}

export function selectRelatedProductIds(
  relevantChunks: ScoredChunk[],
  scoreMin = 0.55,
  maxProducts = 6
): string[] {
  const matchingChunks = relevantChunks
    .filter(
      (chunk) =>
        chunk.category === "商品推薦" &&
        (chunk.relatedProductIds?.length ?? 0) > 0 &&
        chunk.score >= scoreMin
    )
    .sort((a, b) => b.score - a.score);

  const standaloneProductChunks = matchingChunks.filter((chunk) => chunk.id.startsWith("product-"));
  const fallbackRecommendationChunks = matchingChunks.filter((chunk) => !chunk.id.startsWith("product-"));
  const standaloneProductIds = uniqueProductIdsFromChunks(standaloneProductChunks);
  if (standaloneProductIds.length >= 2) {
    // 依分數排序，顧客點名的商品分數最高，不會被其他商品擠出上限
    return standaloneProductIds.slice(0, maxProducts);
  }

  return uniqueProductIdsFromChunks([...standaloneProductChunks, ...fallbackRecommendationChunks.slice(0, 2)])
    .slice(0, maxProducts);
}

const CLEANSING_PATTERN = /淨化|凈化|净化|消磁/;
const BRACELET_PATTERN = /手[鍊鏈链]|手串/;
const CLEANSING_METHOD_PATTERN = /怎麼|怎么|如何|怎樣|怎样|方法|步驟|多久|多常|頻率|需要.{0,6}嗎|要不要/;
const BRACELET_SHOPPING_PATTERN = /哪(?:一)?[款條条種种個个]|哪些|(?:推薦|想買|想找|想選|購買).{0,16}(?:手[鍊鏈链]|手串)|(?:手[鍊鏈链]|手串).{0,8}(?:推薦|主打)|有.{0,10}(?:淨化|消磁).{0,10}(?:手[鍊鏈链]|手串).{0,3}[嗎吗]/;

export function selectChatbotContext(question: string, chunks: ScoredChunk[], pagePath?: string) {
  const isCleansingCare =
    BRACELET_PATTERN.test(question) &&
    CLEANSING_PATTERN.test(question) &&
    CLEANSING_METHOD_PATTERN.test(question) &&
    !BRACELET_SHOPPING_PATTERN.test(question);

  if (isCleansingCare) {
    return {
      isCleansingCare,
      chunksForAnswer: chunks.filter((chunk) => chunk.category === "常見問題" && !chunk.id.startsWith("product-")),
      productIds: [CLEAR_QUARTZ_CHIPS_PRODUCT_ID],
    };
  }

  const unavailable = isUnavailableCrystalQuestion(chunks);
  const shopping = isShoppingQuestion(question);
  const preferred = preferredChatProductIds(question, pagePath, chunks);
  return {
    isCleansingCare,
    chunksForAnswer: unavailable
      ? chunks.filter((chunk) => chunk.id.endsWith("-unavailable") || chunk.category !== "商品推薦")
      : shopping ? chunks : chunks.filter(chunk => !chunk.id.startsWith("product-") || chunk.relatedProductIds?.some(id => preferred.includes(id))),
    productIds: unavailable || !shopping ? [] : selectRelatedProductIds(chunks, 0.55, 3),
  };
}

function normalizeProductImageUrl(url: string) {
  const trimmed = url.trim();
  if (!trimmed.includes("drive.google.com")) return trimmed;
  const fileMatch = trimmed.match(/\/file\/d\/([^/?#]+)/);
  const idMatch = trimmed.match(/[?&]id=([^&#]+)/);
  const id = fileMatch?.[1] ?? idMatch?.[1];
  return id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600` : trimmed;
}

export async function loadRelatedProducts(productIds: string[]): Promise<RelatedProductForChat[]> {
  if (productIds.length === 0) return [];

  const byId = new Map<string, RelatedProductForChat>();
  const db = await getDb();
  // 只有資料庫無法使用時才改用前端內建的商品資料；否則已下架的商品會被備援資料重新顯示
  let useStaticCatalog = !db;

  if (db) {
    try {
      const rows = await db
        .select({
          id: dbProducts.id,
          name: dbProducts.name,
          subtitle: dbProducts.subtitle,
          price: dbProducts.price,
          image: dbProducts.image,
        })
        .from(dbProducts)
        .where(and(
          inArray(dbProducts.id, productIds),
          eq(dbProducts.active, true),
          productHasNotReachedUnpublishTime,
          sql`${dbProducts.category} != 'test'`
        ));

      for (const row of rows) {
        byId.set(row.id, {
          id: row.id,
          name: row.name,
          subtitle: row.subtitle ?? "",
          price: row.price,
          image: normalizeProductImageUrl(row.image),
        });
      }
    } catch (error) {
      console.warn("[chatbot] failed to load related products from DB:", error);
      useStaticCatalog = true;
    }
  }

  for (const id of useStaticCatalog ? productIds : []) {
    if (byId.has(id)) continue;
    const product = products.find((p) => p.id === id && p.category !== "test");
    if (!product) continue;
    byId.set(id, {
      id: product.id,
      name: product.name,
      subtitle: product.subtitle,
      price: product.price,
      image: normalizeProductImageUrl(product.image),
    });
  }

  return productIds.map((id) => byId.get(id)).filter((p): p is RelatedProductForChat => Boolean(p));
}

async function saveChatbotLog(params: {
  sessionId: string;
  userId?: number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerQuestion: string;
  botReply: string;
  relatedProducts: ChatbotRelatedProduct[];
  retrievedQuestions: string[];
  retrievedKnowledge: Array<{ id: string; question: string; category: string; score: number }>;
  answerStatus: ChatbotAnswerStatus;
  answerStatusReason: string;
  topKnowledgeScore: number | null;
  usedFallback: boolean;
  pagePath?: string | null;
}) {
  const db = await getDb();
  if (!db) return;

  try {
    await db.insert(chatbotLogs).values({
      sessionId: params.sessionId.slice(0, 64),
      userId: params.userId ?? null,
      customerName: params.customerName?.slice(0, 100) ?? null,
      customerEmail: params.customerEmail?.slice(0, 320) ?? null,
      customerQuestion: params.customerQuestion,
      botReply: params.botReply,
      relatedProducts: params.relatedProducts,
      retrievedQuestions: params.retrievedQuestions,
      retrievedKnowledge: params.retrievedKnowledge,
      answerStatus: params.answerStatus,
      answerStatusReason: params.answerStatusReason.slice(0, 255),
      topKnowledgeScore: params.topKnowledgeScore,
      usedFallback: params.usedFallback,
      pagePath: params.pagePath?.slice(0, 255) ?? null,
    });
  } catch (error) {
    console.warn("[chatbot] failed to save log:", error);
  }
}

const faqInputSchema = z.object({
  question: z.string().trim().min(1, "請輸入問題").max(FAQ_QUESTION_MAX, `問題最多 ${FAQ_QUESTION_MAX} 字`),
  answer: z.string().trim().min(1, "請輸入回答").max(FAQ_ANSWER_MAX, `回答最多 ${FAQ_ANSWER_MAX} 字`),
  keywords: z
    .array(z.string())
    .transform((keywords) => parseKeywords(keywords))
    .pipe(
      z
        .array(z.string().max(FAQ_KEYWORD_LENGTH_MAX, `每個關鍵字最多 ${FAQ_KEYWORD_LENGTH_MAX} 字`))
        .max(FAQ_KEYWORD_MAX, `關鍵字最多 ${FAQ_KEYWORD_MAX} 個`)
    ),
  category: z.enum(FAQ_CATEGORIES),
  active: z.boolean(),
});

async function withKnowledgeErrors<T>(run: () => Promise<T>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof KnowledgeAdminError) {
      throw new TRPCError({ code: error.code === "NOT_FOUND" ? "NOT_FOUND" : "BAD_REQUEST", message: error.message });
    }
    throw error;
  }
}

export const chatbotRouter = router({
  chat: rateLimitedPublicProcedure({ scope: "chatbot", limit: 20, windowMs: 5 * 60_000 })
    .input(
      z.object({
        message: z.string().min(1).max(CHATBOT_MAX_MESSAGE_LENGTH),
        sessionId: z.string().min(1).max(64).optional(),
        pagePath: z.string().max(255).optional(),
        history: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string().max(CHATBOT_MAX_MESSAGE_LENGTH * 2),
            })
          )
          .max(10)
          .default([]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const sessionId = input.sessionId || `server-${Date.now()}`;
      const baseLog = {
        sessionId,
        userId: ctx.user?.id ?? null,
        customerName: ctx.user?.name ?? null,
        customerEmail: ctx.user?.email ?? null,
        customerQuestion: input.message,
        pagePath: input.pagePath ?? null,
      };

      // 檢索只參考顧客前文，避免 AI 上一輪推薦的品名反覆加分。材質問題只查本次提問。
      const lastTurn = isMaterialQuestion(input.message) ? "" : input.history.filter(h => h.role === "user").slice(-1).map(h => h.content).join(" ");
      const queryText = lastTurn ? `${lastTurn} ${input.message}` : input.message;
      let queryVector: number[];
      try {
        queryVector = await embedQuery(queryText);
      } catch (e) {
        console.error("[chatbot] embed error:", e);
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "AI 客服暫時無法使用，請稍後再試，或透過 LINE 聯繫客服",
          cause: e,
        });
      }

      // 2. RAG 檢索
      const relevantChunks = await searchKnowledge(queryText, queryVector, 10, 0.45, { message: input.message, pagePath: input.pagePath });
      const intentMessage = chatbotIntentMessage(input.message, input.history);
      const materialChunks = productMaterialContext(intentMessage, input.pagePath, relevantChunks);
      const { isCleansingCare, chunksForAnswer, productIds } = materialChunks !== null
        ? { isCleansingCare: false, chunksForAnswer: materialChunks, productIds: [] as string[] }
        : selectChatbotContext(intentMessage, relevantChunks, input.pagePath);

      // 3. 載入本次可推薦的商品。
      const relatedProducts = await loadRelatedProducts(productIds);

      // 4. 組建 RAG 上下文
      let ragContext = "";
      if (chunksForAnswer.length > 0) {
        ragContext =
          "\n\n【相關常見問題】\n" +
          chunksForAnswer
            .map((c) => {
              const answer = isCleansingCare
                ? c.answer.replace(/https?:\/\/[^\s/]+\/products\/[^\s，。！？、)）]+/g, "")
                : c.answer;
              return `Q: ${c.question}\nA: ${clipKnowledgeAnswer(guardChatbotStockClaims(answer).reply)}`;
            })
            .join("\n\n");
      }

      if (relatedProducts.length > 0) {
        const n = relatedProducts.length;
        ragContext +=
          `\n\n【可推薦的相關商品（以下 ${n} 款供選擇，不必全部推薦；只在回答中引用的品名或完整商品 https 連結才會顯示商品卡；推薦不可超出此清單）】\n` +
          relatedProducts
            .map(
              (p, i) =>
                `${i + 1}. ${p.name}（NT$${p.price}）\n   簡述：${p.subtitle}\n   連結（選用此款時逐字使用）：${PUBLIC_SITE}/products/${p.id}`
            )
            .join("\n\n");
      }

      if (isCleansingCare) {
        ragContext +=
          "\n\n【本次回答順序】先說明手鍊的淨化方法。白水晶碎石若能補充這次的保養建議，可以簡短提供連結，不必強行推銷。" +
          "清單若沒有商品，只回答淨化方法。即使先前聊過其他商品，本次也不要推薦其他商品或訂製服務。";
      }

      // 當沒有撈到任何相關結果時，補入訂製服務資訊作為備援
      const usedFallback = materialChunks === null && !isCleansingCare && !chunksForAnswer.some((c) => c.score >= 0.5);
      if (usedFallback) {
        ragContext +=
          "\n\n【資訊不足時】先回答有依據的部分；若顧客在選購且偏好不明，可先追問一個關鍵問題。" +
          "若需要特定規格、政策或訂單處理而無法確認，請提供對應網站入口或官方 LINE。" +
          "只有顧客在找設計與搭配時，才可將訂製方案作為可討論的方向，不保證材料、效果或完成日期。";
      }

      // 5. 呼叫 Gemini 生成回答。高優先規則不受舊問答或歷史缺貨說法覆蓋。
      const materialPolicy = materialChunks !== null
        ? "\n【本次只回答指定商品的材質，優先於推薦規則】\n先針對本次點名或目前商品頁的款式回答材質。不推薦其他款、不列其他商品連結。若只有店內一般金銀飾材質說明，須標明是一般說明，不能推論該款一定使用哪種金屬；特定配件無法確認時引導店家確認。不要評論庫存。"
        : "";
      const generatedReply = await generateAnswer(
        SYSTEM_PROMPT + ragContext + chatbotConversationPolicy(input.message) + CHATBOT_STOCK_POLICY + materialPolicy,
        input.history.slice(-10),
        input.message
      );

      const stockGuard = guardChatbotStockClaims(generatedReply);
      const reply = stockGuard.reply;
      const productsForClient = filterRelatedProductsCitedInReply(reply, relatedProducts);
      // 允許選擇部分候選款，商品卡仍只顯示回答實際引用的款式。

      const responseProducts = productsForClient.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        href: `/products/${p.id}`,
      }));
      const retrievedQuestions = chunksForAnswer.map((c) => c.question);
      const retrievedKnowledge = chunksForAnswer.map((chunk) => ({
        id: chunk.id,
        question: chunk.question,
        category: chunk.category,
        score: Number(chunk.score.toFixed(4)),
      }));
      const answerAssessment = stockGuard.corrected
        ? { status: "low_confidence" as const, reason: "模型產生未核實的供應狀態，已移除並改為商品頁確認提示", topScore: chunksForAnswer[0]?.score ?? null }
        : classifyChatbotAnswer({
        question: input.message,
        reply,
        chunks: chunksForAnswer,
        usedFallback,
      });

      await saveChatbotLog({
        ...baseLog,
        botReply: reply,
        relatedProducts: responseProducts,
        retrievedQuestions,
        retrievedKnowledge,
        answerStatus: answerAssessment.status,
        answerStatusReason: answerAssessment.reason,
        topKnowledgeScore: answerAssessment.topScore === null
          ? null
          : Number(answerAssessment.topScore.toFixed(4)),
        usedFallback,
      });

      return {
        reply,
        relatedProducts: productsForClient.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          image: p.image,
          href: `/products/${p.id}`,
        })),
        retrievedChunks: retrievedQuestions,
      };
    }),

  listLogs: adminProcedure
    .input(
      z.object({
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
        search: z.string().max(100).optional(),
        answerStatus: z.enum(["complete", "low_confidence", "knowledge_gap", "handoff", "unclassified"]).optional(),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      }

      const conditions = [];
      const search = input.search?.trim();
      if (search) {
        const term = `%${search}%`;
        conditions.push(
          or(
            sql`${chatbotLogs.customerQuestion} LIKE ${term}`,
            sql`${chatbotLogs.botReply} LIKE ${term}`,
            sql`${chatbotLogs.customerEmail} LIKE ${term}`,
            sql`${chatbotLogs.customerName} LIKE ${term}`,
            sql`CAST(${chatbotLogs.relatedProducts} AS CHAR) LIKE ${term}`,
            sql`CAST(${chatbotLogs.retrievedQuestions} AS CHAR) LIKE ${term}`
          )
        );
      }
      if (input.answerStatus === "unclassified") {
        conditions.push(isNull(chatbotLogs.answerStatus));
      } else if (input.answerStatus) {
        conditions.push(eq(chatbotLogs.answerStatus, input.answerStatus));
      }

      const where = conditions.length > 0 ? and(...conditions) : undefined;
      const rowsQuery = db
        .select()
        .from(chatbotLogs)
        .orderBy(desc(chatbotLogs.createdAt))
        .limit(input.limit)
        .offset(input.offset);
      const countQuery = db
        .select({ count: sql<number>`CAST(COUNT(*) AS SIGNED)` })
        .from(chatbotLogs);

      const [items, countRows] = await Promise.all([
        where ? rowsQuery.where(where) : rowsQuery,
        where ? countQuery.where(where) : countQuery,
      ]);

      return {
        items,
        total: Number(countRows[0]?.count ?? 0),
      };
    }),

  deleteLogs: adminProcedure
    .input(
      z.object({
        ids: z.array(z.number().int().positive()).min(1).max(100),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      }

      const ids = Array.from(new Set(input.ids));
      await db.delete(chatbotLogs).where(inArray(chatbotLogs.id, ids));
      return { success: true, deletedCount: ids.length };
    }),
  // ─── 後台知識庫管理 ─────────────────────────────────────────────────────────
  knowledgeList: adminProcedure.query(() => listKnowledgeEntries()),

  knowledgeSave: adminProcedure
    .input(faqInputSchema.extend({ id: z.string().max(128).optional() }))
    .mutation(({ input }) => withKnowledgeErrors(() => saveFaq(input))),

  knowledgeSetActive: adminProcedure
    .input(z.object({ id: z.string().max(128), active: z.boolean() }))
    .mutation(({ input }) => withKnowledgeErrors(() => setFaqActive(input.id, input.active))),

  knowledgeDelete: adminProcedure
    .input(z.object({ id: z.string().max(128) }))
    .mutation(({ input }) => withKnowledgeErrors(() => deleteFaq(input.id))),

  knowledgeRefreshVector: adminProcedure
    .input(z.object({ id: z.string().max(128) }))
    .mutation(({ input }) => withKnowledgeErrors(() => refreshKnowledgeVector(input.id))),

  /** 模擬顧客提問，顯示 AI 會讀到哪些知識與分數（不產生回答、不寫入紀錄） */
  knowledgeTestSearch: adminProcedure
    .input(z.object({ question: z.string().trim().min(1).max(CHATBOT_MAX_MESSAGE_LENGTH) }))
    .mutation(async ({ input }) => {
      let vector: number[];
      try {
        vector = await embedQuery(input.question);
      } catch (error) {
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "暫時無法產生向量，請稍後再試", cause: error });
      }
      const chunks = await searchKnowledge(input.question, vector, 10, 0.45);
      const { isCleansingCare, chunksForAnswer, productIds } = selectChatbotContext(input.question, chunks);
      const products = await loadRelatedProducts(productIds);
      return {
        results: chunksForAnswer.map((chunk) => ({
          id: chunk.id,
          question: chunk.question,
          category: chunk.category,
          score: Math.round(chunk.score * 100) / 100,
        })),
        products: products.map((product) => ({ id: product.id, name: product.name })),
        usesFallback: !isCleansingCare && !chunksForAnswer.some((chunk) => chunk.score >= 0.5),
      };
    }),
});
