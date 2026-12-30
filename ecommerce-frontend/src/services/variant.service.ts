import { api } from "./api";
import type {
  AttributeValue,
  CreateAttributePayload,
  CreateAttributeValuePayload,
  CreateVariantItemPayload,
  GenerateCombinationsPayload,
  GeneratedCombination,
  ProductAttribute,
  ProductVariant,
  ProductVariantStatus,
  ProductVariantsPayload,
  UpdateVariantPayload,
} from "../types/variant";

export const variantService = {
  async listAttributes(params?: {
    status?: "ACTIVE" | "INACTIVE";
    search?: string;
  }): Promise<ProductAttribute[]> {
    const { data } = await api.get<{ message: string; data: ProductAttribute[] }>(
      "/admin/attributes",
      { params },
    );
    return data.data;
  },

  async createAttribute(
    payload: CreateAttributePayload,
  ): Promise<ProductAttribute> {
    const { data } = await api.post<{ message: string; data: ProductAttribute }>(
      "/admin/attributes",
      payload,
    );
    return data.data;
  },

  async addAttributeValue(
    attributeId: string,
    payload: CreateAttributeValuePayload,
  ): Promise<AttributeValue> {
    const { data } = await api.post<{ message: string; data: AttributeValue }>(
      `/admin/attributes/${encodeURIComponent(attributeId)}/values`,
      payload,
    );
    return data.data;
  },

  async deleteAttributeValue(
    attributeId: string,
    valueId: string,
  ): Promise<void> {
    await api.delete(
      `/admin/attributes/${encodeURIComponent(attributeId)}/values/${encodeURIComponent(valueId)}`,
    );
  },

  async generateCombinations(
    productId: string,
    payload: GenerateCombinationsPayload,
  ): Promise<GeneratedCombination[]> {
    const { data } = await api.post<{
      message: string;
      data: GeneratedCombination[];
    }>(`/admin/products/${encodeURIComponent(productId)}/variants/generate`, payload);
    return data.data;
  },

  async createVariants(
    productId: string,
    variants: CreateVariantItemPayload[],
  ): Promise<ProductVariant[]> {
    const { data } = await api.post<{
      message: string;
      data: ProductVariant[];
    }>(`/admin/products/${encodeURIComponent(productId)}/variants`, { variants });
    return data.data;
  },

  async listAdminProductVariants(
    productId: string,
  ): Promise<ProductVariantsPayload> {
    const { data } = await api.get<{
      message: string;
      data: ProductVariantsPayload;
    }>(`/admin/products/${encodeURIComponent(productId)}/variants`);
    return data.data;
  },

  async listPublicProductVariants(
    productId: string,
  ): Promise<ProductVariantsPayload> {
    const { data } = await api.get<{
      message: string;
      data: ProductVariantsPayload;
    }>(`/products/${encodeURIComponent(productId)}/variants`);
    return data.data;
  },

  async updateVariant(
    variantId: string,
    payload: UpdateVariantPayload,
  ): Promise<ProductVariant> {
    const { data } = await api.patch<{ message: string; data: ProductVariant }>(
      `/admin/variants/${encodeURIComponent(variantId)}`,
      payload,
    );
    return data.data;
  },

  async updateVariantStatus(
    variantId: string,
    status: ProductVariantStatus,
  ): Promise<ProductVariant> {
    const { data } = await api.patch<{ message: string; data: ProductVariant }>(
      `/admin/variants/${encodeURIComponent(variantId)}/status`,
      { status },
    );
    return data.data;
  },

  async deleteVariant(variantId: string): Promise<{ archived: boolean }> {
    const { data } = await api.delete<{
      message: string;
      data: { archived: boolean };
    }>(`/admin/variants/${encodeURIComponent(variantId)}`);
    return data.data;
  },
};
