import type { Product } from "../client/src/lib/data";
import type { getProductAvailability, productAvailability } from "../server/inventoryDb";

export const PRODUCT_PAGE_DATA_ID = "product-page-data";
export const PRODUCT_DETAIL_STALE_TIME = 15_000;

export type ProductPageSnapshot = {
  id: string;
  product: Product | null;
  availability?: ReturnType<typeof productAvailability> | Awaited<ReturnType<typeof getProductAvailability>>;
};
