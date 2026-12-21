import type { OrderStatus, PaymentStatus } from "../types/orders";

export const ORDER_CONSTANTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  ID_MAX_LENGTH: 30,
  SEARCH_MAX_LENGTH: 100,
  CANCELLATION_REASON_MAX_LENGTH: 500,
  NOTES_MAX_LENGTH: 500,
} as const;

export const ORDER_STATUS_VALUES: readonly OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "FAILED",
];

export const PAYMENT_STATUS_VALUES: readonly PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
];

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
];

export const ORDER_STATUS_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  PENDING: ["CONFIRMED", "CANCELLED", "FAILED"],
  CONFIRMED: ["PROCESSING", "CANCELLED", "FAILED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  FAILED: [],
};

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  FAILED: "Failed",
};

export const PAYMENT_STATUS_LABELS: Readonly<Record<PaymentStatus, string>> = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
};

export const ORDERS_QUERY_KEYS = {
  customerAll: ["orders", "customer"] as const,
  customerList: (params: object) =>
    ["orders", "customer", "list", params] as const,
  customerDetail: (orderId: string) =>
    ["orders", "customer", "detail", orderId] as const,
  adminAll: ["orders", "admin"] as const,
  adminList: (params: object) => ["orders", "admin", "list", params] as const,
  adminDetail: (orderId: string) =>
    ["orders", "admin", "detail", orderId] as const,
};

export const ORDER_MESSAGES = {
  CUSTOMER_PAGE_TITLE: "My Orders",
  CUSTOMER_PAGE_DESCRIPTION:
    "View your order history, track status updates, and manage eligible orders.",
  ADMIN_PAGE_TITLE: "Order Management",
  ADMIN_PAGE_DESCRIPTION:
    "Monitor customer orders, filter by status or date, and manage fulfillment transitions.",
  CANCEL_SUCCESS: "Order cancelled successfully.",
  STATUS_UPDATE_SUCCESS: "Order status updated successfully.",
  EMPTY_CUSTOMER_TITLE: "No orders yet",
  EMPTY_CUSTOMER_DESCRIPTION:
    "When you place an order, it will appear here with its full status and details.",
  EMPTY_ADMIN_TITLE: "No orders found",
  EMPTY_ADMIN_DESCRIPTION:
    "Try adjusting your search or filter criteria to see matching orders.",
  ORDER_CREATED_TITLE: "Order placed successfully",
  ORDER_CREATED_DESCRIPTION:
    "Your order has been created and is saved to your account.",
} as const;
