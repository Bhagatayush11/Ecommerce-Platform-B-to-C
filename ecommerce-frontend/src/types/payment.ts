export type PaymentProviderCode = "RAZORPAY" | "STRIPE" | "PAYPAL";

export type PaymentAttemptStatus =
  | "CREATED"
  | "PENDING"
  | "AUTHORIZED"
  | "CAPTURED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type RefundStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED";

export type PaymentActorType = "CUSTOMER" | "ADMIN" | "SYSTEM" | "WEBHOOK";

export interface PaymentProviderPublicConfig {
  publishableKey?: string | null;
  clientId?: string | null;
  mode?: "sandbox" | "live" | null;
}

export interface PaymentProviderOption {
  code: PaymentProviderCode;
  enabled: boolean;
  supportedCurrencies: readonly string[];
  publicConfig?: PaymentProviderPublicConfig;
}

export interface PaymentProviderListResponse {
  data: PaymentProviderOption[];
}

export interface PaymentSummary {
  id: string;
  orderId: string;
  userId: string;
  provider: PaymentProviderCode;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerSessionId: string | null;
  amount: string;
  currency: string;
  status: PaymentAttemptStatus;
  capturedAmount: string;
  refundedAmount: string;
  failureCode: string | null;
  failureReason: string | null;
  authorizedAt: string | null;
  capturedAt: string | null;
  failedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  paymentId: string;
  type: string;
  providerTransactionId: string | null;
  amount: string;
  currency: string;
  status: string;
  failureReason: string | null;
  createdAt: string;
}

export interface Refund {
  id: string;
  paymentId: string;
  orderId: string;
  provider: PaymentProviderCode;
  providerRefundId: string | null;
  amount: string;
  currency: string;
  status: RefundStatus;
  reason: string | null;
  idempotencyKey: string;
  initiatedBy: string | null;
  failureReason: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentStatusHistoryEntry {
  id: string;
  paymentId: string;
  previousStatus: PaymentAttemptStatus | null;
  newStatus: PaymentAttemptStatus;
  actorType: PaymentActorType;
  actorLabel?: string;
  provider?: PaymentProviderCode;
  actorId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface PaymentDetail extends PaymentSummary {
  transactions: PaymentTransaction[];
  refunds: Refund[];
  statusHistory: PaymentStatusHistoryEntry[];
}

export interface RazorpayCheckoutPayload {
  provider: "RAZORPAY";
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
}

export interface StripeCheckoutPayload {
  provider: "STRIPE";
  paymentIntentId: string;
  clientSecret: string | null;
  publishableKey: string | null;
  amount: number;
  currency: string;
}

export interface PayPalCheckoutPayload {
  provider: "PAYPAL";
  orderId: string;
  approvalUrl: string | null;
  currency: string;
  amount: string;
}

export type PaymentCheckoutPayload =
  | RazorpayCheckoutPayload
  | StripeCheckoutPayload
  | PayPalCheckoutPayload
  | Record<string, string | number | boolean | null>;

export interface PaymentCheckoutSession {
  payment: PaymentSummary;
  checkout: PaymentCheckoutPayload;
}

export interface PaymentMutationResponse<T> {
  message: string;
  data: T;
}

export interface PaymentListDataResponse<T> {
  data: T[];
}

export interface PaymentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaymentListResponse {
  data: PaymentSummary[];
  pagination: PaymentPagination;
}

export interface ReconciliationResult {
  checkedPayments: number;
  updatedPayments: number;
  checkedRefunds: number;
  updatedRefunds: number;
  retriedWebhooks: number;
}

export interface CreatePaymentInput {
  orderId: string;
  provider: PaymentProviderCode;
  idempotencyKey?: string | undefined;
}

export interface VerifyPaymentInput {
  providerOrderId?: string | undefined;
  providerPaymentId?: string | undefined;
  providerSessionId?: string | undefined;
  signature?: string | undefined;
}

export interface ListAdminPaymentsParams {
  page?: number | undefined;
  limit?: number | undefined;
  provider?: PaymentProviderCode | undefined;
  status?: PaymentAttemptStatus | undefined;
  orderId?: string | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface InitiateRefundInput {
  amount?: string | undefined;
  reason?: string | undefined;
  idempotencyKey: string;
}
