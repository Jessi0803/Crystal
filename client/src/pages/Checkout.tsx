import { isReviewDemo } from "@/review/config";
import { submitECPayPayment } from "@/lib/ecpayPayment";
import PromotionNotice from "@/components/PromotionNotice";
import { promotionDiscount } from "@shared/promotions";
/**
 * 結帳頁面
 * 流程：填寫購買人資料 → 選擇配送方式（超商/宅配；客製訂金不需填）→ 選擇付款方式（信用卡/轉帳）→ 送出訂單
 * 物流類型：C2C 店到店（UNIMARTC2C / FAMIC2C）
 */
import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  CreditCard,
  Store,
  ShieldCheck,
  Lock,
  Banknote,
  MapPin,
  Home,
  Globe,
  ImageUp,
  TicketPercent,
  X,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { saveOrderAccess } from "@/lib/orderAccess";
import { formatCouponDate, formatCouponMinimum } from "@/lib/coupons";
import { calcCouponDiscount } from "@shared/coupons";
import { toast } from "sonner";
import {
  AU_STATE_OPTIONS,
  OVERSEAS_COUNTRY_EN,
  overseasPostalRequired,
  US_STATE_OPTIONS,
  validateOverseasAddress,
} from "@shared/overseasAddress";
import {
  OVERSEAS_SHIP_COUNTRY_LABELS,
  OVERSEAS_SHIP_COUNTRY_OPTIONS,
  isOverseasShipCountryCode,
} from "@shared/overseasShipping";
import { calcCheckoutFees, OVERSEAS_SHIPPING_FEES } from "@shared/checkoutFees";
import { CUSTOM_PRODUCT_IDS } from "@shared/const";
import { CUSTOM_SPECS } from "@shared/customSpecs";
import { STORE_BANK_INFO } from "@/lib/storeBankInfo";
import { getPurchaseOptionImage } from "@/lib/purchaseOptions";

type PaymentMethod = "credit" | "atm";
type ShippingMethod = "cvs_711" | "home";
type CheckoutRegion = "domestic" | "overseas";

// 同分頁跳轉去綠界選店前，把結帳表單暫存起來，回來時還原（手機 / LINE 內建
// 瀏覽器不支援 popup + window.close，必須用整頁跳轉，所以要自己保住表單）。
const CHECKOUT_FORM_KEY = "checkout_form_state";

function compressTransferReceipt(
  file: File
): Promise<{ dataBase64: string; contentType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 1600;
      let { width, height } = img;
      if (width > MAX || height > MAX) {
        if (width > height) {
          height = Math.round((height * MAX) / width);
          width = MAX;
        } else {
          width = Math.round((width * MAX) / height);
          height = MAX;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      resolve({
        dataBase64: dataUrl.split(",")[1] ?? "",
        contentType: "image/jpeg",
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("截圖讀取失敗，請重新選擇圖片"));
    };
    img.src = url;
  });
}

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { items, totalPrice, clearCart } = useCart();
  const hasCustomDepositItem =
    items.length > 0 &&
    items.some(item => CUSTOM_PRODUCT_IDS.includes(item.product.id));
  const customConsultationNotes = items
    .filter(item => CUSTOM_PRODUCT_IDS.includes(item.product.id))
    .map(item => item.customConsultationNote?.trim())
    .filter((note): note is string => Boolean(note));
  const customConsultationNote =
    customConsultationNotes.length > 0
      ? customConsultationNotes.join("\n\n")
      : (sessionStorage.getItem("customConsultationNote") ?? undefined);
  const isCustomDepositCheckout = hasCustomDepositItem;
  const displayShippingFee = !isCustomDepositCheckout;

  const [checkoutRegion, setCheckoutRegion] =
    useState<CheckoutRegion>("domestic");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("credit");
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>("home");

  const [form, setForm] = useState({
    buyerName: "",
    buyerEmail: "",
    buyerPhone: "",
    shippingZip: "",
    shippingCity: "",
    shippingDistrict: "",
    shippingDetail: "",
    intlCountry: "",
    intlAddrLine1: "",
    intlAddrLine2: "",
    intlCity: "",
    intlState: "",
    intlPostalCode: "",
    transferLastFive: "",
  });
  const [transferReceipt, setTransferReceipt] = useState<{
    dataBase64: string;
    contentType: string;
    filename: string;
    previewUrl: string;
  } | null>(null);
  const { data: liveProducts = [] } = trpc.product.list.useQuery(undefined, {
    enabled: items.length > 0,
  });
  const twoItemFreeShippingEligibilityByProductId = useMemo(
    () =>
      new Map(
        liveProducts.map(product => [
          product.id,
          product.twoItemFreeShippingEligible,
        ])
      ),
    [liveProducts]
  );
  const getTwoItemFreeShippingEligibility = (
    productId: string,
    fallback?: boolean
  ) => twoItemFreeShippingEligibilityByProductId.get(productId) ?? fallback;
  // 計算總件數與費用
  const overseasCode = isOverseasShipCountryCode(form.intlCountry)
    ? form.intlCountry
    : null;
  const feeSummary = calcCheckoutFees({
    items: items.map(i => ({
      id: i.id,
      baseProductId: i.product.id,
      name: i.product.name,
      price: i.unitPrice,
      quantity: i.quantity,
      twoItemFreeShippingEligible: getTwoItemFreeShippingEligibility(
        i.product.id,
        i.product.twoItemFreeShippingEligible
      ),
    })),
    checkoutRegion,
    shippingMethod,
    paymentMethod: checkoutRegion === "overseas" ? "paypal" : paymentMethod,
    overseasCountry: overseasCode,
    buyerEmail: form.buyerEmail,
  });
  const shippingFee = isCustomDepositCheckout ? 0 : feeSummary.shippingFee;
  const { data: activePromotion, isLoading: promotionLoading, error: promotionError } = trpc.promotions.active.useQuery(undefined, { refetchInterval: 30_000, refetchOnWindowFocus: true });
  const activityDiscount = isCustomDepositCheckout ? 0 : promotionDiscount(totalPrice, activePromotion);
  const finalTotal = (isCustomDepositCheckout ? totalPrice : feeSummary.total) - activityDiscount;
  // 超商選店資訊（由綠界地圖回傳）
  const [cvsStore, setCvsStore] = useState<{
    storeId: string;
    storeName: string;
    cvsType: string;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createAndPay = trpc.order.createAndPay.useMutation();
  const { data: sessionUser } = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();

  // 會員優惠券：前端只負責選擇與預覽，實際折抵由伺服器重新驗證與計算
  const [selectedCouponId, setSelectedCouponId] = useState<number | null>(null);
  const { data: myCoupons = [] } = trpc.coupons.mine.useQuery(undefined, {
    enabled: Boolean(sessionUser),
  });
  const couponOptions = myCoupons
    .filter(coupon => !isCustomDepositCheckout && coupon.displayStatus === "available")
    .map(coupon => ({
      coupon,
      preview: calcCouponDiscount({ subtotal: totalPrice - activityDiscount, shippingFee, coupon }),
    }));
  const selectedCoupon = couponOptions.find(option => option.coupon.id === selectedCouponId);
  const appliedCoupon = selectedCoupon?.preview.ok ? selectedCoupon : null;
  const couponDiscount = appliedCoupon?.preview.ok ? appliedCoupon.preview.discount : 0;
  const payableTotal = appliedCoupon?.preview.ok ? appliedCoupon.preview.total : finalTotal;

  // 購物車或運費變動後，已選的券不再適用時取消選取
  useEffect(() => {
    if (selectedCouponId != null && !appliedCoupon && myCoupons.length > 0) {
      setSelectedCouponId(null);
    }
  }, [selectedCouponId, appliedCoupon, myCoupons.length]);

  // 已登入時帶入帳號 Email，避免與會員中心訂單比對不一致
  //
  // 姓名刻意不帶入：buyerName 會成為綠界的 ReceiverName（見 server/routers/order.ts
  // 的 normalizeReceiverName），超商取貨要核對證件。會員名稱常是暱稱或 LINE 顯示名稱，
  // 自動帶入會讓顧客直接送出而領不到貨。會員中心的訂單比對只看 userId 與 buyerEmail
  // （server/memberOrderAccess.ts），不看姓名，所以不帶入不影響比對。
  useEffect(() => {
    const email = sessionUser?.email;
    if (!email) return;
    setForm(f => ({
      ...f,
      buyerEmail: f.buyerEmail.trim() === "" ? email : f.buyerEmail,
    }));
  }, [sessionUser?.email]);

  // 套用綠界回傳的門市資訊
  const cvsWindowRef = useRef<Window | null>(null);
  const transferReceiptInputRef = useRef<HTMLInputElement>(null);
  const applyStore = useRef(
    (payload: { storeId?: string; storeName?: string; cvsType?: string }) => {
      if (!payload?.storeId && !payload?.storeName) return;
      setCvsStore({
        storeId: payload.storeId ?? "",
        storeName: payload.storeName ?? "",
        cvsType: payload.cvsType ?? "",
      });
      setShippingMethod("cvs_711");
      toast.success(`已選擇門市：${payload.storeName ?? ""}`);
      if (cvsWindowRef.current && !cvsWindowRef.current.closed) {
        cvsWindowRef.current.close();
      }
    }
  ).current;

  // 同分頁跳轉回來：綠界選完門市後，cvs-map-reply 會 302 導回 /checkout
  // 並把門市資訊帶在 query string。這條路不依賴 popup / opener / window.close，
  // 桌機、手機、LINE 內建瀏覽器都能穩定運作。
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const storeId = sp.get("cvsStoreId");
    const storeName = sp.get("cvsStoreName");
    if (!storeId && !storeName) return;

    // 還原跳轉前暫存的表單內容
    try {
      const raw = sessionStorage.getItem(CHECKOUT_FORM_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.checkoutRegion) setCheckoutRegion(saved.checkoutRegion);
        if (saved.paymentMethod) setPaymentMethod(saved.paymentMethod);
        if (saved.shippingMethod) setShippingMethod(saved.shippingMethod);
        if (saved.form) setForm(f => ({ ...f, ...saved.form }));
        if (typeof saved.selectedCouponId === "number") setSelectedCouponId(saved.selectedCouponId);
      }
    } catch {
      /* ignore */
    } finally {
      sessionStorage.removeItem(CHECKOUT_FORM_KEY);
    }

    applyStore({
      storeId: storeId ?? "",
      storeName: storeName ?? "",
      cvsType: sp.get("cvsType") ?? "",
    });

    // 清掉網址上的 query，避免重新整理時重複套用
    window.history.replaceState({}, "", window.location.pathname);
  }, [applyStore]);

  // 後備：若某些瀏覽器仍把選店開成新分頁，沿用 BroadcastChannel / postMessage 接收
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "CVS_STORE_SELECTED") applyStore(event.data);
    };
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("cvs_store_selected");
      channel.onmessage = event => {
        if (event.data?.type === "CVS_STORE_SELECTED") applyStore(event.data);
      };
    }
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      channel?.close();
    };
  }, [applyStore]);

  // 購物車空時導回
  if (items.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <p
          className="text-2xl mb-4"
          style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}
        >
          購物車是空的
        </p>
        <p className="text-sm text-sf-muted mb-8">
          請先選擇商品後再進行結帳
        </p>
        <button
          className="btn-primary"
          onClick={() => setLocation("/products")}
        >
          前往選購
        </button>
      </div>
    );
  }

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.buyerName.trim()) errs.buyerName = "請輸入姓名";
    if (
      !form.buyerEmail.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.buyerEmail)
    )
      errs.buyerEmail = "請輸入有效的 Email";
    if (
      checkoutRegion === "domestic" &&
      paymentMethod === "atm" &&
      !/^\d{5}$/.test(form.transferLastFive.trim())
    ) {
      errs.transferLastFive = "請輸入銀行帳號末五碼";
    }
    if (
      checkoutRegion === "domestic" &&
      paymentMethod === "atm" &&
      !transferReceipt
    ) {
      errs.transferReceipt = "請上傳轉帳成功截圖";
    }

    if (isCustomDepositCheckout) {
      if (
        !form.buyerPhone.trim() ||
        !/^09\d{8}$/.test(form.buyerPhone.replace(/\s/g, ""))
      )
        errs.buyerPhone = "請輸入有效的手機號碼（09xxxxxxxx）";
    } else if (checkoutRegion === "domestic") {
      if (
        !form.buyerPhone.trim() ||
        !/^09\d{8}$/.test(form.buyerPhone.replace(/\s/g, ""))
      )
        errs.buyerPhone = "請輸入有效的手機號碼（09xxxxxxxx）";
      if (shippingMethod === "cvs_711" && !cvsStore)
        errs.cvsStore = "請選擇超商門市";
      if (shippingMethod === "home") {
        if (!form.shippingZip.trim() || !/^\d{3,6}$/.test(form.shippingZip))
          errs.shippingZip = "請輸入有效郵遞區號";
        if (!form.shippingCity.trim()) errs.shippingCity = "請輸入縣市";
        if (!form.shippingDistrict.trim())
          errs.shippingDistrict = "請輸入鄉鎮市區";
        if (!form.shippingDetail.trim())
          errs.shippingDetail = "請輸入詳細地址（路名門牌）";
      }
    } else {
      if (!form.buyerPhone.trim() || form.buyerPhone.trim().length < 8)
        errs.buyerPhone = "請輸入聯絡電話（至少 8 碼）";
      for (const it of validateOverseasAddress({
        intlCountry: form.intlCountry,
        intlAddrLine1: form.intlAddrLine1,
        intlAddrLine2: form.intlAddrLine2,
        intlCity: form.intlCity,
        intlState: form.intlState,
        intlPostalCode: form.intlPostalCode,
      })) {
        errs[it.path as string] = it.message;
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      if (promotionLoading || promotionError) { toast.error("優惠資訊載入中，請稍候或重新整理後再結帳"); return; }
      const result = await createAndPay.mutateAsync({
        checkoutRegion: isCustomDepositCheckout ? "domestic" : checkoutRegion,
        buyerName: form.buyerName,
        buyerEmail: form.buyerEmail,
        buyerPhone: form.buyerPhone,
        paymentMethod,
        shippingMethod: isCustomDepositCheckout
          ? "home"
          : checkoutRegion === "overseas"
            ? "home"
            : shippingMethod,
        cvsStoreId:
          !isCustomDepositCheckout && checkoutRegion === "domestic"
            ? cvsStore?.storeId
            : undefined,
        cvsStoreName:
          !isCustomDepositCheckout && checkoutRegion === "domestic"
            ? cvsStore?.storeName
            : undefined,
        cvsType:
          !isCustomDepositCheckout && checkoutRegion === "domestic"
            ? cvsStore?.cvsType
            : undefined,
        shippingAddress:
          !isCustomDepositCheckout &&
          checkoutRegion === "domestic" &&
          shippingMethod === "home"
            ? `${form.shippingCity}${form.shippingDistrict}${form.shippingDetail}`
            : undefined,
        receiverZipCode:
          !isCustomDepositCheckout &&
          checkoutRegion === "domestic" &&
          shippingMethod === "home"
            ? form.shippingZip
            : undefined,
        intlCountry:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlCountry
            : undefined,
        intlAddrLine1:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlAddrLine1
            : undefined,
        intlAddrLine2:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlAddrLine2
            : undefined,
        intlCity:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlCity
            : undefined,
        intlState:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlState
            : undefined,
        intlPostalCode:
          !isCustomDepositCheckout && checkoutRegion === "overseas"
            ? form.intlPostalCode
            : undefined,
        transferLastFive:
          checkoutRegion === "domestic" && paymentMethod === "atm"
            ? form.transferLastFive.trim()
            : undefined,
        transferReceiptImageBase64:
          checkoutRegion === "domestic" && paymentMethod === "atm"
            ? transferReceipt?.dataBase64
            : undefined,
        transferReceiptImageContentType:
          checkoutRegion === "domestic" && paymentMethod === "atm"
            ? transferReceipt?.contentType
            : undefined,
        transferReceiptImageFilename:
          checkoutRegion === "domestic" && paymentMethod === "atm"
            ? transferReceipt?.filename
            : undefined,
        items: items.map(i => ({
          id: i.id,
          baseProductId: i.product.id,
          purchaseOptionId: i.purchaseOptionId,
          purchaseOptionLabel: i.purchaseOptionLabel,
          specCode: i.specCode,
          wristSize: i.wristSize,
          wristSizeSelections: i.wristSizeSelections,
          claspType: i.claspType,
          fitPreference: i.fitPreference,
          name: `${i.product.name}${i.specCode ? `（${CUSTOM_SPECS[i.specCode].label}）` : ""}${i.purchaseOptionLabel ? `（${i.purchaseOptionLabel}）` : ""}${i.wristSize ? `（手圍 ${i.wristSize}cm）` : ""}${i.wristSizeSelections?.map(selection => `（${selection.label} ${selection.value}cm）`).join("") ?? ""}${i.claspType === "lobster" ? "（龍蝦扣）" : i.claspType === "magnetic" ? "（磁扣）" : ""}${i.fitPreference === "just-right" ? "（剛好）" : i.fitPreference === "loose" ? "（微鬆）" : ""}`,
          price: i.unitPrice,
          quantity: i.quantity,
          image: getPurchaseOptionImage(i.product, i.purchaseOptionId),
          isPreorder: i.isPreorder,
          twoItemFreeShippingEligible: getTwoItemFreeShippingEligibility(
            i.product.id,
            i.product.twoItemFreeShippingEligible
          ),
        })),
        origin: window.location.origin,
        customerNote: hasCustomDepositItem ? customConsultationNote : undefined,
        memberCouponId: appliedCoupon?.coupon.id,
        expectedPromotion: { id: activePromotion?.id ?? null, discount: activityDiscount, subtotal: totalPrice },
      });

      saveOrderAccess(
        result.merchantTradeNo,
        result.orderAccessToken,
        form.buyerEmail
      );

      clearCart();
      if (hasCustomDepositItem) {
        sessionStorage.removeItem("customConsultationNote");
      }

      if (result.kind === "atm") {
        setLocation(`/order/${result.merchantTradeNo}`);
        return;
      }

      if (result.kind === "paypal") {
        window.location.href = result.approvalUrl;
        return;
      }

      if (
        result.kind === "ecpay_credit" &&
        result.paymentURL &&
        result.paymentParams
      ) {
        submitECPayPayment(result.paymentURL, result.paymentParams);
      }
    } catch (err: unknown) {
      console.error(err);
      const msg =
        err &&
        typeof err === "object" &&
        "message" in err &&
        typeof (err as { message: string }).message === "string"
          ? (err as { message: string }).message
          : "建立訂單失敗，請稍後再試";
      toast.error(msg);
      if (appliedCoupon && msg.includes("優惠券")) {
        setSelectedCouponId(null);
        void utils.coupons.mine.invalidate();
      }
    }
  };

  const handleTransferReceiptChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("請上傳圖片格式的轉帳成功截圖");
      e.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("截圖請小於 10MB");
      e.target.value = "";
      return;
    }
    try {
      const compressed = await compressTransferReceipt(file);
      setTransferReceipt({
        ...compressed,
        filename: file.name,
        previewUrl: URL.createObjectURL(file),
      });
      setErrors(prev => {
        const next = { ...prev };
        delete next.transferReceipt;
        return next;
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "截圖讀取失敗，請重新選擇圖片"
      );
      e.target.value = "";
    }
  };

  const clearTransferReceipt = () => {
    if (transferReceipt?.previewUrl)
      URL.revokeObjectURL(transferReceipt.previewUrl);
    setTransferReceipt(null);
    if (transferReceiptInputRef.current)
      transferReceiptInputRef.current.value = "";
  };

  // 綠界超商選店：用「同分頁整頁跳轉」而非彈出視窗，桌機/手機/LINE 內建瀏覽器都能用。
  // 跳轉前先把表單暫存，回來時（cvs-map-reply 會 302 導回 /checkout?cvsStoreId=...）還原。
  const handleSelectCvsStore = () => {
    if (isReviewDemo) {
      toast.info("示範模式不開啟實際超商選店服務");
      return;
    }
    try {
      sessionStorage.setItem(
        CHECKOUT_FORM_KEY,
        JSON.stringify({ checkoutRegion, paymentMethod, shippingMethod, form, selectedCouponId })
      );
    } catch {
      /* 暫存失敗仍可繼續，只是回來時表單需重填 */
    }
    const subType = "UNIMARTC2C";
    const tradeNo = `MAP${Date.now()}`;
    const clientReturn = encodeURIComponent(window.location.pathname);
    const mapURL = `/api/ecpay/cvs-map?tradeNo=${encodeURIComponent(tradeNo)}&subType=${subType}&clientReturn=${clientReturn}`;
    window.location.href = mapURL;
  };

  const inputClass = (field: string) =>
    `w-full border px-4 py-3 text-sm font-body focus:outline-none transition-colors ${
      errors[field]
        ? "border-red-400 focus:border-red-500"
        : "border-sf-line-strong focus:border-sf-accent"
    }`;

  const setRegion = (r: CheckoutRegion) => {
    setCheckoutRegion(r);
    if (r === "overseas") {
      setShippingMethod("home");
      setCvsStore(null);
    }
  };

  const submitDisabled =
    createAndPay.isPending ||
    (checkoutRegion === "domestic" &&
      paymentMethod === "atm" &&
      (!/^\d{5}$/.test(form.transferLastFive.trim()) || !transferReceipt));

  return (
    <div className="checkout-page min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-sf-line py-4 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button
            onClick={() => setLocation("/")}
            className="flex items-center gap-1.5 text-xs tracking-widest font-body text-sf-muted hover:text-sf-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回
          </button>
          <span className="text-sf-line-strong">/</span>
          <span className="text-xs tracking-widest font-body">結帳</span>
        </div>
      </div>

      <div className="checkout-content max-w-5xl mx-auto px-4 sm:px-8 py-10">
        <header className="checkout-heading"><p>CHECKOUT / LAFLEUR</p><h1>完成你的選物</h1><p>確認配送與付款資訊，讓喜歡的飾品來到日常裡。</p></header>
        <div className="checkout-layout grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
          {/* Left: Form */}
          <form
            onSubmit={handleSubmit}
            className="checkout-form order-2 space-y-8 lg:order-1"
          >
            {/* 配送地區 */}
            {!isCustomDepositCheckout && (
              <section>
                <h2 className="text-sm tracking-[0.2em] font-body mb-5 pb-3 border-b border-sf-line">
                  配送地區
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRegion("domestic")}
                    aria-pressed={checkoutRegion === "domestic"}
                    className={`checkout-choice flex items-start gap-3 rounded-md p-4 border text-left transition-all ${
                      checkoutRegion === "domestic"
                        ? "border-sf-accent bg-sf-selected"
                        : "border-sf-line-strong hover:border-sf-accent/50"
                    }`}
                  >
                    <Home className="w-5 h-5 mt-0.5 shrink-0 text-sf-text" />
                    <div>
                      <p className="text-sm font-body font-medium text-sf-ink">
                        台灣（國內）
                      </p>
                      <p className="text-xs font-body text-sf-muted mt-0.5">
                        7-11 取貨、宅配；信用卡／轉帳
                      </p>
                    </div>
                    <div
                      className={`ml-auto w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                        checkoutRegion === "domestic"
                          ? "border-sf-accent"
                          : "border-sf-line-strong"
                      }`}
                    >
                      {checkoutRegion === "domestic" && (
                        <div className="w-2 h-2 rounded-full bg-sf-accent" />
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegion("overseas")}
                    aria-pressed={checkoutRegion === "overseas"}
                    className={`checkout-choice flex items-start gap-3 rounded-md p-4 border text-left transition-all ${
                      checkoutRegion === "overseas"
                        ? "border-sf-accent bg-sf-selected"
                        : "border-sf-line-strong hover:border-sf-accent/50"
                    }`}
                  >
                    <Globe className="w-5 h-5 mt-0.5 shrink-0 text-sf-text" />
                    <div>
                      <p className="text-sm font-body font-medium text-sf-ink">
                        海外
                      </p>
                      <p className="text-xs font-body text-sf-muted mt-0.5">
                        國際宅配＋PayPal 付款
                      </p>
                    </div>
                    <div
                      className={`ml-auto w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                        checkoutRegion === "overseas"
                          ? "border-sf-accent"
                          : "border-sf-line-strong"
                      }`}
                    >
                      {checkoutRegion === "overseas" && (
                        <div className="w-2 h-2 rounded-full bg-sf-accent" />
                      )}
                    </div>
                  </button>
                </div>
                {checkoutRegion === "overseas" && (
                  <p className="mt-3 text-xs font-body text-sf-text leading-relaxed">
                    海外訂單僅提供國際宅配與 PayPal
                    付款；宅配僅限馬來西亞、香港、新加坡、美國、英國、澳洲。
                  </p>
                )}
              </section>
            )}

            {/* 購買人資訊 */}
            <section>
              <h2 className="text-sm tracking-[0.2em] font-body mb-5 pb-3 border-b border-sf-line">
                購買人資訊
              </h2>
              <div className="space-y-4">
                <div>
                  <label htmlFor="checkout-buyerName" className="block text-xs tracking-widest font-body text-sf-text mb-1">
                    姓名（請填寫證件上的姓名） <span className="text-red-400">*</span>
                  </label>
                  <p className="text-xs font-body text-sf-muted mb-2 leading-relaxed">
                    此姓名會作為收件人；為避免影響取件，請填寫與取件證件相符的姓名。
                  </p>
                  <input
                    type="text"
                    placeholder="請輸入真實姓名"
                    id="checkout-buyerName" autoComplete="name" aria-invalid={Boolean(errors.buyerName)}
                    value={form.buyerName}
                    onChange={e =>
                      setForm(f => ({ ...f, buyerName: e.target.value }))
                    }
                    className={inputClass("buyerName")}
                  />
                  {errors.buyerName && (
                    <p className="text-xs text-red-400 mt-1">
                      {errors.buyerName}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="checkout-buyerEmail" className="block text-xs tracking-widest font-body text-sf-text mb-2">
                    Email <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="訂單確認信將寄至此信箱"
                    id="checkout-buyerEmail" autoComplete="email" aria-invalid={Boolean(errors.buyerEmail)}
                    value={form.buyerEmail}
                    onChange={e =>
                      setForm(f => ({ ...f, buyerEmail: e.target.value }))
                    }
                    className={inputClass("buyerEmail")}
                  />
                  {errors.buyerEmail && (
                    <p className="text-xs text-red-400 mt-1">
                      {errors.buyerEmail}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="checkout-buyerPhone" className="block text-xs tracking-widest font-body text-sf-text mb-2">
                    {isCustomDepositCheckout || checkoutRegion === "domestic"
                      ? "手機號碼"
                      : "聯絡電話"}{" "}
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="tel"
                    placeholder={
                      isCustomDepositCheckout || checkoutRegion === "domestic"
                        ? "09xxxxxxxx"
                        : "含國碼或當地號碼"
                    }
                    id="checkout-buyerPhone" autoComplete="tel" aria-invalid={Boolean(errors.buyerPhone)}
                    value={form.buyerPhone}
                    onChange={e =>
                      setForm(f => ({ ...f, buyerPhone: e.target.value }))
                    }
                    className={inputClass("buyerPhone")}
                  />
                  {errors.buyerPhone && (
                    <p className="text-xs text-red-400 mt-1">
                      {errors.buyerPhone}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 配送方式 */}
            {!isCustomDepositCheckout && (
              <section>
                <h2 className="text-sm tracking-[0.2em] font-body mb-5 pb-3 border-b border-sf-line">
                  {checkoutRegion === "overseas"
                    ? "收件地址（國際宅配）"
                    : "配送方式"}
                </h2>
                {checkoutRegion === "domestic" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        key: "home" as ShippingMethod,
                        icon: <Home className="w-5 h-5" />,
                        title: "宅配到府",
                        desc: "黑貓宅急便（NT$ 130）",
                      },
                      {
                        key: "cvs_711" as ShippingMethod,
                        icon: <Store className="w-5 h-5" />,
                        title: "7-11 取貨",
                        desc: "超商取貨，先付款再取貨（NT$ 60）",
                      },
                    ].map(opt => (
                      <button
                        key={opt.key}
                        aria-pressed={shippingMethod === opt.key}
                        type="button"
                        onClick={() => {
                          setShippingMethod(opt.key);
                          setCvsStore(null);
                        }}
                        className={`checkout-choice flex items-start gap-3 rounded-md p-4 border text-left transition-all ${
                          shippingMethod === opt.key
                            ? "border-sf-accent bg-sf-selected"
                            : "border-sf-line-strong hover:border-sf-accent/50"
                        }`}
                      >
                        <span className="text-sf-text mt-0.5 shrink-0">
                          {opt.icon}
                        </span>
                        <div>
                          <p className="text-sm font-body font-medium text-sf-ink">
                            {opt.title}
                          </p>
                          <p className="text-xs font-body text-sf-muted mt-0.5">
                            {opt.desc}
                          </p>
                        </div>
                        <div
                          className={`ml-auto w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                            shippingMethod === opt.key
                              ? "border-sf-accent"
                              : "border-sf-line-strong"
                          }`}
                        >
                          {shippingMethod === opt.key && (
                            <div className="w-2 h-2 rounded-full bg-sf-accent" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {checkoutRegion === "overseas" && (
                  <div className="p-4 border border-sf-line-strong bg-sf-cream mb-4">
                    <p className="text-sm font-body font-medium text-sf-ink mb-1">
                      國際宅配
                    </p>
                    <p className="text-xs font-body text-sf-muted">
                      僅配送馬來西亞、香港、新加坡、美國、英國、澳洲。
                    </p>
                  </div>
                )}

                {/* 超商選店 */}
                {checkoutRegion === "domestic" &&
                  shippingMethod === "cvs_711" && (
                    <div className="mt-4">
                      {cvsStore ? (
                        <div className="flex items-center justify-between p-3 border border-green-200 bg-green-50">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-green-600" />
                            <span className="text-sm font-body text-green-800">
                              已選擇：{cvsStore.storeName}（門市代號：
                              {cvsStore.storeId}）
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCvsStore(null)}
                            className="text-xs font-body text-green-600 underline"
                          >
                            重新選擇
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSelectCvsStore}
                          className="w-full flex items-center justify-center gap-2 rounded-md py-3 border border-dashed border-sf-line-strong text-sm font-body text-sf-text hover:border-sf-accent hover:text-sf-ink transition-colors"
                        >
                          <MapPin className="w-4 h-4" />
                          點此選擇 7-11 門市
                        </button>
                      )}
                      {errors.cvsStore && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.cvsStore}
                        </p>
                      )}
                    </div>
                  )}

                {/* 宅配地址（國內） */}
                {checkoutRegion === "domestic" && shippingMethod === "home" && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs tracking-widest font-body text-sf-text">
                      收件地址 <span className="text-red-400">*</span>
                    </p>
                    {/* 郵遞區號 + 縣市 */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <input
                          type="text"
                          placeholder="郵遞區號（如 100）"
                          value={form.shippingZip}
                          onChange={e =>
                            setForm(f => ({
                              ...f,
                              shippingZip: e.target.value,
                            }))
                          }
                          className={inputClass("shippingZip")}
                          maxLength={6}
                        />
                        {errors.shippingZip && (
                          <p className="text-xs text-red-400 mt-1">
                            {errors.shippingZip}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="縣市（如 台北市）"
                          value={form.shippingCity}
                          onChange={e =>
                            setForm(f => ({
                              ...f,
                              shippingCity: e.target.value,
                            }))
                          }
                          className={inputClass("shippingCity")}
                        />
                        {errors.shippingCity && (
                          <p className="text-xs text-red-400 mt-1">
                            {errors.shippingCity}
                          </p>
                        )}
                      </div>
                    </div>
                    {/* 鄉鎮市區 */}
                    <div>
                      <input
                        type="text"
                        placeholder="鄉鎮市區（如 信義區）"
                        value={form.shippingDistrict}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            shippingDistrict: e.target.value,
                          }))
                        }
                        className={inputClass("shippingDistrict")}
                      />
                      {errors.shippingDistrict && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.shippingDistrict}
                        </p>
                      )}
                    </div>
                    {/* 詳細地址 */}
                    <div>
                      <input
                        type="text"
                        placeholder="路名、巻號、門牌（如 信義路五巷7號）"
                        value={form.shippingDetail}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            shippingDetail: e.target.value,
                          }))
                        }
                        className={inputClass("shippingDetail")}
                      />
                      {errors.shippingDetail && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.shippingDetail}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* 國際地址（英文；依國家驗證） */}
                {checkoutRegion === "overseas" && (
                  <div className="mt-4 space-y-4">
                    <p className="text-xs font-body text-sf-text leading-relaxed border border-amber-200 bg-amber-50/80 px-3 py-2">
                      Please fill in all address fields below in{" "}
                      <strong>English</strong> only. Labels follow international
                      shipping forms.
                    </p>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        Country <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={form.intlCountry}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            intlCountry: e.target.value,
                            intlState: "",
                            intlPostalCode: "",
                          }))
                        }
                        className={inputClass("intlCountry")}
                      >
                        <option value="">Select country</option>
                        {OVERSEAS_SHIP_COUNTRY_OPTIONS.map(({ code }) => (
                          <option key={code} value={code}>
                            {OVERSEAS_COUNTRY_EN[code]} (
                            {OVERSEAS_SHIP_COUNTRY_LABELS[code]}) NT${" "}
                            {OVERSEAS_SHIPPING_FEES[code]}
                          </option>
                        ))}
                      </select>
                      {errors.intlCountry && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlCountry}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        Address Line 1 <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Street number, street name"
                        value={form.intlAddrLine1}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            intlAddrLine1: e.target.value,
                          }))
                        }
                        className={inputClass("intlAddrLine1")}
                      />
                      {errors.intlAddrLine1 && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlAddrLine1}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        Address Line 2{" "}
                        <span className="text-sf-text font-normal">
                          (optional)
                        </span>
                      </label>
                      <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                        Building / unit / floor
                      </p>
                      <input
                        type="text"
                        placeholder="Apt, suite, floor (optional)"
                        value={form.intlAddrLine2}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            intlAddrLine2: e.target.value,
                          }))
                        }
                        className={inputClass("intlAddrLine2")}
                      />
                      {errors.intlAddrLine2 && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlAddrLine2}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        City <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="City"
                        value={form.intlCity}
                        onChange={e =>
                          setForm(f => ({ ...f, intlCity: e.target.value }))
                        }
                        className={inputClass("intlCity")}
                      />
                      {errors.intlCity && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlCity}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        State / Province{" "}
                        {overseasCode === "US" || overseasCode === "AU" ? (
                          <span className="text-red-400">*</span>
                        ) : (
                          <span className="text-sf-text font-normal">
                            (optional where N/A)
                          </span>
                        )}
                      </label>
                      {overseasCode === "US" ? (
                        <select
                          value={form.intlState}
                          onChange={e =>
                            setForm(f => ({ ...f, intlState: e.target.value }))
                          }
                          className={inputClass("intlState")}
                        >
                          <option value="">Select state</option>
                          {US_STATE_OPTIONS.map(s => (
                            <option key={s.code} value={s.code}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </select>
                      ) : overseasCode === "AU" ? (
                        <select
                          value={form.intlState}
                          onChange={e =>
                            setForm(f => ({ ...f, intlState: e.target.value }))
                          }
                          className={inputClass("intlState")}
                        >
                          <option value="">Select state / territory</option>
                          {AU_STATE_OPTIONS.map(s => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="State / province (if applicable)"
                          value={form.intlState}
                          onChange={e =>
                            setForm(f => ({ ...f, intlState: e.target.value }))
                          }
                          className={inputClass("intlState")}
                        />
                      )}
                      {errors.intlState && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlState}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium tracking-wide text-sf-text mb-2">
                        Postal Code{" "}
                        {!overseasCode ||
                        overseasPostalRequired(overseasCode) ? (
                          <span className="text-red-400">*</span>
                        ) : (
                          <span className="text-sf-text font-normal">
                            (optional)
                          </span>
                        )}
                      </label>
                      {overseasCode === "HK" && (
                        <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                          Hong Kong has no postal code — leave blank if not
                          applicable.
                        </p>
                      )}
                      {overseasCode === "US" && (
                        <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                          ZIP Code: 5 digits or ZIP+4 (e.g. 10001 or
                          10001-1234).
                        </p>
                      )}
                      {overseasCode === "GB" && (
                        <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                          UK postcode format is strictly validated (e.g. SW1A
                          1AA).
                        </p>
                      )}
                      {overseasCode === "AU" && (
                        <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                          4-digit postcode; state required (e.g. NSW, VIC).
                        </p>
                      )}
                      {(overseasCode === "MY" || overseasCode === "SG") && (
                        <p className="text-[0.65rem] font-body text-sf-muted mb-1.5">
                          {overseasCode === "MY"
                            ? "5-digit postcode."
                            : "6-digit postcode."}
                        </p>
                      )}
                      <input
                        type="text"
                        placeholder={
                          overseasCode === "US"
                            ? "ZIP Code"
                            : overseasCode === "AU"
                              ? "Postcode"
                              : overseasCode === "GB"
                                ? "Postcode"
                                : overseasCode === "SG"
                                  ? "Postal code (6 digits)"
                                  : overseasCode === "MY"
                                    ? "Postal code (5 digits)"
                                    : "Postal code"
                        }
                        value={form.intlPostalCode}
                        onChange={e =>
                          setForm(f => ({
                            ...f,
                            intlPostalCode: e.target.value,
                          }))
                        }
                        className={inputClass("intlPostalCode")}
                      />
                      {errors.intlPostalCode && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.intlPostalCode}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 付款方式 */}
            {checkoutRegion === "domestic" && (
              <section>
                <h2 className="text-sm tracking-[0.2em] font-body mb-5 pb-3 border-b border-sf-line">
                  付款方式
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* 信用卡 / Apple Pay */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("credit")}
                    aria-pressed={paymentMethod === "credit"}
                    className={`checkout-choice flex items-start gap-3 rounded-md p-4 border text-left transition-all ${
                      paymentMethod === "credit"
                        ? "border-sf-accent bg-sf-selected"
                        : "border-sf-line-strong hover:border-sf-accent/50"
                    }`}
                  >
                    <CreditCard className="w-5 h-5 mt-0.5 shrink-0 text-sf-text" />
                    <div>
                      <p className="text-sm font-body font-medium text-sf-ink">
                        信用卡 / Apple Pay
                      </p>
                      <p className="text-xs font-body text-sf-muted mt-0.5">
                        VISA / Master / JCB
                      </p>
                      <p className="text-xs font-body text-sf-muted">
                        即時扣款
                      </p>
                    </div>
                    <div
                      className={`ml-auto w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                        paymentMethod === "credit"
                          ? "border-sf-accent"
                          : "border-sf-line-strong"
                      }`}
                    >
                      {paymentMethod === "credit" && (
                        <div className="w-2 h-2 rounded-full bg-sf-accent" />
                      )}
                    </div>
                  </button>

                  {/* 轉帳 */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("atm")}
                    aria-pressed={paymentMethod === "atm"}
                    className={`checkout-choice flex items-start gap-3 rounded-md p-4 border text-left transition-all ${
                      paymentMethod === "atm"
                        ? "border-sf-accent bg-sf-selected"
                        : "border-sf-line-strong hover:border-sf-accent/50"
                    }`}
                  >
                    <Banknote className="w-5 h-5 mt-0.5 shrink-0 text-sf-text" />
                    <div>
                      <p className="text-sm font-body font-medium text-sf-ink">
                        轉帳
                      </p>
                      <p className="text-xs font-body text-sf-muted mt-0.5">
                        完成轉帳後上傳截圖
                      </p>
                      <p className="text-xs font-body text-sf-muted">
                        設計師確認後出貨
                      </p>
                    </div>
                    <div
                      className={`ml-auto w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                        paymentMethod === "atm"
                          ? "border-sf-accent"
                          : "border-sf-line-strong"
                      }`}
                    >
                      {paymentMethod === "atm" && (
                        <div className="w-2 h-2 rounded-full bg-sf-accent" />
                      )}
                    </div>
                  </button>
                </div>
                {paymentMethod === "atm" && (
                  <div className="checkout-transfer mt-4 border border-sf-line bg-sf-cream p-4">
                    <div className="checkout-bank mb-5 border border-sf-line bg-white p-4">
                      <p className="text-xs tracking-[0.16em] font-body text-blue-800 mb-3">
                        轉帳資訊
                      </p>
                      <div className="space-y-2">
                        <div className="flex justify-between gap-4 text-sm font-body">
                          <span className="shrink-0 text-blue-700">銀行</span>
                          <span className="font-medium text-blue-900 text-right">
                            {STORE_BANK_INFO.bankName}
                          </span>
                        </div>
                        {STORE_BANK_INFO.accountName && (
                          <div className="flex justify-between gap-4 text-sm font-body">
                            <span className="shrink-0 text-blue-700">戶名</span>
                            <span className="font-medium text-blue-900 text-right">
                              {STORE_BANK_INFO.accountName}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between gap-4 text-sm font-body">
                          <span className="shrink-0 text-blue-700">帳號</span>
                          <span className="font-medium text-blue-900 tracking-wider text-right break-all">
                            {STORE_BANK_INFO.accountNumber}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 text-sm font-body border-t border-blue-100 pt-2 mt-2">
                          <span className="shrink-0 text-blue-700">
                            轉帳金額
                          </span>
                          <span className="font-bold text-blue-900 text-right">
                            NT$ {payableTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs font-body text-blue-700 mt-3">
                        請依上方金額完成轉帳，再填入轉出帳號末五碼並上傳成功截圖。
                      </p>
                    </div>
                    <label className="block text-xs tracking-[0.16em] font-body text-blue-800 mb-2">
                      銀行帳號末五碼
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      value={form.transferLastFive}
                      onChange={e =>
                        setForm(f => ({
                          ...f,
                          transferLastFive: e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 5),
                        }))
                      }
                      placeholder="請輸入 5 位數字"
                      className={inputClass("transferLastFive")}
                    />
                    {errors.transferLastFive && (
                      <p className="text-xs text-red-400 mt-1">
                        {errors.transferLastFive}
                      </p>
                    )}
                    <p className="text-xs font-body text-blue-700 mt-2">
                      這是您轉出帳號的末五碼，用來協助核對款項。
                    </p>
                    <div className="mt-4">
                      <p className="text-xs tracking-[0.16em] font-body text-blue-800 mb-2">
                        轉帳成功截圖
                      </p>
                      {transferReceipt ? (
                        <div className="flex items-center gap-3 border border-blue-200 bg-white p-3">
                          <img
                            src={transferReceipt.previewUrl}
                            alt="轉帳成功截圖預覽"
                            className="w-20 h-20 object-cover border border-blue-100"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-body text-blue-900 truncate">
                              {transferReceipt.filename}
                            </p>
                            <p className="text-xs font-body text-blue-700 mt-1">
                              已選擇截圖
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={clearTransferReceipt}
                            className="p-2 text-blue-700 hover:text-blue-900"
                            aria-label="移除轉帳截圖"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            transferReceiptInputRef.current?.click()
                          }
                          className="w-full border border-dashed border-blue-300 bg-white px-4 py-4 text-sm font-body text-blue-800 flex items-center justify-center gap-2 hover:border-blue-500 transition-colors"
                        >
                          <ImageUp className="w-4 h-4" />
                          上傳轉帳成功截圖
                        </button>
                      )}
                      <input
                        ref={transferReceiptInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleTransferReceiptChange}
                      />
                      {errors.transferReceipt && (
                        <p className="text-xs text-red-400 mt-1">
                          {errors.transferReceipt}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {checkoutRegion === "overseas" && (
              <section className="border border-sf-line-strong p-4 bg-sf-cream">
                <h2 className="text-sm tracking-[0.2em] font-body mb-2">
                  付款方式
                </h2>
                <p className="text-sm font-body text-sf-text">
                  PayPal（送出後將前往 PayPal 安全付款頁面）
                </p>
              </section>
            )}

            {/* 提交按鈕 */}
            <button
              type="submit"
              disabled={submitDisabled}
              className="w-full btn-primary py-3 text-sm tracking-[0.2em] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {createAndPay.isPending ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  處理中...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {checkoutRegion === "overseas"
                    ? "前往 PayPal 付款"
                    : paymentMethod === "credit"
                      ? "前往付款"
                      : "確認下單"}
                </>
              )}
            </button>

            {/* 安全說明 */}
            <div className="flex items-center justify-center gap-2 text-xs font-body text-sf-muted">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {checkoutRegion === "overseas"
                  ? "海外訂單由 PayPal 處理付款；請勿在公共裝置上留存登入狀態。"
                  : "綠界科技 SSL 加密保護，交易安全有保障"}
              </span>
            </div>
          </form>

          {/* Right: Order Summary */}
          <div className="checkout-summary order-1 h-fit lg:order-2 lg:sticky lg:top-8">
            <div className="checkout-summary-paper border border-sf-line p-6">
              <h2 className="text-sm tracking-[0.2em] font-body mb-5 pb-3 border-b border-sf-line">
                訂單摘要
              </h2>
              <div className="space-y-4 mb-6">
                {items.map(item => (
                  <div key={item.id} className="checkout-product flex gap-3">
                    <div className="w-16 h-16 bg-sf-cream shrink-0 overflow-hidden">
                      {item.product.image && (
                        <img
                          src={getPurchaseOptionImage(
                            item.product,
                            item.purchaseOptionId
                          )}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="checkout-product-name text-sm font-body text-sf-ink">
                        {item.product.name}
                        {item.isPreorder && (
                          <span className="text-sf-muted">
                            （預購）
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-body text-sf-muted mt-0.5">
                        x {item.quantity}
                      </p>
                      {(item.purchaseOptionLabel ||
                        item.wristSize ||
                        item.wristSizeSelections?.length ||
                        item.claspType ||
                        item.fitPreference) && (
                        <p className="text-[0.65rem] font-body text-sf-text mt-0.5">
                          {item.purchaseOptionLabel
                            ? `方案 ${item.purchaseOptionLabel}`
                            : ""}
                          {item.purchaseOptionLabel &&
                          (item.wristSize ||
                            item.wristSizeSelections?.length ||
                            item.claspType ||
                            item.fitPreference)
                            ? " · "
                            : ""}
                          {item.wristSize ? `手圍 ${item.wristSize} cm` : ""}
                          {item.wristSizeSelections
                            ?.map(
                              selection =>
                                `${selection.label} ${selection.value} cm`
                            )
                            .join(" · ") ?? ""}
                          {(item.wristSize ||
                            item.wristSizeSelections?.length) &&
                          item.claspType
                            ? " · "
                            : ""}
                          {item.claspType === "elastic"
                            ? "彈力繩"
                            : item.claspType === "lobster"
                              ? "龍蝦扣"
                              : item.claspType === "magnetic"
                                ? "磁扣"
                                : ""}
                          {(item.wristSize ||
                            item.wristSizeSelections?.length ||
                            item.claspType) &&
                          item.fitPreference
                            ? " · "
                            : ""}
                          {item.fitPreference === "just-right"
                            ? "剛好"
                            : item.fitPreference === "loose"
                              ? "微鬆"
                              : ""}
                        </p>
                      )}
                    </div>
                    <p className="text-sm font-body font-medium text-sf-ink shrink-0">
                      NT$ {(item.unitPrice * item.quantity).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
              {activePromotion && <PromotionNotice rule={activePromotion} subtotal={totalPrice} discount={activityDiscount} custom={isCustomDepositCheckout}/>}
              {promotionError && <p role="alert" className="text-red-600 text-sm">優惠資訊暫時無法載入，請重新整理後再結帳。</p>}
              {couponOptions.length > 0 && (
                <div className="border-t border-sf-line py-4">
                  <p className="flex items-center gap-1.5 text-xs tracking-[0.1em] text-sf-text font-body mb-3">
                    <TicketPercent className="w-3.5 h-3.5" />
                    可使用優惠
                  </p>
                  <div className="space-y-2" role="radiogroup" aria-label="選擇優惠券">
                    <label className="flex items-center gap-2.5 cursor-pointer text-sm font-body">
                      <input
                        type="radio"
                        name="memberCoupon"
                        checked={selectedCouponId == null}
                        onChange={() => setSelectedCouponId(null)}
                      />
                      不使用優惠券
                    </label>
                    {couponOptions.map(({ coupon, preview }) => (
                      <label
                        key={coupon.id}
                        className={`flex items-start gap-2.5 text-sm font-body ${
                          preview.ok ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="memberCoupon"
                          className="mt-1"
                          disabled={!preview.ok}
                          checked={selectedCouponId === coupon.id}
                          onChange={() => setSelectedCouponId(coupon.id)}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="flex justify-between gap-2">
                            <span>{coupon.name}</span>
                            <span className="shrink-0 text-right">
                              {preview.ok && preview.discount < coupon.discountAmount ? (
                                <>
                                  折 NT$ {preview.discount.toLocaleString()}
                                  <span className="block text-xs text-sf-muted">
                                    面額 {coupon.discountAmount.toLocaleString()}
                                  </span>
                                </>
                              ) : (
                                `折 NT$ ${coupon.discountAmount.toLocaleString()}`
                              )}
                            </span>
                          </span>
                          {preview.ok && preview.discount < coupon.discountAmount && (
                            <span className="block text-xs text-amber-700">
                              本次可折抵 NT$ {preview.discount.toLocaleString()}，差額不退回
                            </span>
                          )}
                          <span className="block text-xs text-sf-muted">
                            有效期限 {formatCouponDate(coupon.expiresAt)}
                            {coupon.minOrderAmount > 0 ? `・${formatCouponMinimum(coupon.minOrderAmount)}` : ""}
                          </span>
                          {!preview.ok && (
                            <span className="block text-xs text-sf-muted">{preview.reason}</span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-[0.65rem] text-sf-muted font-body">每筆訂單限用一張，限折抵商品金額。</p>
                </div>
              )}
              <div className="border-t border-sf-line pt-4 space-y-2">
                <div className="flex justify-between text-sm font-body">
                  <span className="text-sf-muted">商品小計</span>
                  <span>NT$ {totalPrice.toLocaleString()}</span>
                </div>
                {activityDiscount > 0 && <div className="flex justify-between text-sm font-body"><span>{activePromotion?.name}</span><span className="text-rose-700">-NT$ {activityDiscount.toLocaleString()}</span></div>}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-sm font-body">
                    <span className="text-sf-muted">優惠券</span>
                    <span className="text-rose-700">-NT$ {couponDiscount.toLocaleString()}</span>
                  </div>
                )}
                {displayShippingFee && (
                  <div className="flex justify-between text-sm font-body">
                    <span className="text-sf-muted">運費</span>
                    {shippingFee === 0 ? (
                      <span className="text-green-600">免收</span>
                    ) : (
                      <span>NT$ {shippingFee}</span>
                    )}
                  </div>
                )}
                <div className="checkout-total flex justify-between text-base font-medium border-t border-sf-line pt-3 mt-3">
                  <span>{couponDiscount > 0 ? "應付金額" : "總計"}</span>
                  <span>NT$ {payableTotal.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
