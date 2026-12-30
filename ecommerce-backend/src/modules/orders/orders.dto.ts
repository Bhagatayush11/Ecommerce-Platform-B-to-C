import { PaymentStatus } from "../../../generated/prisma";
import {
  CANCELLABLE_ORDER_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  type OrderStatusActorTypeValue,
  type OrderStatusCode,
} from "../../common/constants";
import type {
  OrderDetailRecord,
  OrderStatusHistoryRecord,
  OrderSummaryRecord,
} from "./orders.select";

export { CANCELLABLE_ORDER_STATUSES, ORDER_STATUS_TRANSITIONS };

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

export interface OrderItemVariantAttributeDTO {
  attributeId: string;
  attributeName: string;
  valueId: string;
  value: string;
  colorHex: string | null;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productImage: string | null;
  sku: string | null;
  variantAttributes: OrderItemVariantAttributeDTO[] | null;
  unitPrice: string;
  quantity: number;
  subtotal: string;
}

export interface OrderStatusHistoryDTO {
  id: string;
  orderId: string;
  previousStatus: OrderStatusCode | null;
  newStatus: OrderStatusCode;
  actorType: OrderStatusActorTypeValue;
  actorId: string | null;
  changedBy: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatusCode;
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

export interface OrderStatusHistoryListDTO {
  data: OrderStatusHistoryDTO[];
  pagination: OrderPaginationDTO;
}

export interface OrderAuditLogDTO {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string | null;
  actorType: string | null;
  oldValue: unknown;
  newValue: unknown;
  createdAt: Date;
}

export interface OrderAuditLogListDTO {
  data: OrderAuditLogDTO[];
  pagination: OrderPaginationDTO;
}

export function canTransitionOrderStatus(
  from: OrderStatusCode,
  to: OrderStatusCode,
): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export function toOrderStatusHistoryDTO(
  entry: OrderStatusHistoryRecord,
): OrderStatusHistoryDTO {
  return {
    id: entry.id,
    orderId: entry.orderId,
    previousStatus: entry.previousStatus as OrderStatusCode | null,
    newStatus: entry.newStatus as OrderStatusCode,
    actorType: entry.actorType as OrderStatusActorTypeValue,
    actorId: entry.changedBy,
    changedBy: entry.changedBy,
    reason: entry.reason,
    createdAt: entry.createdAt,
  };
}

export function toOrderSummaryDTO(record: OrderSummaryRecord): OrderSummaryDTO {
  return {
    id: record.id,
    orderNumber: record.orderNumber,
    status: record.status as OrderStatusCode,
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
      variantId: item.variantId ?? null,
      productName: item.productName,
      productImage: item.productImage,
      sku: item.sku,
      variantAttributes: Array.isArray(item.variantAttributes)
        ? (item.variantAttributes as unknown as OrderItemVariantAttributeDTO[])
        : null,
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
    statusHistory: record.statusHistory.map(toOrderStatusHistoryDTO),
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
