export type {
  CreateOrderInput,
  CreateOrderResponse,
  OrderAddressSnapshot,
  OrderDetail,
  OrderItem,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentStatus,
} from "./cart";

import type { OrderDetail, OrderItem, OrderStatus, PaymentStatus } from "./cart";

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  totalAmount: string;
  currency: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderCustomer {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
}

export interface AdminOrderDetail extends OrderDetail {
  customer: AdminOrderCustomer;
}

export interface OrderPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrderListResponse {
  data: OrderSummary[];
  pagination: OrderPagination;
}

export interface OrderMutationResponse<T = OrderDetail> {
  message: string;
  data: T;
}

export interface ListMyOrdersParams {
  page?: number | undefined;
  limit?: number | undefined;
  status?: OrderStatus | undefined;
  paymentStatus?: PaymentStatus | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListAdminOrdersParams extends ListMyOrdersParams {
  search?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
}

export interface CancelOrderInput {
  reason?: string | undefined;
}

export interface UpdateOrderStatusInput {
  status: OrderStatus;
  reason?: string | undefined;
}
