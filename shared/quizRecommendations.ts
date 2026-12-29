import { isProductColorScheme, type ProductColorScheme } from "./productColors";
import { richTextToPlainText } from "./richText";

export const QUIZ_NEED_LABELS = {
  love: "感情與人緣",
  wealth: "財運與事業",
  protection: "防護與界線",
  healing: "平靜與療癒",
} as const;
export type QuizNeed = keyof typeof QUIZ_NEED_LABELS;

type QuizProduct = {
  id: string;
  name: string;
  category: string;
  categories?: string[];
  inStock: boolean;
  color?: string | null;
  secondaryColor?: string | null;
};

export function isQuizBracelet(product: QuizProduct) {
  const categories = [product.category, ...(product.categories ?? [])];
  return product.inStock && !categories.some(c => ["custom", "test", "other"].includes(c)) && /手[鍊鏈]/.test(product.name);
}

/** 需求符合數優先，再比較色系；同等條件優先分類聚焦款，最後沿用後台商品排序。 */
export function rankQuizRecommendations<T extends QuizProduct>(
  products: readonly T[],
  answers: readonly string[],
  availability?: ReadonlyMap<string, { available: boolean }>,
) {
  const needs = answers.slice(0, 2).filter((need): need is QuizNeed => need in QUIZ_NEED_LABELS);
  const color: ProductColorScheme | null = isProductColorScheme(answers[2]) ? answers[2] : null;
  if (needs.length !== 2 || !color) return [];

  return products.filter(isQuizBracelet).flatMap((product, order) => {
    // 傳入庫存表時，只有已確認可購買的商品才能推薦（預購可購買）。
    if (availability && availability.get(product.id)?.available !== true) return [];
    const categories = new Set([product.category, ...(product.categories ?? [])]);
    if (categories.has("protect")) categories.add("protection");
    const matchedNeeds = Array.from(new Set(needs)).filter(need => categories.has(need));
    const needScore = needs.filter(need => categories.has(need)).length;
    if (!needScore) return [];
    const colorScore = product.color === color ? 2 : product.secondaryColor === color ? 1 : 0;
    const extraNeedCount = Object.keys(QUIZ_NEED_LABELS).filter(need => categories.has(need) && !needs.includes(need as QuizNeed)).length;
    return [{ product, matchedNeeds, needScore, colorScore, color, extraNeedCount, wishMatch: categories.has(needs[1]), order }];
  }).sort((a, b) =>
    b.needScore - a.needScore || b.colorScore - a.colorScore || Number(b.wishMatch) - Number(a.wishMatch) || a.extraNeedCount - b.extraNeedCount || a.order - b.order
  );
}

const NEED_INTRO: Record<QuizNeed, string> = {
  love: "把溫柔留給自己，也留給值得珍惜的相遇。",
  wealth: "帶著對豐盛生活的期待，慢慢走向想要的日常。",
  protection: "在靠近世界的同時，也保留讓自己安心的空間。",
  healing: "慢一點，讓心情回到自己舒服的節奏。",
};
const COMBINED_NEED_INTRO: Record<string, string> = {
  "love,wealth": "期待美好的相遇，也期待生活裡更多值得把握的機會。",
  "love,protection": "在靠近彼此的同時，也保留讓自己安心的空間。",
  "love,healing": "在關係裡保留溫柔，也為自己留一點平靜。",
  "wealth,protection": "帶著對新機會的期待，也照顧好自己的步調與界線。",
  "wealth,healing": "往期待的生活前進，也為忙碌的自己留一點從容。",
  "protection,healing": "把外界的紛擾放輕一些，留一點安定給自己。",
};
const COLOR_COPY: Record<ProductColorScheme, { main: string; detail: string; reference: string }> = {
  "淡色系": { main: "柔和清淡的配色，貼近你喜歡的輕盈日常。", detail: "柔和的淺色", reference: "留下一份柔和輕盈的日常印象。" },
  "灰白黑色系": { main: "灰白黑的中性色調，讓日常搭配多一分沉靜。", detail: "灰白黑的中性色調", reference: "呈現沉靜而耐看的中性色調。" },
  "暗色系": { main: "深沉的色調，呼應你偏好的低調輪廓。", detail: "深色調", reference: "勾勒低調而沉穩的配色輪廓。" },
  "繽紛色系": { main: "多種色彩交織，讓日常多一些細緻的變化。", detail: "多彩細節", reference: "讓不同色彩在細節裡交織。" },
  "藍色系": { main: "藍調細節，呼應你喜歡的清爽與沉靜。", detail: "藍調", reference: "以藍調細節帶出清爽的視覺印象。" },
  "暖色系": { main: "溫暖的色調，為日常添一點柔和的亮意。", detail: "暖色調", reference: "留下柔和而溫暖的色彩層次。" },
};
const REFERENCE_COLOR_VARIATION: Record<ProductColorScheme, string> = {
  "淡色系": "讓清淡的配色，多一份值得細看的層次。",
  "灰白黑色系": "在中性色調之間，保留細緻而自在的搭配空間。",
  "暗色系": "在深色輪廓中，保留細緻的材質層次。",
  "繽紛色系": "為日常帶來豐富而有層次的配色。",
  "藍色系": "讓清爽的藍調，成為日常搭配裡的一個細節。",
  "暖色系": "以溫潤的配色，襯托日常裡的柔和細節。",
};

export function getQuizCrystalMaterials(crystalType: string) {
  return richTextToPlainText(crystalType)
    .split(/[｜|]\s*(?:(?:感情|工作)上的?)?(?:功效|水晶寓意)|(?:功效|水晶寓意)\s*[：:]/, 1)[0]
    .replace(/^水晶[：:]\s*/, "")
    .trim();
}

export function quizMatchExplanation(match: {
  matchedNeeds: QuizNeed[];
  needScore: number;
  colorScore: number;
  color: ProductColorScheme;
  product?: { crystalType?: string; color?: string | null };
}, variant: "primary" | "reference" = "primary", referenceIndex = 0) {
  const orderedNeeds = (Object.keys(QUIZ_NEED_LABELS) as QuizNeed[]).filter(need => match.matchedNeeds.includes(need));
  const needs = orderedNeeds.map(need => QUIZ_NEED_LABELS[need]).join("、");
  const partialNote = match.needScore < 2
    ? `這款先貼近你對${needs}的期待，另一項期待尚未完全對應。`
    : "";
  const colorNote = match.colorScore === 2
    ? COLOR_COPY[match.color].main
    : match.colorScore === 1
      ? `你喜歡的${COLOR_COPY[match.color].detail}，在這款中作為點綴，留一點不同的搭配層次。`
      : `這次先從你在意的感受挑選，配色與你偏好的${match.color}不同。`;

  if (variant === "primary") {
    const intro = COMBINED_NEED_INTRO[orderedNeeds.join(",")] ?? NEED_INTRO[orderedNeeds[0]] ?? "從此刻的心意出發，找到貼近自己的日常陪伴。";
    return `${partialNote || intro}${colorNote}`;
  }

  // 只使用商品已標示的材質，不把顏色推定為水晶種類或功效。
  const materials = getQuizCrystalMaterials(match.product?.crystalType ?? "")
    .split(/[、，,｜\n]/).map(value => value.trim()).filter(value => value.length > 0 && value.length <= 12).slice(0, 3);
  const materialList = materials.length > 1
    ? `${materials.slice(0, -1).join("、")}與${materials[materials.length - 1]}`
    : materials[0];
  const actualColor = match.product?.color;
  const alternate = referenceIndex % 2 === 1;
  const design = isProductColorScheme(actualColor)
    ? (alternate ? REFERENCE_COLOR_VARIATION[actualColor] : COLOR_COPY[actualColor].reference)
    : "為日常留一點細緻的搭配變化。";
  const materialIntro = materialList
    ? (alternate ? `從${materialList}的材質細節出發，` : `以${materialList}搭配，`)
    : "";
  const feature = `${materialIntro}${design}`;
  // 完全符合時以商品特色為主；只有部分吻合時才補充取捨，避免每張卡重複解釋同一套規則。
  return `${feature}${partialNote}${match.colorScore === 2 ? "" : colorNote}`;
}
