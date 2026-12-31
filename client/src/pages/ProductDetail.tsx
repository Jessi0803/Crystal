// 日日好日 — Product Detail Page
// Design: Vacanza-inspired — large image + clean product info
import { useState, useEffect, useMemo, useRef } from "react";
import { flushSync } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import ResponsiveImage from "@/components/ResponsiveImage";
import ProductReviews from "@/components/ProductReviews";
import ProductCardTags from "@/components/ProductCardTags";
import ProductCardInfo from "@/components/ProductCardInfo";
import { SITE_NAME } from "@shared/branding";
import ProductCardSeries from "@/components/ProductCardSeries";
import PageMeta from "@/components/PageMeta";
import { useParams, Link } from "wouter";
import { CircleAlert, Minus, Play, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { CUSTOM_SPEC_LIST, CUSTOM_SPECS, DEFAULT_CUSTOM_SPEC_CODE, type CustomSpecCode } from "@shared/customSpecs";
import ClaspDurabilityNotice from "@/components/ClaspDurabilityNotice";
import {
  CUSTOM_BRACELET_DEPOSIT,
  CUSTOM_LINE_URL,
  isCustomDepositProduct,
} from "@/lib/customOrderingContent";
import {
  buildWristSizes,
  DEFAULT_CLASP_OPTIONS,
  DEFAULT_WRIST_SIZE,
  getDiscountLabel,
  getProductDetailPricing,
  hasProductWristSize,
  PAID_CLASP_SURCHARGE,
} from "@/lib/pricing";
import { normalizeImageUrl } from "@/lib/purchaseOptions";
import { productPath, productSeo } from "@/lib/productSeo";
import { PRODUCT_DETAIL_STALE_TIME } from "@shared/productPageSnapshot";
import { IN_STOCK_FULFILLMENT_NOTE } from "@shared/fulfillment";
import { RichTextContent } from "@/components/RichTextContent";
import StickyBuyBar from "@/components/StickyBuyBar";
import {
  getTarotDepositPrice,
  getTarotTopicByLabel,
  tarotTopicOptionId,
} from "@shared/tarotPricing";
import { TAROT_GROUP_REQUIREMENTS, getTarotGroupByLabel } from "@shared/tarotRequirements";
import { getGiftBundle2027Plan, GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

const tarotReadingCategories = [
  {
    id: "love",
    label: "感情關係",
    items: [
      { name: "戀愛指南", originalPrice: 999, discountedPrice: 899, details: ["他對你的想法", "你們適合嗎", "相處上的建議", "未來三個月你和他的感情運勢", "如何突破過往在愛情中的盲點"] },
      { name: "感情復合", originalPrice: 999, discountedPrice: 899, details: ["他對復合的態度", "他對你的想法", "未來三個月有機會復合嗎", "你需要改善的點", "若要復合，你們的阻礙是甚麼"] },
      { name: "緣來暗戀", originalPrice: 999, discountedPrice: 899, details: ["他喜歡你嗎", "他是我得正緣嗎", "他理想中的愛情是怎麼樣的", "他現在是否有喜歡的人", "是否要展開追求"] },
      { name: "旺桃花運", originalPrice: 999, discountedPrice: 899, details: ["未來三個月的感情運勢", "如何提升感情運", "怎樣的人適合你", "你需要改善的點", "如何突破過往在愛情中的盲點"] },
      { name: "友情可貴", originalPrice: 999, discountedPrice: 899, details: ["他對你的想法", "你們之間產生的問題", "問題如何解決", "對方隱藏的心結", "未來三個月的友情運勢"] },
      { name: "雙向之路", originalPrice: 999, discountedPrice: 899, details: ["你當前的狀態", "選擇 A 的未來三個月發展", "選擇 B 的未來三個月發展", "選擇 A 的結果", "選擇 B 的結果"] },
    ],
  },
  {
    id: "career",
    label: "財富職涯",
    items: [
      { name: "財富密碼", originalPrice: 999, discountedPrice: 899, details: ["求財面對的阻礙", "支出風險", "有利於增加財富的條件", "暗示生活中帶來財富的機遇", "影響財運的原因"] },
      { name: "創業衝衝", originalPrice: 999, discountedPrice: 899, details: ["現在的你是適合創業的嗎", "創業會成功嗎", "創業需注意的事", "如何解決困難", "創業會對你的生活帶來的影響"] },
      { name: "職涯探索", originalPrice: 999, discountedPrice: 899, details: ["你適合什麼工作", "如何提升自己的工作能力", "你的優勢是什麼", "未來三個月的工作運勢", "如何獲得他人支持或幫助"] },
      { name: "面試勝經", originalPrice: 999, discountedPrice: 899, details: ["內心糾結的問題", "眼前的工作機會適合自己嗎", "有機率成功嗎", "目前的阻礙", "這份工作機會最終的結果"] },
    ],
  },
  {
    id: "healing",
    label: "人生療癒",
    items: [
      { name: "進化人生", originalPrice: 999, discountedPrice: 899, details: ["如何提升自信", "你的優勢與缺點", "你的人生使命", "未來三個月的整體運勢", "與他人相處上的建議或提醒"] },
      { name: "心靈療癒", originalPrice: 999, discountedPrice: 899, details: ["痛苦真正的根源", "這件事帶給生活的影響", "如何讓自己平靜", "為了療癒自己，你要採取的行動", "療癒完能獲得的成長與改變"] },
      { name: "守護神", originalPrice: 1088, discountedPrice: 979, details: ["我的守護星", "我的守護神", "守護神的過去與故事", "守護神與你之間的連結", "守護神想提醒你的事", "要如何與守護神有更深刻的感應"] },
    ],
  },
  {
    id: "time",
    label: "前世流年",
    items: [
      { name: "前世今生 3", originalPrice: 800, discountedPrice: 720, details: ["以前世故事模式闡述前世的一生", "約 500-1000 字"] },
      { name: "前世今生 2", originalPrice: 999, discountedPrice: 899, details: ["你和他前世的關係", "你和他前世如何相遇／發生了什麼事", "今生你們在這段關係的課題", "如何跨過你們今生的課題", "神諭卡祝福"] },
      { name: "前世今生 1", originalPrice: 1288, discountedPrice: 1159, details: ["為何轉世來到今生", "前世的外在印象／外表個性特質", "前世的內心世界", "前世的家庭生活", "前世的情感與愛人", "前世的職涯方向", "今生的課題／想得到的一個目標"] },
      { name: "流年運勢 3", originalPrice: 1088, discountedPrice: 979, details: ["未來一年主要會是怎樣的狀態", "春夏秋冬每季會遇到的事與建議", "神諭卡祝福"] },
      { name: "流年運勢 1", originalPrice: 1288, discountedPrice: 1159, details: ["第一宮：整體運勢", "第二宮：財運", "第三宮：溝通、學習、交通", "第四宮：家庭、親情、房產", "第五宮：感情、創意、娛樂", "第六宮：健康、工作、日常事務", "第七宮：人際、合作、婚姻", "第八宮：潛意識、轉化、死亡", "第九宮：信仰、遠方、旅行", "第十宮：事業、社會地位、名聲", "第十一宮：友誼、理想、團體", "第十二宮：自我犧牲、困境、隱藏"] },
      { name: "流年運勢 2", originalPrice: 1588, discountedPrice: 1429, details: ["未來一年主要會是怎樣的狀態", "未來一年每月會遇到的事與建議", "未來一年神諭卡祝福"] },
    ],
  },
];

const ALL_CLASP_CHOICES = [
  { id: "lobster" as const, label: "龍蝦扣", price: "+NT$200" },
  { id: "magnetic" as const, label: "磁扣", price: "+NT$200" },
  { id: "elastic" as const, label: "彈力繩", price: "免費" },
];

function CustomPriceTile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="bg-sf-cream border-l border-sf-line-strong px-4 py-3.5">
      <p className="text-[0.68rem] tracking-[0.16em] font-body text-sf-muted mb-1.5">
        {label}
      </p>
      <p className="text-xl sm:text-2xl font-light text-sf-ink leading-snug" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
        {value}
      </p>
      {note && (
        <p className="text-xs font-body text-sf-muted mt-1.5 leading-relaxed">
          {note}
        </p>
      )}
    </div>
  );
}

function getProductImages(product: { image: string; images?: string[] }) {
  const images = product.images?.length ? product.images : [product.image].filter(Boolean);
  return images.map(normalizeImageUrl);
}

type GallerySelection = "video" | "option" | { image: string } | null;

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  return <ProductDetailPage key={id} id={id} />;
}

function ProductDetailPage({ id }: { id?: string }) {
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();
  const catalogueUpdatedAt = queryClient.getQueryState(getQueryKey(trpc.product.list, undefined, "query"))?.dataUpdatedAt;
  const { data: product, isLoading, isError, refetch } = trpc.product.getById.useQuery(
    { id: id ?? "" },
    {
      enabled: Boolean(id),
      staleTime: PRODUCT_DETAIL_STALE_TIME,
      initialData: () => catalogueUpdatedAt && Date.now() - catalogueUpdatedAt < PRODUCT_DETAIL_STALE_TIME
        ? utils.product.list.getData()?.find(item => item.id === id)
        : undefined,
      initialDataUpdatedAt: catalogueUpdatedAt,
    }
  );
  const { data: catalogue = [] } = trpc.product.list.useQuery(undefined, {
    enabled: Boolean(product),
    staleTime: PRODUCT_DETAIL_STALE_TIME,
  });
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<
    "benefits" | "content" | "howto" | "warranty" | "wrist"
  >((product?.benefits?.length ?? 0) > 0 ? "benefits" : "content");
  const [activeTarotCategory, setActiveTarotCategory] = useState(tarotReadingCategories[0].id);
  const [selectedTarotReadingName, setSelectedTarotReadingName] = useState("");
  const [gallerySelection, setGallerySelection] = useState<GallerySelection>(null);
  const [failedVideoUrl, setFailedVideoUrl] = useState<string>();
  const galleryVideoRef = useRef<HTMLVideoElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const wristSizes = useMemo(
    () => buildWristSizes(product?.wristSizeMin, product?.wristSizeMax),
    [product?.wristSizeMin, product?.wristSizeMax]
  );
  const defaultWristSize = wristSizes.includes(DEFAULT_WRIST_SIZE) ? DEFAULT_WRIST_SIZE : wristSizes[0];
  const [wristSizeSelection, setSelectedWristSize] = useState<string>();
  const selectedWristSize = wristSizeSelection && wristSizes.includes(wristSizeSelection)
    ? wristSizeSelection
    : defaultWristSize;
  const [selectedClaspType, setSelectedClaspType] = useState<"elastic" | "lobster" | "magnetic">("elastic");
  const [selectedPurchaseOptionId, setSelectedPurchaseOptionId] = useState("");
  // 訂製方案的規格（手鍊／項鍊／吊飾）。預設手鍊，與改版前的唯一選項一致。
  const [selectedSpecCode, setSelectedSpecCode] = useState<CustomSpecCode>(DEFAULT_CUSTOM_SPEC_CODE);
  const [selectedWristSizeSelections, setSelectedWristSizeSelections] = useState<Record<string, string>>({});
  const [hasSelectedClasp, setHasSelectedClasp] = useState(false);
  const [showWristMeasureGuide, setShowWristMeasureGuide] = useState(false);
  const [showClaspGuide, setShowClaspGuide] = useState(false);
  const [selectedFitPreference, setSelectedFitPreference] = useState<"just-right" | "loose">("just-right");
  const fitOptions = [
    { id: "just-right" as const, label: "剛好", desc: "會有水晶壓痕但不掐肉" },
    { id: "loose" as const, label: "微鬆", desc: "可輕微滑動" },
  ];
  const { addToCart, setIsOpen } = useCart();
  const { data: availability } = trpc.inventory.getAvailability.useQuery(
    { productId: product?.id ?? "" },
    { enabled: Boolean(product && product.category !== "custom"), staleTime: PRODUCT_DETAIL_STALE_TIME }
  );
  const seo = product ? productSeo(product, availability) : undefined;
  const pageMeta = seo ? (
    <PageMeta {...seo} preserveProductSource />
  ) : (
    <PageMeta
      title={`${isLoading || isError ? "水晶飾品" : "找不到商品"}｜${SITE_NAME}`}
      description={isLoading ? "探索LaFleur 的水晶飾品。" : "請返回商品列表查看目前上架的水晶飾品。"}
      path={productPath(id ?? "")}
      noindex={!isLoading}
      preserveProductSource
    />
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);
  useEffect(() => {
    setActiveTab(product?.id !== GIFT_BUNDLE_2027_PRODUCT_ID && (product?.benefits?.length ?? 0) > 0 ? "benefits" : "content");
    setHasSelectedClasp(false);
    setShowWristMeasureGuide(false);
    setShowClaspGuide(false);
    setGallerySelection(null);
    setSelectedTarotReadingName("");
    setSelectedPurchaseOptionId(product?.purchaseOptions?.find((option) => option.active !== false)?.id ?? "");
  }, [id, product?.id]);
  useEffect(() => {
    const option = product?.purchaseOptions?.find((item) => item.id === selectedPurchaseOptionId);
    const groups = option?.type === "combo" ? option.wristSizeGroups ?? [] : [];
    if (groups.length === 0) {
      setSelectedWristSizeSelections({});
      return;
    }
    setSelectedWristSizeSelections((current) => {
      const next: Record<string, string> = {};
      for (const group of groups) {
        const currentValue = current[group.id];
        next[group.id] = currentValue && wristSizes.includes(currentValue)
          ? currentValue
          : defaultWristSize;
      }
      return next;
    });
  }, [product?.purchaseOptions, selectedPurchaseOptionId, wristSizes, defaultWristSize]);

  if (isLoading && !product) {
    return (
      <div className="min-h-screen paper-surface page-enter">
        {pageMeta}
        <div className="border-b border-sf-line px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1440px] mx-auto h-4 w-44 bg-sf-cream animate-pulse" />
        </div>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
            <div className="bg-sf-cream aspect-square animate-pulse" />
            <div className="space-y-5 py-3">
              <div className="h-4 w-24 bg-sf-cream animate-pulse" />
              <div className="h-10 w-2/3 bg-sf-cream animate-pulse" />
              <div className="h-4 w-full max-w-md bg-sf-cream animate-pulse" />
              <div className="h-8 w-28 bg-sf-cream animate-pulse mt-8" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-white">
        {pageMeta}
        <p className="text-3xl font-light text-sf-muted" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>{isError ? "暫時無法載入商品" : "找不到此商品"}</p>
        {isError && <button type="button" className="btn-primary" onClick={() => void refetch()}>重新載入</button>}
        <Link href="/products">
          <button className="btn-primary">返回商品列表</button>
        </Link>
      </div>
    );
  }

  const isGiftBundle = product.id === GIFT_BUNDLE_2027_PRODUCT_ID;
  const productClaspOptions = product.claspOptions ?? [...DEFAULT_CLASP_OPTIONS];
  const claspChoices = ALL_CLASP_CHOICES.filter((choice) => productClaspOptions.includes(choice.id));
  const hasWristSizeOption = !isGiftBundle && hasProductWristSize(product);
  const hasClaspOption = !isGiftBundle && product.category !== "custom" && claspChoices.length > 0;
  const hasFitPreferenceOption = !isGiftBundle && product.category !== "custom" && product.showFitPreference !== false;
  const effectiveSelectedClaspType = claspChoices.some((choice) => choice.id === selectedClaspType)
    ? selectedClaspType
    : claspChoices[0]?.id ?? "elastic";
  const visibleTags = product.tags;
  const purchaseOptions = product.purchaseOptions?.filter(option =>
    option.active !== false && (!isGiftBundle || (getGiftBundle2027Plan(option.id) && option.type !== "combo"))
  ) ?? [];
  const selectedPurchaseOption =
    purchaseOptions.find((option) => option.id === selectedPurchaseOptionId) ?? purchaseOptions[0];
  const selectedWristSizeGroups = selectedPurchaseOption?.type === "combo"
    ? selectedPurchaseOption.wristSizeGroups ?? []
    : [];
  const isComboPurchaseOption = selectedWristSizeGroups.length > 0;
  const hasSelectedOptionWristSizePricing = Boolean(
    selectedPurchaseOption?.wristSizePriceRules?.length || selectedWristSizeGroups.length
  );
  const galleryImages = getProductImages(product);
  const videoUrl = product.videoUrl;
  const videoPoster = normalizeImageUrl(product.image);
  const showGalleryVideo = Boolean(videoUrl && (gallerySelection === null || gallerySelection === "video"));
  const videoUnavailable = showGalleryVideo && failedVideoUrl === videoUrl;
  const selectedOptionImage = selectedPurchaseOption?.image?.trim()
    ? normalizeImageUrl(selectedPurchaseOption.image)
    : "";
  const selectedGalleryImage = typeof gallerySelection === "object" ? gallerySelection?.image : undefined;
  const activeGalleryImage = selectedGalleryImage && galleryImages.includes(selectedGalleryImage)
    ? selectedGalleryImage
    : selectedOptionImage || galleryImages[0] || product.image;
  const wristSizeNumber = Number(selectedWristSize);
  const selectedComboWristSizeNumbers = selectedWristSizeGroups.map((group) =>
    Number(selectedWristSizeSelections[group.id] ?? defaultWristSize)
  );
  const discountLabel = getDiscountLabel(isGiftBundle && selectedPurchaseOption
    ? { id: product.id, price: selectedPurchaseOption.price, originalPrice: selectedPurchaseOption.originalPrice }
    : product);
  const hasProductDiscount = Boolean(
    selectedPurchaseOption
      ? selectedPurchaseOption.originalPrice && selectedPurchaseOption.originalPrice > selectedPurchaseOption.price
      : product.originalPrice && product.originalPrice > product.price
  );
  const { basePrice, originalBasePrice, tiered } = getProductDetailPricing(
    product, selectedPurchaseOption, wristSizeNumber, selectedComboWristSizeNumbers
  );
  const claspExtra = hasClaspOption && effectiveSelectedClaspType !== "elastic" ? PAID_CLASP_SURCHARGE : 0;
  const isTarotDepositProduct = product.id === "tarot-crystal-deposit-product";
  const selectedTarotTopic = getTarotTopicByLabel(selectedTarotReadingName);
  const currentPrice = isTarotDepositProduct && selectedTarotTopic
    ? getTarotDepositPrice(product.price, selectedTarotTopic)
    : basePrice + claspExtra;
  const originalCurrentPrice = originalBasePrice + claspExtra;
  const hasCurrentPriceSale = currentPrice < originalCurrentPrice;
  const shouldShowCurrentPrice = tiered || hasSelectedOptionWristSizePricing;
  const isCustomDeposit = product.category === "custom";
  const selectedSpec = CUSTOM_SPECS[selectedSpecCode];
  // 訂金不隨規格改變（一律 500 或 500＋解析費），只有本體價格區間會變
  const customItemPriceDisplay = selectedSpec.priceDisplay;
  const customItemLabel = selectedSpec.label;
  const isBasicCustomDepositProduct = product.id === "custom-deposit-product";
  const isChakraDepositProduct = product.id === "chakra-crystal-deposit-product";
  const isNumerologyDepositProduct = product.id === "numerology-crystal-deposit-product";
  const splitCustomFeeLabel = isChakraDepositProduct
    ? "脈輪檢測價格"
    : isNumerologyDepositProduct
      ? "生命靈數解析價格"
      : "";
  // 「脈輪檢測價格」→「脈輪檢測」，供訂金組成說明使用
  const splitCustomFeeName = splitCustomFeeLabel.replace("價格", "");
  const splitCustomReadingFee = Math.max(0, product.price - CUSTOM_BRACELET_DEPOSIT);
  const selectedTarotGroup = getTarotGroupByLabel(selectedTarotReadingName);
  const selectedTarotRequirement = selectedTarotGroup
    ? TAROT_GROUP_REQUIREMENTS[selectedTarotGroup]
    : undefined;
  const activeTarotPriceList =
    tarotReadingCategories.find((category) => category.id === activeTarotCategory)?.items ??
    tarotReadingCategories[0].items;
  const selectedTarotReading =
    activeTarotPriceList.find((item) => item.name === selectedTarotReadingName);
  const heldOptionQuantities = new Map(Object.entries(availability?.heldOptionQuantities ?? {}));
  const purchaseOptionSoldOut = (option?: { id: string; stock?: number | null }) =>
    option?.stock != null && option.stock !== -1 && option.stock <= (heldOptionQuantities.get(option.id) ?? 0);
  const isPreorderItem =
    !isGiftBundle &&
    product.category !== "custom" &&
    availability?.available !== false &&
    (availability?.isPreorder === true || (availability?.stock ?? 1) <= 0);
  const isSoldOutItem =
    product.category !== "custom" &&
    (selectedPurchaseOption?.stock != null
      ? purchaseOptionSoldOut(selectedPurchaseOption)
      : availability?.isMonthlyLimited === true && availability.available === false);
  const isGiftBundleUnavailable = isGiftBundle && !selectedPurchaseOption;
  const fulfillmentNote = isSoldOutItem
      ? "本月限量商品已售完"
    : isGiftBundle ? "完成訂製需求及設計確認後，將依訂單配送方式準備出貨。" : IN_STOCK_FULFILLMENT_NOTE;

  // 有購買按鈕的商品才顯示手機底部固定購買列
  const hasStickyBuyBar = product.category !== "custom" || isCustomDepositProduct(product.id);
  // 固定購買列顯示目前（或預設）的規格：方案・占卜主題・手圍・扣具・鬆緊
  const stickySelectionSummary = [
    purchaseOptions.length > 1 ? selectedPurchaseOption?.label : null,
    isTarotDepositProduct && selectedTarotTopic ? `占卜主題 ${selectedTarotTopic.label}` : null,
    hasWristSizeOption
      ? isComboPurchaseOption
        ? selectedWristSizeGroups
            .map((group) => `${group.label} ${selectedWristSizeSelections[group.id] ?? defaultWristSize} cm`)
            .join("、")
        : `手圍 ${selectedWristSize} cm`
      : null,
    hasClaspOption ? claspChoices.find((choice) => choice.id === effectiveSelectedClaspType)?.label : null,
    hasFitPreferenceOption ? fitOptions.find((option) => option.id === selectedFitPreference)?.label : null,
  ]
    .filter(Boolean)
    .join("・");

  const handleAddToCart = () => {
    if (isGiftBundleUnavailable) return;
    if (isSoldOutItem) {
      toast.error("此每月限量商品已售完，無法預購");
      return;
    }
    if (isTarotDepositProduct && !selectedTarotTopic) {
      toast.error("請先選擇塔羅占卜主題");
      return;
    }
    for (let i = 0; i < qty; i++) {
      const wristSizeSelections = isComboPurchaseOption
        ? selectedWristSizeGroups.map((group) => ({
            id: group.id,
            label: group.label,
            value: selectedWristSizeSelections[group.id] ?? defaultWristSize,
          }))
        : undefined;
      addToCart(
        product,
        hasWristSizeOption
          ? {
              unitPrice: currentPrice,
              purchaseOptionId: selectedPurchaseOption?.id,
              purchaseOptionLabel: selectedPurchaseOption?.label,
              specCode: isCustomDeposit ? selectedSpecCode : undefined,
              wristSize: isComboPurchaseOption ? undefined : selectedWristSize,
              wristSizeSelections,
              claspType: hasClaspOption ? effectiveSelectedClaspType : undefined,
              fitPreference: hasFitPreferenceOption ? selectedFitPreference : undefined,
              isPreorder: isPreorderItem,
            }
          : {
              unitPrice: currentPrice,
              purchaseOptionId: isTarotDepositProduct && selectedTarotTopic
                ? tarotTopicOptionId(selectedTarotTopic.id)
                : selectedPurchaseOption?.id,
              purchaseOptionLabel: isTarotDepositProduct
                ? selectedTarotTopic?.label
                : selectedPurchaseOption?.label,
              specCode: isCustomDeposit ? selectedSpecCode : undefined,
              claspType: hasClaspOption ? effectiveSelectedClaspType : undefined,
              fitPreference: hasFitPreferenceOption ? selectedFitPreference : undefined,
              isPreorder: isPreorderItem,
          }
      );
    }
    const selectedLabel = isTarotDepositProduct ? selectedTarotTopic?.label : selectedPurchaseOption?.label;
    toast.success(`已加入購物袋：${product.name}${selectedLabel ? `（${selectedLabel}）` : ""} × ${qty}`);
    setIsOpen(true);
  };

  const productCategories = new Set([product.category, ...(product.categories ?? [])]);
  const samePrimaryCategory = catalogue.filter(
    candidate => candidate.id !== product.id && candidate.category === product.category
  );
  const sharedCategories = catalogue.filter(
    candidate => candidate.id !== product.id && candidate.category !== product.category && (
      productCategories.has(candidate.category) ||
      candidate.categories?.some(category => productCategories.has(category))
    )
  );
  const related = [...samePrimaryCategory, ...sharedCategories].slice(0, 4);

  const showHowToTab = product.category === "custom";
  const benefitText = product.benefits.join("\n");
  const tabs = [
    ...(!isGiftBundle && product.benefits.length > 0 ? [{ id: "benefits" as const, label: "水晶寓意" }] : []),
    { id: "content" as const, label: isGiftBundle ? "禮包內容" : "商品內容" },
    ...(showHowToTab ? [{ id: "howto" as const, label: "下單流程" }] : []),
    ...(product.category !== "custom" ? [{ id: "warranty" as const, label: "保固與維修" }] : []),
    ...(hasWristSizeOption ? [{ id: "wrist" as const, label: "手圍測量" }] : []),
  ];
  const contentItems = isGiftBundle ? product.benefits : product.crystalType.split(product.crystalType.includes("｜") ? "｜" : "、");

  return (
    <div className={`product-detail-page min-h-screen paper-surface page-enter ${hasStickyBuyBar ? "pb-20 lg:pb-0" : ""}`}>
      {pageMeta}

      {/* Breadcrumb */}
      <div className="border-b border-sf-line px-4 sm:px-6 lg:px-8 py-3">
        <div className="max-w-[1440px] mx-auto flex items-center gap-2">
          {/* 連結本身就帶上字級，避免 <a> 以預設字級撐出不同高度、與後面文字對不齊 */}
          <Link
            href="/products"
            className="text-[0.65rem] font-body text-sf-muted hover:text-sf-ink transition-colors tracking-wide"
          >
            所有商品
          </Link>
          <span className="text-[0.65rem] text-sf-muted">/</span>
          <span className="text-[0.65rem] font-body text-sf-ink tracking-wide">{product.name}</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">

          {/* Left: Gallery */}
          <div className="space-y-3">
            <div className="relative bg-sf-cream aspect-square overflow-hidden">
              {videoUrl && showGalleryVideo && !videoUnavailable ? (
                <video
                  key={videoUrl}
                  ref={galleryVideoRef}
                  src={videoUrl}
                  poster={videoPoster}
                  controls
                  playsInline
                  preload="none"
                  onError={() => setFailedVideoUrl(videoUrl)}
                  aria-label={`${product.name} 商品影片`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <ResponsiveImage
                  src={videoUnavailable ? videoPoster : activeGalleryImage}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  fetchPriority="high"
                  alt={product.name}
                  className={`w-full h-full ${product.id === "d002-honey-realm" ? "object-contain p-6" : "object-cover"}`}
                />
              )}
              {videoUnavailable && (
                <p role="status" className="absolute bottom-3 left-3 bg-sf-cream px-3 py-2 text-xs text-sf-ink">
                  影片暫時無法播放
                </p>
              )}
              {isSoldOutItem && <span className="sold-out-card">已售完</span>}
            </div>
            {(videoUrl || galleryImages.length > 1) && (
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      // 從照片切回影片時，先掛載播放器，讓 play() 仍在點擊事件內執行。
                      flushSync(() => {
                        setFailedVideoUrl(undefined);
                        setGallerySelection("video");
                      });
                      void galleryVideoRef.current?.play().catch(() => {});
                    }}
                    aria-label="播放商品影片"
                    aria-pressed={showGalleryVideo}
                    className={`relative aspect-square overflow-hidden border bg-sf-cream transition-colors ${
                      showGalleryVideo ? "border-sf-accent" : "border-sf-line hover:border-sf-accent/50"
                    }`}
                  >
                    <ResponsiveImage
                      src={videoPoster}
                      sizes="(min-width: 1024px) 8vw, 20vw"
                      maxWidth={384}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid size-8 place-items-center rounded-full bg-black/60 text-white">
                        <Play aria-hidden="true" className="size-3.5 fill-current" />
                      </span>
                    </span>
                  </button>
                )}
                {galleryImages.map((image, index) => {
                  const isActive = !showGalleryVideo && image === activeGalleryImage;
                  return (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setGallerySelection({ image })}
                      aria-label={`查看商品圖片 ${index + 1}`}
                      aria-pressed={isActive}
                      className={`aspect-square overflow-hidden border bg-sf-cream transition-colors ${
                        isActive
                          ? "border-sf-accent"
                          : "border-sf-line hover:border-sf-accent/50"
                      }`}
                    >
                      <ResponsiveImage
                        src={image}
                        sizes="(min-width: 1024px) 8vw, 20vw"
                        maxWidth={384}
                        alt={`${product.name} 圖片 ${index + 1}`}
                        loading={index === 0 ? "eager" : "lazy"}
                        className={`w-full h-full ${product.id === "d002-honey-realm" ? "object-contain p-1.5" : "object-cover"}`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Info */}
          <div id="product-options" className="flex flex-col justify-center scroll-mt-20">
            {/* Category + Tags */}
            {product.category !== "custom" && (
              <div className="mb-5">
                <ProductCardSeries product={product} limit={Infinity} className="eyebrow" />
                <ProductCardTags product={{ tags: visibleTags }} className="mt-1.5 text-[0.68rem] sm:max-w-[32rem]" />
              </div>
            )}

            {/* Name */}
            {product.category === "custom" && (
              <p className="text-[0.68rem] tracking-[0.22em] font-body text-sf-muted mb-3">
                訂製服務
              </p>
            )}
            <h1 className="heading-lg mb-2">{product.name}</h1>
            <p className="text-sm font-body font-light text-sf-text mb-6 leading-relaxed">
              {product.category === "custom"
                ? ({
                    "custom-deposit-product": "依您的喜好與想寄託的心意，量身打造專屬水晶飾品",
                    "tarot-crystal-deposit-product": "透過塔羅解析能量缺口，為您設計最契合當下的水晶飾品",
                    "chakra-crystal-deposit-product": "以靈擺與塔羅測出七脈輪狀態，用水晶補足能量缺口",
                    "numerology-crystal-deposit-product": "從出生年月日找出缺數，以水晶能量精準補足天賦",
                  } as Record<string, string>)[product.id]
                : product.subtitle}
            </p>

            {/* 訂製方案的規格：同一個方案可以做成手鍊／項鍊／吊飾，訂金相同、本體價格不同 */}
            {isCustomDeposit && (
              <div className="mb-6">
                <p className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text mb-2">
                  選擇規格
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {CUSTOM_SPEC_LIST.map(spec => {
                    const isActive = spec.code === selectedSpecCode;
                    return (
                      <button
                        type="button"
                        key={spec.code}
                        onClick={() => setSelectedSpecCode(spec.code)}
                        aria-pressed={isActive}
                        className={`rounded-md px-3 py-3 text-xs font-body border transition-colors text-left ${
                          isActive
                            ? "border-sf-accent bg-sf-selected text-sf-ink"
                            : "border-sf-line-strong text-sf-muted hover:border-sf-accent/50"
                        }`}
                      >
                        <span className="block text-sm font-medium mb-0.5">{spec.label}</span>
                        <span className="block text-[0.68rem] leading-snug opacity-80">
                          {spec.priceDisplay}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedSpec.fixedNotes.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {selectedSpec.fixedNotes.map(note => (
                      <li key={note} className="text-xs font-body text-sf-muted leading-relaxed">
                        ・{note}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Price */}
            <div className="flex flex-col gap-1.5 mb-8 pb-8 border-b border-sf-line">
              {shouldShowCurrentPrice ? (
                <div className="flex items-baseline gap-3">
                  <span className="text-[1.75rem] font-light tracking-[0.04em] text-sf-ink" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
                    NT$ {currentPrice.toLocaleString()}
                  </span>
                  {hasCurrentPriceSale && (
                    <>
                      <span className="text-sm font-body text-sf-muted line-through">
                        NT$ {originalCurrentPrice.toLocaleString()}
                      </span>
                      <span className="text-xs font-body rounded-full text-sf-rose bg-sf-rose-bg px-2.5 py-0.5">
                        {discountLabel ?? `省 NT$ ${(originalCurrentPrice - currentPrice).toLocaleString()}`}
                      </span>
                    </>
                  )}
                </div>
              ) : product.priceRange ? (
                <>
                  {isTarotDepositProduct ? (
                    <div className="space-y-5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <CustomPriceTile label={`${customItemLabel}價格`} value={customItemPriceDisplay} />
                        <CustomPriceTile label="塔羅價格" value="價目表 9 折" note="各塔羅方案可於下方切換查看" />
                      </div>
                      <CustomPriceTile
                        label="本次付款金額"
                        value={selectedTarotTopic ? `NT$${currentPrice.toLocaleString()}` : "請先選擇占卜主題"}
                        note={`此金額包含${customItemLabel}訂金與所選塔羅方案；付款後主題不可更換`}
                      />
                      <div className="bg-sf-cream border border-sf-line px-4 py-4 sm:px-5 sm:py-5">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between mb-3">
                          <div>
                            <p className="text-[0.68rem] tracking-[0.18em] font-body text-sf-muted mb-1">
                              塔羅價目表
                            </p>
                            <p className="text-sm font-body text-sf-text leading-relaxed">
                              客製水晶搭配塔羅解析時，以下價格依原價 9 折計算
                            </p>
                          </div>
                          <span className="tarot-discount-badge rounded-full text-xs font-body text-sf-rose bg-sf-rose-bg px-2.5 py-1">
                            9 折優惠
                          </span>
                        </div>
                        <div className="scrollbar-hide flex gap-2 overflow-x-auto pb-1 mb-4">
                          {tarotReadingCategories.map((category) => {
                            const isActive = category.id === activeTarotCategory;
                            return (
                              <button
                                key={category.id}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => {
                                  setActiveTarotCategory(category.id);
                                  setSelectedTarotReadingName("");
                                }}
                                className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-body transition-colors ${
                                  isActive
                                    ? "border-sf-accent bg-sf-selected text-sf-ink"
                                    : "border-sf-line-strong bg-white text-sf-text hover:border-sf-accent/50"
                                }`}
                              >
                                {category.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {activeTarotPriceList.map((item) => (
                            <button
                              key={item.name}
                              type="button"
                              aria-pressed={selectedTarotReading?.name === item.name}
                              onClick={() => setSelectedTarotReadingName(item.name)}
                              className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-3 text-left transition-colors ${
                                selectedTarotReading?.name === item.name
                                  ? "border-sf-accent bg-sf-selected"
                                  : "border-sf-line bg-white hover:border-sf-accent/50"
                              }`}
                            >
                              <p className="text-sm font-body text-sf-ink leading-snug">{item.name}</p>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-medium text-sf-ink">
                                  NT$ {item.discountedPrice.toLocaleString()}
                                </p>
                                <p className="text-[0.65rem] font-body text-sf-muted line-through">
                                  NT$ {item.originalPrice.toLocaleString()}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                        {selectedTarotReading ? (
                        <div className="mt-4 border-l border-sf-line-strong bg-white px-4 py-4 sm:px-5 sm:py-5">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                              <p className="text-[0.68rem] tracking-[0.18em] font-body text-sf-muted mb-1">
                                方案內容
                              </p>
                              <p className="text-lg font-light text-sf-ink" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
                                {selectedTarotReading.name}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-medium text-sf-ink">
                                NT$ {selectedTarotReading.discountedPrice.toLocaleString()}
                              </p>
                              <p className="text-[0.65rem] font-body text-sf-muted line-through">
                                NT$ {selectedTarotReading.originalPrice.toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <ul className="space-y-2">
                            {selectedTarotReading.details.map((detail) => (
                              <li key={detail} className="flex gap-2 text-sm font-body leading-relaxed text-sf-text">
                                <span className="mt-[0.58em] h-1 w-1 shrink-0 rounded-full bg-brand-blush" />
                                <span>{detail}</span>
                              </li>
                            ))}
                          </ul>

                          {/* 占卜前需提供：欄位定義與客製表單共用 shared/tarotRequirements.ts */}
                          {selectedTarotRequirement && (
                            <div className="mt-4 border-t border-sf-line pt-3">
                              <p className="text-[0.68rem] tracking-[0.16em] font-body text-sf-muted mb-2">
                                占卜前需提供
                              </p>
                              {selectedTarotRequirement.requirements.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedTarotRequirement.requirements.map((item) => (
                                    <span
                                      key={item}
                                      className="border border-sf-line-strong bg-sf-cream px-2 py-0.5 text-xs font-body text-sf-text"
                                    >
                                      {item}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs font-body leading-relaxed text-sf-muted">
                                  {selectedTarotRequirement.note}
                                  <a
                                    href={CUSTOM_LINE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-1 underline decoration-brand-peach underline-offset-2 hover:text-sf-accent"
                                  >
                                    前往官方 LINE
                                  </a>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                        ) : (
                          <p className="mt-4 border border-dashed border-sf-line-strong bg-white px-4 py-4 text-sm font-body text-sf-muted">
                            請選擇一個占卜主題，系統會在付款前確認本次金額。
                          </p>
                        )}

                        {/* 單題制不在價目表內（沒有固定方案與欄位），引導客人私訊詢問 */}
                        <p className="mt-3 text-xs font-body leading-relaxed text-sf-muted">
                          想要單題制（題數制）嗎？需求依題目而定，請
                          <a
                            href={CUSTOM_LINE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mx-1 underline decoration-brand-peach underline-offset-2 hover:text-sf-accent"
                          >
                            透過官方 LINE
                          </a>
                          與店家確認。
                        </p>
                      </div>

                    </div>
                  ) : isBasicCustomDepositProduct ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <CustomPriceTile label={`${customItemLabel}價格`} value={customItemPriceDisplay} />
                      <CustomPriceTile label="訂金" value="NT$500" note="尾款由店家確認後另行通知" />
                    </div>
                  ) : splitCustomFeeLabel ? (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <CustomPriceTile label={`${customItemLabel}價格`} value={customItemPriceDisplay} />
                        <CustomPriceTile
                          label={splitCustomFeeLabel}
                          value={`NT$${splitCustomReadingFee.toLocaleString()}`}
                        />
                      </div>
                      {/* 這兩個方案的訂金含解析費，金額直接用商品售價，避免與實收脫節 */}
                      <CustomPriceTile
                        label="訂金"
                        value={`NT$${product.price.toLocaleString()}`}
                        note={`${splitCustomFeeName} NT$${splitCustomReadingFee.toLocaleString()} ＋ 客製${customItemLabel}訂金 NT$${CUSTOM_BRACELET_DEPOSIT.toLocaleString()}；尾款由店家確認後另行通知`}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-3">
                        <span className="text-[1.75rem] font-light tracking-[0.04em] text-sf-ink" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
                          {product.priceRange}
                        </span>
                      </div>
                    </>
                  )}
                </>
              ) : (
              <div className="flex items-baseline gap-3">
              <span className="text-[1.75rem] font-light tracking-[0.04em] text-sf-ink" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
                NT$ {currentPrice.toLocaleString()}
              </span>
              {product.category === "custom" && (
                <span className="text-xs font-body text-sf-muted bg-sf-cream px-2 py-0.5">
                  此為訂金價格
                </span>
              )}
              {hasProductDiscount && (selectedPurchaseOption?.originalPrice || product.originalPrice) && (
                <span className="text-sm font-body text-sf-muted line-through">
                  NT$ {(selectedPurchaseOption?.originalPrice ?? product.originalPrice ?? 0).toLocaleString()}
                </span>
              )}
              {hasProductDiscount && (selectedPurchaseOption?.originalPrice || product.originalPrice) && (
                <span className="text-xs font-body rounded-full text-sf-rose bg-sf-rose-bg px-2.5 py-0.5">
                  {discountLabel ?? `省 NT$ ${((selectedPurchaseOption?.originalPrice ?? product.originalPrice ?? 0) - currentPrice).toLocaleString()}`}
                </span>
              )}
            </div>
              )}
            </div>

            {product.category !== "custom" && (purchaseOptions.length > 0 || hasWristSizeOption || hasClaspOption || hasFitPreferenceOption) && (
              <div className="mb-8 pb-8 border-b border-sf-line space-y-5">
                {purchaseOptions.length > 0 && (
                  <div>
                    <p className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text mb-2">選擇方案</p>
                    <div className={`grid gap-2 ${purchaseOptions.length === 1 ? "grid-cols-1" : purchaseOptions.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
                      {purchaseOptions.map((option) => {
                        const optionSoldOut = purchaseOptionSoldOut(option);
                        const isActive = selectedPurchaseOption?.id === option.id;
                        return (
                          <button
                            type="button"
                            key={option.id}
                            disabled={optionSoldOut}
                            onClick={() => {
                              setSelectedPurchaseOptionId(option.id);
                              // 交還主圖控制權給方案圖，直到使用者再次點選相簿縮圖
                              setGallerySelection("option");
                            }}
                            className={`rounded-md px-3 py-3 text-xs font-body border transition-colors text-left disabled:cursor-not-allowed disabled:opacity-45 ${
                              isActive
                                ? "border-sf-accent bg-sf-selected text-sf-ink"
                                : "border-sf-line-strong text-sf-muted hover:border-sf-accent/50"
                            }`}
                          >
                            <span className="block font-medium">{option.label}</span>
                            {isGiftBundle && (
                              <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                                <span className="font-medium text-sf-ink">NT$ {option.price.toLocaleString()}</span>
                                {option.originalPrice != null && option.originalPrice > option.price && (
                                  <s className="text-sf-muted">NT$ {option.originalPrice.toLocaleString()}</s>
                                )}
                              </span>
                            )}
                            {option.description && (
                              <span className="block text-[0.6rem] mt-1 leading-relaxed opacity-70">
                                {option.description}
                              </span>
                            )}
                            {optionSoldOut && (
                              <span className="block text-[0.6rem] mt-1 text-red-600">售完</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {hasWristSizeOption && (
                  <div>
                    <div className="flex items-baseline gap-2 mb-2">
                      <p className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text">
                        {isComboPurchaseOption ? "組合手圍" : "手圍尺寸"}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowWristMeasureGuide((current) => !current)}
                        className="text-[0.65rem] font-body text-sf-accent underline decoration-brand-peach underline-offset-2 hover:text-sf-ink"
                      >
                        手圍怎麼測量？
                      </button>
                    </div>
                    {isComboPurchaseOption ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedWristSizeGroups.map((group) => (
                          <label key={group.id} className="block">
                            <span className="block text-[0.65rem] font-body text-sf-muted mb-1">
                              {group.label}
                            </span>
                            <select
                              value={selectedWristSizeSelections[group.id] ?? defaultWristSize}
                              onChange={(e) => setSelectedWristSizeSelections((current) => ({
                                ...current,
                                [group.id]: e.target.value,
                              }))}
                              className="w-full border border-sf-line-strong px-3 py-2.5 text-sm font-body focus:outline-none focus:border-sf-accent"
                            >
                              {wristSizes.map((size) => (
                                <option key={size} value={size}>
                                  {size} cm
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <select
                        value={selectedWristSize}
                        onChange={(e) => setSelectedWristSize(e.target.value)}
                        className="w-full border border-sf-line-strong px-3 py-2.5 text-sm font-body focus:outline-none focus:border-sf-accent"
                      >
                        {wristSizes.map((size) => (
                          <option key={size} value={size}>
                            {size} cm
                          </option>
                        ))}
                      </select>
                    )}
                    {showWristMeasureGuide && (
                      <div className="mt-3 bg-sf-cream border border-sf-line px-3 py-2.5">
                        <p className="text-xs font-body leading-relaxed text-sf-muted">
                          拿軟尺平貼手圍繞一圈。如果沒有軟尺，也可以拿一段棉線或紙條繞手圍，拿筆做記號後，再用一般直尺量那段線的長度。
                        </p>
                      </div>
                    )}
                  </div>
                )}
                {hasClaspOption && (
                  <div>
                    <div className="flex items-baseline gap-2 mb-2">
                      <p className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text">扣件類型</p>
                      <button
                        type="button"
                        onClick={() => setShowClaspGuide(true)}
                        className="text-[0.65rem] font-body text-sf-accent underline decoration-brand-peach underline-offset-2 hover:text-sf-ink"
                      >
                        點選看示意圖
                      </button>
                    </div>
                    <div className={`grid gap-2 ${claspChoices.length === 1 ? "grid-cols-1" : claspChoices.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
                      {claspChoices.map((opt) => (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => { setSelectedClaspType(opt.id); setHasSelectedClasp(true); }}
                          className={`px-2 py-2.5 text-xs font-body border transition-colors text-center rounded-md ${
                            selectedClaspType === opt.id && hasSelectedClasp
                              ? "border-sf-accent bg-sf-selected text-sf-ink"
                              : "border-sf-line-strong text-sf-muted hover:border-sf-accent/50"
                          }`}
                        >
                          <span className="block font-medium">{opt.label}</span>
                          <span className="block text-[0.6rem] mt-0.5 opacity-70">{opt.price}</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-3">
                      <ClaspDurabilityNotice />
                    </div>
                    <Dialog open={showClaspGuide} onOpenChange={setShowClaspGuide}>
                      <DialogContent className="w-[calc(100vw-2rem)] max-w-[900px] rounded-sm border-0 bg-white p-3 shadow-xl sm:max-w-[900px] sm:p-4">
                        <DialogTitle className="sr-only">扣件類型示意圖</DialogTitle>
                        <div className="flex max-h-[86vh] w-full items-center justify-center overflow-auto">
                          <img
                            src="/images/龍蝦扣磁扣.jpg"
                            alt="扣件類型示意圖"
                            className="max-h-[86vh] max-w-full rounded-sm object-contain"
                          />
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
                {hasFitPreferenceOption && (
                  <div>
                    <p className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text mb-2">鬆緊度</p>
                    <div className="grid grid-cols-2 gap-2">
                      {fitOptions.map((opt) => (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => setSelectedFitPreference(opt.id)}
                          className={`px-3 py-2.5 text-xs font-body border transition-colors text-left ${
                            selectedFitPreference === opt.id
                              ? "border-sf-accent bg-sf-selected text-sf-ink"
                              : "border-sf-line-strong text-sf-muted hover:border-sf-accent/50"
                          }`}
                        >
                          <span className="block font-medium">{opt.label}</span>
                          <span className="block text-[0.6rem] mt-0.5 opacity-70">{opt.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 客製商品的注意事項：直接顯示在下單按鈕上方，不收進分欄 */}
            {(product.category === "custom" || isGiftBundle) && product.disclaimer && (
              <div className="mb-4 rounded-md border border-sf-line bg-sf-cream px-4 py-4">
                <p className="mb-2 flex items-center gap-2 text-[0.7rem] font-body font-medium tracking-[0.12em] text-sf-text">
                  <CircleAlert className="h-3.5 w-3.5 text-brand-blush" strokeWidth={1.6} aria-hidden="true" />
                  注意事項
                </p>
                <div className="space-y-2 text-[0.8125rem] font-body font-light leading-[1.75] tracking-wide text-sf-text">
                  {product.disclaimer.split("\n").filter(Boolean).map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            )}

            {/* Custom product: payment-first CTA */}
            {product.category === "custom" && isCustomDepositProduct(product.id) && (
              <div ref={ctaRef} className="mb-4">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isTarotDepositProduct && !selectedTarotTopic}
                  className="w-full rounded-full py-3 text-sm font-body tracking-widest text-white transition-colors bg-sf-accent hover:bg-sf-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isTarotDepositProduct && !selectedTarotTopic ? "請先選擇占卜主題" : "加入購物袋"}
                </button>
                <p className="text-[0.65rem] font-body text-sf-muted text-center mt-2">
                  完成付款後，訂單頁會引導您填寫訂製需求
                </p>
              </div>
            )}

            {/* Qty + Add to Cart */}
            {product.category !== "custom" && <div ref={ctaRef} className="flex items-center gap-4 mb-6">
              <div className="flex items-center rounded-full border border-sf-line-strong">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="w-10 h-10 flex items-center justify-center text-sf-text hover:text-sf-ink transition-colors"
                  aria-label="減少"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-body">{qty}</span>
                <button
                  onClick={() => setQty(qty + 1)}
                  className="w-10 h-10 flex items-center justify-center text-sf-text hover:text-sf-ink transition-colors"
                  aria-label="增加"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={handleAddToCart}
                disabled={isSoldOutItem || isGiftBundleUnavailable}
                className="btn-primary flex-1 justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" />
                {isGiftBundleUnavailable ? "暫無可購買方案" : isSoldOutItem ? "售完" : "加入購物袋"}
              </button>
            </div>}

            {product.category !== "custom" && !isPreorderItem && (
              <div className="mb-6 border border-sf-line bg-sf-cream px-4 py-3">
                <p className="text-[0.68rem] tracking-[0.14em] font-body text-sf-muted mb-1">
                  出貨時間
                </p>
                <p className="text-sm font-body text-sf-text leading-relaxed">
                  {fulfillmentNote}
                </p>
              </div>
            )}

            {/* LINE contact for custom products */}
            {product.category === "custom" && (
              <p className="text-xs font-body text-sf-muted mb-6 leading-relaxed">
                有任何問題請私訊官方 LINE：
                <a
                  href={CUSTOM_LINE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[oklch(0.45_0.12_155)] underline underline-offset-2 hover:opacity-80"
                >
                  @011tymeh
                </a>
              </p>
            )}


            {/* Tabs */}
            <div>
              <div className="flex border-b border-sf-line mb-5">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 text-[0.7rem] tracking-[0.1em] font-body border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? "border-sf-accent text-sf-ink"
                        : "border-transparent text-sf-muted hover:text-sf-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === "benefits" && (
                <RichTextContent value={benefitText} />
              )}
              <div className="space-y-3" hidden={activeTab !== "content"}>
                <ul className="space-y-2">
                  {contentItems.map((item) => (
                    <li key={item} className="flex gap-3 text-sm font-body font-light text-sf-text">
                      <span className="text-brand-blush shrink-0 mt-0.5">◇</span>
                      {item}
                    </li>
                  ))}
                </ul>
                {seo?.specifications?.wristSize && (
                  <dl className="flex gap-2 text-sm font-body text-sf-text">
                    <dt>可選手圍</dt>
                    <dd>{seo.specifications.wristSize}</dd>
                  </dl>
                )}
              </div>
              {showHowToTab && activeTab === "howto" && (
                <ul className="space-y-2">
                  {product.howToUse.map((h, i) => (
                    <li key={i} className="flex gap-3 text-sm font-body font-light text-sf-text">
                      <span className="text-brand-blush shrink-0 mt-0.5 font-body">{i + 1}.</span>
                      {h}
                    </li>
                  ))}
                </ul>
              )}
              {product.category !== "custom" && activeTab === "warranty" && (
                <ul className="space-y-2">
                  {[
                    "3個月內有免費1次的保固",
                    "免費保固項目：換線、五金汰換、損壞維修",
                    "水晶不見要補差額",
                    "如需改尺寸、改設計屬於重新設計，不包含在免費保固的範圍內，如有需要，需酌收200$重新設計費",
                  ].map((item) => (
                    <li key={item} className="flex gap-3 text-sm font-body font-light text-sf-text">
                      <span className="text-brand-blush shrink-0 mt-0.5">◇</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {hasWristSizeOption && activeTab === "wrist" && (
                <ul className="space-y-2">
                  {[
                    "拿皮尺平貼在想戴手鍊的位置上，計算出「淨手圍」",
                    "請不要自行 +0.5cm、+1cm",
                    "如果需要微鬆、很鬆，可以跟我們說！我們會幫你調整",
                  ].map((item) => (
                    <li key={item} className="flex gap-3 text-sm font-body font-light text-sf-text">
                      <span className="text-brand-blush shrink-0 mt-0.5">◇</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* 顧客回饋：沒有已上架的回饋時整個區塊不會渲染 */}
      <ProductReviews productId={product.id} />

      {/* Related Products */}
      {related.length > 0 && (
        <section className="border-t border-sf-line py-14">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <p className="eyebrow mb-2">YOU MAY ALSO LIKE</p>
              <h2 className="heading-lg">相關商品</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {related.map((p) => (
                <Link key={p.id} href={`/products/${p.id}`}>
                  <div className="product-card group">
                    <div className="product-card-image">
                      <ResponsiveImage src={p.image} sizes="(min-width: 640px) 25vw, 50vw" alt={p.name} loading="lazy" decoding="async" />
                    </div>
                    <ProductCardInfo product={p} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      {hasStickyBuyBar && (
        <StickyBuyBar
          targetRef={ctaRef}
          priceLabel={isTarotDepositProduct && !selectedTarotTopic ? "請先選擇占卜主題" : `NT$ ${currentPrice.toLocaleString()}`}
          detail={stickySelectionSummary}
          onEditDetail={() => document.getElementById("product-options")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          buttonLabel={isGiftBundleUnavailable ? "暫無可購買方案" : isSoldOutItem ? "售完" : "加入購物袋"}
          disabled={isSoldOutItem || isGiftBundleUnavailable}
          onBuy={() => {
            if (isTarotDepositProduct && !selectedTarotTopic) {
              document.getElementById("product-options")?.scrollIntoView({ behavior: "smooth", block: "start" });
              toast.message("請先選擇塔羅占卜主題");
              return;
            }
            handleAddToCart();
          }}
        />
      )}
    </div>
  );
}
