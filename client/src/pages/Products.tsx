// 日日好日 — Products Page
// Design: Vacanza-inspired minimal grid layout
import { useState, useEffect, useRef } from "react";
import ResponsiveImage from "@/components/ResponsiveImage";
import ProductCardTags from "@/components/ProductCardTags";
import ProductCardSeries from "@/components/ProductCardSeries";
import { Link, useLocation, useSearch } from "wouter";
import { SlidersHorizontal, X } from "lucide-react";
import type { Product } from "@/lib/data";
import { useBatchAvailability } from "@/hooks/useBatchAvailability";
import { useCart } from "@/contexts/CartContext";
import { getDiscountLabel } from "@/lib/pricing";
import { getQuickCartActionLabel, requiresCustomFormBeforeCart, requiresDetailSelectionBeforeCart } from "@/lib/productOptions";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const categories = [
  { id: "all", label: "全部商品" },
  { id: "monthly", label: "每月限量" },
  { id: "custom", label: "客製化方案" },
  { id: "love", label: "愛情桃花" },
  { id: "wealth", label: "財運事業" },
  { id: "protect", label: "能量防護" },
  { id: "healing", label: "療癒系列" },
  { id: "necklace", label: "項鍊" },
  { id: "pendant", label: "吊飾" },
  { id: "energy-perfume", label: "能量香水" },
  { id: "other", label: "其他" },
];

const sortOptions = [
  { id: "sales", label: "銷售量" },
  { id: "price-asc", label: "價格低到高" },
  { id: "price-desc", label: "價格高到低" },
  { id: "newest", label: "最新商品" },
];

function getProductCategories(product: { category: string; categories?: string[] }) {
  return product.categories?.length ? product.categories : [product.category];
}

function ProductCardImage({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return <div className="h-full w-full bg-sf-cream" aria-hidden="true" />;
  }

  return (
    <ResponsiveImage
      src={src}
      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      onError={() => setHasError(true)}
    />
  );
}

export default function Products() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialCategory = params.get("category") || "all";
  const initialSort = params.get("sort") || "newest";

  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState(initialSort);
  const [showFilter, setShowFilter] = useState(false);
  const categoryTabsRef = useRef<HTMLDivElement>(null);
  const categoryButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [, setLocation] = useLocation();
  const { addToCart } = useCart();
  const salesSort = sortBy === "sales" || sortBy === "default";
  const { data: salesRanking = [] } = trpc.product.salesRanking.useQuery(undefined, { enabled: salesSort });
  const { data: products = [], isLoading: productsLoading, isError, refetch } = trpc.product.list.useQuery();
  const rankById = new Map(salesRanking.map((id, index) => [id, index]));
  const { data: batchAvailability } = useBatchAvailability(
    products.map(product => product.id)
  );

  const availabilityByProductId = new Map(
    batchAvailability.map((item) => [item.productId, item])
  );

  useEffect(() => {
    const p = new URLSearchParams(search);
    setActiveCategory(p.get("category") || "all");
    setSortBy(p.get("sort") || "newest");
  }, [search]);

  useEffect(() => {
    const container = categoryTabsRef.current;
    const target = categoryButtonRefs.current[activeCategory];
    if (!container || !target) return;

    const frame = window.requestAnimationFrame(() => {
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const centeredOffset =
        targetRect.left - containerRect.left - (containerRect.width - targetRect.width) / 2;
      container.scrollTo({
        left: container.scrollLeft + centeredOffset,
        behavior: "smooth",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [activeCategory]);

  const filtered = products
    .filter((p) => {
      if (activeCategory === "all") return true;
      if (activeCategory === "monthly") return "isMonthlyLimited" in p && p.isMonthlyLimited === true;
      return getProductCategories(p).includes(activeCategory);
    })
    .sort((a, b) => {
      if (sortBy === "newest") return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
      if (salesSort) {
        return (rankById.get(a.id) ?? salesRanking.length) - (rankById.get(b.id) ?? salesRanking.length);
      }
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      return 0;
    });

  const handleAddToCart = (product: Product) => {
    const availability = availabilityByProductId.get(product.id);
    if (availability?.isMonthlyLimited === true && availability.available === false) {
      toast.error("此每月限量商品已售完，無法預購");
      return;
    }
    if (requiresDetailSelectionBeforeCart(product)) {
      toast.message(
        requiresCustomFormBeforeCart(product)
          ? "請先填寫客製化諮詢表單"
          : "請先選擇手圍、鬆緊度與扣件類型"
      );
      setLocation(`/products/${product.id}`);
      return;
    }
    addToCart(product, { isPreorder: availability?.isPreorder === true });
    toast.success(`已加入購物袋：${product.name}`);
  };

  return (
    <div className="min-h-screen paper-surface page-enter">

      {/* Page Header */}
      <div className="border-b border-sf-line py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto">
          <p className="eyebrow mb-2">ALL PRODUCTS</p>
          <h1 className="heading-lg">所有商品</h1>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">

        {/* Filter Bar */}
        <div className="flex items-center justify-between py-5 border-b border-sf-line">
          {/* Category Tabs */}
          <div
            ref={categoryTabsRef}
            className="flex min-w-0 flex-1 items-center gap-0 overflow-x-auto scrollbar-hide"
          >
            {categories.map((cat) => (
              <button
                key={cat.id}
                ref={(element) => {
                  categoryButtonRefs.current[cat.id] = element;
                }}
                onClick={() => setActiveCategory(cat.id)}
                aria-current={activeCategory === cat.id ? "page" : undefined}
                className={`shrink-0 px-4 py-2 text-[0.7rem] tracking-[0.1em] font-body transition-colors border-b-2 ${
                  activeCategory === cat.id
                    ? "border-sf-accent text-sf-ink"
                    : "border-transparent text-sf-muted hover:text-sf-ink"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Sort */}
          <div className="flex items-center gap-3 shrink-0 ml-4">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-[0.7rem] tracking-[0.08em] font-body text-sf-text bg-transparent border-none outline-none cursor-pointer"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Results Count */}
        <div className="py-4 border-b border-sf-line">
          <p className="text-[0.65rem] font-body text-sf-muted tracking-wide">
            {productsLoading ? "商品載入中…" : `共 ${filtered.length} 件商品`}
          </p>
        </div>

        {/* Product Grid */}
        {productsLoading && products.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 py-10">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] bg-sf-cream" />
                <div className="mt-4 h-3 w-2/3 bg-sf-cream" />
                <div className="mt-2 h-3 w-1/2 bg-sf-cream" />
              </div>
            ))}
          </div>
        ) : isError && products.length === 0 ? (
          <div className="py-20 text-center">
            <p className="mb-3 font-body" role="status">商品暫時無法載入</p>
            <button type="button" onClick={() => void refetch()} className="btn-ghost">重新載入</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-2xl font-light text-sf-muted mb-3" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
              {activeCategory === "energy-perfume" ? "商品即將推出" : "暫無商品"}
            </p>
            {activeCategory === "energy-perfume" && (
              <p className="text-sm font-body text-sf-muted tracking-[0.08em] mb-6">
                敬請期待
              </p>
            )}
            <button onClick={() => setActiveCategory("all")} className="btn-ghost">
              查看全部商品
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 py-10">
            {filtered.map((product, index) => {
              const availability = availabilityByProductId.get(product.id);
              const soldOut = availability?.isMonthlyLimited === true && availability.available === false;
              const discountLabel = getDiscountLabel(product);
              return (
              <div key={product.id} className="product-card">
                <Link href={`/products/${product.id}`} className="block">
                  <div className="product-card-image">
                    <ProductCardImage src={product.image} alt={product.name} priority={index < 8} />
                    {soldOut && <span className="sold-out-card">已售完</span>}
                    {/* Sale Badge */}
                    {discountLabel && (
                      <span className="absolute top-3 left-3 bg-white text-[0.6rem] tracking-[0.08em] font-body px-2 py-1">
                        {discountLabel}
                      </span>
                    )}
                  </div>
                  <div className="product-card-info">
                    <ProductCardSeries product={product} />
                    <ProductCardTags product={product} />
                    <p className="product-card-name">{product.name}</p>
                    <div className="flex flex-col gap-0.5 mt-1">
                      {product.originalPrice && product.originalPrice > product.price ? (
                        <div className="flex items-center gap-2">
                          <p className="text-[0.7rem] font-body text-sf-muted line-through">
                            NT$ {product.originalPrice.toLocaleString()}
                          </p>
                          <p className="product-card-price">NT$ {product.price.toLocaleString()}</p>
                        </div>
                      ) : product.priceRange ? (
                        <p className="product-card-price">{product.priceRange}</p>
                      ) : (
                        <p className="product-card-price">NT$ {product.price.toLocaleString()}</p>
                      )}
                      {product.originalPrice && product.originalPrice > product.price && product.priceRange && (
                        <p className="text-[0.7rem] font-body text-sf-muted">
                          {product.priceRange}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
                {!soldOut && (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(product)}
                    className="mt-3 min-h-11 w-full border border-sf-line px-2 py-2 text-xs font-body tracking-wide text-sf-ink hover:bg-sf-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-accent"
                  >
                    {getQuickCartActionLabel(product) ?? "加入購物袋"}
                  </button>
                )}
              </div>
            );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
