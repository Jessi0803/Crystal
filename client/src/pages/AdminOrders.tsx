import { usesPromotionFlow, type PromotionQuote } from "@shared/promotions";
import OrderPromotionSummary from "@/components/OrderPromotionSummary";
/**
 * 訂單管理後台
 * 路由：/admin/orders
 * 僅限 admin 角色存取
 */
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Banknote, Calendar, CheckCircle, ChevronDown, ChevronUp, Copy, CreditCard, ExternalLink, GitMerge, ImageOff, Mail, MapPin, Package, Pencil, Phone, RefreshCw, ShoppingBag, Trash2, Truck, User, XCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { formatCustomConsultationNoteForDisplay } from "@shared/customConsultationNote";
import { CUSTOM_DEPOSIT_PRODUCT_IDS, getCustomFormPath } from "@/lib/customOrderingContent";

type StatusFilter =
  | "all"
  | "pending_payment"
  | "deposit_paid"
  | "paid"
  | "transfer_pending"
  | "processing"
  | "shipped"
  | "arrived"
  | "picked_up"
  | "not_picked"
  | "completed"
  | "cancelled";

const ORDER_STATUS_CONFIG: Record<string, { label: string; className: string; dot: string }> = {
  pending_payment: { label: "待付款", className: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-400" },
  deposit_paid: { label: "已付訂金", className: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-400" },
  paid: { label: "已付款", className: "bg-green-50 text-green-700 border-green-200", dot: "bg-green-500" },
  transfer_pending: { label: "轉帳待確認", className: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-400" },
  processing: { label: "備貨中", className: "bg-purple-50 text-purple-700 border-purple-200", dot: "bg-purple-400" },
  shipped: { label: "已出貨", className: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-400" },
  arrived: { label: "已到店", className: "bg-teal-50 text-teal-700 border-teal-200", dot: "bg-teal-400" },
  picked_up: { label: "已取貨", className: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  not_picked: { label: "未取貨", className: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-400" },
  completed: { label: "已完成", className: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  cancelled: { label: "已取消", className: "bg-gray-50 text-gray-600 border-gray-200", dot: "bg-gray-400" },
};

const PAGE_SIZE_OPTIONS = [50, 100] as const;
const DEFAULT_PAGE_SIZE = 50;

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "transfer_pending", label: "轉帳待確認" },
  { key: "deposit_paid", label: "已付訂金" },
  { key: "paid", label: "已付款" },
  { key: "processing", label: "備貨中" },
  { key: "shipped", label: "已出貨" },
  { key: "arrived", label: "已到店" },
  { key: "picked_up", label: "已取貨" },
  { key: "completed", label: "已完成" },
  { key: "not_picked", label: "未取貨" },
  { key: "cancelled", label: "已取消" },
];

function StatusBadge({ status }: { status: string }) {
  const cfg = ORDER_STATUS_CONFIG[status] ?? ORDER_STATUS_CONFIG.pending_payment;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function ProductThumbnail({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex items-center justify-center border border-[oklch(0.9_0_0)] bg-[oklch(0.98_0_0)] text-[oklch(0.65_0_0)] ${className}`}
        aria-label={`${alt} 圖片無法載入`}
      >
        <ImageOff className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`border border-[oklch(0.9_0_0)] object-cover bg-white ${className}`}
      loading="lazy"
      onError={() => setHasError(true)}
    />
  );
}

type OrderSummary = {
  id: number;
  merchantTradeNo: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingMethod: string;
  buyerName: string;
  totalAmount: number;
  isPreorder: boolean;
  isCustomOrder: boolean;
  freeShippingOverride: boolean;
  createdAt: Date | string;
  itemCount: number;
  hasLogistics: boolean;
  mergeInfo: {
    groupId: number;
    mergeCode: string;
    mainOrderId: number;
    mainOrderMerchantTradeNo: string;
    role: "main" | "member";
  } | null;
  productThumbnails: {
    id: number;
    productName: string;
    productImage: string;
  }[];
};

type CustomFormLink = {
  key: string;
  productName: string;
  itemIndex: number;
  quantity: number;
  /** 一般連結：客人填過之後只能查看 */
  url: string;
  /** 帶 edit=1 的放行連結：允許重新填寫並覆蓋原內容 */
  editUrl: string;
};

function getOrderItemConfigurationDisplay(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== "object") return null;
  const value = snapshot as {
    version?: unknown;
    baseProductName?: unknown;
    spec?: { label?: unknown } | null;
    purchaseOption?: { label?: unknown } | null;
    wristSizes?: { label?: unknown; value?: unknown; unit?: unknown }[];
    clasp?: { label?: unknown } | null;
    fitPreference?: { label?: unknown } | null;
  };
  if (value.version !== 1 || typeof value.baseProductName !== "string") return null;

  const details: string[] = [];
  // 規格排最前面，店家一眼看到要做手鍊、項鍊還是吊飾
  if (value.spec && typeof value.spec.label === "string") {
    details.push(`規格：${value.spec.label}`);
  }
  if (value.purchaseOption && typeof value.purchaseOption.label === "string") {
    details.push(`方案：${value.purchaseOption.label}`);
  }
  for (const wristSize of Array.isArray(value.wristSizes) ? value.wristSizes : []) {
    if (typeof wristSize.label !== "string" || typeof wristSize.value !== "number") continue;
    details.push(`${wristSize.label} ${wristSize.value} ${wristSize.unit === "cm" ? "cm" : ""}`.trim());
  }
  if (value.clasp && typeof value.clasp.label === "string") {
    details.push(value.clasp.label);
  }
  if (value.fitPreference && typeof value.fitPreference.label === "string") {
    details.push(value.fitPreference.label);
  }

  return {
    productName: value.baseProductName,
    details: details.join(" ・ "),
  };
}

function getAdminCustomFormLinks(detail: any): CustomFormLink[] {
  if (!detail?.merchantTradeNo) return [];
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const customItems = (detail.items ?? []).filter((item: any) =>
    CUSTOM_DEPOSIT_PRODUCT_IDS.includes(item.productId)
  );

  return customItems.flatMap((item: any) => {
    const formPath = getCustomFormPath(item.productId);
    if (!formPath) return [];

    const quantity = Math.max(1, Number(item.quantity) || 1);
    return Array.from({ length: quantity }, (_, index) => {
      const itemIndex = index + 1;
      const params = new URLSearchParams({
        order: detail.merchantTradeNo,
        orderItemId: String(item.id),
        itemIndex: String(itemIndex),
      });
      const url = `${origin}${formPath}?${params.toString()}`;
      return {
        key: `${item.id}-${itemIndex}`,
        productName: item.productName,
        itemIndex,
        quantity,
        url,
        // 帶 edit=1 才能覆蓋已送出的內容（見 customFormSubmission 的 allowRewrite）
        editUrl: `${url}&edit=1`,
      };
    });
  });
}

function openBase64DocumentInNewTab(base64: string, contentType: string) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: contentType || "application/pdf" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function MergedCustomQuoteSummary({ members }: {
  members: { isCustomOrder: boolean; customQuote?: PromotionQuote | null }[];
}) {
  const customMembers = members.filter(member => member.isCustomOrder);
  if (!customMembers.length) return null;
  if (customMembers.some(member => !member.customQuote)) {
    return <p className="mt-3 border-t border-emerald-100 pt-3">合併尾款尚未完成逐單報價。</p>;
  }
  const total = customMembers.reduce((sum, member) => {
    const quote = member.customQuote!;
    return {
      finalPrice: sum.finalPrice + quote.finalPrice,
      depositPaid: sum.depositPaid + quote.depositPaid,
      paidRegularSubtotal: sum.paidRegularSubtotal + (quote.paidRegularSubtotal ?? 0),
      discount: sum.discount + quote.discount,
    };
  }, { finalPrice: 0, depositPaid: 0, paidRegularSubtotal: 0, discount: 0 });
  const remaining = total.finalPrice - total.depositPaid;
  return (
    <div className="mt-3 space-y-1 border-t border-emerald-100 pt-3">
      <p className="font-medium">合併客製尾款合計（{customMembers.length} 筆）</p>
      <p>客製商品金額 NT$ {total.finalPrice.toLocaleString()} · 已付訂金 NT$ {total.depositPaid.toLocaleString()}</p>
      {total.paidRegularSubtotal > 0 && <p>其他已付商品 NT$ {total.paidRegularSubtotal.toLocaleString()}（不重複收取）</p>}
      <p>商品尾款（活動折抵前）NT$ {remaining.toLocaleString()}</p>
      <p>逐單活動優惠合計 NT$ {total.discount.toLocaleString()}</p>
      <p className="font-medium">活動折抵後尾款 NT$ {Math.max(0, remaining - total.discount).toLocaleString()}（未計運費、優惠券及加購）</p>
      {total.discount > remaining && <p>剩餘活動優惠可繼續折抵運費，實際應付以付款頁為準。</p>}
    </div>
  );
}

function OrderRowCard({
  order,
  isExpanded,
  onToggle,
  getPaymentLabel,
  getShippingLabel,
  confirmTransfer,
  createLogistics,
  updateOrderStatus,
  deleteCancelledOrder,
  isLogisticsSandbox,
  isSelectable,
  isSelected,
  onSelectChange,
}: {
  order: OrderSummary;
  isExpanded: boolean;
  onToggle: () => void;
  getPaymentLabel: (method: string) => string;
  getShippingLabel: (method: string) => string;
  confirmTransfer: ReturnType<typeof trpc.order.confirmTransfer.useMutation>;
  createLogistics: ReturnType<typeof trpc.order.createLogistics.useMutation>;
  updateOrderStatus: ReturnType<typeof trpc.order.updateOrderStatus.useMutation>;
  deleteCancelledOrder: ReturnType<typeof trpc.order.deleteCancelledOrder.useMutation>;
  isLogisticsSandbox: boolean;
  isSelectable: boolean;
  isSelected: boolean;
  onSelectChange: (checked: boolean) => void;
}) {
  const utils = trpc.useUtils();
  const { data: detail, isLoading: detailLoading, isError: detailError, error: detailQueryError } = trpc.order.getOrderDetail.useQuery(
    { orderId: order.id },
    {
      enabled: isExpanded,
      staleTime: 0,
    }
  );

  const ecpayPaymentsForReview = detail?.ecpayPaymentsForReview ?? [];
  const createBalancePaymentLink = trpc.order.createBalancePaymentLink.useMutation({
    onSuccess: async (data) => {
      await utils.order.getOrderDetail.invalidate({ orderId: order.id });
      await utils.order.listOrders.invalidate();
      await utils.order.getStats.invalidate();
      try {
        await navigator.clipboard.writeText(data.paymentLink);
        toast.success(detail && usesPromotionFlow(detail) ? `尾款／配送連結已產生並複製，活動後商品尾款 NT$ ${data.payableAmount.toLocaleString()}（運費另計）` : `尾款／配送連結已產生並複製，商品尾款 NT$ ${data.amount.toLocaleString()}`);
      } catch {
        toast.success(`尾款／配送連結已產生：${data.paymentLink}`);
      }
    },
    onError: (err) => toast.error(err.message || "產生尾款連結失敗"),
  });

  const confirmBalanceTransfer = trpc.order.confirmBalanceTransfer.useMutation({
    onSuccess: async () => {
      await utils.order.getOrderDetail.invalidate({ orderId: order.id });
      toast.success("尾款已確認收款，訂單狀態已更新");
    },
    onError: (err) => toast.error(err.message || "確認失敗"),
  });

  const settleZeroBalance = trpc.order.settleZeroBalance.useMutation({
    onSuccess: async () => {
      await utils.order.getOrderDetail.invalidate({ orderId: order.id });
      await utils.order.listOrders.invalidate();
      await utils.order.getStats.invalidate();
      toast.success("已設定整筆免收，訂單可進入出貨流程");
    },
    onError: (err) => toast.error(err.message || "確認零尾款失敗"),
  });

  const updateFreeShippingOverride = trpc.order.updateFreeShippingOverride.useMutation({
    onSuccess: async (data) => {
      await utils.order.getOrderDetail.invalidate({ orderId: order.id });
      await utils.order.listOrders.invalidate();
      toast.success(data.freeShippingOverride ? "已設定合併尾款免運" : "已設定合併尾款加入運費");
    },
    onError: (err) => toast.error(err.message || "免運設定更新失敗"),
  });

  const printTradeDocument = trpc.order.getPrintDocument.useMutation({
    onSuccess: (data) => {
      openBase64DocumentInNewTab(data.base64, data.contentType);
      toast.success("託運單已開啟");
    },
    onError: (err) => toast.error(`託運單產生失敗：${err.message}`),
  });

  const customFormLinks = getAdminCustomFormLinks(detail);

  const copyCustomFormLink = async (url: string, label = "客製表單連結") => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`${label}已複製`);
    } catch {
      toast.error("複製失敗，請手動選取連結");
    }
  };

  const displayStatus = order.orderStatus;

  return (
    <div className="bg-white border border-[oklch(0.93_0_0)] overflow-hidden">
      <div className="flex items-stretch">
        {isSelectable && (
          <label className="flex w-12 shrink-0 cursor-pointer items-center justify-center border-r border-[oklch(0.93_0_0)] bg-[oklch(0.99_0_0)]">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(event) => onSelectChange(event.target.checked)}
              className="h-4 w-4 accent-red-600"
              aria-label={`選取訂單 ${order.merchantTradeNo}`}
            />
          </label>
        )}
        <button
          className="relative flex flex-1 flex-col items-stretch gap-3 px-4 py-4 pr-10 text-left transition-colors hover:bg-[oklch(0.98_0_0)] sm:flex-row sm:items-center sm:gap-4 sm:px-5"
          onClick={onToggle}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1 flex-wrap">
              <span className="text-xs font-mono text-[oklch(0.4_0_0)] tracking-wide">{order.merchantTradeNo}</span>
              <StatusBadge status={displayStatus} />
              {order.isPreorder && (
                <span className="text-xs bg-orange-50 text-orange-600 border border-orange-200 px-2 py-0.5 rounded-full">預購</span>
              )}
              {order.mergeInfo && (
                <span className={`inline-flex items-center gap-1 text-xs border px-2 py-0.5 rounded-full ${
                  order.mergeInfo.role === "main"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}>
                  <GitMerge className="h-3 w-3" />
                  {order.mergeInfo.role === "main" ? "合併主單" : `併入 ${order.mergeInfo.mainOrderMerchantTradeNo}`}
                </span>
              )}
              {order.freeShippingOverride && (
                <span className="text-xs bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded-full">免運覆寫</span>
              )}
            </div>
            <div className="flex items-center gap-4 text-xs font-body text-[oklch(0.5_0_0)] flex-wrap">
              <span className="flex items-center gap-1"><User className="w-3 h-3" />{order.buyerName}</span>
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(order.createdAt).toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="flex items-center gap-1"><Package className="w-3 h-3" />{order.itemCount} 件</span>
              <span>{getShippingLabel(order.shippingMethod ?? "")}</span>
            </div>
            {order.productThumbnails.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {order.productThumbnails.map((item) => (
                  <ProductThumbnail
                    key={item.id}
                    src={item.productImage}
                    alt={item.productName}
                    className="h-16 w-16 shrink-0 sm:h-20 sm:w-20"
                  />
                ))}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-end justify-between gap-3 border-t border-[oklch(0.93_0_0)] pt-3 text-right sm:block sm:border-t-0 sm:pt-0">
            <div className="text-base font-medium text-[oklch(0.1_0_0)]" style={{ fontFamily: "'Noto Sans TC', sans-serif" }}>
              NT$ {order.totalAmount.toLocaleString()}
            </div>
            <div className="text-xs font-body text-[oklch(0.6_0_0)]">{getPaymentLabel(order.paymentMethod)}</div>
          </div>
          <div className="absolute right-4 top-4 shrink-0 text-[oklch(0.6_0_0)] sm:static">
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>
      </div>

      {isExpanded && (
        <div className="border-t border-[oklch(0.93_0_0)] px-5 py-5 bg-[oklch(0.985_0_0)]">
          {detailLoading ? (
            <div className="py-8 text-center">
              <div className="w-6 h-6 border-2 border-[oklch(0.1_0_0)] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm font-body text-[oklch(0.5_0_0)]">載入訂單明細中...</p>
            </div>
          ) : detailError || !detail ? (
            <div className="border border-red-100 bg-red-50 px-4 py-3 text-sm font-body text-red-800">
              訂單明細載入失敗：{detailQueryError?.message ?? "請重新整理後再試"}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-5">
                <div>
                  <p className="text-xs tracking-[0.15em] font-body text-[oklch(0.5_0_0)] mb-3">購買人資訊</p>
                  <div className="space-y-2">
                    {[
                      { icon: <User className="w-3.5 h-3.5" />, label: "姓名", value: detail.buyerName },
                      { icon: <Mail className="w-3.5 h-3.5" />, label: "Email", value: detail.buyerEmail },
                      { icon: <Phone className="w-3.5 h-3.5" />, label: "手機", value: detail.buyerPhone },
                      { icon: <MapPin className="w-3.5 h-3.5" />, label: "配送", value: detail.cvsStoreName ? `${getShippingLabel(detail.shippingMethod ?? "")} — ${detail.cvsStoreName}` : (detail.shippingAddress ?? getShippingLabel(detail.shippingMethod ?? "")) },
                    ].map((row) => (
                      <div key={row.label} className="flex items-start gap-2 text-sm font-body">
                        <span className="text-[oklch(0.6_0_0)] mt-0.5 shrink-0">{row.icon}</span>
                        <span className="text-[oklch(0.5_0_0)] shrink-0 w-10">{row.label}</span>
                        <span className="text-[oklch(0.1_0_0)] break-all">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs tracking-[0.15em] font-body text-[oklch(0.5_0_0)] mb-3">商品明細</p>
                  <div className="space-y-4">
                    {detail.items.map((item) => {
                      const configuration = getOrderItemConfigurationDisplay(item.configurationSnapshot);
                      return (
                        <div key={item.id}>
                          <div className="min-w-0">
                            <p className="text-sm font-body text-[oklch(0.1_0_0)] break-words">
                              {configuration?.productName ?? item.productName}
                            </p>
                            <p className="text-xs font-body text-[oklch(0.5_0_0)]">
                              x{item.quantity} {configuration ? "・" : "·"} NT$ {item.subtotal.toLocaleString()}
                            </p>
                            {configuration?.details && (
                              <p className="mt-1 text-xs font-body text-[oklch(0.45_0_0)] break-words">
                                {configuration.details}
                              </p>
                            )}
                          </div>
                          {item.productImage && (
                            <ProductThumbnail
                              src={item.productImage}
                              alt={configuration?.productName ?? item.productName}
                              className="mt-3 h-48 w-48 max-w-full"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {customFormLinks.length > 0 && (
                <div className="mt-4 p-4 bg-rose-50 border border-rose-100 text-xs font-body text-rose-800">
                  <p className="font-medium mb-3">客製表單連結</p>
                  <div className="space-y-2">
                    {customFormLinks.map((link) => (
                      <div key={link.key} className="flex flex-col gap-2 border border-rose-100 bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-medium text-rose-900">
                            {link.productName}{link.quantity > 1 ? `（第 ${link.itemIndex} 件）` : ""}
                          </p>
                          <p className="mt-1 break-all font-mono text-[11px] text-rose-700">{link.url}</p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => copyCustomFormLink(link.url)}
                            className="inline-flex items-center gap-1.5 border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-100"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            複製
                          </button>
                          {/* 客人填過之後一般連結只能查看；這顆帶 edit=1，放行時才給 */}
                          <button
                            type="button"
                            onClick={() => copyCustomFormLink(link.editUrl, "可編輯連結")}
                            title="允許客人重新填寫並覆蓋原本的內容"
                            className="inline-flex items-center gap-1.5 border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 hover:bg-amber-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            複製可編輯
                          </button>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 border border-rose-200 bg-white px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            開啟
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {ecpayPaymentsForReview.length > 0 && (
                <section className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                  <h3 className="font-medium">綠界款項待客服核對</h3>
                  <p className="mt-1 text-xs">請先在綠界核對下列交易序號與金額，再處理退款。</p>
                  {detail.tradeNo && (
                    <p className="mt-2 text-xs">原訂單已入帳的綠界交易序號 <span className="font-mono">{detail.tradeNo}</span></p>
                  )}
                  <ul className="mt-3 space-y-2 text-xs">
                    {ecpayPaymentsForReview.map(payment => (
                      <li key={payment.merchantTradeNo} className="rounded border border-red-200 bg-white/70 p-2.5">
                        <p className="font-medium">
                          {payment.status === "duplicate_paid" ? "重複收款" : "付款狀態異常"} · NT$ {payment.totalAmount.toLocaleString()}
                        </p>
                        <dl className="mt-1.5 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                          <div><dt>特店交易編號</dt><dd className="break-all font-mono">{payment.merchantTradeNo}</dd></div>
                          <div><dt>綠界交易序號</dt><dd className="break-all font-mono">{payment.tradeNo}</dd></div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {((detail as any).transferReceiptUrl || detail.transferLastFive || detail.paymentMethod === "atm") && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-100 text-xs font-body text-blue-800">
                  <p className="font-medium mb-3">轉帳資料</p>
                  <div className="space-y-2">
                    <p>
                      匯款末五碼：
                      <strong className="ml-1 tracking-wider">{detail.transferLastFive || "未填寫"}</strong>
                    </p>
                    {(detail as any).transferReceiptUrl ? (
                      <a href={(detail as any).transferReceiptUrl} target="_blank" rel="noreferrer" className="block w-fit">
                        <img
                          src={(detail as any).transferReceiptUrl}
                          alt="轉帳成功截圖"
                          className="h-40 w-auto max-w-full border border-blue-200 bg-white object-contain"
                          loading="lazy"
                        />
                      </a>
                    ) : (
                      <p className="text-blue-600">未找到轉帳截圖。若這是舊訂單，可能是在截圖欄位上線前建立。</p>
                    )}
                  </div>
                </div>
              )}

              {(detail as any).mergeInfo && (
                <div className="mt-4 p-4 bg-emerald-50 border border-emerald-100 text-xs font-body text-emerald-800">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <GitMerge className="h-3.5 w-3.5" />
                    <p className="font-medium">
                      合併訂單 {(detail as any).mergeInfo.mergeCode}
                    </p>
                    <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5">
                      {(detail as any).mergeInfo.role === "main" ? "此筆為主訂單" : `主訂單 ${(detail as any).mergeInfo.mainOrderMerchantTradeNo}`}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {(detail as any).mergeInfo.members?.map((member: any) => (
                      <div key={member.orderId} className="border-b border-emerald-100 py-2 last:border-b-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono">{member.merchantTradeNo}</span>
                          <span>{member.buyerName}</span>
                          {member.isCustomOrder && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-700">客製訂單</span>}
                          {member.orderId === (detail as any).mergeInfo.mainOrderId && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">主單</span>}
                          {usesPromotionFlow(member) && member.isCustomOrder
                            ? !member.customQuote && <span>尚未輸入尾款</span>
                            : <span>訂單紀錄金額 NT$ {Number(member.totalAmount ?? 0).toLocaleString()}</span>}
                        </div>
                        {usesPromotionFlow(member) && <OrderPromotionSummary promotion={member.promotion} quote={member.customQuote} custom={member.isCustomOrder} showDetails/>}
                        {usesPromotionFlow(member) && member.customQuote && (
                          <p>此單商品尾款（活動折抵前）NT$ {(member.customQuote.finalPrice - member.customQuote.depositPaid).toLocaleString()}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  {usesPromotionFlow(detail) && <MergedCustomQuoteSummary members={(detail as any).mergeInfo.members ?? []}/>}
                  {(detail as any).mergeInfo.role === "main" && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-100 pt-3">
                      <span className="font-medium">合併尾款運費</span>
                      <button
                        type="button"
                        onClick={() => updateFreeShippingOverride.mutate({
                          orderId: detail.id,
                          freeShippingOverride: true,
                        })}
                        disabled={updateFreeShippingOverride.isPending || detail.freeShippingOverride === true}
                        className={`px-3 py-1.5 text-xs transition-colors ${
                          detail.freeShippingOverride
                            ? "bg-emerald-700 text-white"
                            : "border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-100"
                        } disabled:opacity-60`}
                      >
                        免運
                      </button>
                      <button
                        type="button"
                        onClick={() => updateFreeShippingOverride.mutate({
                          orderId: detail.id,
                          freeShippingOverride: false,
                        })}
                        disabled={updateFreeShippingOverride.isPending || detail.freeShippingOverride === false}
                        className={`px-3 py-1.5 text-xs transition-colors ${
                          !detail.freeShippingOverride
                            ? "bg-slate-700 text-white"
                            : "border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-100"
                        } disabled:opacity-60`}
                      >
                        加入運費
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-4 border-t border-[oklch(0.93_0_0)]">
                {detail.paymentStatus === "transfer_pending" && detail.balancePayment?.paymentStatus !== "transfer_pending" && (
                  <button
                    onClick={() => confirmTransfer.mutate({ orderId: detail.id })}
                    disabled={confirmTransfer.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-body hover:bg-blue-700 transition-colors disabled:opacity-60"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    確認收款
                  </button>
                )}

                {detail.isCustomOrder && detail.orderStatus === "deposit_paid" &&
                  (!(detail as any).mergeInfo || (detail as any).mergeInfo.role === "main") &&
                  detail.balancePayment?.paymentStatus !== "transfer_pending" &&
                  detail.balancePayment?.paymentStatus !== "paid" && (
                  <button
                    onClick={() => {
                      const customMembers = usesPromotionFlow(detail) ? (detail as any).mergeInfo?.members?.filter((member: any) => member.isCustomOrder) ?? [] : [];
                      if (customMembers.length > 1) {
                        const balances: { orderId: number; amount: number }[] = [];
                        for (const member of customMembers) {
                          const previous = member.customQuote ? String(member.customQuote.finalPrice - member.customQuote.depositPaid) : "";
                          const raw = window.prompt(`訂單 ${member.merchantTradeNo}：請輸入尚需補付的客製商品尾款（活動折抵前，不含已付訂金、首單一般商品與運費）`, previous);
                          if (raw === null || raw.trim() === "") return;
                          const amount = Number(raw);
                          if (!Number.isInteger(amount) || amount < 0 || amount > 10_000_000) { toast.error("請輸入 0 或大於 0 的整數尾款"); return; }
                          balances.push({ orderId: member.orderId, amount });
                        }
                        createBalancePaymentLink.mutate({ orderId: detail.id, balances });
                        return;
                      }
                      const defaultAmount = detail.balancePayment?.amount?.toString() ?? "";
                      const raw = window.prompt(
                        usesPromotionFlow(detail) ? "請輸入尚需補付的客製商品尾款（活動折抵前，不含已付訂金、首單一般商品與運費；系統自動計算優惠後產生連結）" : "請輸入商品尾款金額（可輸入 0；客人仍需透過連結填寫配送資料，運費會另外計算）",
                        defaultAmount,
                      );
                      if (raw === null || raw.trim() === "") return;
                      const amount = Number(raw);
                      if (!Number.isInteger(amount) || amount < 0) {
                        toast.error("請輸入 0 或大於 0 的整數金額");
                        return;
                      }
                      createBalancePaymentLink.mutate({ orderId: detail.id, amount });
                    }}
                    disabled={createBalancePaymentLink.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 text-white text-xs font-body hover:bg-rose-700 transition-colors disabled:opacity-60"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    {createBalancePaymentLink.isPending ? "產生中..." : "產生尾款／配送連結"}
                  </button>
                )}

                {detail.isCustomOrder && detail.orderStatus === "deposit_paid" &&
                  !detail.balancePayment &&
                  (!(detail as any).mergeInfo || (detail as any).mergeInfo.role === "main") && (
                  <button
                    type="button"
                    onClick={() => {
                      const note = window.prompt(
                        "此操作會將商品尾款與運費都設為 NT$0，且不要求客人填寫配送資料。請確認由管理員另行處理配送；可填寫備註：",
                        "整筆免收，配送資料另行處理",
                      );
                      if (note === null) return;
                      settleZeroBalance.mutate({ orderId: detail.id, note });
                    }}
                    disabled={settleZeroBalance.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 border border-emerald-300 bg-emerald-50 text-emerald-700 text-xs font-body hover:bg-emerald-100 transition-colors disabled:opacity-60"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    {settleZeroBalance.isPending ? "確認中..." : "整筆免收並完成"}
                  </button>
                )}

                {(detail.orderStatus === "paid" || detail.orderStatus === "processing") &&
                  !detail.logistics &&
                  (!detail.isCustomOrder || detail.balancePayment?.paymentStatus === "paid") &&
                  (!(detail as any).mergeInfo || (detail as any).mergeInfo.role === "main") && (
                  <button
                    onClick={() => createLogistics.mutate({ orderId: detail.id })}
                    disabled={createLogistics.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[oklch(0.1_0_0)] text-white text-xs font-body hover:bg-[oklch(0.2_0_0)] transition-colors disabled:opacity-60"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    {createLogistics.isPending ? "建立中..." : isLogisticsSandbox ? "建立沙盒物流訂單" : "建立正式物流訂單"}
                  </button>
                )}

                {detail.logistics && (
                  <div className="flex flex-col gap-2">
                    {detail.logistics.cvsPaymentNo ? (
                      <div className="flex flex-col gap-1 px-4 py-2 bg-green-50 border border-green-300 text-xs font-body">
                        <div className="flex items-center gap-1.5 text-green-700">
                          <Truck className="w-3.5 h-3.5" />
                          <span className="font-semibold">
                            {detail.logistics.logisticsSubType === "UNIMARTC2C" ? "7-11 交貨便代碼" : "超商寄貨編號"}
                          </span>
                        </div>
                        <span className="font-mono text-lg font-bold text-green-800 tracking-widest">
                          {detail.logistics.logisticsSubType === "UNIMARTC2C" && detail.logistics.cvsValidationNo
                            ? `${detail.logistics.cvsPaymentNo}${detail.logistics.cvsValidationNo}`
                            : detail.logistics.cvsPaymentNo}
                        </span>
                        {detail.logistics.cvsValidationNo && (
                          <span className="text-green-600">驗證碼：{detail.logistics.cvsValidationNo}</span>
                        )}
                        <span className="text-green-500 text-[10px]">物流編號：{detail.logistics.allPayLogisticsId ?? detail.logistics.logisticsMerchantTradeNo}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 px-4 py-2 bg-indigo-50 border border-indigo-200 text-xs font-body text-indigo-700">
                        <Truck className="w-3.5 h-3.5" />
                        物流編號：{detail.logistics.allPayLogisticsId ?? detail.logistics.logisticsMerchantTradeNo}
                        {detail.logistics.logisticsStatus === "failed" && (
                          <span className="ml-2 text-red-600 font-semibold">建立失敗</span>
                        )}
                      </div>
                    )}
                    {detail.printAvailable && (
                      <button
                        type="button"
                        onClick={() => printTradeDocument.mutate({ orderId: detail.id })}
                        disabled={printTradeDocument.isPending}
                        className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-body hover:bg-emerald-700 transition-colors"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        {printTradeDocument.isPending ? "產生中..." : "列印託運單"}
                      </button>
                    )}
                  </div>
                )}

                {detail.orderStatus !== "completed" && detail.orderStatus !== "cancelled" && (
                  <select
                    className="px-3 py-2 border border-[oklch(0.88_0_0)] text-xs font-body text-[oklch(0.4_0_0)] bg-white focus:outline-none focus:border-[oklch(0.5_0_0)]"
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      updateOrderStatus.mutate({ orderId: detail.id, status: e.target.value as any });
                      e.target.value = "";
                    }}
                  >
                    <option value="">更新狀態...</option>
                    <option value="transfer_pending">轉帳待確認</option>
                    <option value="deposit_paid">已付訂金</option>
                    <option value="paid">已付款</option>
                    <option value="processing">備貨中</option>
                    <option value="shipped">已出貨</option>
                    <option value="arrived">已到店</option>
                    <option value="picked_up">已取貨</option>
                    <option value="completed">已完成</option>
                    <option value="not_picked">未取貨</option>
                    <option value="cancelled">取消訂單</option>
                  </select>
                )}

                {detail.orderStatus === "cancelled" && (
                  <button
                    type="button"
                    onClick={() => {
                      const ok = window.confirm(`確定要刪除已取消訂單 ${detail.merchantTradeNo}？商城內的相關付款紀錄也會刪除，此操作無法復原。`);
                      if (!ok) return;
                      deleteCancelledOrder.mutate({ orderId: detail.id });
                    }}
                    disabled={deleteCancelledOrder.isPending}
                    className="flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white text-xs font-body hover:bg-red-700 transition-colors disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleteCancelledOrder.isPending ? "刪除中..." : "刪除訂單"}
                  </button>
                )}
              </div>

              {detail.logistics && (
                <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 text-xs font-body text-indigo-700">
                  <p className="font-medium mb-1">物流資訊</p>
                  <p>物流商：{detail.logistics.logisticsSubType}</p>
                  {detail.logistics.bookingNote && <p>托運單號：{detail.logistics.bookingNote}</p>}
                  {detail.logistics.cvsPaymentNo && (
                    <p>
                      {detail.logistics.logisticsSubType === "UNIMARTC2C" ? "7-11 交貨便代碼" : "超商寄貨編號"}：
                      {detail.logistics.logisticsSubType === "UNIMARTC2C" && detail.logistics.cvsValidationNo
                        ? `${detail.logistics.cvsPaymentNo}${detail.logistics.cvsValidationNo}`
                        : detail.logistics.cvsPaymentNo}
                    </p>
                  )}
                </div>
              )}

              {((detail as any).mergeInfo?.members?.some((member: any) => member.customerNote) || (detail as any).customerNote) && (
                <div className="mt-4 p-3 bg-amber-50 border border-amber-100 text-xs font-body text-amber-800">
                  <p className="font-medium mb-2">客製化諮詢內容</p>
                  {(detail as any).mergeInfo?.members?.some((member: any) => member.customerNote) ? (
                    <div className="space-y-3">
                      {(detail as any).mergeInfo.members
                        .filter((member: any) => member.customerNote)
                        .map((member: any) => (
                          <div key={member.orderId}>
                            <p className="mb-1 font-mono text-[11px] text-amber-700">{member.merchantTradeNo}</p>
                            <pre className="whitespace-pre-wrap leading-relaxed" style={{ fontFamily: "'Noto Sans TC', sans-serif" }}>
                              {formatCustomConsultationNoteForDisplay(member.customerNote)}
                            </pre>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap leading-relaxed" style={{ fontFamily: "'Noto Sans TC', sans-serif" }}>
                      {formatCustomConsultationNoteForDisplay((detail as any).customerNote)}
                    </pre>
                  )}
                </div>
              )}

              {usesPromotionFlow(detail) && !(detail as any).mergeInfo && <OrderPromotionSummary promotion={detail.promotion} quote={detail.customQuote} custom={detail.isCustomOrder} showDetails/>}
              {detail.isCustomOrder && detail.balancePayment && (
                <div className="mt-4 p-3 bg-rose-50 border border-rose-100 text-xs font-body text-rose-700">
                  <p className="font-medium mb-1">尾款資訊</p>
                  <p>尾款編號：{detail.balancePayment.merchantTradeNo}</p>
                  <p>{usesPromotionFlow(detail) ? "商品尾款（活動折抵前）" : "尾款金額"}：NT$ {detail.balancePayment.amount.toLocaleString()}</p>
                  <p>付款方式：{
                    detail.balancePayment.amount === 0 && detail.balancePayment.totalAmount === 0
                      ? "商品尾款 NT$0（待確認配送或整筆免收）"
                      : (detail.balancePayment as any).paymentMethod === "atm" ? "轉帳" : "信用卡"
                  }</p>
                  <p>尾款狀態：{
                    detail.balancePayment.paymentStatus === "paid" ? detail.balancePayment.totalAmount === 0 ? "✅ 零尾款配送已完成／整筆免收" : "✅ 已付款"
                    : (detail.balancePayment.paymentStatus as string) === "transfer_pending" ? "⏳ 轉帳待確認"
                    : detail.balancePayment.paymentStatus === "failed" ? "❌ 付款失敗"
                    : detail.balancePayment.amount === 0 ? "待填配送／確認運費" : "待付款"
                  }</p>
                  {(detail as any).balancePaymentAttempts?.length > 0 && (
                    <div className="mt-3 border-t border-rose-200 pt-2">
                      <p className="mb-1 font-medium">信用卡付款嘗試（最近 10 筆）</p>
                      <div className="space-y-2">
                        {(detail as any).balancePaymentAttempts.map((attempt: any) => {
                          const callback = attempt.ecpayNotifyData as Record<string, string> | null;
                          const statusLabel = attempt.paymentStatus === "paid"
                            ? "✅ 成功"
                            : attempt.paymentStatus === "failed"
                            ? "❌ 失敗"
                            : attempt.paymentStatus === "superseded"
                            ? "已由新嘗試取代"
                            : "處理中";
                          return (
                            <div key={attempt.merchantTradeNo} className="rounded-sm bg-white/70 px-2 py-1.5 text-[11px] leading-relaxed">
                              <div className="flex flex-wrap justify-between gap-x-3">
                                <span>{new Date(attempt.createdAt).toLocaleString("zh-TW")}</span>
                                <span>{statusLabel} · NT$ {Number(attempt.totalAmount).toLocaleString()}</span>
                              </div>
                              <p className="break-all font-mono text-rose-500">{attempt.merchantTradeNo}</p>
                              {callback?.RtnCode && <p>綠界回覆：{callback.RtnCode}{callback.RtnMsg ? ` · ${callback.RtnMsg}` : ""}</p>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {(detail.balancePayment as any).transferLastFive && (
                    <p>匯款末五碼：<strong>{(detail.balancePayment as any).transferLastFive}</strong></p>
                  )}
                  {(detail.balancePayment as any).transferReceiptUrl && (
                    <a
                      href={(detail.balancePayment as any).transferReceiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 block w-fit"
                    >
                      <img
                        src={(detail.balancePayment as any).transferReceiptUrl}
                        alt="尾款轉帳成功截圖"
                        className="h-36 w-auto max-w-full border border-rose-200 bg-white object-contain"
                        loading="lazy"
                      />
                    </a>
                  )}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(detail.balancePayment.paymentStatus as string) !== "transfer_pending" && detail.balancePayment.paymentStatus !== "paid" && (
                    <button
                      onClick={async () => {
                        const link = `${window.location.origin}/balance/${encodeURIComponent(detail.balancePayment!.merchantTradeNo)}`;
                        try {
                          await navigator.clipboard.writeText(link);
                          toast.success("尾款連結已複製");
                        } catch {
                          toast.success(link);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      複製尾款／配送連結
                    </button>
                    )}
                    {detail.balancePayment.totalAmount > 0 && detail.balancePayment.paymentStatus !== "paid" && (
                      <button
                        onClick={() => {
                          const note = window.prompt("確認已收到尾款？可填寫收款來源或備註：", "LINE 管理員確認");
                          if (note === null) return;
                          confirmBalanceTransfer.mutate({ merchantTradeNo: detail.balancePayment!.merchantTradeNo, note });
                        }}
                        disabled={confirmBalanceTransfer.isPending}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white hover:bg-green-700 transition-colors disabled:opacity-60"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        人工確認尾款已收
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminOrders() {
  const [, setLocation] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [selectedCancelledOrderIds, setSelectedCancelledOrderIds] = useState<number[]>([]);
  const [selectedMergeOrderIds, setSelectedMergeOrderIds] = useState<number[]>([]);

  const { data: dashStats, isLoading: dashStatsLoading, isFetching: dashStatsFetching, refetch: refetchDashStats } =
    trpc.order.getStats.useQuery(undefined, {
      enabled: user?.role === "admin",
      staleTime: 60_000,
    });
  const { data: envCheck } = trpc.system.envCheck.useQuery(undefined, {
    enabled: user?.role === "admin",
    staleTime: 60_000,
  });
  const { data: orders, isLoading, error: ordersError, refetch: refetchOrders, isFetching } = trpc.order.listOrders.useQuery(
    { status: statusFilter, limit: pageSize, offset: (page - 1) * pageSize },
    {
      enabled: user?.role === "admin",
      staleTime: 30_000,
    }
  );

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
    setSelectedCancelledOrderIds([]);
    setSelectedMergeOrderIds([]);
  }, [statusFilter, pageSize]);

  useEffect(() => {
    setSelectedCancelledOrderIds([]);
    setSelectedMergeOrderIds([]);
  }, [page]);

  const utils = trpc.useUtils();

  const refetchListAndStats = () => {
    void refetchOrders();
    void refetchDashStats();
  };

  const confirmTransfer = trpc.order.confirmTransfer.useMutation({
    onSuccess: async () => {
      toast.success("已確認收款，訂單更新為已付款");
      await utils.order.getOrderDetail.invalidate();
      refetchListAndStats();
    },
    onError: error => toast.error(error.message || "操作失敗，請重試"),
  });

  const createLogistics = trpc.order.createLogistics.useMutation({
    onSuccess: async (data, variables) => {
      const mode = data.sandbox ? "沙盒物流" : "正式物流";
      const cvsShipmentCode =
        data.logisticsSubType === "UNIMARTC2C" && data.cvsPaymentNo && data.cvsValidationNo
          ? `${data.cvsPaymentNo}${data.cvsValidationNo}`
          : data.cvsPaymentNo;
      const logisticsLines = [
        `${mode}訂單建立成功`,
        data.allPayLogisticsId ? `綠界物流編號：${data.allPayLogisticsId}` : null,
        cvsShipmentCode
          ? `${data.logisticsSubType === "UNIMARTC2C" ? "7-11 交貨便代碼" : "超商寄貨編號"}：${cvsShipmentCode}`
          : null,
        data.cvsValidationNo && data.logisticsSubType !== "UNIMARTC2C" ? `驗證碼：${data.cvsValidationNo}` : null,
        data.bookingNote ? `托運單號：${data.bookingNote}` : null,
        !data.allPayLogisticsId && data.logisticsId ? `系統物流編號：${data.logisticsId}` : null,
      ].filter(Boolean);
      toast.success(logisticsLines.join("\n"));
      await utils.order.getOrderDetail.invalidate({ orderId: variables.orderId });
      refetchListAndStats();
    },
    onError: (err) => toast.error(`建立物流失敗：${err.message}`),
  });

  const updateOrderStatus = trpc.order.updateOrderStatus.useMutation({
    onSuccess: () => {
      toast.success("訂單狀態已更新");
      refetchListAndStats();
    },
    onError: (err) => toast.error(err.message || "更新失敗，請重試"),
  });

  const deleteCancelledOrder = trpc.order.deleteCancelledOrder.useMutation({
    onSuccess: async () => {
      toast.success("已刪除取消訂單");
      setExpandedId(null);
      await utils.order.getOrderDetail.invalidate();
      refetchListAndStats();
    },
    onError: (err) => toast.error(err.message || "刪除失敗，請重試"),
  });

  const deleteCancelledOrders = trpc.order.deleteCancelledOrders.useMutation({
    onSuccess: async (result) => {
      toast.success(`已刪除 ${result.deletedCount} 筆取消訂單`);
      setSelectedCancelledOrderIds([]);
      setExpandedId(null);
      await utils.order.getOrderDetail.invalidate();
      refetchListAndStats();
    },
    onError: (err) => toast.error(err.message || "批次刪除失敗，請重試"),
  });

  const mergeOrdersMutation = trpc.order.mergeOrders.useMutation({
    onSuccess: async (result) => {
      toast.success(`已合併訂單，主訂單：${result.mainOrderMerchantTradeNo}`);
      setSelectedMergeOrderIds([]);
      setExpandedId(result.mainOrderId);
      await utils.order.getOrderDetail.invalidate();
      refetchListAndStats();
    },
    onError: (err) => toast.error(err.message || "合併訂單失敗，請重試"),
  });

  // 未登入 → 導向登入
  if (!authLoading && !user) {
    window.location.href = getLoginUrl();
    return null;
  }

  // 已登入但非 admin → 顯示無權限
  if (!authLoading && user && user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[oklch(0.97_0_0)] flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl mb-2 text-[oklch(0.1_0_0)]" style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}>
            無存取權限
          </h1>
          <p className="text-sm font-body text-[oklch(0.5_0_0)] mb-6">此頁面僅限管理員存取。</p>
          <button className="btn-primary" onClick={() => setLocation("/")}>返回首頁</button>
        </div>
      </div>
    );
  }

  const allOrders = orders?.items ?? [];
  const mergeableStatuses = new Set(["pending_payment", "deposit_paid", "paid", "processing"]);
  const isMergeSelectableOrder = (order: OrderSummary) =>
    statusFilter !== "cancelled" &&
    mergeableStatuses.has(order.orderStatus) &&
    !order.hasLogistics &&
    !order.mergeInfo;
  const selectableMergeOrderIds = allOrders.filter(isMergeSelectableOrder).map((order) => order.id);
  const selectedMergeOrderIdSet = new Set(selectedMergeOrderIds);
  const selectedMergeOrders = allOrders.filter((order) => selectedMergeOrderIdSet.has(order.id));
  const selectedMergeCustomCount = selectedMergeOrders.filter((order) => order.isCustomOrder).length;
  const canMergeSelectedOrders = selectedMergeOrderIds.length >= 2;
  const allPageMergeSelected =
    selectableMergeOrderIds.length > 0 &&
    selectableMergeOrderIds.every((orderId) => selectedMergeOrderIdSet.has(orderId));
  const selectableCancelledOrderIds =
    statusFilter === "cancelled" ? allOrders.filter((order) => order.orderStatus === "cancelled").map((order) => order.id) : [];
  const selectedCancelledOrderIdSet = new Set(selectedCancelledOrderIds);
  const selectedCount = selectedCancelledOrderIds.length;
  const allPageCancelledSelected =
    selectableCancelledOrderIds.length > 0 &&
    selectableCancelledOrderIds.every((orderId) => selectedCancelledOrderIdSet.has(orderId));
  const totalOrders = orders?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startItem = totalOrders === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = totalOrders === 0 ? 0 : Math.min(currentPage * pageSize, totalOrders);
  const stats = {
    paid: (dashStats as any)?.paid ?? 0,
    transferPending: dashStats?.transferPending ?? 0,
    depositPaid: (dashStats as any)?.depositPaid ?? 0,
    revenue: dashStats?.totalRevenue ?? 0,
  };

  const getPaymentLabel = (method: string) => {
    if (method === "credit") return "信用卡";
    if (method === "atm") return "銀行轉帳";
    if (method === "paypal") return "PayPal";
    return method;
  };

  const getShippingLabel = (method: string) => {
    if (method === "cvs_711") return "7-11 超商";
    if (method === "cvs_family") return "全家超商";
    if (method === "home") return "宅配";
    return method;
  };

  const toggleCancelledOrderSelection = (orderId: number, checked: boolean) => {
    setSelectedCancelledOrderIds((current) => {
      if (checked) return current.includes(orderId) ? current : [...current, orderId];
      return current.filter((id) => id !== orderId);
    });
  };

  const toggleMergeOrderSelection = (orderId: number, checked: boolean) => {
    setSelectedMergeOrderIds((current) => {
      if (checked) return current.includes(orderId) ? current : [...current, orderId];
      return current.filter((id) => id !== orderId);
    });
  };

  const selectAllMergeOrdersOnPage = () => {
    setSelectedMergeOrderIds((current) => Array.from(new Set([...current, ...selectableMergeOrderIds])));
  };

  const clearMergeOrderSelection = () => {
    setSelectedMergeOrderIds([]);
  };

  const mergeSelectedOrders = () => {
    if (!canMergeSelectedOrders) {
      toast.error("請至少選取兩筆訂單");
      return;
    }
    const customOrder = selectedMergeOrderIds
      .map((orderId) => allOrders.find((order) => order.id === orderId))
      .find((order) => order?.isCustomOrder);
    const latestOrder = selectedMergeOrders.reduce((latest, order) =>
      new Date(order.createdAt).getTime() > new Date(latest.createdAt).getTime() ? order : latest
    );
    const mainOrder = customOrder ?? latestOrder;
    const mainRule = customOrder ? "最先選取的客製化訂單" : "最晚建立的訂單";
    const confirmed = window.confirm(
      `確定要合併 ${selectedMergeOrderIds.length} 筆訂單嗎？${mainRule} ${mainOrder?.merchantTradeNo ?? ""} 會成為主訂單。合併後預設免運，也可以在主訂單內改成加入運費。`
    );
    if (!confirmed) return;
    mergeOrdersMutation.mutate({ orderIds: selectedMergeOrderIds });
  };

  const selectAllCancelledOrdersOnPage = () => {
    setSelectedCancelledOrderIds((current) => Array.from(new Set([...current, ...selectableCancelledOrderIds])));
  };

  const clearCancelledOrderSelection = () => {
    setSelectedCancelledOrderIds([]);
  };

  const bulkDeleteCancelledOrders = () => {
    if (selectedCancelledOrderIds.length === 0) return;
    const confirmed = window.confirm(`確定要刪除選取的 ${selectedCancelledOrderIds.length} 筆已取消訂單嗎？商城內的相關付款紀錄也會刪除，此操作無法復原。`);
    if (!confirmed) return;
    deleteCancelledOrders.mutate({ orderIds: selectedCancelledOrderIds });
  };

  const getPageNumbers = () => {
    const pages: Array<number | "ellipsis"> = [];
    const addPage = (value: number | "ellipsis") => pages.push(value);

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) addPage(i);
      return pages;
    }

    addPage(1);
    if (currentPage > 3) addPage("ellipsis");
    for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
      addPage(i);
    }
    if (currentPage < totalPages - 2) addPage("ellipsis");
    addPage(totalPages);
    return pages;
  };

  return (
    <div className="min-h-screen bg-[oklch(0.97_0_0)]">
      {/* Header */}
      <div className="bg-white border-b border-[oklch(0.93_0_0)] sticky top-14 lg:top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.2em] text-[oklch(0.58_0_0)]">ORDER MANAGEMENT</p>
            <h1 className="mt-1 text-lg text-[oklch(0.1_0_0)]" style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}>
              訂單管理
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetchListAndStats()}
              disabled={isFetching || dashStatsFetching}
              className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap border border-[oklch(0.88_0_0)] px-3 text-xs font-body text-[oklch(0.5_0_0)] transition-colors hover:text-[oklch(0.1_0_0)] disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetching || dashStatsFetching ? "animate-spin" : ""}`}
              />
              重新整理
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { label: "已付款", value: stats.paid, icon: <Package className="w-4 h-4" />, color: "text-[oklch(0.4_0_0)]" },
            { label: "轉帳待確認", value: stats.transferPending, icon: <Banknote className="w-4 h-4" />, color: "text-blue-600" },
            { label: "已付訂金", value: stats.depositPaid, icon: <Truck className="w-4 h-4" />, color: "text-amber-600" },
            { label: "總營收", value: `NT$ ${stats.revenue.toLocaleString()}`, icon: <CreditCard className="w-4 h-4" />, color: "text-[oklch(0.72_0.09_70)]" },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-[oklch(0.93_0_0)] p-5">
              <div className={`flex items-center gap-2 mb-2 ${stat.color}`}>
                {stat.icon}
                <span className="text-xs tracking-widest font-body text-[oklch(0.5_0_0)]">{stat.label}</span>
              </div>
              <div className={`text-2xl font-medium ${stat.color}`} style={{ fontFamily: "'Noto Sans TC', sans-serif" }}>
                {dashStatsLoading ? "…" : stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-0 mb-6 border-b border-[oklch(0.93_0_0)] overflow-x-auto">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-4 py-2.5 text-xs tracking-widest font-body transition-colors border-b-2 -mb-px whitespace-nowrap ${
                statusFilter === tab.key
                  ? "border-[oklch(0.1_0_0)] text-[oklch(0.1_0_0)]"
                  : "border-transparent text-[oklch(0.5_0_0)] hover:text-[oklch(0.3_0_0)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] font-body text-[oklch(0.5_0_0)] mb-4 -mt-2">
          目前顯示第 {currentPage} / {totalPages} 頁，共 {totalOrders} 筆；本頁 {startItem}-{endItem} 筆。
        </p>

        {statusFilter !== "cancelled" && allOrders.length > 0 && (
          <div className="mb-4 flex flex-col gap-3 border border-emerald-100 bg-emerald-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs font-body text-emerald-800">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allPageMergeSelected}
                  onChange={(event) => {
                    if (event.target.checked) {
                      selectAllMergeOrdersOnPage();
                    } else {
                      clearMergeOrderSelection();
                    }
                  }}
                  className="h-4 w-4 accent-emerald-600"
                />
                選取本頁可合併訂單
              </label>
              <span>已選 {selectedMergeOrderIds.length} 筆</span>
              <span>客製化 {selectedMergeCustomCount} 筆</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={clearMergeOrderSelection}
                disabled={selectedMergeOrderIds.length === 0 || mergeOrdersMutation.isPending}
                className="border border-emerald-200 bg-white px-3 py-2 text-xs font-body text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50"
              >
                清除選取
              </button>
              <button
                type="button"
                onClick={mergeSelectedOrders}
                disabled={!canMergeSelectedOrders || mergeOrdersMutation.isPending}
                className="inline-flex items-center gap-1.5 bg-emerald-700 px-3 py-2 text-xs font-body text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
              >
                <GitMerge className="h-3.5 w-3.5" />
                {mergeOrdersMutation.isPending ? "合併中..." : "合併選取訂單"}
              </button>
            </div>
          </div>
        )}

        {statusFilter === "cancelled" && allOrders.length > 0 && (
          <div className="mb-4 flex flex-col gap-3 border border-red-100 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs font-body text-red-800">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allPageCancelledSelected}
                  onChange={(event) => {
                    if (event.target.checked) {
                      selectAllCancelledOrdersOnPage();
                    } else {
                      clearCancelledOrderSelection();
                    }
                  }}
                  className="h-4 w-4 accent-red-600"
                />
                選取本頁已取消訂單
              </label>
              <span>已選 {selectedCount} 筆</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={clearCancelledOrderSelection}
                disabled={selectedCount === 0 || deleteCancelledOrders.isPending}
                className="border border-red-200 bg-white px-3 py-2 text-xs font-body text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
              >
                清除選取
              </button>
              <button
                type="button"
                onClick={bulkDeleteCancelledOrders}
                disabled={selectedCount === 0 || deleteCancelledOrders.isPending}
                className="inline-flex items-center gap-1.5 bg-red-600 px-3 py-2 text-xs font-body text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleteCancelledOrders.isPending ? "刪除中..." : "刪除選取訂單"}
              </button>
            </div>
          </div>
        )}

        {/* Orders List */}
        {isLoading || authLoading ? (
          <div className="bg-white border border-[oklch(0.93_0_0)] p-12 text-center">
            <div className="w-8 h-8 border-2 border-[oklch(0.1_0_0)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm font-body text-[oklch(0.5_0_0)]">載入訂單中...</p>
          </div>
        ) : ordersError ? (
          <div className="bg-white border border-red-200 p-12 text-center">
            <XCircle className="w-10 h-10 text-red-400 mx-auto mb-4" />
            <p className="text-sm font-body text-red-700 mb-2">載入訂單失敗</p>
            <p className="text-xs font-body text-red-500 break-all">{ordersError.message}</p>
          </div>
        ) : allOrders.length === 0 ? (
          <div className="bg-white border border-[oklch(0.93_0_0)] p-16 text-center">
            <ShoppingBag className="w-10 h-10 text-[oklch(0.85_0_0)] mx-auto mb-4" />
            <p className="text-sm font-body text-[oklch(0.5_0_0)]">目前沒有符合條件的訂單</p>
          </div>
        ) : (
          <div className="space-y-2">
            {allOrders.map((order) => {
              return (
                <OrderRowCard
                  key={order.id}
                  order={order}
                  isExpanded={expandedId === order.id}
                  onToggle={() => setExpandedId(expandedId === order.id ? null : order.id)}
                  getPaymentLabel={getPaymentLabel}
                  getShippingLabel={getShippingLabel}
                  confirmTransfer={confirmTransfer}
                  createLogistics={createLogistics}
                  updateOrderStatus={updateOrderStatus}
                  deleteCancelledOrder={deleteCancelledOrder}
                  isLogisticsSandbox={Boolean(envCheck?.ecpayLogisticsSandbox)}
                  isSelectable={
                    statusFilter === "cancelled"
                      ? order.orderStatus === "cancelled"
                      : isMergeSelectableOrder(order)
                  }
                  isSelected={
                    statusFilter === "cancelled"
                      ? selectedCancelledOrderIdSet.has(order.id)
                      : selectedMergeOrderIdSet.has(order.id)
                  }
                  onSelectChange={(checked) => {
                    if (statusFilter === "cancelled") {
                      toggleCancelledOrderSelection(order.id, checked);
                    } else {
                      toggleMergeOrderSelection(order.id, checked);
                    }
                  }}
                />
              );
            })}
          </div>
        )}

        {!isLoading && !ordersError && totalOrders > 0 && (
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-sm font-body text-[oklch(0.5_0_0)]">
              <span>每頁</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="px-3 py-2 border border-[oklch(0.88_0_0)] bg-white text-sm text-[oklch(0.4_0_0)] focus:outline-none focus:border-[oklch(0.5_0_0)]"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size} 筆
                  </option>
                ))}
              </select>
            </div>

            <Pagination className="mx-0 w-auto justify-start sm:justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (currentPage > 1) {
                        setExpandedId(null);
                        setPage(currentPage - 1);
                      }
                    }}
                    aria-disabled={currentPage === 1}
                    className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                  />
                </PaginationItem>

                {getPageNumbers().map((pageNumber, index) => (
                  pageNumber === "ellipsis" ? (
                    <PaginationItem key={`ellipsis-${index}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={pageNumber}>
                      <PaginationLink
                        href="#"
                        isActive={pageNumber === currentPage}
                        onClick={(e) => {
                          e.preventDefault();
                          setExpandedId(null);
                          setPage(pageNumber);
                        }}
                      >
                        {pageNumber}
                      </PaginationLink>
                    </PaginationItem>
                  )
                ))}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (currentPage < totalPages) {
                        setExpandedId(null);
                        setPage(currentPage + 1);
                      }
                    }}
                    aria-disabled={currentPage === totalPages}
                    className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
    </div>
  );
}
