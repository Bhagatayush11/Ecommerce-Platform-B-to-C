import { api } from "./api";
import type {
  AdminOrderDetail,
  CancelOrderInput,
  CreateOrderInput,
  CreateOrderResponse,
  ListAdminOrdersParams,
  ListMyOrdersParams,
  OrderDetail,
  OrderListResponse,
  OrderMutationResponse,
  UpdateOrderStatusInput,
} from "../types/orders";

function cleanParams<T extends object>(params: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      (result as Record<string, unknown>)[key] = value;
    }
  }
  return result;
}

export const ordersService = {
  async createOrder(payload: CreateOrderInput): Promise<CreateOrderResponse> {
    const { data } = await api.post<CreateOrderResponse>("/orders", payload);
    return data;
  },

  async listMyOrders(
    params: ListMyOrdersParams = {},
  ): Promise<OrderListResponse> {
    const { data } = await api.get<OrderListResponse>("/orders", {
      params: cleanParams(params),
    });
    return data;
  },

  async getMyOrderById(orderId: string): Promise<OrderDetail> {
    const { data } = await api.get<OrderDetail>(
      `/orders/${encodeURIComponent(orderId)}`,
    );
    return data;
  },

  async cancelMyOrder(
    orderId: string,
    payload: CancelOrderInput = {},
  ): Promise<OrderMutationResponse<OrderDetail>> {
    const { data } = await api.patch<OrderMutationResponse<OrderDetail>>(
      `/orders/${encodeURIComponent(orderId)}/cancel`,
      payload,
    );
    return data;
  },

  async listAdminOrders(
    params: ListAdminOrdersParams = {},
  ): Promise<OrderListResponse> {
    const { data } = await api.get<OrderListResponse>("/admin/orders", {
      params: cleanParams(params),
    });
    return data;
  },

  async getAdminOrderById(orderId: string): Promise<AdminOrderDetail> {
    const { data } = await api.get<AdminOrderDetail>(
      `/admin/orders/${encodeURIComponent(orderId)}`,
    );
    return data;
  },

  async updateAdminOrderStatus(
    orderId: string,
    payload: UpdateOrderStatusInput,
  ): Promise<OrderMutationResponse<AdminOrderDetail>> {
    const { data } = await api.patch<OrderMutationResponse<AdminOrderDetail>>(
      `/admin/orders/${encodeURIComponent(orderId)}/status`,
      payload,
    );
    return data;
  },

  async cancelAdminOrder(
    orderId: string,
    payload: CancelOrderInput = {},
  ): Promise<OrderMutationResponse<AdminOrderDetail>> {
    const { data } = await api.patch<OrderMutationResponse<AdminOrderDetail>>(
      `/admin/orders/${encodeURIComponent(orderId)}/cancel`,
      payload,
    );
    return data;
  },
};
