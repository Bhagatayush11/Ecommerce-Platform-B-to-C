import { api } from "./api";
import type {
  ActionResponse,
  ProductImage,
  ProductImageListResponse,
  ProductImageUpdatePayload,
} from "../types/catalog";

export const productImageService = {
  async listByProduct(productId: string): Promise<ProductImageListResponse> {
    const { data } = await api.get<ProductImageListResponse>(
      `/products/${encodeURIComponent(productId)}/images`,
    );
    return data;
  },

  async upload(
    productId: string,
    files: File[],
    altTexts: Array<string | null>,
  ): Promise<ProductImageListResponse> {
    const formData = new FormData();
    files.forEach((file) => formData.append("images", file));
    formData.append("altTexts", JSON.stringify(altTexts));

    const { data } = await api.post<ProductImageListResponse>(
      `/products/${encodeURIComponent(productId)}/images`,
      formData,
    );
    return data;
  },

  async setPrimary(
    productId: string,
    imageId: string,
  ): Promise<ProductImage> {
    const { data } = await api.patch<ProductImage>(
      `/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}/primary`,
    );
    return data;
  },

  async reorder(
    productId: string,
    imageIds: string[],
  ): Promise<ProductImageListResponse> {
    const { data } = await api.patch<ProductImageListResponse>(
      `/products/${encodeURIComponent(productId)}/images/reorder`,
      { imageIds },
    );
    return data;
  },

  async update(
    imageId: string,
    payload: ProductImageUpdatePayload,
  ): Promise<ProductImage> {
    const { data } = await api.patch<ProductImage>(
      `/product-images/${encodeURIComponent(imageId)}`,
      payload,
    );
    return data;
  },

  async delete(imageId: string): Promise<ActionResponse> {
    const { data } = await api.delete<ActionResponse>(
      `/product-images/${encodeURIComponent(imageId)}`,
    );
    return data;
  },
};
