import { lazy, Suspense, useEffect, useRef, useState, useMemo, type ChangeEvent } from "react";
import { useLocation } from "wouter";
import {
  Package, Plus, Search, Save, X, Upload, ImageIcon,
  Eye, EyeOff, Pencil, ChevronDown, ChevronUp, CalendarClock, Trash2, Percent, Truck
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { products as staticProducts } from "@/lib/data";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { normalizeImageUrl } from "@/lib/purchaseOptions";
import { compressImage } from "@/lib/imageCompression";
import { isLimitedEventProduct, LIMITED_EVENT_CATEGORY } from "@shared/limitedEventCategory";
import { PRODUCT_COLOR_SCHEMES, isProductColorScheme, type ProductColorScheme } from "@shared/productColors";
import { GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";
import { validateProductUnpublishTime } from "@shared/productSchedule";
import { PRODUCT_MOV_MAX_MB, PRODUCT_VIDEO_CONTENT_TYPE, PRODUCT_VIDEO_MAX_MB, PRODUCT_VIDEO_UPLOAD_FORMATS } from "@shared/productVideo";

// 富文字編輯器較大，開啟商品表單時才載入
const BenefitsEditor = lazy(() => import("@/components/admin/BenefitsEditor"));
import type { DbProduct } from "../../../drizzle/schema";

const CATEGORY_OPTIONS = [
  { id: "love", label: "愛情桃花" },
  { id: "wealth", label: "財運事業" },
  { id: "protect", label: "能量防護" },
  { id: "healing", label: "療癒系列" },
  { id: "necklace", label: "項鍊" },
  { id: "pendant", label: "吊飾" },
  { id: "energy-perfume", label: "能量香水" },
  { id: "men", label: "男款" },
  { id: "other", label: "其他" },
];

const CLASP_OPTIONS = [
  { id: "elastic" as const, label: "彈力繩", note: "免費" },
  { id: "lobster" as const, label: "龍蝦扣", note: "+200" },
  { id: "magnetic" as const, label: "磁扣", note: "+200" },
];

const DEFAULT_CLASP_OPTIONS = CLASP_OPTIONS.map((option) => option.id);
const DEFAULT_WRIST_SIZE_MIN = "13";
const DEFAULT_WRIST_SIZE_MAX = "19";
const WRIST_SIZE_STEP = 0.5;
const WRIST_PRICE_INPUT_CLASS = "w-full border border-[oklch(0.86_0_0)] px-2 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)] read-only:bg-[oklch(0.97_0_0)] aria-invalid:border-red-500 aria-invalid:focus:border-red-600 sm:px-3";

type FormState = {
  name: string;
  subtitle: string;
  categories: string[];
  originalPrice: string;
  price: string;
  priceRange: string;
  image: string;
  images: string[];
  videoUrl: string | null;
  tags: string;
  benefits: string;    // 水晶寓意，保留後台輸入的換行
  crystalType: string; // 每行一項內容，存檔時用 ｜ 串接
  color: ProductColorScheme | "";
  secondaryColor: ProductColorScheme | "";
  howToUse: string;    // 每行一個步驟（訂製下單流程）
  disclaimer: string;  // 注意事項（訂製）
  featured: boolean;
  active: boolean;
  isMonthlyLimited: boolean;
  isLimitedEvent: boolean;
  twoItemFreeShippingEligible: boolean;
  claspOptions: ("elastic" | "lobster" | "magnetic")[];
  showWristSize: boolean;
  showFitPreference: boolean;
  wristSizeMin: string;
  wristSizeMax: string;
  wristSizePriceRules: { maxWristSize: string; price: string }[];
  purchaseOptions: {
    id: string;
    label: string;
    type: "single" | "combo";
    price: string;
    originalPrice: string;
    description: string;
    stock: string;
    active: boolean;
    image: string;
    wristSizePriceRules: { maxWristSize: string; price: string }[];
    wristSizeGroups: {
      id: string;
      label: string;
      wristSizePriceRules: { maxWristSize: string; price: string }[];
    }[];
  }[];
  scheduledPublishAt: string;
  scheduledUnpublishAt: string;
  initialStock: string;
};

const DEFAULT_FORM: FormState = {
  name: "",
  subtitle: "",
  categories: ["healing"],
  originalPrice: "",
  price: "",
  priceRange: "",
  image: "",
  images: [],
  videoUrl: null,
  tags: "",
  benefits: "",
  crystalType: "",
  color: "",
  secondaryColor: "",
  howToUse: "",
  disclaimer: "",
  featured: false,
  active: true,
  isMonthlyLimited: false,
  isLimitedEvent: false,
  twoItemFreeShippingEligible: true,
  claspOptions: [...DEFAULT_CLASP_OPTIONS],
  showWristSize: true,
  showFitPreference: true,
  wristSizeMin: DEFAULT_WRIST_SIZE_MIN,
  wristSizeMax: DEFAULT_WRIST_SIZE_MAX,
  wristSizePriceRules: [],
  purchaseOptions: [],
  scheduledPublishAt: "",
  scheduledUnpublishAt: "",
  initialStock: "5",
};

function formatDateTimeLocal(value?: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() + 8 * 3600_000).toISOString().slice(0, 16);
}

function formatAdminDateTime(value?: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function parseScheduledTime(value: string) {
  if (!value) return null;
  const date = new Date(`${value}+08:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseWristSize(value: string) {
  const input = value.trim();
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(input) ? Number(input) : NaN;
}

function isValidWristSize(value: number) {
  return value >= 0 && value <= 99 && Number.isInteger(value / WRIST_SIZE_STEP);
}

function toFormWristSizePriceRules(rules?: { maxWristSize: number; price: number }[] | null) {
  return (rules ?? [])
    .slice()
    .sort((a, b) => a.maxWristSize - b.maxWristSize)
    .map((rule) => ({
      maxWristSize: String(rule.maxWristSize),
      price: String(rule.price),
    }));
}

function toFormPurchaseOptions(options?: DbProduct["purchaseOptions"] | null): FormState["purchaseOptions"] {
  return (options ?? []).map((option) => ({
    id: option.id,
    label: option.label,
    type: option.type ?? "single",
    price: String(option.price),
    originalPrice: option.originalPrice ? String(option.originalPrice) : "",
    description: option.description ?? "",
    stock: option.stock == null ? "" : String(option.stock),
    active: option.active !== false,
    image: option.image ?? "",
    wristSizePriceRules: toFormWristSizePriceRules(option.wristSizePriceRules),
    wristSizeGroups: (option.wristSizeGroups ?? []).map((group) => ({
      id: group.id,
      label: group.label,
      wristSizePriceRules: toFormWristSizePriceRules(group.wristSizePriceRules),
    })),
  }));
}

function slugifyOptionId(value: string) {
  const normalized = value.trim().toLowerCase();
  const preset: Record<string, string> = {
    男款: "male",
    女款: "female",
    兩條組合: "couple-set",
    双條組合: "couple-set",
    情侶組: "couple-set",
  };
  if (preset[value.trim()]) return preset[value.trim()];
  const ascii = normalized
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "");
  if (ascii) return ascii;
  const encoded = Array.from(normalized)
    .map((char) => char.charCodeAt(0).toString(36))
    .join("-");
  return encoded ? `option-${encoded.slice(0, 48)}` : "option";
}

function makeUniqueOptionId(baseId: string, usedIds: Set<string>) {
  let id = baseId;
  let suffix = 2;
  while (usedIds.has(id)) {
    const suffixText = `-${suffix}`;
    id = `${baseId.slice(0, 64 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

function formatPriceRange(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const normalized = trimmed.replace(/\s*~\s*/g, " ~ ");
  const numbers = normalized.match(/\d[\d,]*/g);

  if (numbers && numbers.length >= 2 && /^[\s$NTnt,.~\d-]+$/.test(normalized)) {
    const [min, max] = numbers.map((n) => Number(n.replace(/,/g, "")));
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return `NT$${min.toLocaleString()} ~ ${max.toLocaleString()}`;
    }
  }

  if (numbers && numbers.length === 1 && /^[\s$NTnt,.\d]+$/.test(normalized)) {
    const amount = Number(numbers[0].replace(/,/g, ""));
    if (Number.isFinite(amount)) return `NT$${amount.toLocaleString()}`;
  }

  return /^NT\$/i.test(normalized) ? normalized.replace(/^nt\$/i, "NT$") : normalized;
}

function getCategoryLabel(category: string) {
  if (category === "custom") return "訂製";
  return CATEGORY_OPTIONS.find((c) => c.id === category)?.label ?? category;
}

function getProductCategoryLabels(product: DbProduct) {
  return product.categoryLabels?.length ? product.categoryLabels : [product.categoryLabel];
}

function getProductImages(product: Pick<DbProduct, "image" | "images">) {
  const images = product.images?.length ? product.images : [product.image].filter(Boolean);
  return images.map(normalizeImageUrl);
}

// ── 庫存行內編輯（沿用 AdminInventory 的模式）──────────────────────────────
function StockCell({ productId, productName, isMonthlyLimited }: { productId: string; productName: string; isMonthlyLimited?: boolean }) {
  const utils = trpc.useUtils();
  const { data: inventory, isLoading } = trpc.inventory.getInventory.useQuery({ productId });
  const [editing, setEditing] = useState(false);
  const [stockVal, setStockVal] = useState("");

  const saveMutation = trpc.inventory.setInventory.useMutation({
    onSuccess: async () => {
      toast.success("庫存已更新");
      setEditing(false);
      await utils.inventory.getInventory.invalidate({ productId });
    },
    onError: (err) => toast.error(err.message || "更新失敗"),
  });

  const currentStock = inventory?.stock ?? 5;

  const startEdit = () => {
    setStockVal(String(currentStock));
    setEditing(true);
  };

  const save = () => {
    const n = parseInt(stockVal, 10);
    if (!Number.isInteger(n) || n < -1) {
      toast.error("庫存請輸入 -1 或 0 以上的整數");
      return;
    }
    saveMutation.mutate({ productId, productName, stock: n, allowPreorder: inventory?.allowPreorder ?? !isMonthlyLimited });
  };

  if (isLoading) return <span className="text-xs text-[oklch(0.6_0_0)] font-body">—</span>;

  if (editing) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={-1}
          value={stockVal}
          onChange={(e) => setStockVal(e.target.value)}
          className="w-16 border border-[oklch(0.86_0_0)] px-2 py-1 text-xs font-body"
          autoFocus
        />
        <button
          onClick={save}
          disabled={saveMutation.isPending}
          aria-label="儲存庫存"
          className="p-1 text-[oklch(0.15_0_0)] hover:opacity-70"
        >
          <Save className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setEditing(false)}
          aria-label="取消庫存編輯"
          className="p-1 text-[oklch(0.5_0_0)] hover:opacity-70"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={startEdit}
      aria-label={`編輯 ${productName} 庫存`}
      className="w-16 border border-[oklch(0.82_0_0)] px-2 py-1 text-xs font-body text-[oklch(0.3_0_0)] hover:border-[oklch(0.4_0_0)] bg-white text-center"
    >
      {currentStock === -1 ? "無限" : currentStock}
    </button>
  );
}

// ── 商品列表行 ──────────────────────────────────────────────────────────────
function ProductRow({
  product,
  selected,
  selectionMode,
  selectable,
  onSelectChange,
  onEdit,
}: {
  product: DbProduct;
  selected: boolean;
  selectionMode: boolean;
  selectable: boolean;
  onSelectChange: (id: string, selected: boolean) => void;
  onEdit: (p: DbProduct) => void;
}) {
  const utils = trpc.useUtils();
  const isScheduled = !product.active && product.scheduledPublishAt && new Date(product.scheduledPublishAt).getTime() > Date.now();
  const isDiscounted = Boolean(product.originalPrice && product.originalPrice > product.price);
  const discountRate = isDiscounted && product.originalPrice
    ? Math.round((product.price / product.originalPrice) * 100) / 10
    : null;
  const toggleActive = trpc.product.toggleActive.useMutation({
    onSuccess: async () => {
      toast.success(product.active ? "商品已下架" : "商品已上架");
      await utils.product.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "操作失敗"),
  });
  const removeProduct = trpc.product.remove.useMutation({
    onSuccess: async () => {
      toast.success("商品已刪除");
      await utils.product.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "刪除失敗"),
  });

  const handleRemove = () => {
    const confirmed = window.confirm(`確定要刪除「${product.name}」嗎？刪除後前台不會再顯示此商品。`);
    if (!confirmed) return;
    removeProduct.mutate({ id: product.id });
  };

  return (
    <div className="bg-white border border-[oklch(0.9_0_0)] px-4 py-3">
      <div className={`grid gap-3 items-start lg:items-center ${
        selectionMode
          ? "grid-cols-[20px_56px_minmax(0,1fr)] lg:grid-cols-[20px_56px_minmax(0,1fr)_80px_70px_80px_176px]"
          : "grid-cols-[56px_minmax(0,1fr)] lg:grid-cols-[56px_minmax(0,1fr)_80px_70px_80px_176px]"
      }`}>
        {selectionMode && (
          <input
            type="checkbox"
            checked={selected}
            disabled={!selectable}
            onChange={(e) => onSelectChange(product.id, e.target.checked)}
            aria-label={`選取 ${product.name}`}
            className="mt-5 h-4 w-4 disabled:opacity-30"
          />
        )}
        <img
          src={product.image}
          alt={product.name}
          className="w-14 h-14 object-cover bg-[oklch(0.94_0_0)] border border-[oklch(0.9_0_0)]"
        />

        <div className="min-w-0">
          <p className="text-sm font-medium text-[oklch(0.12_0_0)] truncate">{product.name}</p>
          <p className="text-xs text-[oklch(0.5_0_0)] font-body mt-0.5">{getProductCategoryLabels(product).join("、")}</p>
          {isScheduled && (
            <p className="text-xs text-amber-700 font-body mt-0.5 flex items-center gap-1">
              <CalendarClock className="w-3 h-3" />
              {formatAdminDateTime(product.scheduledPublishAt)} 上架
            </p>
          )}
          {product.scheduledUnpublishAt && (
            <p className="text-xs text-amber-700 font-body mt-0.5 flex items-center gap-1">
              <CalendarClock className="w-3 h-3" />
              {formatAdminDateTime(product.scheduledUnpublishAt)} 下架
            </p>
          )}
          <p className="text-xs text-[oklch(0.4_0_0)] font-body mt-0.5">
            {product.originalPrice && product.originalPrice > product.price ? (
              <>
                <span className="line-through text-[oklch(0.62_0_0)] mr-1">NT$ {product.originalPrice.toLocaleString()}</span>
                <span>NT$ {product.price.toLocaleString()}</span>
              </>
            ) : product.priceRange ? (
              product.priceRange
            ) : (
              <>NT$ {product.price.toLocaleString()}</>
            )}
          </p>
          {product.originalPrice && product.originalPrice > product.price && product.priceRange && (
            <p className="text-xs text-[oklch(0.55_0_0)] font-body mt-0.5">{product.priceRange}</p>
          )}
        </div>

        <div className={`${selectionMode ? "col-start-3" : "col-start-2"} text-left lg:col-auto lg:text-center`}>
          {product.category === "custom" ? (
            <span className="text-xs font-body text-[oklch(0.6_0_0)]">—</span>
          ) : (
            <>
              <p className="text-[10px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">庫存</p>
              <StockCell productId={product.id} productName={product.name} isMonthlyLimited={product.isMonthlyLimited} />
            </>
          )}
        </div>

        <div className={`${selectionMode ? "col-start-3" : "col-start-2"} text-left lg:col-auto lg:text-center`}>
          <span className={`inline-block text-[10px] tracking-widest px-2 py-0.5 font-body ${
            isScheduled
              ? "bg-amber-50 text-amber-700 border border-amber-200"
              : product.active
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-[oklch(0.94_0_0)] text-[oklch(0.5_0_0)] border border-[oklch(0.88_0_0)]"
          }`}>
            {isScheduled ? "預約" : product.active ? "上架" : "下架"}
          </span>
        </div>

        <div className={`${selectionMode ? "col-start-3" : "col-start-2"} text-left lg:col-auto lg:text-center`}>
          <div className="flex flex-wrap items-center gap-1 lg:flex-col">
            {product.featured && (
              <span className="inline-block text-[10px] tracking-widest px-2 py-0.5 font-body bg-amber-50 text-amber-700 border border-amber-200">
                精選
              </span>
            )}
            {product.isMonthlyLimited && (
              <span className="inline-block text-[10px] tracking-widest px-2 py-0.5 font-body bg-rose-50 text-rose-700 border border-rose-200">
                月限
              </span>
            )}
            <span className={`inline-block text-[10px] tracking-widest px-2 py-0.5 font-body border ${
              isDiscounted
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-[oklch(0.88_0_0)] bg-[oklch(0.97_0_0)] text-[oklch(0.55_0_0)]"
            }`}>
              {isDiscounted ? `${discountRate} 折中` : "無折扣"}
            </span>
            <span className={`inline-block text-[10px] tracking-widest px-2 py-0.5 font-body border ${
              product.twoItemFreeShippingEligible
                ? "border-sky-200 bg-sky-50 text-sky-700"
                : "border-[oklch(0.88_0_0)] bg-[oklch(0.97_0_0)] text-[oklch(0.55_0_0)]"
            }`}>
              {product.twoItemFreeShippingEligible ? "可計入兩件免運" : "不計入兩件免運"}
            </span>
          </div>
        </div>

        <div className={`${selectionMode ? "col-start-3" : "col-start-2"} flex flex-wrap items-center justify-start gap-2 lg:col-auto lg:justify-end`}>
          <button
            onClick={() => onEdit(product)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)]"
          >
            <Pencil className="w-3 h-3" />
            編輯
          </button>
          <button
            onClick={() => toggleActive.mutate({ id: product.id, active: !product.active })}
            disabled={toggleActive.isPending || removeProduct.isPending}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-body border disabled:opacity-50 ${
              product.active
                ? "border-[oklch(0.86_0_0)] text-[oklch(0.45_0_0)] hover:border-red-300 hover:text-red-600"
                : "border-green-300 text-green-700 hover:bg-green-50"
            }`}
          >
            {product.active ? <><EyeOff className="w-3 h-3" />下架</> : <><Eye className="w-3 h-3" />上架</>}
          </button>
          <button
            onClick={handleRemove}
            disabled={removeProduct.isPending || toggleActive.isPending}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-body border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="w-3 h-3" />
            刪除
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 新增 / 編輯 Modal ─────────────────────────────────────────────────────────
function ProductModal({
  editing,
  onClose,
}: {
  editing: DbProduct | null;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoUpload = useRef<AbortController | null>(null);
  const [form, setForm] = useState<FormState>(() =>
    editing
      ? {
          name: editing.name,
          subtitle: editing.subtitle ?? "",
          categories: (editing.categories?.length ? editing.categories : [editing.category])
            .filter(category => category !== LIMITED_EVENT_CATEGORY.id),
          originalPrice: editing.originalPrice ? String(editing.originalPrice) : "",
          price: String(editing.price),
          priceRange: editing.priceRange ?? "",
          image: editing.image,
          images: getProductImages(editing),
          videoUrl: editing.videoUrl ?? null,
          tags: ((editing.tags as string[]) ?? []).join(", "),
          benefits: ((editing.benefits as string[]) ?? []).join("\n"),
          crystalType: (editing.crystalType ?? "").split("｜").filter(Boolean).join("\n"),
          color: isProductColorScheme(editing.color) ? editing.color : "",
          secondaryColor: isProductColorScheme(editing.secondaryColor) ? editing.secondaryColor : "",
          howToUse: ((editing.howToUse as string[]) ?? []).join("\n"),
          disclaimer: editing.disclaimer ?? "",
          featured: editing.featured,
          active: editing.active,
          isMonthlyLimited: editing.isMonthlyLimited,
          isLimitedEvent: isLimitedEventProduct(editing),
          twoItemFreeShippingEligible: editing.twoItemFreeShippingEligible ?? true,
          claspOptions: editing.claspOptions ?? [...DEFAULT_CLASP_OPTIONS],
          showWristSize: editing.showWristSize ?? true,
          showFitPreference: editing.showFitPreference ?? true,
          wristSizeMin: String(editing.wristSizeMin ?? DEFAULT_WRIST_SIZE_MIN),
          wristSizeMax: String(editing.wristSizeMax ?? DEFAULT_WRIST_SIZE_MAX),
          wristSizePriceRules: toFormWristSizePriceRules(editing.wristSizePriceRules),
          purchaseOptions: toFormPurchaseOptions(editing.purchaseOptions),
          scheduledPublishAt: formatDateTimeLocal(editing.scheduledPublishAt),
          scheduledUnpublishAt: formatDateTimeLocal(editing.scheduledUnpublishAt),
          initialStock: "5",
        }
      : DEFAULT_FORM
  );
  const [compressing, setCompressing] = useState(false);
  const [videoTransfer, setVideoTransfer] = useState<"uploading" | "converting" | null>(null);
  const authorizeVideoUpload = trpc.product.authorizeProductVideoUpload.useMutation();
  const convertMov = trpc.product.convertProductMov.useMutation();

  useEffect(() => () => videoUpload.current?.abort(), []);
  // 所有方案共用一個檔案選擇器，用索引記住上傳目標
  const optionImageInputRef = useRef<HTMLInputElement>(null);
  const uploadProductImage = trpc.product.uploadProductImage.useMutation();

  /** 壓縮後上傳到 Vercel Blob，回傳圖片網址（不再把 base64 存進商品資料） */
  const uploadCompressedImage = async (file: File) => {
    const dataUrl = await compressImage(file, { maxSize: 1600, quality: 0.82 });
    const { url } = await uploadProductImage.mutateAsync({
      contentType: "image/jpeg",
      dataBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    });
    return url;
  };
  const [pendingOptionIndex, setPendingOptionIndex] = useState<number | null>(null);
  const [showMoreFields, setShowMoreFields] = useState(false);

  const selectedCategories = form.categories;
  const primaryCategory = selectedCategories[0] ?? "";
  const categoryLabels = selectedCategories.map(getCategoryLabel);

  const wristSizeMin = parseWristSize(form.wristSizeMin);
  const wristSizeMax = parseWristSize(form.wristSizeMax);
  const wristSizeMinInvalid = !isValidWristSize(wristSizeMin) || wristSizeMin > wristSizeMax;
  const wristSizeMaxInvalid = !isValidWristSize(wristSizeMax) || wristSizeMin > wristSizeMax;
  const hasWristPriceRules = form.wristSizePriceRules.length > 0;
  // 未設定區間的商品仍用商品售價，避免將單一售價商品改成按手圍計價。
  const wristPriceRules = hasWristPriceRules ? form.wristSizePriceRules : [{ maxWristSize: form.wristSizeMax, price: form.price }];
  const wristPriceRanges = wristPriceRules.map((rule, index) => {
    const previousEnd = parseWristSize(wristPriceRules[index - 1]?.maxWristSize ?? "");
    const start = index === 0 ? wristSizeMin : previousEnd + WRIST_SIZE_STEP;
    const isLast = index === wristPriceRules.length - 1;
    const endInput = isLast ? form.wristSizeMax : rule.maxWristSize;
    const end = parseWristSize(endInput);
    const price = rule.price.trim() === "" ? NaN : Number(rule.price);
    return {
      start,
      endInput,
      isLast,
      maxWristSize: end,
      price,
      priceInput: rule.price,
      startInvalid: !isValidWristSize(start) || start < wristSizeMin || start > wristSizeMax || start > end,
      endInvalid: !isValidWristSize(end) || end < wristSizeMin || end > wristSizeMax || end < start,
      priceInvalid: !Number.isSafeInteger(price) || price < 0,
    };
  });
  const wristRangesInvalid = wristSizeMinInvalid || wristSizeMaxInvalid ||
    wristPriceRanges.some(({ startInvalid, endInvalid }) => startInvalid || endInvalid);
  const wristPricesInvalid = wristRangesInvalid || wristPriceRanges.some(({ priceInvalid }) => priceInvalid);
  const lastWristPriceRange = wristPriceRanges[wristPriceRanges.length - 1];
  const canSplitWristPriceRange = !wristRangesInvalid && lastWristPriceRange.start < wristSizeMax;

  const toggleClaspOption = (id: FormState["claspOptions"][number]) => {
    setForm((current) => ({
      ...current,
      claspOptions: current.claspOptions.includes(id)
        ? current.claspOptions.filter((option) => option !== id)
        : [...current.claspOptions, id],
    }));
  };
  const addWristSizePriceRule = () => {
    if (!canSplitWristPriceRange) return;
    const midpoint = (lastWristPriceRange.start + wristSizeMax) / 2;
    const splitEnd = Math.floor(midpoint / WRIST_SIZE_STEP) * WRIST_SIZE_STEP;
    setForm((current) => ({
      ...current,
      wristSizePriceRules: [
        ...current.wristSizePriceRules.slice(0, -1),
        { maxWristSize: String(splitEnd), price: lastWristPriceRange.priceInput },
        { maxWristSize: current.wristSizeMax, price: lastWristPriceRange.priceInput },
      ],
    }));
  };
  const updateWristSizePriceRule = (
    index: number,
    field: keyof FormState["wristSizePriceRules"][number],
    value: string
  ) => {
    setForm((current) => current.wristSizePriceRules.length === 0
      ? { ...current, price: value }
      : {
          ...current,
          wristSizePriceRules: current.wristSizePriceRules.map((rule, ruleIndex) =>
            ruleIndex === index ? { ...rule, [field]: value } : rule
          ),
        });
  };
  const removeWristSizePriceRule = (index: number) => {
    setForm((current) => current.wristSizePriceRules.length <= 1
      ? current
      : {
          ...current,
          wristSizePriceRules: current.wristSizePriceRules.filter((_, ruleIndex) => ruleIndex !== index),
        });
  };
  const addPurchaseOption = () => {
    setForm((current) => ({
      ...current,
      purchaseOptions: [
        ...current.purchaseOptions,
        {
          id: `option-${current.purchaseOptions.length + 1}`,
          label: "",
          price: current.price,
          originalPrice: "",
          description: "",
          stock: "",
          active: true,
          image: "",
          wristSizePriceRules: [],
          type: "single",
          wristSizeGroups: [],
        },
      ],
    }));
  };
  const updatePurchaseOption = (
    index: number,
    field: keyof FormState["purchaseOptions"][number],
    value: string | boolean
  ) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, optionIndex) => {
        if (optionIndex !== index) return option;
        const next = { ...option, [field]: value };
        if (field === "label" && !option.id.startsWith("option-")) return next;
        if (field === "label") next.id = slugifyOptionId(String(value));
        return next;
      }),
    }));
  };
  const removePurchaseOption = (index: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.filter((_, optionIndex) => optionIndex !== index),
    }));
  };
  const addPurchaseOptionWristSizePriceRule = (optionIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizePriceRules: [
                ...option.wristSizePriceRules,
                { maxWristSize: "", price: option.price || current.price },
              ],
            }
          : option
      ),
    }));
  };
  const updatePurchaseOptionWristSizePriceRule = (
    optionIndex: number,
    ruleIndex: number,
    field: "maxWristSize" | "price",
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizePriceRules: option.wristSizePriceRules.map((rule, currentRuleIndex) =>
                currentRuleIndex === ruleIndex ? { ...rule, [field]: value } : rule
              ),
            }
          : option
      ),
    }));
  };
  const removePurchaseOptionWristSizePriceRule = (optionIndex: number, ruleIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizePriceRules: option.wristSizePriceRules.filter((_, currentRuleIndex) => currentRuleIndex !== ruleIndex),
            }
          : option
      ),
    }));
  };
  const addPurchaseOptionWristSizeGroup = (optionIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              type: "combo",
              wristSizeGroups: [
                ...option.wristSizeGroups,
                {
                  id: `group-${option.wristSizeGroups.length + 1}`,
                  label: option.wristSizeGroups.length === 0 ? "男款手圍" : option.wristSizeGroups.length === 1 ? "女款手圍" : `第 ${option.wristSizeGroups.length + 1} 條手圍`,
                  wristSizePriceRules: [],
                },
              ],
            }
          : option
      ),
    }));
  };
  const updatePurchaseOptionWristSizeGroup = (
    optionIndex: number,
    groupIndex: number,
    field: "label",
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizeGroups: option.wristSizeGroups.map((group, currentGroupIndex) =>
                currentGroupIndex === groupIndex ? { ...group, [field]: value } : group
              ),
            }
          : option
      ),
    }));
  };
  const removePurchaseOptionWristSizeGroup = (optionIndex: number, groupIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizeGroups: option.wristSizeGroups.filter((_, currentGroupIndex) => currentGroupIndex !== groupIndex),
            }
          : option
      ),
    }));
  };
  const addPurchaseOptionGroupPriceRule = (optionIndex: number, groupIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizeGroups: option.wristSizeGroups.map((group, currentGroupIndex) =>
                currentGroupIndex === groupIndex
                  ? {
                      ...group,
                      wristSizePriceRules: [
                        ...group.wristSizePriceRules,
                        { maxWristSize: "", price: option.price || current.price },
                      ],
                    }
                  : group
              ),
            }
          : option
      ),
    }));
  };
  const updatePurchaseOptionGroupPriceRule = (
    optionIndex: number,
    groupIndex: number,
    ruleIndex: number,
    field: "maxWristSize" | "price",
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizeGroups: option.wristSizeGroups.map((group, currentGroupIndex) =>
                currentGroupIndex === groupIndex
                  ? {
                      ...group,
                      wristSizePriceRules: group.wristSizePriceRules.map((rule, currentRuleIndex) =>
                        currentRuleIndex === ruleIndex ? { ...rule, [field]: value } : rule
                      ),
                    }
                  : group
              ),
            }
          : option
      ),
    }));
  };
  const removePurchaseOptionGroupPriceRule = (optionIndex: number, groupIndex: number, ruleIndex: number) => {
    setForm((current) => ({
      ...current,
      purchaseOptions: current.purchaseOptions.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              wristSizeGroups: option.wristSizeGroups.map((group, currentGroupIndex) =>
                currentGroupIndex === groupIndex
                  ? {
                      ...group,
                      wristSizePriceRules: group.wristSizePriceRules.filter((_, currentRuleIndex) => currentRuleIndex !== ruleIndex),
                    }
                  : group
              ),
            }
          : option
      ),
    }));
  };
  const pickPurchaseOptionImage = (index: number) => {
    setPendingOptionIndex(index);
    optionImageInputRef.current?.click();
  };
  const handleOptionImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetIndex = pendingOptionIndex;
    e.target.value = "";
    setPendingOptionIndex(null);
    if (!file || targetIndex == null) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("每張圖片請小於 10MB");
      return;
    }
    setCompressing(true);
    try {
      const url = await uploadCompressedImage(file);
      updatePurchaseOption(targetIndex, "image", url);
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "圖片上傳失敗，請重試");
    }
    setCompressing(false);
  };

  const setInventory = trpc.inventory.setInventory.useMutation();
  const createProduct = trpc.product.create.useMutation({
    onSuccess: async ({ id }) => {
      if (form.initialStock !== "") {
        const stock = parseInt(form.initialStock, 10);
        if (Number.isInteger(stock) && stock >= -1) {
          await setInventory.mutateAsync({
            productId: id,
            productName: form.name,
            stock,
            allowPreorder: !form.isMonthlyLimited,
          });
        }
      }
      toast.success("商品已新增");
      await utils.product.adminList.invalidate();
      onClose();
    },
    onError: (err) => toast.error(err.message || "新增失敗"),
  });
  const updateProduct = trpc.product.update.useMutation({
    onSuccess: async () => {
      toast.success("商品已更新");
      await utils.product.adminList.invalidate();
      await utils.product.list.invalidate();
      if (editing?.id) {
        await utils.product.getById.invalidate({ id: editing.id });
      }
      onClose();
    },
    onError: (err) => toast.error(err.message || "更新失敗"),
  });

  const setGalleryImages = (images: string[]) => {
    setForm((p) => ({ ...p, images, image: images[0] ?? "" }));
  };

  const handleVideoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || videoUpload.current) return;
    const extension = file.name.match(/\.(mp4|mov)$/i)?.[1].toLowerCase();
    if (extension !== "mp4" && extension !== "mov") {
      toast.error("請選擇 MP4 或 MOV 影片");
      return;
    }
    if (extension === "mp4" && file.type && file.type !== PRODUCT_VIDEO_CONTENT_TYPE) {
      toast.error("請選擇有效的 MP4 影片");
      return;
    }
    const { contentType, maxBytes, maxMB } = PRODUCT_VIDEO_UPLOAD_FORMATS[extension];
    if (!file.size || file.size > maxBytes) {
      toast.error(`請選擇 ${maxMB} MB 以內的 ${extension.toUpperCase()} 影片`);
      return;
    }

    const controller = new AbortController();
    videoUpload.current = controller;
    setVideoTransfer("uploading");
    try {
      const { put } = await import("@vercel/blob/client");
      const { pathname, token } = await authorizeVideoUpload.mutateAsync({ format: extension });
      if (controller.signal.aborted) return;
      const uploaded = await put(pathname, file, {
        access: "public",
        token,
        contentType,
        abortSignal: controller.signal,
      });
      let { url } = uploaded;
      if (extension === "mov") {
        if (!controller.signal.aborted) setVideoTransfer("converting");
        ({ url } = await convertMov.mutateAsync({ url: uploaded.url }));
      }
      if (!controller.signal.aborted) setForm(current => ({ ...current, videoUrl: url }));
    } catch (error) {
      if (!controller.signal.aborted) {
        toast.error(error instanceof Error && error.message ? error.message : "影片上傳失敗，請重試");
      }
    } finally {
      videoUpload.current = null;
      if (!controller.signal.aborted) setVideoTransfer(null);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const oversized = files.find((file) => file.size > 10 * 1024 * 1024);
    if (oversized) {
      toast.error("每張圖片請小於 10MB");
      e.target.value = "";
      return;
    }
    setCompressing(true);
    try {
      // 逐張上傳，避免單次請求過大
      for (const file of files) {
        const url = await uploadCompressedImage(file);
        setForm((p) => {
          const images = [...p.images, url];
          return { ...p, images, image: images[0] ?? "" };
        });
      }
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "圖片上傳失敗，請重試");
    }
    setCompressing(false);
    e.target.value = "";
  };

  const handleRemoveImage = (index: number) => {
    const images = form.images.filter((_, i) => i !== index);
    setGalleryImages(images);
  };

  const handleSetPrimaryImage = (index: number) => {
    if (index === 0) return;
    const images = [...form.images];
    const [selected] = images.splice(index, 1);
    setGalleryImages([selected, ...images]);
  };

  const handleSubmit = async () => {
    if (wristPricesInvalid) return;
    if (!form.name.trim()) { toast.error("請填寫商品名稱"); return; }
    const productPrice = form.price.trim() === "" ? NaN : Number(form.price);
    if (!Number.isSafeInteger(productPrice) || productPrice < 0) { toast.error("請填寫正確價格"); return; }
    if (form.originalPrice && isNaN(Number(form.originalPrice))) { toast.error("請填寫正確原價"); return; }
    if (selectedCategories.length === 0) { toast.error("請至少選擇一個分類"); return; }

    const galleryImages = form.images.map(normalizeImageUrl).filter(Boolean);
    const imageUrl = galleryImages[0];
    if (!imageUrl) { toast.error("請至少上傳一張圖片"); return; }
    const scheduledPublishAt = parseScheduledTime(form.scheduledPublishAt);
    if (form.scheduledPublishAt && !scheduledPublishAt) { toast.error("請填寫正確的預約上架時間"); return; }
    if (scheduledPublishAt && scheduledPublishAt.getTime() <= Date.now()) {
      toast.error("預約上架時間需晚於現在");
      return;
    }
    const active = !scheduledPublishAt && form.active;
    const scheduledUnpublishAt = parseScheduledTime(form.scheduledUnpublishAt);
    if (form.scheduledUnpublishAt && !scheduledUnpublishAt) {
      toast.error("請填寫正確的預約下架時間");
      return;
    }
    const unpublishError = validateProductUnpublishTime(scheduledUnpublishAt, scheduledPublishAt, active);
    if (unpublishError) { toast.error(unpublishError); return; }
    const wristSizePriceRules = hasWristPriceRules
      ? wristPriceRanges.map(({ maxWristSize, price }) => ({ maxWristSize, price }))
      : [];
    const usedPurchaseOptionIds = new Set<string>();
    const purchaseOptions = form.purchaseOptions
      .map((option) => {
        const label = option.label.trim();
        const baseId = editing?.id === GIFT_BUNDLE_2027_PRODUCT_ID
          ? option.id
          : slugifyOptionId(label || option.id);
        const optionWristSizePriceRules = option.wristSizePriceRules
          .map((rule) => ({
            maxWristSize: parseWristSize(rule.maxWristSize),
            price: Number(rule.price),
          }))
          .filter((rule) => !(Number.isNaN(rule.maxWristSize) && !Number.isFinite(rule.price)))
          .sort((a, b) => a.maxWristSize - b.maxWristSize);
        const usedGroupIds = new Set<string>();
        const wristSizeGroups = option.wristSizeGroups.map((group) => ({
          id: makeUniqueOptionId(slugifyOptionId(group.label || group.id), usedGroupIds),
          label: group.label.trim(),
          wristSizePriceRules: group.wristSizePriceRules
            .map((rule) => ({
              maxWristSize: parseWristSize(rule.maxWristSize),
              price: Number(rule.price),
            }))
            .filter((rule) => !(Number.isNaN(rule.maxWristSize) && !Number.isFinite(rule.price)))
            .sort((a, b) => a.maxWristSize - b.maxWristSize),
        }));
        return {
          id: makeUniqueOptionId(baseId, usedPurchaseOptionIds),
          label,
          type: option.type,
          price: Number(option.price),
          originalPrice: option.originalPrice ? Number(option.originalPrice) : null,
          description: option.description.trim(),
          stock: option.stock === "" ? null : Number(option.stock),
          active: option.active,
          image: normalizeImageUrl(option.image) || undefined,
          wristSizePriceRules: option.type === "combo" ? [] : optionWristSizePriceRules,
          wristSizeGroups: option.type === "combo" ? wristSizeGroups : [],
        };
      })
      .filter((option) => option.label || option.price || option.description || option.stock != null);
    if (purchaseOptions.some((option) => !option.label || !option.id)) {
      toast.error("購買方案請填寫方案名稱");
      return;
    }
    if (purchaseOptions.some((option) => !Number.isInteger(option.price) || option.price < 0)) {
      toast.error("購買方案價格請填 0 以上整數");
      return;
    }
    if (purchaseOptions.some((option) => option.originalPrice != null && (!Number.isInteger(option.originalPrice) || option.originalPrice < 0))) {
      toast.error("購買方案原價請填 0 以上整數");
      return;
    }
    if (purchaseOptions.some((option) => option.stock != null && (!Number.isInteger(option.stock) || option.stock < -1))) {
      toast.error("購買方案庫存請填 -1 或 0 以上整數");
      return;
    }
    if (purchaseOptions.some((option) => option.type !== "combo" &&
      option.wristSizePriceRules.some((rule) => !isValidWristSize(rule.maxWristSize) || !Number.isInteger(rule.price) || rule.price < 0)
    )) {
      toast.error("方案手圍價格請填 0.5 cm 為單位的手圍，以及 0 以上整數價格");
      return;
    }
    if (purchaseOptions.some((option) => option.type !== "combo" &&
      option.wristSizePriceRules.some((rule) => rule.maxWristSize < wristSizeMin || rule.maxWristSize > wristSizeMax)
    )) {
      toast.error("方案手圍價格的上限需落在手圍範圍內");
      return;
    }
    if (purchaseOptions.some((option) => option.type !== "combo" &&
      option.wristSizePriceRules.some((rule, index) =>
        index > 0 && rule.maxWristSize === option.wristSizePriceRules[index - 1].maxWristSize
      )
    )) {
      toast.error("同一方案的手圍價格上限不可重複");
      return;
    }
    if (purchaseOptions.some((option) => option.type === "combo" && option.wristSizeGroups.length < 2)) {
      toast.error("組合方案請至少設定兩個手圍欄位");
      return;
    }
    if (purchaseOptions.some((option) =>
      option.wristSizeGroups.some((group) => !group.label || group.wristSizePriceRules.length === 0)
    )) {
      toast.error("組合方案的每個手圍欄位都需要名稱與價格規則");
      return;
    }
    if (purchaseOptions.some((option) =>
      option.wristSizeGroups.some((group) =>
        group.wristSizePriceRules.some((rule) => !isValidWristSize(rule.maxWristSize) || !Number.isInteger(rule.price) || rule.price < 0)
      )
    )) {
      toast.error("組合手圍價格請填 0.5 cm 為單位的手圍，以及 0 以上整數價格");
      return;
    }
    if (purchaseOptions.some((option) =>
      option.wristSizeGroups.some((group) =>
        group.wristSizePriceRules.some((rule) => rule.maxWristSize < wristSizeMin || rule.maxWristSize > wristSizeMax)
      )
    )) {
      toast.error("組合手圍價格的上限需落在手圍範圍內");
      return;
    }
    if (purchaseOptions.some((option) =>
      option.wristSizeGroups.some((group) =>
        group.wristSizePriceRules.some((rule, index) =>
          index > 0 && rule.maxWristSize === group.wristSizePriceRules[index - 1].maxWristSize
        )
      )
    )) {
      toast.error("同一組合手圍欄位的價格上限不可重複");
      return;
    }

    const formattedPriceRange = formatPriceRange(form.priceRange);
    const originalPrice = form.originalPrice ? parseInt(form.originalPrice, 10) : null;
    const savedBenefits = editing?.benefits ?? [];
    const data = {
      name: form.name.trim(),
      subtitle: form.subtitle.trim(),
      category: primaryCategory,
      categoryLabel: categoryLabels[0] ?? primaryCategory,
      categories: form.isLimitedEvent ? [...selectedCategories, LIMITED_EVENT_CATEGORY.id] : selectedCategories,
      categoryLabels: form.isLimitedEvent ? [...categoryLabels, LIMITED_EVENT_CATEGORY.label] : categoryLabels,
      price: productPrice,
      originalPrice,
      priceRange: formattedPriceRange || null,
      image: imageUrl,
      images: galleryImages,
      videoUrl: form.videoUrl === (editing?.videoUrl ?? null) ? undefined : form.videoUrl,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      description: editing?.description ?? "",
      story: editing?.story ?? "",
      benefits: form.benefits === savedBenefits.join("\n") ? savedBenefits : form.benefits.trim() ? [form.benefits] : [],
      suitableFor: [],
      howToUse: form.howToUse.split("\n").map((s) => s.trim()).filter(Boolean),
      disclaimer: form.disclaimer.trim(),
      crystalType: form.crystalType.split("\n").map((s) => s.trim()).filter(Boolean).join("｜"),
      color: form.color,
      secondaryColor: form.secondaryColor || null,
      featured: form.featured,
      isMonthlyLimited: form.isMonthlyLimited,
      twoItemFreeShippingEligible: form.twoItemFreeShippingEligible,
      claspOptions: form.claspOptions,
      showWristSize: form.showWristSize,
      showFitPreference: form.showFitPreference,
      wristSizeMin,
      wristSizeMax,
      wristSizePriceRules,
      purchaseOptions,
      active,
      scheduledPublishAt,
      scheduledUnpublishAt,
      sortOrder: editing?.sortOrder ?? 0,
    };

    if (editing) {
      await updateProduct.mutateAsync({ id: editing.id, ...data });
    } else {
      await createProduct.mutateAsync(data);
    }
  };

  const isPending = createProduct.isPending || updateProduct.isPending || compressing || videoTransfer !== null;
  const videoTransferLabel = videoTransfer === "converting" ? "MOV 轉檔中…" : videoTransfer === "uploading" ? "影片上傳中…" : null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 overflow-y-auto py-8 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="product-modal-heading" className="bg-white w-full max-w-lg shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[oklch(0.93_0_0)]">
          <h2 id="product-modal-heading" className="text-base font-medium text-[oklch(0.1_0_0)]" style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}>
            {editing ? "編輯商品" : "新增商品"}
          </h2>
          <button onClick={onClose} className="text-[oklch(0.5_0_0)] hover:text-[oklch(0.1_0_0)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <div className="px-6 py-5 space-y-4">
          {/* Images */}
          <div>
            <label className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-2">商品相簿</label>
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {form.images.map((image, index) => (
                  <div key={`${image}-${index}`} className="relative group border border-[oklch(0.88_0_0)] bg-[oklch(0.96_0_0)] aspect-square overflow-hidden">
                    <img src={image} alt="" className="w-full h-full object-cover" />
                    {index === 0 && (
                      <span className="absolute left-1.5 top-1.5 bg-white/90 px-1.5 py-0.5 text-[10px] font-body text-[oklch(0.2_0_0)]">
                        主圖
                      </span>
                    )}
                    <div className="absolute inset-x-1.5 bottom-1.5 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(index)}
                          className="flex-1 bg-white/95 px-1.5 py-1 text-[10px] font-body text-[oklch(0.25_0_0)] hover:bg-white"
                        >
                          設主圖
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(index)}
                        aria-label="移除圖片"
                        className="bg-white/95 p-1 text-red-600 hover:bg-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={compressing}
                  className="aspect-square border border-dashed border-[oklch(0.78_0_0)] bg-[oklch(0.98_0_0)] flex flex-col items-center justify-center gap-1.5 text-xs font-body text-[oklch(0.45_0_0)] hover:border-[oklch(0.25_0_0)]"
                >
                  <ImageIcon className="w-5 h-5" />
                  加圖片
                </button>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
                className="flex w-full items-center gap-2 border border-[oklch(0.86_0_0)] px-3 py-2 font-body text-xs text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)] disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {compressing ? "上傳中…" : "選擇圖片（可多選）"}
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileChange} />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">商品影片（選填）</p>
            <p className="text-xs font-body text-[oklch(0.45_0_0)]">
              可上傳一支 MP4（{PRODUCT_VIDEO_MAX_MB} MB 以內）或 MOV（{PRODUCT_MOV_MAX_MB} MB 以內）。MOV 會自動轉成 MP4。
            </p>
            {form.videoUrl && (
              <video
                key={form.videoUrl}
                src={form.videoUrl}
                poster={form.images[0]}
                controls
                playsInline
                preload="none"
                aria-label="商品影片預覽"
                className="w-full max-h-64 bg-black"
              />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => videoInputRef.current?.click()}
                className="flex items-center gap-2 border border-[oklch(0.86_0_0)] px-3 py-2 font-body text-xs text-[oklch(0.35_0_0)] disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {videoTransferLabel ?? (form.videoUrl ? "更換影片" : "選擇 MP4 或 MOV 影片")}
              </button>
              {form.videoUrl && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setForm(current => ({ ...current, videoUrl: null }))}
                  className="px-3 py-2 font-body text-xs text-[oklch(0.45_0_0)] hover:text-[oklch(0.1_0_0)] disabled:opacity-50"
                >
                  移除影片
                </button>
              )}
            </div>
            <input ref={videoInputRef} type="file" accept=".mp4,.mov,video/mp4,video/quicktime" className="hidden" onChange={handleVideoChange} />
          </div>

          {/* Name */}
          <label className="block">
            <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">商品名稱 *</span>
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="例：紫水晶手鍊"
              className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
            />
          </label>

          {/* Category + Price row */}
          <div className="space-y-3">
            <div>
              <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">分類 *</span>
              <div className="grid grid-cols-2 gap-2 border border-[oklch(0.86_0_0)] p-2">
                {CATEGORY_OPTIONS.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs font-body text-[oklch(0.35_0_0)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.categories.includes(c.id)}
                      onChange={(e) => setForm((p) => {
                        const categories = e.target.checked
                          ? [...p.categories, c.id]
                          : p.categories.filter((id) => id !== c.id);
                        return { ...p, categories };
                      })}
                      className="w-4 h-4"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">原價（NT$，顯示在商品縮圖的價格）</span>
                <input
                  type="number"
                  min={0}
                  value={form.originalPrice}
                  onChange={(e) => setForm((p) => ({ ...p, originalPrice: e.target.value }))}
                  placeholder="1500"
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">售價（NT$，顯示在商品縮圖的價格）*</span>
                <input
                  type="number"
                  min={0}
                  value={form.price}
                  onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                  placeholder="1200"
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                />
              </label>
            </div>
          </div>

          {/* Tags + Initial Stock row */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">標籤（逗號分隔）</span>
              <input
                value={form.tags}
                onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
                placeholder="紫水晶, 愛情"
                className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
              />
            </label>
            {!editing && (
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">初始庫存（-1=無限）</span>
                <input
                  type="number"
                  min={-1}
                  value={form.initialStock}
                  onChange={(e) => setForm((p) => ({ ...p, initialStock: e.target.value }))}
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                />
              </label>
            )}
          </div>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">購買方案</legend>
            <div className="space-y-3">
              {form.purchaseOptions.length === 0 ? (
                <p className="text-xs font-body text-[oklch(0.55_0_0)] leading-relaxed">
                  未設定時使用商品售價。可用於七夕情侶款的男款、女款、兩條組合等不同方案。
                </p>
              ) : (
                form.purchaseOptions.map((option, index) => (
                  <div key={index} className="space-y-2 border border-[oklch(0.92_0_0)] p-3">
                    <div className="grid grid-cols-[minmax(0,1fr)_32px] gap-2 items-end">
                      <label className="block">
                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">方案名稱</span>
                        <input
                          value={option.label}
                          onChange={(e) => updatePurchaseOption(index, "label", e.target.value)}
                          placeholder="男款"
                          className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removePurchaseOption(index)}
                        aria-label={`刪除購買方案 ${index + 1}`}
                        className="h-9 w-8 border border-red-200 text-red-600 flex items-center justify-center hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
	                    <div className="grid grid-cols-3 gap-2">
                      <label className="block">
                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">售價</span>
                        <input
                          type="number"
                          min={0}
                          value={option.price}
                          onChange={(e) => updatePurchaseOption(index, "price", e.target.value)}
                          placeholder="1680"
                          className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">原價</span>
                        <input
                          type="number"
                          min={0}
                          value={option.originalPrice}
                          onChange={(e) => updatePurchaseOption(index, "originalPrice", e.target.value)}
                          placeholder="選填"
                          className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">庫存</span>
                        <input
                          type="number"
                          min={-1}
                          value={option.stock}
                          onChange={(e) => updatePurchaseOption(index, "stock", e.target.value)}
                          placeholder="空白沿用商品"
                          className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                        />
	                      </label>
	                    </div>
	                    <div>
	                      <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">方案類型</span>
	                      <div className="grid grid-cols-2 gap-2">
	                        {[
	                          { id: "single" as const, label: "單件" },
	                          { id: "combo" as const, label: "組合" },
	                        ].map((typeOption) => (
	                          <button
	                            key={typeOption.id}
	                            type="button"
	                            onClick={() => updatePurchaseOption(index, "type", typeOption.id)}
	                            className={`border px-3 py-2 text-xs font-body transition-colors ${
	                              option.type === typeOption.id
	                                ? "border-[oklch(0.15_0_0)] bg-[oklch(0.15_0_0)] text-white"
	                                : "border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)]"
	                            }`}
	                          >
	                            {typeOption.label}
	                          </button>
	                        ))}
	                      </div>
	                    </div>
	                    <label className="block">
	                      <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">說明</span>
                      <input
                        value={option.description}
                        onChange={(e) => updatePurchaseOption(index, "description", e.target.value)}
                        placeholder="例：單條男款手鍊"
	                        className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                      />
	                    </label>
	                    {option.type !== "combo" && (
	                    <div className="border border-[oklch(0.93_0_0)] bg-[oklch(0.985_0_0)] p-3">
	                      <div className="mb-2 flex items-center justify-between gap-2">
	                        <div>
	                          <p className="text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">此方案手圍價格</p>
	                          <p className="mt-1 text-[11px] font-body text-[oklch(0.58_0_0)]">
	                            未設定時沿用商品的手圍區間售價。
	                          </p>
	                        </div>
	                        <button
	                          type="button"
	                          onClick={() => addPurchaseOptionWristSizePriceRule(index)}
	                          className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)] bg-white"
	                        >
	                          <Plus className="w-3 h-3" />
	                          新增
	                        </button>
	                      </div>
	                      {option.wristSizePriceRules.length > 0 && (
	                        <div className="space-y-2">
	                          {option.wristSizePriceRules.map((rule, ruleIndex) => (
	                            <div key={ruleIndex} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_32px] gap-2 items-end">
	                              <label className="block">
	                                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">最大手圍</span>
	                                <input
	                                  type="text"
	                                  inputMode="decimal"
	                                  value={rule.maxWristSize}
	                                  onChange={(e) => updatePurchaseOptionWristSizePriceRule(index, ruleIndex, "maxWristSize", e.target.value)}
	                                  placeholder="13.5"
	                                  className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                                />
	                              </label>
	                              <label className="block">
	                                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">價格</span>
	                                <input
	                                  type="number"
	                                  min={0}
	                                  value={rule.price}
	                                  onChange={(e) => updatePurchaseOptionWristSizePriceRule(index, ruleIndex, "price", e.target.value)}
	                                  placeholder={option.price || "1680"}
	                                  className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                                />
	                              </label>
	                              <button
	                                type="button"
	                                onClick={() => removePurchaseOptionWristSizePriceRule(index, ruleIndex)}
	                                aria-label={`刪除方案 ${index + 1} 手圍價格 ${ruleIndex + 1}`}
	                                className="h-9 w-8 border border-red-200 bg-white text-red-600 flex items-center justify-center hover:bg-red-50"
	                              >
	                                <Trash2 className="w-3.5 h-3.5" />
	                              </button>
	                            </div>
	                          ))}
	                        </div>
	                      )}
	                    </div>
	                    )}
	                    {option.type === "combo" && (
	                      <div className="border border-[oklch(0.9_0_0)] bg-white p-3">
	                        <div className="mb-3 flex items-start justify-between gap-2">
	                          <div>
	                            <p className="text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">組合手圍欄位</p>
	                            <p className="mt-1 text-[11px] font-body text-[oklch(0.58_0_0)]">
	                              每個欄位設定完整價格，前台會依各自手圍查價後加總。
	                            </p>
	                          </div>
	                          <button
	                            type="button"
	                            onClick={() => addPurchaseOptionWristSizeGroup(index)}
	                            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)]"
	                          >
	                            <Plus className="w-3 h-3" />
	                            新增欄位
	                          </button>
	                        </div>
	                        {option.wristSizeGroups.length === 0 ? (
	                          <p className="text-xs font-body text-[oklch(0.55_0_0)]">
	                            建議新增「男款手圍」與「女款手圍」兩個欄位。
	                          </p>
	                        ) : (
	                          <div className="space-y-3">
	                            {option.wristSizeGroups.map((group, groupIndex) => (
	                              <div key={groupIndex} className="border border-[oklch(0.93_0_0)] bg-[oklch(0.985_0_0)] p-3">
	                                <div className="grid grid-cols-[minmax(0,1fr)_32px] gap-2 items-end">
	                                  <label className="block">
	                                    <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">欄位名稱</span>
	                                    <input
	                                      value={group.label}
	                                      onChange={(e) => updatePurchaseOptionWristSizeGroup(index, groupIndex, "label", e.target.value)}
	                                      placeholder="男款手圍"
	                                      className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                                    />
	                                  </label>
	                                  <button
	                                    type="button"
	                                    onClick={() => removePurchaseOptionWristSizeGroup(index, groupIndex)}
	                                    aria-label={`刪除方案 ${index + 1} 手圍欄位 ${groupIndex + 1}`}
	                                    className="h-9 w-8 border border-red-200 bg-white text-red-600 flex items-center justify-center hover:bg-red-50"
	                                  >
	                                    <Trash2 className="w-3.5 h-3.5" />
	                                  </button>
	                                </div>
	                                <div className="mt-2 space-y-2">
	                                  {group.wristSizePriceRules.map((rule, ruleIndex) => (
	                                    <div key={ruleIndex} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_32px] gap-2 items-end">
	                                      <label className="block">
	                                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">最大手圍</span>
	                                        <input
	                                          type="text"
	                                          inputMode="decimal"
	                                          value={rule.maxWristSize}
	                                          onChange={(e) => updatePurchaseOptionGroupPriceRule(index, groupIndex, ruleIndex, "maxWristSize", e.target.value)}
	                                          placeholder="13.5"
	                                          className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                                        />
	                                      </label>
	                                      <label className="block">
	                                        <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">完整價格</span>
	                                        <input
	                                          type="number"
	                                          min={0}
	                                          value={rule.price}
	                                          onChange={(e) => updatePurchaseOptionGroupPriceRule(index, groupIndex, ruleIndex, "price", e.target.value)}
	                                          placeholder={option.price || "1680"}
	                                          className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
	                                        />
	                                      </label>
	                                      <button
	                                        type="button"
	                                        onClick={() => removePurchaseOptionGroupPriceRule(index, groupIndex, ruleIndex)}
	                                        aria-label={`刪除方案 ${index + 1} 欄位 ${groupIndex + 1} 價格 ${ruleIndex + 1}`}
	                                        className="h-9 w-8 border border-red-200 bg-white text-red-600 flex items-center justify-center hover:bg-red-50"
	                                      >
	                                        <Trash2 className="w-3.5 h-3.5" />
	                                      </button>
	                                    </div>
	                                  ))}
	                                  <button
	                                    type="button"
	                                    onClick={() => addPurchaseOptionGroupPriceRule(index, groupIndex)}
	                                    className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)] bg-white"
	                                  >
	                                    <Plus className="w-3 h-3" />
	                                    新增價格
	                                  </button>
	                                </div>
	                              </div>
	                            ))}
	                          </div>
	                        )}
	                      </div>
	                    )}
	                    <div>
	                      <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">方案圖片</span>
                      <div className="flex gap-2">
                        <div className="relative w-16 h-16 shrink-0 border border-[oklch(0.88_0_0)] bg-[oklch(0.96_0_0)] overflow-hidden">
                          {option.image ? (
                            <>
                              <img src={option.image} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => updatePurchaseOption(index, "image", "")}
                                aria-label={`移除方案 ${index + 1} 的圖片`}
                                className="absolute right-0.5 top-0.5 bg-white/95 p-0.5 text-red-600 hover:bg-white"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[oklch(0.7_0_0)]">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => pickPurchaseOptionImage(index)}
                            aria-label={`選擇方案 ${index + 1} 的圖片`}
                            disabled={compressing}
                            className="flex items-center justify-center gap-1.5 w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-xs font-body text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)] disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            選擇圖片
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] font-body text-[oklch(0.55_0_0)]">
                        未設定時，選擇此方案仍顯示商品主圖。
                      </p>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-body text-[oklch(0.35_0_0)]">
                      <input
                        type="checkbox"
                        checked={option.active}
                        onChange={(e) => updatePurchaseOption(index, "active", e.target.checked)}
                        className="w-4 h-4"
                      />
                      啟用此方案
                    </label>
                  </div>
                ))
              )}
              <button
                type="button"
                onClick={addPurchaseOption}
                data-testid="add-purchase-option"
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] hover:border-[oklch(0.2_0_0)]"
              >
                <Plus className="w-3.5 h-3.5" />
                新增購買方案
              </button>
            </div>
            <input
              ref={optionImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleOptionImageFileChange}
            />
          </fieldset>

          {/* 非訂製：水晶寓意 / 訂製：下單流程 + 注意事項 */}
          {primaryCategory !== "custom" ? (
            <div>
              <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">水晶寓意</span>
              <Suspense fallback={<div className="h-72 border border-[oklch(0.86_0_0)] bg-[oklch(0.985_0_0)]" />}>
                <BenefitsEditor value={form.benefits} onChange={(benefits) => setForm((p) => ({ ...p, benefits }))} />
              </Suspense>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">下單流程（每行一個步驟）</span>
                <textarea
                  value={form.howToUse}
                  onChange={(e) => setForm((p) => ({ ...p, howToUse: e.target.value }))}
                  rows={4}
                  placeholder={"填寫報名表單\n支付訂金\n加入官方 LINE 等待設計師確認\n確認後支付尾款出貨"}
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)] resize-none"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">注意事項</span>
                <textarea
                  value={form.disclaimer}
                  onChange={(e) => setForm((p) => ({ ...p, disclaimer: e.target.value }))}
                  rows={4}
                  placeholder={"手鍊屬易碎品，請輕拿輕放…"}
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)] resize-none"
                />
              </label>
            </>
          )}

          {primaryCategory !== "custom" && (
            <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3 space-y-3">
              <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">商品色系</legend>
              <p className="text-xs font-body text-[oklch(0.5_0_0)]">依商品整體配色設定，金銀配件不單獨決定色系。主要與次要色系皆為選填，也可重新設為空。</p>
              {editing?.color && !isProductColorScheme(editing.color) && (
                <p className="text-xs font-body text-[oklch(0.5_0_0)]">原色系為「{editing.color}」，可改選六種標準色系；不設定則儲存為空白。</p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">主要色系（選填）</span>
                  <select
                    value={form.color}
                    onChange={(e) => {
                      const color = e.target.value;
                      if (color !== "" && !isProductColorScheme(color)) return;
                      setForm((p) => ({ ...p, color, secondaryColor: p.secondaryColor === color ? "" : p.secondaryColor }));
                    }}
                    className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                  >
                    <option value="">無主要色系</option>
                    {PRODUCT_COLOR_SCHEMES.map((scheme) => <option key={scheme} value={scheme}>{scheme}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">次要色系（選填）</span>
                  <select
                    value={form.secondaryColor}
                    onChange={(e) => {
                      const secondaryColor = e.target.value;
                      if (secondaryColor !== "" && !isProductColorScheme(secondaryColor)) return;
                      setForm((p) => ({ ...p, secondaryColor }));
                    }}
                    className="w-full border border-[oklch(0.86_0_0)] bg-white px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                  >
                    <option value="">無次要色系</option>
                    {PRODUCT_COLOR_SCHEMES.map((scheme) => <option key={scheme} value={scheme} disabled={scheme === form.color}>{scheme}</option>)}
                  </select>
                </label>
              </div>
            </fieldset>
          )}

          {/* Crystal Type / Content */}
          <label className="block">
            <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">商品內容（每行一項水晶或材質）</span>
            <textarea
              value={form.crystalType}
              onChange={(e) => setForm((p) => ({ ...p, crystalType: e.target.value }))}
              rows={3}
              placeholder={"紫水晶\n白水晶\n925 純銀配件"}
              className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)] resize-none"
            />
          </label>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">扣具選項</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {CLASP_OPTIONS.map((option) => (
                <label key={option.id} className="flex items-center gap-2 cursor-pointer border border-[oklch(0.9_0_0)] px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={form.claspOptions.includes(option.id)}
                    onChange={() => toggleClaspOption(option.id)}
                    className="w-4 h-4"
                  />
                  <span className="text-xs font-body text-[oklch(0.35_0_0)]">
                    {option.label}
                    <span className="ml-1 text-[oklch(0.58_0_0)]">{option.note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">手圍選擇</legend>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showWristSize}
                onChange={(e) => setForm((p) => ({ ...p, showWristSize: e.target.checked }))}
                className="mt-0.5 w-4 h-4"
              />
              <span className="text-xs font-body leading-relaxed text-[oklch(0.35_0_0)]">
                前台顯示「手圍尺寸」選項
                <span className="block text-[0.65rem] text-[oklch(0.58_0_0)]">
                  關閉後，顧客下單此商品時不會選擇或儲存手圍。
                </span>
              </span>
            </label>
          </fieldset>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">手圍範圍</legend>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">最小手圍（cm）</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.wristSizeMin}
                  aria-invalid={wristSizeMinInvalid}
                  onChange={(e) => setForm((p) => ({ ...p, wristSizeMin: e.target.value }))}
                  placeholder="13"
                  className={WRIST_PRICE_INPUT_CLASS}
                />
              </label>
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">最大手圍（cm）</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.wristSizeMax}
                  aria-invalid={wristSizeMaxInvalid}
                  onChange={(e) => setForm((p) => ({ ...p, wristSizeMax: e.target.value }))}
                  placeholder="19"
                  className={WRIST_PRICE_INPUT_CLASS}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">
              手圍區間售價
              <span aria-live="polite" className="ml-3 tracking-normal text-red-600">
                {wristPricesInvalid && "請檢查價格區間"}
              </span>
            </legend>
            <div className="space-y-2">
              <p className="text-xs font-body text-[oklch(0.55_0_0)] leading-relaxed">
                依照手圍大小設定不同區間的售價，下一區間的起始手圍將自動帶入。
                {!hasWristPriceRules && " 目前單一區間沿用商品售價。"}
              </p>
              {wristPriceRanges.map((range, index) => (
                <div key={index} className="grid grid-cols-[repeat(3,minmax(0,1fr))_32px] gap-2 items-end">
                  <label className="block">
                    <span className="block text-[11px] text-[oklch(0.5_0_0)] font-body mb-1">起始手圍（cm）</span>
                    <input
                      type="text"
                      readOnly
                      aria-label={`第 ${index + 1} 區間起始手圍`}
                      aria-invalid={range.startInvalid}
                      value={Number.isFinite(range.start) ? String(range.start) : ""}
                      className={WRIST_PRICE_INPUT_CLASS}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] text-[oklch(0.5_0_0)] font-body mb-1">結束手圍（cm）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`第 ${index + 1} 區間結束手圍`}
                      aria-invalid={range.endInvalid}
                      readOnly={range.isLast}
                      value={range.endInput}
                      onChange={range.isLast ? undefined : (e) => updateWristSizePriceRule(index, "maxWristSize", e.target.value)}
                      className={WRIST_PRICE_INPUT_CLASS}
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] text-[oklch(0.5_0_0)] font-body mb-1">售價（NT$）</span>
                    <input
                      type="number"
                      min={0}
                      aria-label={`第 ${index + 1} 區間售價`}
                      aria-invalid={range.priceInvalid}
                      value={range.priceInput}
                      onChange={(e) => updateWristSizePriceRule(index, "price", e.target.value)}
                      className={WRIST_PRICE_INPUT_CLASS}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeWristSizePriceRule(index)}
                    aria-label={`刪除第 ${index + 1} 價格區間`}
                    disabled={wristPriceRanges.length <= 1}
                    className="h-9 w-8 border border-red-200 text-red-600 flex items-center justify-center enabled:hover:bg-red-50 disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addWristSizePriceRule}
                disabled={!canSplitWristPriceRange}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-body border border-[oklch(0.86_0_0)] text-[oklch(0.35_0_0)] enabled:hover:border-[oklch(0.2_0_0)] disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                新增價格區間
              </button>
            </div>
          </fieldset>

          <fieldset className="border border-[oklch(0.9_0_0)] px-3 py-3">
            <legend className="px-1 text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body">鬆緊度調整</legend>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showFitPreference}
                onChange={(e) => setForm((p) => ({ ...p, showFitPreference: e.target.checked }))}
                className="mt-0.5 w-4 h-4"
              />
              <span className="text-xs font-body leading-relaxed text-[oklch(0.35_0_0)]">
                前台顯示「剛好 / 微鬆」選項
                <span className="block text-[0.65rem] text-[oklch(0.58_0_0)]">
                  關閉後，顧客下單此商品時不會選擇或儲存鬆緊度。
                </span>
              </span>
            </label>
          </fieldset>

          {/* More fields toggle */}
          <button
            type="button"
            onClick={() => setShowMoreFields((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-body text-[oklch(0.5_0_0)] hover:text-[oklch(0.2_0_0)]"
          >
            {showMoreFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showMoreFields ? "收起" : "更多選項（副標題、價格區間）"}
          </button>

          {showMoreFields && (
            <div className="space-y-3 border-t border-[oklch(0.94_0_0)] pt-3">
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">副標題</span>
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="例：搭配月光石，平衡情緒能量"
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">價格區間（如有）</span>
                <input
                  value={form.priceRange}
                  onChange={(e) => setForm((p) => ({ ...p, priceRange: e.target.value }))}
                  onBlur={() => setForm((p) => ({ ...p, priceRange: formatPriceRange(p.priceRange) }))}
                  placeholder="例：NT$1,200 ~ 1,800"
                  className="w-full border border-[oklch(0.86_0_0)] px-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                />
              </label>
            </div>
          )}

          {/* Toggles */}
          <div className="space-y-3 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isMonthlyLimited}
                onChange={(e) => setForm((p) => ({ ...p, isMonthlyLimited: e.target.checked }))}
                className="w-4 h-4"
              />
              <span className="text-xs font-body text-[oklch(0.35_0_0)]">每月限量</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isLimitedEvent}
                onChange={(e) => setForm((p) => ({ ...p, isLimitedEvent: e.target.checked }))}
                className="w-4 h-4"
              />
              <span className="text-xs font-body text-[oklch(0.35_0_0)]">{LIMITED_EVENT_CATEGORY.label}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.twoItemFreeShippingEligible}
                onChange={(e) => setForm((p) => ({ ...p, twoItemFreeShippingEligible: e.target.checked }))}
                className="w-4 h-4"
              />
              <span className="text-xs font-body text-[oklch(0.35_0_0)]">可計入兩件免運</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                disabled={Boolean(form.scheduledPublishAt)}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                className="w-4 h-4"
              />
              <span className="text-xs font-body text-[oklch(0.35_0_0)]">
                {form.scheduledPublishAt ? "已設定預約，時間到自動上架" : "立即上架"}
              </span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block min-w-0">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">預約上架時間（台灣時間）</span>
                <div className="relative">
                  <CalendarClock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[oklch(0.55_0_0)] pointer-events-none" />
                  <input
                    type="datetime-local"
                    value={form.scheduledPublishAt}
                    onChange={(e) => setForm((p) => ({ ...p, scheduledPublishAt: e.target.value, active: e.target.value ? false : p.active }))}
                    className="w-full border border-[oklch(0.86_0_0)] pl-9 pr-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                  />
                </div>
              </label>
              <label className="block min-w-0">
                <span className="block text-[11px] tracking-widest text-[oklch(0.5_0_0)] font-body mb-1">預約下架時間（台灣時間）</span>
                <div className="relative">
                  <CalendarClock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[oklch(0.55_0_0)] pointer-events-none" />
                  <input
                    type="datetime-local"
                    value={form.scheduledUnpublishAt}
                    onChange={(e) => setForm((p) => ({ ...p, scheduledUnpublishAt: e.target.value }))}
                    className="w-full border border-[oklch(0.86_0_0)] pl-9 pr-3 py-2 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)]"
                  />
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[oklch(0.93_0_0)] bg-[oklch(0.98_0_0)]">
          <button onClick={onClose} className="px-4 py-2 text-xs font-body border border-[oklch(0.86_0_0)] text-[oklch(0.45_0_0)] hover:text-[oklch(0.1_0_0)]">
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={isPending || wristPricesInvalid}
            className="flex items-center gap-2 px-5 py-2 text-xs font-body bg-[oklch(0.15_0_0)] text-white disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {compressing ? "圖片上傳中…" : videoTransferLabel ?? (isPending ? "儲存中…" : editing ? "儲存變更" : "新增商品")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 主頁面 ────────────────────────────────────────────────────────────────────
export default function AdminProducts() {
  const [, setLocation] = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<DbProduct | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkDiscountRate, setBulkDiscountRate] = useState("9");
  const [discountFilter, setDiscountFilter] = useState<"all" | "discounted" | "regular">("all");
  const [freeShippingFilter, setFreeShippingFilter] = useState<"all" | "eligible" | "ineligible">("all");

  const utils = trpc.useUtils();
  const { data: dbProductList = [], isLoading } = trpc.product.adminList.useQuery();

  const seedMutation = trpc.product.seed.useMutation({
    onSuccess: async ({ count }) => {
      toast.success(`已匯入 ${count} 個商品`);
      await utils.product.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message || "匯入失敗"),
  });
  const bulkApplyDiscount = trpc.product.bulkApplyDiscount.useMutation({
    onSuccess: async ({ count }) => {
      toast.success(`已套用折扣到 ${count} 件商品`);
      setSelectedProductIds([]);
      await Promise.all([
        utils.product.adminList.invalidate(),
        utils.product.list.invalidate(),
      ]);
    },
    onError: (err) => toast.error(err.message || "套用折扣失敗"),
  });
  const bulkClearDiscount = trpc.product.bulkClearDiscount.useMutation({
    onSuccess: async ({ count }) => {
      toast.success(`已清除 ${count} 件商品折扣`);
      setSelectedProductIds([]);
      await Promise.all([
        utils.product.adminList.invalidate(),
        utils.product.list.invalidate(),
      ]);
    },
    onError: (err) => toast.error(err.message || "清除折扣失敗"),
  });
  const bulkSetTwoItemFreeShipping = trpc.product.bulkSetTwoItemFreeShipping.useMutation({
    onSuccess: async ({ count }, variables) => {
      toast.success(`已${variables.eligible ? "套用" : "取消"} ${count} 件商品的兩件免運`);
      setSelectedProductIds([]);
      await Promise.all([
        utils.product.adminList.invalidate(),
        utils.product.list.invalidate(),
      ]);
    },
    onError: (err) => toast.error(err.message || "更新兩件免運失敗"),
  });

  const handleSeed = () => {
    const toSeed = staticProducts
      .filter((p) => p.category !== "test")
      .map(({ inStock, purchaseOptions, ...rest }) => ({
        ...rest,
        color: isProductColorScheme(rest.color) ? rest.color : "" as const,
        secondaryColor: isProductColorScheme(rest.secondaryColor) ? rest.secondaryColor : null,
        purchaseOptions: purchaseOptions?.map((option) => ({
          ...option,
          wristSizePriceRules: option.wristSizePriceRules ?? [],
          wristSizeGroups: option.wristSizeGroups?.map((group) => ({
            ...group,
            wristSizePriceRules: group.wristSizePriceRules ?? [],
          })) ?? [],
        })),
        active: inStock,
        sortOrder: 0,
      }));
    seedMutation.mutate(toSeed);
  };

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return dbProductList.filter((product) => {
      const matchesKeyword = !keyword ||
        product.name.toLowerCase().includes(keyword) ||
        getProductCategoryLabels(product).join("、").toLowerCase().includes(keyword);
      const discounted = Boolean(product.originalPrice && product.originalPrice > product.price);
      const matchesDiscount = discountFilter === "all" ||
        (discountFilter === "discounted" ? discounted : !discounted);
      const matchesFreeShipping = freeShippingFilter === "all" ||
        (freeShippingFilter === "eligible"
          ? product.twoItemFreeShippingEligible
          : !product.twoItemFreeShippingEligible);
      return matchesKeyword && matchesDiscount && matchesFreeShipping;
    });
  }, [dbProductList, discountFilter, freeShippingFilter, query]);

  const selectableFilteredIds = useMemo(
    () => filtered.filter((product) => product.category !== "test").map((product) => product.id),
    [filtered]
  );
  const selectedFilteredCount = selectedProductIds.filter((id) => selectableFilteredIds.includes(id)).length;
  const allFilteredProductsSelected = selectableFilteredIds.length > 0 && selectedFilteredCount === selectableFilteredIds.length;
  const selectedProducts = dbProductList.filter((product) => selectedProductIds.includes(product.id));
  const selectedDiscountedCount = selectedProducts.filter(
    (product) => product.originalPrice && product.originalPrice > product.price
  ).length;
  const selectedFreeShippingCount = selectedProducts.filter(
    (product) => product.twoItemFreeShippingEligible
  ).length;
  const bulkPending = bulkApplyDiscount.isPending || bulkClearDiscount.isPending || bulkSetTwoItemFreeShipping.isPending;

  const openCreate = () => { setEditingProduct(null); setModalOpen(true); };
  const openEdit = (p: DbProduct) => { setEditingProduct(p); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditingProduct(null); };
  const startSelection = () => {
    setSelectionMode(true);
  };
  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedProductIds([]);
  };
  const setProductSelected = (id: string, selected: boolean) => {
    setSelectedProductIds((current) => {
      if (selected) return current.includes(id) ? current : [...current, id];
      return current.filter((productId) => productId !== id);
    });
  };
  const toggleSelectAllProducts = () => {
    setSelectedProductIds((current) => {
      if (allFilteredProductsSelected) {
        return current.filter((id) => !selectableFilteredIds.includes(id));
      }
      return Array.from(new Set([...current, ...selectableFilteredIds]));
    });
  };
  const applyBulkDiscount = () => {
    const productIds = selectedProductIds;
    if (productIds.length === 0) {
      toast.error("請先勾選商品");
      return;
    }
    const discountRate = Number(bulkDiscountRate);
    if (!Number.isFinite(discountRate) || discountRate <= 0 || discountRate > 10) {
      toast.error("折數請填 0.1 到 10 之間，例如 9 代表 9 折");
      return;
    }
    const confirmed = window.confirm(`確定要將 ${productIds.length} 件商品套用 ${bulkDiscountRate} 折嗎？`);
    if (!confirmed) return;
    bulkApplyDiscount.mutate({ productIds, discountRate });
  };
  const clearBulkDiscount = () => {
    const productIds = selectedProductIds;
    if (productIds.length === 0) {
      toast.error("請先勾選商品");
      return;
    }
    const confirmed = window.confirm(`確定要清除 ${productIds.length} 件商品的折扣嗎？`);
    if (!confirmed) return;
    bulkClearDiscount.mutate({ productIds });
  };
  const setBulkTwoItemFreeShipping = (eligible: boolean) => {
    const productIds = selectedProductIds;
    if (productIds.length === 0) {
      toast.error("請先勾選商品");
      return;
    }
    const action = eligible ? "套用兩件免運" : "取消兩件免運";
    const confirmed = window.confirm(`確定要對 ${productIds.length} 件商品${action}嗎？`);
    if (!confirmed) return;
    bulkSetTwoItemFreeShipping.mutate({ productIds, eligible });
  };

  if (!authLoading && !user) {
    window.location.href = getLoginUrl();
    return null;
  }
  if (!authLoading && user && user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[oklch(0.97_0_0)] flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-sm font-body text-[oklch(0.5_0_0)] mb-4">此頁面僅限管理員存取。</p>
          <button className="btn-primary" onClick={() => setLocation("/")}>返回首頁</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[oklch(0.97_0_0)]">
      {/* Sticky header */}
      <div className="bg-white border-b border-[oklch(0.93_0_0)] sticky top-14 lg:top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.2em] text-[oklch(0.58_0_0)]">PRODUCT &amp; INVENTORY</p>
            <h1 className="mt-1 text-lg text-[oklch(0.1_0_0)]" style={{ fontFamily: "'Noto Serif TC', serif", fontWeight: 300 }}>
              商品管理
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openCreate}
              className="flex items-center gap-2 text-xs font-body bg-[oklch(0.15_0_0)] text-white px-4 py-2 hover:bg-[oklch(0.25_0_0)]"
            >
              <Plus className="w-3.5 h-3.5" />
              新增商品
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Seed banner */}
        {!isLoading && dbProductList.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-800">尚無商品資料</p>
              <p className="text-xs font-body text-amber-700 mt-1">可以點右邊按鈕把現有商品一鍵匯入資料庫，之後就能在這裡管理所有商品。</p>
            </div>
            <button
              onClick={handleSeed}
              disabled={seedMutation.isPending}
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 text-xs font-body bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-50"
            >
              <Package className="w-3.5 h-3.5" />
              {seedMutation.isPending ? "匯入中…" : "一鍵匯入現有商品"}
            </button>
          </div>
        )}

        {/* Search, filters and batch entry */}
        <div className="border border-[oklch(0.93_0_0)] bg-white p-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_180px_210px_auto]">
            <label className="relative block">
              <span className="sr-only">搜尋商品</span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[oklch(0.55_0_0)]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                disabled={selectionMode}
                placeholder="搜尋商品名稱或分類"
                className="h-11 w-full border border-[oklch(0.86_0_0)] pl-9 pr-3 text-sm font-body outline-none focus:border-[oklch(0.2_0_0)] disabled:bg-[oklch(0.97_0_0)] disabled:text-[oklch(0.62_0_0)]"
              />
            </label>
            <label>
              <span className="sr-only">折扣狀態</span>
              <select
                aria-label="折扣狀態"
                value={discountFilter}
                onChange={(event) => setDiscountFilter(event.target.value as typeof discountFilter)}
                disabled={selectionMode}
                className="h-11 w-full border border-[oklch(0.86_0_0)] bg-white px-3 text-sm font-body disabled:bg-[oklch(0.97_0_0)] disabled:text-[oklch(0.62_0_0)]"
              >
                <option value="all">全部折扣狀態</option>
                <option value="discounted">折扣中</option>
                <option value="regular">無折扣</option>
              </select>
            </label>
            <label>
              <span className="sr-only">兩件免運資格</span>
              <select
                aria-label="兩件免運資格"
                value={freeShippingFilter}
                onChange={(event) => setFreeShippingFilter(event.target.value as typeof freeShippingFilter)}
                disabled={selectionMode}
                className="h-11 w-full border border-[oklch(0.86_0_0)] bg-white px-3 text-sm font-body disabled:bg-[oklch(0.97_0_0)] disabled:text-[oklch(0.62_0_0)]"
              >
                <option value="all">全部免運資格</option>
                <option value="eligible">可計入兩件免運</option>
                <option value="ineligible">不計入兩件免運</option>
              </select>
            </label>
            <button
              type="button"
              aria-label={selectionMode ? "完成批次操作" : "開始選取商品"}
              onClick={selectionMode ? cancelSelection : startSelection}
              disabled={selectableFilteredIds.length === 0 || bulkPending}
              className={`h-11 px-4 text-xs font-body disabled:opacity-50 ${selectionMode ? "border border-[oklch(0.82_0_0)] bg-white text-[oklch(0.35_0_0)]" : "bg-[oklch(0.15_0_0)] text-white"}`}
            >
              {selectionMode ? "完成批次操作" : "批次操作"}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-body text-[oklch(0.52_0_0)]">
            <span>顯示 {filtered.length} / {dbProductList.length} 件商品</span>
            <span>點「編輯」修改商品，點庫存數字可快速調整。</span>
          </div>
        </div>

        {selectionMode && (
          <div className="sticky top-[8.5rem] z-20 border border-[oklch(0.84_0_0)] bg-[oklch(0.985_0_0)] p-4 shadow-sm lg:top-24">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[oklch(0.15_0_0)]">已選 {selectedProductIds.length} 件商品</p>
                <p className="mt-1 text-[11px] font-body text-[oklch(0.52_0_0)]">
                  {selectedDiscountedCount} 件折扣中 · {selectedFreeShippingCount} 件可計入兩件免運
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAllProducts}
                  disabled={selectableFilteredIds.length === 0 || bulkPending}
                  className="border border-[oklch(0.84_0_0)] bg-white px-3 py-2 text-xs font-body disabled:opacity-50"
                >
                  {allFilteredProductsSelected ? "取消全選目前列表" : "全選目前列表"}
                </button>
                <button
                  type="button"
                  onClick={cancelSelection}
                  disabled={bulkPending}
                  className="border border-[oklch(0.84_0_0)] bg-white px-3 py-2 text-xs font-body disabled:opacity-50"
                >
                  完成
                </button>
              </div>
            </div>
            <div className="grid gap-3 xl:grid-cols-2">
              <div className="flex flex-col gap-2 border border-[oklch(0.9_0_0)] bg-white p-3 sm:flex-row sm:items-center">
                <div className="flex min-w-28 items-center gap-2 text-xs font-body text-[oklch(0.3_0_0)]">
                  <Percent className="h-4 w-4" />
                  批次折扣
                </div>
                <label className="flex h-10 min-w-28 flex-1 items-center border border-[oklch(0.86_0_0)]">
                  <span className="pl-3 text-xs font-body text-[oklch(0.5_0_0)]">折扣</span>
                  <input
                    type="number"
                    min={0.1}
                    max={10}
                    step={0.1}
                    value={bulkDiscountRate}
                    disabled={bulkPending}
                    onChange={(event) => setBulkDiscountRate(event.target.value)}
                    className="min-w-0 flex-1 border-0 px-2 text-sm font-body outline-none"
                  />
                  <span className="pr-3 text-xs font-body text-[oklch(0.5_0_0)]">折</span>
                </label>
                <button type="button" aria-label="套用折扣" onClick={applyBulkDiscount} disabled={selectedProductIds.length === 0 || bulkPending} className="h-10 bg-[oklch(0.15_0_0)] px-3 text-xs font-body text-white disabled:opacity-50">套用</button>
                <button type="button" aria-label="清除折扣" onClick={clearBulkDiscount} disabled={selectedProductIds.length === 0 || bulkPending} className="h-10 border border-red-200 px-3 text-xs font-body text-red-600 disabled:opacity-50">清除</button>
              </div>
              <div className="flex flex-col gap-2 border border-[oklch(0.9_0_0)] bg-white p-3 sm:flex-row sm:items-center">
                <div className="flex min-w-28 items-center gap-2 text-xs font-body text-[oklch(0.3_0_0)]">
                  <Truck className="h-4 w-4" />
                  兩件免運資格
                </div>
                <button type="button" aria-label="套用兩件免運" onClick={() => setBulkTwoItemFreeShipping(true)} disabled={selectedProductIds.length === 0 || bulkPending} className="h-10 flex-1 bg-[oklch(0.15_0_0)] px-3 text-xs font-body text-white disabled:opacity-50">設為可計入</button>
                <button type="button" aria-label="取消兩件免運" onClick={() => setBulkTwoItemFreeShipping(false)} disabled={selectedProductIds.length === 0 || bulkPending} className="h-10 flex-1 border border-red-200 px-3 text-xs font-body text-red-600 disabled:opacity-50">設為不計入</button>
              </div>
            </div>
          </div>
        )}

        {/* Product list */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-[oklch(0.9_0_0)] px-4 py-4 animate-pulse h-20" />
            ))}
          </div>
        ) : filtered.length === 0 && dbProductList.length > 0 ? (
          <div className="bg-white border border-[oklch(0.93_0_0)] p-10 text-center">
            <p className="text-sm font-body text-[oklch(0.45_0_0)]">找不到符合的商品</p>
          </div>
        ) : (
          <>
            {(() => {
              const activeProducts = filtered.filter((p) => p.active);
              const scheduledProducts = filtered.filter(
                (p) => !p.active && p.scheduledPublishAt && new Date(p.scheduledPublishAt).getTime() > Date.now()
              );
              const inactiveProducts = filtered.filter(
                (p) => !p.active && (!p.scheduledPublishAt || new Date(p.scheduledPublishAt).getTime() <= Date.now())
              );

              return (
                <>
            {/* 已上架 */}
            {activeProducts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs tracking-widest font-body text-[oklch(0.4_0_0)] pb-1 border-b border-[oklch(0.92_0_0)]">
                  已上架 · {activeProducts.length} 件
                </p>
                <div className="space-y-2">
                  {activeProducts.map((product) => (
                    <ProductRow
                      key={product.id}
                      product={product}
                      selected={selectedProductIds.includes(product.id)}
                      selectionMode={selectionMode}
                      selectable={product.category !== "test"}
                      onSelectChange={setProductSelected}
                      onEdit={openEdit}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 預約上架 */}
            {scheduledProducts.length > 0 && (
              <div className="space-y-2 mt-6">
                <p className="text-xs tracking-widest font-body text-amber-700 pb-1 border-b border-amber-200">
                  預約上架 · {scheduledProducts.length} 件
                </p>
                <div className="space-y-2">
                  {scheduledProducts.map((product) => (
                    <ProductRow
                      key={product.id}
                      product={product}
                      selected={selectedProductIds.includes(product.id)}
                      selectionMode={selectionMode}
                      selectable={product.category !== "test"}
                      onSelectChange={setProductSelected}
                      onEdit={openEdit}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 已下架 */}
            {inactiveProducts.length > 0 && (
              <div className="space-y-2 mt-6">
                <p className="text-xs tracking-widest font-body text-[oklch(0.55_0_0)] pb-1 border-b border-[oklch(0.92_0_0)]">
                  已下架 · {inactiveProducts.length} 件
                </p>
                <div className="space-y-2 opacity-60">
                  {inactiveProducts.map((product) => (
                    <ProductRow
                      key={product.id}
                      product={product}
                      selected={selectedProductIds.includes(product.id)}
                      selectionMode={selectionMode}
                      selectable={product.category !== "test"}
                      onSelectChange={setProductSelected}
                      onEdit={openEdit}
                    />
                  ))}
                </div>
              </div>
            )}
                </>
              );
            })()}
          </>
        )}
      </div>

      {modalOpen && <ProductModal editing={editingProduct} onClose={closeModal} />}
    </div>
  );
}
