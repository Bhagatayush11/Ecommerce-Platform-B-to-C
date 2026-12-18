import { api } from "./api";
import type {
  PaginatedResponse,
  ProductDetail,
  ProductListItem,
  ProductListParams,
  ProductUpdatePayload,
  ProductWritePayload,
  ActionResponse,
} from "../types/catalog";

export const productService = {
  async list(
    params: ProductListParams = {},
  ): Promise<PaginatedResponse<ProductListItem>> {
    const { data } = await api.get<PaginatedResponse<ProductListItem>>(
      "/products",
      { params },
    );
    return data;
  },

  async featured(
    params: Pick<ProductListParams, "page" | "limit"> = {},
  ): Promise<PaginatedResponse<ProductListItem>> {
    const { data } = await api.get<PaginatedResponse<ProductListItem>>(
      "/products/featured",
      { params },
    );
    return data;
  },

  async getBySlug(slug: string): Promise<ProductDetail> {
    const { data } = await api.get<ProductDetail>(
      `/products/slug/${encodeURIComponent(slug)}`,
    );
    return data;
  },

  async create(payload: ProductWritePayload): Promise<ProductDetail> {
    const { data } = await api.post<ProductDetail>("/products", payload);
    return data;
  },

  async update(
    id: string,
    payload: ProductUpdatePayload,
  ): Promise<ProductDetail> {
    const { data } = await api.patch<ProductDetail>(
      `/products/${encodeURIComponent(id)}`,
      payload,
    );
    return data;
  },

  async archive(id: string): Promise<ActionResponse> {
    const { data } = await api.delete<ActionResponse>(
      `/products/${encodeURIComponent(id)}`,
    );
    return data;
  },
};
