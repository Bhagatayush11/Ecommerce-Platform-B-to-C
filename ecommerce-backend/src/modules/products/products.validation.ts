import { z } from "zod";
import { APP_CONSTANTS, VALIDATION_LIMITS } from "../../common/constants";

const positiveInteger = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    const parsed = typeof value === "string" ? Number(value) : value;
    if (!Number.isInteger(parsed) || parsed <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "Must be a positive integer.",
      });
      return z.NEVER;
    }
    return parsed;
  });

const optionalBoolean = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((value) => {
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    return undefined;
  })
  .refine((value) => value === undefined || typeof value === "boolean");

const money = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    const normalized =
      typeof value === "number" ? value.toString() : value.trim();
    if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(normalized)) {
      ctx.addIssue({
        code: "custom",
        message: "Must be a valid decimal money value.",
      });
      return z.NEVER;
    }
    return normalized;
  });

function moneyInCents(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export const productParamsSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
  })
  .strict();

export const productSlugParamsSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid product slug."),
  })
  .strict();

export const createProductSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid product slug.")
      .optional(),
    sku: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Must be a valid SKU."),
    description: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    shortDescription: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    brand: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_BRAND_MAX_LENGTH)
      .nullable()
      .optional(),
    price: money,
    compareAtPrice: money.nullable().optional(),
    categoryId: positiveInteger,
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    isFeatured: z.boolean().default(false),
  })
  .strict()
  .refine(
    (value) =>
      value.compareAtPrice === null ||
      value.compareAtPrice === undefined ||
      moneyInCents(value.compareAtPrice) >= moneyInCents(value.price),
    {
      message: "Compare-at price must be greater than or equal to price.",
      path: ["compareAtPrice"],
    },
  );

export const updateProductSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_NAME_MAX_LENGTH)
      .optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid product slug.")
      .optional(),
    sku: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Must be a valid SKU.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    shortDescription: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    brand: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_BRAND_MAX_LENGTH)
      .nullable()
      .optional(),
    price: money.optional(),
    compareAtPrice: money.nullable().optional(),
    categoryId: positiveInteger.optional(),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one product field must be provided.",
  })
  .refine(
    (value) =>
      value.price === undefined ||
      value.compareAtPrice === undefined ||
      value.compareAtPrice === null ||
      moneyInCents(value.compareAtPrice) >= moneyInCents(value.price),
    {
      message: "Compare-at price must be greater than or equal to price.",
      path: ["compareAtPrice"],
    },
  );

export const listProductsSchema = z
  .object({
    page: positiveInteger
      .optional()
      .transform((value) => value ?? APP_CONSTANTS.PRODUCT_DEFAULT_PAGE),
    limit: positiveInteger
      .optional()
      .transform((value) => {
        const limit = value ?? APP_CONSTANTS.PRODUCT_DEFAULT_LIMIT;
        return Math.min(limit, APP_CONSTANTS.PRODUCT_MAX_LIMIT);
      }),
    search: z.string().trim().max(100).optional(),
    sku: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH)
      .optional(),
    categoryId: positiveInteger.optional(),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
    brand: z
      .string()
      .trim()
      .max(APP_CONSTANTS.PRODUCT_BRAND_MAX_LENGTH)
      .optional(),
    minPrice: money.optional(),
    maxPrice: money.optional(),
    isFeatured: optionalBoolean,
    sortBy: z
      .enum(["price", "name", "createdAt", "updatedAt"])
      .optional()
      .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  })
  .strict()
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      moneyInCents(value.minPrice) <= moneyInCents(value.maxPrice),
    {
      message: "Minimum price must not exceed maximum price.",
      path: ["minPrice"],
    },
  );

export const featuredProductsSchema = z
  .object({
    page: positiveInteger
      .optional()
      .transform((value) => value ?? APP_CONSTANTS.PRODUCT_DEFAULT_PAGE),
    limit: positiveInteger
      .optional()
      .transform((value) => {
        const limit = value ?? APP_CONSTANTS.PRODUCT_DEFAULT_LIMIT;
        return Math.min(limit, APP_CONSTANTS.PRODUCT_MAX_LIMIT);
      }),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsInput = z.infer<typeof listProductsSchema>;
export type FeaturedProductsInput = z.infer<typeof featuredProductsSchema>;
export type ProductParams = z.infer<typeof productParamsSchema>;
export type ProductSlugParams = z.infer<typeof productSlugParamsSchema>;