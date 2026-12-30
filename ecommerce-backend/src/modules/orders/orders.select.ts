import { Prisma } from "../../../generated/prisma";

export const orderItemSelect = {
  id: true,
  orderId: true,
  productId: true,
  variantId: true,
  productName: true,
  productImage: true,
  sku: true,
  variantAttributes: true,
  unitPrice: true,
  quantity: true,
  subtotal: true,
  createdAt: true,
} satisfies Prisma.OrderItemSelect;

export const orderStatusHistorySelect = {
  id: true,
  orderId: true,
  previousStatus: true,
  newStatus: true,
  actorType: true,
  changedBy: true,
  reason: true,
  createdAt: true,
} satisfies Prisma.OrderStatusHistorySelect;

export const orderSummarySelect = {
  id: true,
  orderNumber: true,
  userId: true,
  status: true,
  paymentStatus: true,
  subtotal: true,
  discountAmount: true,
  shippingAmount: true,
  totalAmount: true,
  currency: true,
  inventoryReserved: true,
  cancelledAt: true,
  cancellationReason: true,
  createdAt: true,
  updatedAt: true,
  items: {
    orderBy: { createdAt: "asc" },
    select: orderItemSelect,
  },
} satisfies Prisma.OrderSelect;

export const orderDetailSelect = {
  ...orderSummarySelect,
  shippingAddress: true,
  billingAddress: true,
  notes: true,
  statusHistory: {
    orderBy: { createdAt: "asc" },
    select: orderStatusHistorySelect,
  },
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
} satisfies Prisma.OrderSelect;

export type OrderStatusHistoryRecord = Prisma.OrderStatusHistoryGetPayload<{
  select: typeof orderStatusHistorySelect;
}>;

export type OrderSummaryRecord = Prisma.OrderGetPayload<{
  select: typeof orderSummarySelect;
}>;

export type OrderDetailRecord = Prisma.OrderGetPayload<{
  select: typeof orderDetailSelect;
}>;
