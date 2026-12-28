import { Prisma } from "../../../generated/prisma";

export const paymentTransactionSelect = {
  id: true,
  paymentId: true,
  type: true,
  providerTransactionId: true,
  amount: true,
  currency: true,
  status: true,
  failureReason: true,
  metadata: true,
  createdAt: true,
} satisfies Prisma.PaymentTransactionSelect;

export const refundSelect = {
  id: true,
  paymentId: true,
  orderId: true,
  provider: true,
  providerRefundId: true,
  amount: true,
  currency: true,
  status: true,
  reason: true,
  idempotencyKey: true,
  initiatedBy: true,
  failureReason: true,
  processedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.RefundSelect;

export const paymentStatusHistorySelect = {
  id: true,
  paymentId: true,
  previousStatus: true,
  newStatus: true,
  actorType: true,
  actorId: true,
  reason: true,
  createdAt: true,
} satisfies Prisma.PaymentStatusHistorySelect;

export const paymentSummarySelect = {
  id: true,
  orderId: true,
  userId: true,
  provider: true,
  providerOrderId: true,
  providerPaymentId: true,
  providerSessionId: true,
  amount: true,
  currency: true,
  status: true,
  capturedAmount: true,
  refundedAmount: true,
  failureCode: true,
  failureReason: true,
  authorizedAt: true,
  capturedAt: true,
  failedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PaymentSelect;

export const paymentDetailSelect = {
  ...paymentSummarySelect,
  transactions: {
    orderBy: { createdAt: "asc" },
    select: paymentTransactionSelect,
  },
  refunds: {
    orderBy: { createdAt: "desc" },
    select: refundSelect,
  },
  statusHistory: {
    orderBy: { createdAt: "asc" },
    select: paymentStatusHistorySelect,
  },
} satisfies Prisma.PaymentSelect;

export type PaymentSummaryRecord = Prisma.PaymentGetPayload<{
  select: typeof paymentSummarySelect;
}>;

export type PaymentDetailRecord = Prisma.PaymentGetPayload<{
  select: typeof paymentDetailSelect;
}>;

export type RefundRecord = Prisma.RefundGetPayload<{
  select: typeof refundSelect;
}>;
