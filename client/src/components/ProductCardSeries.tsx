/** 小卡顯示前兩個系列，完整分類保留在商品詳細頁。 */
export default function ProductCardSeries({ product, limit = 2, className = "product-card-series" }: {
  product: { categoryLabel: string; categoryLabels?: string[] };
  limit?: number;
  className?: string;
}) {
  const labels = Array.from(new Set(
    (product.categoryLabels?.length ? product.categoryLabels : [product.categoryLabel])
      .map(label => label.trim())
      .filter(Boolean)
  )).slice(0, limit);

  if (!labels.length) return null;

  return <p className={className}>{labels.join(" ／ ")}</p>;
}
