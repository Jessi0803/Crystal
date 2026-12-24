import OrderPromotionSummary from "@/components/OrderPromotionSummary";
/**
 * 訂單結果頁面
 * 路由：/order/:merchantTradeNo
 * 顯示訂單狀態：待付款 / 轉帳待確認 / 已付款 / 付款失敗
 */
import { useEffect, useRef, useState } from "react";
import { useParams, useLocation, useSearch } from "wouter";
import {
  CheckCircle,
  Clock,
  XCircle,
  ShieldCheck,
  ArrowRight,
  Package,
  Banknote,
  Truck,
  Sparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import OrderTransferProof from "@/components/OrderTransferProof";
import { getCustomFormEntries } from "@/lib/customFormEntries";
import { GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getSavedOrderAccess,
  saveOrderAccess,
  type SavedOrderAccess,
} from "@/lib/orderAccess";

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "待付款",
  deposit_paid: "已付訂金",
  paid: "已付款・待出貨",
  processing: "備貨中",
  shipped: "已出貨",
  arrived: "已到店",
  picked_up: "已取貨",
  not_picked: "未取貨",
  completed: "已完成",
  cancelled: "已取消",
};

export default function OrderResult() {
  const { merchantTradeNo } = useParams<{ merchantTradeNo: string }>();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const paypalCaptureStarted = useRef(false);
  const [isCustomReminderOpen, setIsCustomReminderOpen] = useState(false);
  const [dismissedCustomReminderOrderNo, setDismissedCustomReminderOrderNo] =
    useState("");
  const [orderAccess, setOrderAccess] = useState<SavedOrderAccess>(() =>
    getSavedOrderAccess(merchantTradeNo)
  );
  const [accessEmail, setAccessEmail] = useState("");

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = trpc.order.getOrder.useQuery(
    {
      merchantTradeNo: merchantTradeNo ?? "",
      accessToken: orderAccess.accessToken,
      buyerEmail: orderAccess.buyerEmail,
    },
    {
      enabled: !!merchantTradeNo,
      // 訪客在新裝置開訂單連結時 localStorage 沒有 accessToken，getOrder 會回 401。
      // 若沿用 React Query 的預設 retry: 3 加上固定輪詢，查詢永遠不會結束，
      // isLoading 就一直是 true，畫面卡在「查詢訂單中…」而走不到下面的 Email
      // 驗證表單；每次重試還會吃掉 order-access 的失敗額度（8 次 / 15 分鐘），
      // 幾秒內就被 429 擋住。所以未授權時不重試、也不再輪詢。
      retry: (failureCount, err) =>
        err.data?.code !== "UNAUTHORIZED" && failureCount < 2,
      // 輪詢是為了等金流回調更新狀態，只對已經看得到訂單的人有意義
      refetchInterval: query => (query.state.error ? false : 5000),
    }
  );

  useEffect(() => {
    setOrderAccess(getSavedOrderAccess(merchantTradeNo));
  }, [merchantTradeNo]);

  const capturePayPal = trpc.order.capturePayPal.useMutation({
    onSuccess: data => {
      refetch();
      if (merchantTradeNo) {
        window.history.replaceState({}, "", `/order/${merchantTradeNo}`);
      }
      if (!data.alreadyPaid) {
        toast.success("付款完成");
      }
    },
    onError: e => {
      paypalCaptureStarted.current = false;
      toast.error(e.message || "PayPal 扣款失敗");
    },
  });

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("paypal_cancel") === "1") {
      toast.info("已取消 PayPal 付款");
      if (merchantTradeNo) {
        window.history.replaceState({}, "", `/order/${merchantTradeNo}`);
      }
      return;
    }
    if (params.get("paypal_return") !== "1" || !merchantTradeNo) return;
    const token = params.get("token");
    if (!token) return;
    if (paypalCaptureStarted.current) return;
    paypalCaptureStarted.current = true;
    capturePayPal.mutate({ merchantTradeNo, paypalOrderId: token });
  }, [search, merchantTradeNo, capturePayPal.mutate]);

  const getStatusConfig = () => {
    if (!order) return null;

    if (order.paymentStatus === "failed" || order.orderStatus === "cancelled") {
      return {
        icon: <XCircle className="w-12 h-12 text-red-400" />,
        title: order.paymentStatus === "failed" ? "付款失敗" : "訂單已取消",
        desc:
          order.paymentStatus === "failed"
            ? "付款未成功，請重新嘗試或選擇其他付款方式。"
            : "此訂單已取消。",
        color: "text-red-600",
        bg: "bg-red-50",
      };
    }
    if (order.paymentStatus === "transfer_pending" || (order.paymentMethod === "atm" && order.paymentStatus === "pending")) {
      return {
        icon: <Banknote className="w-12 h-12 text-sf-accent" />,
        title: order.paymentStatus === "pending" ? "等待轉帳付款" : "等待轉帳確認",
        desc: order.paymentStatus === "pending"
          ? "請依照下方資訊完成匯款，並送出末五碼與成功截圖。"
          : "我們已收到您的匯款資訊，確認收款後將更新訂單狀態。",
        color: "text-sf-accent",
        bg: "bg-sf-cream",
      };
    }
    if (
      (order.paymentStatus === "confirmed" || order.paymentStatus === "paid") &&
      order.orderStatus === "deposit_paid"
    ) {
      return {
        icon: <CheckCircle className="w-12 h-12 text-rose-500" />,
        title: "訂金付款成功",
        desc: "訂金已收妥，請確認下方訂製需求表單，後續由設計師與你聯繫。",
        color: "text-rose-600",
        bg: "bg-rose-50",
      };
    }
    if (order.orderStatus === "shipped") {
      return {
        icon: <Truck className="w-12 h-12 text-purple-500" />,
        title: "已出貨",
        desc: "您的飾品已安排寄送，請留意配送與取件通知。",
        color: "text-purple-600",
        bg: "bg-purple-50",
      };
    }
    if (order.orderStatus === "arrived") {
      return {
        icon: <Package className="w-12 h-12 text-amber-500" />,
        title: "包裹已到店",
        desc: "您的水晶已抵達門市，請盡快前往領取！",
        color: "text-amber-600",
        bg: "bg-amber-50",
      };
    }
    if (order.orderStatus === "picked_up") {
      return {
        icon: <CheckCircle className="w-12 h-12 text-emerald-500" />,
        title: "已取貨",
        desc: "感謝您的取貨，祝您配戴愉快！",
        color: "text-emerald-600",
        bg: "bg-emerald-50",
      };
    }
    if (order.orderStatus === "not_picked") {
      return {
        icon: <Package className="w-12 h-12 text-orange-500" />,
        title: "未取貨",
        desc: "物流顯示包裹未取貨或已退回，請聯繫我們協助後續處理。",
        color: "text-orange-600",
        bg: "bg-orange-50",
      };
    }
    if (order.orderStatus === "completed") {
      return {
        icon: <CheckCircle className="w-12 h-12 text-emerald-500" />,
        title: "訂單已完成",
        desc: "感謝您的購買，希望水晶能為您帶來滿滿的能量！",
        color: "text-emerald-600",
        bg: "bg-emerald-50",
      };
    }
    if (order.paymentStatus === "confirmed" || order.paymentStatus === "paid") {
      return {
        icon: <CheckCircle className="w-12 h-12 text-green-500" />,
        title: "付款完成",
        desc: pendingCustomFormEntries.some(entry => entry.item.productId === GIFT_BUNDLE_2027_PRODUCT_ID)
          ? "請填寫下方的大禮包訂製需求，設計師收到後會開始安排設計。"
          : "感謝您的購買，我們將盡快為您處理出貨事宜。",
        color: "text-green-600",
        bg: "bg-green-50",
      };
    }
    // 預設：待付款
    return {
      icon: <Clock className="w-12 h-12 text-amber-400" />,
      title: "等待付款中",
      desc: "正在等待付款確認，請稍候...",
      color: "text-amber-600",
      bg: "bg-amber-50",
    };
  };

  const getPaymentMethodLabel = () => {
    if (!order) return "";
    if (order.paymentMethod === "credit") return "信用卡 / Apple Pay";
    if (order.paymentMethod === "atm") return "轉帳";
    if (order.paymentMethod === "paypal") return "PayPal";
    return order.paymentMethod;
  };

  const bankInfo = order?.bankInfo;
  // 與會員中心共用同一份判斷（client/src/lib/customFormEntries.ts）
  const customFormEntries = getCustomFormEntries(order);
  const pendingCustomFormEntries = customFormEntries.filter(entry => !entry.isSubmitted);
  const showCustomFormSection = customFormEntries.length > 0;
  const shouldPromptForCustomForm =
    showCustomFormSection && pendingCustomFormEntries.length > 0;

  useEffect(() => {
    const orderNo = order?.merchantTradeNo ?? "";
    if (
      !shouldPromptForCustomForm ||
      !orderNo ||
      dismissedCustomReminderOrderNo === orderNo
    )
      return;
    setIsCustomReminderOpen(true);
  }, [
    shouldPromptForCustomForm,
    dismissedCustomReminderOrderNo,
    order?.merchantTradeNo,
  ]);

  const handleCustomReminderOpenChange = (open: boolean) => {
    setIsCustomReminderOpen(open);
    if (!open && order?.merchantTradeNo) {
      setDismissedCustomReminderOrderNo(order.merchantTradeNo);
    }
  };

  const getShippingMethodLabel = () => {
    if (!order) return "";
    if (order.shippingMethod === "cvs_711")
      return `7-11 超商取貨${order.cvsStoreName ? `（${order.cvsStoreName}）` : ""}`;
    if (order.shippingMethod === "cvs_family")
      return `全家超商取貨${order.cvsStoreName ? `（${order.cvsStoreName}）` : ""}`;
    if (order.shippingMethod === "home") {
      const addr = order.shippingAddress?.replace(/\n/g, " ") ?? "";
      return `宅配${addr ? `（${addr}）` : ""}`;
    }
    return order.shippingMethod ?? "";
  };

  if (isLoading) {
    return (
      <div className="transaction-empty min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-sf-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-body text-sf-muted">
            查詢訂單中...
          </p>
        </div>
      </div>
    );
  }

  if (isError) {
    const requiresVerification = error?.data?.code === "UNAUTHORIZED";
    return (
      <div className="transaction-empty min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        {/* 需要驗證不是錯誤，用紅色叉叉會讓客人誤以為訂單不存在 */}
        {requiresVerification ? (
          <ShieldCheck className="w-12 h-12 text-sf-accent mb-4" />
        ) : (
          <XCircle className="w-12 h-12 text-red-400 mb-4" />
        )}
        <p
          className="text-xl mb-2"
          style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}
        >
          {requiresVerification ? "驗證訪客訂單" : "查詢訂單失敗"}
        </p>
        <p className="text-sm font-body text-sf-muted mb-8">
          訂單編號：{merchantTradeNo}
          <br />
          {requiresVerification
            ? "請輸入建立訂單時使用的 Email。"
            : "伺服器暫時無法取得訂單資訊，請稍後重試。"}
        </p>
        {requiresVerification && (
          <form
            className="w-full max-w-sm mb-6"
            onSubmit={event => {
              event.preventDefault();
              const buyerEmail = accessEmail.trim();
              if (!buyerEmail || !merchantTradeNo) return;
              saveOrderAccess(merchantTradeNo, undefined, buyerEmail);
              setOrderAccess({ buyerEmail });
            }}
          >
            <input
              type="email"
              required
              value={accessEmail}
              onChange={event => setAccessEmail(event.target.value)}
              placeholder="訂購 Email"
              className="w-full border border-black/20 px-4 py-3 mb-3"
            />
            <button className="btn-primary w-full" type="submit">
              驗證並查看訂單
            </button>
          </form>
        )}
        <div className="flex gap-3">
          {!requiresVerification && (
            <button className="btn-primary" onClick={() => refetch()}>
              重新查詢
            </button>
          )}
          <button className="btn-outline" onClick={() => setLocation("/")}>
            返回首頁
          </button>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="transaction-empty min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <XCircle className="w-12 h-12 text-red-400 mb-4" />
        <p
          className="text-xl mb-2"
          style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}
        >
          找不到訂單
        </p>
        <p className="text-sm font-body text-sf-muted mb-8">
          訂單編號：{merchantTradeNo}
        </p>
        <button className="btn-primary" onClick={() => setLocation("/")}>
          返回首頁
        </button>
      </div>
    );
  }

  const statusConfig = getStatusConfig()!;

  return (
    <div className="transaction-page order-result-page min-h-screen bg-white">
      {/* Header */}
      <div className="transaction-page-label border-b border-sf-line py-4 px-4 sm:px-8">
        <div className="max-w-2xl mx-auto">
          <span className="text-xs tracking-widest font-body text-sf-muted">
            ORDER DETAILS / 訂單確認
          </span>
        </div>
      </div>

      <div className="transaction-content max-w-2xl mx-auto px-4 sm:px-8 py-12">
        {capturePayPal.isPending && (
          <div className="mb-6 p-4 border border-amber-200 bg-amber-50 text-sm font-body text-amber-900 text-center">
            正在完成 PayPal 扣款，請勿關閉此頁面…
          </div>
        )}
        {/* Status Card */}
        <div className="transaction-status p-8 text-center mb-8">
          <div className="transaction-status-icon flex justify-center mb-4">{statusConfig.icon}</div>
          <p className="editorial-kicker">YOUR ORDER / LAFLEUR</p>
          <h1
            className="text-2xl mb-2 text-sf-ink"
            style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}
          >
            {statusConfig.title}
          </h1>
          <p className="text-sm font-body text-sf-muted">
            {statusConfig.desc}
          </p>
          {(order.paymentStatus === "pending" ||
            order.paymentStatus === "transfer_pending") && (
            <p className="text-xs font-body text-sf-muted mt-3">
              頁面每 5 秒自動更新訂單狀態
            </p>
          )}
        </div>

        <Dialog
          open={isCustomReminderOpen && shouldPromptForCustomForm}
          onOpenChange={handleCustomReminderOpenChange}
        >
              <DialogContent className="storefront-dialog max-w-2xl border border-sf-line bg-sf-cream p-0 shadow-2xl shadow-[rgb(75_52_44/0.12)]">
            <div className="border-b border-sf-line px-6 pb-5 pt-7 sm:px-8 sm:pt-8">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-sf-accent shadow-sm ring-1 ring-sf-line">
                <Sparkles className="h-5 w-5" />
              </div>
              <DialogTitle className="text-2xl font-body font-medium leading-snug tracking-wide text-sf-ink">
                接下來，告訴我們你的故事
              </DialogTitle>
              <DialogDescription className="mt-3 text-sm font-body leading-relaxed text-sf-text">
                大約需要 3–5 分鐘，我們會根據你提供的內容開始專屬設計。
              </DialogDescription>
              <div className="mt-4 border-l-2 border-brand-blush bg-white/70 px-4 py-3">
                <p className="text-xs font-body leading-relaxed text-sf-text">
                  客製商品將於資料填寫完成後開始計算製作工作天；若尚未完成資料填寫，訂單會先保留，暫不進入設計階段。
                </p>
              </div>
            </div>
            <div className="space-y-3 px-6 py-5 sm:px-8 sm:py-6">
              {pendingCustomFormEntries.map(({ item, formUrl }) => {
                if (!formUrl) return null;
                return (
                  <button
                    key={`${item.id}-${item.itemIndex}`}
                    className="group flex w-full items-center justify-between gap-4 rounded-md border border-sf-line bg-white px-5 py-4 text-left transition-colors hover:border-sf-accent hover:bg-sf-selected"
                    onClick={() => setLocation(formUrl)}
                  >
                    <span className="min-w-0">
                      <span className="mb-1 block text-[0.68rem] font-body tracking-[0.16em] text-brand-blush">
                        填寫訂製需求
                      </span>
                      <span className="block text-sm font-body font-medium leading-relaxed text-sf-ink">
                        {item.productName}
                        {item.quantity > 1 ? `（第 ${item.itemIndex} 件）` : ""}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-sf-text transition-transform group-hover:translate-x-1" />
                  </button>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>

        {/*
          常駐的客製表單入口。上面的彈窗關掉後就不會再出現，
          客人填到一半離開會找不到路回來，所以這裡一定要有一個不會消失的入口。
        */}
        {showCustomFormSection && (
          <div className="transaction-next-step rounded-md border border-sf-line bg-white p-5 mb-6">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-sf-accent" strokeWidth={1.5} />
              <div className="w-full min-w-0">
                <p className="mb-1 text-sm font-body font-medium text-sf-ink">訂製需求表單</p>
                <p className="mb-4 text-xs font-body leading-relaxed text-sf-muted">
                  {pendingCustomFormEntries.length > 0
                    ? "填寫完成後，設計師才會開始為你進行設計。"
                    : "所有表單都已送出，設計師已經收到你的需求。"}
                </p>

                <div className="space-y-2">
                  {customFormEntries.map(({ item, isSubmitted, formUrl }) => {
                    if (!formUrl) return null;
                    return (
                      <div
                        key={`persistent-${item.id}-${item.itemIndex}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-sf-line bg-sf-cream px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-body text-sf-ink">
                            {item.productName}
                            {item.quantity > 1 ? `（第 ${item.itemIndex} 件）` : ""}
                          </p>
                          <p
                            className={`mt-0.5 text-[0.68rem] font-body tracking-[0.08em] ${
                              isSubmitted ? "text-emerald-700" : "text-brand-blush"
                            }`}
                          >
                            {isSubmitted ? "已送出" : "尚未填寫"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLocation(formUrl)}
                          className={isSubmitted ? "btn-ghost shrink-0" : "btn-primary shrink-0"}
                        >
                          {isSubmitted ? "查看內容" : "填寫訂製需求"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 轉帳資訊 */}
        {order.paymentMethod === "atm" &&
          bankInfo && ["pending", "transfer_pending"].includes(order.paymentStatus) && (
            <div className="rounded-md border border-sf-line bg-sf-cream p-5 mb-6">
              <div className="flex items-start gap-3">
                <Banknote className="w-5 h-5 text-sf-accent shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-body font-medium text-sf-ink mb-3">
                    轉帳資訊
                  </p>
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm font-body">
                      <span className="text-sf-muted">銀行</span>
                      <span className="font-medium text-sf-ink">
                        {bankInfo.bankName}
                      </span>
                    </div>
                    {bankInfo.accountName && (
                      <div className="flex justify-between text-sm font-body">
                        <span className="text-sf-muted">戶名</span>
                        <span className="font-medium text-sf-ink">
                          {bankInfo.accountName}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-body">
                      <span className="text-sf-muted">帳號</span>
                      <span className="font-medium text-sf-ink tracking-wider">
                        {bankInfo.accountNumber}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-body border-t border-sf-line pt-2 mt-2">
                      <span className="text-sf-muted">轉帳金額</span>
                      <span className="font-bold text-sf-ink">
                        NT$ {order.totalAmount.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {order.paymentStatus === "pending" && <OrderTransferProof merchantTradeNo={order.merchantTradeNo} access={orderAccess} onSuccess={() => { refetch(); }} />}
                  <div className="rounded-md text-sm font-body text-sf-text bg-sf-selected px-3 py-2 text-center">
                    {order.transferLastFive ? (
                      <>
                        已收到您的匯款末五碼：
                        <strong>{order.transferLastFive}</strong>
                        ，設計師確認後將更新訂單狀態。
                      </>
                    ) : (
                      "請完成轉帳後，於上方送出匯款資訊。"
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Order Info */}
        <div className="transaction-details">
        <div className="transaction-card border border-sf-line p-6 mb-6">
          <h2 className="text-xs tracking-[0.2em] font-body mb-4 pb-3 border-b border-sf-line">
            訂單資訊
          </h2>
          <div className="space-y-3">
            {[
              { label: "訂單編號", value: order.merchantTradeNo },
              { label: "付款方式", value: getPaymentMethodLabel() },
              { label: "配送方式", value: getShippingMethodLabel() },
              {
                label: "付款狀態",
                value:
                  order.paymentStatus === "paid" ||
                  order.paymentStatus === "confirmed"
                    ? "已付款"
                    : order.paymentStatus === "transfer_pending"
                      ? "轉帳待確認"
                      : order.paymentStatus === "pending"
                        ? "待付款"
                        : order.paymentStatus === "failed"
                          ? "付款失敗"
                          : "已取消",
              },
              {
                label: "訂單狀態",
                value:
                  ORDER_STATUS_LABEL[order.orderStatus] ?? order.orderStatus,
              },
              {
                label: "訂單金額",
                value: `NT$ ${order.totalAmount.toLocaleString()}`,
              },
              { label: "購買人", value: order.buyerName },
              { label: "Email", value: order.buyerEmail },
              { label: "手機", value: order.buyerPhone },
              ...(order.isPreorder
                ? [{ label: "備註", value: "預購商品" }]
                : []),
              ...(order.paidAt
                ? [
                    {
                      label: "付款時間",
                      value: new Date(order.paidAt).toLocaleString("zh-TW"),
                    },
                  ]
                : []),
            ].map(row => (
              <div
                key={row.label}
                className="transaction-info-row flex justify-between text-sm font-body"
              >
                <span className="text-sf-muted">{row.label}</span>
                <span className="text-sf-ink font-medium text-right max-w-[60%] break-all">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 商品明細 */}
        {order.items && order.items.length > 0 && (
          <div className="transaction-card border border-sf-line p-6 mb-6">
            <h2 className="text-xs tracking-[0.2em] font-body mb-4 pb-3 border-b border-sf-line">
              商品明細
            </h2>
            <OrderPromotionSummary promotion={order.promotion} quote={order.customQuote} custom={order.isCustomOrder}/>
            <div className="space-y-3">
              {order.items.map((item: any) => (
                <div
                  key={item.id}
                  className="transaction-product-row flex justify-between items-center text-sm font-body"
                >
                  <div className="flex items-center gap-3">
                    {item.productImage && (
                      <img
                        src={item.productImage}
                        alt={item.productName}
                        className="w-10 h-10 object-cover"
                      />
                    )}
                    <div>
                      <p className="text-sf-ink">
                        {item.productName}
                        {item.isPreorder && (
                          <span className="text-sf-muted">
                            （預購）
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-sf-muted">
                        x {item.quantity}
                      </p>
                    </div>
                  </div>
                  <p className="font-medium">
                    NT$ {item.subtotal.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        </div>
        {/* Actions */}
        <div className="transaction-actions flex flex-col sm:flex-row gap-3">
          <button
            className="btn-primary flex-1 flex items-center justify-center gap-2"
            onClick={() => setLocation("/products")}
          >
            繼續購物 <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            className="btn-outline flex-1"
            onClick={() => setLocation("/")}
          >
            返回首頁
          </button>
        </div>

        {/* Sandbox Note */}
        {order.paymentMethod === "credit" && order.paymentSandbox && (
          <div className="mt-8 p-4 bg-sf-cream border border-sf-line">
            <p className="text-xs font-body text-sf-muted font-medium mb-1">
              沙盒測試環境
            </p>
            <p className="text-xs font-body text-sf-muted">
              目前為綠界沙盒測試模式，所有交易均為模擬，不會產生真實扣款。
              正式上線前請替換為正式商店憑證。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
