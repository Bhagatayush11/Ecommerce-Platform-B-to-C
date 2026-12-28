import type {
  PaymentAttemptStatusCode,
  PaymentProviderCode,
  RefundStatusCode,
} from "../../common/constants";

export interface CreatePaymentSessionInput {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  amount: string; // Decimal string e.g. "499.99"
  currency: string; // ISO-4217 uppercase e.g. "INR"
  customerEmail?: string;
  customerName?: string;
  idempotencyKey?: string;
  metadata?: Record<string, string>;
}

export interface PaymentSessionResult {
  provider: PaymentProviderCode;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerSessionId: string | null;
  status: PaymentAttemptStatusCode;
  clientPayload: Record<string, string | number | boolean | null>;
}

export interface VerifyCheckoutPaymentInput {
  paymentId: string;
  orderId: string;
  expectedAmount: string;
  expectedCurrency: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  providerSessionId?: string | null;
  signature?: string | null;
}

export interface VerifiedPaymentResult {
  verified: boolean;
  providerPaymentId: string | null;
  providerOrderId: string | null;
  amount: string;
  currency: string;
  status: PaymentAttemptStatusCode;
  rawStatus: string;
  failureCode?: string | null;
  failureReason?: string | null;
}

export interface VerifyWebhookInput {
  rawBody: Buffer;
  headers: Record<string, string | string[] | undefined>;
}

export interface NormalizedWebhookEvent {
  provider: PaymentProviderCode;
  providerEventId: string;
  eventType: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerSessionId: string | null;
  providerRefundId: string | null;
  amount: string | null;
  currency: string | null;
  paymentStatus: PaymentAttemptStatusCode | null;
  refundStatus: RefundStatusCode | null;
  failureCode: string | null;
  failureReason: string | null;
  rawStatus: string | null;
  payloadSummary: Record<string, string | number | boolean | null>;
}

export interface CapturePaymentInput {
  providerPaymentId: string;
  providerOrderId?: string | null;
  amount: string;
  currency: string;
}

export interface ProviderPaymentDetails {
  providerPaymentId: string;
  providerOrderId: string | null;
  amount: string;
  currency: string;
  status: PaymentAttemptStatusCode;
  rawStatus: string;
  failureCode?: string | null;
  failureReason?: string | null;
}

export interface InitiateRefundInput {
  refundId: string;
  paymentId: string;
  providerPaymentId: string;
  amount: string;
  currency: string;
  reason?: string;
  idempotencyKey: string;
}

export interface ProviderRefundResult {
  providerRefundId: string;
  amount: string;
  currency: string;
  status: RefundStatusCode;
  rawStatus: string;
  failureReason?: string | null;
}
