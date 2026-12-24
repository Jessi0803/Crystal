export const LIMITED_EVENT_CATEGORY = { id: "limited-event", label: "限時活動" } as const;

export function isLimitedEventProduct(product: { categories?: readonly string[] | null }) {
  return product.categories?.includes(LIMITED_EVENT_CATEGORY.id) ?? false;
}
