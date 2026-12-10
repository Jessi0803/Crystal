import type { QueryClient } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import superjson from "superjson";
import {
  PRODUCT_PAGE_DATA_ID,
  type ProductPageSnapshot,
} from "@shared/productPageSnapshot";
import { trpc } from "./trpc";

export function seedProductPageCache(queryClient: QueryClient) {
  const data = document.getElementById(PRODUCT_PAGE_DATA_ID);
  if (!data?.textContent) return;

  let snapshot: ProductPageSnapshot;
  try {
    snapshot = superjson.parse<ProductPageSnapshot>(data.textContent);
  } catch {
    return;
  } finally {
    data.remove();
  }

  const { id, product, availability } = snapshot;
  queryClient.setQueryData(
    getQueryKey(trpc.product.getById, { id }, "query"),
    product
  );
  if (product && availability) {
    queryClient.setQueryData(
      getQueryKey(
        trpc.inventory.getAvailability,
        { productId: product.id },
        "query"
      ),
      availability
    );
  }
}
