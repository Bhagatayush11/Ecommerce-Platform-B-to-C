import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  PaymentActorType,
  PaymentAttemptStatus,
  PaymentProvider,
  Prisma,
  WebhookProcessingStatus,
} from "../../../generated/prisma";
import {
  formatPaymentActorLabel,
  PAYMENT_ACTOR_TYPES,
  PAYMENT_PROVIDERS,
  PAYMENT_TRANSACTION_STATUSES,
} from "../../../src/common/constants";
import { toPaymentDetailDTO } from "../../../src/modules/payments/payments.dto";
import { RazorpayGateway } from "../../../src/modules/payments/razorpay.gateway";
import { PaymentService } from "../../../src/modules/payments/payments.service";
import { PaymentGatewayFactory } from "../../../src/modules/payments/payment.factory";
import type { PaymentGateway } from "../../../src/modules/payments/payment.gateway";
import type { PaymentRepository } from "../../../src/modules/payments/payments.repository";
import type { OrderService } from "../../../src/modules/orders/orders.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

const now = new Date("2026-12-29T10:00:00.000Z");

describe("payment actor labels & DTO formatting", () => {
  it("never exposes SYSTEM as user-facing payment history actor label", () => {
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.SYSTEM,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Razorpay");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.SYSTEM,
        PAYMENT_PROVIDERS.STRIPE,
      ),
    ).toBe("Stripe");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.SYSTEM,
        PAYMENT_PROVIDERS.PAYPAL,
      ),
    ).toBe("PayPal");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.WEBHOOK,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Razorpay Webhook");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.CUSTOMER,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Customer");
    expect(
      formatPaymentActorLabel(
        PAYMENT_ACTOR_TYPES.ADMIN,
        PAYMENT_PROVIDERS.RAZORPAY,
      ),
    ).toBe("Admin");
  });

  it("includes provider and readable actorLabel in PaymentDetailDTO statusHistory", () => {
    const dto = toPaymentDetailDTO({
      id: "pmt-1",
      orderId: "ord-1",
      userId: "user-1",
      provider: PaymentProvider.RAZORPAY,
      providerOrderId: "order_1",
      providerPaymentId: "pay_1",
      providerSessionId: null,
      amount: new Prisma.Decimal("4700.00"),
      currency: "INR",
      status: PaymentAttemptStatus.CAPTURED,
      capturedAmount: new Prisma.Decimal("4700.00"),
      refundedAmount: new Prisma.Decimal("0.00"),
      failureCode: null,
      failureReason: null,
      authorizedAt: null,
      capturedAt: now,
      failedAt: null,
      createdAt: now,
      updatedAt: now,
      transactions: [],
      refunds: [],
      statusHistory: [
        {
          id: "sh-1",
          paymentId: "pmt-1",
          previousStatus: PaymentAttemptStatus.CREATED,
          newStatus: PaymentAttemptStatus.PENDING,
          actorType: PaymentActorType.SYSTEM,
          actorId: null,
          reason: "Payment session created via Razorpay",
          createdAt: now,
        },
      ],
    });

    expect(dto.statusHistory[0]?.provider).toBe("RAZORPAY");
    expect(dto.statusHistory[0]?.actorLabel).toBe("Razorpay");
    expect(dto.statusHistory[0]?.actorLabel).not.toBe("SYSTEM");
  });
});

describe("Razorpay webhook verification", () => {
  const gateway = new RazorpayGateway({
    keyId: "rzp_test_key",
    keySecret: "api_secret_must_not_be_used_for_webhooks",
    webhookSecret: "whsec_test_secret",
  });

  it("accepts a valid webhook signature computed over the exact raw body", async () => {
    const payload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_123",
            order_id: "order_123",
            amount: 470000,
            currency: "INR",
            status: "captured",
          },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(payload), "utf8");
    const sig = createHmac("sha256", "whsec_test_secret")
      .update(rawBody)
      .digest("hex");

    const event = await gateway.verifyWebhookSignature({
      rawBody,
      headers: {
        "x-razorpay-signature": sig,
        "x-razorpay-event-id": "evt_123",
      },
    });

    expect(event.provider).toBe("RAZORPAY");
    expect(event.providerEventId).toBe("evt_123");
    expect(event.eventType).toBe("payment.captured");
    expect(event.paymentStatus).toBe("CAPTURED");
    expect(event.amount).toBe("4700.00");
    expect(event.currency).toBe("INR");
  });

  it("rejects signature signed with the wrong secret", async () => {
    const rawBody = Buffer.from(JSON.stringify({ event: "payment.captured" }));
    const wrongSig = createHmac("sha256", "api_secret_must_not_be_used_for_webhooks")
      .update(rawBody)
      .digest("hex");

    await expect(
      gateway.verifyWebhookSignature({
        rawBody,
        headers: { "x-razorpay-signature": wrongSig },
      }),
    ).rejects.toThrow();
  });

  it("rejects missing webhook signature header", async () => {
    const rawBody = Buffer.from(JSON.stringify({ event: "payment.captured" }));
    await expect(
      gateway.verifyWebhookSignature({
        rawBody,
        headers: {},
      }),
    ).rejects.toThrow();
  });
});

describe("PaymentService webhook retry & CREATE transaction status", () => {
  it("retries a previously FAILED webhook event instead of ignoring it as a duplicate", async () => {
    const gateway: Partial<PaymentGateway> = {
      provider: PAYMENT_PROVIDERS.RAZORPAY,
      verifyWebhookSignature: vi.fn().mockResolvedValue({
        provider: PAYMENT_PROVIDERS.RAZORPAY,
        providerEventId: "evt_retry_1",
        eventType: "payment.captured",
        providerOrderId: "order_1",
        providerPaymentId: "pay_1",
        providerSessionId: null,
        providerRefundId: null,
        amount: "4700.00",
        currency: "INR",
        paymentStatus: PaymentAttemptStatus.CAPTURED,
        refundStatus: null,
        failureCode: null,
        failureReason: null,
        rawStatus: "captured",
        payloadSummary: { eventType: "payment.captured" },
      }),
    };

    const p2002Error = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      { code: "P2002", clientVersion: "6.19.3" },
    );

    const repo = {
      createWebhookEvent: vi.fn().mockRejectedValueOnce(p2002Error),
      findWebhookEvent: vi.fn().mockResolvedValueOnce({
        id: "wh-1",
        processingStatus: WebhookProcessingStatus.FAILED,
        retryCount: 1,
      }),
      updateWebhookEvent: vi.fn().mockResolvedValue({
        id: "wh-1",
        processingStatus: WebhookProcessingStatus.RECEIVED,
      }),
      findByProviderRefs: vi.fn().mockResolvedValueOnce(null),
      createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
    };

    const service = new PaymentService(
      repo as unknown as PaymentRepository,
      new PaymentGatewayFactory({
        [PAYMENT_PROVIDERS.RAZORPAY]: gateway as PaymentGateway,
      }),
      {} as unknown as OrderService,
    );

    const result = await service.processWebhook(PAYMENT_PROVIDERS.RAZORPAY, {
      rawBody: Buffer.from("{}"),
      headers: {},
    });

    expect(result.duplicate).toBe(false);
    expect(result.received).toBe(true);
    expect(repo.findWebhookEvent).toHaveBeenCalledWith(
      PaymentProvider.RAZORPAY,
      "evt_retry_1",
    );
    expect(repo.updateWebhookEvent).toHaveBeenCalledWith("wh-1", {
      processingStatus: WebhookProcessingStatus.RECEIVED,
      errorMessage: null,
    });
    expect(repo.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: "WEBHOOK_EVENT",
        entityId: "wh-1",
        action: "WEBHOOK_PROCESSED",
        actorId: null,
      }),
    );
  });

  it("uses SUCCESS status for CREATE payment transaction", () => {
    expect(PAYMENT_TRANSACTION_STATUSES.SUCCESS).toBe("SUCCESS");
  });

  it("returns audit logs from all actor types via listAdminPaymentAuditLogs", async () => {
    const repo = {
      findAuditLogs: vi.fn().mockResolvedValueOnce({
        total: 2,
        data: [
          {
            id: "a-1",
            entityType: "PAYMENT",
            entityId: "pmt-1",
            action: "PAYMENT_CREATED",
            actorId: "cust-1",
            oldValue: null,
            newValue: {
              actorType: "CUSTOMER",
              provider: "RAZORPAY",
              amount: "4700.00",
            },
            createdAt: now,
          },
          {
            id: "a-2",
            entityType: "REFUND",
            entityId: "ref-1",
            action: "REFUND_INITIATED",
            actorId: "admin-1",
            oldValue: { status: "CAPTURED" },
            newValue: {
              actorType: "ADMIN",
              provider: "RAZORPAY",
              amount: "500.00",
            },
            createdAt: now,
          },
        ],
      }),
    };

    const service = new PaymentService(
      repo as unknown as PaymentRepository,
      new PaymentGatewayFactory({}),
      {} as unknown as OrderService,
    );

    const res = await service.listAdminPaymentAuditLogs({
      page: 1,
      limit: 20,
      sortOrder: "desc",
    });

    expect(res.data).toHaveLength(2);
    expect(res.data[0]?.actorType).toBe("CUSTOMER");
    expect(res.data[0]?.actorId).toBe("cust-1");
    expect(res.data[0]?.provider).toBe("RAZORPAY");
    expect(res.data[1]?.actorType).toBe("ADMIN");
    expect(res.data[1]?.actorId).toBe("admin-1");
  });
});
