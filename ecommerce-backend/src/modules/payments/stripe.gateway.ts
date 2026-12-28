import Stripe from "stripe";
import {
  HTTP_STATUS,
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  REFUND_STATUSES,
  type PaymentAttemptStatusCode,
  type RefundStatusCode,
} from "../../common/constants";
import { AppError } from "../../common/errors/app-error";
import { badRequest } from "../../common/errors/http-errors";
import type { PaymentGateway } from "./payment.gateway";
import type {
  CapturePaymentInput,
  CreatePaymentSessionInput,
  InitiateRefundInput,
  NormalizedWebhookEvent,
  PaymentSessionResult,
  ProviderPaymentDetails,
  ProviderRefundResult,
  VerifiedPaymentResult,
  VerifyCheckoutPaymentInput,
  VerifyWebhookInput,
} from "./payment.types";
import {
  assertProviderSupportsCurrency,
  decimalToMinorUnits,
  headerValue,
  minorUnitsToDecimal,
  normalizeCurrency,
} from "./payment.utils";

export interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  publishableKey?: string;
}

export class StripeGateway implements PaymentGateway {
  readonly provider = PAYMENT_PROVIDERS.STRIPE;
  private readonly client: Stripe;

  constructor(
    private readonly config: StripeConfig,
    client?: Stripe,
  ) {
    this.client = client ?? new Stripe(config.secretKey);
  }

  async createPaymentSession(
    input: CreatePaymentSessionInput,
  ): Promise<PaymentSessionResult> {
    const currency = normalizeCurrency(input.currency);
    assertProviderSupportsCurrency(this.provider, currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));

    const intent = await this.client.paymentIntents.create(
      {
        amount: minorAmount,
        currency: currency.toLowerCase(),
        automatic_payment_methods: { enabled: true },
        receipt_email: input.customerEmail,
        metadata: {
          paymentId: input.paymentId,
          orderId: input.orderId,
          orderNumber: input.orderNumber,
          userId: input.userId,
          ...(input.metadata ?? {}),
        },
      },
      input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
    );

    return {
      provider: this.provider,
      providerOrderId: intent.id,
      providerPaymentId: intent.id,
      providerSessionId: null,
      status: PAYMENT_ATTEMPT_STATUSES.PENDING,
      clientPayload: {
        provider: this.provider,
        paymentIntentId: intent.id,
        clientSecret: intent.client_secret,
        publishableKey: this.config.publishableKey ?? null,
        amount: minorAmount,
        currency,
      },
    };
  }

  async verifyCheckoutPayment(
    input: VerifyCheckoutPaymentInput,
  ): Promise<VerifiedPaymentResult> {
    const paymentIntentId = input.providerPaymentId ?? input.providerOrderId;
    if (!paymentIntentId) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_REFERENCE_MISMATCH);
    }

    const details = await this.fetchPaymentDetails(
      paymentIntentId,
      input.expectedCurrency,
    );

    return {
      verified:
        details.status === PAYMENT_ATTEMPT_STATUSES.CAPTURED ||
        details.status === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED,
      providerPaymentId: details.providerPaymentId,
      providerOrderId: details.providerOrderId,
      amount: details.amount,
      currency: details.currency,
      status: details.status,
      rawStatus: details.rawStatus,
      failureCode: details.failureCode ?? null,
      failureReason: details.failureReason ?? null,
    };
  }

  async verifyWebhookSignature(
    input: VerifyWebhookInput,
  ): Promise<NormalizedWebhookEvent> {
    const signature = headerValue(input.headers, "stripe-signature");
    if (!signature) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.MISSING_WEBHOOK_SIGNATURE);
    }

    let event: Stripe.Event;
    try {
      event = this.client.webhooks.constructEvent(
        input.rawBody,
        signature,
        this.config.webhookSecret,
      );
    } catch {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
      );
    }

    if (event.type.startsWith("refund.") || event.type === "charge.refunded") {
      const obj = event.data.object as Stripe.Refund | Stripe.Charge;
      const isRefund = obj.object === "refund";
      const currency = normalizeCurrency(obj.currency);
      const amount = minorUnitsToDecimal(
        isRefund ? obj.amount : obj.amount_refunded,
        currency,
      );
      const paymentIntent =
        typeof obj.payment_intent === "string"
          ? obj.payment_intent
          : obj.payment_intent?.id ?? null;

      return {
        provider: this.provider,
        providerEventId: event.id,
        eventType: event.type,
        providerOrderId: paymentIntent,
        providerPaymentId: paymentIntent,
        providerSessionId: null,
        providerRefundId: isRefund ? obj.id : null,
        amount,
        currency,
        paymentStatus: isRefund
          ? null
          : obj.refunded
            ? PAYMENT_ATTEMPT_STATUSES.REFUNDED
            : PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED,
        refundStatus: isRefund
          ? this.normalizeRefundStatus(obj.status ?? "pending")
          : REFUND_STATUSES.SUCCEEDED,
        failureCode: null,
        failureReason: isRefund ? obj.failure_reason ?? null : null,
        rawStatus: isRefund ? obj.status ?? null : obj.status,
        payloadSummary: {
          eventType: event.type,
          paymentIntentId: paymentIntent,
          refundId: isRefund ? obj.id : null,
          status: isRefund ? obj.status ?? null : obj.status,
        },
      };
    }

    const intent = event.data.object as Stripe.PaymentIntent;
    const currency = normalizeCurrency(intent.currency ?? "USD");
    const amount =
      typeof intent.amount === "number"
        ? minorUnitsToDecimal(intent.amount, currency)
        : null;

    return {
      provider: this.provider,
      providerEventId: event.id,
      eventType: event.type,
      providerOrderId: intent.id ?? null,
      providerPaymentId: intent.id ?? null,
      providerSessionId: null,
      providerRefundId: null,
      amount,
      currency,
      paymentStatus: intent.status
        ? this.normalizePaymentStatus(intent.status)
        : null,
      refundStatus: null,
      failureCode: intent.last_payment_error?.code ?? null,
      failureReason: intent.last_payment_error?.message ?? null,
      rawStatus: intent.status ?? null,
      payloadSummary: {
        eventType: event.type,
        paymentIntentId: intent.id ?? null,
        status: intent.status ?? null,
      },
    };
  }

  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<ProviderPaymentDetails> {
    const currency = normalizeCurrency(input.currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));
    const intent = await this.client.paymentIntents.capture(
      input.providerPaymentId,
      { amount_to_capture: minorAmount },
    );
    const resolvedCurrency = normalizeCurrency(intent.currency);
    return {
      providerPaymentId: intent.id,
      providerOrderId: intent.id,
      amount: minorUnitsToDecimal(intent.amount, resolvedCurrency),
      currency: resolvedCurrency,
      status: this.normalizePaymentStatus(intent.status),
      rawStatus: intent.status,
      failureCode: intent.last_payment_error?.code ?? null,
      failureReason: intent.last_payment_error?.message ?? null,
    };
  }

  async fetchPaymentDetails(
    providerPaymentId: string,
    currencyHint?: string,
  ): Promise<ProviderPaymentDetails> {
    const intent = await this.client.paymentIntents.retrieve(providerPaymentId);
    const currency = normalizeCurrency(intent.currency ?? currencyHint ?? "USD");
    return {
      providerPaymentId: intent.id,
      providerOrderId: intent.id,
      amount: minorUnitsToDecimal(intent.amount, currency),
      currency,
      status: this.normalizePaymentStatus(intent.status),
      rawStatus: intent.status,
      failureCode: intent.last_payment_error?.code ?? null,
      failureReason: intent.last_payment_error?.message ?? null,
    };
  }

  async initiateRefund(
    input: InitiateRefundInput,
  ): Promise<ProviderRefundResult> {
    const currency = normalizeCurrency(input.currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));

    const refund = await this.client.refunds.create(
      {
        payment_intent: input.providerPaymentId,
        amount: minorAmount,
        metadata: {
          refundId: input.refundId,
          paymentId: input.paymentId,
          ...(input.reason ? { reason: input.reason } : {}),
        },
      },
      { idempotencyKey: input.idempotencyKey },
    );

    const resolvedCurrency = normalizeCurrency(refund.currency);
    return {
      providerRefundId: refund.id,
      amount: minorUnitsToDecimal(refund.amount, resolvedCurrency),
      currency: resolvedCurrency,
      status: this.normalizeRefundStatus(refund.status ?? "pending"),
      rawStatus: refund.status ?? "pending",
      failureReason: refund.failure_reason ?? null,
    };
  }

  async fetchRefundDetails(
    providerRefundId: string,
    _providerPaymentId?: string,
    currencyHint?: string,
  ): Promise<ProviderRefundResult> {
    const refund = await this.client.refunds.retrieve(providerRefundId);
    const currency = normalizeCurrency(refund.currency ?? currencyHint ?? "USD");
    return {
      providerRefundId: refund.id,
      amount: minorUnitsToDecimal(refund.amount, currency),
      currency,
      status: this.normalizeRefundStatus(refund.status ?? "pending"),
      rawStatus: refund.status ?? "pending",
      failureReason: refund.failure_reason ?? null,
    };
  }

  normalizePaymentStatus(rawStatus: string): PaymentAttemptStatusCode {
    switch (rawStatus.toLowerCase()) {
      case "succeeded":
        return PAYMENT_ATTEMPT_STATUSES.CAPTURED;
      case "requires_capture":
        return PAYMENT_ATTEMPT_STATUSES.AUTHORIZED;
      case "canceled":
        return PAYMENT_ATTEMPT_STATUSES.CANCELLED;
      case "requires_payment_method":
      case "requires_confirmation":
      case "requires_action":
      case "processing":
        return PAYMENT_ATTEMPT_STATUSES.PENDING;
      default:
        return PAYMENT_ATTEMPT_STATUSES.FAILED;
    }
  }

  normalizeRefundStatus(rawStatus: string): RefundStatusCode {
    switch (rawStatus.toLowerCase()) {
      case "succeeded":
        return REFUND_STATUSES.SUCCEEDED;
      case "failed":
        return REFUND_STATUSES.FAILED;
      case "canceled":
        return REFUND_STATUSES.CANCELLED;
      case "requires_action":
        return REFUND_STATUSES.PENDING;
      default:
        return REFUND_STATUSES.PROCESSING;
    }
  }
}
