import { describe, expect, it } from "vitest";
import type { DbProduct } from "../drizzle/schema";
import { LIMITED_EVENT_CATEGORY } from "../shared/limitedEventCategory";
import { normalizeProductCategories } from "./productCatalog";

describe("product category labels", () => {
  it("converts a stored custom category key to its customer-facing label", () => {
    const product = {
      category: "custom",
      categories: ["custom"],
      categoryLabels: ["custom", "愛情桃花", "財運事業"],
    } as DbProduct;

    expect(normalizeProductCategories(product)).toEqual({
      categories: ["custom"],
      categoryLabels: ["訂製", "愛情桃花", "財運事業"],
    });
  });

  it("uses the same label when stored labels are absent", () => {
    const product = { category: "custom", categories: ["custom"], categoryLabels: null } as DbProduct;
    expect(normalizeProductCategories(product).categoryLabels).toEqual(["訂製"]);
  });

  it("shows the limited-event label alongside the original product category", () => {
    const categories = ["other", LIMITED_EVENT_CATEGORY.id];
    const product = { category: "other", categories, categoryLabels: null } as DbProduct;

    expect(normalizeProductCategories(product)).toEqual({ categories, categoryLabels: ["其他", "限時活動"] });
  });
});
