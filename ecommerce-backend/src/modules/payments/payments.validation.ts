import { z } from "zod";
import {
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_CONSTANTS,
  PAYMENT_PROVIDER_VALUES,
  VALIDATION_LIMITS,
  type PaymentAttemptStatusCode,
  type PaymentProviderCode,
} from "../../common/constants";

const paymentProviderSchema = z.enum(
  PAYMENT_PROVIDER_VALUES as unknown as [
    PaymentProviderCode,
    ...PaymentProviderCode[],
  ],
);

const paymentStatusValues = Object.values(
  PAYMENT_ATTEMPT_STATUSES,
) as [PaymentAttemptStatusCode, ...PaymentAttemptStatusCode[]];

export const paymentParamsSchema = z.object({
  paymentId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const paymentOrderParamsSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const createPaymentSchema = z
  .object({
    orderId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
    provider: paymentProviderSchema,
    idempotencyKey: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(PAYMENT_CONSTANTS.IDEMPOTENCY_KEY_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    providerOrderId: z.string().trim().min(1).max(150).optional(),
    providerPaymentId: z.string().trim().min(1).max(150).optional(),
    providerSessionId: z.string().trim().min(1).max(200).optional(),
    signature: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const listAdminPaymentsSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .positive()
      .default(PAYMENT_CONSTANTS.DEFAULT_PAGE),
    limit: z.coerce
      .number()
      .int()
      .positive()
      .max(PAYMENT_CONSTANTS.MAX_LIMIT)
      .default(PAYMENT_CONSTANTS.DEFAULT_LIMIT),
    provider: paymentProviderSchema.optional(),
    status: z.enum(paymentStatusValues).optional(),
    orderId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const initiateRefundSchema = z
  .object({
    amount: z
      .string()
      .trim()
      .regex(/^\d+(?:\.\d{1,3})?$/, "Invalid refund amount format.")
      .optional(),
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(PAYMENT_CONSTANTS.REASON_MAX_LENGTH)
      .optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(PAYMENT_CONSTANTS.IDEMPOTENCY_KEY_MAX_LENGTH),
  })
  .strict();

export const listPaymentAuditLogsSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .positive()
      .default(PAYMENT_CONSTANTS.DEFAULT_PAGE),
    limit: z.coerce
      .number()
      .int()
      .positive()
      .max(PAYMENT_CONSTANTS.MAX_LIMIT)
      .default(PAYMENT_CONSTANTS.DEFAULT_LIMIT),
    entityType: z.enum(["PAYMENT", "REFUND", "WEBHOOK_EVENT"]).optional(),
    entityId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    action: z.string().trim().min(1).max(100).optional(),
    actorId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    startDate: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date format.")
      .transform((v) => new Date(v))
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date format.")
      .transform((v) => new Date(v))
      .optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export type PaymentParams = z.infer<typeof paymentParamsSchema>;
export type PaymentOrderParams = z.infer<typeof paymentOrderParamsSchema>;
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type ListAdminPaymentsInput = z.infer<typeof listAdminPaymentsSchema>;
export type InitiateRefundRequestInput = z.infer<typeof initiateRefundSchema>;
export type ListPaymentAuditLogsInput = z.infer<typeof listPaymentAuditLogsSchema>;
