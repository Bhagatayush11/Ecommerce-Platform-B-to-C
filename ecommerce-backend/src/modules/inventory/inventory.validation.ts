import { z } from "zod";
import { InventoryTransactionType } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  INVENTORY_ERROR_MESSAGES,
  VALIDATION_LIMITS,
} from "../../common/constants";

const booleanQuerySchema = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}, z.boolean());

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
    .default(APP_CONSTANTS.INVENTORY_DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(APP_CONSTANTS.INVENTORY_MAX_LIMIT)
    .default(APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT),
};

export const inventoryProductParamsSchema = z.object({
  productId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const inventoryVariantParamsSchema = z.object({
  variantId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const listInventorySchema = z
  .object({
    ...paginationFields,
    search: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH)
      .optional(),
    lowStock: booleanQuerySchema.optional(),
    outOfStock: booleanQuerySchema.optional(),
    sortBy: z
      .enum(["availableStock", "totalStock", "reservedStock", "updatedAt"])
      .default("updatedAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const lowStockInventorySchema = z
  .object({
    ...paginationFields,
    search: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const addStockSchema = z
  .object({
    quantity: z
      .number()
      .int(INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY)
      .positive(INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY),
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH)
      .optional(),
    lowStockThreshold: z.number().int().min(0).optional(),
  })
  .strict();

export const removeStockSchema = z
  .object({
    quantity: z
      .number()
      .int(INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY)
      .positive(INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY),
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH),
  })
  .strict();

export const adjustStockSchema = z
  .object({
    adjustment: z
      .number()
      .int(INVENTORY_ERROR_MESSAGES.INVALID_ADJUSTMENT)
      .refine((value) => value !== 0, INVENTORY_ERROR_MESSAGES.INVALID_ADJUSTMENT),
    reason: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(APP_CONSTANTS.INVENTORY_REASON_MAX_LENGTH),
    lowStockThreshold: z.number().int().min(0).optional(),
  })
  .strict();

function validateDateRange<T extends { startDate?: Date; endDate?: Date }>(
  data: T,
  ctx: z.RefinementCtx,
) {
  if (data.startDate && data.endDate && data.startDate > data.endDate) {
    ctx.addIssue({
      code: "custom",
      path: ["startDate"],
      message: INVENTORY_ERROR_MESSAGES.INVALID_DATE_RANGE,
    });
  }
}

export const listInventoryTransactionsSchema = z
  .object({
    ...paginationFields,
    productId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    variantId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    type: z.nativeEnum(InventoryTransactionType).optional(),
    adminId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    startDate: dateQuerySchema.optional(),
    endDate: dateQuerySchema.optional(),
  })
  .strict()
  .superRefine(validateDateRange);

export const productHistoryQuerySchema = z
  .object({
    ...paginationFields,
    type: z.nativeEnum(InventoryTransactionType).optional(),
    adminId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    startDate: dateQuerySchema.optional(),
    endDate: dateQuerySchema.optional(),
  })
  .strict()
  .superRefine(validateDateRange);

export type InventoryProductParams = z.infer<typeof inventoryProductParamsSchema>;
export type InventoryVariantParams = z.infer<typeof inventoryVariantParamsSchema>;
export type ListInventoryInput = z.infer<typeof listInventorySchema>;
export type LowStockInventoryInput = z.infer<typeof lowStockInventorySchema>;
export type AddStockInput = z.infer<typeof addStockSchema>;
export type RemoveStockInput = z.infer<typeof removeStockSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type ListInventoryTransactionsInput = z.infer<
  typeof listInventoryTransactionsSchema
>;
export type ProductHistoryQueryInput = z.infer<typeof productHistoryQuerySchema>;
