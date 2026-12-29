import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PaymentActorType,
  PaymentAttemptStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from "../../../generated/prisma";
import {
  ORDER_STATUS_CODES,
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  REFUND_STATUSES,
} from "../../../src/common/constants";
import { OrderService } from "../../../src/modules/orders/orders.service";
import { PaymentGatewayFactory } from "../../../src/modules/payments/payment.factory";
import type { PaymentGateway } from "../../../src/modules/payments/payment.gateway";
import { PaymentRepository } from "../../../src/modules/payments/payments.repository";
import { PaymentService } from "../../../src/modules/payments/payments.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

const now = new Date("2026-12-28T00:00:00.000Z");

function makePaymentRecord(
  overrides: Partial<{
    id: string;
    orderId: string;
    userId: string;
    status: PaymentAttemptStatus;
    amount: string;
    capturedAmount: string;
    currency: string;
    provider: PaymentProvider;
    providerOrderId: string | null;
    providerPaymentId: string | null;
  }> = {},
) {
  return {
    id: overrides.id ?? "pmt-1",
    orderId: overrides.orderId ?? "ord-1",
    userId: overrides.userId ?? "user-1",
    provider: overrides.provider ?? PaymentProvider.RAZORPAY,
    providerOrderId: overrides.providerOrderId ?? "rzp_ord_1",
    providerPaymentId: overrides.providerPaymentId ?? "rzp_pay_1",
    providerSessionId: null,
    amount: new Prisma.Decimal(overrides.amount ?? "500.00"),
    currency: overrides.currency ?? "INR",
    status: overrides.status ?? PaymentAttemptStatus.PENDING,
    capturedAmount: new Prisma.Decimal(overrides.capturedAmount ?? "0.00"),
    refundedAmount: new Prisma.Decimal("0.00"),
    failureCode: null,
    failureReason: null,
    authorizedAt: null,
    capturedAt: null,
    failedAt: null,
    createdAt: now,
    updatedAt: now,
    transactions: [],
    refunds: [],
    statusHistory: [],
  };
}

describe("PaymentService", () => {
  let repo: Record<string, ReturnType<typeof vi.fn>>;
  let orderService: Record<string, ReturnType<typeof vi.fn>>;
  let gateway: {
    provider: typeof PAYMENT_PROVIDERS.RAZORPAY;
    createPaymentSession: ReturnType<typeof vi.fn>;
    verifyCheckoutPayment: ReturnType<typeof vi.fn>;
    verifyWebhookSignature: ReturnType<typeof vi.fn>;
    fetchPaymentDetails: ReturnType<typeof vi.fn>;
    initiateRefund: ReturnType<typeof vi.fn>;
    fetchRefundDetails: ReturnType<typeof vi.fn>;
  };
  let factory: PaymentGatewayFactory;
  let service: PaymentService;
  const mockTx = {
    refund: {
      aggregate: vi.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    vi.clearAllMocks();
    repo = {
      runInTransaction: vi.fn((fn: (tx: Prisma.TransactionClient) => unknown) =>
        fn(mockTx),
      ),
      lockPaymentRow: vi.fn(),
      findOrderForPayment: vi.fn(),
      findByIdempotencyKey: vi.fn().mockResolvedValue(null),
      createPayment: vi.fn(),
      attachProviderReferences: vi.fn(),
      updateStatusConditional: vi.fn().mockResolvedValue(1),
      createStatusHistory: vi.fn().mockResolvedValue({}),
      createTransaction: vi.fn().mockResolvedValue({}),
      findById: vi.fn(),
      findByIdForUser: vi.fn(),
      findByOrder: vi.fn().mockResolvedValue([]),
      findByProviderRefs: vi.fn(),
      findRefundByIdempotencyKey: vi.fn().mockResolvedValue(null),
      findRefundByProviderId: vi.fn(),
      createRefund: vi.fn(),
      updateRefund: vi.fn(),
      sumReservedOrSucceededRefunds: vi
        .fn()
        .mockResolvedValue({ _sum: { amount: null } }),
      createWebhookEvent: vi.fn(),
      findWebhookEvent: vi.fn().mockResolvedValue(null),
      updateWebhookEvent: vi.fn(),
      createAuditLog: vi.fn().mockResolvedValue({ id: "paudit-1" }),
      findStalePendingPayments: vi.fn().mockResolvedValue([]),
      findPendingRefunds: vi.fn().mockResolvedValue([]),
      findFailedWebhookEvents: vi.fn().mockResolvedValue([]),
    };
    orderService = {
      syncPaymentStatus: vi.fn().mockResolvedValue({}),
      changeStatus: vi.fn().mockResolvedValue({}),
    };
    gateway = {
      provider: PAYMENT_PROVIDERS.RAZORPAY,
      createPaymentSession: vi.fn(),
      verifyCheckoutPayment: vi.fn(),
      verifyWebhookSignature: vi.fn(),
      fetchPaymentDetails: vi.fn(),
      initiateRefund: vi.fn(),
      fetchRefundDetails: vi.fn(),
    };
    factory = new PaymentGatewayFactory({
      [PAYMENT_PROVIDERS.RAZORPAY]: gateway as unknown as PaymentGateway,
    });
    service = new PaymentService(
      repo as unknown as PaymentRepository,
      factory,
      orderService as unknown as OrderService,
    );
  });

  it("creates payment using database order amount and rejects already-paid order", async () => {
    repo.findOrderForPayment.mockResolvedValueOnce({
      id: "ord-1",
      orderNumber: "ORD-1",
      userId: "user-1",
      status: ORDER_STATUS_CODES.PENDING,
      paymentStatus: PaymentStatus.PENDING,
      totalAmount: new Prisma.Decimal("500.00"),
      currency: "INR",
      paidAt: null,
      user: { email: "u@test.com", firstName: "Test", lastName: "User" },
    });
    repo.createPayment.mockResolvedValueOnce(
      makePaymentRecord({ status: PaymentAttemptStatus.CREATED }),
    );
    gateway.createPaymentSession.mockResolvedValueOnce({
      provider: PAYMENT_PROVIDERS.RAZORPAY,
      providerOrderId: "rzp_ord_1",
      providerPaymentId: null,
      providerSessionId: null,
      status: PAYMENT_ATTEMPT_STATUSES.PENDING,
      clientPayload: { orderId: "rzp_ord_1", amount: 50000, currency: "INR" },
    });
    repo.findById.mockResolvedValueOnce(
      makePaymentRecord({ status: PaymentAttemptStatus.PENDING }),
    );

    const res = await service.createPayment("user-1", {
      orderId: "ord-1",
      provider: PAYMENT_PROVIDERS.RAZORPAY,
    });
    expect(res.payment.amount).toBe("500.00");
    expect(gateway.createPaymentSession).toHaveBeenCalledWith(
      expect.objectContaining({ amount: "500.00", currency: "INR" }),
    );

    repo.findOrderForPayment.mockResolvedValueOnce({
      id: "ord-1",
      status: ORDER_STATUS_CODES.CONFIRMED,
      paymentStatus: PaymentStatus.PAID,
      totalAmount: new Prisma.Decimal("500.00"),
      currency: "INR",
      user: { email: "u@test.com", firstName: "Test", lastName: "User" },
    });
    await expect(
      service.createPayment("user-1", {
        orderId: "ord-1",
        provider: PAYMENT_PROVIDERS.RAZORPAY,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: PAYMENT_ERROR_MESSAGES.ORDER_ALREADY_PAID,
    });
  });

  it("verifies checkout payment, syncs order paymentStatus, and moves order to CONFIRMED via changeStatus", async () => {
    repo.findByIdForUser.mockResolvedValueOnce(makePaymentRecord());
    gateway.verifyCheckoutPayment.mockResolvedValueOnce({
      verified: true,
      providerPaymentId: "rzp_pay_1",
      providerOrderId: "rzp_ord_1",
      amount: "500.00",
      currency: "INR",
      status: PAYMENT_ATTEMPT_STATUSES.CAPTURED,
      rawStatus: "captured",
    });
    repo.findById.mockResolvedValueOnce(
      makePaymentRecord({
        status: PaymentAttemptStatus.CAPTURED,
        capturedAmount: "500.00",
      }),
    );
    repo.findOrderForPayment.mockResolvedValue({
      id: "ord-1",
      status: ORDER_STATUS_CODES.PENDING,
      paymentStatus: PaymentStatus.PENDING,
    });

    const verified = await service.verifyCheckoutPayment("user-1", "pmt-1", {
      providerOrderId: "rzp_ord_1",
      providerPaymentId: "rzp_pay_1",
      signature: "sig",
    });

    expect(verified.status).toBe(PAYMENT_ATTEMPT_STATUSES.CAPTURED);
    expect(orderService.syncPaymentStatus).toHaveBeenCalledWith(
      "ord-1",
      PaymentStatus.PAID,
      expect.objectContaining({ tx: mockTx }),
    );
    expect(orderService.changeStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
      }),
      mockTx,
    );
  });

  it("rejects checkout verification when amount mismatches database record", async () => {
    repo.findByIdForUser.mockResolvedValueOnce(makePaymentRecord());
    gateway.verifyCheckoutPayment.mockResolvedValueOnce({
      verified: true,
      providerPaymentId: "rzp_pay_1",
      providerOrderId: "rzp_ord_1",
      amount: "1.00",
      currency: "INR",
      status: PAYMENT_ATTEMPT_STATUSES.CAPTURED,
      rawStatus: "captured",
    });

    await expect(
      service.verifyCheckoutPayment("user-1", "pmt-1", {
        providerOrderId: "rzp_ord_1",
        providerPaymentId: "rzp_pay_1",
        signature: "sig",
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: PAYMENT_ERROR_MESSAGES.AMOUNT_MISMATCH,
    });
    expect(orderService.syncPaymentStatus).not.toHaveBeenCalled();
  });

  it("ignores duplicate webhook events safely via unique constraint", async () => {
    gateway.verifyWebhookSignature.mockResolvedValueOnce({
      provider: PAYMENT_PROVIDERS.RAZORPAY,
      providerEventId: "evt_dup_1",
      eventType: "payment.captured",
      providerOrderId: "rzp_ord_1",
      providerPaymentId: "rzp_pay_1",
      providerSessionId: null,
      providerRefundId: null,
      amount: "500.00",
      currency: "INR",
      paymentStatus: PAYMENT_ATTEMPT_STATUSES.CAPTURED,
      refundStatus: null,
      failureCode: null,
      failureReason: null,
      rawStatus: "captured",
      payloadSummary: {},
    });
    repo.createWebhookEvent.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint", {
        code: "P2002",
        clientVersion: "6.19.3",
      }),
    );

    const res = await service.processWebhook(PAYMENT_PROVIDERS.RAZORPAY, {
      rawBody: Buffer.from("{}"),
      headers: { "x-razorpay-signature": "sig" },
    });
    expect(res).toEqual({
      received: true,
      duplicate: true,
      eventId: "evt_dup_1",
    });
  });

  it("rejects refund exceeding remaining captured amount", async () => {
    repo.lockPaymentRow.mockResolvedValueOnce({
      id: "pmt-1",
      order_id: "ord-1",
      user_id: "user-1",
      provider: PaymentProvider.RAZORPAY,
      status: PaymentAttemptStatus.CAPTURED,
      amount: "500.00",
      captured_amount: "500.00",
      refunded_amount: "300.00",
      currency: "INR",
      provider_payment_id: "rzp_pay_1",
      provider_order_id: "rzp_ord_1",
    });
    repo.sumReservedOrSucceededRefunds.mockResolvedValueOnce({
      _sum: { amount: new Prisma.Decimal("300.00") },
    });

    await expect(
      service.initiateRefund(
        "pmt-1",
        {
          amount: "250.00",
          reason: "Too much",
          idempotencyKey: "ref-over-1",
        },
        "admin-1",
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: PAYMENT_ERROR_MESSAGES.REFUND_EXCEEDS_CAPTURED,
    });
    expect(gateway.initiateRefund).not.toHaveBeenCalled();
  });

  it("initiates valid partial refund and records payment_audit_logs entry", async () => {
    repo.lockPaymentRow.mockResolvedValue({
      id: "pmt-1",
      order_id: "ord-1",
      user_id: "user-1",
      provider: PaymentProvider.RAZORPAY,
      status: PaymentAttemptStatus.CAPTURED,
      amount: "500.00",
      captured_amount: "500.00",
      refunded_amount: "0.00",
      currency: "INR",
      provider_payment_id: "rzp_pay_1",
      provider_order_id: "rzp_ord_1",
    });
    repo.createRefund.mockResolvedValueOnce({
      id: "ref-1",
      paymentId: "pmt-1",
      orderId: "ord-1",
      provider: PaymentProvider.RAZORPAY,
      providerRefundId: null,
      amount: new Prisma.Decimal("200.00"),
      currency: "INR",
      status: RefundStatus.PENDING,
      reason: "Partial",
      idempotencyKey: "ref-ok-1",
      initiatedBy: "admin-1",
      failureReason: null,
      processedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    gateway.initiateRefund.mockResolvedValueOnce({
      providerRefundId: "rfnd_rzp_1",
      amount: "200.00",
      currency: "INR",
      status: REFUND_STATUSES.SUCCEEDED,
      rawStatus: "processed",
    });
    repo.updateRefund.mockResolvedValueOnce({
      id: "ref-1",
      paymentId: "pmt-1",
      orderId: "ord-1",
      provider: PaymentProvider.RAZORPAY,
      providerRefundId: "rfnd_rzp_1",
      amount: new Prisma.Decimal("200.00"),
      currency: "INR",
      status: RefundStatus.SUCCEEDED,
      reason: "Partial",
      idempotencyKey: "ref-ok-1",
      initiatedBy: "admin-1",
      failureReason: null,
      processedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    repo.findById.mockResolvedValueOnce(
      makePaymentRecord({
        status: PaymentAttemptStatus.PARTIALLY_REFUNDED,
        capturedAmount: "500.00",
      }),
    );

    const refund = await service.initiateRefund(
      "pmt-1",
      {
        amount: "200.00",
        reason: "Partial",
        idempotencyKey: "ref-ok-1",
      },
      "admin-1",
    );

    expect(refund.status).toBe(REFUND_STATUSES.SUCCEEDED);
    expect(repo.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityId: "ref-1",
        actorId: "admin-1",
      }),
      mockTx,
    );
    expect(orderService.syncPaymentStatus).toHaveBeenCalledWith(
      "ord-1",
      PaymentStatus.PARTIALLY_REFUNDED,
      expect.objectContaining({ tx: mockTx }),
    );
  });

  it("rejects invalid payment status transition (e.g. FAILED -> CAPTURED)", async () => {
    await expect(
      service.changePaymentStatus({
        paymentId: "pmt-1",
        expectedStatus: PAYMENT_ATTEMPT_STATUSES.FAILED,
        newStatus: PAYMENT_ATTEMPT_STATUSES.CAPTURED,
        actorType: PaymentActorType.SYSTEM,
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: PAYMENT_ERROR_MESSAGES.INVALID_STATUS_TRANSITION,
    });
  });
});
