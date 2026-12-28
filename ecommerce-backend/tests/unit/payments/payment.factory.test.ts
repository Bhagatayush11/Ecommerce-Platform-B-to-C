import { createHmac } from "node:crypto";
import type Razorpay from "razorpay";
import { describe, expect, it, vi } from "vitest";
import {
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  type PaymentProviderCode,
} from "../../../src/common/constants";
import { PaymentGatewayFactory } from "../../../src/modules/payments/payment.factory";
import type { PaymentGateway } from "../../../src/modules/payments/payment.gateway";
import { RazorpayGateway } from "../../../src/modules/payments/razorpay.gateway";

describe("PaymentGatewayFactory", () => {
  it("selects registered provider and rejects unconfigured/invalid providers", () => {
    const fakeGateway = {
      provider: PAYMENT_PROVIDERS.RAZORPAY,
    } as unknown as PaymentGateway;

    const factory = new PaymentGatewayFactory({
      [PAYMENT_PROVIDERS.RAZORPAY]: fakeGateway,
    });

    expect(factory.getGateway(PAYMENT_PROVIDERS.RAZORPAY)).toBe(fakeGateway);
    expect(factory.isConfigured(PAYMENT_PROVIDERS.RAZORPAY)).toBe(true);
    expect(factory.isConfigured(PAYMENT_PROVIDERS.STRIPE)).toBe(false);

    expect(() => factory.getGateway(PAYMENT_PROVIDERS.STRIPE)).toThrowError(
      expect.objectContaining({
        statusCode: 503,
        message: PAYMENT_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
      }),
    );

    expect(() =>
      factory.getGateway("UNKNOWN" as PaymentProviderCode),
    ).toThrowError(
      expect.objectContaining({
        statusCode: 400,
        message: PAYMENT_ERROR_MESSAGES.PROVIDER_NOT_SUPPORTED,
      }),
    );
  });
});

describe("RazorpayGateway signature verification", () => {
  const keySecret = "test_rzp_key_secret_12345";
  const webhookSecret = "test_rzp_webhook_secret_67890";

  function makeRazorpayMock() {
    return {
      orders: { create: vi.fn() },
      payments: {
        fetch: vi.fn().mockResolvedValue({
          id: "pay_123",
          order_id: "order_123",
          amount: 25000,
          currency: "INR",
          status: "captured",
        }),
        capture: vi.fn(),
        refund: vi.fn(),
        fetchRefund: vi.fn(),
      },
      refunds: { fetch: vi.fn() },
    } as unknown as Razorpay;
  }

  it("verifies valid Razorpay checkout signature and rejects invalid signature", async () => {
    const gateway = new RazorpayGateway(
      { keyId: "rzp_test_key", keySecret, webhookSecret },
      makeRazorpayMock(),
    );

    const validSig = createHmac("sha256", keySecret)
      .update("order_123|pay_123")
      .digest("hex");

    const ok = await gateway.verifyCheckoutPayment({
      paymentId: "pmt-1",
      orderId: "ord-1",
      expectedAmount: "250.00",
      expectedCurrency: "INR",
      providerOrderId: "order_123",
      providerPaymentId: "pay_123",
      signature: validSig,
    });
    expect(ok.verified).toBe(true);
    expect(ok.amount).toBe("250.00");

    await expect(
      gateway.verifyCheckoutPayment({
        paymentId: "pmt-1",
        orderId: "ord-1",
        expectedAmount: "250.00",
        expectedCurrency: "INR",
        providerOrderId: "order_123",
        providerPaymentId: "pay_123",
        signature: "bad_signature",
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
    });
  });

  it("verifies Razorpay webhook HMAC using exact raw body", async () => {
    const gateway = new RazorpayGateway(
      { keyId: "rzp_test_key", keySecret, webhookSecret },
      makeRazorpayMock(),
    );

    const rawBody = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_123",
              order_id: "order_123",
              amount: 25000,
              currency: "INR",
              status: "captured",
            },
          },
        },
      }),
    );
    const sig = createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const normalized = await gateway.verifyWebhookSignature({
      rawBody,
      headers: {
        "x-razorpay-signature": sig,
        "x-razorpay-event-id": "evt_rzp_1",
      },
    });
    expect(normalized.providerEventId).toBe("evt_rzp_1");
    expect(normalized.amount).toBe("250.00");
    expect(normalized.paymentStatus).toBe("CAPTURED");

    await expect(
      gateway.verifyWebhookSignature({
        rawBody,
        headers: { "x-razorpay-signature": "invalid" },
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: PAYMENT_ERROR_MESSAGES.INVALID_SIGNATURE,
    });
  });
});
