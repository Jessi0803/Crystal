import PromotionNotice from "./PromotionNotice";
import { promotionDiscount } from "@shared/promotions";
import { CUSTOM_PRODUCT_IDS } from "@shared/const";
// 日日好日 — Cart Drawer
// Design: Vacanza-inspired minimal slide-in cart
import { X, Minus, Plus, ShoppingBag, CircleHelp } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import ResponsiveImage from "@/components/ResponsiveImage";
import { useCart } from "@/contexts/CartContext";
import { Link } from "wouter";
import { toast } from "sonner"; // still used for remove toast
import { trpc } from "@/lib/trpc";
import { getPurchaseOptionImage } from "@/lib/purchaseOptions";
import {
  CLEAR_QUARTZ_CHIPS_PRODUCT_ID,
  useClearQuartzChipsProduct,
} from "@/components/ClearQuartzAddonOption";

export default function CartDrawer() {
  const { items, isOpen, setIsOpen, addToCart, removeFromCart, updateQuantity, totalItems, totalPrice, clearCart } = useCart();
  const { data: activePromotion } = trpc.promotions.active.useQuery(undefined, { enabled: isOpen, refetchInterval: isOpen ? 30_000 : false });
  const custom = items.some(item => CUSTOM_PRODUCT_IDS.includes(item.product.id));
  const { data: liveProducts = [] } = trpc.product.list.useQuery(undefined, { enabled: isOpen && items.length > 0 });
  const {
    product: clearQuartzChipsProduct,
    hasLiveProduct: hasLiveClearQuartzChipsProduct,
  } = useClearQuartzChipsProduct();
  const eligibilityByProductId = new Map(
    liveProducts.map((product) => [product.id, product.twoItemFreeShippingEligible])
  );
  const hasClearQuartzChips = items.some((item) => item.product.id === CLEAR_QUARTZ_CHIPS_PRODUCT_ID);
  const freeShippingEligibleQuantity = items
    .filter(({ product }) => {
      const latestEligibility = eligibilityByProductId.get(product.id);
      return (
        !product.id.startsWith("test-") &&
        !product.name.includes("測試用") &&
        (latestEligibility ?? product.twoItemFreeShippingEligible) !== false
      );
    })
    .reduce((sum, item) => sum + item.quantity, 0);
  const showFreeShippingHint = freeShippingEligibleQuantity === 1;

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-50 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Drawer */}
      <div className={`storefront-cart fixed top-0 right-0 h-full w-full max-w-sm bg-white z-50 flex flex-col shadow-2xl transform transition-transform duration-300 ease-in-out ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-sf-line">
          <div>
            <p className="eyebrow">SHOPPING BAG</p>
            <h3 className="text-lg font-light tracking-[0.08em] text-sf-ink mt-0.5" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>
              購物袋 {totalItems > 0 && <span className="cart-item-count">{totalItems} 件</span>}
            </h3>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 text-sf-text hover:text-sf-ink transition-colors"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Items */}
        <div className="cart-items flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 px-6">
              <ShoppingBag className="w-12 h-12 text-sf-line-strong" strokeWidth={1} />
              <p className="text-sm font-body font-light text-sf-muted text-center">
                你的購物袋是空的
              </p>
              <Link href="/products">
                <button
                  className="btn-primary text-xs"
                  onClick={() => setIsOpen(false)}
                >
                  開始選購
                </button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-sf-line">
              {items.map(({ id, product, quantity, unitPrice, purchaseOptionId, purchaseOptionLabel, wristSize, wristSizeSelections, claspType, fitPreference, isPreorder }) => (
                <div key={id} className="cart-item flex gap-4 px-6 py-5">
                  {/* Image */}
                  <div className="w-20 h-24 bg-sf-cream shrink-0 overflow-hidden">
                    <ResponsiveImage
                      src={getPurchaseOptionImage(product, purchaseOptionId)}
                      sizes="80px"
                      maxWidth={256}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="cart-item-name text-xs font-body text-sf-ink leading-snug mb-1">
                      {product.name}
                      {isPreorder && <span className="text-sf-muted font-normal">（預購）</span>}
                    </p>
                    <p className="text-[0.65rem] font-body text-sf-muted mb-3">
                      {product.categoryLabel}
                    </p>
                    {(purchaseOptionLabel || wristSize || wristSizeSelections?.length || claspType || fitPreference) && (
                      <p className="text-[0.65rem] font-body text-sf-text mb-2">
                        {purchaseOptionLabel ? `方案 ${purchaseOptionLabel}` : ""}
                        {purchaseOptionLabel && (wristSize || wristSizeSelections?.length || claspType || fitPreference) ? " · " : ""}
                        {wristSize ? `手圍 ${wristSize} cm` : ""}
                        {wristSizeSelections?.map((selection) => `${selection.label} ${selection.value} cm`).join(" · ") ?? ""}
                        {(wristSize || wristSizeSelections?.length) && claspType ? " · " : ""}
                        {claspType === "elastic" ? "彈力繩" : claspType === "lobster" ? "龍蝦扣" : claspType === "magnetic" ? "磁扣" : ""}
                        {(wristSize || wristSizeSelections?.length || claspType) && fitPreference ? " · " : ""}
                        {fitPreference === "just-right" ? "剛好" : fitPreference === "loose" ? "微鬆" : ""}
                      </p>
                    )}
                    <div className="cart-item-controls flex items-center justify-between">
                      {/* Qty */}
                      <div className="flex items-center rounded-full border border-sf-line-strong">
                        <button
                          onClick={() => updateQuantity(id, quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-sf-text hover:text-sf-ink transition-colors"
                          aria-label="減少"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-body">{quantity}</span>
                        <button
                          onClick={() => updateQuantity(id, quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center text-sf-text hover:text-sf-ink transition-colors"
                          aria-label="增加"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-xs font-body font-medium text-sf-ink">
                        NT$ {(unitPrice * quantity).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => {
                      removeFromCart(id);
                      toast.success("已從購物袋移除");
                    }}
                    className="cart-item-remove p-1 text-sf-muted hover:text-sf-ink transition-colors"
                    aria-label={`移除${product.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="cart-summary border-t border-sf-line px-6 py-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-1">
                <p className="text-xs font-body text-sf-muted tracking-wide">小計</p>
                <Popover>
                  <PopoverTrigger asChild>
                    <button type="button" className="cart-subtotal-help" aria-label="查看小計說明">
                      <CircleHelp size={14} strokeWidth={1.3} aria-hidden="true" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="start" sideOffset={8} className="cart-subtotal-hint">
                    運費與優惠於結帳時計算
                  </PopoverContent>
                </Popover>
              </div>
              <p className="text-sm font-body font-medium text-sf-ink">
                NT$ {totalPrice.toLocaleString()}
              </p>
            </div>
            {activePromotion && <PromotionNotice rule={activePromotion} subtotal={totalPrice} discount={custom ? 0 : promotionDiscount(totalPrice, activePromotion)} custom={custom}/>}
            {showFreeShippingHint && (
              <p className="cart-shipping-hint">
                再選 1 件，享國內免運
              </p>
            )}
            {hasLiveClearQuartzChipsProduct && !hasClearQuartzChips && (
              <div className="cart-addon">
                <div className="flex items-start gap-3">
                  {clearQuartzChipsProduct.image && (
                    <ResponsiveImage
                      src={clearQuartzChipsProduct.image}
                      sizes="48px"
                      maxWidth={128}
                      alt={clearQuartzChipsProduct.name}
                      className="h-12 w-12 shrink-0 rounded border border-sf-line object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="cart-addon-name text-xs font-body leading-snug text-sf-ink" title={clearQuartzChipsProduct.name}>
                      {clearQuartzChipsProduct.name}
                    </p>
                    <p className="mt-1 text-[0.65rem] font-body leading-relaxed text-sf-muted">
                      讓水晶多一份日常淨化儀式
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(clearQuartzChipsProduct);
                      toast.success(`已加購：${clearQuartzChipsProduct.name}`);
                    }}
                    className="shrink-0 rounded-full border border-sf-accent px-3 py-1.5 text-[0.65rem] font-body text-sf-accent transition-colors hover:bg-sf-selected"
                  >
                    加購 +NT$ {clearQuartzChipsProduct.price.toLocaleString()}
                  </button>
                </div>
              </div>
            )}
            <Link href="/checkout/start">
              <button
                onClick={() => setIsOpen(false)}
                className="btn-primary w-full justify-center"
              >
                前往結帳
              </button>
            </Link>
            <button
              onClick={() => setIsOpen(false)}
              className="btn-ghost w-full justify-center mt-3"
            >
              繼續購物
            </button>
          </div>
        )}
      </div>
    </>
  );
}
