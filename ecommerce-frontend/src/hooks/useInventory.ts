import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryService } from "../services/inventory.service";
import type {
  AddStockPayload,
  AdjustStockPayload,
  InventoryHistoryParams,
  InventoryListParams,
  RemoveStockPayload,
} from "../types/inventory";

export const INVENTORY_QUERY_KEYS = {
  all: ["admin", "inventory"] as const,
  list: (params: InventoryListParams) =>
    ["admin", "inventory", "list", params] as const,
  stats: ["admin", "inventory", "stats"] as const,
  history: (productId: string, params: InventoryHistoryParams) =>
    ["admin", "inventory", "history", productId, params] as const,
};

export function useInventoryList(params: InventoryListParams, enabled = true) {
  return useQuery({
    queryKey: INVENTORY_QUERY_KEYS.list(params),
    queryFn: () => inventoryService.list(params),
    enabled,
  });
}

export function useInventorySummaryCounts(enabled = true) {
  const totalQuery = useQuery({
    queryKey: [...INVENTORY_QUERY_KEYS.stats, "total"],
    queryFn: () => inventoryService.list({ page: 1, limit: 1 }),
    enabled,
  });
  const lowStockQuery = useQuery({
    queryKey: [...INVENTORY_QUERY_KEYS.stats, "low"],
    queryFn: () => inventoryService.list({ page: 1, limit: 1, lowStock: true }),
    enabled,
  });
  const outOfStockQuery = useQuery({
    queryKey: [...INVENTORY_QUERY_KEYS.stats, "out"],
    queryFn: () =>
      inventoryService.list({ page: 1, limit: 1, outOfStock: true }),
    enabled,
  });

  return {
    totalRecords: totalQuery.data?.pagination.total,
    lowStockCount: lowStockQuery.data?.pagination.total,
    outOfStockCount: outOfStockQuery.data?.pagination.total,
    isPending:
      totalQuery.isPending ||
      lowStockQuery.isPending ||
      outOfStockQuery.isPending,
    error: totalQuery.error ?? lowStockQuery.error ?? outOfStockQuery.error,
    refetchAll: async () => {
      await Promise.all([
        totalQuery.refetch(),
        lowStockQuery.refetch(),
        outOfStockQuery.refetch(),
      ]);
    },
  };
}

export function useInventoryHistory(
  productId: string | null,
  params: InventoryHistoryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: INVENTORY_QUERY_KEYS.history(productId ?? "", params),
    queryFn: () => inventoryService.getProductHistory(productId!, params),
    enabled: enabled && Boolean(productId),
  });
}

export function useInventoryMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({
      queryKey: INVENTORY_QUERY_KEYS.all,
    });
  };

  const addStockMutation = useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: AddStockPayload;
    }) => inventoryService.addStock(productId, payload),
    onSuccess: invalidateAll,
  });

  const removeStockMutation = useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: RemoveStockPayload;
    }) => inventoryService.removeStock(productId, payload),
    onSuccess: invalidateAll,
  });

  const adjustStockMutation = useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: AdjustStockPayload;
    }) => inventoryService.adjustStock(productId, payload),
    onSuccess: invalidateAll,
  });

  return {
    addStockMutation,
    removeStockMutation,
    adjustStockMutation,
  };
}
