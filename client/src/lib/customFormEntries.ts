/**
 * 客製表單入口的共用邏輯。
 *
 * 訂單頁與會員中心都要回答同一組問題：這筆訂單有哪幾件客製商品、各自填了沒、
 * 表單連結長什麼樣。邏輯集中在這裡，避免兩邊各寫一份而走鐘。
 */
import { getCustomFormPath } from "@/lib/customOrderingContent";
import { extractCustomConsultationNote } from "@shared/customFormNote";
import { canFillCustomForm } from "@shared/customFormAccess";
import { getGiftBundle2027Plan, GIFT_BUNDLE_2027_PRODUCT_ID } from "@shared/giftBundle2027";
import {
  RECENT_CUSTOM_FORM_SUBMISSION_TTL_MS,
  getRecentCustomFormSubmissionKey,
} from "@/lib/customFormSubmission";

export type CustomFormItemInstance = {
  id: number;
  productId: string;
  productName: string;
  purchaseOptionId?: string | null;
  /** 同一筆商品買多件時的第幾件，從 1 開始 */
  itemIndex: number;
  quantity: number;
};

type OrderItemLike = {
  id: number;
  productId: string;
  productName: string;
  purchaseOptionId?: string | null;
  quantity: number;
};

type OrderLike = {
  merchantTradeNo: string;
  paymentStatus: string;
  orderStatus?: string;
  customerNote?: string | null;
  items?: OrderItemLike[] | null;
};

/** 買 2 件就要填 2 份表單，所以依數量展開成一件一筆 */
export function expandCustomFormItemInstances(
  items: OrderItemLike[] | null | undefined
): CustomFormItemInstance[] {
  return (items ?? [])
    .filter(item => getCustomFormPath(item.productId))
    .flatMap(item => {
      const quantity = Math.max(1, Number(item.quantity) || 1);
      return Array.from({ length: quantity }, (_, index) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        purchaseOptionId: item.purchaseOptionId,
        itemIndex: index + 1,
        quantity,
      }));
    });
}

/**
 * 剛送出的表單：資料庫的 customerNote 可能還沒重新抓回來，
 * 先用 sessionStorage 的短期標記避免畫面閃回「尚未填寫」。
 */
function wasRecentlySubmitted(merchantTradeNo: string, item: CustomFormItemInstance) {
  if (typeof window === "undefined") return false;

  const keys = [
    getRecentCustomFormSubmissionKey({
      merchantTradeNo,
      productId: item.productId,
      orderItemId: item.id,
      itemIndex: item.itemIndex,
    }),
  ];
  if (item.itemIndex === 1) {
    keys.push(getRecentCustomFormSubmissionKey({ merchantTradeNo, productId: item.productId }));
  }

  const now = Date.now();
  return keys.some(key => {
    let submittedAt = 0;
    try {
      submittedAt = Number(sessionStorage.getItem(key) ?? "");
    } catch {
      return false;
    }
    if (!submittedAt) return false;
    if (now - submittedAt > RECENT_CUSTOM_FORM_SUBMISSION_TTL_MS) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* 私密模式等情境忽略 */
      }
      return false;
    }
    return true;
  });
}

export type CustomFormEntry = {
  item: CustomFormItemInstance;
  isSubmitted: boolean;
  /** 該件商品的表單網址；商品沒有對應表單時為 null */
  formUrl: string | null;
};

/** 一筆訂單的所有客製表單入口與填寫狀態 */
export function getCustomFormEntries(order: OrderLike | null | undefined): CustomFormEntry[] {
  if (!order || !canFillCustomForm(order.paymentStatus)) return [];
  const eligibleItems = expandCustomFormItemInstances(order.items).filter(item =>
    item.productId !== GIFT_BUNDLE_2027_PRODUCT_ID ||
    (order.orderStatus !== "cancelled" && Boolean(getGiftBundle2027Plan(item.purchaseOptionId)))
  );
  return eligibleItems.map(item => {
    const formPath = getCustomFormPath(item.productId);
    return {
      item,
      isSubmitted:
        Boolean(
          extractCustomConsultationNote(order.customerNote, {
            productId: item.productId,
            orderItemId: item.id,
            itemIndex: item.itemIndex,
          })
        ) || wasRecentlySubmitted(order.merchantTradeNo, item),
      formUrl: formPath
        ? `${formPath}?order=${encodeURIComponent(order.merchantTradeNo)}&orderItemId=${item.id}&itemIndex=${item.itemIndex}`
        : null,
    };
  });
}
