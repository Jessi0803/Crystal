/** 商品整體配色分類，供後台設定及測驗推薦共用。 */
export const PRODUCT_COLOR_SCHEMES = [
  "淡色系",
  "灰白黑色系",
  "暗色系",
  "繽紛色系",
  "藍色系",
  "暖色系",
] as const;

export type ProductColorScheme = (typeof PRODUCT_COLOR_SCHEMES)[number];

export function isProductColorScheme(value: unknown): value is ProductColorScheme {
  return PRODUCT_COLOR_SCHEMES.some((scheme) => scheme === value);
}
