import { api } from "./api";
import type {
  AddStockPayload,
  AdjustStockPayload,
  InventoryDetail,
  InventoryHistoryParams,
  InventoryHistoryResponse,
  InventoryListParams,
  InventoryListResponse,
  InventoryMutationResponse,
  LowStockInventoryResponse,
  RemoveStockPayload,
} from "../types/inventory";

export const inventoryService = {
  async list(params: InventoryListParams = {}): Promise<InventoryListResponse> {
    const { data } = await api.get<InventoryListResponse>("/inventory", {
      params,
    });
    return data;
  },

  async getByProductId(productId: string): Promise<InventoryDetail> {
    const { data } = await api.get<InventoryDetail>(
      `/inventory/${encodeURIComponent(productId)}`,
    );
    return data;
  },

  async getLowStock(
    params: Pick<InventoryListParams, "page" | "limit" | "search"> = {},
  ): Promise<LowStockInventoryResponse> {
    const { data } = await api.get<LowStockInventoryResponse>(
      "/inventory/low-stock",
      { params },
    );
    return data;
  },

  async getProductHistory(
    productId: string,
    params: InventoryHistoryParams = {},
  ): Promise<InventoryHistoryResponse> {
    const { data } = await api.get<InventoryHistoryResponse>(
      `/inventory/${encodeURIComponent(productId)}/history`,
      { params },
    );
    return data;
  },

  async addStock(
    productId: string,
    payload: AddStockPayload,
  ): Promise<InventoryMutationResponse> {
    const { data } = await api.post<InventoryMutationResponse>(
      `/inventory/${encodeURIComponent(productId)}/add-stock`,
      payload,
    );
    return data;
  },

  async removeStock(
    productId: string,
    payload: RemoveStockPayload,
  ): Promise<InventoryMutationResponse> {
    const { data } = await api.post<InventoryMutationResponse>(
      `/inventory/${encodeURIComponent(productId)}/remove-stock`,
      payload,
    );
    return data;
  },

  async adjustStock(
    productId: string,
    payload: AdjustStockPayload,
  ): Promise<InventoryMutationResponse> {
    const { data } = await api.post<InventoryMutationResponse>(
      `/inventory/${encodeURIComponent(productId)}/adjust-stock`,
      payload,
    );
    return data;
  },
};
