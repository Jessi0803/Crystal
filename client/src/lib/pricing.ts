import type { Product } from "./data";

type ProductPricingFields = {
  id: string;
  price: number;
  originalPrice?: number | null;
  howToUse?: string[];
  wristSizePriceRules?: { maxWristSize: number; price: number }[] | null;
};

type DetailPricingProduct = ProductPricingFields &
  Pick<Product, "category" | "showWristSize">;
type PurchaseOption = NonNullable<Product["purchaseOptions"]>[number];

export const DEFAULT_CLASP_OPTIONS = [
  "elastic",
  "lobster",
  "magnetic",
] as const;
export const DEFAULT_WRIST_SIZE = "14";
export const PAID_CLASP_SURCHARGE = 200;

export function hasProductWristSize(
  product: Pick<DetailPricingProduct, "category" | "showWristSize">
) {
  return (
    product.showWristSize !== false &&
    ["love", "wealth", "protect", "healing"].includes(product.category)
  );
}

export function buildWristSizes(min = 13, max = 19) {
  const start = Math.ceil((Number.isFinite(min) ? min : 13) * 2) / 2;
  const end = Math.floor((Number.isFinite(max) ? max : 19) * 2) / 2;
  if (start > end) return ["13"];

  const sizes: string[] = [];
  for (let size = start; size <= end; size += 0.5) sizes.push(String(size));
  return sizes;
}

type WristSizeRuleSource = {
  wristSizePriceRules?: { maxWristSize: number; price: number }[] | null;
};

type TieredBraceletPrices = {
  small: number;
  medium: number;
  large: number;
};

const DEFAULT_TIERED_BRACELET_PRICES: TieredBraceletPrices = {
  small: 1480,
  medium: 1580,
  large: 1680,
};

const TIERED_BRACELET_PRICES_BY_PRODUCT_ID: Record<string, TieredBraceletPrices> = {
  "d004-morning-whisper": {
    small: 1700,
    medium: 1800,
    large: 1900,
  },
  "d005-moon-clear-heart": {
    small: 1480,
    medium: 1580,
    large: 1680,
  },
};

function formatPrice(price: number) {
  return `NT$ ${price.toLocaleString()}`;
}

export function usesTieredBraceletPricing(product: ProductPricingFields) {
  return product.id !== "d003-venus" && (
    Boolean(product.wristSizePriceRules?.length) ||
    Boolean(product.howToUse?.some((line) => line.includes("手圍")))
  );
}

export function getTieredBraceletPrices(productId: string) {
  return TIERED_BRACELET_PRICES_BY_PRODUCT_ID[productId] ?? DEFAULT_TIERED_BRACELET_PRICES;
}

export function getWristSizeRulePrice(product: WristSizeRuleSource, wristSize: number) {
  const rules = product.wristSizePriceRules
    ?.filter((rule) => Number.isFinite(rule.maxWristSize) && Number.isFinite(rule.price))
    .sort((a, b) => a.maxWristSize - b.maxWristSize);
  if (!rules?.length) return null;
  return rules.find((rule) => wristSize <= rule.maxWristSize)?.price ?? rules[rules.length - 1].price;
}

export function getSaleRate(product: ProductPricingFields) {
  if (!product.originalPrice || product.originalPrice <= 0 || product.price >= product.originalPrice) {
    return null;
  }
  return product.price / product.originalPrice;
}

export function getDiscountLabel(product: ProductPricingFields) {
  const saleRate = getSaleRate(product);
  if (saleRate === null) return null;
  const discount = saleRate * 10;
  const label = Number.isInteger(discount) ? String(discount) : discount.toFixed(1).replace(/\.0$/, "");
  return `${label} 折`;
}

export function applySaleRate(price: number, saleRate: number | null) {
  return saleRate ? Math.round(price * saleRate) : price;
}

export function getTieredBraceletBasePrice(product: ProductPricingFields, wristSize: number) {
  const rulePrice = getWristSizeRulePrice(product, wristSize);
  if (rulePrice !== null) return rulePrice;
  const prices = getTieredBraceletPrices(product.id);
  if (wristSize <= 13.5) return prices.small;
  if (wristSize <= 17) return prices.medium;
  return prices.large;
}

export function getProductDetailPricing(
  product: DetailPricingProduct,
  option: PurchaseOption | undefined,
  wristSize: number,
  groupWristSizes: number[]
) {
  const tiered =
    hasProductWristSize(product) && usesTieredBraceletPricing(product);
  const sizeGroups =
    option?.type === "combo" ? (option.wristSizeGroups ?? []) : [];
  const optionWristPrice =
    option && !sizeGroups.length
      ? getWristSizeRulePrice(option, wristSize)
      : null;
  const wristBasePrice =
    optionWristPrice ??
    (tiered ? getTieredBraceletBasePrice(product, wristSize) : product.price);
  const sizeDelta = tiered ? wristBasePrice - product.price : 0;
  const comboPrice = sizeGroups.length
    ? sizeGroups.reduce(
        (total, group, index) =>
          total + (getWristSizeRulePrice(group, groupWristSizes[index]) ?? 0),
        0
      )
    : null;
  const optionPrice =
    comboPrice ??
    optionWristPrice ??
    (option ? option.price + sizeDelta : null);
  const optionOriginalPrice =
    option?.originalPrice == null
      ? null
      : (optionWristPrice ?? option.originalPrice + sizeDelta);
  const originalBasePrice =
    optionOriginalPrice && optionOriginalPrice > (optionPrice ?? 0)
      ? optionOriginalPrice
      : wristBasePrice;
  const tieredPrice = product.wristSizePriceRules?.length
    ? originalBasePrice
    : applySaleRate(originalBasePrice, getSaleRate(product));

  return {
    basePrice: optionPrice ?? (tiered ? tieredPrice : product.price),
    originalBasePrice,
    tiered,
  };
}

export function getTieredBraceletDisplay(product: ProductPricingFields) {
  const rulePrices = product.wristSizePriceRules
    ?.filter((rule) => Number.isFinite(rule.maxWristSize) && Number.isFinite(rule.price))
    .sort((a, b) => a.maxWristSize - b.maxWristSize)
    .map((rule) => rule.price);
  const prices = getTieredBraceletPrices(product.id);
  const small = rulePrices?.[0] ?? prices.small;
  const large = rulePrices?.[rulePrices.length - 1] ?? prices.large;
  const saleRate = getSaleRate(product);
  const originalRange = `${formatPrice(small)} ~ ${large.toLocaleString()}`;
  const saleRange = `${formatPrice(applySaleRate(small, saleRate))} ~ ${applySaleRate(large, saleRate).toLocaleString()}`;

  return {
    hasSale: saleRate !== null,
    originalRange,
    saleRange,
  };
}
