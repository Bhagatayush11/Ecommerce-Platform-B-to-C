import { z } from "zod";
import { UserStatus } from "../../../generated/prisma";
import { ROLES, VALIDATION_LIMITS } from "../../common/constants";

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

const profileFields = {
  firstName: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH)
    .max(VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH)
    .optional(),
  lastName: z
    .string()
    .trim()
    .max(VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH)
    .nullable()
    .optional(),
  phone: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.PHONE_MIN_LENGTH)
    .max(VALIDATION_LIMITS.PHONE_MAX_LENGTH)
    .nullable()
    .optional(),
  avatarUrl: z
    .string()
    .url()
    .max(VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH)
    .nullable()
    .optional(),
};

const hasUpdateFields = (value: object) => Object.keys(value).length > 0;

export const adminParamsSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
  })
  .strict();

export const updateAdminProfileSchema = z
  .object(profileFields)
  .strict()
  .refine(hasUpdateFields, {
    message: "At least one profile field must be provided.",
  });

export const updateStatusSchema = z
  .object({
    status: z.enum([UserStatus.ACTIVE, UserStatus.INACTIVE]),
  })
  .strict();

const listFilters = {
  page: positiveInteger.optional().transform((value) => value ?? 1),
  limit: positiveInteger
    .optional()
    .transform((value) => Math.min(value ?? 20, 100)),
  search: z.string().trim().max(100).optional(),
  status: z.nativeEnum(UserStatus).optional(),
};

export const listUsersSchema = z.object(listFilters).strict();

export type UpdateAdminProfileInput = z.infer<
  typeof updateAdminProfileSchema
>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type ListUsersInput = z.infer<typeof listUsersSchema>;
export type AdminParams = z.infer<typeof adminParamsSchema>;
