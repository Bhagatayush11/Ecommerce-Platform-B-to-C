import { z } from "zod";
import {
  ORDER_CONSTANTS,
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
} from "../constants/orders.constants";

const orderStatusEnum = z.enum(
  ORDER_STATUS_VALUES as [
    (typeof ORDER_STATUS_VALUES)[number],
    ...(typeof ORDER_STATUS_VALUES)[number][],
  ],
);

const paymentStatusEnum = z.enum(
  PAYMENT_STATUS_VALUES as [
    (typeof PAYMENT_STATUS_VALUES)[number],
    ...(typeof PAYMENT_STATUS_VALUES)[number][],
  ],
);

export const cancelOrderSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(
        ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH,
        `Reason cannot exceed ${ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH} characters.`,
      )
      .optional(),
  })
  .strict();

export const updateOrderStatusSchema = z
  .object({
    status: orderStatusEnum,
    reason: z
      .string()
      .trim()
      .max(
        ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH,
        `Reason cannot exceed ${ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH} characters.`,
      )
      .optional(),
  })
  .strict();

export const orderFiltersSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(ORDER_CONSTANTS.SEARCH_MAX_LENGTH)
      .optional(),
    status: orderStatusEnum.optional(),
    paymentStatus: paymentStatusEnum.optional(),
    startDate: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    page: z.number().int().positive().optional(),
    limit: z
      .number()
      .int()
      .positive()
      .max(ORDER_CONSTANTS.MAX_LIMIT)
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Start date must be on or before the end date.",
      });
    }
  });

export type CancelOrderFormValues = z.infer<typeof cancelOrderSchema>;
export type UpdateOrderStatusFormValues = z.infer<
  typeof updateOrderStatusSchema
>;
export type OrderFiltersFormValues = z.infer<typeof orderFiltersSchema>;
