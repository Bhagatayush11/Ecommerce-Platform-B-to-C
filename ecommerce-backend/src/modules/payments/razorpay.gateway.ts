import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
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

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

interface RazorpayWebhookPayload {
  entity?: string;
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        error_code?: string | null;
        error_description?: string | null;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
  };
}

function safeHexEqual(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(actual, "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

export class RazorpayGateway implements PaymentGateway {
  readonly provider = PAYMENT_PROVIDERS.RAZORPAY;
  private readonly client: Razorpay;

  constructor(
    private readonly config: RazorpayConfig,
    client?: Razorpay,
  ) {
    this.client =
      client ??
      new Razorpay({
        key_id: config.keyId,
        key_secret: config.keySecret,
      });
  }

  async createPaymentSession(
    input: CreatePaymentSessionInput,
  ): Promise<PaymentSessionResult> {
    const currency = normalizeCurrency(input.currency);
    assertProviderSupportsCurrency(this.provider, currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));

    const order = await this.client.orders.create({
      amount: minorAmount,
      currency,
      receipt: input.paymentId,
      notes: {
        paymentId: input.paymentId,
        orderId: input.orderId,
        orderNumber: input.orderNumber,
        userId: input.userId,
        ...(input.metadata ?? {}),
      },
    });

    return {
      provider: this.provider,
      providerOrderId: order.id,
      providerPaymentId: null,
      providerSessionId: null,
      status: PAYMENT_ATTEMPT_STATUSES.PENDING,
      clientPayload: {
        provider: this.provider,
        keyId: this.config.keyId,
        orderId: order.id,
        amount: minorAmount,
        currency,
      },
    };
  }

  async verifyCheckoutPayment(
    input: VerifyCheckoutPaymentInput,
  ): Promise<VerifiedPaymentResult> {
    if (!input.providerOrderId || !input.providerPaymentId || !input.signature) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE);
    }

    const expectedSignature = createHmac("sha256", this.config.keySecret)
      .update(`${input.providerOrderId}|${input.providerPaymentId}`)
      .digest("hex");

    if (!safeHexEqual(expectedSignature, input.signature)) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
      );
    }

    const details = await this.fetchPaymentDetails(
      input.providerPaymentId,
      input.expectedCurrency,
    );

    if (
      details.providerOrderId &&
      details.providerOrderId !== input.providerOrderId
    ) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_REFERENCE_MISMATCH);
    }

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
    const signature = headerValue(input.headers, "x-razorpay-signature");
    if (!signature) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.MISSING_WEBHOOK_SIGNATURE);
    }

    const expectedSignature = createHmac("sha256", this.config.webhookSecret)
      .update(input.rawBody)
      .digest("hex");

    if (!safeHexEqual(expectedSignature, signature)) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
      );
    }

    let parsed: RazorpayWebhookPayload;
    try {
      parsed = JSON.parse(input.rawBody.toString("utf8")) as RazorpayWebhookPayload;
    } catch {
      throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_WEBHOOK_PAYLOAD);
    }

    const eventType = parsed.event ?? "unknown";
    const eventIdHeader = headerValue(input.headers, "x-razorpay-event-id");
    const paymentEntity = parsed.payload?.payment?.entity;
    const refundEntity = parsed.payload?.refund?.entity;

    const currency = paymentEntity?.currency
      ? normalizeCurrency(paymentEntity.currency)
      : refundEntity?.currency
        ? normalizeCurrency(refundEntity.currency)
        : null;

    const rawAmount = refundEntity?.amount ?? paymentEntity?.amount;
    const amount =
      rawAmount !== undefined && currency
        ? minorUnitsToDecimal(rawAmount, currency)
        : null;

    const fallbackEventId = `${eventType}:${refundEntity?.id ?? paymentEntity?.id ?? "na"}:${refundEntity?.status ?? paymentEntity?.status ?? "na"}`;

    return {
      provider: this.provider,
      providerEventId: eventIdHeader ?? fallbackEventId,
      eventType,
      providerOrderId: paymentEntity?.order_id ?? null,
      providerPaymentId: refundEntity?.payment_id ?? paymentEntity?.id ?? null,
      providerSessionId: null,
      providerRefundId: refundEntity?.id ?? null,
      amount,
      currency,
      paymentStatus:
        refundEntity
          ? null
          : paymentEntity?.status
            ? this.normalizePaymentStatus(paymentEntity.status)
            : null,
      refundStatus: refundEntity?.status
        ? this.normalizeRefundStatus(refundEntity.status)
        : null,
      failureCode: paymentEntity?.error_code ?? null,
      failureReason: paymentEntity?.error_description ?? null,
      rawStatus: refundEntity?.status ?? paymentEntity?.status ?? null,
      payloadSummary: {
        eventType,
        paymentId: paymentEntity?.id ?? refundEntity?.payment_id ?? null,
        orderId: paymentEntity?.order_id ?? null,
        refundId: refundEntity?.id ?? null,
        status: refundEntity?.status ?? paymentEntity?.status ?? null,
      },
    };
  }

  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<ProviderPaymentDetails> {
    const currency = normalizeCurrency(input.currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));
    const payment = await this.client.payments.capture(
      input.providerPaymentId,
      minorAmount,
      currency,
    );
    const resolvedCurrency = normalizeCurrency(payment.currency ?? currency);
    return {
      providerPaymentId: payment.id,
      providerOrderId: payment.order_id ?? null,
      amount: minorUnitsToDecimal(Number(payment.amount), resolvedCurrency),
      currency: resolvedCurrency,
      status: this.normalizePaymentStatus(payment.status),
      rawStatus: payment.status,
      failureCode: payment.error_code ?? null,
      failureReason: payment.error_description ?? null,
    };
  }

  async fetchPaymentDetails(
    providerPaymentId: string,
    currencyHint?: string,
  ): Promise<ProviderPaymentDetails> {
    const payment = await this.client.payments.fetch(providerPaymentId);
    const currency = normalizeCurrency(
      payment.currency ?? currencyHint ?? "INR",
    );
    return {
      providerPaymentId: payment.id,
      providerOrderId: payment.order_id ?? null,
      amount: minorUnitsToDecimal(Number(payment.amount), currency),
      currency,
      status: this.normalizePaymentStatus(payment.status),
      rawStatus: payment.status,
      failureCode: payment.error_code ?? null,
      failureReason: payment.error_description ?? null,
    };
  }

  async initiateRefund(
    input: InitiateRefundInput,
  ): Promise<ProviderRefundResult> {
    const currency = normalizeCurrency(input.currency);
    const minorAmount = Number(decimalToMinorUnits(input.amount, currency));

    const refund = await this.client.payments.refund(input.providerPaymentId, {
      amount: minorAmount,
      notes: {
        refundId: input.refundId,
        paymentId: input.paymentId,
        idempotencyKey: input.idempotencyKey,
        ...(input.reason ? { reason: input.reason } : {}),
      },
    });

    const refundCurrency = normalizeCurrency(refund.currency ?? currency);
    return {
      providerRefundId: refund.id,
      amount: minorUnitsToDecimal(Number(refund.amount), refundCurrency),
      currency: refundCurrency,
      status: this.normalizeRefundStatus(refund.status ?? "pending"),
      rawStatus: refund.status ?? "pending",
    };
  }

  async fetchRefundDetails(
    providerRefundId: string,
    providerPaymentId?: string,
    currencyHint?: string,
  ): Promise<ProviderRefundResult> {
    const refund = providerPaymentId
      ? await this.client.payments.fetchRefund(
          providerPaymentId,
          providerRefundId,
        )
      : await this.client.refunds.fetch(providerRefundId);

    const currency = normalizeCurrency(refund.currency ?? currencyHint ?? "INR");
    return {
      providerRefundId: refund.id,
      amount: minorUnitsToDecimal(Number(refund.amount), currency),
      currency,
      status: this.normalizeRefundStatus(refund.status ?? "pending"),
      rawStatus: refund.status ?? "pending",
    };
  }

  normalizePaymentStatus(rawStatus: string): PaymentAttemptStatusCode {
    switch (rawStatus.toLowerCase()) {
      case "created":
        return PAYMENT_ATTEMPT_STATUSES.CREATED;
      case "authorized":
        return PAYMENT_ATTEMPT_STATUSES.AUTHORIZED;
      case "captured":
        return PAYMENT_ATTEMPT_STATUSES.CAPTURED;
      case "refunded":
        return PAYMENT_ATTEMPT_STATUSES.REFUNDED;
      case "failed":
        return PAYMENT_ATTEMPT_STATUSES.FAILED;
      default:
        return PAYMENT_ATTEMPT_STATUSES.PENDING;
    }
  }

  normalizeRefundStatus(rawStatus: string): RefundStatusCode {
    switch (rawStatus.toLowerCase()) {
      case "processed":
        return REFUND_STATUSES.SUCCEEDED;
      case "failed":
        return REFUND_STATUSES.FAILED;
      case "pending":
        return REFUND_STATUSES.PENDING;
      default:
        return REFUND_STATUSES.PROCESSING;
    }
  }
}
