import { describe, expect, it } from "vitest";
import { isCustomDepositProduct } from "./orderDb";
import { isCheckoutFeeExemptProduct } from "../shared/checkoutFees";
import { getCustomFormPath } from "../client/src/lib/customOrderingContent";

const plans = [
  ["custom-deposit-product", "純客製化商品", "高品水晶訂製", "/custom/form"],
  ["tarot-crystal-deposit-product", "塔羅 × 水晶客製化商品", "塔羅 × 高品水晶訂製", "/custom/form-b"],
  ["chakra-crystal-deposit-product", "脈輪檢測 × 水晶客製化商品", "脈輪檢測 × 高品水晶訂製", "/custom/form-c"],
  ["numerology-crystal-deposit-product", "生命靈數 × 水晶客製化商品", "生命靈數 × 高品水晶訂製", "/custom/form-d"],
];

describe("custom product names do not control checkout", () => {
  it.each(plans)("keeps %s eligible with old, new, or unrelated display names", (id, oldName, newName, formPath) => {
    for (const name of [oldName, newName, "任意顯示名稱"]) {
      const item = { id, name };
      expect(isCustomDepositProduct([item])).toBe(true);
      expect(isCheckoutFeeExemptProduct(item)).toBe(true);
      expect(getCustomFormPath(item.id)).toBe(formPath);
      expect(isCustomDepositProduct([{ id: `${id}:bracelet`, baseProductId: id, name }])).toBe(true);
    }
  });

  it("does not classify an ordinary product as a deposit based on its name", () => {
    const item = { id: "ordinary-bracelet", name: "高品水晶訂製 客製化商品" };
    expect(isCustomDepositProduct([item])).toBe(false);
    expect(isCheckoutFeeExemptProduct(item)).toBe(false);
    expect(getCustomFormPath(item.id)).toBeNull();
  });
});
