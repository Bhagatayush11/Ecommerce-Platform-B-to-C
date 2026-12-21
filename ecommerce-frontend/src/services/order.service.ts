import { api } from "./api";
import type { CreateOrderInput, CreateOrderResponse } from "../types/cart";

export const orderService = {
  async createOrder(payload: CreateOrderInput): Promise<CreateOrderResponse> {
    const { data } = await api.post<CreateOrderResponse>("/orders", payload);
    return data;
  },
};
