import {
  PaymentActorType,
  PaymentAttemptStatus,
  PaymentProvider,
  PaymentStatus,
  PaymentTransactionType,
  Prisma,
  RefundStatus,
  WebhookProcessingStatus,
} from "../../../generated/prisma";
import {
  AUDIT_ACTIONS,
  CACHE_KEYS,
  CACHE_TTL,
  ORDER_STATUS_ACTOR_TYPES,
  ORDER_STATUS_CODES,
  PAYMENT_ACTOR_TYPES,
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_AUDIT_ACTIONS,
  PAYMENT_AUDIT_ENTITY_TYPES,
  PAYMENT_CONSTANTS,
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  PAYMENT_PROVIDER_LABELS,
  PAYMENT_PROVIDER_VALUES,
  PAYMENT_STATUS_TRANSITIONS,
  PAYMENT_TRANSACTION_STATUSES,
  PROVIDER_SUPPORTED_CURRENCIES,
  REFUND_STATUSES,
  type OrderStatusCode,
  type PaymentAttemptStatusCode,
  type PaymentProviderCode,
} from "../../common/constants";
import {
  badRequest,
  conflict,
  notFoundError,
} from "../../common/errors/http-errors";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { OrderService } from "../orders/orders.service";
import { PaymentGatewayFactory } from "./payment.factory";
import type { NormalizedWebhookEvent, VerifyWebhookInput } from "./payment.types";
import {
  assertProviderSupportsCurrency,
  decimalStringsEqual,
  decimalToMinorUnits,
  extractProviderError,
  minorUnitsToDecimal,
  normalizeCurrency,
} from "./payment.utils";
import {
  PaymentAuditLogListDTO,
  PaymentCheckoutResponseDTO,
  PaymentDetailDTO,
  PaymentListDTO,
  PaymentProviderOptionDTO,
  PaymentSummaryDTO,
  ReconciliationResultDTO,
  RefundDTO,
  toPaymentDetailDTO,
  toPaymentSummaryDTO,
  toRefundDTO,
} from "./payments.dto";
import { PaymentRepository } from "./payments.repository";
import type { PaymentDetailRecord } from "./payments.select";
import type {
  CreatePaymentInput,
  InitiateRefundRequestInput,
  ListAdminPaymentsInput,
  ListPaymentAuditLogsInput,
  VerifyPaymentInput,
} from "./payments.validation";

function cacheHash(filters: object): string {
  return Buffer.from(JSON.stringify(filters)).toString("base64url");
}

function canTransitionPaymentStatus(
  from: PaymentAttemptStatusCode,
  to: PaymentAttemptStatusCode,
): boolean {
  return PAYMENT_STATUS_TRANSITIONS[from].includes(to);
}

const ELIGIBLE_ORDER_STATUSES_FOR_PAYMENT: readonly string[] = [
  ORDER_STATUS_CODES.PENDING,
];

export class PaymentService {
  constructor(
    private readonly paymentRepository: PaymentRepository,
    private readonly gatewayFactory: PaymentGatewayFactory,
    private readonly orderService: OrderService,
  ) {}

  /**
   * Centralized, concurrency-safe payment status transition.
   * Writes payment status and payment_status_history atomically.
   */
  async changePaymentStatus(
    params: {
      paymentId: string;
      expectedStatus: PaymentAttemptStatusCode;
      newStatus: PaymentAttemptStatusCode;
      actorType: PaymentActorType;
      actorId?: string | null;
      reason?: string;
      providerPaymentId?: string | null;
      capturedAmount?: string;
      refundedAmount?: string;
      failureCode?: string | null;
      failureReason?: string | null;
      authorizedAt?: Date;
      capturedAt?: Date;
      failedAt?: Date;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<PaymentDetailRecord> {
    if (!canTransitionPaymentStatus(params.expectedStatus, params.newStatus)) {
      logger.warn(
        {
          event: "payments.status.transition_rejected",
          paymentId: params.paymentId,
          previousStatus: params.expectedStatus,
          newStatus: params.newStatus,
          actorType: params.actorType,
        },
        "Payment status transition rejected",
      );
      throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_STATUS_TRANSITION);
    }

    const execute = async (
      client: Prisma.TransactionClient,
    ): Promise<PaymentDetailRecord> => {
      const updatedCount = await this.paymentRepository.updateStatusConditional(
        {
          paymentId: params.paymentId,
          expectedStatus: params.expectedStatus as PaymentAttemptStatus,
          newStatus: params.newStatus as PaymentAttemptStatus,
          providerPaymentId: params.providerPaymentId,
          capturedAmount: params.capturedAmount,
          refundedAmount: params.refundedAmount,
          failureCode: params.failureCode,
          failureReason: params.failureReason,
          authorizedAt: params.authorizedAt,
          capturedAt: params.capturedAt,
          failedAt: params.failedAt,
        },
        client,
      );

      if (updatedCount === 0) {
        const existing = await this.paymentRepository.findById(
          params.paymentId,
          client,
        );
        if (!existing) {
          throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
        }
        throw conflict(PAYMENT_ERROR_MESSAGES.STATUS_CONFLICT);
      }

      await this.paymentRepository.createStatusHistory(
        {
          paymentId: params.paymentId,
          previousStatus: params.expectedStatus as PaymentAttemptStatus,
          newStatus: params.newStatus as PaymentAttemptStatus,
          actorType: params.actorType,
          actorId: params.actorId ?? null,
          reason: params.reason ?? `Status changed to ${params.newStatus}`,
        },
        client,
      );

      const refreshed = await this.paymentRepository.findById(
        params.paymentId,
        client,
      );
      if (!refreshed) {
        throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
      }
      return refreshed;
    };

    const updated = tx
      ? await execute(tx)
      : await this.paymentRepository.runInTransaction(execute);

    if (!tx) {
      await this.invalidatePaymentCaches(updated.id, updated.orderId);
    }

    return updated;
  }

  async createPayment(
    userId: string,
    input: CreatePaymentInput,
  ): Promise<PaymentCheckoutResponseDTO> {
    if (input.idempotencyKey) {
      const existing = await this.paymentRepository.findByIdempotencyKey(
        userId,
        input.idempotencyKey,
      );
      if (existing) {
        return {
          payment: toPaymentSummaryDTO(existing),
          checkout: {
            provider: existing.provider,
            providerOrderId: existing.providerOrderId,
            providerPaymentId: existing.providerPaymentId,
            providerSessionId: existing.providerSessionId,
          },
        };
      }
    }

    const order = await this.paymentRepository.findOrderForPayment(
      input.orderId,
      userId,
    );
    if (!order) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }

    if (order.paymentStatus === PaymentStatus.PAID) {
      throw conflict(PAYMENT_ERROR_MESSAGES.ORDER_ALREADY_PAID);
    }
    if (!ELIGIBLE_ORDER_STATUSES_FOR_PAYMENT.includes(order.status)) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.ORDER_NOT_ELIGIBLE);
    }

    const currency = normalizeCurrency(order.currency);
    const amount = order.totalAmount.toFixed(2);
    assertProviderSupportsCurrency(input.provider, currency);

    // Ensure provider is configured before inserting the attempt record.
    const gateway = this.gatewayFactory.getGateway(input.provider);

    const priorAttempts = await this.paymentRepository.findByOrder(
      order.id,
      userId,
    );
    const isRetry = priorAttempts.length > 0;

    const payment = await this.paymentRepository.runInTransaction(async (tx) => {
      const created = await this.paymentRepository.createPayment(
        {
          orderId: order.id,
          userId,
          provider: input.provider as PaymentProvider,
          amount,
          currency,
          idempotencyKey: input.idempotencyKey,
        },
        tx,
      );

      await this.paymentRepository.createAuditLog(
        {
          entityType: PAYMENT_AUDIT_ENTITY_TYPES.PAYMENT,
          entityId: created.id,
          action: isRetry
            ? PAYMENT_AUDIT_ACTIONS.PAYMENT_RETRY_INITIATED
            : PAYMENT_AUDIT_ACTIONS.PAYMENT_CREATED,
          actorId: userId,
          oldValue: null,
          newValue: {
            orderId: order.id,
            provider: input.provider,
            amount,
            currency,
            status: created.status,
            isRetry,
            actorType: PaymentActorType.CUSTOMER,
          },
        },
        tx,
      );

      return created;
    });

    try {
      const session = await gateway.createPaymentSession({
        paymentId: payment.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId,
        amount,
        currency,
        customerEmail: order.user.email,
        customerName: `${order.user.firstName} ${order.user.lastName ?? ""}`.trim(),
        idempotencyKey: input.idempotencyKey,
      });

      const updated = await this.paymentRepository.runInTransaction(
        async (tx) => {
          await this.paymentRepository.attachProviderReferences(
            payment.id,
            {
              providerOrderId: session.providerOrderId,
              providerPaymentId: session.providerPaymentId,
              providerSessionId: session.providerSessionId,
            },
            tx,
          );
          await this.paymentRepository.createTransaction(
            {
              paymentId: payment.id,
              type: PaymentTransactionType.CREATE,
              providerTransactionId:
                session.providerOrderId ?? session.providerPaymentId,
              amount,
              currency,
              status: PAYMENT_TRANSACTION_STATUSES.SUCCESS,
            },
            tx,
          );
          const providerLabel = PAYMENT_PROVIDER_LABELS[input.provider];
          await this.paymentRepository.createAuditLog(
            {
              entityType: PAYMENT_AUDIT_ENTITY_TYPES.PAYMENT,
              entityId: payment.id,
              action: PAYMENT_AUDIT_ACTIONS.PAYMENT_SESSION_CREATED,
              actorId: null,
              oldValue: { status: PAYMENT_ATTEMPT_STATUSES.CREATED },
              newValue: {
                status: session.status,
                provider: input.provider,
                providerLabel,
                providerOrderId: session.providerOrderId,
                providerSessionId: session.providerSessionId,
                actorType: PaymentActorType.PROVIDER,
              },
            },
            tx,
          );
          return this.changePaymentStatus(
            {
              paymentId: payment.id,
              expectedStatus: PAYMENT_ATTEMPT_STATUSES.CREATED,
              newStatus: session.status,
              actorType: PaymentActorType.PROVIDER,
              actorId: null,
              reason: `Payment session created via ${providerLabel}`,
            },
            tx,
          );
        },
      );

      await this.invalidatePaymentCaches(updated.id, updated.orderId);

      logger.info(
        {
          event: "payments.initiated",
          paymentId: updated.id,
          orderId: order.id,
          userId,
          provider: input.provider,
          currency,
        },
        "Payment initiated",
      );

      return {
        payment: toPaymentSummaryDTO(updated),
        checkout: session.clientPayload,
      };
    } catch (error) {
      const providerError = extractProviderError(error);
      await this.paymentRepository
        .runInTransaction(async (tx) => {
          const providerLabel = PAYMENT_PROVIDER_LABELS[input.provider];
          await this.paymentRepository.createTransaction(
            {
              paymentId: payment.id,
              type: PaymentTransactionType.FAIL,
              amount,
              currency,
              status: PAYMENT_TRANSACTION_STATUSES.FAILED,
              failureReason: providerError.message,
            },
            tx,
          );
          await this.paymentRepository.createAuditLog(
            {
              entityType: PAYMENT_AUDIT_ENTITY_TYPES.PAYMENT,
              entityId: payment.id,
              action: PAYMENT_AUDIT_ACTIONS.PAYMENT_FAILED,
              actorId: null,
              oldValue: { status: PAYMENT_ATTEMPT_STATUSES.CREATED },
              newValue: {
                status: PAYMENT_ATTEMPT_STATUSES.FAILED,
                provider: input.provider,
                providerLabel,
                failureCode: providerError.code,
                failureReason: providerError.message,
                actorType: PaymentActorType.PROVIDER,
              },
            },
            tx,
          );
          await this.changePaymentStatus(
            {
              paymentId: payment.id,
              expectedStatus: PAYMENT_ATTEMPT_STATUSES.CREATED,
              newStatus: PAYMENT_ATTEMPT_STATUSES.FAILED,
              actorType: PaymentActorType.PROVIDER,
              actorId: null,
              reason: `Payment session creation failed via ${providerLabel}`,
              failedAt: new Date(),
            },
            tx,
          );
        })
        .catch((auditError: unknown) => {
          logger.error(
            {
              event: "payments.audit.initiation_failure_write_failed",
              paymentId: payment.id,
              orderId: order.id,
              provider: input.provider,
              errorName:
                auditError instanceof Error ? auditError.name : "UnknownError",
            },
            "Failed to record payment failure state and audit log",
          );
        });

      logger.error(
        {
          event: "payments.initiation.failed",
          paymentId: payment.id,
          orderId: order.id,
          userId,
          provider: input.provider,
          errorCode: providerError.code,
          errorMessage: providerError.message,
        },
        "Payment initiation failed",
      );
      throw error;
    }
  }

  async verifyCheckoutPayment(
    userId: string,
    paymentId: string,
    input: VerifyPaymentInput,
  ): Promise<PaymentDetailDTO> {
    const payment = await this.paymentRepository.findByIdForUser(
      paymentId,
      userId,
    );
    if (!payment) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }

    // Idempotent return if already captured/refunded.
    if (
      payment.status === PaymentAttemptStatus.CAPTURED ||
      payment.status === PaymentAttemptStatus.PARTIALLY_REFUNDED ||
      payment.status === PaymentAttemptStatus.REFUNDED
    ) {
      return toPaymentDetailDTO(payment);
    }

    if (
      input.providerOrderId &&
      payment.providerOrderId &&
      input.providerOrderId !== payment.providerOrderId
    ) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_REFERENCE_MISMATCH);
    }

    const gateway = this.gatewayFactory.getGateway(
      payment.provider as PaymentProviderCode,
    );

    let verified = await gateway.verifyCheckoutPayment({
      paymentId: payment.id,
      orderId: payment.orderId,
      expectedAmount: payment.amount.toFixed(2),
      expectedCurrency: payment.currency,
      providerOrderId: input.providerOrderId ?? payment.providerOrderId,
      providerPaymentId: input.providerPaymentId ?? payment.providerPaymentId,
      providerSessionId: input.providerSessionId ?? payment.providerSessionId,
      signature: input.signature ?? null,
    });

    // PayPal orders return APPROVED (mapped to AUTHORIZED) after buyer approval
    // in the JS SDK; capture server-side so funds are actually settled.
    if (
      payment.provider === PAYMENT_PROVIDERS.PAYPAL &&
      verified.status === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED
    ) {
      const captured = await gateway.capturePayment({
        providerPaymentId:
          verified.providerPaymentId ??
          verified.providerOrderId ??
          payment.providerOrderId ??
          "",
        providerOrderId: verified.providerOrderId ?? payment.providerOrderId,
        amount: verified.amount,
        currency: verified.currency,
      });
      verified = {
        ...verified,
        verified: captured.status === PAYMENT_ATTEMPT_STATUSES.CAPTURED,
        providerPaymentId: captured.providerPaymentId,
        providerOrderId: captured.providerOrderId,
        amount: captured.amount,
        currency: captured.currency,
        status: captured.status,
        rawStatus: captured.rawStatus,
        failureCode: captured.failureCode ?? null,
        failureReason: captured.failureReason ?? null,
      };
    }

    this.assertVerifiedAmountAndCurrency(
      payment.amount.toFixed(2),
      payment.currency,
      verified.amount,
      verified.currency,
    );

    const providerLabel =
      PAYMENT_PROVIDER_LABELS[payment.provider as PaymentProviderCode] ??
      payment.provider;
    const verifiedReason =
      verified.status === PAYMENT_ATTEMPT_STATUSES.CAPTURED
        ? `Payment captured via ${providerLabel}`
        : verified.status === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED
          ? `Payment authorized via ${providerLabel}`
          : verified.status === PAYMENT_ATTEMPT_STATUSES.FAILED
            ? `Payment failed via ${providerLabel}`
            : `Payment verified via ${providerLabel}`;

    const updated = await this.applyPaymentOutcome({
      payment,
      providerPaymentId: verified.providerPaymentId,
      newStatus: verified.status,
      amount: verified.amount,
      currency: verified.currency,
      actorType: PaymentActorType.CUSTOMER,
      actorId: userId,
      failureCode: verified.failureCode ?? null,
      failureReason: verified.failureReason ?? null,
      reason: verifiedReason,
    });

    logger.info(
      {
        event:
          updated.status === PaymentAttemptStatus.FAILED
            ? "payments.failed"
            : "payments.verified",
        paymentId: updated.id,
        orderId: updated.orderId,
        userId,
        provider: updated.provider,
        status: updated.status,
      },
      "Payment checkout verification completed",
    );

    return toPaymentDetailDTO(updated);
  }

  async processWebhook(
    provider: PaymentProviderCode,
    input: VerifyWebhookInput,
  ): Promise<{ received: true; duplicate: boolean; eventId: string }> {
    const gateway = this.gatewayFactory.getGateway(provider);
    let event: NormalizedWebhookEvent;
    try {
      event = await gateway.verifyWebhookSignature(input);
    } catch (error) {
      const verifyError = extractProviderError(error);
      logger.warn(
        {
          event: "payments.webhook.signature_failed",
          provider,
          errorCode: verifyError.code,
          errorMessage: verifyError.message,
        },
        "Webhook signature verification failed",
      );
      throw error;
    }

    logger.info(
      {
        event: "payments.webhook.signature_verified",
        provider,
        providerEventId: event.providerEventId,
        eventType: event.eventType,
      },
      "Webhook received and signature verified",
    );

    let webhookRecord;
    try {
      webhookRecord = await this.paymentRepository.createWebhookEvent({
        provider: provider as PaymentProvider,
        providerEventId: event.providerEventId,
        eventType: event.eventType,
        payloadSummary: event.payloadSummary as Prisma.InputJsonValue,
      });
      logger.info(
        {
          event: "payments.webhook.persisted",
          provider,
          providerEventId: event.providerEventId,
          eventType: event.eventType,
          webhookEventId: webhookRecord.id,
        },
        "Webhook event persisted",
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const existingEvent = await this.paymentRepository.findWebhookEvent(
          provider as PaymentProvider,
          event.providerEventId,
        );
        if (
          existingEvent &&
          existingEvent.processingStatus === WebhookProcessingStatus.FAILED
        ) {
          logger.info(
            {
              event: "payments.webhook.retry_after_failure",
              provider,
              providerEventId: event.providerEventId,
              eventType: event.eventType,
              previousRetryCount: existingEvent.retryCount,
            },
            "Retrying previously failed webhook event",
          );
          webhookRecord = await this.paymentRepository.updateWebhookEvent(
            existingEvent.id,
            {
              processingStatus: WebhookProcessingStatus.RECEIVED,
              errorMessage: null,
            },
          );
        } else {
          logger.info(
            {
              event: "payments.webhook.duplicate_ignored",
              provider,
              providerEventId: event.providerEventId,
              eventType: event.eventType,
            },
            "Duplicate webhook event ignored",
          );
          if (existingEvent) {
            await this.paymentRepository
              .createAuditLog({
                entityType: PAYMENT_AUDIT_ENTITY_TYPES.WEBHOOK_EVENT,
                entityId: existingEvent.id,
                action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_DUPLICATE_IGNORED,
                actorId: null,
                oldValue: null,
                newValue: {
                  provider,
                  providerEventId: event.providerEventId,
                  eventType: event.eventType,
                  actorType: PaymentActorType.WEBHOOK,
                },
              })
              .catch((auditError: unknown) => {
                logger.error(
                  {
                    event: "payments.audit.webhook_write_failed",
                    action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_DUPLICATE_IGNORED,
                    webhookEventId: existingEvent.id,
                    provider,
                    errorName:
                      auditError instanceof Error
                        ? auditError.name
                        : "UnknownError",
                  },
                  "Failed to record duplicate webhook audit log",
                );
              });
          }
          return {
            received: true,
            duplicate: true,
            eventId: event.providerEventId,
          };
        }
      } else {
        throw error;
      }
    }

    try {
      await this.handleNormalizedWebhookEvent(webhookRecord.id, event);
      await this.paymentRepository
        .createAuditLog({
          entityType: PAYMENT_AUDIT_ENTITY_TYPES.WEBHOOK_EVENT,
          entityId: webhookRecord.id,
          action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_PROCESSED,
          actorId: null,
          oldValue: null,
          newValue: {
            provider,
            providerEventId: event.providerEventId,
            eventType: event.eventType,
            actorType: PaymentActorType.WEBHOOK,
          },
        })
        .catch((auditError: unknown) => {
          logger.error(
            {
              event: "payments.audit.webhook_write_failed",
              action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_PROCESSED,
              webhookEventId: webhookRecord.id,
              provider,
              errorName:
                auditError instanceof Error ? auditError.name : "UnknownError",
            },
            "Failed to record processed webhook audit log",
          );
        });
      return {
        received: true,
        duplicate: false,
        eventId: event.providerEventId,
      };
    } catch (error) {
      const processingError = extractProviderError(error);
      await this.paymentRepository.updateWebhookEvent(webhookRecord.id, {
        processingStatus: WebhookProcessingStatus.FAILED,
        errorMessage: processingError.message.slice(0, 1000),
        incrementRetry: true,
      });
      await this.paymentRepository
        .createAuditLog({
          entityType: PAYMENT_AUDIT_ENTITY_TYPES.WEBHOOK_EVENT,
          entityId: webhookRecord.id,
          action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_FAILED,
          actorId: null,
          oldValue: null,
          newValue: {
            provider,
            providerEventId: event.providerEventId,
            eventType: event.eventType,
            errorCode: processingError.code,
            errorMessage: processingError.message,
            actorType: PaymentActorType.WEBHOOK,
          },
        })
        .catch((auditError: unknown) => {
          logger.error(
            {
              event: "payments.audit.webhook_write_failed",
              action: PAYMENT_AUDIT_ACTIONS.WEBHOOK_FAILED,
              webhookEventId: webhookRecord.id,
              provider,
              errorName:
                auditError instanceof Error ? auditError.name : "UnknownError",
            },
            "Failed to record failed webhook audit log",
          );
        });
      logger.error(
        {
          event: "payments.webhook.failed",
          provider,
          providerEventId: event.providerEventId,
          eventType: event.eventType,
          errorCode: processingError.code,
          errorMessage: processingError.message,
        },
        "Webhook processing failed",
      );
      throw error;
    }
  }

  private async handleNormalizedWebhookEvent(
    webhookRecordId: string,
    event: NormalizedWebhookEvent,
  ): Promise<void> {
    if (event.refundStatus && event.providerRefundId) {
      const refund = await this.paymentRepository.findRefundByProviderId(
        event.provider as PaymentProvider,
        event.providerRefundId,
      );
      if (!refund) {
        await this.paymentRepository.updateWebhookEvent(webhookRecordId, {
          processingStatus: WebhookProcessingStatus.IGNORED,
          processedAt: new Date(),
          errorMessage: "Matching refund record not found",
        });
        return;
      }

      await this.applyRefundStatusUpdate(
        refund.id,
        event.refundStatus as RefundStatus,
        event.failureReason,
      );
      await this.paymentRepository.updateWebhookEvent(webhookRecordId, {
        processingStatus: WebhookProcessingStatus.PROCESSED,
        paymentId: refund.paymentId,
        processedAt: new Date(),
      });
      return;
    }

    const payment = await this.paymentRepository.findByProviderRefs(
      event.provider as PaymentProvider,
      {
        providerOrderId: event.providerOrderId,
        providerPaymentId: event.providerPaymentId,
        providerSessionId: event.providerSessionId,
      },
    );

    if (!payment) {
      await this.paymentRepository.updateWebhookEvent(webhookRecordId, {
        processingStatus: WebhookProcessingStatus.IGNORED,
        processedAt: new Date(),
        errorMessage: "Matching payment record not found",
      });
      return;
    }

    if (event.paymentStatus) {
      if (event.amount && event.currency) {
        this.assertVerifiedAmountAndCurrency(
          payment.amount.toFixed(2),
          payment.currency,
          event.amount,
          event.currency,
        );
      }

      // Ignore out-of-order regressions (e.g. PENDING arriving after CAPTURED).
      const currentStatus = payment.status as PaymentAttemptStatusCode;
      if (
        currentStatus !== event.paymentStatus &&
        canTransitionPaymentStatus(currentStatus, event.paymentStatus)
      ) {
        await this.applyPaymentOutcome({
          payment,
          providerPaymentId: event.providerPaymentId ?? payment.providerPaymentId,
          newStatus: event.paymentStatus,
          amount: event.amount ?? payment.amount.toFixed(2),
          currency: event.currency ?? payment.currency,
          actorType: PaymentActorType.WEBHOOK,
          actorId: null,
          failureCode: event.failureCode,
          failureReason: event.failureReason,
          reason: `Webhook ${event.eventType}`,
        });
      }
    }

    await this.paymentRepository.updateWebhookEvent(webhookRecordId, {
      processingStatus: WebhookProcessingStatus.PROCESSED,
      paymentId: payment.id,
      processedAt: new Date(),
    });

    logger.info(
      {
        event: "payments.webhook.processed",
        provider: event.provider,
        providerEventId: event.providerEventId,
        eventType: event.eventType,
        paymentId: payment.id,
      },
      "Webhook event processed",
    );
  }

  private async applyPaymentOutcome(params: {
    payment: PaymentDetailRecord;
    providerPaymentId: string | null;
    newStatus: PaymentAttemptStatusCode;
    amount: string;
    currency: string;
    actorType: PaymentActorType;
    actorId: string | null;
    failureCode?: string | null;
    failureReason?: string | null;
    reason: string;
  }): Promise<PaymentDetailRecord> {
    const { payment, newStatus } = params;
    const isCapture = newStatus === PAYMENT_ATTEMPT_STATUSES.CAPTURED;
    const now = new Date();

    const updatedPayment = await this.paymentRepository.runInTransaction(
      async (tx) => {
        const txType = isCapture
          ? PaymentTransactionType.CAPTURE
          : newStatus === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED
            ? PaymentTransactionType.AUTHORIZE
            : newStatus === PAYMENT_ATTEMPT_STATUSES.FAILED
              ? PaymentTransactionType.FAIL
              : PaymentTransactionType.VERIFY;

        const txStatus =
          newStatus === PAYMENT_ATTEMPT_STATUSES.CAPTURED ||
          newStatus === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED
            ? PAYMENT_TRANSACTION_STATUSES.SUCCESS
            : newStatus === PAYMENT_ATTEMPT_STATUSES.FAILED
              ? PAYMENT_TRANSACTION_STATUSES.FAILED
              : newStatus === PAYMENT_ATTEMPT_STATUSES.CANCELLED
                ? PAYMENT_TRANSACTION_STATUSES.CANCELLED
                : PAYMENT_TRANSACTION_STATUSES.PENDING;

        await this.paymentRepository.createTransaction(
          {
            paymentId: payment.id,
            type: txType,
            providerTransactionId: params.providerPaymentId,
            amount: params.amount,
            currency: params.currency,
            status: txStatus,
            failureReason: params.failureReason ?? null,
          },
          tx,
        );

        const changed = await this.changePaymentStatus(
          {
            paymentId: payment.id,
            expectedStatus: payment.status as PaymentAttemptStatusCode,
            newStatus,
            actorType: params.actorType,
            actorId: params.actorId,
            providerPaymentId:
              params.providerPaymentId ?? payment.providerPaymentId,
            capturedAmount: isCapture ? params.amount : undefined,
            failureCode: params.failureCode,
            failureReason: params.failureReason,
            authorizedAt:
              newStatus === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED ? now : undefined,
            capturedAt: isCapture ? now : undefined,
            failedAt:
              newStatus === PAYMENT_ATTEMPT_STATUSES.FAILED ? now : undefined,
            reason: params.reason,
          },
          tx,
        );

        if (
          newStatus === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED ||
          newStatus === PAYMENT_ATTEMPT_STATUSES.CAPTURED ||
          newStatus === PAYMENT_ATTEMPT_STATUSES.FAILED
        ) {
          const providerLabel =
            PAYMENT_PROVIDER_LABELS[payment.provider as PaymentProviderCode] ??
            payment.provider;
          const action = isCapture
            ? PAYMENT_AUDIT_ACTIONS.PAYMENT_CAPTURED
            : newStatus === PAYMENT_ATTEMPT_STATUSES.AUTHORIZED
              ? PAYMENT_AUDIT_ACTIONS.PAYMENT_AUTHORIZED
              : PAYMENT_AUDIT_ACTIONS.PAYMENT_FAILED;
          await this.paymentRepository.createAuditLog(
            {
              entityType: PAYMENT_AUDIT_ENTITY_TYPES.PAYMENT,
              entityId: payment.id,
              action,
              actorId: params.actorId,
              oldValue: { status: payment.status },
              newValue: {
                status: newStatus,
                provider: payment.provider,
                providerLabel,
                amount: params.amount,
                currency: params.currency,
                actorType: params.actorType,
                ...(params.providerPaymentId
                  ? { providerPaymentId: params.providerPaymentId }
                  : {}),
                ...(params.failureReason
                  ? { failureReason: params.failureReason }
                  : {}),
              },
            },
            tx,
          );
        }

        if (isCapture) {
          const order = await this.paymentRepository.findOrderForPayment(
            payment.orderId,
            undefined,
            tx,
          );
          if (order) {
            const isAlreadyPaid = order.paymentStatus === PaymentStatus.PAID;
            const isCancelled = order.status === ORDER_STATUS_CODES.CANCELLED;

            if (!isAlreadyPaid && !isCancelled) {
              await this.orderService.syncPaymentStatus(
                order.id,
                PaymentStatus.PAID,
                { paidAt: now, tx },
              );
              if (order.status === ORDER_STATUS_CODES.PENDING) {
                const providerLabel =
                  PAYMENT_PROVIDER_LABELS[
                    payment.provider as PaymentProviderCode
                  ] ?? payment.provider;
                await this.orderService.changeStatus(
                  {
                    orderId: order.id,
                    expectedStatus: order.status as OrderStatusCode,
                    newStatus: ORDER_STATUS_CODES.CONFIRMED,
                    actorType:
                      params.actorType === PaymentActorType.WEBHOOK
                        ? ORDER_STATUS_ACTOR_TYPES.WEBHOOK
                        : ORDER_STATUS_ACTOR_TYPES.SYSTEM,
                    actorId: null,
                    reason: `Payment captured via ${providerLabel}`,
                    auditAction: AUDIT_ACTIONS.ORDER_PAYMENT_CONFIRMED,
                  },
                  tx,
                );
              }
            }
          }
        }

        return changed;
      },
    );

    await this.invalidatePaymentCaches(updatedPayment.id, updatedPayment.orderId);

    // Handle duplicate payment or payment received on a cancelled order safely.
    if (isCapture) {
      const orderAfter = await this.paymentRepository.findOrderForPayment(
        updatedPayment.orderId,
      );
      const isCancelled = orderAfter?.status === ORDER_STATUS_CODES.CANCELLED;
      const otherCaptured = (
        await this.paymentRepository.findByOrder(updatedPayment.orderId)
      ).some(
        (p) =>
          p.id !== updatedPayment.id &&
          (p.status === PaymentAttemptStatus.CAPTURED ||
            p.status === PaymentAttemptStatus.PARTIALLY_REFUNDED ||
            p.status === PaymentAttemptStatus.REFUNDED),
      );

      if (isCancelled || otherCaptured) {
        const autoReason = isCancelled
          ? "Auto-refund: payment captured for cancelled order"
          : "Auto-refund: duplicate captured payment for order";
        await this.initiateRefund(
          updatedPayment.id,
          {
            amount: updatedPayment.capturedAmount.toFixed(2),
            reason: autoReason,
            idempotencyKey: `auto-refund:${updatedPayment.id}`,
          },
          null,
          true,
        ).catch((error: unknown) => {
          logger.error(
            {
              event: "payments.auto_refund.failed",
              paymentId: updatedPayment.id,
              orderId: updatedPayment.orderId,
              reason: autoReason,
              errorName: error instanceof Error ? error.name : "UnknownError",
            },
            "Automatic refund failed; requires reconciliation",
          );
        });
      }
    }

    return updatedPayment;
  }

  async initiateRefund(
    paymentId: string,
    input: InitiateRefundRequestInput,
    adminId: string | null,
    isAutoRefund = false,
  ): Promise<RefundDTO> {
    const existingRefund = await this.paymentRepository.findRefundByIdempotencyKey(
      input.idempotencyKey,
    );
    if (existingRefund) {
      return toRefundDTO(existingRefund);
    }

    // Reserve refund amount inside a locked transaction to prevent concurrent over-refunds.
    const reserved = await this.paymentRepository.runInTransaction(async (tx) => {
      const locked = await this.paymentRepository.lockPaymentRow(tx, paymentId);
      if (!locked) {
        throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
      }

      if (
        locked.status !== PaymentAttemptStatus.CAPTURED &&
        locked.status !== PaymentAttemptStatus.PARTIALLY_REFUNDED
      ) {
        throw badRequest(PAYMENT_ERROR_MESSAGES.NOT_REFUNDABLE);
      }

      if (!locked.provider_payment_id) {
        throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_REFERENCE_MISMATCH);
      }

      const capturedMinor = decimalToMinorUnits(
        locked.captured_amount,
        locked.currency,
      );
      const sumResult = await this.paymentRepository.sumReservedOrSucceededRefunds(
        paymentId,
        tx,
      );
      const alreadyRefundedMinor = sumResult._sum.amount
        ? decimalToMinorUnits(
            sumResult._sum.amount.toFixed(2),
            locked.currency,
          )
        : 0n;
      const remainingMinor = capturedMinor - alreadyRefundedMinor;

      const requestedMinor = input.amount
        ? decimalToMinorUnits(input.amount, locked.currency)
        : remainingMinor;

      if (requestedMinor <= 0n || requestedMinor > remainingMinor) {
        throw badRequest(PAYMENT_ERROR_MESSAGES.REFUND_EXCEEDS_CAPTURED);
      }

      const amount = minorUnitsToDecimal(requestedMinor, locked.currency);
      const refund = await this.paymentRepository.createRefund(
        {
          paymentId: locked.id,
          orderId: locked.order_id,
          provider: locked.provider,
          amount,
          currency: locked.currency,
          reason: input.reason,
          idempotencyKey: input.idempotencyKey,
          initiatedBy: adminId,
        },
        tx,
      );

      await this.paymentRepository.createAuditLog(
        {
          entityType: PAYMENT_AUDIT_ENTITY_TYPES.REFUND,
          entityId: refund.id,
          action: isAutoRefund
            ? PAYMENT_AUDIT_ACTIONS.AUTO_REFUND_TRIGGERED
            : PAYMENT_AUDIT_ACTIONS.REFUND_INITIATED,
          actorId: adminId,
          oldValue: {
            paymentStatus: locked.status,
            refundedAmount: minorUnitsToDecimal(
              alreadyRefundedMinor,
              locked.currency,
            ),
          },
          newValue: {
            refundId: refund.id,
            amount,
            currency: locked.currency,
            reason: input.reason ?? null,
          },
        },
        tx,
      );

      return { refund, locked, amount };
    });

    const gateway = this.gatewayFactory.getGateway(
      reserved.locked.provider as PaymentProviderCode,
    );

    try {
      const providerRefund = await gateway.initiateRefund({
        refundId: reserved.refund.id,
        paymentId: reserved.locked.id,
        providerPaymentId: reserved.locked.provider_payment_id!,
        amount: reserved.amount,
        currency: reserved.locked.currency,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
      });

      const updatedRefund = await this.applyRefundStatusUpdate(
        reserved.refund.id,
        providerRefund.status as RefundStatus,
        providerRefund.failureReason ?? null,
        providerRefund.providerRefundId,
      );

      logger.info(
        {
          event: "payments.refund.initiated",
          refundId: updatedRefund.id,
          paymentId,
          orderId: updatedRefund.orderId,
          provider: updatedRefund.provider,
          status: updatedRefund.status,
        },
        "Refund initiated with provider",
      );

      return toRefundDTO(updatedRefund);
    } catch (error) {
      const providerError = extractProviderError(error);
      await this.paymentRepository.runInTransaction(async (tx) => {
        await this.paymentRepository.updateRefund(
          reserved.refund.id,
          {
            status: RefundStatus.FAILED,
            failureReason: providerError.message,
          },
          tx,
        );
        await this.paymentRepository.createTransaction(
          {
            paymentId,
            type: PaymentTransactionType.REFUND,
            amount: reserved.amount,
            currency: reserved.locked.currency,
            status: PAYMENT_TRANSACTION_STATUSES.FAILED,
            failureReason: providerError.message,
          },
          tx,
        );
        await this.paymentRepository.createAuditLog(
          {
            entityType: PAYMENT_AUDIT_ENTITY_TYPES.REFUND,
            entityId: reserved.refund.id,
            action: PAYMENT_AUDIT_ACTIONS.REFUND_FAILED,
            actorId: adminId,
            oldValue: { status: RefundStatus.PENDING },
            newValue: {
              status: RefundStatus.FAILED,
              provider: reserved.locked.provider,
              paymentId,
              failureCode: providerError.code,
              failureReason: providerError.message,
              providerStatusCode: providerError.statusCode,
            },
          },
          tx,
        );
      });
      logger.error(
        {
          event: "payments.refund.failed",
          refundId: reserved.refund.id,
          paymentId,
          orderId: reserved.locked.order_id,
          provider: reserved.locked.provider,
          providerPaymentId: reserved.locked.provider_payment_id,
          errorCode: providerError.code,
          errorMessage: providerError.message,
          providerStatusCode: providerError.statusCode,
        },
        "Refund initiation failed",
      );
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(providerError.message);
    }
  }

  private async applyRefundStatusUpdate(
    refundId: string,
    newStatus: RefundStatus,
    failureReason?: string | null,
    providerRefundId?: string,
  ) {
    const result = await this.paymentRepository.runInTransaction(async (tx) => {
      const updatedRefund = await this.paymentRepository.updateRefund(
        refundId,
        {
          ...(providerRefundId !== undefined ? { providerRefundId } : {}),
          status: newStatus,
          failureReason: failureReason ?? null,
          processedAt:
            newStatus === RefundStatus.SUCCEEDED ||
            newStatus === RefundStatus.FAILED
              ? new Date()
              : null,
        },
        tx,
      );

      if (newStatus === RefundStatus.SUCCEEDED) {
        const locked = await this.paymentRepository.lockPaymentRow(
          tx,
          updatedRefund.paymentId,
        );
        if (locked) {
          const capturedMinor = decimalToMinorUnits(
            locked.captured_amount,
            locked.currency,
          );
          const refundedSum = await tx.refund.aggregate({
            where: {
              paymentId: locked.id,
              status: RefundStatus.SUCCEEDED,
            },
            _sum: { amount: true },
          });
          const totalRefundedMinor = refundedSum._sum.amount
            ? decimalToMinorUnits(
                refundedSum._sum.amount.toFixed(2),
                locked.currency,
              )
            : 0n;
          const totalRefundedStr = minorUnitsToDecimal(
            totalRefundedMinor,
            locked.currency,
          );
          const nextPaymentStatus =
            totalRefundedMinor >= capturedMinor
              ? PAYMENT_ATTEMPT_STATUSES.REFUNDED
              : PAYMENT_ATTEMPT_STATUSES.PARTIALLY_REFUNDED;

          await this.paymentRepository.createTransaction(
            {
              paymentId: locked.id,
              type: PaymentTransactionType.REFUND,
              providerTransactionId: updatedRefund.providerRefundId,
              amount: updatedRefund.amount.toFixed(2),
              currency: locked.currency,
              status: newStatus,
            },
            tx,
          );

          if (
            canTransitionPaymentStatus(
              locked.status as PaymentAttemptStatusCode,
              nextPaymentStatus,
            )
          ) {
            await this.changePaymentStatus(
              {
                paymentId: locked.id,
                expectedStatus: locked.status as PaymentAttemptStatusCode,
                newStatus: nextPaymentStatus,
                actorType: PaymentActorType.PROVIDER,
                actorId: null,
                refundedAmount: totalRefundedStr,
                reason: `Refund succeeded via ${PAYMENT_PROVIDER_LABELS[locked.provider as PaymentProviderCode] ?? locked.provider}`,
              },
              tx,
            );
          }

          await this.orderService.syncPaymentStatus(
            locked.order_id,
            nextPaymentStatus === PAYMENT_ATTEMPT_STATUSES.REFUNDED
              ? PaymentStatus.REFUNDED
              : PaymentStatus.PARTIALLY_REFUNDED,
            { tx },
          );

          await this.paymentRepository.createAuditLog(
            {
              entityType: PAYMENT_AUDIT_ENTITY_TYPES.REFUND,
              entityId: updatedRefund.id,
              action: PAYMENT_AUDIT_ACTIONS.REFUND_SUCCEEDED,
              actorId: updatedRefund.initiatedBy,
              oldValue: { paymentStatus: locked.status },
              newValue: {
                status: newStatus,
                paymentStatus: nextPaymentStatus,
                provider: updatedRefund.provider,
                amount: updatedRefund.amount.toFixed(2),
                currency: locked.currency,
                providerRefundId: updatedRefund.providerRefundId,
              },
            },
            tx,
          );
        }
      } else if (newStatus === RefundStatus.FAILED) {
        await this.paymentRepository.createAuditLog(
          {
            entityType: PAYMENT_AUDIT_ENTITY_TYPES.REFUND,
            entityId: updatedRefund.id,
            action: PAYMENT_AUDIT_ACTIONS.REFUND_FAILED,
            actorId: updatedRefund.initiatedBy,
            oldValue: null,
            newValue: {
              status: RefundStatus.FAILED,
              provider: updatedRefund.provider,
              paymentId: updatedRefund.paymentId,
              ...(failureReason ? { failureReason } : {}),
            },
          },
          tx,
        );
      }

      return updatedRefund;
    });

    await this.invalidatePaymentCaches(result.paymentId, result.orderId);
    return result;
  }

  async reconcilePayments(): Promise<ReconciliationResultDTO> {
    const staleThreshold = new Date(
      Date.now() - env.PAYMENT_STALE_PENDING_MINUTES * 60_000,
    );
    const batchSize = env.PAYMENT_RECONCILIATION_BATCH_SIZE;
    const stalePayments = await this.paymentRepository.findStalePendingPayments(
      staleThreshold,
      batchSize,
    );

    let updatedPayments = 0;
    for (const payment of stalePayments) {
      try {
        const provider = payment.provider as PaymentProviderCode;
        if (!this.gatewayFactory.isConfigured(provider)) continue;
        const gateway = this.gatewayFactory.getGateway(provider);
        const refId = payment.providerPaymentId ?? payment.providerOrderId;
        if (!refId) continue;

        const details = await gateway.fetchPaymentDetails(
          refId,
          payment.currency,
        );
        if (
          details.status !== payment.status &&
          canTransitionPaymentStatus(
            payment.status as PaymentAttemptStatusCode,
            details.status,
          )
        ) {
          const full = await this.paymentRepository.findById(payment.id);
          if (!full) continue;
          await this.applyPaymentOutcome({
            payment: full,
            providerPaymentId: details.providerPaymentId,
            newStatus: details.status,
            amount: details.amount,
            currency: details.currency,
            actorType: PaymentActorType.PROVIDER,
            actorId: null,
            failureCode: details.failureCode ?? null,
            failureReason: details.failureReason ?? null,
            reason: `Reconciled with ${PAYMENT_PROVIDER_LABELS[provider] ?? provider} API`,
          });
          await this.paymentRepository.createAuditLog({
            entityType: PAYMENT_AUDIT_ENTITY_TYPES.PAYMENT,
            entityId: payment.id,
            action: PAYMENT_AUDIT_ACTIONS.PAYMENT_RECONCILED,
            actorId: null,
            oldValue: { status: payment.status },
            newValue: { status: details.status },
          });
          updatedPayments += 1;
        }
      } catch (error) {
        logger.warn(
          {
            event: "payments.reconciliation.payment_error",
            paymentId: payment.id,
            errorName: error instanceof Error ? error.name : "UnknownError",
          },
          "Payment reconciliation check failed",
        );
      }
    }

    const pendingRefunds = await this.paymentRepository.findPendingRefunds(
      staleThreshold,
      batchSize,
    );
    let updatedRefunds = 0;
    for (const refund of pendingRefunds) {
      try {
        const provider = refund.provider as PaymentProviderCode;
        if (!this.gatewayFactory.isConfigured(provider) || !refund.providerRefundId) {
          continue;
        }
        const gateway = this.gatewayFactory.getGateway(provider);
        const payment = await this.paymentRepository.findById(refund.paymentId);
        const details = await gateway.fetchRefundDetails(
          refund.providerRefundId,
          payment?.providerPaymentId ?? undefined,
          refund.currency,
        );
        if (details.status !== refund.status) {
          await this.applyRefundStatusUpdate(
            refund.id,
            details.status as RefundStatus,
            details.failureReason ?? null,
          );
          await this.paymentRepository.createAuditLog({
            entityType: PAYMENT_AUDIT_ENTITY_TYPES.REFUND,
            entityId: refund.id,
            action: PAYMENT_AUDIT_ACTIONS.REFUND_RECONCILED,
            actorId: null,
            oldValue: { status: refund.status },
            newValue: {
              status: details.status,
              provider: refund.provider,
              paymentId: refund.paymentId,
            },
          });
          updatedRefunds += 1;
        }
      } catch (error) {
        logger.warn(
          {
            event: "payments.reconciliation.refund_error",
            refundId: refund.id,
            errorName: error instanceof Error ? error.name : "UnknownError",
          },
          "Refund reconciliation check failed",
        );
      }
    }

    const failedWebhooks = await this.paymentRepository.findFailedWebhookEvents(
      env.PAYMENT_RECONCILIATION_MAX_RETRIES,
      batchSize,
    );

    logger.info(
      {
        event: "payments.reconciliation.completed",
        checkedPayments: stalePayments.length,
        updatedPayments,
        checkedRefunds: pendingRefunds.length,
        updatedRefunds,
        pendingFailedWebhooks: failedWebhooks.length,
      },
      "Payment reconciliation completed",
    );

    return {
      checkedPayments: stalePayments.length,
      updatedPayments,
      checkedRefunds: pendingRefunds.length,
      updatedRefunds,
      retriedWebhooks: failedWebhooks.length,
    };
  }

  listAvailableProviders(): PaymentProviderOptionDTO[] {
    return PAYMENT_PROVIDER_VALUES.map((code) => {
      const enabled = this.gatewayFactory.isConfigured(code);
      const option: PaymentProviderOptionDTO = {
        code,
        enabled,
        supportedCurrencies: PROVIDER_SUPPORTED_CURRENCIES[code],
      };

      if (enabled && code === PAYMENT_PROVIDERS.STRIPE) {
        option.publicConfig = {
          publishableKey: env.STRIPE_PUBLISHABLE_KEY ?? null,
        };
      } else if (enabled && code === PAYMENT_PROVIDERS.PAYPAL) {
        option.publicConfig = {
          clientId: env.PAYPAL_CLIENT_ID ?? null,
          mode: env.PAYPAL_MODE,
        };
      }

      return option;
    });
  }

  async getMyPaymentById(
    userId: string,
    paymentId: string,
  ): Promise<PaymentDetailDTO> {
    const payment = await this.paymentRepository.findByIdForUser(
      paymentId,
      userId,
    );
    if (!payment) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }
    return toPaymentDetailDTO(payment);
  }

  async listMyOrderPayments(
    userId: string,
    orderId: string,
  ): Promise<PaymentSummaryDTO[]> {
    const order = await this.paymentRepository.findOrderForPayment(
      orderId,
      userId,
    );
    if (!order) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }
    const payments = await this.paymentRepository.findByOrder(orderId, userId);
    return payments.map(toPaymentSummaryDTO);
  }

  async listAdminPayments(
    filters: ListAdminPaymentsInput,
  ): Promise<PaymentListDTO> {
    const cacheKey = CACHE_KEYS.payments.adminList(cacheHash(filters));
    const cached = await getCacheJson<PaymentListDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const page = filters.page ?? PAYMENT_CONSTANTS.DEFAULT_PAGE;
    const limit = filters.limit ?? PAYMENT_CONSTANTS.DEFAULT_LIMIT;
    const result = await this.paymentRepository.findManyAdmin(filters);
    const response: PaymentListDTO = {
      data: result.data.map(toPaymentSummaryDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
    await setCacheJson(cacheKey, response, CACHE_TTL.PAYMENTS);
    return response;
  }

  async getAdminPaymentById(paymentId: string): Promise<PaymentDetailDTO> {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }
    return toPaymentDetailDTO(payment);
  }

  async listAdminPaymentAuditLogs(
    filters: ListPaymentAuditLogsInput,
  ): Promise<PaymentAuditLogListDTO> {
    const page = filters.page ?? PAYMENT_CONSTANTS.DEFAULT_PAGE;
    const limit = filters.limit ?? PAYMENT_CONSTANTS.DEFAULT_LIMIT;
    const result = await this.paymentRepository.findAuditLogs(filters);

    return {
      data: result.data.map((entry) => {
        const newObj =
          entry.newValue &&
          typeof entry.newValue === "object" &&
          !Array.isArray(entry.newValue)
            ? (entry.newValue as Record<string, unknown>)
            : null;
        return {
          id: entry.id,
          entityType: entry.entityType,
          entityId: entry.entityId,
          action: entry.action,
          actorId: entry.actorId,
          actorType:
            typeof newObj?.actorType === "string" ? newObj.actorType : null,
          provider:
            typeof newObj?.provider === "string" ? newObj.provider : null,
          oldValue: entry.oldValue,
          newValue: entry.newValue,
          createdAt: entry.createdAt,
        };
      }),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async listRefundsForPayment(paymentId: string): Promise<RefundDTO[]> {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) {
      throw notFoundError(PAYMENT_ERROR_MESSAGES.NOT_FOUND);
    }
    const refunds = await this.paymentRepository.findRefundsByPaymentId(paymentId);
    return refunds.map(toRefundDTO);
  }

  private assertVerifiedAmountAndCurrency(
    expectedAmount: string,
    expectedCurrency: string,
    actualAmount: string,
    actualCurrency: string,
  ): void {
    const expCur = normalizeCurrency(expectedCurrency);
    const actCur = normalizeCurrency(actualCurrency);
    if (expCur !== actCur) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.CURRENCY_MISMATCH);
    }
    if (!decimalStringsEqual(expectedAmount, actualAmount, expCur)) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.AMOUNT_MISMATCH);
    }
  }

  private async invalidatePaymentCaches(
    paymentId: string,
    orderId: string,
  ): Promise<void> {
    await invalidateCacheKeys(
      CACHE_KEYS.payments.detail(paymentId),
      CACHE_KEYS.payments.orderList(orderId),
      CACHE_KEYS.orders.detail(orderId),
    );
    await invalidateCachePattern(CACHE_KEYS.payments.adminListPattern);
    await invalidateCachePattern(CACHE_KEYS.orders.adminListPattern);
  }
}
