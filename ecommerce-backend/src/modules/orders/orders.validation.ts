import { z } from "zod";
import { PaymentStatus } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  ORDER_ERROR_MESSAGES,
  ORDER_STATUS_VALUES,
  VALIDATION_LIMITS,
  type OrderStatusCode,
} from "../../common/constants";

const orderStatusSchema = z.enum(
  ORDER_STATUS_VALUES as unknown as [OrderStatusCode, ...OrderStatusCode[]],
);

const dateQuerySchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date format.")
  .transform((value) => new Date(value));

const paginationFields = {
  page: z.coerce
    .number()
    .int()
    .positive()
    .default(APP_CONSTANTS.ORDER_DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(APP_CONSTANTS.ORDER_MAX_LIMIT)
    .default(APP_CONSTANTS.ORDER_DEFAULT_LIMIT),
};

export const orderParamsSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const createOrderSchema = z
  .object({
    shippingAddressId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
    billingAddressId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    notes: z
      .string()
      .trim()
      .max(APP_CONSTANTS.ORDER_NOTES_MAX_LENGTH)
      .optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.ORDER_IDEMPOTENCY_KEY_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const listMyOrdersSchema = z
  .object({
    ...paginationFields,
    status: orderStatusSchema.optional(),
    paymentStatus: z.nativeEnum(PaymentStatus).optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const listAdminOrdersSchema = z
  .object({
    ...paginationFields,
    search: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(100)
      .optional(),
    status: orderStatusSchema.optional(),
    paymentStatus: z.nativeEnum(PaymentStatus).optional(),
    startDate: dateQuerySchema.optional(),
    endDate: dateQuerySchema.optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: ORDER_ERROR_MESSAGES.INVALID_DATE_RANGE,
      });
    }
  });

export const cancelOrderSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.ORDER_CANCELLATION_REASON_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const updateOrderStatusSchema = z
  .object({
    status: orderStatusSchema,
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.ORDER_CANCELLATION_REASON_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const orderHistoryQuerySchema = z
  .object({
    ...paginationFields,
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
  })
  .strict();

export const listOrderAuditLogsSchema = z
  .object({
    ...paginationFields,
    orderId: z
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
    startDate: dateQuerySchema.optional(),
    endDate: dateQuerySchema.optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: ORDER_ERROR_MESSAGES.INVALID_DATE_RANGE,
      });
    }
  });

export type OrderParams = z.infer<typeof orderParamsSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListMyOrdersInput = z.infer<typeof listMyOrdersSchema>;
export type ListAdminOrdersInput = z.infer<typeof listAdminOrdersSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type OrderHistoryQueryInput = z.infer<typeof orderHistoryQuerySchema>;
export type ListOrderAuditLogsInput = z.infer<typeof listOrderAuditLogsSchema>;
