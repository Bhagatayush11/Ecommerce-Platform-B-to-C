import type {
  PaymentAttemptStatus,
  PaymentProviderCode,
  RefundStatus,
} from "../types/payment";

export const PAYMENT_CONSTANTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  REASON_MAX_LENGTH: 500,
  IDEMPOTENCY_KEY_MAX_LENGTH: 100,
  POLL_INTERVAL_MS: 3_000,
  POLL_MAX_ATTEMPTS: 20,
  RAZORPAY_SCRIPT_URL: "https://checkout.razorpay.com/v1/checkout.js",
  PAYPAL_SDK_BASE_URL: "https://www.paypal.com/sdk/js",
} as const;

export const PAYMENT_ENDPOINTS = {
  PROVIDERS: "/payments/providers",
  CREATE: "/payments",
  BY_ORDER: (orderId: string) =>
    `/payments/order/${encodeURIComponent(orderId)}`,
  BY_ID: (paymentId: string) => `/payments/${encodeURIComponent(paymentId)}`,
  VERIFY: (paymentId: string) =>
    `/payments/${encodeURIComponent(paymentId)}/verify`,
  ADMIN_LIST: "/payments/admin",
  ADMIN_DETAIL: (paymentId: string) =>
    `/payments/admin/${encodeURIComponent(paymentId)}`,
  ADMIN_REFUNDS: (paymentId: string) =>
    `/payments/admin/${encodeURIComponent(paymentId)}/refunds`,
  ADMIN_RECONCILE: "/payments/admin/reconcile",
} as const;

export const PAYMENT_PROVIDER_VALUES: readonly PaymentProviderCode[] = [
  "RAZORPAY",
  "STRIPE",
  "PAYPAL",
];

export const PAYMENT_PROVIDER_METADATA: Readonly<
  Record<
    PaymentProviderCode,
    { label: string; description: string; shortLabel: string }
  >
> = {
  RAZORPAY: {
    label: "Razorpay",
    shortLabel: "Razorpay",
    description: "Pay securely with UPI, cards, netbanking, or wallets.",
  },
  STRIPE: {
    label: "Stripe",
    shortLabel: "Stripe",
    description: "Pay securely with credit or debit cards worldwide.",
  },
  PAYPAL: {
    label: "PayPal",
    shortLabel: "PayPal",
    description: "Pay securely with your PayPal account or eligible cards.",
  },
};

export const PAYMENT_ATTEMPT_STATUS_VALUES: readonly PaymentAttemptStatus[] = [
  "CREATED",
  "PENDING",
  "AUTHORIZED",
  "CAPTURED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
];

export const TERMINAL_PAYMENT_STATUSES: readonly PaymentAttemptStatus[] = [
  "CAPTURED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
];

export const PAYMENT_ATTEMPT_STATUS_LABELS: Readonly<
  Record<PaymentAttemptStatus, string>
> = {
  CREATED: "Created",
  PENDING: "Pending",
  AUTHORIZED: "Authorized",
  CAPTURED: "Captured",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
};

export const REFUND_STATUS_LABELS: Readonly<Record<RefundStatus, string>> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

export const PAYMENTS_QUERY_KEYS = {
  all: ["payments"] as const,
  providers: ["payments", "providers"] as const,
  byOrder: (orderId: string) => ["payments", "order", orderId] as const,
  detail: (paymentId: string) => ["payments", "detail", paymentId] as const,
  adminAll: ["payments", "admin"] as const,
  adminList: (params: object) => ["payments", "admin", "list", params] as const,
  adminDetail: (paymentId: string) =>
    ["payments", "admin", "detail", paymentId] as const,
  adminRefunds: (paymentId: string) =>
    ["payments", "admin", "refunds", paymentId] as const,
};

export const PAYMENT_MESSAGES = {
  CHECKOUT_TITLE: "Checkout",
  CHECKOUT_SUBTITLE:
    "Review your delivery address, order items, and choose a payment method.",
  SELECT_PROVIDER_REQUIRED: "Please select a payment method to continue.",
  NO_PROVIDERS_AVAILABLE:
    "No payment methods are currently available. Please try again later.",
  CURRENCY_NOT_SUPPORTED:
    "This payment provider does not support your order currency.",
  PAYMENT_CANCELLED: "Payment was cancelled. You can retry whenever you're ready.",
  PAYMENT_FAILED:
    "We could not complete your payment. Your order has not been cancelled — you can try again.",
  VERIFICATION_PENDING:
    "We are confirming your payment with the provider. This usually takes a few seconds.",
  PAYMENT_SUCCESS_TITLE: "Payment confirmed",
  PAYMENT_SUCCESS_DESCRIPTION:
    "Your payment has been verified and your order is confirmed.",
  REFUND_SUCCESS: "Refund initiated successfully.",
  RECONCILE_SUCCESS: "Payment reconciliation completed.",
} as const;
