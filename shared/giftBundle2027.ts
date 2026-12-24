export const GIFT_BUNDLE_2027_PRODUCT_ID = "2027-gift-bundle";
export const GIFT_BUNDLE_2027_NAME = "2027 大禮包";
export const GIFT_BUNDLE_2027_FORM_PATH = "/custom/form-2027-gift";
export const GIFT_WISH_MAX_LENGTH = 1000;
export const GIFT_BUNDLE_SEPARATE_CHECKOUT_MESSAGE =
  "2027 大禮包需全額付款，請與訂製訂金商品分開結帳。";

const GIFT_PLANS = [
  { id: "gift-2027-standard", requiresWish: false },
  { id: "gift-2027-ritual", requiresWish: true },
] as const;

export function getGiftBundle2027Plan(optionId: string | null | undefined) {
  return GIFT_PLANS.find(plan => plan.id === optionId);
}
