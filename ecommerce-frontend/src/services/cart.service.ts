import { api } from "./api";
import type {
  AddCartItemInput,
  Cart,
  CartClearResponse,
  CartMutationResponse,
  UpdateCartItemInput,
} from "../types/cart";

export const cartService = {
  async getCart(): Promise<Cart> {
    const { data } = await api.get<Cart>("/cart");
    return data;
  },

  async addItem(payload: AddCartItemInput): Promise<CartMutationResponse> {
    const { data } = await api.post<CartMutationResponse>(
      "/cart/items",
      payload,
    );
    return data;
  },

  async updateItem(
    productId: string,
    payload: UpdateCartItemInput,
  ): Promise<CartMutationResponse> {
    const { data } = await api.patch<CartMutationResponse>(
      `/cart/items/${encodeURIComponent(productId)}`,
      payload,
    );
    return data;
  },

  async removeItem(productId: string): Promise<CartMutationResponse> {
    const { data } = await api.delete<CartMutationResponse>(
      `/cart/items/${encodeURIComponent(productId)}`,
    );
    return data;
  },

  async clearCart(): Promise<CartClearResponse> {
    const { data } = await api.delete<CartClearResponse>("/cart");
    return data;
  },
};
