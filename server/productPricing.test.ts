import { describe, expect, it } from "vitest";
import { getProductDetailPricing } from "../client/src/lib/pricing";

describe("storefront checkout pricing", () => {
  const product = { id: "bracelet-fixture", category: "wealth", price: 1680 };

  it("keeps the stored price when product instructions only mention wrist sizes", () => {
    const documented = { ...product, howToUse: ["手圍可選 13–19 公分"] };
    expect(getProductDetailPricing(documented, undefined, 14, [])).toMatchObject({ basePrice: 1680, tiered: false });
  });

  it("uses explicit price rules for products with configured wrist-size pricing", () => {
    const configured = { ...product, wristSizePriceRules: [
      { maxWristSize: 13.5, price: 1480 },
      { maxWristSize: 17, price: 1580 },
      { maxWristSize: 19, price: 1680 },
    ] };
    expect(getProductDetailPricing(configured, undefined, 14, [])).toMatchObject({ basePrice: 1580, tiered: true });
  });
});
