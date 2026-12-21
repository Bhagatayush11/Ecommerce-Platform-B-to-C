import { z } from "zod";
import {
  AUTH_ERROR_MESSAGES,
  VALIDATION_LIMITS,
} from "../../common/constants";

export const registerSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH)
      .max(VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH),
    lastName: z
      .string()
      .trim()
      .max(VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH)
      .nullable()
      .optional(),
    email: z
      .string()
      .trim()
      .email()
      .max(VALIDATION_LIMITS.EMAIL_MAX_LENGTH)
      .toLowerCase(),
    phone: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.PHONE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PHONE_MAX_LENGTH)
      .nullable()
      .optional(),
    password: z
      .string()
      .min(VALIDATION_LIMITS.PASSWORD_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PASSWORD_MAX_LENGTH),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(VALIDATION_LIMITS.EMAIL_MAX_LENGTH)
      .toLowerCase()
      .optional(),
    phone: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.PHONE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PHONE_MAX_LENGTH)
      .optional(),
    password: z
      .string()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PASSWORD_MAX_LENGTH),
  })
  .strict()
  .refine((value) => Boolean(value.email) !== Boolean(value.phone), {
    message: AUTH_ERROR_MESSAGES.PROVIDE_ONE_LOGIN_IDENTIFIER,
  });

export const refreshTokenSchema = z
  .object({
    refreshToken: z
      .string()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.REFRESH_TOKEN_MAX_LENGTH)
      .optional(),
  })
  .strict();

export const logoutSchema = refreshTokenSchema;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;