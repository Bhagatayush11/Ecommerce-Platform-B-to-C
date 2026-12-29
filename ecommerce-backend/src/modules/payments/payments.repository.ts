import {
  PaymentActorType,
  PaymentAttemptStatus,
  PaymentProvider,
  PaymentTransactionType,
  Prisma,
  PrismaClient,
  RefundStatus,
  WebhookProcessingStatus,
} from "../../../generated/prisma";
import {
  PAYMENT_CONSTANTS,
  type PaymentAuditAction,
  type PaymentAuditEntityType,
} from "../../common/constants";
import {
  paymentDetailSelect,
  PaymentDetailRecord,
  paymentSummarySelect,
  PaymentSummaryRecord,
  refundSelect,
  RefundRecord,
} from "./payments.select";
import type {
  ListAdminPaymentsInput,
  ListPaymentAuditLogsInput,
} from "./payments.validation";

export type PaymentDbClient = PrismaClient | Prisma.TransactionClient;

export interface CreatePaymentRecordData {
  orderId: string;
  userId: string;
  provider: PaymentProvider;
  amount: string;
  currency: string;
  idempotencyKey?: string;
  metadata?: Prisma.InputJsonValue;
}

export interface CreateTransactionData {
  paymentId: string;
  type: PaymentTransactionType;
  providerTransactionId?: string | null;
  amount: string;
  currency: string;
  status: string;
  failureReason?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export interface CreateRefundRecordData {
  paymentId: string;
  orderId: string;
  provider: PaymentProvider;
  amount: string;
  currency: string;
  reason?: string;
  idempotencyKey: string;
  initiatedBy: string | null;
}

export interface CreatePaymentAuditLogData {
  entityType: PaymentAuditEntityType;
  entityId: string;
  action: PaymentAuditAction;
  actorId: string | null;
  oldValue: Prisma.InputJsonValue | null;
  newValue: Prisma.InputJsonValue | null;
}

export interface LockedPaymentRow {
  id: string;
  order_id: string;
  user_id: string;
  provider: PaymentProvider;
  status: PaymentAttemptStatus;
  amount: string;
  captured_amount: string;
  refunded_amount: string;
  currency: string;
  provider_payment_id: string | null;
  provider_order_id: string | null;
}

export class PaymentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  runInTransaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction((tx) => operation(tx));
  }

  async lockPaymentRow(
    tx: Prisma.TransactionClient,
    paymentId: string,
  ): Promise<LockedPaymentRow | null> {
    const rows = await tx.$queryRaw<LockedPaymentRow[]>(Prisma.sql`
      SELECT
        id,
        order_id,
        user_id,
        provider,
        status,
        CAST(amount AS CHAR) AS amount,
        CAST(captured_amount AS CHAR) AS captured_amount,
        CAST(refunded_amount AS CHAR) AS refunded_amount,
        currency,
        provider_payment_id,
        provider_order_id
      FROM payments
      WHERE id = ${paymentId}
      FOR UPDATE
    `);
    return rows[0] ?? null;
  }

  findOrderForPayment(
    orderId: string,
    userId?: string,
    client: PaymentDbClient = this.prisma,
  ) {
    return client.order.findFirst({
      where: {
        id: orderId,
        ...(userId ? { userId } : {}),
      },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        status: true,
        paymentStatus: true,
        totalAmount: true,
        currency: true,
        paidAt: true,
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord | null> {
    return client.payment.findUnique({
      where: {
        userId_idempotencyKey: { userId, idempotencyKey },
      },
      select: paymentDetailSelect,
    });
  }

  createPayment(
    data: CreatePaymentRecordData,
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord> {
    return client.payment.create({
      data: {
        orderId: data.orderId,
        userId: data.userId,
        provider: data.provider,
        amount: new Prisma.Decimal(data.amount),
        currency: data.currency,
        status: PaymentAttemptStatus.CREATED,
        idempotencyKey: data.idempotencyKey ?? null,
        metadata: data.metadata,
        statusHistory: {
          create: {
            previousStatus: null,
            newStatus: PaymentAttemptStatus.CREATED,
            actorType: PaymentActorType.CUSTOMER,
            actorId: data.userId,
            reason: "Payment attempt created",
          },
        },
      },
      select: paymentDetailSelect,
    });
  }

  attachProviderReferences(
    paymentId: string,
    refs: {
      providerOrderId?: string | null;
      providerPaymentId?: string | null;
      providerSessionId?: string | null;
    },
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord> {
    return client.payment.update({
      where: { id: paymentId },
      data: {
        ...(refs.providerOrderId !== undefined
          ? { providerOrderId: refs.providerOrderId }
          : {}),
        ...(refs.providerPaymentId !== undefined
          ? { providerPaymentId: refs.providerPaymentId }
          : {}),
        ...(refs.providerSessionId !== undefined
          ? { providerSessionId: refs.providerSessionId }
          : {}),
      },
      select: paymentDetailSelect,
    });
  }

  async updateStatusConditional(
    params: {
      paymentId: string;
      expectedStatus: PaymentAttemptStatus;
      newStatus: PaymentAttemptStatus;
      providerPaymentId?: string | null;
      capturedAmount?: string;
      refundedAmount?: string;
      failureCode?: string | null;
      failureReason?: string | null;
      authorizedAt?: Date;
      capturedAt?: Date;
      failedAt?: Date;
    },
    client: PaymentDbClient = this.prisma,
  ): Promise<number> {
    const result = await client.payment.updateMany({
      where: {
        id: params.paymentId,
        status: params.expectedStatus,
      },
      data: {
        status: params.newStatus,
        ...(params.providerPaymentId !== undefined
          ? { providerPaymentId: params.providerPaymentId }
          : {}),
        ...(params.capturedAmount !== undefined
          ? { capturedAmount: new Prisma.Decimal(params.capturedAmount) }
          : {}),
        ...(params.refundedAmount !== undefined
          ? { refundedAmount: new Prisma.Decimal(params.refundedAmount) }
          : {}),
        ...(params.failureCode !== undefined
          ? { failureCode: params.failureCode }
          : {}),
        ...(params.failureReason !== undefined
          ? { failureReason: params.failureReason }
          : {}),
        ...(params.authorizedAt !== undefined
          ? { authorizedAt: params.authorizedAt }
          : {}),
        ...(params.capturedAt !== undefined
          ? { capturedAt: params.capturedAt }
          : {}),
        ...(params.failedAt !== undefined ? { failedAt: params.failedAt } : {}),
      },
    });
    return result.count;
  }

  createStatusHistory(
    data: {
      paymentId: string;
      previousStatus: PaymentAttemptStatus | null;
      newStatus: PaymentAttemptStatus;
      actorType: PaymentActorType;
      actorId: string | null;
      reason?: string;
    },
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentStatusHistory.create({
      data: {
        paymentId: data.paymentId,
        previousStatus: data.previousStatus,
        newStatus: data.newStatus,
        actorType: data.actorType,
        actorId: data.actorId,
        reason: data.reason ?? null,
      },
    });
  }

  createTransaction(
    data: CreateTransactionData,
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentTransaction.create({
      data: {
        paymentId: data.paymentId,
        type: data.type,
        providerTransactionId: data.providerTransactionId ?? null,
        amount: new Prisma.Decimal(data.amount),
        currency: data.currency,
        status: data.status,
        failureReason: data.failureReason ?? null,
        metadata: data.metadata,
      },
    });
  }

  findById(
    paymentId: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord | null> {
    return client.payment.findUnique({
      where: { id: paymentId },
      select: paymentDetailSelect,
    });
  }

  findByIdForUser(
    paymentId: string,
    userId: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord | null> {
    return client.payment.findFirst({
      where: { id: paymentId, userId },
      select: paymentDetailSelect,
    });
  }

  findByOrder(
    orderId: string,
    userId?: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentSummaryRecord[]> {
    return client.payment.findMany({
      where: {
        orderId,
        ...(userId ? { userId } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: paymentSummarySelect,
    });
  }

  findByProviderRefs(
    provider: PaymentProvider,
    refs: {
      providerOrderId?: string | null;
      providerPaymentId?: string | null;
      providerSessionId?: string | null;
    },
    client: PaymentDbClient = this.prisma,
  ): Promise<PaymentDetailRecord | null> {
    const conditions: Prisma.PaymentWhereInput[] = [];
    if (refs.providerPaymentId) {
      conditions.push({ providerPaymentId: refs.providerPaymentId });
    }
    if (refs.providerOrderId) {
      conditions.push({ providerOrderId: refs.providerOrderId });
    }
    if (refs.providerSessionId) {
      conditions.push({ providerSessionId: refs.providerSessionId });
    }
    if (conditions.length === 0) {
      return Promise.resolve(null);
    }

    return client.payment.findFirst({
      where: {
        provider,
        OR: conditions,
      },
      orderBy: { createdAt: "desc" },
      select: paymentDetailSelect,
    });
  }

  async findManyAdmin(
    filters: ListAdminPaymentsInput,
  ): Promise<{ data: PaymentSummaryRecord[]; total: number }> {
    const page = filters.page ?? PAYMENT_CONSTANTS.DEFAULT_PAGE;
    const limit = filters.limit ?? PAYMENT_CONSTANTS.DEFAULT_LIMIT;
    const where: Prisma.PaymentWhereInput = {
      ...(filters.provider ? { provider: filters.provider } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.orderId ? { orderId: filters.orderId } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: filters.sortOrder ?? "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: paymentSummarySelect,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { data, total };
  }

  findRefundByIdempotencyKey(
    idempotencyKey: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<RefundRecord | null> {
    return client.refund.findUnique({
      where: { idempotencyKey },
      select: refundSelect,
    });
  }

  findRefundByProviderId(
    provider: PaymentProvider,
    providerRefundId: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<RefundRecord | null> {
    return client.refund.findFirst({
      where: { provider, providerRefundId },
      select: refundSelect,
    });
  }

  findRefundsByPaymentId(
    paymentId: string,
    client: PaymentDbClient = this.prisma,
  ): Promise<RefundRecord[]> {
    return client.refund.findMany({
      where: { paymentId },
      orderBy: { createdAt: "desc" },
      select: refundSelect,
    });
  }

  createRefund(
    data: CreateRefundRecordData,
    client: PaymentDbClient = this.prisma,
  ): Promise<RefundRecord> {
    return client.refund.create({
      data: {
        paymentId: data.paymentId,
        orderId: data.orderId,
        provider: data.provider,
        amount: new Prisma.Decimal(data.amount),
        currency: data.currency,
        status: RefundStatus.PENDING,
        reason: data.reason ?? null,
        idempotencyKey: data.idempotencyKey,
        initiatedBy: data.initiatedBy,
      },
      select: refundSelect,
    });
  }

  updateRefund(
    refundId: string,
    data: {
      providerRefundId?: string | null;
      status: RefundStatus;
      failureReason?: string | null;
      processedAt?: Date | null;
    },
    client: PaymentDbClient = this.prisma,
  ): Promise<RefundRecord> {
    return client.refund.update({
      where: { id: refundId },
      data: {
        ...(data.providerRefundId !== undefined
          ? { providerRefundId: data.providerRefundId }
          : {}),
        status: data.status,
        ...(data.failureReason !== undefined
          ? { failureReason: data.failureReason }
          : {}),
        ...(data.processedAt !== undefined
          ? { processedAt: data.processedAt }
          : {}),
      },
      select: refundSelect,
    });
  }

  sumReservedOrSucceededRefunds(
    paymentId: string,
    client: PaymentDbClient = this.prisma,
  ) {
    return client.refund.aggregate({
      where: {
        paymentId,
        status: {
          in: [
            RefundStatus.PENDING,
            RefundStatus.PROCESSING,
            RefundStatus.SUCCEEDED,
          ],
        },
      },
      _sum: { amount: true },
    });
  }

  findWebhookEvent(
    provider: PaymentProvider,
    providerEventId: string,
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentWebhookEvent.findUnique({
      where: {
        provider_providerEventId: { provider, providerEventId },
      },
    });
  }

  createWebhookEvent(
    data: {
      provider: PaymentProvider;
      providerEventId: string;
      eventType: string;
      paymentId?: string | null;
      payloadSummary?: Prisma.InputJsonValue;
    },
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentWebhookEvent.create({
      data: {
        provider: data.provider,
        providerEventId: data.providerEventId,
        eventType: data.eventType,
        paymentId: data.paymentId ?? null,
        processingStatus: WebhookProcessingStatus.RECEIVED,
        payloadSummary: data.payloadSummary,
      },
    });
  }

  updateWebhookEvent(
    eventId: string,
    data: {
      processingStatus: WebhookProcessingStatus;
      paymentId?: string | null;
      processedAt?: Date;
      errorMessage?: string | null;
      incrementRetry?: boolean;
    },
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentWebhookEvent.update({
      where: { id: eventId },
      data: {
        processingStatus: data.processingStatus,
        ...(data.paymentId !== undefined
          ? { paymentId: data.paymentId }
          : {}),
        ...(data.processedAt !== undefined
          ? { processedAt: data.processedAt }
          : {}),
        ...(data.errorMessage !== undefined
          ? { errorMessage: data.errorMessage }
          : {}),
        ...(data.incrementRetry ? { retryCount: { increment: 1 } } : {}),
      },
    });
  }

  findStalePendingPayments(
    olderThan: Date,
    limit: number,
  ): Promise<PaymentSummaryRecord[]> {
    return this.prisma.payment.findMany({
      where: {
        status: {
          in: [
            PaymentAttemptStatus.CREATED,
            PaymentAttemptStatus.PENDING,
            PaymentAttemptStatus.AUTHORIZED,
          ],
        },
        createdAt: { lte: olderThan },
        OR: [
          { providerPaymentId: { not: null } },
          { providerOrderId: { not: null } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: paymentSummarySelect,
    });
  }

  findPendingRefunds(olderThan: Date, limit: number): Promise<RefundRecord[]> {
    return this.prisma.refund.findMany({
      where: {
        status: {
          in: [RefundStatus.PENDING, RefundStatus.PROCESSING],
        },
        providerRefundId: { not: null },
        updatedAt: { lte: olderThan },
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
      select: refundSelect,
    });
  }

  findFailedWebhookEvents(maxRetries: number, limit: number) {
    return this.prisma.paymentWebhookEvent.findMany({
      where: {
        processingStatus: WebhookProcessingStatus.FAILED,
        retryCount: { lt: maxRetries },
      },
      orderBy: { receivedAt: "asc" },
      take: limit,
    });
  }

  async findAuditLogs(filters: ListPaymentAuditLogsInput) {
    const page = filters.page ?? PAYMENT_CONSTANTS.DEFAULT_PAGE;
    const limit = filters.limit ?? PAYMENT_CONSTANTS.DEFAULT_LIMIT;
    const where: Prisma.PaymentAuditLogWhereInput = {
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.entityId ? { entityId: filters.entityId } : {}),
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            createdAt: {
              ...(filters.startDate ? { gte: filters.startDate } : {}),
              ...(filters.endDate ? { lte: filters.endDate } : {}),
            },
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.paymentAuditLog.findMany({
        where,
        orderBy: [{ createdAt: filters.sortOrder ?? "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.paymentAuditLog.count({ where }),
    ]);

    return { data, total };
  }

  // Append-only payment audit log: intentionally exposes create only.
  createAuditLog(
    data: CreatePaymentAuditLogData,
    client: PaymentDbClient = this.prisma,
  ) {
    return client.paymentAuditLog.create({
      data: {
        entityType: data.entityType,
        entityId: data.entityId,
        action: data.action,
        actorId: data.actorId,
        oldValue: data.oldValue === null ? Prisma.JsonNull : data.oldValue,
        newValue: data.newValue === null ? Prisma.JsonNull : data.newValue,
      },
      select: { id: true },
    });
  }
}
