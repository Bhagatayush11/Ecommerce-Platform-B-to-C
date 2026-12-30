import { z } from "zod";
import { APP_CONSTANTS, VALIDATION_LIMITS } from "../../common/constants";

const MONEY_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const COLOR_HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const idSchema = z.string().trim().min(1).max(VALIDATION_LIMITS.ID_MAX_LENGTH);

export const attributeParamsSchema = z.object({
  id: idSchema,
});

export const attributeValueParamsSchema = z.object({
  id: idSchema,
  valueId: idSchema,
});

export const productIdParamsSchema = z.object({
  productId: idSchema,
});

export const variantParamsSchema = z.object({
  variantId: idSchema,
});

export const createAttributeSchema = z.object({
  name: z.string().trim().min(1).max(APP_CONSTANTS.ATTRIBUTE_NAME_MAX_LENGTH),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(APP_CONSTANTS.ATTRIBUTE_SLUG_MAX_LENGTH)
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and hyphens.")
    .optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const updateAttributeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.ATTRIBUTE_NAME_MAX_LENGTH)
      .optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.ATTRIBUTE_SLUG_MAX_LENGTH)
      .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and hyphens.")
      .optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const listAttributesQuerySchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createAttributeValueSchema = z.object({
  value: z.string().trim().min(1).max(APP_CONSTANTS.ATTRIBUTE_VALUE_MAX_LENGTH),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(APP_CONSTANTS.ATTRIBUTE_SLUG_MAX_LENGTH)
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and hyphens.")
    .optional(),
  colorHex: z
    .string()
    .trim()
    .regex(COLOR_HEX_PATTERN, "Use a valid hex colour like #10B981.")
    .nullable()
    .optional(),
});

export const updateAttributeValueSchema = z
  .object({
    value: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.ATTRIBUTE_VALUE_MAX_LENGTH)
      .optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.ATTRIBUTE_SLUG_MAX_LENGTH)
      .regex(SLUG_PATTERN, "Use lowercase letters, numbers, and hyphens.")
      .optional(),
    colorHex: z
      .string()
      .trim()
      .regex(COLOR_HEX_PATTERN, "Use a valid hex colour like #10B981.")
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const generateCombinationsSchema = z.object({
  attributes: z
    .array(
      z.object({
        attributeId: idSchema,
        valueIds: z.array(idSchema).min(1).max(50),
      }),
    )
    .min(1)
    .max(APP_CONSTANTS.VARIANT_MAX_ATTRIBUTES_PER_PRODUCT),
});

const variantItemSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1)
    .max(APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH)
    .regex(SKU_PATTERN, "Use letters, numbers, dots, underscores, or hyphens."),
  price: z
    .string()
    .trim()
    .regex(MONEY_PATTERN, "Enter a valid price with up to two decimals."),
  compareAtPrice: z
    .string()
    .trim()
    .regex(MONEY_PATTERN, "Enter a valid price with up to two decimals.")
    .nullable()
    .optional(),
  attributeValueIds: z.array(idSchema).min(1).max(10),
  initialStock: z.number().int().min(0).max(1_000_000).optional(),
  lowStockThreshold: z.number().int().min(0).max(100_000).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  isDefault: z.boolean().optional(),
});

export const createVariantsSchema = z.object({
  variants: z
    .array(variantItemSchema)
    .min(1)
    .max(APP_CONSTANTS.VARIANT_MAX_COMBINATIONS),
});

export const updateVariantSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH)
      .regex(SKU_PATTERN, "Use letters, numbers, dots, underscores, or hyphens.")
      .optional(),
    price: z
      .string()
      .trim()
      .regex(MONEY_PATTERN, "Enter a valid price with up to two decimals.")
      .optional(),
    compareAtPrice: z
      .string()
      .trim()
      .regex(MONEY_PATTERN, "Enter a valid price with up to two decimals.")
      .nullable()
      .optional(),
    attributeValueIds: z.array(idSchema).min(1).max(10).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update.",
  });

export const updateVariantStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]),
});

export type CreateAttributeInput = z.infer<typeof createAttributeSchema>;
export type UpdateAttributeInput = z.infer<typeof updateAttributeSchema>;
export type ListAttributesQueryInput = z.infer<
  typeof listAttributesQuerySchema
>;
export type CreateAttributeValueInput = z.infer<
  typeof createAttributeValueSchema
>;
export type UpdateAttributeValueInput = z.infer<
  typeof updateAttributeValueSchema
>;
export type GenerateCombinationsInput = z.infer<
  typeof generateCombinationsSchema
>;
export type CreateVariantsInput = z.infer<typeof createVariantsSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
export type UpdateVariantStatusInput = z.infer<
  typeof updateVariantStatusSchema
>;
