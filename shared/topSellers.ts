/** 「其他」分類不參與首頁熱銷推薦，包含多分類商品。 */
export function isEligibleForTopSellers(product: { category?: string; categories?: string[] | null }) {
  return product.category !== "other" && !product.categories?.includes("other");
}
