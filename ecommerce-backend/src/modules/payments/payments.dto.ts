import {
  formatPaymentActorLabel,
  type PaymentActorTypeCode,
  type PaymentAttemptStatusCode,
  type PaymentProviderCode,
  type RefundStatusCode,
} from "../../common/constants";
import type {
  PaymentDetailRecord,
  PaymentSummaryRecord,
  RefundRecord,
} from "./payments.select";

export interface PaymentSummaryDTO {
  id: string;
  orderId: string;
  userId: string;
  provider: PaymentProviderCode;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerSessionId: string | null;
  amount: string;
  currency: string;
  status: PaymentAttemptStatusCode;
  capturedAmount: string;
  refundedAmount: string;
  failureCode: string | null;
  failureReason: string | null;
  authorizedAt: Date | null;
  capturedAt: Date | null;
  failedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentTransactionDTO {
  id: string;
  paymentId: string;
  type: string;
  providerTransactionId: string | null;
  amount: string;
  currency: string;
  status: string;
  failureReason: string | null;
  createdAt: Date;
}

export interface RefundDTO {
  id: string;
  paymentId: string;
  orderId: string;
  provider: PaymentProviderCode;
  providerRefundId: string | null;
  amount: string;
  currency: string;
  status: RefundStatusCode;
  reason: string | null;
  idempotencyKey: string;
  initiatedBy: string | null;
  failureReason: string | null;
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentStatusHistoryDTO {
  id: string;
  paymentId: string;
  previousStatus: PaymentAttemptStatusCode | null;
  newStatus: PaymentAttemptStatusCode;
  actorType: PaymentActorTypeCode;
  actorLabel: string;
  provider: PaymentProviderCode;
  actorId: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface PaymentDetailDTO extends PaymentSummaryDTO {
  transactions: PaymentTransactionDTO[];
  refunds: RefundDTO[];
  statusHistory: PaymentStatusHistoryDTO[];
}

export interface PaymentCheckoutResponseDTO {
  payment: PaymentSummaryDTO;
  checkout: Record<string, string | number | boolean | null>;
}

export interface PaymentPaginationDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaymentListDTO {
  data: PaymentSummaryDTO[];
  pagination: PaymentPaginationDTO;
}

export interface PaymentProviderPublicConfigDTO {
  publishableKey?: string | null;
  clientId?: string | null;
  mode?: "sandbox" | "live" | null;
}

export interface PaymentProviderOptionDTO {
  code: PaymentProviderCode;
  enabled: boolean;
  supportedCurrencies: readonly string[];
  publicConfig?: PaymentProviderPublicConfigDTO;
}

export interface ReconciliationResultDTO {
  checkedPayments: number;
  updatedPayments: number;
  checkedRefunds: number;
  updatedRefunds: number;
  retriedWebhooks: number;
}

export interface PaymentAuditLogDTO {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string | null;
  actorType: string | null;
  provider: string | null;
  oldValue: unknown;
  newValue: unknown;
  createdAt: Date;
}

export interface PaymentAuditLogListDTO {
  data: PaymentAuditLogDTO[];
  pagination: PaymentPaginationDTO;
}

export function toRefundDTO(record: RefundRecord): RefundDTO {
  return {
    id: record.id,
    paymentId: record.paymentId,
    orderId: record.orderId,
    provider: record.provider as PaymentProviderCode,
    providerRefundId: record.providerRefundId,
    amount: record.amount.toFixed(2),
    currency: record.currency,
    status: record.status as RefundStatusCode,
    reason: record.reason,
    idempotencyKey: record.idempotencyKey,
    initiatedBy: record.initiatedBy,
    failureReason: record.failureReason,
    processedAt: record.processedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toPaymentSummaryDTO(
  record: PaymentSummaryRecord,
): PaymentSummaryDTO {
  return {
    id: record.id,
    orderId: record.orderId,
    userId: record.userId,
    provider: record.provider as PaymentProviderCode,
    providerOrderId: record.providerOrderId,
    providerPaymentId: record.providerPaymentId,
    providerSessionId: record.providerSessionId,
    amount: record.amount.toFixed(2),
    currency: record.currency,
    status: record.status as PaymentAttemptStatusCode,
    capturedAmount: record.capturedAmount.toFixed(2),
    refundedAmount: record.refundedAmount.toFixed(2),
    failureCode: record.failureCode,
    failureReason: record.failureReason,
    authorizedAt: record.authorizedAt,
    capturedAt: record.capturedAt,
    failedAt: record.failedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toPaymentDetailDTO(
  record: PaymentDetailRecord,
): PaymentDetailDTO {
  return {
    ...toPaymentSummaryDTO(record),
    transactions: record.transactions.map((tx) => ({
      id: tx.id,
      paymentId: tx.paymentId,
      type: tx.type,
      providerTransactionId: tx.providerTransactionId,
      amount: tx.amount.toFixed(2),
      currency: tx.currency,
      status: tx.status,
      failureReason: tx.failureReason,
      createdAt: tx.createdAt,
    })),
    refunds: record.refunds.map(toRefundDTO),
    statusHistory: record.statusHistory.map((entry) => {
      const actorType = entry.actorType as PaymentActorTypeCode;
      const provider = record.provider as PaymentProviderCode;
      return {
        id: entry.id,
        paymentId: entry.paymentId,
        previousStatus: entry.previousStatus as PaymentAttemptStatusCode | null,
        newStatus: entry.newStatus as PaymentAttemptStatusCode,
        actorType,
        actorLabel: formatPaymentActorLabel(actorType, provider),
        provider,
        actorId: entry.actorId,
        reason: entry.reason,
        createdAt: entry.createdAt,
      };
    }),
  };
}
