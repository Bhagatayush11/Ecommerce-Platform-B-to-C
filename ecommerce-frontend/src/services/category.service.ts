import { api } from "./api";
import type {
  Category,
  CategoryListParams,
  CategoryUpdatePayload,
  CategoryWritePayload,
  ActionResponse,
  PaginatedResponse,
} from "../types/catalog";

export const categoryService = {
  async list(
    params: CategoryListParams = {},
  ): Promise<PaginatedResponse<Category>> {
    const { data } = await api.get<PaginatedResponse<Category>>("/categories", {
      params,
    });
    return data;
  },

  async getBySlug(slug: string): Promise<Category> {
    const { data } = await api.get<Category>(
      `/categories/slug/${encodeURIComponent(slug)}`,
    );
    return data;
  },

  async create(payload: CategoryWritePayload): Promise<Category> {
    const { data } = await api.post<Category>("/categories", payload);
    return data;
  },

  async update(
    id: number,
    payload: CategoryUpdatePayload,
  ): Promise<Category> {
    const { data } = await api.patch<Category>(`/categories/${id}`, payload);
    return data;
  },

  async delete(id: number): Promise<ActionResponse> {
    const { data } = await api.delete<ActionResponse>(`/categories/${id}`);
    return data;
  },
};
