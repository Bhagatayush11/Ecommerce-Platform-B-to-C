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
  headerValue,
  normalizeCurrency,
} from "./payment.utils";

export interface PayPalConfig {
  clientId: string;
  clientSecret: string;
  webhookId: string;
  mode: "sandbox" | "live";
}

interface PayPalOAuthResponse {
  access_token: string;
  expires_in: number;
}

interface PayPalLink {
  rel: string;
  href: string;
}

interface PayPalCapture {
  id: string;
  status: string;
  amount: {
    value: string;
    currency_code: string;
  };
}

interface PayPalOrderResponse {
  id: string;
  status: string;
  links?: PayPalLink[];
  purchase_units?: Array<{
    reference_id?: string;
    amount?: { value: string; currency_code: string };
    payments?: { captures?: PayPalCapture[] };
  }>;
}

interface PayPalRefundResponse {
  id: string;
  status: string;
  amount?: { value: string; currency_code: string };
}

interface PayPalWebhookBody {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    amount?: { value?: string; currency_code?: string };
    supplementary_data?: {
      related_ids?: {
        order_id?: string;
        capture_id?: string;
      };
    };
  };
}

export class PayPalGateway implements PaymentGateway {
  readonly provider = PAYMENT_PROVIDERS.PAYPAL;
  private readonly baseUrl: string;
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly config: PayPalConfig) {
    this.baseUrl =
      config.mode === "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) {
      return this.cachedToken.value;
    }

    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`,
    ).toString("base64");

    const response = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });

    if (!response.ok) {
      throw new AppError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        PAYMENT_ERROR_MESSAGES.FAILED,
      );
    }

    const data = (await response.json()) as PayPalOAuthResponse;
    this.cachedToken = {
      value: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    return data.access_token;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const token = await this.getAccessToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });

    if (!response.ok) {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        PAYMENT_ERROR_MESSAGES.FAILED,
      );
    }

    return (await response.json()) as T;
  }

  async createPaymentSession(
    input: CreatePaymentSessionInput,
  ): Promise<PaymentSessionResult> {
    const currency = normalizeCurrency(input.currency);
    assertProviderSupportsCurrency(this.provider, currency);

    const order = await this.request<PayPalOrderResponse>(
      "/v2/checkout/orders",
      {
        method: "POST",
        headers: input.idempotencyKey
          ? { "PayPal-Request-Id": input.idempotencyKey }
          : undefined,
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: input.orderId,
              custom_id: input.paymentId,
              description: `Order ${input.orderNumber}`,
              amount: {
                currency_code: currency,
                value: input.amount,
              },
            },
          ],
        }),
      },
    );

    const approvalUrl =
      order.links?.find((link) => link.rel === "approve")?.href ?? null;

    return {
      provider: this.provider,
      providerOrderId: order.id,
      providerPaymentId: null,
      providerSessionId: order.id,
      status: PAYMENT_ATTEMPT_STATUSES.PENDING,
      clientPayload: {
        provider: this.provider,
        orderId: order.id,
        approvalUrl,
        currency,
        amount: input.amount,
      },
    };
  }

  async verifyCheckoutPayment(
    input: VerifyCheckoutPaymentInput,
  ): Promise<VerifiedPaymentResult> {
    const paypalOrderId = input.providerOrderId ?? input.providerSessionId;
    if (!paypalOrderId) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_REFERENCE_MISMATCH);
    }

    const order = await this.request<PayPalOrderResponse>(
      `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`,
    );

    const unit = order.purchase_units?.[0];
    const capture = unit?.payments?.captures?.[0];
    const currency = normalizeCurrency(
      capture?.amount.currency_code ??
        unit?.amount?.currency_code ??
        input.expectedCurrency,
    );
    const amount = capture?.amount.value ?? unit?.amount?.value ?? "0.00";
    const status = this.normalizePaymentStatus(
      capture?.status ?? order.status,
    );

    return {
      verified:
        status === PAYMENT_ATTEMPT_STATUSES.CAPTURED ||
        status === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED,
      providerPaymentId: capture?.id ?? null,
      providerOrderId: order.id,
      amount,
      currency,
      status,
      rawStatus: capture?.status ?? order.status,
    };
  }

  async verifyWebhookSignature(
    input: VerifyWebhookInput,
  ): Promise<NormalizedWebhookEvent> {
    const transmissionId = headerValue(
      input.headers,
      "paypal-transmission-id",
    );
    const transmissionTime = headerValue(
      input.headers,
      "paypal-transmission-time",
    );
    const certUrl = headerValue(input.headers, "paypal-cert-url");
    const authAlgo = headerValue(input.headers, "paypal-auth-algo");
    const transmissionSig = headerValue(
      input.headers,
      "paypal-transmission-sig",
    );

    if (
      !transmissionId ||
      !transmissionTime ||
      !certUrl ||
      !authAlgo ||
      !transmissionSig
    ) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.MISSING_WEBHOOK_SIGNATURE);
    }

    let webhookEvent: PayPalWebhookBody;
    try {
      webhookEvent = JSON.parse(
        input.rawBody.toString("utf8"),
      ) as PayPalWebhookBody;
    } catch {
      throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_WEBHOOK_PAYLOAD);
    }

    const verification = await this.request<{ verification_status: string }>(
      "/v1/notifications/verify-webhook-signature",
      {
        method: "POST",
        body: JSON.stringify({
          auth_algo: authAlgo,
          cert_url: certUrl,
          transmission_id: transmissionId,
          transmission_sig: transmissionSig,
          transmission_time: transmissionTime,
          webhook_id: this.config.webhookId,
          webhook_event: webhookEvent,
        }),
      },
    );

    if (verification.verification_status !== "SUCCESS") {
      throw new AppError(
        HTTP_STATUS.BAD_REQUEST,
        PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
      );
    }

    const eventType = webhookEvent.event_type ?? "unknown";
    const resource = webhookEvent.resource;
    const isRefund = eventType.includes("REFUND");
    const currency = resource?.amount?.currency_code
      ? normalizeCurrency(resource.amount.currency_code)
      : null;

    return {
      provider: this.provider,
      providerEventId: webhookEvent.id ?? `${eventType}:${resource?.id ?? "na"}`,
      eventType,
      providerOrderId:
        resource?.supplementary_data?.related_ids?.order_id ??
        (eventType.startsWith("CHECKOUT.ORDER") ? resource?.id ?? null : null),
      providerPaymentId:
        resource?.supplementary_data?.related_ids?.capture_id ??
        (eventType.startsWith("PAYMENT.CAPTURE") && !isRefund
          ? resource?.id ?? null
          : null),
      providerSessionId:
        resource?.supplementary_data?.related_ids?.order_id ?? null,
      providerRefundId: isRefund ? resource?.id ?? null : null,
      amount: resource?.amount?.value ?? null,
      currency,
      paymentStatus:
        !isRefund && resource?.status
          ? this.normalizePaymentStatus(resource.status)
          : null,
      refundStatus:
        isRefund && resource?.status
          ? this.normalizeRefundStatus(resource.status)
          : null,
      failureCode: null,
      failureReason: null,
      rawStatus: resource?.status ?? null,
      payloadSummary: {
        eventType,
        resourceId: resource?.id ?? null,
        status: resource?.status ?? null,
      },
    };
  }

  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<ProviderPaymentDetails> {
    const orderId = input.providerOrderId ?? input.providerPaymentId;
    const captured = await this.request<PayPalOrderResponse>(
      `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      { method: "POST" },
    );

    const capture = captured.purchase_units?.[0]?.payments?.captures?.[0];
    const currency = normalizeCurrency(
      capture?.amount.currency_code ?? input.currency,
    );
    return {
      providerPaymentId: capture?.id ?? orderId,
      providerOrderId: captured.id,
      amount: capture?.amount.value ?? input.amount,
      currency,
      status: this.normalizePaymentStatus(capture?.status ?? captured.status),
      rawStatus: capture?.status ?? captured.status,
    };
  }

  async fetchPaymentDetails(
    providerPaymentId: string,
    currencyHint?: string,
  ): Promise<ProviderPaymentDetails> {
    const capture = await this.request<PayPalCapture>(
      `/v2/payments/captures/${encodeURIComponent(providerPaymentId)}`,
    );
    const currency = normalizeCurrency(
      capture.amount.currency_code ?? currencyHint ?? "USD",
    );
    return {
      providerPaymentId: capture.id,
      providerOrderId: null,
      amount: capture.amount.value,
      currency,
      status: this.normalizePaymentStatus(capture.status),
      rawStatus: capture.status,
    };
  }

  async initiateRefund(
    input: InitiateRefundInput,
  ): Promise<ProviderRefundResult> {
    const currency = normalizeCurrency(input.currency);
    const refund = await this.request<PayPalRefundResponse>(
      `/v2/payments/captures/${encodeURIComponent(input.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          "PayPal-Request-Id": input.idempotencyKey,
        },
        body: JSON.stringify({
          amount: {
            value: input.amount,
            currency_code: currency,
          },
          ...(input.reason ? { note_to_payer: input.reason.slice(0, 255) } : {}),
        }),
      },
    );

    return {
      providerRefundId: refund.id,
      amount: refund.amount?.value ?? input.amount,
      currency: normalizeCurrency(refund.amount?.currency_code ?? currency),
      status: this.normalizeRefundStatus(refund.status),
      rawStatus: refund.status,
    };
  }

  async fetchRefundDetails(
    providerRefundId: string,
    _providerPaymentId?: string,
    currencyHint?: string,
  ): Promise<ProviderRefundResult> {
    const refund = await this.request<PayPalRefundResponse>(
      `/v2/payments/refunds/${encodeURIComponent(providerRefundId)}`,
    );
    return {
      providerRefundId: refund.id,
      amount: refund.amount?.value ?? "0.00",
      currency: normalizeCurrency(
        refund.amount?.currency_code ?? currencyHint ?? "USD",
      ),
      status: this.normalizeRefundStatus(refund.status),
      rawStatus: refund.status,
    };
  }

  normalizePaymentStatus(rawStatus: string): PaymentAttemptStatusCode {
    switch (rawStatus.toUpperCase()) {
      case "COMPLETED":
        return PAYMENT_ATTEMPT_STATUSES.CAPTURED;
      case "APPROVED":
      case "AUTHORIZED":
        return PAYMENT_ATTEMPT_STATUSES.AUTHORIZED;
      case "CREATED":
        return PAYMENT_ATTEMPT_STATUSES.CREATED;
      case "VOIDED":
      case "CANCELLED":
        return PAYMENT_ATTEMPT_STATUSES.CANCELLED;
      case "DECLINED":
      case "FAILED":
        return PAYMENT_ATTEMPT_STATUSES.FAILED;
      case "REFUNDED":
        return PAYMENT_ATTEMPT_STATUSES.REFUNDED;
      case "PARTIALLY_REFUNDED":
        return PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED;
      default:
        return PAYMENT_ATTEMPT_STATUSES.PENDING;
    }
  }

  normalizeRefundStatus(rawStatus: string): RefundStatusCode {
    switch (rawStatus.toUpperCase()) {
      case "COMPLETED":
        return REFUND_STATUSES.SUCCEEDED;
      case "FAILED":
        return REFUND_STATUSES.FAILED;
      case "CANCELLED":
        return REFUND_STATUSES.CANCELLED;
      case "PENDING":
        return REFUND_STATUSES.PENDING;
      default:
        return REFUND_STATUSES.PROCESSING;
    }
  }
}
