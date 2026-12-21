import { OrderStatus, PaymentStatus } from "../../../generated/prisma";
import type {
  OrderDetailRecord,
  OrderSummaryRecord,
} from "./orders.select";

export const ORDER_STATUS_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  [OrderStatus.PENDING]: [
    OrderStatus.CONFIRMED,
    OrderStatus.CANCELLED,
    OrderStatus.FAILED,
  ],
  [OrderStatus.CONFIRMED]: [
    OrderStatus.PROCESSING,
    OrderStatus.CANCELLED,
    OrderStatus.FAILED,
  ],
  [OrderStatus.PROCESSING]: [
    OrderStatus.SHIPPED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.SHIPPED]: [OrderStatus.OUT_FOR_DELIVERY],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.FAILED]: [],
};

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
];

export interface OrderAddressSnapshotDTO {
  type: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  productName: string;
  productImage: string | null;
  sku: string | null;
  unitPrice: string;
  quantity: number;
  subtotal: string;
}

export interface OrderStatusHistoryDTO {
  id: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedBy: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  totalAmount: string;
  currency: string;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  items: OrderItemDTO[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderDetailDTO extends OrderSummaryDTO {
  shippingAddress: OrderAddressSnapshotDTO;
  billingAddress: OrderAddressSnapshotDTO | null;
  notes: string | null;
  statusHistory: OrderStatusHistoryDTO[];
}

export interface AdminOrderDetailDTO extends OrderDetailDTO {
  customer: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
  };
}

export interface OrderPaginationDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrderListDTO {
  data: OrderSummaryDTO[];
  pagination: OrderPaginationDTO;
}

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export function toOrderSummaryDTO(record: OrderSummaryRecord): OrderSummaryDTO {
  return {
    id: record.id,
    orderNumber: record.orderNumber,
    status: record.status,
    paymentStatus: record.paymentStatus,
    subtotal: record.subtotal.toFixed(2),
    discountAmount: record.discountAmount.toFixed(2),
    shippingAmount: record.shippingAmount.toFixed(2),
    totalAmount: record.totalAmount.toFixed(2),
    currency: record.currency,
    cancelledAt: record.cancelledAt,
    cancellationReason: record.cancellationReason,
    items: record.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage,
      sku: item.sku,
      unitPrice: item.unitPrice.toFixed(2),
      quantity: item.quantity,
      subtotal: item.subtotal.toFixed(2),
    })),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toOrderDetailDTO(record: OrderDetailRecord): OrderDetailDTO {
  return {
    ...toOrderSummaryDTO(record),
    shippingAddress: record.shippingAddress as unknown as OrderAddressSnapshotDTO,
    billingAddress:
      record.billingAddress === null
        ? null
        : (record.billingAddress as unknown as OrderAddressSnapshotDTO),
    notes: record.notes,
    statusHistory: record.statusHistory.map((entry) => ({
      id: entry.id,
      previousStatus: entry.previousStatus,
      newStatus: entry.newStatus,
      changedBy: entry.changedBy,
      reason: entry.reason,
      createdAt: entry.createdAt,
    })),
  };
}

export function toAdminOrderDetailDTO(
  record: OrderDetailRecord,
): AdminOrderDetailDTO {
  return {
    ...toOrderDetailDTO(record),
    customer: record.user,
  };
}
