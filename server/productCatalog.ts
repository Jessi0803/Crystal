import type { DbProduct } from "../drizzle/schema";
import { products } from "../client/src/lib/data";
import { normalizeImageUrl } from "../client/src/lib/purchaseOptions";
import { LIMITED_EVENT_CATEGORY } from "../shared/limitedEventCategory";
import { richTextToPlainText } from "../shared/richText";

export function findLegacyProduct(id: string) {
  return products.find(item => item.id === id) ?? null;
}

const CATEGORY_LABELS: Record<string, string> = {
  love: "愛情桃花",
  wealth: "財運事業",
  protect: "能量防護",
  healing: "療癒系列",
  necklace: "項鍊",
  pendant: "吊飾",
  "energy-perfume": "能量香水",
  men: "男款",
  other: "其他",
  [LIMITED_EVENT_CATEGORY.id]: LIMITED_EVENT_CATEGORY.label,
  custom: "訂製",
  test: "測試",
};

export const PRODUCT_CATEGORY_OVERRIDES: Record<string, string[]> = {
  "d001-moon-secret": ["healing", "protect", "love"],
  "d002-honey-realm": ["wealth", "love", "protect", "healing"],
  "d003-venus": ["pendant", "wealth", "healing"],
  "d004-morning-whisper": ["love", "healing", "protect"],
  "d005-moon-clear-heart": ["healing", "love"],
};

export function labelsForCategories(categories: string[]) {
  return categories.map(category => CATEGORY_LABELS[category] ?? category);
}

function inferProductCategories(
  p: Pick<DbProduct, "id" | "category" | "benefits" | "tags" | "crystalType">
) {
  const override = PRODUCT_CATEGORY_OVERRIDES[p.id];
  if (override) return override;

  const text = [
    ...((p.benefits as string[] | null) ?? []).map(richTextToPlainText),
    ...((p.tags as string[] | null) ?? []),
    p.crystalType ?? "",
  ].join(" ");
  const categories = new Set<string>([p.category]);
  if (/愛情|桃花|人緣|魅力|關係/.test(text)) categories.add("love");
  if (/財|招財|事業|行動力|自信|目標/.test(text)) categories.add("wealth");
  if (/防護|保護|負能量|氣場|淨化/.test(text)) categories.add("protect");
  if (/療癒|情緒|穩定|平衡|壓力|焦慮|安全感|內在/.test(text))
    categories.add("healing");
  return Array.from(categories);
}

export function normalizeProductCategories(p: DbProduct) {
  const categories = p.categories?.length
    ? p.categories
    : inferProductCategories(p);
  const categoryLabels = p.categoryLabels?.length
    ? labelsForCategories(p.categoryLabels)
    : labelsForCategories(categories);
  return { categories, categoryLabels };
}

export function toFrontendProduct(p: DbProduct) {
  const { categories, categoryLabels } = normalizeProductCategories(p);
  const images = (p.images?.length ? p.images : [p.image].filter(Boolean)).map(
    normalizeImageUrl
  );
  const image = normalizeImageUrl(p.image);
  return {
    id: p.id,
    createdAt: p.createdAt,
    name: p.name,
    subtitle: p.subtitle ?? "",
    category: p.category,
    categoryLabel: categoryLabels.join("、"),
    categories,
    categoryLabels,
    price: p.price,
    originalPrice: p.originalPrice ?? undefined,
    priceRange: p.priceRange ?? undefined,
    depositRange: p.depositRange ?? undefined,
    image,
    images,
    videoUrl: p.videoUrl ?? undefined,
    tags: (p.tags as string[]) ?? [],
    description: p.description ?? "",
    story: p.story ?? "",
    benefits: (p.benefits as string[]) ?? [],
    suitableFor: (p.suitableFor as string[]) ?? [],
    howToUse: (p.howToUse as string[]) ?? [],
    disclaimer: p.disclaimer ?? "",
    inStock: p.active,
    featured: p.featured,
    isMonthlyLimited: p.isMonthlyLimited,
    twoItemFreeShippingEligible: p.twoItemFreeShippingEligible,
    claspOptions: p.claspOptions ?? undefined,
    showWristSize: p.showWristSize,
    showFitPreference: p.showFitPreference,
    wristSizeMin: p.wristSizeMin ?? 13,
    wristSizeMax: p.wristSizeMax ?? 19,
    wristSizePriceRules: p.wristSizePriceRules ?? undefined,
    purchaseOptions:
      p.purchaseOptions?.filter(option => option.active !== false) ?? undefined,
    scheduledPublishAt: p.scheduledPublishAt ?? undefined,
    crystalType: p.crystalType ?? "",
    color: p.color ?? "",
    secondaryColor: p.secondaryColor ?? null,
  };
}
