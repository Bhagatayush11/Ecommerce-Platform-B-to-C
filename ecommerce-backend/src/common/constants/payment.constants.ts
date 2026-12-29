export const PAYMENT_PROVIDERS = {
  RAZORPAY: "RAZORPAY",
  STRIPE: "STRIPE",
  PAYPAL: "PAYPAL",
} as const;

export type PaymentProviderCode =
  (typeof PAYMENT_PROVIDERS)[keyof typeof PAYMENT_PROVIDERS];

export const PAYMENT_PROVIDER_VALUES: readonly PaymentProviderCode[] = [
  PAYMENT_PROVIDERS.RAZORPAY,
  PAYMENT_PROVIDERS.STRIPE,
  PAYMENT_PROVIDERS.PAYPAL,
];

export const PAYMENT_PROVIDER_LABELS: Readonly<
  Record<PaymentProviderCode, string>
> = {
  [PAYMENT_PROVIDERS.RAZORPAY]: "Razorpay",
  [PAYMENT_PROVIDERS.STRIPE]: "Stripe",
  [PAYMENT_PROVIDERS.PAYPAL]: "PayPal",
};

export const PAYMENT_TRANSACTION_STATUSES = {
  SUCCESS: "SUCCESS",
  PENDING: "PENDING",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;

export type PaymentTransactionStatusCode =
  (typeof PAYMENT_TRANSACTION_STATUSES)[keyof typeof PAYMENT_TRANSACTION_STATUSES];

export const PAYMENT_ATTEMPT_STATUSES = {
  CREATED: "CREATED",
  PENDING: "PENDING",
  AUTHORIZED: "AUTHORIZED",
  CAPTURED: "CAPTURED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
  REFUNDED: "REFUNDED",
  PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
} as const;

export type PaymentAttemptStatusCode =
  (typeof PAYMENT_ATTEMPT_STATUSES)[keyof typeof PAYMENT_ATTEMPT_STATUSES];

export const PAYMENT_STATUS_TRANSITIONS: Readonly<
  Record<PaymentAttemptStatusCode, readonly PaymentAttemptStatusCode[]>
> = {
  [PAYMENT_ATTEMPT_STATUSES.CREATED]: [
    PAYMENT_ATTEMPT_STATUSES.PENDING,
    PAYMENT_ATTEMPT_STATUSES.AUTHORIZED,
    PAYMENT_ATTEMPT_STATUSES.CAPTURED,
    PAYMENT_ATTEMPT_STATUSES.FAILED,
    PAYMENT_ATTEMPT_STATUSES.CANCELLED,
  ],
  [PAYMENT_ATTEMPT_STATUSES.PENDING]: [
    PAYMENT_ATTEMPT_STATUSES.AUTHORIZED,
    PAYMENT_ATTEMPT_STATUSES.CAPTURED,
    PAYMENT_ATTEMPT_STATUSES.FAILED,
    PAYMENT_ATTEMPT_STATUSES.CANCELLED,
  ],
  [PAYMENT_ATTEMPT_STATUSES.AUTHORIZED]: [
    PAYMENT_ATTEMPT_STATUSES.CAPTURED,
    PAYMENT_ATTEMPT_STATUSES.FAILED,
    PAYMENT_ATTEMPT_STATUSES.CANCELLED,
  ],
  [PAYMENT_ATTEMPT_STATUSES.CAPTURED]: [
    PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED,
    PAYMENT_ATTEMPT_STATUSES.REFUNDED,
  ],
  [PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED]: [
    PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED,
    PAYMENT_ATTEMPT_STATUSES.REFUNDED,
  ],
  [PAYMENT_ATTEMPT_STATUSES.REFUNDED]: [],
  [PAYMENT_ATTEMPT_STATUSES.FAILED]: [],
  [PAYMENT_ATTEMPT_STATUSES.CANCELLED]: [],
};

export const REFUND_STATUSES = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  SUCCEEDED: "SUCCEEDED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;

export type RefundStatusCode =
  (typeof REFUND_STATUSES)[keyof typeof REFUND_STATUSES];

export const PAYMENT_ACTOR_TYPES = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
  PROVIDER: "PROVIDER",
  SYSTEM: "SYSTEM",
  WEBHOOK: "WEBHOOK",
} as const;

export type PaymentActorTypeCode =
  (typeof PAYMENT_ACTOR_TYPES)[keyof typeof PAYMENT_ACTOR_TYPES];

/**
 * Formats a user-facing actor label for payment status history.
 * Never exposes internal "SYSTEM" to end users; maps provider-originated events
 * to the readable provider name (e.g. "Razorpay", "Stripe", "PayPal").
 */
export function formatPaymentActorLabel(
  actorType: PaymentActorTypeCode,
  provider: PaymentProviderCode,
): string {
  const providerLabel = PAYMENT_PROVIDER_LABELS[provider] ?? provider;
  switch (actorType) {
    case PAYMENT_ACTOR_TYPES.CUSTOMER:
      return "Customer";
    case PAYMENT_ACTOR_TYPES.ADMIN:
      return "Admin";
    case PAYMENT_ACTOR_TYPES.WEBHOOK:
      return `${providerLabel} Webhook`;
    case PAYMENT_ACTOR_TYPES.PROVIDER:
    case PAYMENT_ACTOR_TYPES.SYSTEM:
    default:
      return providerLabel;
  }
}

export const PAYMENT_AUDIT_ENTITY_TYPES = {
  PAYMENT: "PAYMENT",
  REFUND: "REFUND",
  WEBHOOK_EVENT: "WEBHOOK_EVENT",
} as const;

export type PaymentAuditEntityType =
  (typeof PAYMENT_AUDIT_ENTITY_TYPES)[keyof typeof PAYMENT_AUDIT_ENTITY_TYPES];

export const PAYMENT_AUDIT_ACTIONS = {
  REFUND_INITIATED: "REFUND_INITIATED",
  REFUND_SUCCEEDED: "REFUND_SUCCEEDED",
  REFUND_FAILED: "REFUND_FAILED",
  PAYMENT_MANUALLY_REVIEWED: "PAYMENT_MANUALLY_REVIEWED",
  PAYMENT_RECONCILED: "PAYMENT_RECONCILED",
  AUTO_REFUND_TRIGGERED: "AUTO_REFUND_TRIGGERED",
} as const;

export type PaymentAuditAction =
  (typeof PAYMENT_AUDIT_ACTIONS)[keyof typeof PAYMENT_AUDIT_ACTIONS];

export const PAYMENT_CONSTANTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  REASON_MAX_LENGTH: 500,
  IDEMPOTENCY_KEY_MAX_LENGTH: 100,
  DEFAULT_STALE_PENDING_MINUTES: 30,
  DEFAULT_RECONCILIATION_MAX_RETRIES: 5,
  DEFAULT_RECONCILIATION_BATCH_SIZE: 50,
  MAX_RECONCILIATION_BATCH_SIZE: 200,
} as const;

/**
 * ISO-4217 decimal precision (minor unit exponent) for supported currencies.
 * Never assume every currency has 2 decimal places (e.g. JPY has 0, BHD has 3).
 */
export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AUD: 2,
  CAD: 2,
  SGD: 2,
  JPY: 0,
  KRW: 0,
  BHD: 3,
  KWD: 3,
  OMR: 3,
};

export const PROVIDER_SUPPORTED_CURRENCIES: Readonly<
  Record<PaymentProviderCode, readonly string[]>
> = {
  [PAYMENT_PROVIDERS.RAZORPAY]: ["INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD"],
  [PAYMENT_PROVIDERS.STRIPE]: [
    "INR",
    "USD",
    "EUR",
    "GBP",
    "AUD",
    "CAD",
    "SGD",
    "JPY",
    "KRW",
  ],
  [PAYMENT_PROVIDERS.PAYPAL]: [
    "USD",
    "EUR",
    "GBP",
    "AUD",
    "CAD",
    "SGD",
    "JPY",
  ],
};
