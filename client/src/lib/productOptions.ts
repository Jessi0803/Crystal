import type { Product } from "@/lib/data";
import { GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";

const WRIST_SIZE_CATEGORIES = new Set(["love", "wealth", "protect", "healing"]);

function productCategories(product: Pick<Product, "category" | "categories">) {
  return product.categories?.length ? product.categories : [product.category];
}

export function hasWristSizeOption(product: Pick<Product, "category" | "categories" | "showWristSize">) {
  return (
    product.category !== "custom" &&
    product.showWristSize !== false &&
    productCategories(product).some((category) => WRIST_SIZE_CATEGORIES.has(category))
  );
}

export function hasFitPreferenceOption(product: Pick<Product, "category" | "showFitPreference">) {
  return product.category !== "custom" && product.showFitPreference !== false;
}

export function hasClaspOption(product: Pick<Product, "category" | "claspOptions">) {
  return product.category !== "custom" && (product.claspOptions == null || product.claspOptions.length > 0);
}

export function requiresCustomFormBeforeCart(product: Pick<Product, "id" | "category">) {
  return false;
}

export function requiresDetailSelectionBeforeCart(
  product: Pick<Product, "id" | "category" | "categories" | "showWristSize" | "showFitPreference" | "claspOptions">
) {
  return (
    requiresCustomFormBeforeCart(product) ||
    product.id === "tarot-crystal-deposit-product" ||
    product.id === GIFT_BUNDLE_2027_PRODUCT_ID ||
    (hasWristSizeOption(product) && hasFitPreferenceOption(product) && hasClaspOption(product))
  );
}

export function getQuickCartActionLabel(
  product: Pick<Product, "id" | "category" | "categories" | "showWristSize" | "showFitPreference" | "claspOptions">
) {
  if (requiresCustomFormBeforeCart(product)) return "填寫表單";
  if (product.id === GIFT_BUNDLE_2027_PRODUCT_ID) return "選擇組合";
  if (requiresDetailSelectionBeforeCart(product)) return "選擇規格";
  return null;
}
