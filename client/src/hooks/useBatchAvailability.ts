import { trpc } from "@/lib/trpc";
import { INVENTORY_BATCH_SIZE } from "@shared/inventory";

export function useBatchAvailability(productIds: string[], enabled = true) {
  const ids = Array.from(new Set(productIds)).sort();
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += INVENTORY_BATCH_SIZE) {
    batches.push(ids.slice(i, i + INVENTORY_BATCH_SIZE));
  }
  const queries = trpc.useQueries(t => batches.map(productIds =>
    t.inventory.getBatchAvailability({ productIds }, { enabled, staleTime: 15_000 })
  ));
  return {
    data: queries.flatMap(query => query.data ?? []),
    isError: queries.some(query => query.isError),
    isSuccess: queries.every(query => query.isSuccess),
    refetch: () => Promise.all(queries.map(query => query.refetch())),
  };
}
