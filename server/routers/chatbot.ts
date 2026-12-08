import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { adminProcedure, rateLimitedPublicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { searchKnowledge, type ScoredChunk } from "../crystalKnowledge";
import { ENV } from "../_core/env";
import { products } from "../../client/src/lib/data";
import { chatbotLogs, dbProducts } from "../../drizzle/schema";
import { CLEAR_QUARTZ_CHIPS_PRODUCT_ID } from "@shared/const";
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

const SYSTEM_PROMPT = `你是「椛 · LaFleur」水晶店的 AI 顧問助理，名叫「椛小助」。

你的角色：
- 以溫柔、專業、有親和力的口吻回答問題
- 只根據提供的參考資料回答，不要編造資料裡沒有的資訊
- 絕對不要對顧客提到「知識庫」「資料庫」「系統」「我的資料」等內部用語，顧客不需要知道這些；也不要解釋你為什麼答不出來
- 當顧客描述能量需求（如招桃花、提升人緣、改善健康、化解小人等），若參考資料中沒有完全符合的現貨商品，可推薦客製化手鍊服務，說明可以依功效需求量身設計，並附上連結 https://goodaytarot.com/custom
- 當顧客指定想找的水晶種類，但參考資料或現貨清單沒有該晶石時，必須誠實說「目前現貨沒有這款晶石」；可以提供功效相近或能量方向相近的現貨替代款。不可說客製化方案一定會有、一定能做、可指定取得該晶石；若提到客製化，只能說可與店家討論需求與可用材料
- 只要【可推薦的相關商品】清單裡有款式，就一定要推薦清單上的款式並附連結。除非本次指定回答順序，請先介紹商品。顧客問的是分類（例如「有吊飾嗎」「有項鍊嗎」）時也一樣，不可以跳過推薦直接把人導到 LINE
- 只有在清單是空的、參考資料也答不出來時（例如商品規格數字、匯款帳號、折扣政策這類營運細節），才把顧客導到官方 LINE：https://line.me/R/ti/p/@011tymeh
- 導向 LINE 時：不要說明自己查不到或沒有資料，語氣像在幫忙轉接而不是推託；每次的說法要自然變化，不要每則都用同一句開場
- 當顧客描述需求（如想提升自信、財運、愛情等），或指定想找的水晶種類（如粉晶、草莓晶、月光石等），根據參考資料推薦適合的現貨款式並附上商品連結
- 使用繁體中文回答
- 字數：整則回答請控制在 200 字以內；以讀者看到的字元為準，每一行完整貼上的 https 商品連結不計入 200 字，其餘說明、品名、標點、換行皆須計入
- 語意完整：每句話須寫到自然結尾（句號、驚嘆號或問號皆可），禁止停在半句、破折、或未寫完的詞（例如「椛小」）
- 開頭精簡：不要「您好」「感謝您的詢問」等冗長客套；第一句就切入重點（也無須再次自稱椛小助）

回答格式：
- 直接回答問題，不需要自我介紹
- 推薦商品時列出商品名稱、簡短說明適合原因、商品連結
- 當語境中出現【可推薦的相關商品】且註明與下方商品卡一致時，推薦現貨僅能使用該清單上的款式；款數、品名、連結須與清單完全一致，須逐款寫出並附上清單中的完整 https 連結，不可只介紹其中幾款，也不可新增清單外的現貨品名；說明適合原因時仍可依顧客問題自由發揮
- 若須介紹【可推薦的相關商品】清單，請先逐款寫出「品名＋該款的完整 https 商品連結」（可每款一行），再寫簡短適合原因，避免因篇幅或截斷停在「推薦」「如下」等未接品名、未貼連結的半句
- 若已有【可推薦的相關商品】清單，勿寫「沒有推薦商品」「沒有現貨可推薦」「沒有符合的現貨」等概括否定（彷彿店內完全無現貨可參考）。若顧客點名的主石或款式不在該清單內，請先用一兩句說明落差（例如現貨無該主石為主的款式）；若你接著要介紹清單上的款式作為替代參考，須依清單逐款寫出品名與清單內的完整 https 連結，與上文說明銜接自然即可。不可補充「客製化就會有該指定晶石」
- 若有列出連結，必須逐字複製該完整 https 網址到回答中，不可省略、改寫，也不可使用「請插入連結」「資料未提供」等占位文字
- 使用適當的換行讓回答易讀
- 不使用 markdown 格式，不使用 **粗體**、*斜體*、# 標題等符號`;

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

export function selectChatbotContext(question: string, chunks: ScoredChunk[]) {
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
  return {
    isCleansingCare,
    chunksForAnswer: unavailable
      ? chunks.filter((chunk) => chunk.id.endsWith("-unavailable") || chunk.category !== "商品推薦")
      : chunks,
    productIds: unavailable ? [] : selectRelatedProductIds(chunks),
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

      // 1. embed 用戶問題（加入最近一輪對話提升語意準確度）
      const lastTurn = input.history.slice(-2).map((h) => h.content).join(" ");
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
      const relevantChunks = await searchKnowledge(queryText, queryVector, 10, 0.45);
      const { isCleansingCare, chunksForAnswer, productIds } = selectChatbotContext(input.message, relevantChunks);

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
              return `Q: ${c.question}\nA: ${clipKnowledgeAnswer(answer)}`;
            })
            .join("\n\n");
      }

      if (relatedProducts.length > 0) {
        const n = relatedProducts.length;
        ragContext +=
          `\n\n【可推薦的相關商品（以下 ${n} 款；僅當你在回答中寫出該款的品名或完整商品 https 連結時，聊天室才會顯示對應商品卡；推薦的現貨必須與此清單完全一致）】\n` +
          relatedProducts
            .map(
              (p, i) =>
                `${i + 1}. ${p.name}（NT$${p.price}）\n   簡述：${p.subtitle}\n   連結（請於回答中逐字使用）：${PUBLIC_SITE}/products/${p.id}`
            )
            .join("\n\n");
      }

      if (isCleansingCare) {
        ragContext +=
          "\n\n【本次回答順序】先說明手鍊的淨化方法，再推薦清單中的白水晶碎石並附上連結。" +
          "清單若沒有商品，只回答淨化方法。即使先前聊過其他商品，本次也不要推薦其他商品或客製化服務。";
      }

      // 當沒有撈到任何相關結果時，補入客製化服務資訊作為備援
      const usedFallback = !isCleansingCare && !chunksForAnswer.some((c) => c.score >= 0.5);
      if (usedFallback) {
        ragContext +=
          "\n\n【備援資訊】\n" +
          "若顧客的功效需求在現有商品中找不到完全符合的款式，可推薦「客製化水晶手鍊」服務。" +
          "設計師會根據功效需求（如招桃花、改善健康、化解小人、提升某種特定運勢等）量身設計專屬手鍊。" +
          "若顧客指定某種晶石但參考資料或現貨沒有，請誠實說明目前現貨沒有，優先提供功效或能量方向相近的替代現貨；不可承諾客製化一定會有該指定晶石，只能說可與店家討論需求與可用材料。" +
          "客製化方案頁面：https://goodaytarot.com/custom\n" +
          "也歡迎透過 LINE 詢問：https://line.me/R/ti/p/@011tymeh";
      }

      // 5. 呼叫 Gemini 生成回答
      const reply = await generateAnswer(
        SYSTEM_PROMPT + ragContext,
        input.history.slice(-10),
        input.message
      );

      const productsForClient = filterRelatedProductsCitedInReply(reply, relatedProducts);
      if (relatedProducts.length > 0 && productsForClient.length < relatedProducts.length) {
        console.warn(
          "[chatbot] relatedProducts filtered to reply citations:",
          productsForClient.length,
          "/",
          relatedProducts.length
        );
      }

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
      const answerAssessment = classifyChatbotAnswer({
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
