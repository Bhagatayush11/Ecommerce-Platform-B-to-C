import { z } from "zod";
import { APP_CONSTANTS } from "../../common/constants";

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

export const categoryParamsSchema = z
  .object({ id: positiveInteger })
  .strict();

export const categorySlugParamsSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.CATEGORY_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid category slug."),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.CATEGORY_NAME_MAX_LENGTH),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.CATEGORY_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid category slug.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(APP_CONSTANTS.CATEGORY_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    imageUrl: z
      .string()
      .trim()
      .url()
      .max(APP_CONSTANTS.CATEGORY_IMAGE_URL_MAX_LENGTH)
      .nullable()
      .optional(),
    parentId: positiveInteger.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.CATEGORY_NAME_MAX_LENGTH)
      .optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(APP_CONSTANTS.CATEGORY_SLUG_MAX_LENGTH)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid category slug.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(APP_CONSTANTS.CATEGORY_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    imageUrl: z
      .string()
      .trim()
      .url()
      .max(APP_CONSTANTS.CATEGORY_IMAGE_URL_MAX_LENGTH)
      .nullable()
      .optional(),
    parentId: positiveInteger.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one category field must be provided.",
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

export const listCategoriesSchema = z
  .object({
    page: positiveInteger
      .optional()
      .transform((value) => value ?? APP_CONSTANTS.CATEGORY_DEFAULT_PAGE),
    limit: positiveInteger
      .optional()
      .transform((value) => {
        const limit = value ?? APP_CONSTANTS.CATEGORY_DEFAULT_LIMIT;
        return Math.min(limit, APP_CONSTANTS.CATEGORY_MAX_LIMIT);
      }),
    search: z.string().trim().max(100).optional(),
    isActive: optionalBoolean,
    parentId: positiveInteger.nullable().optional(),
    sortBy: z
      .enum(["name", "createdAt", "updatedAt"])
      .optional()
      .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesInput = z.infer<typeof listCategoriesSchema>;
export type CategoryParams = z.infer<typeof categoryParamsSchema>;
export type CategorySlugParams = z.infer<typeof categorySlugParamsSchema>;