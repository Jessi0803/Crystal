import type { Product } from "@/lib/data";
import ProductCardSeries from "./ProductCardSeries";
import ProductCardTags from "./ProductCardTags";

/** 首頁、列表與相關商品共用的系列／標籤／品名與價格排列。 */
export default function ProductCardInfo({ product }: { product: Product }) {
  const discounted = Boolean(product.originalPrice && product.originalPrice > product.price);
  return (
    <div className="product-card-info product-card-details">
      <ProductCardSeries product={product} />
      <ProductCardTags product={product} className="editorial-product-tags" />
      <div className={`editorial-product-label${product.priceRange ? " editorial-product-label-expanded" : ""}`}>
        <h3 className="product-card-name">{product.name}</h3>
        <div className="product-card-amount">
          {discounted && <p className="product-card-original-price">NT$ {product.originalPrice!.toLocaleString()}</p>}
          <p>{!discounted && product.priceRange ? product.priceRange : `NT$ ${product.price.toLocaleString()}`}</p>
          {discounted && product.priceRange && <p className="product-card-price-note">{product.priceRange}</p>}
        </div>
      </div>
    </div>
  );
}
